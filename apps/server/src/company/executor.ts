import {
  prepareDueContinuousMovement,
  persistDueContinuousMovementRoute,
  settleDueContinuousMovementInTransaction,
} from '../world/continuous-movement.js';
import { readPartyRoute } from '../world/repository.js';
import { randomUUID } from 'node:crypto';
import { prepareDismissal } from './dismissal.js';
import {
  locateCarriedCompanyPurse,
  locateMemberPurses,
  readCarriedSupplyPurse,
  readShelves,
  storedShelves,
} from './supplies.js';
import {
  ordinaryCommandIntent,
  ordinaryCommandSucceeded,
  ordinaryLearningStateSatisfies,
} from './ordinary-command.js';
import { observeLocalPayees } from './payroll-observation.js';
import { payrollCommandIntent } from './payroll-intent.js';
import type { PayrollRequest } from './payroll-intent.js';
import { equipAccess, itemTransferAccess, prepareItemRepair } from './item-transfer.js';
import { chapelCareMoneyAccess, prepareCompanyCareFulfillment } from './care.js';
import {
  foulWellCarePriceQ,
  foulWellHerbalistRemoved,
  readFoulWellOutcome,
} from '../contracts/foul-well-state.js';
import { readLocalPrices } from '../contracts/company-record.js';
import { readLocalSituations } from '../contracts/situations.js';
import { assignmentFunding } from './assignment-funding.js';
import { observeLocalRecruit } from './observation.js';
import {
  attachRecruitGenesis,
  localCompanyContacts,
  lockLocalRecruitOffer,
  recruitHireTerms,
} from './recruitment.js';
import { executeRecruitTryout } from './recruit-tryout.js';
import { settleElapsedInterval } from './settled-interval.js';
import { readGearShelf, readLastMarketTradeTick } from './market-trades.js';
import {
  prepareSupplyPurchase,
  GEAR_SHOP_SITE,
  isGearGoodId,
  marketPurseQ,
  repairUnitStock,
  campaignTick,
  canonicalJson,
  canonicalRevision,
  canonicalStateJson,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  checkFreshCompanyRevision,
  companySourceKey,
  learningStartResourceIds,
  parseCompanyCommand,
  prepareCompanyEconomy,
  prepareCompanyEconomyWithLearning,
  preparePartyTravelArrival,
  preparePartyTravelDeparture,
  prepareFreeMovementStart,
  prepareFreeMovementStop,
  prepareFreeMovementReroute,
  continuePartyRouteExecution,
  preparePartyRouteExecutionArrival,
  preparePartyRouteExecutionDeparture,
  readCompanyCombatAggregateState,
  publicRevision,
  huntProfile,
  campaignDay,
  isHiringClosed,
} from '@warwrit/game-core';
import type {
  CompanyCommand,
  CampSiteEvidence,
  CompanyCombatAggregateState,
  EconomyContext,
  FoodFulfillmentEvidence,
  LocalMoneyAccess,
  PracticeContext,
  SafeServiceOffer,
  TrustedTransitSegment,
  PartyRouteExecution,
} from '@warwrit/game-core';
import type {
  CompanyCommandAcceptedDto,
  CompanyCommandRejectionDto,
  FirstHuntCommandAcceptedDto,
  OrdinaryPlayerCompanyCommandV2Dto,
} from '@warwrit/protocol';
import type { Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import {
  findOwnedCompanyId,
  lockCompanyAggregate,
  readCompanyCommandReceipt,
  readCompanySourceReceipt,
  updateCompanyAggregateWithExternalReceipt,
  updateCompanyAggregateWithReceipt,
} from './repository.js';
import type { FirstHuntExternalCompanyTransition } from './repository.js';
import {
  prepareStationaryFoodFacts,
  prepareTravelFoodFacts,
  travelAdvanceSourceEventId,
} from './travel-food.js';
import type { TravelFoodRouteBoundary } from './travel-food.js';
import { readWorldClock } from '../world/clock.js';
import type { WorldClockReading } from '../world/clock.js';
import { localSiteHasHostiles } from './local-safe-place.js';
import {
  KAMENNY_BROD_GUARD_COURSE,
  KAMENNY_BROD_GUARD_RETRAINING,
  courseAdvanceCommand,
  courseMoneyAccess,
  courseProviderWalletId,
  courseResourceIds,
  courseSourceForStart,
  retrainingSourceForStart,
  ensureCourseProvider,
  prepareCourseAdvance,
  prepareCourseInterruption,
  prepareCourseStop,
} from './courses.js';
import { commitLearningObservation } from './learning-observation.js';
import {
  guardServiceOfferId,
  prepareGuardServiceMoneyAccess,
  prepareGuardServiceOffer,
} from './guard-service.js';

const preparedCompanyCommand: unique symbol = Symbol('prepared-company-command');
const worldRequestKeyFields = ['commandId', 'companyId', 'kind', 'requestKey', 'worldId'];

export interface CompanyWorldRequestIdentity {
  readonly kind: 'WORLD_REQUEST';
  readonly worldId: string;
  readonly companyId: string;
  readonly commandId: string;
  /** Canonicalized, authenticated outer request body. It excludes execution time and trusted facts. */
  readonly requestKey: string;
}

export function stableCompanyRequestKey(identity: CompanyWorldRequestIdentity): string {
  validateWorldRequestIdentity(identity);
  return canonicalJson(identity);
}

export type CompanyReceiptLookup =
  | { readonly kind: 'NOT_FOUND' }
  | { readonly kind: 'REPLAY'; readonly response: CompanyCommandAcceptedDto }
  | { readonly kind: 'REJECTED'; readonly response: CompanyCommandRejectionDto };

export interface TrustedCompanyCommandInput {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly lockedPriorState: CompanyCombatAggregateState;
  readonly command: unknown;
  readonly stableRequestKey: string;
  readonly expectedPublicRevision: string;
  readonly context: EconomyContext & Pick<PracticeContext, 'practiceFacts'>;
  readonly travelMode?: TrustedCompanyTravelEffect['kind'];
  readonly travelFoodRouteBoundary?: TravelFoodRouteBoundary;
}

interface PreparedTrustedCompanyCommand {
  readonly [preparedCompanyCommand]: true;
  readonly accountId: string;
  readonly command: Extract<CompanyCommand, { readonly type: 'AdvanceCampaign' }>;
  readonly stableRequestKey: string;
  readonly expectedPublicRevision: string;
  readonly priorState: CompanyCombatAggregateState;
  readonly nextState: CompanyCombatAggregateState;
  readonly requestKey: string;
  readonly sourceKey: string;
  readonly response: CompanyCommandAcceptedDto;
  readonly events: readonly { readonly eventId: string; readonly event: Readonly<object> }[];
  readonly travelMode: TrustedCompanyTravelEffect['kind'];
  readonly trustedTransitSegments: readonly TrustedTransitSegment[];
}

export type TrustedCompanyTravelEffect =
  | {
      readonly kind: 'FREE_MOVEMENT_START';
      readonly input: Omit<Parameters<typeof prepareFreeMovementStart>[0], 'root'>;
    }
  | {
      readonly kind: 'FREE_MOVEMENT_SETTLE';
      readonly input: Omit<Parameters<typeof prepareFreeMovementStop>[0], 'root'>;
    }
  | {
      readonly kind: 'FREE_MOVEMENT_REROUTE';
      readonly input: Omit<Parameters<typeof prepareFreeMovementReroute>[0], 'root'>;
    }
  | {
      readonly kind: 'DEPARTURE';
      readonly input: Omit<Parameters<typeof preparePartyTravelDeparture>[0], 'root'>;
    }
  | {
      readonly kind: 'ARRIVAL';
      readonly input: Omit<Parameters<typeof preparePartyTravelArrival>[0], 'root'>;
    }
  | {
      readonly kind: 'EXECUTION_DEPARTURE';
      readonly input: Omit<Parameters<typeof preparePartyRouteExecutionDeparture>[0], 'root'>;
    }
  | {
      readonly kind: 'EXECUTION_ARRIVAL';
      readonly input: Omit<Parameters<typeof preparePartyRouteExecutionArrival>[0], 'root'>;
    }
  | {
      readonly kind: 'EXECUTION_CONTINUATION';
      readonly input: Omit<Parameters<typeof continuePartyRouteExecution>[0], 'root'>;
    };

export type TrustedCompanyCommandPreparation =
  | { readonly kind: 'PREPARED'; readonly prepared: PreparedTrustedCompanyCommand }
  | { readonly kind: 'REPLAY'; readonly response: CompanyCommandAcceptedDto }
  | { readonly kind: 'REJECTED'; readonly response: CompanyCommandRejectionDto };

export type OrdinaryCompanyCommandExecution =
  | { readonly kind: 'COMMITTED'; readonly response: CompanyCommandAcceptedDto }
  | {
      readonly kind: 'REJECTED';
      readonly statusCode: number;
      readonly response: CompanyCommandRejectionDto;
    };

/**
 * Execute the two ordinary player commands whose complete durable effects and public readback
 * are currently available. All other V2 command types stay fail-closed.
 */
export async function executeOrdinaryPlayerCompanyCommand(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly expectedCompanyId: string | undefined;
  readonly worldId: string;
  readonly request: OrdinaryPlayerCompanyCommandV2Dto;
  readonly requestKey: string;
  readonly now: Date;
}): Promise<OrdinaryCompanyCommandExecution> {
  const rejectRequest = (
    code: CompanyCommandRejectionDto['code'],
    revision = '0',
    statusCode = 409,
  ): OrdinaryCompanyCommandExecution => ({
    kind: 'REJECTED',
    statusCode,
    response: { commandId: input.request.commandId, ok: false, publicRevision: revision, code },
  });

  if (!input.expectedCompanyId || input.requestKey !== canonicalJson(input.request)) {
    return rejectRequest('INVALID_COMMAND', '0', 400);
  }

  const account = await input.transaction
    .selectFrom('identity_accounts')
    .select('id')
    .where('id', '=', input.accountId)
    .forUpdate()
    .executeTakeFirst();
  if (!account) return rejectRequest('NOT_AUTHORIZED', '0', 401);

  const companyId = await findOwnedCompanyId(input.transaction, input.worldId, input.accountId);
  if (!companyId || companyId !== input.expectedCompanyId)
    return rejectRequest('NOT_AUTHORIZED', '0', 403);

  const previous = await lockCompanyAggregate(input.transaction, input.worldId, companyId);
  if (!previous) throw new Error('Owned company snapshot is unavailable');
  let previousLifecycle = previous.economy.lifecycle;

  // A durable exact retry answers before public freshness or a new clock boundary.
  const existingReceipt = await readCompanyCommandReceipt(
    input.transaction,
    input.worldId,
    companyId,
    input.request.commandId,
  );
  if (existingReceipt) {
    if (existingReceipt.requestKey !== input.requestKey)
      return rejectRequest('IDEMPOTENCY_CONFLICT', previousLifecycle.knowledge.revision);
    const replay = acceptedReceipt(existingReceipt.response, input.request.commandId);
    return replay
      ? { kind: 'COMMITTED', response: replay }
      : rejectRequest('INVALID_COMMAND', previousLifecycle.knowledge.revision);
  }

  let state = previous;
  let lifecycle = state.economy.lifecycle;
  if (input.request.expectedPublicRevision !== lifecycle.knowledge.revision)
    return rejectRequest('STALE_REVISION', lifecycle.knowledge.revision);

  if (
    input.request.type !== 'BuySupplies' &&
    input.request.type !== 'PayClaims' &&
    input.request.type !== 'RequestDeparture' &&
    input.request.type !== 'Recruit' &&
    input.request.type !== 'TryOutRecruit' &&
    input.request.type !== 'JoinFieldParty' &&
    input.request.type !== 'ResolveNickname' &&
    input.request.type !== 'RenameCompany' &&
    input.request.type !== 'ChoosePerk' &&
    input.request.type !== 'EquipItem' &&
    input.request.type !== 'RepairItem' &&
    input.request.type !== 'ApplyCare' &&
    input.request.type !== 'TransferItem' &&
    input.request.type !== 'BeginFieldCamp' &&
    input.request.type !== 'EndFieldCamp' &&
    input.request.type !== 'SetAssignment' &&
    input.request.type !== 'StartLearning' &&
    input.request.type !== 'StartRetraining' &&
    input.request.type !== 'StopLearning' &&
    input.request.type !== 'AcceptSafeService' &&
    input.request.type !== 'AmendSafeService' &&
    input.request.type !== 'EndSafeService'
  )
    return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  const clock = await readWorldClock(input.transaction, input.worldId, input.now, true);
  if (
    (input.request.type === 'AcceptSafeService' ||
      input.request.type === 'AmendSafeService' ||
      input.request.type === 'EndSafeService') &&
    BigInt(clock.tick) > BigInt(state.economy.finance.processedTick)
  ) {
    const caughtUp = await catchUpStationaryCompany({
      transaction: input.transaction,
      accountId: input.accountId,
      state,
      atTick: clock.tick,
      requestKind: input.request.type,
      clock,
    });
    if (!caughtUp) return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    state = caughtUp;
    lifecycle = state.economy.lifecycle;
    previousLifecycle = lifecycle;
    if (input.request.expectedPublicRevision !== lifecycle.knowledge.revision)
      return rejectRequest('STALE_REVISION', lifecycle.knowledge.revision);
  }
  const route = lifecycle.parties[0]
    ? await readPartyRoute(
        input.transaction,
        input.worldId,
        companyId,
        lifecycle.parties[0].partyId,
        true,
      )
    : undefined;
  let courseInterruptionEvents: readonly Readonly<object>[] = [];
  const activeCourse = state.learning.tasks.tasks.find(
    (task) =>
      !task.stop &&
      !task.terminal &&
      (task.start.quote.sourceVersion === KAMENNY_BROD_GUARD_COURSE.sourceVersion ||
        task.start.quote.sourceVersion === KAMENNY_BROD_GUARD_RETRAINING.sourceVersion),
  );
  if (
    input.request.type !== 'StartLearning' &&
    input.request.type !== 'StartRetraining' &&
    input.request.type !== 'StopLearning' &&
    activeCourse
  ) {
    const task = activeCourse.start.command.payload;
    const changesAccess =
      (input.request.type === 'SetAssignment' &&
        input.request.payload.characterId === task.characterId &&
        input.request.payload.assignment === 'RECOVERY') ||
      (input.request.type === 'RequestDeparture' &&
        input.request.payload.characterId === task.characterId) ||
      (input.request.type === 'TransferItem' &&
        learningStartResourceIds(activeCourse.start).includes(input.request.payload.itemId)) ||
      input.request.type === 'BeginFieldCamp';
    if (changesAccess || BigInt(clock.tick) > BigInt(lifecycle.campaignTick)) {
      const commandId = `course-boundary-${input.request.commandId}`;
      const food = prepareStationaryFoodFacts(state, clock.tick, commandId);
      if (food.kind !== 'PREPARED')
        return rejectRequest(mapDomainError(food.reason), lifecycle.knowledge.revision);
      const command = courseAdvanceCommand(state, clock.tick, commandId);
      const prepared = changesAccess
        ? prepareCourseInterruption({
            state,
            commandId,
            sourceEventId: `course-interruption-${input.request.commandId}`,
            atTick: clock.tick,
            reason: 'PREREQUISITES',
            physicalFacts: food.facts,
          })
        : command && prepareCourseAdvance({ state, command, physicalFacts: food.facts });
      if (!prepared || prepared.kind !== 'PREPARED')
        return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
      state = prepared.next;
      courseInterruptionEvents = prepared.events;
    }
  }
  const due = prepareDueContinuousMovement(state, route, clock, input.request.commandId);
  state = due.state;
  lifecycle = state.economy.lifecycle;
  if (
    state.encounter.active !== null ||
    lifecycle.parties.some(
      (party) => party.location.kind === 'TRANSIT' || party.location.kind === 'MOVING',
    ) ||
    (BigInt(clock.tick) > BigInt(lifecycle.campaignTick) &&
      input.request.type !== 'StopLearning' &&
      state.learning.tasks.tasks.some((task) => !task.stop && !task.terminal))
  )
    return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  // Resolve local access against the locked company after settling movement.
  const transfer =
    input.request.type === 'TransferItem'
      ? itemTransferAccess(state, input.request.payload, clock.tick)
      : undefined;
  if (transfer) state = transfer.state;
  const repair =
    input.request.type === 'RepairItem'
      ? prepareItemRepair(state, input.request.payload, clock.tick)
      : undefined;
  const equip =
    input.request.type === 'EquipItem'
      ? equipAccess(state, input.request.payload, clock.tick)
      : undefined;
  if (equip) state = equip.state;
  const itemAccess = equip?.access ?? transfer?.access ?? repair?.access;
  if (
    (input.request.type === 'EquipItem' ||
      input.request.type === 'TransferItem' ||
      input.request.type === 'RepairItem') &&
    itemAccess === undefined
  )
    return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);

  if (
    input.request.type === 'SetAssignment' ||
    input.request.type === 'AcceptSafeService' ||
    input.request.type === 'AmendSafeService' ||
    (input.request.type === 'ApplyCare' && input.request.payload.mode === 'CHAPEL')
  ) {
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    state = locateCarriedCompanyPurse(state, carriedPurse);
  }
  let chapelCareAccess: ReturnType<typeof chapelCareMoneyAccess>;
  let preparedCareFulfillment: ReturnType<typeof prepareCompanyCareFulfillment>;
  if (input.request.type === 'ApplyCare' && input.request.payload.mode === 'CHAPEL') {
    const outcome = await readFoulWellOutcome(input.transaction, input.worldId);
    const priceQ = foulWellCarePriceQ(outcome, companyId);
    chapelCareAccess = chapelCareMoneyAccess(state, input.request.payload.providerId, clock.tick);
    preparedCareFulfillment = chapelCareAccess
      ? prepareCompanyCareFulfillment(state, input.request.payload, input.worldId, clock.tick, {
          chapelPriceQ: priceQ,
          moneyAccessEvidenceId: chapelCareAccess.id,
        })
      : undefined;
  } else if (input.request.type === 'ApplyCare') {
    preparedCareFulfillment = prepareCompanyCareFulfillment(
      state,
      input.request.payload,
      input.worldId,
      clock.tick,
    );
  }
  if (input.request.type === 'ApplyCare' && preparedCareFulfillment === undefined)
    return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
  let chapelCashRow: { readonly revision: string; readonly chapel_cash_q: string } | undefined;
  if (preparedCareFulfillment?.channel === 'CHAPEL') {
    await input.transaction
      .insertInto('settlement_supplies')
      .values({
        world_id: input.worldId,
        site_id: 'kamenny-brod',
        revision: '0',
        ...storedShelves(readShelves('kamenny-brod', undefined, clock.tick), clock.tick),
        chapel_cash_q: '0',
        cash_q: '0',
      })
      .onConflict((conflict) => conflict.columns(['world_id', 'site_id']).doNothing())
      .execute();
    chapelCashRow = await input.transaction
      .selectFrom('settlement_supplies')
      .select(['revision', 'chapel_cash_q'])
      .where('world_id', '=', input.worldId)
      .where('site_id', '=', 'kamenny-brod')
      .forUpdate()
      .executeTakeFirstOrThrow();
  }

  const assignmentEvidence =
    input.request.type === 'SetAssignment'
      ? prepareLocalAssignmentEvidence(
          state,
          input.worldId,
          companyId,
          input.request.payload.characterId,
          input.request.payload.assignment,
          clock.tick,
        )
      : undefined;
  if (input.request.type === 'SetAssignment' && assignmentEvidence === undefined)
    return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);

  // A field camp needs a server-attested site: the party stands still where no living
  // hostile is present. Striking a camp names the open agreement; nothing else is chosen.
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  const openCamp =
    party === undefined
      ? undefined
      : state.economy.finance.maintenance.find(
          (mode) =>
            mode.kind === 'FIELD_CAMP' && mode.partyId === party.partyId && mode.endedAt === null,
        );
  let campSite: CampSiteEvidence | undefined;
  if (input.request.type === 'BeginFieldCamp') {
    if (!party || party.location.kind !== 'AT' || openCamp)
      return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    campSite = {
      kind: 'CAMP_SITE',
      id: randomUUID(),
      companyId,
      worldId: input.worldId,
      revision: canonicalRevision(lifecycle.revision),
      sourceEventId: randomUUID(),
      atTick: campaignTick(clock.tick),
      partyId: party.partyId,
      location: party.location,
      stationary: true,
      conflict: await localSiteHasHostiles(input.transaction, input.worldId, party.location.siteId),
    };
    if (campSite.conflict) return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
  }
  if (input.request.type === 'EndFieldCamp' && !openCamp)
    return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  if (
    input.request.type === 'BuySupplies' &&
    input.request.payload.goodId === 'MEDICAL_UNIT' &&
    input.request.payload.siteId === 'bereznyak' &&
    party?.location.kind === 'AT' &&
    party.location.siteId === 'bereznyak' &&
    foulWellHerbalistRemoved(
      await readFoulWellOutcome(input.transaction, input.worldId),
      clock.tick,
    )
  )
    return rejectRequest('OUT_OF_STOCK', lifecycle.knowledge.revision);

  let safeServiceOffer: SafeServiceOffer | undefined;
  let safeServiceMoneyAccess: LocalMoneyAccess | undefined;
  let safeServiceAgreement = state.economy.finance.maintenance.find(
    (mode) => mode.kind === 'SAFE_SERVICE' && mode.endedAt === null,
  );
  if (input.request.type === 'AcceptSafeService' || input.request.type === 'AmendSafeService') {
    if (
      await localSiteHasHostiles(
        input.transaction,
        input.worldId,
        KAMENNY_BROD_GUARD_COURSE.location.siteId,
      )
    )
      return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    const offerId = guardServiceOfferId(
      input.worldId,
      companyId,
      lifecycle.knowledge.revision,
      clock.tick,
    );
    if (
      (input.request.type === 'AcceptSafeService' && input.request.payload.offerId !== offerId) ||
      input.request.payload.quoteRevision !== lifecycle.knowledge.revision
    )
      return rejectRequest('STALE_REVISION', lifecycle.knowledge.revision);
    const preparedOffer = prepareGuardServiceOffer({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      offerId,
    });
    if (!preparedOffer.offer)
      return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    state = preparedOffer.state;
    lifecycle = state.economy.lifecycle;
    safeServiceOffer = preparedOffer.offer;
    safeServiceMoneyAccess = prepareGuardServiceMoneyAccess({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      evidenceId: randomUUID(),
    });
    if (!safeServiceMoneyAccess)
      return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    safeServiceAgreement = state.economy.finance.maintenance.find(
      (mode) => mode.kind === 'SAFE_SERVICE' && mode.endedAt === null,
    );
  }
  if (
    input.request.type === 'EndSafeService' &&
    (!safeServiceAgreement ||
      safeServiceAgreement.agreementId !== input.request.payload.agreementId)
  )
    return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  // A stationary company whose root lags the world clock settles the elapsed food
  // from its own carried stock inside this same command; nothing is invented.
  const food = prepareStationaryFoodFacts(state, clock.tick, input.request.commandId);
  if (food.kind !== 'PREPARED')
    return rejectRequest(
      food.reason === 'INSUFFICIENT_ITEMS' ? 'INSUFFICIENT_ITEMS' : 'UNSUPPORTED_ACTION',
      lifecycle.knowledge.revision,
    );
  const foodFacts = food.facts;

  let courseStart: { readonly walletId: string; readonly accessEvidenceId: string } | undefined;
  let retrainingStart: { readonly walletId: string; readonly accessEvidenceId: string } | undefined;
  if (input.request.type === 'StartLearning') {
    const location = KAMENNY_BROD_GUARD_COURSE.location;
    const offeredResources = courseResourceIds(state);
    const requestedResources = input.request.payload.resourceIds;
    const activeLearning = state.learning.tasks.tasks.some((task) => !task.stop && !task.terminal);
    if (
      input.request.payload.courseId !== KAMENNY_BROD_GUARD_COURSE.id ||
      activeLearning ||
      party?.location.kind !== 'AT' ||
      party.location.siteId !== location.siteId ||
      party.location.areaId !== location.areaId ||
      localCompanyContacts(state, companyId, location).length === 0 ||
      requestedResources.length === 0 ||
      new Set(requestedResources).size !== requestedResources.length ||
      requestedResources.some((itemId) => !offeredResources.includes(itemId))
    )
      return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    state = ensureCourseProvider(locateCarriedCompanyPurse(state, carriedPurse));
    lifecycle = state.economy.lifecycle;
    const walletId = courseProviderWalletId(input.worldId, companyId);
    const accessEvidenceId = `course-access-${input.request.commandId}`;
    const access = courseMoneyAccess({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      evidenceId: accessEvidenceId,
      recipientWalletIds: [walletId],
    });
    if (!access) return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    courseStart = { walletId, accessEvidenceId };
  }
  if (input.request.type === 'StartRetraining') {
    const location = KAMENNY_BROD_GUARD_RETRAINING.location;
    const activeLearning = state.learning.tasks.tasks.some((task) => !task.stop && !task.terminal);
    const requested = input.request.payload;
    const pairOffered = KAMENNY_BROD_GUARD_RETRAINING.perkPairs.some(
      (pair) => pair.oldPerkId === requested.oldPerkId && pair.newPerkId === requested.newPerkId,
    );
    const learner = lifecycle.characters.find(
      (character) => character.identity.characterId === requested.characterId,
    );
    if (
      requested.courseId !== KAMENNY_BROD_GUARD_RETRAINING.id ||
      !pairOffered ||
      !learner ||
      !learner.perks.includes(requested.oldPerkId) ||
      learner.perks.includes(requested.newPerkId) ||
      activeLearning ||
      party?.location.kind !== 'AT' ||
      party.location.siteId !== location.siteId ||
      party.location.areaId !== location.areaId ||
      !localCompanyContacts(state, companyId, location).includes(requested.characterId)
    )
      return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    state = ensureCourseProvider(locateCarriedCompanyPurse(state, carriedPurse));
    lifecycle = state.economy.lifecycle;
    const walletId = courseProviderWalletId(input.worldId, companyId);
    const accessEvidenceId = `retraining-access-${input.request.commandId}`;
    const access = courseMoneyAccess({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      evidenceId: accessEvidenceId,
      recipientWalletIds: [walletId],
    });
    if (!access) return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    retrainingStart = { walletId, accessEvidenceId };
  }

  if (input.request.type === 'PayClaims')
    return executePayrollPayment({
      transaction: input.transaction,
      accountId: input.accountId,
      worldId: input.worldId,
      companyId,
      request: input.request,
      requestKey: input.requestKey,
      previous,
      state,
      due,
      atTick: clock.tick,
      foodFacts,
      courseEvents: courseInterruptionEvents,
    });

  if (input.request.type === 'RequestDeparture') {
    const { characterId } = input.request.payload;
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    const located = locateMemberPurses(locateCarriedCompanyPurse(state, carriedPurse));
    const dismissal = prepareDismissal(located.economy, {
      worldId: input.worldId,
      companyId,
      accountId: input.accountId,
      characterId,
      atTick: campaignTick(clock.tick),
      commandId: input.request.commandId,
      sourceEventId: randomUUID(),
      poolId: 'local',
      carriedPurse,
      foodFacts,
    });
    if (dismissal.kind !== 'PREPARED')
      return rejectRequest(mapDomainError(dismissal.error), lifecycle.knowledge.revision);
    const next = readCompanyCombatAggregateState({ ...located, economy: dismissal.next });
    const { revision, knowledge } = next.economy.lifecycle;
    const response: CompanyCommandAcceptedDto = {
      commandId: input.request.commandId,
      ok: true,
      publicRevision: knowledge.revision,
    };
    await updateCompanyAggregateWithReceipt(
      input.transaction,
      previousLifecycle.revision,
      revision,
      next,
      {
        command: dismissal.command,
        receipt: {
          receiptId: randomUUID(),
          commandId: input.request.commandId,
          sourceKey: companySourceKey(dismissal.command),
          requestKey: input.requestKey,
          response,
          resultingRevision: revision,
        },
        auditEvents: [
          ...courseInterruptionEvents,
          ...due.events,
          ...dismissal.events,
          {
            type: 'CompanionDismissed',
            commandId: input.request.commandId,
            characterId,
            paidQ: dismissal.paidQ,
            atTick: clock.tick,
          },
        ].map((event) => ({ eventId: randomUUID(), revision, event })),
      },
    );
    await persistDueContinuousMovementRoute(input.transaction, due);
    return { kind: 'COMMITTED', response };
  }

  if (input.request.type === 'BuySupplies') {
    const { unitPriceQ, ...payload } = input.request.payload;
    const parsed = parseCompanyCommand({
      schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
      commandId: input.request.commandId,
      worldId: input.worldId,
      companyId,
      actorRef: { kind: 'PLAYER', id: input.accountId },
      expectedRevision: lifecycle.knowledge.revision,
      campaignTick: clock.tick,
      rulesetId: COMPANY_RULESET_ID,
      type: 'BuySupplies',
      payload,
    });
    if (!parsed.ok || parsed.command.type !== 'BuySupplies')
      return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
    const settled = settleElapsedInterval(state, clock.tick, foodFacts);
    if (!settled) return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    const siteId = payload.siteId;
    const row = await input.transaction
      .selectFrom('settlement_supplies')
      .selectAll()
      .where('world_id', '=', input.worldId)
      .where('site_id', '=', siteId)
      .forUpdate()
      .executeTakeFirst();
    const goodId = payload.goodId ?? 'RATION';
    const cashQ = row ? String(row.cash_q) : '0';
    // The world clock is already locked for this transaction. A legacy world's
    // first shop is materialized only after an accepted exchange, never on rejection.
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    const purchase = prepareSupplyPurchase(
      settled,
      parsed.command,
      {
        worldId: input.worldId,
        siteId,
        revision: row ? String(row.revision) : '0',
        ...readShelves(siteId, row, clock.tick),
        repairUnits: repairUnitStock(siteId, row?.repair_units_sold ?? 0, clock.tick),
        ...(isGearGoodId(goodId) && {
          gear: {
            [goodId]: (await readGearShelf(input.transaction, input.worldId, [goodId], clock.tick))[
              goodId
            ].left,
          },
        }),
        chapelCashQ: row ? String(row.chapel_cash_q) : '0',
        cashQ:
          siteId === GEAR_SHOP_SITE
            ? marketPurseQ(
                cashQ,
                await readLastMarketTradeTick(input.transaction, input.worldId),
                clock.tick,
              )
            : cashQ,
      },
      carriedPurse,
      {
        local: await readLocalPrices(input.transaction, {
          worldId: input.worldId,
          companyId,
          siteId,
          today: campaignDay(clock.tick),
        }),
        quotedQ: unitPriceQ,
      },
    );
    if (purchase.kind !== 'PREPARED')
      return rejectRequest(purchase.code, lifecycle.knowledge.revision);
    const repairUnitsSold =
      (row?.repair_units_sold ?? 0) +
      (goodId === 'REPAIR_UNIT' ? input.request.payload.quantity : 0);
    const next = readCompanyCombatAggregateState({ ...state, economy: purchase.next });
    const response: CompanyCommandAcceptedDto = {
      commandId: input.request.commandId,
      ok: true,
      publicRevision: next.economy.lifecycle.knowledge.revision,
    };
    await updateCompanyAggregateWithReceipt(
      input.transaction,
      previousLifecycle.revision,
      next.economy.lifecycle.revision,
      next,
      {
        command: parsed.command,
        receipt: {
          receiptId: randomUUID(),
          commandId: input.request.commandId,
          sourceKey: companySourceKey(parsed.command),
          requestKey: input.requestKey,
          response,
          resultingRevision: next.economy.lifecycle.revision,
        },
        auditEvents: [
          ...courseInterruptionEvents.map((event) => ({
            eventId: randomUUID(),
            revision: next.economy.lifecycle.revision,
            event,
          })),
          ...due.events.map((event) => ({
            eventId: randomUUID(),
            revision: next.economy.lifecycle.revision,
            event,
          })),
          {
            eventId: randomUUID(),
            revision: next.economy.lifecycle.revision,
            event: {
              type: 'SuppliesPurchased',
              commandId: input.request.commandId,
              siteId,
              quantity: input.request.payload.quantity,
              ...(goodId === 'RATION' ? {} : { goodId }),
              costQ: purchase.costQ,
              shopRevision: purchase.shop.revision,
              atTick: clock.tick,
            },
          },
        ],
      },
    );
    await input.transaction
      .insertInto('settlement_supplies')
      .values({
        world_id: input.worldId,
        site_id: siteId,
        revision: purchase.shop.revision,
        ...storedShelves(purchase.shop, clock.tick),
        repair_units_sold: repairUnitsSold,
        chapel_cash_q: purchase.shop.chapelCashQ,
        cash_q: purchase.shop.cashQ,
      })
      .onConflict((conflict) =>
        conflict.columns(['world_id', 'site_id']).doUpdateSet({
          revision: purchase.shop.revision,
          ...storedShelves(purchase.shop, clock.tick),
          repair_units_sold: repairUnitsSold,
          chapel_cash_q: purchase.shop.chapelCashQ,
          cash_q: purchase.shop.cashQ,
        }),
      )
      .execute();
    await persistDueContinuousMovementRoute(input.transaction, due);
    return { kind: 'COMMITTED', response };
  }

  if (input.request.type === 'TryOutRecruit' || input.request.type === 'Recruit') {
    const place = lifecycle.parties[0]?.location;
    const situations =
      place?.kind === 'AT'
        ? await readLocalSituations(
            input.transaction,
            input.worldId,
            place.siteId,
            campaignDay(clock.tick),
          )
        : [];
    if (isHiringClosed(situations))
      return rejectRequest('OUT_OF_STOCK', lifecycle.knowledge.revision);
  }

  if (input.request.type === 'TryOutRecruit') {
    const tryout = await executeRecruitTryout({
      transaction: input.transaction,
      accountId: input.accountId,
      companyId,
      request: input.request,
      requestKey: input.requestKey,
      previousRevision: previousLifecycle.revision,
      state,
      tick: clock.tick,
      foodFacts,
      priorEvents: [...courseInterruptionEvents, ...due.events],
    });
    if (tryout.kind === 'REFUSED') return rejectRequest(tryout.code, lifecycle.knowledge.revision);
    await persistDueContinuousMovementRoute(input.transaction, due);
    return tryout;
  }

  let recruitOffer: Awaited<ReturnType<typeof lockLocalRecruitOffer>>;
  let hireTerms: ReturnType<typeof recruitHireTerms> | undefined;
  if (input.request.type === 'Recruit') {
    recruitOffer = await lockLocalRecruitOffer(
      input.transaction,
      state,
      companyId,
      input.request.payload,
    );
    if (!recruitOffer) return rejectRequest('OUT_OF_STOCK', lifecycle.knowledge.revision);
    hireTerms = recruitHireTerms(
      recruitOffer,
      await readLocalPrices(input.transaction, {
        worldId: input.worldId,
        companyId,
        siteId: recruitOffer.site_id,
        today: campaignDay(clock.tick),
      }),
    );
    if ((input.request.payload.signingQ ?? hireTerms.signingQ) !== hireTerms.signingQ)
      return rejectRequest('STALE_REVISION', lifecycle.knowledge.revision);
    const carriedPurse = await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      companyId,
      input.accountId,
    );
    state = locateCarriedCompanyPurse(state, carriedPurse);
    const withGenesis = attachRecruitGenesis(state, recruitOffer);
    if (!withGenesis) return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
    state = withGenesis;
    lifecycle = state.economy.lifecycle;
  }

  const meetingEvidenceId = input.request.type === 'JoinFieldParty' ? randomUUID() : undefined;
  const commandValue = {
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: input.request.commandId,
    worldId: input.worldId,
    companyId,
    actorRef: { kind: 'PLAYER', id: input.accountId },
    expectedRevision: publicRevision(lifecycle.knowledge.revision),
    campaignTick: campaignTick(clock.tick),
    rulesetId: COMPANY_RULESET_ID,
    ...ordinaryCommandIntent(input.request, companyId, {
      repair,
      partyId: party?.partyId,
      openAgreementId: openCamp?.agreementId,
      meetingEvidenceId,
      characterId:
        input.request.type === 'Recruit'
          ? recruitOffer?.character_id
          : input.request.type === 'JoinFieldParty'
            ? input.request.payload.characterId
            : undefined,
      offerId:
        safeServiceOffer?.id ??
        (input.request.type === 'AcceptSafeService'
          ? guardServiceOfferId(input.worldId, companyId, lifecycle.knowledge.revision, clock.tick)
          : recruitOffer?.offer_id),
      offerRevision: recruitOffer?.offer_revision,
      siteEligibilityId: campSite?.id,
      accessEvidenceId: itemAccess?.id,
      careEvidenceId: preparedCareFulfillment?.id,
      careDefinitionId: preparedCareFulfillment?.careDefinitionId,
      carePoolId:
        preparedCareFulfillment?.channel === 'CHAPEL' ? preparedCareFulfillment.poolId : undefined,
      assignmentEvidenceId: assignmentEvidence?.duty.id,
      assignmentLocationId: assignmentEvidence?.duty.location.siteId,
      assignmentFundingPoolId: assignmentEvidence?.duty.fundingPoolId,
    }),
  };

  const parsed = parseCompanyCommand(commandValue);
  if (!parsed.ok) return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);

  const recruitEvidence =
    input.request.type === 'Recruit' && recruitOffer && hireTerms
      ? {
          id: recruitOffer.offer_id,
          sourceEventId: recruitOffer.offer_id,
          worldId: input.worldId,
          companyId,
          revision: lifecycle.revision,
          atTick: campaignTick(clock.tick),
          kind: 'RECRUIT' as const,
          characterId: recruitOffer.character_id,
          basis: 'PAID' as const,
          offerRevision: recruitOffer.offer_revision,
          expiresAt: campaignTick((BigInt(clock.tick) + 1n).toString()),
          signingQ: hireTerms.signingQ,
          dailyWageMilli: hireTerms.dailyWageMilli,
          itemIds: [],
        }
      : undefined;
  const meetingEvidence =
    input.request.type === 'JoinFieldParty' && party?.location.kind === 'AT'
      ? {
          id: meetingEvidenceId!,
          sourceEventId: input.request.commandId,
          worldId: input.worldId,
          companyId,
          revision: lifecycle.revision,
          atTick: campaignTick(clock.tick),
          kind: 'MEETING' as const,
          characterId: input.request.payload.characterId,
          partyId: party.partyId,
          location: { ...party.location },
        }
      : undefined;
  const recruitWallet = recruitOffer?.wallet as { readonly walletId: string } | undefined;
  const serviceTerms =
    recruitOffer && recruitWallet && hireTerms
      ? {
          id: randomUUID(),
          sourceEventId: recruitOffer.offer_id,
          worldId: input.worldId,
          companyId,
          revision: lifecycle.revision,
          atTick: campaignTick(clock.tick),
          kind: 'SERVICE_TERMS' as const,
          characterId: recruitOffer.character_id,
          poolId: 'local',
          recipient: { kind: 'CHARACTER' as const, id: recruitOffer.character_id },
          signingWalletId: recruitWallet.walletId,
          rates: hireTerms.rates,
        }
      : undefined;
  const localMoneyAccess =
    input.request.type === 'Recruit' &&
    recruitOffer &&
    recruitWallet &&
    party?.location.kind === 'AT'
      ? createRecruitMoneyAccess(
          state,
          input.worldId,
          companyId,
          party.location,
          clock.tick,
          recruitWallet.walletId,
        )
      : undefined;
  if (input.request.type === 'Recruit' && (!serviceTerms || !localMoneyAccess))
    return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);

  const context = {
    worldId: input.worldId,
    companyId,
    principal: { kind: 'PLAYER' as const, id: input.accountId },
    publicRevision: lifecycle.knowledge.revision,
    canonicalRevision: lifecycle.revision,
    atTick: campaignTick(clock.tick),
    completeGraph: true,
    // The player commands a camp through the people standing with the party.
    contactIds: recruitOffer
      ? [recruitOffer.character_id, ...localCompanyContacts(state, companyId, party?.location)]
      : input.request.type === 'JoinFieldParty'
        ? [input.request.payload.characterId]
        : itemAccess
          ? [itemAccess.operatorId]
          : preparedCareFulfillment
            ? [preparedCareFulfillment.providerId]
            : assignmentEvidence
              ? assignmentEvidence.contactIds
              : input.request.type === 'AcceptSafeService' ||
                  input.request.type === 'AmendSafeService' ||
                  input.request.type === 'EndSafeService'
                ? [
                    ...(safeServiceOffer ? [safeServiceOffer.providerId] : []),
                    ...localCompanyContacts(state, companyId, party?.location),
                  ]
                : (input.request.type === 'BeginFieldCamp' ||
                      input.request.type === 'EndFieldCamp') &&
                    party
                  ? lifecycle.characters
                      .filter((character) => character.presence.fieldPartyId === party.partyId)
                      .map((character) => character.identity.characterId)
                  : [],
    facts: [
      ...(recruitEvidence ? [recruitEvidence] : []),
      ...(meetingEvidence ? [meetingEvidence] : []),
      ...(assignmentEvidence ? [assignmentEvidence.duty] : []),
    ],
    financeFacts: [
      ...(campSite ? [campSite] : []),
      ...(safeServiceOffer ? [safeServiceOffer] : []),
      ...(safeServiceMoneyAccess ? [safeServiceMoneyAccess] : []),
      ...(serviceTerms ? [serviceTerms] : []),
      ...(localMoneyAccess ? [localMoneyAccess] : []),
      ...(assignmentEvidence?.moneyAccess ? [assignmentEvidence.moneyAccess] : []),
      ...(chapelCareAccess ? [chapelCareAccess] : []),
    ],
    physicalFacts: [
      ...foodFacts,
      ...(itemAccess ? [itemAccess] : []),
      ...(preparedCareFulfillment ? [preparedCareFulfillment] : []),
    ],
    practiceFacts: [],
  };
  if (input.request.type === 'StartLearning') {
    if (parsed.command.type !== 'StartLearning' || !courseStart)
      return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
    const access = courseMoneyAccess({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      evidenceId: courseStart.accessEvidenceId,
      recipientWalletIds: [courseStart.walletId],
    });
    if (!access) return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    const source = courseSourceForStart({
      command: parsed.command,
      revision: lifecycle.revision,
      providerWalletId: courseStart.walletId,
      accessEvidenceId: courseStart.accessEvidenceId,
    });
    const courseContext = {
      ...context,
      contactIds: [
        ...localCompanyContacts(state, companyId, source.location),
        source.providerId!,
        source.learnerId,
      ],
      financeFacts: [...context.financeFacts, access],
      learningFacts: [source],
    };
    const prepared = prepareCompanyEconomyWithLearning(
      { economy: state.economy, learning: state.learning },
      parsed.command,
      courseContext,
      {
        taskId: `learning-${input.request.commandId}`,
        effectId: `course-start-${input.request.commandId}`,
        intervals: [],
      },
    );
    if (prepared.kind !== 'PREPARED')
      return rejectRequest(
        prepared.error === 'UNPAID_OBLIGATIONS'
          ? 'INSUFFICIENT_FUNDS'
          : mapDomainError(prepared.error),
        lifecycle.knowledge.revision,
      );
    const nextState = readCompanyCombatAggregateState({
      ...state,
      economy: prepared.next.economy,
      learning: prepared.next.learning,
    });
    return commitOrdinaryCourseCommand({
      transaction: input.transaction,
      previousRevision: previousLifecycle.revision,
      request: input.request,
      requestKey: input.requestKey,
      command: parsed.command,
      state: nextState,
      events: prepared.receipt.events,
      due,
    });
  }
  if (input.request.type === 'StartRetraining') {
    if (parsed.command.type !== 'StartRetraining' || !retrainingStart)
      return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
    const access = courseMoneyAccess({
      state,
      worldId: input.worldId,
      companyId,
      atTick: clock.tick,
      evidenceId: retrainingStart.accessEvidenceId,
      recipientWalletIds: [retrainingStart.walletId],
    });
    if (!access) return rejectRequest('CONTACT_OR_ACCESS_REQUIRED', lifecycle.knowledge.revision);
    const source = retrainingSourceForStart({
      command: parsed.command,
      revision: lifecycle.revision,
      providerWalletId: retrainingStart.walletId,
      accessEvidenceId: retrainingStart.accessEvidenceId,
    });
    const retrainingContext = {
      ...context,
      contactIds: [
        ...localCompanyContacts(state, companyId, source.location),
        source.providerId!,
        source.learnerId,
      ],
      financeFacts: [...context.financeFacts, access],
      learningFacts: [source],
    };
    const prepared = prepareCompanyEconomyWithLearning(
      { economy: state.economy, learning: state.learning },
      parsed.command,
      retrainingContext,
      {
        taskId: `retraining-${input.request.commandId}`,
        effectId: `retraining-start-${input.request.commandId}`,
        intervals: [],
      },
    );
    if (prepared.kind !== 'PREPARED')
      return rejectRequest(
        prepared.error === 'UNPAID_OBLIGATIONS'
          ? 'INSUFFICIENT_FUNDS'
          : mapDomainError(prepared.error),
        lifecycle.knowledge.revision,
      );
    const nextState = readCompanyCombatAggregateState({
      ...state,
      economy: prepared.next.economy,
      learning: prepared.next.learning,
    });
    return commitOrdinaryCourseCommand({
      transaction: input.transaction,
      previousRevision: previousLifecycle.revision,
      request: input.request,
      requestKey: input.requestKey,
      command: parsed.command,
      state: nextState,
      events: prepared.receipt.events,
      due,
    });
  }
  if (input.request.type === 'StopLearning') {
    if (parsed.command.type !== 'StopLearning')
      return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
    const prepared = prepareCourseStop({
      state,
      command: parsed.command,
      physicalFacts: context.physicalFacts,
    });
    if (prepared.kind !== 'PREPARED')
      return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    return commitOrdinaryCourseCommand({
      transaction: input.transaction,
      previousRevision: previousLifecycle.revision,
      request: input.request,
      requestKey: input.requestKey,
      command: parsed.command,
      state: prepared.next,
      events: prepared.events,
      due,
    });
  }
  const prepared = prepareCompanyEconomy(state.economy, parsed.command, context);
  if (prepared.kind !== 'PREPARED')
    return rejectRequest(mapDomainError(prepared.error), lifecycle.knowledge.revision);
  if (
    !ordinaryCommandSucceeded(input.request, prepared, {
      repair,
      partyId: party?.partyId,
      openAgreementId: openCamp?.agreementId,
      meetingEvidenceId,
      characterId:
        input.request.type === 'Recruit'
          ? recruitOffer?.character_id
          : input.request.type === 'JoinFieldParty'
            ? input.request.payload.characterId
            : undefined,
    })
  )
    return rejectRequest('UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  let nextState: CompanyCombatAggregateState;
  try {
    nextState = readCompanyCombatAggregateState({ ...state, economy: prepared.next });
  } catch {
    return rejectRequest('INVALID_COMMAND', lifecycle.knowledge.revision);
  }
  const nextLifecycle = nextState.economy.lifecycle;
  const response: CompanyCommandAcceptedDto = {
    commandId: parsed.command.commandId,
    ok: true,
    publicRevision: nextLifecycle.knowledge.revision,
  };
  await updateCompanyAggregateWithReceipt(
    input.transaction,
    previousLifecycle.revision,
    nextLifecycle.revision,
    nextState,
    {
      command: parsed.command,
      receipt: {
        receiptId: randomUUID(),
        commandId: parsed.command.commandId,
        sourceKey: companySourceKey(parsed.command),
        requestKey: input.requestKey,
        response,
        resultingRevision: nextLifecycle.revision,
      },
      auditEvents: [
        ...courseInterruptionEvents.map((event) => ({
          eventId: randomUUID(),
          revision: nextLifecycle.revision,
          event,
        })),
        ...due.events.map((event) => ({
          eventId: randomUUID(),
          revision: nextLifecycle.revision,
          event,
        })),
        ...(input.request.type === 'BeginFieldCamp' || input.request.type === 'EndFieldCamp'
          ? [
              {
                eventId: randomUUID(),
                revision: nextLifecycle.revision,
                event: {
                  type:
                    input.request.type === 'BeginFieldCamp' ? 'FieldCampBegun' : 'FieldCampEnded',
                  commandId: parsed.command.commandId,
                  partyId: party?.partyId,
                },
              },
            ]
          : input.request.type === 'EquipItem'
            ? [
                {
                  eventId: randomUUID(),
                  revision: nextLifecycle.revision,
                  event: {
                    type: 'ItemEquipped',
                    commandId: parsed.command.commandId,
                    characterId: input.request.payload['characterId'],
                    itemId: input.request.payload['itemId'],
                    slotId: input.request.payload['slotId'],
                  },
                },
              ]
            : prepared.receipt.events.map((event) => ({
                eventId: event.id,
                revision: nextLifecycle.revision,
                event,
              }))),
      ],
    },
  );
  if (preparedCareFulfillment?.channel === 'CHAPEL' && chapelCashRow) {
    const updated = await input.transaction
      .updateTable('settlement_supplies')
      .set({
        revision: (BigInt(chapelCashRow.revision) + 1n).toString(),
        chapel_cash_q: (
          BigInt(chapelCashRow.chapel_cash_q) + BigInt(preparedCareFulfillment.amountQ!)
        ).toString(),
      })
      .where('world_id', '=', input.worldId)
      .where('site_id', '=', 'kamenny-brod')
      .where('revision', '=', chapelCashRow.revision)
      .executeTakeFirst();
    if (Number(updated.numUpdatedRows) !== 1)
      throw new Error('Chapel care treasury update lost its transaction lock');
  }
  if (input.request.type === 'Recruit' && recruitOffer) {
    const consumed = await input.transaction
      .updateTable('world_recruit_offers')
      .set({
        consumed_company_id: companyId,
        consumed_command_id: input.request.commandId,
        consumed_at: input.now,
      })
      .where('world_id', '=', input.worldId)
      .where('offer_id', '=', recruitOffer.offer_id)
      .where('consumed_at', 'is', null)
      .executeTakeFirst();
    if (Number(consumed.numUpdatedRows) !== 1)
      throw new Error('Recruit offer consumption lost its transaction lock');
    const observed = await observeLocalRecruit(
      input.transaction,
      nextState,
      recruitOffer.character_id,
      clock.tick,
    );
    if (!observed) throw new Error('New recruit could not be observed at the inn');
  } else if (input.request.type === 'JoinFieldParty') {
    const observed = await observeLocalRecruit(
      input.transaction,
      nextState,
      input.request.payload.characterId,
      clock.tick,
    );
    if (!observed) throw new Error('Joined member could not be observed locally');
  } else if (input.request.type === 'SetAssignment') {
    const observed = await observeLocalRecruit(
      input.transaction,
      nextState,
      input.request.payload.characterId,
      clock.tick,
    );
    if (!observed) throw new Error('Assigned member could not be observed locally');
  }
  await persistDueContinuousMovementRoute(input.transaction, due);
  return { kind: 'COMMITTED', response };
}

