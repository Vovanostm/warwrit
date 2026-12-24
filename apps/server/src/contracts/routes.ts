import { isRecord } from '../record-guards.js';
import { readHuntAttempt } from '../encounters/hunt-attempt.js';
import { huntTerminalSummary } from './terminal-result.js';
import { executeCommandTransaction } from '../db/command-transaction.js';
import { settleDueContinuousMovementInTransaction } from '../world/continuous-movement.js';
import { randomUUID } from 'node:crypto';
import {
  availableContainerG,
  campaignTick,
  canonicalRevision,
  combatHandLoadout,
  COMPANY_CATALOGUE,
  canonicalJson,
  canPerform,
  FIRST_HUNT_INSTANCE_ID,
  HUNT_PROFILES,
  RAID_CAMP_INSTANCE_ID,
  huntProfile,
  heavyOrderRefusal,
  MILL_BEAST_UNLOCK_SLOTS,
  ordinaryContractProfile,
  publicRevision,
  readHeavyOrder,
  readLair,
  readOrdinaryContractState,
  type Dealing,
  type HuntProfile,
  readCompanyCombatAggregateState,
  receiveExternalPayment,
  prepareFirstHuntLifecycleTransition,
  type CompanyCombatAggregateState,
  type WhoseWolvesQuestState,
  WHOSE_WOLVES_GUIDE_DESTINATION_SITE_ID,
  WHOSE_WOLVES_ISSUER_ID,
  WHOSE_WOLVES_INSTANCE_ID,
  WHOSE_WOLVES_GUIDE_ORIGIN_SITE_ID,
  exposeWhoseWolvesTruth,
  matureWhoseWolvesRaid,
  recordWhoseWolvesFinding,
  refuseNextWhoseWolvesIssuerOffer,
  whoseWolvesFindingsFor,
  whoseWolvesGuideEntitlement,
  whoseWolvesOfferWasRefused,
} from '@warwrit/game-core';
import type {
  HuntInstanceId,
  FirstHuntPickupTargetDto,
  FirstHuntCommandDto,
  FirstHuntCommandResponseDto,
  FirstHuntContractViewDto,
  FirstHuntReadResponseDto,
  FirstHuntTermsDto,
} from '@warwrit/protocol';
import { isFirstHuntCommand } from '@warwrit/protocol';
import type { FastifyInstance } from 'fastify';
import type { Kysely, Transaction, Selectable } from 'kysely';

import { resolveSessionAccount } from '../auth/session.js';
import type { DatabaseSchema } from '../db/database.js';
import {
  companyRunIsOver,
  findOwnedCompanyId,
  loadCompanyAggregate,
  lockCompanyAggregate,
} from '../company/repository.js';
import {
  catchUpStationaryCompany,
  persistFirstHuntCompanyTransition,
} from '../company/executor.js';
import { admitFirstHuntInTransaction } from '../encounters/admission.js';
import { bandSentBy, readWorldBands, type WorldBand } from '../world/band-store.js';
import { readWorldClock, readWorldLight } from '../world/clock.js';
import { readFirstHuntReceipt, persistFirstHuntReceipt } from './repository.js';
import { grantHuntObjective } from './cartography.js';
import {
  canFirstHuntHelperOptIn,
  canFirstHuntParticipantLeave,
  createGroundProof,
  isFirstHuntProofCustodian,
  prepareOrdinaryHuntProofPresentation,
  prepareFirstHuntProofPickup,
} from './executor.js';
import {
  readFinishedCompanies,
  readFinishedHuntHolders,
  releaseFinishedHuntSeats,
  releaseHuntSeats,
  returnFinishedCompanyProof,
} from './finished-companies.js';
import { readCompanyRecord } from './company-record.js';
import { isHelperReady, recordLeftHelper, wasHelperLeft } from './hunt-helper.js';
import {
  heavyOrderOffer,
  isHeavyOrderShown,
  openDueHeavyOrders,
  readHeavyBoard,
  readHeavyOrderView,
  recordHeavyOrderAbandoned,
  signHeavyOrder,
} from './heavy-orders.js';
import {
  openDueLairs,
  projectLair,
  readLairBoard,
  readLairTakeover,
  recordLairTakeover,
} from './lairs.js';
import { servesOtherSide } from './war.js';
import {
  ensureFirstHuntGenesis,
  ensureHuntGenesisInTransaction,
  huntTerms,
  huntTermsDigest,
  readHuntAgreement,
  readHuntWorldState,
  selectHuntWorldRow,
  type FirstHuntWorldState,
  updateHuntWorldRow,
} from './first-hunt-runtime.js';

type ContractRow = Selectable<DatabaseSchema['contract_instances']>;

export function registerFirstHuntRoutes(
  app: FastifyInstance,
  options: { readonly database: Kysely<DatabaseSchema>; readonly worldId: string },
): void {
  const { database, worldId } = options;

  app.get('/contracts/first-hunt', async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    const query = request.query as Record<string, unknown> | undefined;
    const profile = huntProfile(
      typeof query?.['instanceId'] === 'string' ? query['instanceId'] : FIRST_HUNT_INSTANCE_ID,
    );
    if (!profile || profile.roaming) return reply.code(404).send({ error: 'unknown hunt' });
    await ensureFirstHuntGenesis(database, worldId);
    if (
      profile.instanceId === WHOSE_WOLVES_INSTANCE_ID ||
      profile.instanceId === RAID_CAMP_INSTANCE_ID
    )
      await database
        .transaction()
        .execute((transaction) => materializeWhoseWolvesRaidIfDue(transaction, worldId));
    // Only a lair counts its days. Other hunts must not wait for the clock behind a command.
    const lair = readLair(profile.instanceId);
    const today = lair ? await openDueLairs(database, worldId) : 0;
    const heavy = readHeavyOrder(profile.instanceId);
    if (heavy) await openDueHeavyOrders(database, worldId);
    const response = await database
      .transaction()
      .setIsolationLevel('repeatable read')
      .setAccessMode('read only')
      .execute(async (transaction) => {
        const viewer = await readHuntViewer(transaction, worldId, accountId, today);
        const view = await readHuntView(transaction, worldId, profile, viewer);
        // The lair has grown or its place holds a newer one. The payer now asks for other work.
        if (!view && (lair || heavy))
          return { schemaVersion: 1 as const, publicRevision: '0', contract: null };
        return view;
      });
    reply.header('cache-control', 'no-store');
    return response;
  });

  /** Hunts beyond FIRST HUNT the company can know of: unlocked ones, or ones it took part in. */
  app.get('/contracts/hunts', async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    await ensureFirstHuntGenesis(database, worldId);
    // The lazy raid takes the clock before its hunt row, independently of the projection.
    await database
      .transaction()
      .execute((transaction) => materializeWhoseWolvesRaidIfDue(transaction, worldId));
    const today = await openDueLairs(database, worldId);
    await openDueHeavyOrders(database, worldId);
    const response = await database
      .transaction()
      .setIsolationLevel('repeatable read')
      .setAccessMode('read only')
      .execute(async (transaction) => {
        const viewer = await readHuntViewer(transaction, worldId, accountId, today);
        const { companyId } = viewer;
        const unlocked = await millBeastUnlocked(transaction, worldId);
        const bounties = await readBounties(transaction, worldId);
        const lairs = await readLairBoard(transaction, worldId, companyId, viewer.finished);
        const heavyOrders = await readHeavyBoard(transaction, worldId, companyId);
        const opened = [...lairs, ...heavyOrders].map((id) => huntProfile(id)!);
        const hunts: FirstHuntReadResponseDto[] = [];
        for (const profile of [...HUNT_PROFILES, ...opened]) {
          if (profile.instanceId === FIRST_HUNT_INSTANCE_ID) continue;
          // Read a bounty in full only while it is open or in the company's own record.
          const bounty = bounties.get(profile.instanceId);
          if (profile.bounty && (!bounty || (bounty.paid && !bounty.companies.includes(companyId))))
            continue;
          const view = await readHuntView(transaction, worldId, profile, viewer);
          if (!view?.contract) continue;
          if (profile.needsMillWorkerClues && !unlocked && view.contract.yourRole === 'NONE')
            continue;
          hunts.push(view);
        }
        return { schemaVersion: 1 as const, hunts };
      });
    reply.header('cache-control', 'no-store');
    return response;
  });

  app.post('/contracts/commands', { bodyLimit: 1024 }, async (request, reply) => {
    if (!isFirstHuntCommand(request.body))
      return reply.code(400).send({ error: 'invalid command' });
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    const response = await executeContractCommand({
      database,
      worldId,
      accountId,
      request: request.body,
      requestKey: canonicalJson(request.body),
    });
    const status = response.ok
      ? 200
      : 'code' in response && response.code === 'NOT_AUTHORIZED'
        ? 403
        : 409;
    return reply.code(status).send(response);
  });
}

type ContractOwner = Pick<DatabaseSchema['company_account_owners'], 'company_id' | 'account_id'>;

