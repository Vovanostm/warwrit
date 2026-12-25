import { randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  campaignTick,
  canonicalRevision,
  canonicalJson,
  companySourceKey,
  parseCompanyCommand,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState } from '@warwrit/game-core';
import type { Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import type { FirstHuntWorldState } from '../contracts/first-hunt-runtime.js';
import { updateCompanyAggregateWithReceipt } from '../company/repository.js';
import { prepareTrustedCompanyCommand, stableCompanyRequestKey } from '../company/executor.js';
import { readHuntAttempt } from './hunt-attempt.js';
import { prepareHuntBattle, storeHuntBattle, type BattleEntrant } from './hunt-battle.js';
import { prepareStationaryFoodFacts, travelAdvanceSourceEventId } from '../company/travel-food.js';
import { prepareCourseInterruption } from '../company/courses.js';

interface JoinIntent {
  readonly companyId: string;
  readonly accountId: string;
  readonly publicRevision: string;
  readonly campaignTick: string;
}

export interface FirstHuntContractForAdmission {
  readonly world_id: string;
  readonly instance_id: string;
  readonly owner_company_id: string | null;
  readonly helper_company_id: string | null;
  readonly owner_join: unknown | null;
  readonly helper_join: unknown | null;
  readonly owner_join_attempt_no: number | null;
  readonly helper_join_attempt_no: number | null;
}

/** Caller owns the sorted company roots, clock, world row and contract row locks. */
export async function admitFirstHuntInTransaction(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly worldId: string;
  readonly contract: FirstHuntContractForAdmission;
  readonly companyStates: ReadonlyMap<string, CompanyCombatAggregateState>;
  readonly world: FirstHuntWorldState;
  readonly atTick: string;
  readonly admissionLight: 'DAY' | 'NIGHT';
  readonly now: Date;
}): Promise<string | undefined> {
  const { transaction, worldId, contract, companyStates, world, atTick, now } = input;
  const profile = combat.huntProfile(contract.instance_id);
  if (
    !profile ||
    contract.world_id !== worldId ||
    contract.owner_company_id === null ||
    world.worldId !== worldId ||
    world.instanceId !== profile.instanceId ||
    world.profileId !== profile.profileId
  )
    return undefined;

  const attempt = await readHuntAttempt(transaction, world);
  const attemptNo = attempt.joinAttemptNo;
  if (!attemptNo || contract.owner_join_attempt_no !== attemptNo) return undefined;
  if (contract.helper_company_id !== null && contract.helper_join_attempt_no !== attemptNo)
    return undefined;

  const joinRows: JoinIntent[] = [];
  const ownerJoin = readJoinIntent(contract.owner_join, contract.owner_company_id);
  if (!ownerJoin) return undefined;
  joinRows.push(ownerJoin);
  if (contract.helper_company_id !== null) {
    const helperJoin = readJoinIntent(contract.helper_join, contract.helper_company_id);
    if (!helperJoin) return undefined;
    joinRows.push(helperJoin);
  }

  const entrants: BattleEntrant[] = [];
  const statesAtTick = new Map<string, CompanyCombatAggregateState>();
  const campaignAdvances: {
    readonly previous: CompanyCombatAggregateState;
    readonly prepared: Extract<
      Awaited<ReturnType<typeof prepareTrustedCompanyCommand>>,
      { readonly kind: 'PREPARED' }
    >['prepared'];
  }[] = [];
  const courseStops = new Map<
    string,
    {
      readonly previous: CompanyCombatAggregateState;
      readonly command: Extract<
        ReturnType<typeof prepareCourseInterruption>,
        { kind: 'PREPARED' }
      >['command'];
      readonly next: CompanyCombatAggregateState;
      readonly events: readonly Readonly<object>[];
    }
  >();
  const orderedCompanies = joinRows.toSorted((a, b) => compareCodeUnits(a.companyId, b.companyId));
  for (const join of orderedCompanies) {
    const previous = companyStates.get(join.companyId);
    if (!previous || BigInt(join.campaignTick) > BigInt(atTick)) return undefined;
    const previousLifecycle = previous.economy.lifecycle;
    const previousPhysical = previous.economy.physical;
    if (
      join.publicRevision !== previousLifecycle.knowledge.revision ||
      !previousPhysical ||
      previousLifecycle.worldId !== worldId ||
      previousLifecycle.companyId !== join.companyId ||
      BigInt(previousLifecycle.campaignTick) > BigInt(atTick) ||
      previous.economy.finance.processedTick !== previousLifecycle.campaignTick ||
      previousPhysical.processedTick !== previousLifecycle.campaignTick ||
      previousLifecycle.parties.length !== 1
    )
      return undefined;

    let state = previous;
    if (previous.learning.tasks.tasks.some((task) => !task.stop && !task.terminal)) {
      const commandId = `course-encounter-stop-${contract.instance_id}-${join.companyId}-${atTick}`;
      const food = prepareStationaryFoodFacts(previous, atTick, commandId);
      if (food.kind !== 'PREPARED') return undefined;
      const interruption = prepareCourseInterruption({
        state: previous,
        commandId,
        sourceEventId: `course-encounter-stop-event-${contract.instance_id}-${join.companyId}-${atTick}`,
        atTick,
        reason: 'PREREQUISITES',
        physicalFacts: food.facts,
      });
      if (interruption.kind !== 'PREPARED') return undefined;
      state = interruption.next;
      courseStops.set(join.companyId, {
        previous,
        command: interruption.command,
        next: interruption.next,
        events: interruption.events,
      });
    } else if (previousLifecycle.campaignTick !== atTick) {
      const party = previousLifecycle.parties[0]!;
      if (party.location.kind !== 'AT') return undefined;
      const commandId = randomUUID();
      const sourceEventId = travelAdvanceSourceEventId(worldId, join.companyId, commandId);
      const parsed = parseCompanyCommand({
        schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
        commandId,
        sourceEventId,
        worldId,
        companyId: join.companyId,
        actorRef: { kind: 'SYSTEM', id: 'world-travel' },
        expectedRevision: canonicalRevision(previousLifecycle.revision),
        campaignTick: atTick,
        rulesetId: COMPANY_RULESET_ID,
        type: 'AdvanceCampaign',
        payload: { toTick: atTick, authoritativeInputs: [] },
      });
      if (!parsed.ok) return undefined;
      const identity = {
        kind: 'WORLD_REQUEST' as const,
        worldId,
        companyId: join.companyId,
        commandId,
        // The stable key names the request, not its execution time: `toTick` is
        // execution authority and is rejected inside a stable world request key.
        requestKey: canonicalJson({
          kind: 'FIRST_HUNT_JOIN_CATCH_UP',
          instanceId: contract.instance_id,
        }),
      };
      const prepared = await prepareTrustedCompanyCommand({
        transaction,
        accountId: join.accountId,
        lockedPriorState: previous,
        command: parsed.command,
        stableRequestKey: stableCompanyRequestKey(identity),
        expectedPublicRevision: previousLifecycle.knowledge.revision,
        travelMode: 'DEPARTURE',
        travelFoodRouteBoundary: {
          kind: 'DEPARTURE',
          partyId: party.partyId,
          location: party.location,
          settledThroughTick: atTick,
          // A company that has eaten nothing since it came can still fight.
          pastTime: true,
        },
        context: {
          worldId,
          companyId: join.companyId,
          principal: { kind: 'SYSTEM', id: 'world-travel' },
          publicRevision: previousLifecycle.knowledge.revision,
          canonicalRevision: previousLifecycle.revision,
          atTick: campaignTick(atTick),
          completeGraph: true,
          contactIds: [],
          internalGrant: {
            commandId,
            sourceEventId,
            canonicalRequest: canonicalJson(parsed.command),
          },
          facts: [],
          financeFacts: [],
          physicalFacts: [],
          practiceFacts: [],
          trustedTransitSegments: [],
        },
      });
      if (prepared.kind !== 'PREPARED') return undefined;
      state = prepared.prepared.nextState;
      campaignAdvances.push({ previous, prepared: prepared.prepared });
    }

    // JOIN records durable player consent. Its original revision and tick identify that
    // consent; current ownership is checked here, place and fitness by the battle itself.
    statesAtTick.set(join.companyId, state);
    const owner = await transaction
      .selectFrom('company_account_owners')
      .select('account_id')
      .where('world_id', '=', worldId)
      .where('company_id', '=', join.companyId)
      .executeTakeFirst();
    if (owner?.account_id !== join.accountId) return undefined;
    entrants.push({ accountId: join.accountId, state });
  }

  const battle = prepareHuntBattle({
    worldId,
    profile,
    world,
    attempt,
    location: { kind: 'AT', ...profile.objectiveLocation },
    entrants,
    atTick,
  });
  if (!battle) return undefined;

  for (const { companyId } of orderedCompanies) {
    const catchUp = campaignAdvances.find(
      (entry) => entry.previous.economy.lifecycle.companyId === companyId,
    );
    const stateAtTick = statesAtTick.get(companyId);
    if (!stateAtTick) throw new TypeError('FIRST HUNT caught-up company root is missing');
    if (catchUp) {
      const prepared = catchUp.prepared;
      await updateCompanyAggregateWithReceipt(
        transaction,
        catchUp.previous.economy.lifecycle.revision,
        stateAtTick.economy.lifecycle.revision,
        stateAtTick,
        {
          receipt: {
            receiptId: randomUUID(),
            commandId: prepared.command.commandId,
            sourceKey: prepared.sourceKey,
            requestKey: prepared.stableRequestKey,
            response: prepared.response,
            resultingRevision: stateAtTick.economy.lifecycle.revision,
          },
          command: prepared.command,
          auditEvents: prepared.events.map((event) => ({
            ...event,
            revision: stateAtTick.economy.lifecycle.revision,
          })),
        },
      );
    } else {
      const stop = courseStops.get(companyId);
      if (stop) {
        const sourceKey = companySourceKey(stop.command);
        if (sourceKey === null) throw new TypeError('FIRST HUNT course stop source is invalid');
        await updateCompanyAggregateWithReceipt(
          transaction,
          stop.previous.economy.lifecycle.revision,
          stop.next.economy.lifecycle.revision,
          stop.next,
          {
            command: stop.command,
            receipt: {
              receiptId: randomUUID(),
              commandId: stop.command.commandId,
              sourceKey,
              requestKey: canonicalJson({
                kind: 'FIRST_HUNT_COURSE_INTERRUPTION',
                encounterId: battle.encounterId,
                companyId: stop.next.economy.lifecycle.companyId,
                atTick,
              }),
              response: {
                commandId: stop.command.commandId,
                ok: true,
                publicRevision: stop.next.economy.lifecycle.knowledge.revision,
              },
              resultingRevision: stop.next.economy.lifecycle.revision,
            },
            auditEvents: stop.events.map((event) => ({
              eventId: randomUUID(),
              revision: stop.next.economy.lifecycle.revision,
              event,
            })),
          },
        );
      }
    }
  }
  return storeHuntBattle(transaction, battle, { admissionLight: input.admissionLight, now });
}

function readJoinIntent(value: unknown, companyId: string): JoinIntent | undefined {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).toSorted().join('\0') !==
      ['accountId', 'campaignTick', 'companyId', 'publicRevision'].join('\0')
  )
    return undefined;
  const row = value as Record<string, unknown>;
  return row['companyId'] === companyId &&
    typeof row['accountId'] === 'string' &&
    typeof row['publicRevision'] === 'string' &&
    /^(0|[1-9][0-9]*)$/.test(row['publicRevision']) &&
    typeof row['campaignTick'] === 'string' &&
    /^(0|[1-9][0-9]*)$/.test(row['campaignTick'])
    ? {
        companyId,
        accountId: row['accountId'],
        publicRevision: row['publicRevision'],
        campaignTick: row['campaignTick'],
      }
    : undefined;
}

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