async function commitOrdinaryCourseCommand(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly previousRevision: string;
  readonly request: Extract<
    OrdinaryPlayerCompanyCommandV2Dto,
    { type: 'StartLearning' | 'StartRetraining' | 'StopLearning' }
  >;
  readonly requestKey: string;
  readonly command: Extract<
    CompanyCommand,
    { type: 'StartLearning' | 'StartRetraining' | 'StopLearning' }
  >;
  readonly state: CompanyCombatAggregateState;
  readonly events: readonly Readonly<object>[];
  readonly due: ReturnType<typeof prepareDueContinuousMovement>;
}): Promise<OrdinaryCompanyCommandExecution> {
  const lifecycle = input.state.economy.lifecycle;
  if (!ordinaryLearningStateSatisfies(input.request, input.state))
    return {
      kind: 'REJECTED',
      statusCode: 409,
      response: {
        commandId: input.request.commandId,
        ok: false,
        publicRevision: lifecycle.knowledge.revision,
        code: 'UNSUPPORTED_ACTION',
      },
    };
  const sourceKey = companySourceKey(input.command);
  if (sourceKey === null)
    return {
      kind: 'REJECTED',
      statusCode: 400,
      response: {
        commandId: input.request.commandId,
        ok: false,
        publicRevision: lifecycle.knowledge.revision,
        code: 'INVALID_COMMAND',
      },
    };
  const response: CompanyCommandAcceptedDto = {
    commandId: input.request.commandId,
    ok: true,
    publicRevision: lifecycle.knowledge.revision,
  };
  await updateCompanyAggregateWithReceipt(
    input.transaction,
    input.previousRevision,
    lifecycle.revision,
    input.state,
    {
      command: input.command,
      receipt: {
        receiptId: randomUUID(),
        commandId: input.request.commandId,
        sourceKey,
        requestKey: input.requestKey,
        response,
        resultingRevision: lifecycle.revision,
      },
      auditEvents: [
        ...input.due.events.map((event) => ({
          eventId: randomUUID(),
          revision: lifecycle.revision,
          event,
        })),
        ...input.events.map((event) => ({
          eventId: randomUUID(),
          revision: lifecycle.revision,
          event,
        })),
      ],
    },
  );
  await persistDueContinuousMovementRoute(input.transaction, input.due);
  return { kind: 'COMMITTED', response };
}