/** Discovery grants no authority: every observed pair and the caller must survive the reread. */
export function contractOwnershipMatches(
  observedOwners: readonly ContractOwner[],
  owners: readonly ContractOwner[],
  callerAccountId: string,
  callerCompanyId: string,
): boolean {
  return (
    owners.length === observedOwners.length &&
    owners.some(
      (owner) => owner.company_id === callerCompanyId && owner.account_id === callerAccountId,
    ) &&
    observedOwners.every((observed) =>
      owners.some(
        (owner) =>
          owner.company_id === observed.company_id && owner.account_id === observed.account_id,
      ),
    )
  );
}

/** Account FK locks must precede every participating company lock, including other owners. */
async function lockContractAccounts(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  callerAccountId: string,
  callerCompanyId: string,
  companyIds: readonly string[],
): Promise<boolean> {
  const observedOwners = await transaction
    .selectFrom('company_account_owners')
    .select(['company_id', 'account_id'])
    .where('world_id', '=', worldId)
    .where('company_id', 'in', [...companyIds])
    .execute();
  const accountIds = [
    ...new Set([callerAccountId, ...observedOwners.map((owner) => owner.account_id)]),
  ];
  const accounts = await transaction
    .selectFrom('identity_accounts')
    .select('id')
    .where('id', 'in', accountIds)
    .orderBy('id', 'asc')
    .forUpdate()
    .execute();
  if (accounts.length !== accountIds.length) return false;
  const owners = await transaction
    .selectFrom('company_account_owners')
    .select(['company_id', 'account_id'])
    .where('world_id', '=', worldId)
    .where('company_id', 'in', [...companyIds])
    .orderBy('company_id', 'asc')
    .forUpdate()
    .execute();
  if (!contractOwnershipMatches(observedOwners, owners, callerAccountId, callerCompanyId))
    return false;
  // A finished company loses its owner row when its account founds another. The run cannot
  // resume, so its partner may act without that account. Read here; the caller locks companies.
  for (const companyId of companyIds) {
    if (owners.some((owner) => owner.company_id === companyId)) continue;
    const ownerless = await loadCompanyAggregate(transaction, worldId, companyId);
    if (ownerless?.economy.lifecycle.company?.runStatus !== 'GAME_OVER') return false;
  }
  return true;
}