async function executePayrollPayment(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly worldId: string;
  readonly companyId: string;
  readonly request: PayrollRequest;
  readonly requestKey: string;
  readonly previous: CompanyCombatAggregateState;
  readonly state: CompanyCombatAggregateState;
  readonly due: ReturnType<typeof prepareDueContinuousMovement>;
  readonly atTick: string;
  readonly foodFacts: readonly FoodFulfillmentEvidence[];
  readonly courseEvents: readonly Readonly<object>[];
}): Promise<OrdinaryCompanyCommandExecution> {
  const reject = (
    code: CompanyCommandRejectionDto['code'],
    revision = input.previous.economy.lifecycle.knowledge.revision,
  ): OrdinaryCompanyCommandExecution => ({
    kind: 'REJECTED',
    statusCode: 409,
    response: { commandId: input.request.commandId, ok: false, publicRevision: revision, code },
  });
  const scope = {
    worldId: input.worldId,
    companyId: input.companyId,
    atTick: campaignTick(input.atTick),
    commandId: input.request.commandId,
    sourceEventId: randomUUID(),
    poolId: input.request.payload.poolId,
    carriedPurse: await readCarriedSupplyPurse(
      input.transaction,
      input.worldId,
      input.companyId,
      input.accountId,
    ),
  };
  const located = locateMemberPurses(locateCarriedCompanyPurse(input.state, scope.carriedPurse));
  const observation = observeLocalPayees(located.economy, {
    ...scope,
    foodFacts: input.foodFacts,
  });
  if (observation.kind !== 'PREPARED') return reject('CONTACT_OR_ACCESS_REQUIRED');

  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: input.request.commandId,
    worldId: input.worldId,
    companyId: input.companyId,
    actorRef: { kind: 'PLAYER', id: input.accountId },
    expectedRevision: publicRevision(observation.next.lifecycle.knowledge.revision),
    campaignTick: campaignTick(input.atTick),
    rulesetId: COMPANY_RULESET_ID,
    ...payrollCommandIntent(input.request),
  });
  if (!parsed.ok || parsed.command.type !== 'PayClaims') return reject('INVALID_COMMAND');

  const prepared = prepareCompanyEconomy(observation.next, parsed.command, {
    ...observation.context,
    principal: { kind: 'PLAYER', id: input.accountId },
  });
  if (prepared.kind !== 'PREPARED') return reject(mapDomainError(prepared.error));
  if (
    !ordinaryCommandSucceeded(input.request, prepared, {
      partyId: undefined,
      openAgreementId: undefined,
      meetingEvidenceId: undefined,
      characterId: undefined,
    })
  )
    return reject('UNSUPPORTED_ACTION');

  let next: CompanyCombatAggregateState;
  try {
    next = readCompanyCombatAggregateState({ ...input.state, economy: prepared.next });
  } catch {
    return reject('INVALID_COMMAND');
  }
  const nextLifecycle = next.economy.lifecycle;
  const response: CompanyCommandAcceptedDto = {
    commandId: parsed.command.commandId,
    ok: true,
    publicRevision: nextLifecycle.knowledge.revision,
  };
  await updateCompanyAggregateWithReceipt(
    input.transaction,
    input.previous.economy.lifecycle.revision,
    nextLifecycle.revision,
    next,
    {
      command: parsed.command,
      receipt: {
        receiptId: randomUUID(),
        commandId: parsed.command.commandId,
        sourceKey: companySourceKey(parsed.command),
        requestKey: input.requestKey,
        response,
        resultingRevision: nextLifecycle.revision,
      },
      auditEvents: [
        ...input.courseEvents.map((event) => ({
          eventId: randomUUID(),
          revision: nextLifecycle.revision,
          event,
        })),
        ...input.due.events.map((event) => ({
          eventId: randomUUID(),
          revision: nextLifecycle.revision,
          event,
        })),
        ...observation.events.map((event) => ({
          eventId: event.id,
          revision: nextLifecycle.revision,
          event,
        })),
        ...prepared.receipt.events.map((event) => ({
          eventId: event.id,
          revision: nextLifecycle.revision,
          event,
        })),
        {
          eventId: randomUUID(),
          revision: nextLifecycle.revision,
          event: {
            type: 'CompanyPayrollPaid',
            commandId: parsed.command.commandId,
            poolId: parsed.command.payload.poolId,
            amountQ: parsed.command.payload.amountQ,
            mode: parsed.command.payload.mode,
            allocations: prepared.receipt.allocations.map(({ claimId, amountQ, channel }) => ({
              claimId,
              amountQ,
              channel,
            })),
          },
        },
      ],
    },
  );
  await persistDueContinuousMovementRoute(input.transaction, input.due);
  return { kind: 'COMMITTED', response };
}

function createRecruitMoneyAccess(
  state: CompanyCombatAggregateState,
  worldId: string,
  companyId: string,
  location: { readonly kind: 'AT'; readonly siteId: string; readonly areaId: string },
  tick: string,
  recipientWalletId: string,
) {
  const lifecycle = state.economy.lifecycle;
  const operatorId = localCompanyContacts(state, companyId, location)[0];
  const localPool = state.economy.finance.pools.find((pool) => pool.poolId === 'local');
  const localWallet = localPool
    ? state.economy.finance.wallets.find((wallet) => wallet.walletId === localPool.walletId)
    : undefined;
  if (
    !operatorId ||
    !localWallet ||
    localWallet.location.siteId !== location.siteId ||
    localWallet.location.areaId !== location.areaId
  )
    return undefined;
  return {
    id: randomUUID(),
    sourceEventId: randomUUID(),
    worldId,
    companyId,
    revision: lifecycle.revision,
    atTick: campaignTick(tick),
    kind: 'LOCAL_MONEY_ACCESS' as const,
    operatorId,
    location: { ...location },
    poolIds: ['local'],
    recipientWalletIds: [recipientWalletId],
  };
}

function prepareLocalAssignmentEvidence(
  state: CompanyCombatAggregateState,
  worldId: string,
  companyId: string,
  characterId: string,
  assignment: 'FIELD' | 'RECOVERY',
  tick: string,
) {
  const lifecycle = state.economy.lifecycle;
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  const character = lifecycle.characters.find(
    (entry) => entry.identity.characterId === characterId,
  );
  if (
    !party ||
    party.location.kind !== 'AT' ||
    !character ||
    character.presence.fieldPartyId !== party.partyId ||
    character.presence.availability !== 'AVAILABLE' ||
    character.presence.encounterBindingId !== null ||
    character.presence.location.kind !== 'AT' ||
    character.presence.location.siteId !== party.location.siteId ||
    character.presence.location.areaId !== party.location.areaId ||
    !lifecycle.memberships.some(
      (member) =>
        member.companyId === companyId &&
        member.characterId === characterId &&
        member.endedAt === null,
    )
  )
    return undefined;
  const contactIds = localCompanyContacts(state, companyId, party.location);
  if (!contactIds.includes(characterId)) return undefined;
  const funding = assignmentFunding(state, companyId, characterId, party.location);
  if (!funding?.local) return undefined;
  const scope = {
    id: randomUUID(),
    sourceEventId: randomUUID(),
    worldId,
    companyId,
    revision: lifecycle.revision,
    atTick: campaignTick(tick),
  };
  return {
    duty: {
      ...scope,
      kind: 'DUTY' as const,
      characterId,
      assignment,
      location: { ...party.location },
      fundingPoolId: funding.poolId,
      handoverToId: null,
      partyId: party.partyId,
    },
    moneyAccess: {
      ...scope,
      id: randomUUID(),
      kind: 'LOCAL_MONEY_ACCESS' as const,
      operatorId: contactIds[0]!,
      location: { ...party.location },
      poolIds: [funding.poolId],
      recipientWalletIds: [],
    },
    contactIds,
  };
}