async function executeContractCommand(input: {
  readonly database: Kysely<DatabaseSchema>;
  readonly worldId: string;
  readonly accountId: string;
  readonly request: FirstHuntCommandDto;
  readonly requestKey: string;
}): Promise<FirstHuntCommandResponseDto> {
  const { database, worldId, accountId, request, requestKey } = input;
  const profile = huntProfile(request.payload.instanceId);
  const lair = readLair(request.payload.instanceId);
  const heavy = readHeavyOrder(request.payload.instanceId);
  // Only a reader opens these. A missing one was replaced since the company read about it.
  const openedByReader = lair !== undefined || heavy !== undefined;
  await ensureFirstHuntGenesis(database, worldId);
  // A lair that is due to grow must not be taken for yesterday's pay.
  if (lair && request.type === 'ACCEPT') await openDueLairs(database, worldId);
  if (heavy && request.type === 'ACCEPT') await openDueHeavyOrders(database, worldId);
  return executeCommandTransaction(
    database,
    async (transaction) => {
      const reject = (
        code: Extract<
          FirstHuntCommandResponseDto,
          { readonly ok: false; readonly code: string }
        >['code'],
        revision = '0',
        reason?: 'INCOMPLETE_WEAPON_PAIR',
      ): FirstHuntCommandResponseDto => ({
        schemaVersion: 1,
        commandId: request.commandId,
        ok: false,
        publicRevision: revision,
        code,
        ...(reason ? { reason } : {}),
      });

      const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
      if (!companyId) return reject('NOT_AUTHORIZED');

      // Nobody hires against a roaming band: it is met on the road.
      if (!profile || profile.roaming) return reject('NOT_AVAILABLE');
      const observedContract = await readContract(transaction, worldId, profile.instanceId);
      if (!observedContract || observedContract.profile_id !== profile.profileId)
        return reject(openedByReader ? 'TERMS_CHANGED' : 'NOT_AVAILABLE');
      // A finished bearer may hold no seat, and its trophy can only move under its own lock.
      const observedBearer = await readUnpaidProofBearer(transaction, worldId, profile);
      const finishedBearers = await readFinishedCompanies(
        transaction,
        worldId,
        observedBearer ? [observedBearer] : [],
      );
      const lockedCompanyIds = [
        ...new Set([
          companyId,
          ...(observedContract.owner_company_id ? [observedContract.owner_company_id] : []),
          ...(observedContract.helper_company_id ? [observedContract.helper_company_id] : []),
          ...finishedBearers,
        ]),
      ].toSorted(compareIds);
      if (
        !(await lockContractAccounts(transaction, worldId, accountId, companyId, lockedCompanyIds))
      )
        return reject('NOT_AUTHORIZED', observedContract.revision);
      for (const lockedCompanyId of lockedCompanyIds) {
        if (!(await lockCompanyAggregate(transaction, worldId, lockedCompanyId)))
          return reject('NOT_AUTHORIZED', observedContract.revision);
      }
      const snapshots = new Map<
        string,
        {
          readonly canonical_revision: string;
          readonly public_revision: string;
        }
      >();
      for (const lockedCompanyId of lockedCompanyIds) {
        const snapshot = await transaction
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'public_revision'])
          .where('world_id', '=', worldId)
          .where('company_id', '=', lockedCompanyId)
          .executeTakeFirst();
        if (snapshot) snapshots.set(lockedCompanyId, snapshot);
      }
      const snapshot = snapshots.get(companyId);
      if (!snapshot) return reject('NOT_AUTHORIZED', observedContract.revision);

      const prior = await readFirstHuntReceipt(transaction, {
        worldId,
        companyId,
        commandId: request.commandId,
      });
      if (prior) {
        if (prior.request_key !== requestKey) return reject('INVALID_COMMAND');
        const replay = readAcceptedResponse(prior.response, request.commandId);
        return replay ?? reject('INVALID_COMMAND');
      }

      await transaction
        .selectFrom('world_party_routes')
        .select('party_id')
        .where('world_id', '=', worldId)
        .where('company_id', 'in', lockedCompanyIds)
        .orderBy('party_id', 'asc')
        .forUpdate()
        .execute();
      const now = new Date();
      const clock = await readWorldClock(transaction, worldId, now, true);
      if (!openedByReader) await ensureHuntGenesisInTransaction(transaction, worldId, profile);
      const world = await selectHuntWorldRow(transaction, worldId, profile);
      if (!world) return reject(openedByReader ? 'TERMS_CHANGED' : 'NOT_AVAILABLE');
      const worldState = readHuntWorldState(worldId, profile, world);

      const storedContract = await transaction
        .selectFrom('contract_instances')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', request.payload.instanceId)
        .forUpdate()
        .executeTakeFirst();
      if (!storedContract || storedContract.profile_id !== profile.profileId)
        return reject('NOT_AVAILABLE');
      if (
        storedContract.owner_company_id !== observedContract.owner_company_id ||
        storedContract.helper_company_id !== observedContract.helper_company_id
      )
        return reject('NOT_AVAILABLE', storedContract.revision);
      const agreement = readHuntAgreement(profile, storedContract.terms);
      if (!agreement) return reject('NOT_AVAILABLE', storedContract.revision);
      const { terms, signed } = agreement;

      if (request.expectedPublicRevision !== storedContract.revision)
        return reject('STALE_REVISION', storedContract.revision);

      const companyStates = new Map<
        string,
        NonNullable<Awaited<ReturnType<typeof loadCompanyAggregate>>>
      >();
      const finishedStates = new Map<string, CompanyCombatAggregateState>();
      for (const lockedCompanyId of lockedCompanyIds) {
        const value = await loadCompanyAggregate(transaction, worldId, lockedCompanyId);
        if (value && lockedCompanyId !== companyId && companyRunIsOver(value)) {
          finishedStates.set(lockedCompanyId, value);
        } else if (value) {
          const owner = await transaction
            .selectFrom('company_account_owners')
            .select('account_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', lockedCompanyId)
            .executeTakeFirst();
          if (owner)
            companyStates.set(
              lockedCompanyId,
              await settleDueContinuousMovementInTransaction(
                transaction,
                value,
                owner.account_id,
                clock,
              ),
            );
        }
      }
      // ACCEPT, HELP, JOIN and LEAVE save the seats a finished company left; the rest only need roles.
      let contract = releaseFinishedHuntSeats(storedContract, new Set(finishedStates.keys()));
      const role =
        companyId === contract.owner_company_id
          ? 'OWNER'
          : companyId === contract.helper_company_id
            ? 'HELPER'
            : 'NONE';
      let state = companyStates.get(companyId);
      if (!state) return reject('NOT_AUTHORIZED', contract.revision);
      const commandType = request.type;
      let proofClaim = await transaction
        .selectFrom('world_proof_claims')
        .select(['source_id', 'custodian_company_id', 'redemption_receipt_id'])
        .where('world_id', '=', worldId)
        .where('item_id', '=', profile.proofId)
        .forUpdate()
        .executeTakeFirst();
      const finishedBearer =
        proofClaim?.custodian_company_id && proofClaim.redemption_receipt_id === null
          ? finishedStates.get(proofClaim.custodian_company_id)
          : undefined;
      if (proofClaim && finishedBearer) {
        await returnFinishedCompanyProof(transaction, {
          worldId,
          profile,
          sourceId: proofClaim.source_id,
          state: finishedBearer,
        });
        proofClaim = { ...proofClaim, custodian_company_id: null };
      }
      const proofTaken = proofClaim !== undefined && proofClaim.custodian_company_id !== null;
      if (commandType === 'ACCEPT' && proofTaken) return reject('NOT_AVAILABLE', contract.revision);
      if (
        commandType === 'LEAVE' &&
        role === 'OWNER' &&
        profile.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
        worldState.questState?.outcome !== null
      )
        return reject('NOT_AVAILABLE', contract.revision);
      if (
        (commandType === 'ACCEPT' || commandType === 'JOIN' || commandType === 'HELP') &&
        profile.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
        worldState.questState?.outcome !== null
      )
        return reject('NOT_AVAILABLE', contract.revision);
      if (
        (commandType === 'ACCEPT' || commandType === 'HELP') &&
        profile.needsMillWorkerClues &&
        !(await millBeastUnlocked(transaction, worldId))
      )
        return reject('NOT_AVAILABLE', contract.revision);
      const admissionLight = readWorldLight(clock).phase;
      if (commandType === 'JOIN' && profile.nightOnly && admissionLight !== 'NIGHT')
        return reject('NOT_AVAILABLE', contract.revision);
      let encounterActive = false;
      const ownerMayWithdraw = role === 'OWNER' && !proofTaken;
      if (commandType === 'LEAVE') {
        const admissions = await transaction
          .selectFrom('encounter_admissions')
          .select([
            'encounter_id',
            'is_current',
            'terminal_revision',
            'effects_source_id',
            'effects_applied_at',
          ])
          .where('world_id', '=', worldId)
          .where('instance_id', '=', contract.instance_id)
          .forUpdate()
          .execute();
        const admission = admissions.find((entry) => entry.is_current);
        const encounter = admission
          ? await transaction
              .selectFrom('encounters')
              .select(['status', 'revision'])
              .where('id', '=', admission.encounter_id)
              .forUpdate()
              .executeTakeFirst()
          : undefined;
        if (
          !canFirstHuntParticipantLeave({
            actorRole: role,
            allowOwnerWithdrawal: ownerMayWithdraw,
            admission:
              admission === undefined
                ? undefined
                : {
                    terminalRevision: admission.terminal_revision,
                    effectsSourceId: admission.effects_source_id,
                    effectsAppliedAt: admission.effects_applied_at,
                  },
            encounterStatus: encounter?.status,
            encounterRevision: encounter?.revision,
            expectedEffectsSourceId:
              admission && admission.terminal_revision !== null
                ? `first-hunt-terminal:${admission.encounter_id}:${admission.terminal_revision}`
                : undefined,
          })
        )
          return reject('NOT_AVAILABLE', contract.revision);
        encounterActive = encounter?.status === 'active';
      }
      if (BigInt(state.economy.lifecycle.campaignTick) > BigInt(clock.tick))
        return reject('NOT_AVAILABLE', contract.revision);
      const attempt = await readHuntAttempt(transaction, worldState);
      if (commandType === 'JOIN' && attempt.joinAttemptNo === undefined)
        return reject('NOT_AVAILABLE', contract.revision);
      if (
        commandType === 'HELP' &&
        !canFirstHuntHelperOptIn(attempt.admission !== undefined, attempt.repeatAvailable)
      )
        return reject('NOT_AVAILABLE', contract.revision);
      // A running battle or a trophy holds the deadline. Until then a late company can only wait
      // for the payer to write the order off.
      if (
        signed &&
        proofClaim === undefined &&
        (commandType === 'HELP' || commandType === 'JOIN' || commandType === 'LEAVE') &&
        (worldState.walletQ === '0' || BigInt(clock.tick) >= BigInt(signed.deadlineAtTick))
      )
        return reject('ORDER_EXPIRED', contract.revision);
      // Who gave a personal order up cannot come back to it as a helper.
      if (commandType === 'HELP' && signed?.signedByCompanyId === companyId)
        return reject('NOT_AVAILABLE', contract.revision);
      if (
        heavy?.war &&
        (commandType === 'ACCEPT' || commandType === 'HELP') &&
        (await servesOtherSide(transaction, worldId, companyId, {
          day: heavy.day,
          side: heavy.war.side,
        }))
      )
        return reject('OTHER_SIDE', contract.revision);
      let offer: FirstHuntTermsDto | undefined;
      if (heavy && commandType === 'ACCEPT') {
        // The first signature is the only one: nobody takes this work over.
        if (signed) return reject('NOT_AVAILABLE', contract.revision);
        const dealings = await readCompanyRecord(transaction, worldId, companyId);
        const refusal = heavyOrderRefusal(dealings, heavy.siteId);
        if (refusal)
          return reject(
            refusal === 'DISTRUST' ? 'ISSUER_DISTRUST' : 'RENOWN_TOO_LOW',
            contract.revision,
          );
        offer = heavyOrderOffer(profile, dealings);
      }
      const joinAttemptNo = attempt.joinAttemptNo ?? attempt.admission?.attempt_no ?? 1;
      const displacedCompanyIds: string[] = [];
      if (lair && commandType === 'ACCEPT' && proofClaim === undefined) {
        // The reward of a lair is open to everyone until a battle runs or a trophy exists.
        if (attempt.joinAttemptNo === undefined) return reject('NOT_AVAILABLE', contract.revision);
        if (role === 'NONE') {
          for (const id of [contract.owner_company_id, contract.helper_company_id])
            if (id !== null) displacedCompanyIds.push(id);
          contract = releaseHuntSeats(contract);
        }
      }
      const ownerJoin =
        contract.owner_join_attempt_no === joinAttemptNo
          ? readJoinIntent(contract.owner_join, contract.owner_company_id)
          : undefined;
      let helperJoin =
        contract.helper_join_attempt_no === joinAttemptNo
          ? readJoinIntent(contract.helper_join, contract.helper_company_id)
          : undefined;
      if (
        (contract.owner_join_attempt_no === joinAttemptNo &&
          contract.owner_join !== null &&
          ownerJoin === undefined) ||
        (contract.helper_join_attempt_no === joinAttemptNo &&
          contract.helper_join !== null &&
          helperJoin === undefined)
      )
        return reject('NOT_AVAILABLE', contract.revision);
      const leftHelperId =
        request.type === 'JOIN' && request.payload.withoutHelper
          ? contract.helper_company_id
          : null;
      if (leftHelperId !== null) {
        const helper = companyStates.get(leftHelperId);
        const { siteId, areaId } = terms.objectiveLocation;
        if (
          role !== 'OWNER' ||
          !helper ||
          isHelperReady({
            profile,
            owner: state,
            helper,
            confirmedRevision: helperJoin?.publicRevision,
            helperAtObjective: isAtArea(helper, siteId, areaId, true),
          })
        )
          return reject('NOT_AVAILABLE', contract.revision);
        // Without a helper this JOIN starts the battle or changes nothing at all.
        helperJoin = undefined;
        contract = {
          ...contract,
          helper_company_id: null,
          helper_join: null,
          helper_join_attempt_no: null,
        };
      }
      const atIssuer = isAtArea(state, terms.issuerLocation.siteId, terms.issuerLocation.areaId);
      let whoseWolvesWorldState =
        profile.instanceId === WHOSE_WOLVES_INSTANCE_ID ? worldState : undefined;
      if (
        commandType === 'ACCEPT' &&
        profile.issuerId === WHOSE_WOLVES_ISSUER_ID &&
        whoseWolvesWorldState === undefined
      ) {
        const whoseWolvesProfile = huntProfile(WHOSE_WOLVES_INSTANCE_ID);
        const whoseWolvesRow = whoseWolvesProfile
          ? await selectHuntWorldRow(transaction, worldId, whoseWolvesProfile)
          : undefined;
        if (whoseWolvesProfile && whoseWolvesRow)
          whoseWolvesWorldState = readHuntWorldState(worldId, whoseWolvesProfile, whoseWolvesRow);
      }
      if (
        commandType === 'ACCEPT' &&
        role === 'NONE' &&
        contract.owner_company_id === null &&
        contract.helper_company_id === null &&
        profile.instanceId !== WHOSE_WOLVES_INSTANCE_ID &&
        profile.issuerId === WHOSE_WOLVES_ISSUER_ID &&
        atIssuer &&
        whoseWolvesWorldState?.questState
      ) {
        if (
          whoseWolvesOfferWasRefused(
            whoseWolvesWorldState.questState,
            companyId,
            profile.instanceId,
          )
        )
          return persistIssuerRefusalReceipt({
            transaction,
            worldId,
            companyId,
            commandId: request.commandId,
            requestKey,
            publicRevision: contract.revision,
          });
        const refusedState = refuseNextWhoseWolvesIssuerOffer(whoseWolvesWorldState.questState, {
          companyId,
          instanceId: profile.instanceId,
          issuerId: profile.issuerId,
        });
        if (refusedState) {
          const nextRevision = (BigInt(contract.revision) + 1n).toString();
          await updateHuntWorldRow(transaction, whoseWolvesWorldState, {
            revision: (BigInt(whoseWolvesWorldState.revision) + 1n).toString(),
            questState: refusedState,
          });
          const updated = await transaction
            .updateTable('contract_instances')
            .set({ revision: nextRevision })
            .where('world_id', '=', worldId)
            .where('instance_id', '=', contract.instance_id)
            .where('revision', '=', contract.revision)
            .executeTakeFirst();
          if (Number(updated.numUpdatedRows) !== 1)
            throw new Error('FIRST HUNT contract revision CAS failed');

          return persistIssuerRefusalReceipt({
            transaction,
            worldId,
            companyId,
            commandId: request.commandId,
            requestKey,
            publicRevision: nextRevision,
          });
        }
      }
      const atObjective =
        isAtArea(
          state,
          terms.objectiveLocation.siteId,
          terms.objectiveLocation.areaId,
          commandType === 'JOIN',
        ) &&
        state.encounter.active === null &&
        !state.economy.lifecycle.parties.some((party) => party.location.kind === 'TRANSIT');
      if (commandType === 'OBSERVE' || commandType === 'REPORT_SPARED') {
        if (
          profile.instanceId !== WHOSE_WOLVES_INSTANCE_ID ||
          role !== 'OWNER' ||
          (commandType === 'OBSERVE' ? !atObjective : !atIssuer) ||
          !worldState.questState
        )
          return reject('NOT_AVAILABLE', contract.revision);
        const priorAdmission = await transaction
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .forUpdate()
          .executeTakeFirst();
        if (priorAdmission) return reject('NOT_AVAILABLE', contract.revision);

        const nextQuestState =
          commandType === 'OBSERVE'
            ? recordWhoseWolvesFinding(worldState.questState, {
                companyId,
                findingId: request.payload.findingId,
                sourceEventId: `${request.commandId}:finding`,
                atTick: clock.tick,
              })
            : exposeWhoseWolvesTruth(worldState.questState, {
                companyId,
                sourceEventId: `${request.commandId}:expose`,
                atTick: clock.tick,
              });
        if (!nextQuestState) return reject('NOT_AVAILABLE', contract.revision);
        return persistWhoseWolvesStateCommand({
          transaction,
          worldId,
          companyId,
          world: worldState,
          contract,
          questState: nextQuestState,
          request,
          requestKey,
        });
      }
      if (commandType === 'PICKUP' || commandType === 'PRESENT') {
        if (commandType === 'PICKUP' && role !== 'OWNER' && role !== 'HELPER')
          return reject('NOT_AUTHORIZED', contract.revision);
        const admission = await transaction
          .selectFrom('encounter_admissions')
          .select(['encounter_id', 'terminal_revision', 'effects_applied_at'])
          .where('world_id', '=', worldId)
          .where('instance_id', '=', contract.instance_id)
          .where('is_current', '=', true)
          .forUpdate()
          .executeTakeFirst();
        const encounter = admission
          ? await transaction
              .selectFrom('encounters')
              .select(['id', 'status', 'revision'])
              .where('id', '=', admission.encounter_id)
              .forUpdate()
              .executeTakeFirst()
          : undefined;
        const proof = admission
          ? await transaction
              .selectFrom('world_proof_claims')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('source_id', '=', proofSourceId(admission.encounter_id))
              .forUpdate()
              .executeTakeFirst()
          : undefined;
        if (
          !admission ||
          !encounter ||
          encounter.status !== 'resolved' ||
          admission.terminal_revision === null ||
          admission.terminal_revision !== encounter.revision ||
          admission.effects_applied_at === null ||
          !proof ||
          proof.item_id !== profile.proofId
        )
          return reject('NOT_AVAILABLE', contract.revision);

        // The party has stood still since the battle; settle that time first as its own
        // persisted step so the proof transition below stays an exact delta.
        const caughtUp = await catchUpStationaryCompany({
          transaction,
          accountId,
          state: state as CompanyCombatAggregateState,
          atTick: clock.tick,
          requestKind: `FIRST_HUNT_${commandType}_CATCH_UP`,
        });
        if (caughtUp === undefined) return reject('NOT_AVAILABLE', contract.revision);
        state = caughtUp;

        const nextRevision = (BigInt(contract.revision) + 1n).toString();
        const receiptId = randomUUID();
        if (commandType === 'PICKUP') {
          if (proof.ground_item === null || proof.custodian_company_id !== null || !atObjective)
            return reject('NOT_AVAILABLE', contract.revision);
          const prepared = prepareFirstHuntProofPickup({
            previous: state,
            accountId,
            request,
            worldId,
            campaignTick: clock.tick,
            encounterId: admission.encounter_id,
            groundItem: proof.ground_item,
          });
          if (prepared.kind !== 'PREPARED')
            return reject(
              prepared.code === 'CAPACITY' ? 'CAPACITY' : 'NOT_AVAILABLE',
              contract.revision,
            );
          const sourceId = proofSourceId(admission.encounter_id);
          const response = await persistFirstHuntCompanyTransition({
            transaction,
            accountId,
            previous: state,
            next: prepared.next,
            commandId: request.commandId,
            receiptId,
            requestKey,
            publicRevision: nextRevision,
            operation: 'PICKUP',
            itemId: profile.proofId,
            transition: {
              operation: 'PICKUP',
              instanceId: profile.instanceId,
              sourceId,
              targetContainerId: request.payload.toContainerId,
            },
          });
          const updated = await transaction
            .updateTable('contract_instances')
            .set({ revision: nextRevision })
            .where('world_id', '=', worldId)
            .where('instance_id', '=', contract.instance_id)
            .where('revision', '=', contract.revision)
            .executeTakeFirst();
          if (Number(updated.numUpdatedRows) !== 1)
            throw new Error('FIRST HUNT contract revision CAS failed');
          return response;
        }

        if (
          proof.ground_item !== null ||
          !isFirstHuntProofCustodian(companyId, proof.custodian_company_id) ||
          proof.redeemed_company_id !== null ||
          proof.redemption_receipt_id !== null ||
          !isAtArea(state, terms.issuerLocation.siteId, terms.issuerLocation.areaId)
        )
          return reject('NOT_AVAILABLE', contract.revision);
        const physical = state.economy.physical;
        const proofItem = physical?.items.find(
          (item) => item.itemId === profile.proofId && item.tombstone === null,
        );
        const proofContainer = proofItem?.containerId
          ? physical?.containers.find(
              (container) => container.containerId === proofItem.containerId,
            )
          : undefined;
        if (
          !proofItem ||
          proofItem.quantity !== 1 ||
          proofItem.owner.kind !== 'COMPANY' ||
          proofItem.owner.id !== companyId ||
          !proofContainer ||
          proofContainer.access !== 'COMPANY' ||
          proofContainer.closed !== null ||
          proofContainer.location.kind !== 'AT' ||
          proofContainer.location.siteId !== terms.issuerLocation.siteId ||
          proofContainer.location.areaId !== terms.issuerLocation.areaId
        )
          return reject('NOT_AVAILABLE', contract.revision);
        if (
          profile.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
          worldState.questState?.outcome !== null
        )
          return reject('NOT_AVAILABLE', contract.revision);
        const activeCharacterIds = new Set<string>(
          state.economy.lifecycle.memberships
            .filter((membership) => membership.endedAt === null)
            .map((membership) => String(membership.characterId)),
        );
        if (
          (proofContainer.custodian.kind === 'COMPANY' &&
            proofContainer.custodian.id !== companyId) ||
          (proofContainer.custodian.kind === 'CHARACTER' &&
            !activeCharacterIds.has(proofContainer.custodian.id)) ||
          proofContainer.custodian.kind === 'WORLD'
        )
          return reject('NOT_AVAILABLE', contract.revision);

        const localPool = state.economy.finance.pools.find((pool) => pool.poolId === 'local');
        const recipient = localPool
          ? state.economy.finance.wallets.find(
              (wallet) =>
                wallet.walletId === localPool.walletId &&
                wallet.owner.kind === 'COMPANY' &&
                String(wallet.owner.id) === companyId,
            )
          : undefined;
        const rewardQ = BigInt(terms.rewardQ);
        if (!recipient) return reject('NOT_AVAILABLE', contract.revision);
        if (BigInt(worldState.walletQ) < rewardQ)
          return reject('INSUFFICIENT_FUNDS', contract.revision);
        const ordinaryPresentation =
          profile.instanceId === FIRST_HUNT_INSTANCE_ID
            ? undefined
            : prepareOrdinaryHuntProofPresentation({
                previous: state,
                profile,
                sourceId: proof.source_id,
              });
        if (profile.instanceId !== FIRST_HUNT_INSTANCE_ID && !ordinaryPresentation)
          return reject('NOT_AVAILABLE', contract.revision);
        const finance = receiveExternalPayment(state.economy.finance, {
          fromWalletId: worldState.walletId,
          toWalletId: recipient.walletId,
          recipient: { kind: 'COMPANY', id: companyId },
          amountQ: rewardQ,
          atTick: campaignTick(clock.tick),
          movementId: `first-hunt-presentation:${receiptId}`,
        });
        const nextCompanyRevision = canonicalRevision(
          (BigInt(state.economy.lifecycle.revision) + 1n).toString(),
        );
        const nextCompanyPublicRevision = publicRevision(
          (BigInt(state.economy.lifecycle.knowledge.revision) + 1n).toString(),
        );
        const next = readCompanyCombatAggregateState({
          ...state,
          economy: {
            ...state.economy,
            finance,
            ...(ordinaryPresentation === undefined
              ? {}
              : { physical: ordinaryPresentation.physical }),
            lifecycle: {
              ...state.economy.lifecycle,
              revision: nextCompanyRevision,
              knowledge: {
                ...state.economy.lifecycle.knowledge,
                revision: nextCompanyPublicRevision,
              },
            },
          },
        });
        await persistFirstHuntCompanyTransition({
          transaction,
          accountId,
          previous: state,
          next,
          commandId: request.commandId,
          receiptId,
          requestKey,
          publicRevision: nextRevision,
          operation: 'PRESENT',
          itemId: profile.proofId,
          transition: {
            operation: 'PRESENT',
            instanceId: profile.instanceId,
            sourceId: proof.source_id,
            ...(ordinaryPresentation === undefined
              ? {}
              : { issuerContainerId: ordinaryPresentation.containerId }),
            issuerWalletId: worldState.walletId,
            recipientWalletId: recipient.walletId,
            rewardQ: terms.rewardQ,
            atTick: clock.tick,
            worldWalletBeforeQ: worldState.walletQ,
            worldRevisionBefore: worldState.revision,
          },
          rewardQ: terms.rewardQ,
        });
        const updated = await transaction
          .updateTable('contract_instances')
          .set({ revision: nextRevision })
          .where('world_id', '=', worldId)
          .where('instance_id', '=', contract.instance_id)
          .where('revision', '=', contract.revision)
          .executeTakeFirst();
        if (Number(updated.numUpdatedRows) !== 1)
          throw new Error('FIRST HUNT contract revision CAS failed');
        return {
          schemaVersion: 1,
          commandId: request.commandId,
          ok: true,
          receiptId,
          publicRevision: nextRevision,
        };
      }
      const participation = prepareFirstHuntLifecycleTransition(
        {
          revision: contract.revision,
          ownerCompanyId: contract.owner_company_id,
          helperCompanyId: contract.helper_company_id,
          ownerJoin: ownerJoin ?? null,
          helperJoin: helperJoin ?? null,
        },
        commandType === 'ACCEPT' || commandType === 'HELP'
          ? {
              type: commandType,
              companyId,
              accountId,
              expectedRevision: request.expectedPublicRevision,
              expectedTermsDigest: (offer
                ? huntTermsDigest(offer)
                : contract.terms_digest
              ).toString('hex'),
              termsDigest: request.payload.termsDigest,
              // A company that already stands at a lair may take its reward there.
              atIssuer: atIssuer || (lair !== undefined && commandType === 'ACCEPT' && atObjective),
            }
          : commandType === 'LEAVE'
            ? {
                type: commandType,
                companyId,
                accountId,
                expectedRevision: request.expectedPublicRevision,
                encounterActive,
                allowOwnerWithdrawal: ownerMayWithdraw,
              }
            : {
                type: commandType,
                companyId,
                accountId,
                expectedRevision: request.expectedPublicRevision,
                publicRevision: state.economy.lifecycle.knowledge.revision,
                campaignTick: clock.tick,
                atObjective,
              },
      );
      if (participation.kind === 'REJECTED') return reject(participation.code, contract.revision);
      if (commandType === 'JOIN') {
        const { lifecycle, finance, physical } = state.economy;
        const party = lifecycle.parties[0];
        if (
          party &&
          physical &&
          lifecycle.characters.some(
            ({ identity, presence }) =>
              presence.fieldPartyId === party.partyId &&
              presence.availability === 'AVAILABLE' &&
              combatHandLoadout({ lifecycle, finance, physical }, identity.characterId).kind ===
                'incomplete',
          )
        )
          return reject('INCOMPLETE_LOADOUT', contract.revision);
      }
      const nextRevision = participation.next.revision;
      const values = {
        owner_company_id: participation.next.ownerCompanyId,
        helper_company_id: participation.next.helperCompanyId,
        owner_join:
          commandType === 'LEAVE' && role === 'HELPER' ? null : participation.next.ownerJoin,
        helper_join: participation.next.helperJoin,
        owner_join_attempt_no:
          commandType !== 'LEAVE' && participation.next.ownerJoin ? joinAttemptNo : null,
        helper_join_attempt_no: participation.next.helperJoin ? joinAttemptNo : null,
      };
      const proposedContract = { ...contract, ...values };
      const shouldActivate =
        commandType === 'JOIN' &&
        proposedContract.owner_join !== null &&
        (proposedContract.helper_company_id === null || proposedContract.helper_join !== null);
      const partnerJoin = role === 'OWNER' ? helperJoin : ownerJoin;
      if (shouldActivate && partnerJoin) {
        const partner = companyStates.get(partnerJoin.companyId);
        if (
          partner &&
          partnerJoin.publicRevision !== partner.economy.lifecycle.knowledge.revision &&
          isAtArea(partner, terms.objectiveLocation.siteId, terms.objectiveLocation.areaId, true)
        )
          return reject('JOIN_CONFIRMATION_EXPIRED', contract.revision);
      }
      const equipmentRejection = shouldActivate
        ? firstHuntOwnEquipmentRejection(state, companyId)
        : undefined;
      if (equipmentRejection)
        return reject('INCOMPATIBLE_ACTIVITY', contract.revision, equipmentRejection);
      const activeEncounterId = shouldActivate
        ? await admitFirstHuntInTransaction({
            transaction,
            worldId,
            contract: proposedContract,
            companyStates,
            world: worldState,
            atTick: clock.tick,
            admissionLight,
            now,
          })
        : undefined;
      if (shouldActivate && activeEncounterId === undefined)
        return reject('NOT_AVAILABLE', contract.revision);

      const signing = offer && signHeavyOrder(offer, companyId, clock.tick);
      const committed = await transaction
        .updateTable('contract_instances')
        .set({
          ...values,
          ...(signing && { terms: signing, terms_digest: huntTermsDigest(signing) }),
          revision: nextRevision,
        })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', contract.instance_id)
        .where('revision', '=', contract.revision)
        .executeTakeFirst();
      if (Number(committed.numUpdatedRows) !== 1)
        throw new Error('FIRST HUNT contract revision CAS failed');

      if (commandType === 'ACCEPT' || commandType === 'HELP')
        await grantHuntObjective(transaction, worldId, companyId, profile, now);
      if (commandType === 'LEAVE' && signed && role === 'OWNER') {
        if (signed.signedByCompanyId === companyId)
          await recordHeavyOrderAbandoned(transaction, {
            worldId,
            companyId,
            companyRevision: state.economy.lifecycle.revision,
            instanceId: profile.instanceId,
            atTick: clock.tick,
          });
        // A helper that stays may still finish the work. Without one it is over for everybody.
        if (values.owner_company_id === null)
          await updateHuntWorldRow(transaction, worldState, {
            revision: (BigInt(worldState.revision) + 1n).toString(),
            walletQ: '0',
          });
      }
      for (const displacedId of displacedCompanyIds)
        await recordLairTakeover(transaction, {
          worldId,
          companyId: displacedId,
          companyRevision: companyStates.get(displacedId)!.economy.lifecycle.revision,
          instanceId: profile.instanceId,
        });
      if (leftHelperId !== null)
        await recordLeftHelper(transaction, {
          worldId,
          companyId: leftHelperId,
          companyRevision: companyStates.get(leftHelperId)!.economy.lifecycle.revision,
          instanceId: profile.instanceId,
        });

      const receiptId = randomUUID();
      const receiptSnapshot = await transaction
        .selectFrom('company_snapshots')
        .select('canonical_revision')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirst();
      if (!receiptSnapshot) throw new Error('FIRST HUNT receipt company root is unavailable');
      const response: Extract<FirstHuntCommandResponseDto, { ok: true }> = {
        schemaVersion: 1,
        commandId: request.commandId,
        ok: true,
        receiptId,
        publicRevision: nextRevision,
      };
      await persistFirstHuntReceipt(transaction, {
        worldId,
        companyId,
        commandId: request.commandId,
        receiptId,
        requestKey,
        response,
        expectedCanonicalRevision: receiptSnapshot.canonical_revision,
      });
      return response;
    },
    (result) =>
      result.ok ||
      ('result' in result && result.result === 'ISSUER_REFUSED_OFFER' && !!result.receiptId),
  );
}