/** Persist a physical proof or settlement effect without inventing an economy command. */
export async function persistFirstHuntCompanyTransition(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly previous: CompanyCombatAggregateState;
  readonly next: CompanyCombatAggregateState;
  readonly commandId: string;
  readonly receiptId: string;
  readonly requestKey: string;
  readonly publicRevision: string;
  readonly operation: 'PICKUP' | 'PRESENT';
  readonly itemId: string;
  readonly transition: FirstHuntExternalCompanyTransition;
  readonly rewardQ?: string;
}): Promise<FirstHuntCommandAcceptedDto> {
  const previous = readCompanyCombatAggregateState(input.previous);
  const next = readCompanyCombatAggregateState(input.next);
  const lifecycle = previous.economy.lifecycle;
  if (
    (await findOwnedCompanyId(input.transaction, lifecycle.worldId, input.accountId)) !==
      lifecycle.companyId ||
    huntProfile(input.transition.instanceId)?.proofId !== input.itemId ||
    input.transition.operation !== input.operation ||
    next.economy.lifecycle.worldId !== lifecycle.worldId ||
    next.economy.lifecycle.companyId !== lifecycle.companyId ||
    BigInt(next.economy.lifecycle.revision) !== BigInt(lifecycle.revision) + 1n ||
    BigInt(next.economy.lifecycle.knowledge.revision) !==
      BigInt(lifecycle.knowledge.revision) + 1n ||
    next.economy.lifecycle.campaignTick !== lifecycle.campaignTick ||
    !/^(0|[1-9][0-9]*)$/.test(input.publicRevision)
  )
    throw new TypeError('FIRST HUNT company transition is outside the authenticated root');

  const locked = await lockCompanyAggregate(
    input.transaction,
    lifecycle.worldId,
    lifecycle.companyId,
  );
  if (!locked || canonicalStateJson(locked) !== canonicalStateJson(previous))
    throw new Error('Company root changed before FIRST HUNT transition persistence');

  const response: FirstHuntCommandAcceptedDto = {
    schemaVersion: 1,
    commandId: input.commandId,
    ok: true,
    receiptId: input.receiptId,
    publicRevision: input.publicRevision,
  };
  await updateCompanyAggregateWithExternalReceipt(input.transaction, {
    previous,
    next,
    transition: input.transition,
    commandId: input.commandId,
    receiptId: input.receiptId,
    requestKey: input.requestKey,
    response: { ...response },
    eventId: `${input.commandId}:first-hunt-${input.operation.toLowerCase()}`,
    event: {
      schemaVersion: 1,
      type: input.operation === 'PICKUP' ? 'FirstHuntProofPickedUp' : 'FirstHuntProofPresented',
      itemId: input.itemId,
      ...(input.rewardQ === undefined ? {} : { rewardQ: input.rewardQ }),
    },
  });
  return response;
}

/**
 * Call after session authentication and account/company binding, before reading fresh time.
 * Company receipts answer domain/source replay; the world receipt remains the transport replay.
 */
export async function lookupTrustedCompanyCommandReceipt(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly identity: CompanyWorldRequestIdentity;
}): Promise<CompanyReceiptLookup> {
  const { transaction, accountId, identity } = input;
  validateWorldRequestIdentity(identity);
  if ((await findOwnedCompanyId(transaction, identity.worldId, accountId)) !== identity.companyId)
    return rejected(identity.commandId, 'NOT_AUTHORIZED');

  const receipt = await readCompanyCommandReceipt(
    transaction,
    identity.worldId,
    identity.companyId,
    identity.commandId,
  );
  if (!receipt) return { kind: 'NOT_FOUND' };
  if (receipt.requestKey !== stableCompanyRequestKey(identity))
    return rejected(identity.commandId, 'IDEMPOTENCY_CONFLICT');
  const response = acceptedReceipt(receipt.response, identity.commandId);
  return response ? { kind: 'REPLAY', response } : rejected(identity.commandId, 'INVALID_COMMAND');
}

/**
 * Prepare only the existing safe-trip AdvanceCampaign subset. This function performs no writes;
 * persistPreparedTrustedCompanyCommand must run in the same caller transaction after the world
 * owner composes its authorized route effect. The caller sends success only after that transaction
 * commits.
 */