/** Diagnose a missing enabled off-hand requirement in the requesting company's party. */
export function firstHuntOwnEquipmentRejection(
  state: CompanyCombatAggregateState,
  requestingCompanyId: string,
): 'INCOMPLETE_WEAPON_PAIR' | undefined {
  const lifecycle = state.economy.lifecycle;
  if (lifecycle.companyId !== requestingCompanyId || !state.economy.physical) return undefined;
  const party = lifecycle.parties[0];
  if (!party) return undefined;

  const physical = state.economy.physical;
  for (const character of lifecycle.characters) {
    if (
      character.presence.fieldPartyId !== party.partyId ||
      character.presence.availability !== 'AVAILABLE' ||
      character.presence.encounterBindingId !== null
    )
      continue;
    const equipped = physical.items.filter(
      (item) =>
        item.tombstone === null && item.equipped?.characterId === character.identity.characterId,
    );
    const mains = equipped.filter((item) => item.equipped!.slots.includes('MAIN_HAND'));
    if (mains.length !== 1) continue;
    const weapon = COMPANY_CATALOGUE.items.find((item) => item.id === mains[0]!.definitionId);
    if (
      weapon?.enabled !== true ||
      weapon.kind !== 'weapon' ||
      weapon.hands !== 1 ||
      mains[0]!.equipped!.slots.length !== 1 ||
      !weapon.requiresOffHand
    )
      continue;
    const requiredOffHand = COMPANY_CATALOGUE.items.find(
      (item) => item.id === weapon.requiresOffHand,
    );
    if (requiredOffHand?.enabled !== true || requiredOffHand.slot !== 'OFF_HAND') continue;
    const hasRequiredOffHand = equipped.some(
      (item) =>
        item.definitionId === requiredOffHand.id && item.equipped!.slots.includes('OFF_HAND'),
    );
    if (!hasRequiredOffHand) return 'INCOMPLETE_WEAPON_PAIR';
  }
  return undefined;
}