export async function prepareTrustedCompanyCommand(
  input: TrustedCompanyCommandInput,
): Promise<TrustedCompanyCommandPreparation> {
  const { transaction, accountId, lockedPriorState, stableRequestKey, context } = input;
  let previous: CompanyCombatAggregateState;
  let command: CompanyCommand;
  try {
    previous = readCompanyCombatAggregateState(lockedPriorState);
    const parsed = parseCompanyCommand(input.command);
    if (!parsed.ok) return rejected(commandIdFrom(input.command), 'INVALID_COMMAND');
    command = parsed.command;
  } catch {
    return rejected(commandIdFrom(input.command), 'INVALID_COMMAND');
  }

  const lifecycle = previous.economy.lifecycle;
  if ((await findOwnedCompanyId(transaction, lifecycle.worldId, accountId)) !== lifecycle.companyId)
    return rejected(command.commandId, 'NOT_AUTHORIZED');
  const lockedState = await lockCompanyAggregate(
    transaction,
    lifecycle.worldId,
    lifecycle.companyId,
  );
  if (!lockedState || canonicalStateJson(lockedState) !== canonicalStateJson(previous))
    return rejected(command.commandId, 'STALE_REVISION', lifecycle.knowledge.revision);

  const identity = parseStableCompanyRequestKey(stableRequestKey);
  if (
    !identity ||
    identity.worldId !== lifecycle.worldId ||
    identity.companyId !== lifecycle.companyId ||
    identity.commandId !== command.commandId
  )
    return rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision);

  const byCommand = await readCompanyCommandReceipt(
    transaction,
    lifecycle.worldId,
    lifecycle.companyId,
    command.commandId,
  );
  if (byCommand) {
    if (byCommand.requestKey !== stableRequestKey)
      return rejected(command.commandId, 'IDEMPOTENCY_CONFLICT', lifecycle.knowledge.revision);
    const response = acceptedReceipt(byCommand.response, command.commandId);
    return response
      ? { kind: 'REPLAY', response }
      : rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision);
  }

  if (command.type !== 'AdvanceCampaign')
    return rejected(command.commandId, 'UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
  const sourceKey = companySourceKey(command);
  if (sourceKey === null)
    return rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision);
  const bySource = await readCompanySourceReceipt(
    transaction,
    lifecycle.worldId,
    lifecycle.companyId,
    sourceKey,
  );
  if (bySource)
    return bySource.requestKey === stableRequestKey && bySource.commandId === command.commandId
      ? acceptedReceipt(bySource.response, command.commandId)
        ? {
            kind: 'REPLAY',
            response: acceptedReceipt(bySource.response, command.commandId)!,
          }
        : rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision)
      : rejected(command.commandId, 'IDEMPOTENCY_CONFLICT', lifecycle.knowledge.revision);

  if (context.worldId !== lifecycle.worldId || context.companyId !== lifecycle.companyId)
    return rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision);
  if (
    !isRevision(input.expectedPublicRevision) ||
    input.expectedPublicRevision !== lifecycle.knowledge.revision
  )
    return rejected(command.commandId, 'STALE_REVISION', lifecycle.knowledge.revision);
  if (
    command.actorRef.kind !== 'SYSTEM' ||
    command.actorRef.id !== 'world-travel' ||
    context.principal.kind !== 'SYSTEM' ||
    context.principal.id !== 'world-travel' ||
    context.canonicalRevision !== lifecycle.revision ||
    context.publicRevision !== lifecycle.knowledge.revision ||
    context.atTick !== command.payload.toTick ||
    !checkFreshCompanyRevision(command, context)
  )
    return rejected(command.commandId, 'STALE_REVISION', lifecycle.knowledge.revision);

  const guarded = validateSafeTripInput(command, previous, context);
  if (guarded !== undefined)
    return rejected(command.commandId, guarded, lifecycle.knowledge.revision);

  const food = prepareTravelFoodFacts(
    previous,
    command.payload.toTick,
    command.commandId,
    input.travelFoodRouteBoundary,
  );
  if (food.kind !== 'PREPARED')
    return rejected(
      command.commandId,
      food.reason === 'INSUFFICIENT_ITEMS' ? 'INSUFFICIENT_ITEMS' : 'UNSUPPORTED_ACTION',
      lifecycle.knowledge.revision,
    );

  const prepared = prepareCompanyEconomy(previous.economy, command, {
    ...context,
    physicalFacts: food.facts,
  });
  if (prepared.kind !== 'PREPARED')
    return rejected(
      command.commandId,
      mapDomainError(prepared.error),
      lifecycle.knowledge.revision,
    );
  if (prepared.replayed || prepared.receipt.requirements.length !== 0)
    return rejected(command.commandId, 'UNSUPPORTED_ACTION', lifecycle.knowledge.revision);

  let nextState: CompanyCombatAggregateState;
  try {
    nextState = readCompanyCombatAggregateState({ ...previous, economy: prepared.next });
  } catch {
    return rejected(command.commandId, 'INVALID_COMMAND', lifecycle.knowledge.revision);
  }
  const travelMode =
    input.travelMode ??
    ((context.trustedTransitSegments?.length ?? 0) === 1 ? 'ARRIVAL' : 'DEPARTURE');
  const travelEvents: Readonly<object>[] = prepared.receipt.events.map((event) => event);
  if (
    travelMode !== 'ARRIVAL' &&
    travelMode !== 'EXECUTION_ARRIVAL' &&
    nextState.learning.tasks.tasks.some((task) => !task.stop && !task.terminal)
  ) {
    const interruption = prepareCourseInterruption({
      state: nextState,
      commandId: `course-travel-stop-${command.commandId}`,
      sourceEventId: `course-travel-stop-event-${command.commandId}`,
      atTick: command.payload.toTick,
      reason: 'PREREQUISITES',
      physicalFacts: [],
    });
    if (interruption.kind !== 'PREPARED')
      return rejected(command.commandId, 'UNSUPPORTED_ACTION', lifecycle.knowledge.revision);
    nextState = interruption.next;
    travelEvents.push(...interruption.events);
  }
  const response: CompanyCommandAcceptedDto = {
    commandId: command.commandId,
    ok: true,
    publicRevision: nextState.economy.lifecycle.knowledge.revision,
  };
  return {
    kind: 'PREPARED',
    prepared: {
      [preparedCompanyCommand]: true,
      accountId,
      command,
      stableRequestKey,
      expectedPublicRevision: input.expectedPublicRevision,
      priorState: previous,
      nextState,
      requestKey: prepared.receipt.requestKey,
      sourceKey,
      response,
      events: travelEvents.map((event) => ({
        eventId: randomUUID(),
        event,
      })),
      travelMode,
      trustedTransitSegments: context.trustedTransitSegments ?? [],
    },
  };
}

/**
 * Persist the prepared company command and caller-composed final root in the caller's transaction.
 * Only the owning world composer may add the route effect; no other changes to the candidate root
 * are accepted. This writes the company snapshot once, then its source receipt and audit atomically.
 */
export async function persistPreparedTrustedCompanyCommand(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly prepared: PreparedTrustedCompanyCommand;
  readonly finalState: CompanyCombatAggregateState;
  readonly travelEffect: TrustedCompanyTravelEffect;
  readonly additionalAuditEvents?: readonly {
    readonly eventId: string;
    readonly event: Readonly<object>;
  }[];
}): Promise<CompanyCommandAcceptedDto> {
  const { transaction, prepared } = input;
  if (prepared[preparedCompanyCommand] !== true)
    throw new TypeError('Unrecognized prepared company command');

  const prior = await lockCompanyAggregate(
    transaction,
    prepared.priorState.economy.lifecycle.worldId,
    prepared.priorState.economy.lifecycle.companyId,
  );
  if (!prior || canonicalStateJson(prior) !== canonicalStateJson(prepared.priorState))
    throw new Error('Company root changed before command persistence');
  if (
    (await findOwnedCompanyId(
      transaction,
      prepared.priorState.economy.lifecycle.worldId,
      prepared.accountId,
    )) !== prepared.priorState.economy.lifecycle.companyId
  )
    throw new Error('Company owner changed before command persistence');

  const finalState = readCompanyCombatAggregateState(input.finalState);
  const composition = composePreparedTravelEffect(prepared, input.travelEffect);
  if (canonicalStateJson(finalState) !== canonicalStateJson(composition.state))
    throw new TypeError('Final company root does not match the prepared travel composition');
  const movementEventIds = new Set(composition.observationEvents.map((event) => event.id));
  if ((input.additionalAuditEvents ?? []).some((entry) => movementEventIds.has(entry.eventId)))
    throw new TypeError('Movement observation audit events are owned by the executor');
  const publicRevision = finalState.economy.lifecycle.knowledge.revision;
  const response: CompanyCommandAcceptedDto = {
    commandId: prepared.command.commandId,
    ok: true,
    publicRevision,
  };
  const revision = finalState.economy.lifecycle.revision;
  const auditEvents = [
    ...prepared.events,
    ...composition.observationEvents.map((event) => ({ eventId: event.id, event })),
    ...(input.additionalAuditEvents ?? []),
  ].map((entry) => ({ ...entry, revision }));
  await updateCompanyAggregateWithReceipt(
    transaction,
    prepared.priorState.economy.lifecycle.revision,
    finalState.economy.lifecycle.revision,
    finalState,
    {
      command: prepared.command,
      receipt: {
        receiptId: randomUUID(),
        commandId: prepared.command.commandId,
        sourceKey: prepared.sourceKey,
        requestKey: prepared.stableRequestKey,
        response,
        resultingRevision: revision,
      },
      auditEvents,
    },
  );
  return response;
}

function validateSafeTripInput(
  command: Extract<CompanyCommand, { readonly type: 'AdvanceCampaign' }>,
  state: CompanyCombatAggregateState,
  context: EconomyContext & Pick<PracticeContext, 'practiceFacts'>,
): CompanyCommandRejectionDto['code'] | undefined {
  const lifecycle = state.economy.lifecycle;
  const segments = context.trustedTransitSegments ?? [];
  const departure =
    segments.length === 0 &&
    lifecycle.parties.some(
      (party) => party.location.kind === 'AT' || party.location.kind === 'TERRAIN',
    );
  const arrival =
    segments.length === 1 &&
    segments[0]!.worldId === lifecycle.worldId &&
    segments[0]!.companyId === lifecycle.companyId &&
    segments[0]!.dueTick === command.payload.toTick &&
    lifecycle.parties.some(
      (party) =>
        party.partyId === segments[0]!.partyId &&
        (party.location.kind === 'TRANSIT' || party.location.kind === 'MOVING') &&
        party.location.segmentId === segments[0]!.segmentId,
    );
  if (!departure && !arrival) return 'UNSUPPORTED_ACTION';
  if (
    state.learning.tasks.tasks.some((task) => !task.stop && !task.terminal) ||
    state.encounter.active !== null
  )
    return 'UNSUPPORTED_ACTION';
  if (
    context.facts.length !== 0 ||
    context.contactIds.length !== 0 ||
    context.financeFacts.length !== 0 ||
    (context.physicalFacts?.length ?? 0) !== 0 ||
    (context.practiceFacts?.length ?? 0) !== 0
  )
    return 'INVALID_COMMAND';
  return undefined;
}