async function persistWhoseWolvesStateCommand(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly worldId: string;
  readonly companyId: string;
  readonly world: FirstHuntWorldState;
  readonly contract: ContractRow;
  readonly questState: WhoseWolvesQuestState;
  readonly request: Extract<FirstHuntCommandDto, { readonly type: 'OBSERVE' | 'REPORT_SPARED' }>;
  readonly requestKey: string;
}): Promise<FirstHuntCommandResponseDto> {
  const { transaction, worldId, companyId, world, contract, questState, request, requestKey } =
    input;
  const nextRevision = (BigInt(contract.revision) + 1n).toString();
  await updateHuntWorldRow(transaction, world, {
    revision: (BigInt(world.revision) + 1n).toString(),
    questState,
  });
  const updated = await transaction
    .updateTable('contract_instances')
    .set({ revision: nextRevision })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', contract.instance_id)
    .where('revision', '=', contract.revision)
    .executeTakeFirst();
  if (Number(updated.numUpdatedRows) !== 1)
    throw new Error('FIRST HUNT contract revision CAS failed');

  const receiptId = randomUUID();
  const receiptSnapshot = await transaction
    .selectFrom('company_snapshots')
    .select('canonical_revision')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirst();
  if (!receiptSnapshot) throw new Error('FIRST HUNT receipt company root is unavailable');
  const response = {
    schemaVersion: 1 as const,
    commandId: request.commandId,
    ok: true as const,
    receiptId,
    publicRevision: nextRevision,
  };
  await persistFirstHuntReceipt(transaction, {
    worldId,
    companyId,
    commandId: request.commandId,
    receiptId,
    requestKey,
    response,
    expectedCanonicalRevision: receiptSnapshot.canonical_revision,
  });
  return response;
}