function composePreparedTravelEffect(
  prepared: PreparedTrustedCompanyCommand,
  effect: TrustedCompanyTravelEffect,
): {
  readonly state: CompanyCombatAggregateState;
  readonly observationEvents:
    | ReturnType<typeof preparePartyTravelDeparture>['observationEvents']
    | ReturnType<typeof preparePartyTravelArrival>['observationEvents'];
} {
  if (effect.kind !== prepared.travelMode)
    throw new TypeError('Travel effect does not match the prepared command mode');
  const physical = prepared.nextState.economy.physical;
  if (!physical) throw new TypeError('Company travel requires physical state');
  const root = {
    lifecycle: prepared.nextState.economy.lifecycle,
    finance: prepared.nextState.economy.finance,
    physical,
  };
  if (effect.kind === 'FREE_MOVEMENT_START') {
    if (prepared.trustedTransitSegments.length !== 0)
      throw new TypeError('Free movement start cannot use a trusted transit segment');
    const result = prepareFreeMovementStart({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }
  if (effect.kind === 'FREE_MOVEMENT_SETTLE' || effect.kind === 'FREE_MOVEMENT_REROUTE') {
    const segment = prepared.trustedTransitSegments[0];
    const party = segment
      ? prepared.priorState.economy.lifecycle.parties.find(
          (entry) => entry.partyId === segment.partyId,
        )
      : undefined;
    if (
      prepared.trustedTransitSegments.length !== 1 ||
      !segment ||
      party?.location.kind !== 'MOVING' ||
      party.location.segmentId !== segment.segmentId ||
      party.location.regionVersion !==
        ('priorExecution' in effect.input
          ? effect.input.priorExecution.regionVersion
          : effect.input.execution.regionVersion) ||
      party.location.startedAt !== segment.startedAt ||
      party.location.arrivalNotBefore !== segment.dueTick
    )
      throw new TypeError('Free movement settlement does not match the prepared segment');
    const result =
      effect.kind === 'FREE_MOVEMENT_REROUTE'
        ? prepareFreeMovementReroute({ root, ...effect.input })
        : prepareFreeMovementStop({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }
  if (effect.kind === 'EXECUTION_DEPARTURE') {
    if (prepared.trustedTransitSegments.length !== 0)
      throw new TypeError('Execution departure cannot use a trusted transit segment');
    const result = preparePartyRouteExecutionDeparture({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }
  if (effect.kind === 'EXECUTION_ARRIVAL') {
    const segment = prepared.trustedTransitSegments[0];
    const party = segment
      ? prepared.priorState.economy.lifecycle.parties.find(
          (entry) => entry.partyId === segment.partyId,
        )
      : undefined;
    if (
      prepared.trustedTransitSegments.length !== 1 ||
      !segment ||
      party?.location.kind !== 'TRANSIT' ||
      !matchesExecutionTransit(
        segment,
        effect.input.execution,
        prepared.priorState.economy.lifecycle.companyId,
        party.location,
      )
    )
      throw new TypeError('Arrival execution does not match the prepared transit segment');
    const result = preparePartyRouteExecutionArrival({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }
  if (effect.kind === 'EXECUTION_CONTINUATION') {
    if (prepared.trustedTransitSegments.length !== 0)
      throw new TypeError('Route continuation cannot use a trusted transit segment');
    const result = continuePartyRouteExecution({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }
  if (effect.kind === 'DEPARTURE') {
    if (prepared.trustedTransitSegments.length !== 0)
      throw new TypeError('Departure cannot use a trusted transit segment');
    const result = preparePartyTravelDeparture({ root, ...effect.input });
    return {
      state: readCompanyCombatAggregateState({
        ...prepared.nextState,
        economy: { ...prepared.nextState.economy, ...result.root },
      }),
      observationEvents: result.observationEvents,
    };
  }

  const segment = prepared.trustedTransitSegments[0];
  const party =
    segment === undefined
      ? undefined
      : prepared.priorState.economy.lifecycle.parties.find(
          (entry) => entry.partyId === segment.partyId,
        );
  if (
    prepared.trustedTransitSegments.length !== 1 ||
    segment === undefined ||
    party?.location.kind !== 'TRANSIT' ||
    !matchesTransitRoute(
      segment,
      effect.input.acceptedRoute,
      prepared.priorState.economy.lifecycle.companyId,
      party.location,
    )
  )
    throw new TypeError('Arrival route does not match the prepared transit segment');
  const result = preparePartyTravelArrival({ root, ...effect.input });
  return {
    state: readCompanyCombatAggregateState({
      ...prepared.nextState,
      economy: { ...prepared.nextState.economy, ...result.root },
    }),
    observationEvents: result.observationEvents,
  };
}

function matchesExecutionTransit(
  segment: TrustedTransitSegment,
  execution: PartyRouteExecution,
  companyId: string,
  location: Extract<
    CompanyCombatAggregateState['economy']['lifecycle']['parties'][number]['location'],
    { readonly kind: 'TRANSIT' }
  >,
): boolean {
  return (
    execution.phase === 'IN_TRANSIT' &&
    execution.segment !== null &&
    segment.worldId === execution.worldId &&
    segment.companyId === companyId &&
    segment.partyId === execution.partyId &&
    segment.segmentId === execution.segment.segmentId &&
    location.segmentId === segment.segmentId &&
    location.from === execution.segment.fromSiteId &&
    location.to === execution.segment.toSiteId &&
    location.startedAt === segment.startedAt &&
    location.arrivalNotBefore === segment.dueTick &&
    segment.routeEpoch === execution.routeEpoch &&
    segment.profileId === execution.profileId &&
    segment.startedAt === execution.segment.startedAt &&
    segment.dueTick === execution.segment.dueTick
  );
}

function matchesTransitRoute(
  segment: TrustedTransitSegment,
  route: Parameters<typeof preparePartyTravelArrival>[0]['acceptedRoute'],
  companyId: string,
  rootLocation:
    CompanyCombatAggregateState['economy']['lifecycle']['parties'][number]['location'] | undefined,
): boolean {
  return (
    rootLocation?.kind === 'TRANSIT' &&
    segment.worldId === route.worldId &&
    segment.companyId === companyId &&
    segment.partyId === route.partyId &&
    segment.segmentId === route.segment.segmentId &&
    rootLocation.segmentId === segment.segmentId &&
    rootLocation.from === route.segment.fromSiteId &&
    rootLocation.to === route.segment.toSiteId &&
    rootLocation.startedAt === segment.startedAt &&
    rootLocation.arrivalNotBefore === segment.dueTick &&
    segment.routeEpoch === route.routeEpoch &&
    segment.profileId === route.travelProfileId &&
    segment.startedAt === route.segment.startedAt &&
    segment.dueTick === route.segment.arrivalNotBefore
  );
}

function validateWorldRequestIdentity(identity: CompanyWorldRequestIdentity): void {
  let request: unknown;
  try {
    request = JSON.parse(identity.requestKey);
  } catch {
    throw new TypeError('Invalid stable world request body');
  }
  if (
    identity.kind !== 'WORLD_REQUEST' ||
    !nonEmpty(identity.worldId) ||
    !nonEmpty(identity.companyId) ||
    !nonEmpty(identity.commandId) ||
    !isCanonicalJson(identity.requestKey) ||
    containsExecutionAuthority(request)
  )
    throw new TypeError('Invalid stable world request identity');
}

function containsExecutionAuthority(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsExecutionAuthority);
  if (value === null || typeof value !== 'object') return false;
  return Object.entries(value).some(
    ([key, nested]) =>
      [
        'actorRef',
        'campaignTick',
        'canonicalRevision',
        'toTick',
        'trustedTransitSegments',
      ].includes(key) || containsExecutionAuthority(nested),
  );
}

function parseStableCompanyRequestKey(value: string): CompanyWorldRequestIdentity | undefined {
  try {
    const identity = JSON.parse(value) as CompanyWorldRequestIdentity;
    if (
      canonicalJson(identity) !== value ||
      !identity ||
      typeof identity !== 'object' ||
      Array.isArray(identity) ||
      canonicalJson(Object.keys(identity).toSorted()) !== canonicalJson(worldRequestKeyFields)
    )
      return undefined;
    validateWorldRequestIdentity(identity);
    return identity;
  } catch {
    return undefined;
  }
}

function acceptedReceipt(value: unknown, commandId: string): CompanyCommandAcceptedDto | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    canonicalJson(Object.keys(value).toSorted()) !==
      canonicalJson(['commandId', 'ok', 'publicRevision'])
  )
    return undefined;
  const response = value as Record<string, unknown>;
  if (
    response['commandId'] !== commandId ||
    response['ok'] !== true ||
    !isRevision(response['publicRevision'])
  )
    return undefined;
  return response as unknown as CompanyCommandAcceptedDto;
}

function rejected(
  commandId: string,
  code: CompanyCommandRejectionDto['code'],
  revision = '0',
): { readonly kind: 'REJECTED'; readonly response: CompanyCommandRejectionDto } {
  return {
    kind: 'REJECTED',
    response: { commandId, ok: false, publicRevision: revision, code },
  };
}

function commandIdFrom(value: unknown): string {
  return value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>)['commandId'] === 'string'
    ? ((value as Record<string, unknown>)['commandId'] as string)
    : '';
}

function mapDomainError(error: string): CompanyCommandRejectionDto['code'] {
  return error === 'UNPAID_OBLIGATIONS'
    ? 'INSUFFICIENT_FUNDS'
    : error === 'CAPACITY' ||
        error === 'INSUFFICIENT_ITEMS' ||
        error === 'INSUFFICIENT_STAMINA' ||
        error === 'INSUFFICIENT_FUNDS'
      ? error
      : error === 'CONTACT_OR_ACCESS_REQUIRED'
        ? error
        : error === 'IDEMPOTENCY_CONFLICT'
          ? 'IDEMPOTENCY_CONFLICT'
          : 'UNSUPPORTED_ACTION';
}

function isRevision(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isCanonicalJson(value: string): boolean {
  try {
    return canonicalJson(JSON.parse(value)) === value;
  } catch {
    return false;
  }
}

/**
 * Bring a stationary company's root up to `atTick` as its own persisted AdvanceCampaign
 * (food from its own stock, its own receipt), so a following exact transition such as a
 * proof pickup or presentation runs on a current root. Returns the root at `atTick`, or
 * undefined when the company cannot be advanced (moving, short of food, inconsistent).
 */
export async function catchUpStationaryCompany(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly state: CompanyCombatAggregateState;
  readonly atTick: string;
  readonly requestKind: string;
  readonly clock?: WorldClockReading;
}): Promise<CompanyCombatAggregateState | undefined> {
  if (input.state.encounter.active !== null) return undefined;
  const clock =
    input.clock ??
    (await readWorldClock(
      input.transaction,
      input.state.economy.lifecycle.worldId,
      new Date(),
      true,
    ));
  const previous = await settleDueContinuousMovementInTransaction(
    input.transaction,
    input.state,
    input.accountId,
    clock,
  );
  const lifecycle = previous.economy.lifecycle;
  if (BigInt(input.atTick) <= BigInt(lifecycle.campaignTick)) return previous;
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  if (party?.location.kind !== 'AT') return undefined;
  const commandId = randomUUID();
  // A running lesson owns the elapsed time: it settles its own progress and tuition with the food.
  if (previous.learning.tasks.tasks.some((task) => !task.stop && !task.terminal)) {
    const lesson = courseAdvanceCommand(previous, input.atTick, commandId);
    return (
      lesson && commitLearningObservation(input.transaction, previous, lesson, input.requestKind)
    );
  }
  const sourceEventId = travelAdvanceSourceEventId(
    lifecycle.worldId,
    lifecycle.companyId,
    commandId,
  );
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId,
    sourceEventId,
    worldId: lifecycle.worldId,
    companyId: lifecycle.companyId,
    actorRef: { kind: 'SYSTEM', id: 'world-travel' },
    expectedRevision: canonicalRevision(lifecycle.revision),
    campaignTick: input.atTick,
    rulesetId: COMPANY_RULESET_ID,
    type: 'AdvanceCampaign',
    payload: { toTick: input.atTick, authoritativeInputs: [] },
  });
  if (!parsed.ok) return undefined;
  const prepared = await prepareTrustedCompanyCommand({
    transaction: input.transaction,
    accountId: input.accountId,
    lockedPriorState: previous,
    command: parsed.command,
    stableRequestKey: stableCompanyRequestKey({
      kind: 'WORLD_REQUEST',
      worldId: lifecycle.worldId,
      companyId: lifecycle.companyId,
      commandId,
      requestKey: canonicalJson({ kind: input.requestKind }),
    }),
    expectedPublicRevision: lifecycle.knowledge.revision,
    travelMode: 'DEPARTURE',
    travelFoodRouteBoundary: {
      kind: 'DEPARTURE',
      partyId: party.partyId,
      location: party.location,
      settledThroughTick: input.atTick,
      pastTime: true,
    },
    context: {
      worldId: lifecycle.worldId,
      companyId: lifecycle.companyId,
      principal: { kind: 'SYSTEM', id: 'world-travel' },
      publicRevision: lifecycle.knowledge.revision,
      canonicalRevision: lifecycle.revision,
      atTick: campaignTick(input.atTick),
      completeGraph: true,
      contactIds: [],
      internalGrant: { commandId, sourceEventId, canonicalRequest: canonicalJson(parsed.command) },
      facts: [],
      financeFacts: [],
      physicalFacts: [],
      practiceFacts: [],
      trustedTransitSegments: [],
    },
  });
  if (prepared.kind !== 'PREPARED') return undefined;
  const next = prepared.prepared.nextState;
  await updateCompanyAggregateWithReceipt(
    input.transaction,
    lifecycle.revision,
    next.economy.lifecycle.revision,
    next,
    {
      receipt: {
        receiptId: randomUUID(),
        commandId: prepared.prepared.command.commandId,
        sourceKey: prepared.prepared.sourceKey,
        requestKey: prepared.prepared.stableRequestKey,
        response: prepared.prepared.response,
        resultingRevision: next.economy.lifecycle.revision,
      },
      command: prepared.prepared.command,
      auditEvents: prepared.prepared.events.map((event) => ({
        ...event,
        revision: next.economy.lifecycle.revision,
      })),
    },
  );
  return next;
}