async function persistIssuerRefusalReceipt(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly worldId: string;
  readonly companyId: string;
  readonly commandId: string;
  readonly requestKey: string;
  readonly publicRevision: string;
}): Promise<FirstHuntCommandResponseDto> {
  const { transaction, worldId, companyId, commandId, requestKey, publicRevision } = input;
  const receiptId = randomUUID();
  const receiptSnapshot = await transaction
    .selectFrom('company_snapshots')
    .select('canonical_revision')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirst();
  if (!receiptSnapshot) throw new Error('FIRST HUNT receipt company root is unavailable');
  const response: Extract<
    FirstHuntCommandResponseDto,
    { readonly result: 'ISSUER_REFUSED_OFFER' }
  > = {
    schemaVersion: 1,
    commandId,
    ok: false,
    receiptId,
    publicRevision,
    result: 'ISSUER_REFUSED_OFFER',
  };
  await persistFirstHuntReceipt(transaction, {
    worldId,
    companyId,
    commandId,
    receiptId,
    requestKey,
    response,
    expectedCanonicalRevision: receiptSnapshot.canonical_revision,
  });
  return response;
}

interface StoredBounty {
  readonly paid: boolean;
  readonly companies: readonly (string | null | undefined)[];
}

/** Bounties that this world opened before lairs replaced them, with who took part and was paid. */
async function readBounties(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<ReadonlyMap<string, StoredBounty>> {
  const profiles = HUNT_PROFILES.filter((profile) => profile.bounty);
  const contracts = await executor
    .selectFrom('contract_instances')
    .select(['instance_id', 'owner_company_id', 'helper_company_id'])
    .where('world_id', '=', worldId)
    .where(
      'instance_id',
      'in',
      profiles.map((profile) => profile.instanceId),
    )
    .execute();
  const paid = await executor
    .selectFrom('world_proof_claims')
    .select(['item_id', 'custodian_company_id'])
    .where('world_id', '=', worldId)
    .where('redemption_receipt_id', 'is not', null)
    .where(
      'item_id',
      'in',
      profiles.map((profile) => profile.proofId),
    )
    .execute();
  return new Map(
    contracts.map((contract) => {
      const proofId = huntProfile(contract.instance_id)!.proofId;
      const claim = paid.find((entry) => entry.item_id === proofId);
      return [
        contract.instance_id,
        {
          paid: claim !== undefined,
          companies: [
            contract.owner_company_id,
            contract.helper_company_id,
            claim?.custodian_company_id,
          ],
        },
      ];
    }),
  );
}

/** Persist the public raid fact lazily on a read, but never before its due tick. */
async function materializeWhoseWolvesRaidIfDue(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
): Promise<void> {
  const profile = huntProfile(WHOSE_WOLVES_INSTANCE_ID);
  if (!profile) throw new Error('Whose-wolves runtime profile is unavailable');
  const clock = await readWorldClock(transaction, worldId, new Date(), true);
  const row = await selectHuntWorldRow(transaction, worldId, profile, true);
  if (!row) return;
  const world = readHuntWorldState(worldId, profile, row);
  if (!world.questState) return;
  const questState = matureWhoseWolvesRaid(world.questState, clock.tick);
  // Retained worlds may have recorded the raid before it had a playable encounter.
  const outcome = (questState ?? world.questState).outcome;
  if (
    outcome?.kind !== 'PACK_KILLED' ||
    outcome.raidAtTick === undefined ||
    outcome.raidAtTick !== outcome.raidDueTick ||
    BigInt(outcome.raidAtTick) > BigInt(clock.tick)
  )
    return;
  const raid = huntProfile(RAID_CAMP_INSTANCE_ID)!;
  if (!(await selectHuntWorldRow(transaction, worldId, raid, false)))
    await ensureHuntGenesisInTransaction(transaction, worldId, raid);
  if (!questState) return;
  await updateHuntWorldRow(transaction, world, {
    revision: (BigInt(world.revision) + 1n).toString(),
    questState,
  });

  const contract = await transaction
    .selectFrom('contract_instances')
    .select(['instance_id', 'revision'])
    .where('world_id', '=', worldId)
    .where('instance_id', '=', profile.instanceId)
    .forUpdate()
    .executeTakeFirst();
  if (!contract) throw new Error('Whose-wolves contract is unavailable');
  const nextRevision = (BigInt(contract.revision) + 1n).toString();
  const updated = await transaction
    .updateTable('contract_instances')
    .set({ revision: nextRevision })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', profile.instanceId)
    .where('revision', '=', contract.revision)
    .executeTakeFirst();
  if (Number(updated.numUpdatedRows) !== 1)
    throw new Error('FIRST HUNT contract revision CAS failed');
}

/** What every hunt view of one request shares, read once. */
interface HuntViewer {
  readonly accountId: string;
  readonly companyId: string | undefined;
  readonly company: Awaited<ReturnType<typeof loadCompanyAggregate>>;
  readonly finished: ReadonlySet<string>;
  readonly today: number;
  /** Only to tell on the card of a lair whether its people walk outside. */
  readonly bands: readonly WorldBand[];
  /** The company's past work, read when the first heavy offer asks for it. */
  readonly readDealings: () => Promise<readonly Dealing[]>;
}

async function readHuntViewer(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  accountId: string,
  today: number,
): Promise<HuntViewer> {
  const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
  let dealings: Promise<readonly Dealing[]> | undefined;
  return {
    accountId,
    companyId,
    company: companyId ? await loadCompanyAggregate(transaction, worldId, companyId) : undefined,
    finished: await readFinishedHuntHolders(transaction, worldId),
    today,
    bands: await readWorldBands(transaction, worldId),
    readDealings: () =>
      (dealings ??= companyId
        ? readCompanyRecord(transaction, worldId, companyId)
        : Promise.resolve([])),
  };
}

/** One hunt contract as the viewing company knows it. */
async function readHuntView(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  profile: HuntProfile,
  viewer: HuntViewer,
): Promise<FirstHuntReadResponseDto | null> {
  const { accountId, companyId, company, finished: finishedHolders, readDealings } = viewer;
  const storedContract = await readContract(transaction, worldId, profile.instanceId);
  if (!storedContract) return null;
  const worldRow = await selectHuntWorldRow(transaction, worldId, profile, false);
  const worldState = worldRow ? readHuntWorldState(worldId, profile, worldRow) : undefined;
  const attempt = worldState ? await readHuntAttempt(transaction, worldState) : undefined;
  let whoseWolvesState = worldState?.questState;
  if (
    !whoseWolvesState &&
    companyId &&
    profile.issuerId === WHOSE_WOLVES_ISSUER_ID &&
    profile.instanceId !== WHOSE_WOLVES_INSTANCE_ID
  ) {
    const whoseWolvesProfile = huntProfile(WHOSE_WOLVES_INSTANCE_ID);
    const whoseWolvesRow = whoseWolvesProfile
      ? await selectHuntWorldRow(transaction, worldId, whoseWolvesProfile, false)
      : undefined;
    if (whoseWolvesProfile && whoseWolvesRow)
      whoseWolvesState = readHuntWorldState(worldId, whoseWolvesProfile, whoseWolvesRow).questState;
  }
  const companyWhoseWolvesState =
    profile.instanceId === WHOSE_WOLVES_INSTANCE_ID ? whoseWolvesState : undefined;
  const whoseWolvesCompany =
    companyId && whoseWolvesState
      ? whoseWolvesState.companies.find((entry) => entry.companyId === companyId)
      : undefined;
  const admission = attempt?.admission;
  const encounter = admission
    ? await transaction
        .selectFrom('encounters')
        .select(['id', 'status', 'state'])
        .where('id', '=', admission.encounter_id)
        .executeTakeFirst()
    : undefined;
  const storedProof = admission
    ? await transaction
        .selectFrom('world_proof_claims')
        .select([
          'item_id',
          'source_id',
          'ground_item',
          'custodian_company_id',
          'redeemed_company_id',
          'redemption_receipt_id',
        ])
        .where('world_id', '=', worldId)
        .where('source_id', '=', proofSourceId(admission.encounter_id))
        .executeTakeFirst()
    : undefined;
  // Others see the seats of a finished company as free. Its own record and closed hunts stay.
  const finished = new Set([...finishedHolders].filter((id) => id !== companyId));
  const contract =
    storedProof?.redemption_receipt_id || worldState?.questState?.outcome
      ? storedContract
      : releaseFinishedHuntSeats(storedContract, finished);
  const proof =
    storedProof?.custodian_company_id &&
    storedProof.redemption_receipt_id === null &&
    finished.has(storedProof.custodian_company_id)
      ? {
          ...storedProof,
          ground_item: createGroundProof(worldId, storedProof.source_id, profile),
          custodian_company_id: null,
        }
      : storedProof;
  const role =
    companyId && contract.owner_company_id === companyId
      ? 'OWNER'
      : companyId && contract.helper_company_id === companyId
        ? 'HELPER'
        : 'NONE';
  const personal = readHeavyOrder(profile.instanceId)
    ? await readHeavyOrderView({
        executor: transaction,
        worldId,
        companyId,
        readDealings,
        profile,
        storedTerms: storedContract.terms,
      })
    : undefined;
  const settled = Boolean(proof?.redemption_receipt_id);
  const closed = personal?.signedByCompanyId !== undefined && worldState?.walletQ === '0';
  const state = settled
    ? 'SETTLED'
    : closed
      ? 'EXPIRED'
      : proof?.custodian_company_id
        ? 'PROOF_HELD'
        : encounter?.status === 'active'
          ? 'ENCOUNTER_ACTIVE'
          : contract.owner_company_id === null
            ? 'OFFERED'
            : proof
              ? 'PROOF_AVAILABLE'
              : 'ACTIVE';
  const proofCompanyId =
    companyId &&
    ((proof?.custodian_company_id === companyId && proof.redemption_receipt_id === null) ||
      (profile.instanceId === FIRST_HUNT_INSTANCE_ID && proof?.redeemed_company_id === companyId))
      ? companyId
      : undefined;
  const physicalProof = company?.economy.physical?.items.find(
    (item) => item.itemId === proof?.item_id && item.tombstone === null,
  );
  const yourProof =
    proof && proofCompanyId && physicalProof?.containerId
      ? {
          itemId: proof.item_id,
          containerId: physicalProof.containerId,
          redemption: proof.redemption_receipt_id ? ('REDEEMED' as const) : ('UNREDEEMED' as const),
        }
      : null;
  const terminal =
    encounter && admission
      ? huntTerminalSummary(encounter, admission.effects_applied_at, company)
      : undefined;
  const joinAttemptNo = attempt?.joinAttemptNo ?? attempt?.admission?.attempt_no ?? 1;
  const ownJoin =
    role === 'OWNER' && contract.owner_join_attempt_no === joinAttemptNo
      ? readJoinIntent(contract.owner_join, contract.owner_company_id)
      : role === 'HELPER' && contract.helper_join_attempt_no === joinAttemptNo
        ? readJoinIntent(contract.helper_join, contract.helper_company_id)
        : undefined;
  const joinConfirmationExpired =
    state === 'ACTIVE' &&
    attempt?.joinAttemptNo !== undefined &&
    ownJoin !== undefined &&
    ownJoin.publicRevision !== company?.economy.lifecycle.knowledge.revision;
  const lair = readLair(profile.instanceId);
  const takenOver =
    lair !== undefined &&
    companyId !== undefined &&
    role === 'NONE' &&
    storedProof === undefined &&
    (await readLairTakeover(transaction, worldId, companyId, profile.instanceId));
  // A battle can start as soon as the owner wants it, so it learns whom it would leave behind.
  const helper =
    role === 'OWNER' &&
    state === 'ACTIVE' &&
    company &&
    attempt?.joinAttemptNo !== undefined &&
    !worldState?.questState?.outcome &&
    contract.helper_company_id !== null
      ? await readHelperView(transaction, {
          worldId,
          profile,
          owner: company,
          helperCompanyId: contract.helper_company_id,
          confirmedRevision:
            contract.helper_join_attempt_no === joinAttemptNo
              ? readJoinIntent(contract.helper_join, contract.helper_company_id)?.publicRevision
              : undefined,
        })
      : undefined;
  const startedWithoutYou =
    companyId !== undefined &&
    role === 'NONE' &&
    admission !== undefined &&
    ['ACTIVE', 'ENCOUNTER_ACTIVE', 'PROOF_AVAILABLE', 'PROOF_HELD'].includes(state) &&
    (await wasHelperLeft(transaction, worldId, companyId, profile.instanceId));
  const untouched =
    admission === undefined &&
    storedContract.owner_company_id === null &&
    storedContract.helper_company_id === null;
  const body: FirstHuntReadResponseDto = {
    schemaVersion: 1,
    publicRevision: contract.revision,
    contract: contract
      ? {
          instanceId: profile.instanceId as HuntInstanceId,
          definitionEdition: profile.profileId,
          termsDigest: personal?.termsDigest ?? contract.terms_digest.toString('hex'),
          terms: personal?.terms ?? huntTerms(profile),
          yourRole: role,
          knownState: state,
          yourJoinIntent: ownJoin !== undefined && !joinConfirmationExpired,
          ...(joinConfirmationExpired ? { joinConfirmationExpired: true } : {}),
          helperSlot: contract.helper_company_id ? 'OCCUPIED' : 'AVAILABLE',
          ...(helper ? { helper } : {}),
          ...(startedWithoutYou ? { startedWithoutYou } : {}),
          encounterId: admission?.encounter_id ?? null,
          ...(terminal ? { terminal } : {}),
          // Outsiders need it to see that a lost attempt left room for help.
          repeatAvailable: attempt?.repeatAvailable === true && state !== 'EXPIRED',
          ...(state === 'SETTLED' && companyId && proof?.redeemed_company_id === companyId
            ? { rewardReceived: true as const }
            : {}),
          ...(companyWhoseWolvesState
            ? {
                whoseWolves: {
                  findings: whoseWolvesFindingsFor(companyWhoseWolvesState, companyId).map(
                    (finding) => finding.findingId,
                  ),
                  ...(companyWhoseWolvesState.outcome
                    ? { outcome: companyWhoseWolvesState.outcome.kind }
                    : {}),
                  ...(companyWhoseWolvesState.outcome?.raidAtTick
                    ? { raidAtTick: companyWhoseWolvesState.outcome.raidAtTick }
                    : {}),
                  ...(whoseWolvesGuideEntitlement(
                    companyWhoseWolvesState,
                    companyId,
                    WHOSE_WOLVES_GUIDE_ORIGIN_SITE_ID,
                    WHOSE_WOLVES_GUIDE_DESTINATION_SITE_ID,
                  )
                    ? { guideAvailable: true }
                    : {}),
                  ...(whoseWolvesCompany
                    ? {
                        issuerRefusalPending: whoseWolvesCompany.refusalPending,
                        ...(whoseWolvesCompany.deniedOfferInstanceId
                          ? { deniedOfferInstanceId: whoseWolvesCompany.deniedOfferInstanceId }
                          : {}),
                      }
                    : {}),
                },
              }
            : {}),
          ...(whoseWolvesState &&
          profile.issuerId === WHOSE_WOLVES_ISSUER_ID &&
          whoseWolvesOfferWasRefused(whoseWolvesState, companyId, profile.instanceId)
            ? { issuerRefusedOffer: true }
            : {}),
          ...(lair
            ? {
                lair: projectLair(lair, viewer.today, {
                  untouched,
                  takenOver,
                  band: bandSentBy(viewer.bands, lair),
                }),
              }
            : {}),
          ...(personal ? { heavy: personal.heavy } : {}),
          pickupTargets:
            companyId &&
            (role === 'OWNER' || role === 'HELPER') &&
            proof?.ground_item !== null &&
            proof?.ground_item !== undefined &&
            admission !== undefined &&
            admission.effects_applied_at !== null &&
            encounter?.status === 'resolved' &&
            company &&
            isAtArea(company, profile.objectiveLocation.siteId, profile.objectiveLocation.areaId) &&
            company.economy.lifecycle.characters.some(
              (character) =>
                character.presence.location.kind === 'AT' &&
                character.presence.location.siteId === profile.objectiveLocation.siteId &&
                character.presence.location.areaId === profile.objectiveLocation.areaId &&
                canPerform(character, 'travel'),
            )
              ? firstHuntPickupTargets(
                  company,
                  accountId,
                  companyId,
                  profile,
                  admission.encounter_id,
                  proof.ground_item,
                )
              : [],
          yourProof,
        }
      : null,
  };
  return personal && body.contract && !isHeavyOrderShown(body.contract, personal, companyId)
    ? { schemaVersion: 1, publicRevision: '0', contract: null }
    : body;
}

async function readHelperView(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly profile: HuntProfile;
    readonly owner: CompanyCombatAggregateState;
    readonly helperCompanyId: string;
    readonly confirmedRevision: string | undefined;
  },
): Promise<NonNullable<FirstHuntContractViewDto['helper']> | undefined> {
  const { worldId, profile, owner, helperCompanyId, confirmedRevision } = input;
  // An unreadable save of the other company must not close the owner's board.
  const helper = await loadCompanyAggregate(transaction, worldId, helperCompanyId).catch(
    (error: unknown) => {
      if (error instanceof TypeError) return undefined;
      throw error;
    },
  );
  const companyName = helper?.economy.lifecycle.company?.name;
  if (!helper || companyName === undefined) return undefined;
  const { siteId, areaId } = profile.objectiveLocation;
  return {
    companyName,
    ready: isHelperReady({
      profile,
      owner,
      helper,
      confirmedRevision,
      helperAtObjective: isAtArea(helper, siteId, areaId, true),
    }),
  };
}

function compareIds(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

async function readContract(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  instanceId: string,
): Promise<ContractRow | undefined> {
  const row = await transaction
    .selectFrom('contract_instances')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .executeTakeFirst();
  return row;
}

async function readUnpaidProofBearer(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  profile: HuntProfile,
): Promise<string | undefined> {
  const claim = await transaction
    .selectFrom('world_proof_claims')
    .select('custodian_company_id')
    .where('world_id', '=', worldId)
    .where('item_id', '=', profile.proofId)
    .where('redemption_receipt_id', 'is', null)
    .executeTakeFirst();
  return claim?.custodian_company_id ?? undefined;
}

/** MILL-02 accepts a lawful night sighting or one company's paired tracks and keeper report. */
async function millBeastUnlocked(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
): Promise<boolean> {
  const profile = ordinaryContractProfile('ci.m1.mill-worker.01');
  if (!profile) return false;
  const row = await transaction
    .selectFrom('ordinary_contracts')
    .select('state')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', profile.instanceId)
    .executeTakeFirst();
  if (!row) return false;
  const state = readOrdinaryContractState(profile, row.state);
  const holders = new Set(state.facts.map((fact) => fact.companyId));
  return (
    state.facts.some((fact) => fact.slotId === 'mill-worker-lawful-night-threat-observation') ||
    [...holders].some((companyId) =>
      MILL_BEAST_UNLOCK_SLOTS.every((slotId) =>
        state.facts.some((fact) => fact.companyId === companyId && fact.slotId === slotId),
      ),
    )
  );
}

interface StoredJoinIntent {
  readonly companyId: string;
  readonly accountId: string;
  readonly publicRevision: string;
  readonly campaignTick: string;
}

function readJoinIntent(value: unknown, companyId: string | null): StoredJoinIntent | undefined {
  if (value === null) return undefined;
  if (
    !companyId ||
    !isRecord(value) ||
    Object.keys(value).length !== 4 ||
    value['companyId'] !== companyId ||
    !isNonEmpty(value['accountId']) ||
    !isDecimal(value['publicRevision']) ||
    !isDecimal(value['campaignTick'])
  )
    return undefined;
  return {
    companyId,
    accountId: value['accountId'],
    publicRevision: value['publicRevision'],
    campaignTick: value['campaignTick'],
  };
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isDecimal(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value);
}

function isAtArea(
  state: Awaited<ReturnType<typeof loadCompanyAggregate>> & {},
  siteId: string,
  areaId: string,
  allowImmobile = false,
): boolean {
  if (!state) return false;
  const lifecycle = state.economy.lifecycle;
  return lifecycle.parties.some((party) => {
    if (party.location.kind !== 'AT' || party.location.siteId !== siteId) return false;
    const members = lifecycle.characters.filter(
      (character) => character.presence.fieldPartyId === party.partyId,
    );
    return (
      members.length > 0 &&
      members.every(
        (character) =>
          character.presence.location.kind === 'AT' &&
          character.presence.location.siteId === siteId &&
          character.presence.location.areaId === areaId &&
          (allowImmobile
            ? character.presence.availability === 'AVAILABLE' &&
              character.presence.encounterBindingId === null
            : canPerform(character, 'travel')),
      )
    );
  });
}

function readAcceptedResponse(
  value: unknown,
  commandId: string,
): FirstHuntCommandResponseDto | undefined {
  if (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'ok' in value &&
    value.ok === true &&
    'commandId' in value &&
    value.commandId === commandId &&
    'receiptId' in value &&
    typeof value.receiptId === 'string' &&
    'publicRevision' in value &&
    typeof value.publicRevision === 'string'
  )
    return value as FirstHuntCommandResponseDto;
  if (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 6 &&
    'schemaVersion' in value &&
    value.schemaVersion === 1 &&
    'ok' in value &&
    value.ok === false &&
    'commandId' in value &&
    value.commandId === commandId &&
    'receiptId' in value &&
    typeof value.receiptId === 'string' &&
    'publicRevision' in value &&
    typeof value.publicRevision === 'string' &&
    'result' in value &&
    value.result === 'ISSUER_REFUSED_OFFER'
  )
    return value as unknown as FirstHuntCommandResponseDto;
  return undefined;
}

function proofSourceId(encounterId: string): string {
  return `encounter:${encounterId}:terminal`;
}

function firstHuntPickupTargets(
  state: CompanyCombatAggregateState,
  accountId: string,
  companyId: string,
  profile: HuntProfile,
  encounterId: string,
  groundItem: unknown,
): readonly FirstHuntPickupTargetDto[] {
  const physical = state.economy.physical;
  if (!physical) return [];
  const proofDefinition = COMPANY_CATALOGUE.items.find(
    (entry) => entry.id === profile.proofDefinitionId && entry.enabled,
  );
  if (!proofDefinition) return [];

  const activeCharacterIds = new Set<string>(
    state.economy.lifecycle.memberships
      .filter((membership) => membership.endedAt === null)
      .map((membership) => String(membership.characterId)),
  );
  return physical.containers
    .filter((container) => {
      const companyOwned =
        (container.custodian.kind === 'COMPANY' && container.custodian.id === companyId) ||
        (container.custodian.kind === 'CHARACTER' &&
          activeCharacterIds.has(container.custodian.id));
      return (
        companyOwned &&
        container.access === 'COMPANY' &&
        container.closed === null &&
        (container.kind === 'CARRIED' ||
          container.kind === 'PARTY_SUPPLY' ||
          container.kind === 'STATIC') &&
        container.location.kind === 'AT' &&
        container.location.siteId === profile.objectiveLocation.siteId &&
        container.location.areaId === profile.objectiveLocation.areaId &&
        availableContainerG(physical, container.containerId) >= proofDefinition.weightG &&
        prepareFirstHuntProofPickup({
          previous: state,
          accountId,
          request: {
            schemaVersion: 1,
            commandId: 'first-hunt-pickup-target-preview',
            expectedPublicRevision: state.economy.lifecycle.knowledge.revision,
            type: 'PICKUP',
            payload: { instanceId: profile.instanceId, toContainerId: container.containerId },
          },
          worldId: state.economy.lifecycle.worldId,
          campaignTick: state.economy.lifecycle.campaignTick,
          encounterId,
          groundItem,
        }).kind === 'PREPARED'
      );
    })
    .toSorted((left, right) =>
      left.containerId < right.containerId ? -1 : left.containerId > right.containerId ? 1 : 0,
    )
    .map((container) => ({
      containerId: container.containerId,
      label:
        container.kind === 'CARRIED'
          ? 'Carried container'
          : container.kind === 'PARTY_SUPPLY'
            ? 'Party supply'
            : 'Container',
      availableWeightG: String(availableContainerG(physical, container.containerId)),
    }));
}
