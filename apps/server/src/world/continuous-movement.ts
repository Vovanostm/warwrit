import { fieldPartySize, PAINTED_GAME_WORLD_ID, stationarySite } from './map-context.js';
import { recordPaintedPlaceVisit } from '../world-lab/cartography-progress.js';
import { worldNavigationField } from './navigation-field.js';
import { readDangerousRouteMembership } from '../contracts/repository.js';
import { randomUUID } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Kysely, Transaction } from 'kysely';
import {
  acceptedWorldRegion,
  FIRST_HUNT_TRAVEL_SCOPE,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  CONTINUOUS_WORLD_REGION,
  SUPPLY_SHOPS,
  PAINTED_ATLAS_REGION,
  PAINTED_ATLAS_REGION_VERSION,
  TRAVEL_RULES,
  WORLD_REGION_VERSION,
  campaignTick,
  campaignTickAt,
  canonicalJson,
  canonicalRevision,
  companySourceKey,
  compileMovementPlan,
  continuousLocationPoint,
  continuousSurfaceAt,
  isContinuousPointWalkable,
  isContinuousRegionVersion,
  createCampaignClock,
  searchTravelPath,
  parseCompanyCommand,
  positionAt,
  isDangerousRouteContract,
  prepareCompanyEconomy,
  prepareContinuousCompanyMovement,
  prepareFreeMovementStop,
  readContinuousMovementPlan,
  readCompanyCombatAggregateState,
  ordinaryContractProfile,
  ordinaryCustodyTravelLoads,
  readOrdinaryContractState,
  huntProfile,
  WHOSE_WOLVES_INSTANCE_ID,
  whoseWolvesGuideEntitlement,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  ContinuousCompanyExecution,
  FreeMovementExecution,
  NavigationRegion,
  PointFp,
  PointMicroFp,
  TrustedTransitSegment,
} from '@warwrit/game-core';
import type {
  WorldFreeMovementV2RequestDto,
  WorldFreeMovementV2ResponseDto,
  WorldFreeMovementV2RejectionDto,
} from '@warwrit/protocol';
import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import { prepareCourseInterruption } from '../company/courses.js';
import { readLedGroup } from '../contracts/escorts.js';
import { CHARGED_RESCUE_PROFILE_IDS } from '../contracts/rescue-food.js';
import { readHuntWorldState } from '../contracts/first-hunt-runtime.js';
import { prepareStationaryFoodFacts } from '../company/travel-food.js';
import { resolveSessionAccount } from '../auth/session.js';
import {
  findOwnedCompanyId,
  loadCompanyAggregate,
  lockCompanyAggregate,
  readCompanyCommandReceipt,
  updateCompanyAggregateWithReceipt,
} from '../company/repository.js';
import { prepareTravelFoodFacts, travelAdvanceSourceEventId } from '../company/travel-food.js';
import type { TravelFoodRouteBoundary } from '../company/travel-food.js';
import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock, worldMoment, type WorldClockReading } from './clock.js';
import { readPartyRoute, readWorldRouteReceipt, type StoredPartyRoute } from './repository.js';

interface ContinuousMovementOptions {
  readonly database: Kysely<DatabaseSchema>;
  readonly worldId: string;
  readonly region?: NavigationRegion;
  readonly now?: () => Date;
  readonly sessionCookieName?: string;
  /** Adapter-owned atomic composition with another persisted world intent. */
  readonly execute?: (
    input: WorldFreeMovementV2RequestDto,
    accountId: string,
    expectedCompanyId: unknown,
  ) => Promise<WorldFreeMovementV2ResponseDto>;
}
type RejectionCode = WorldFreeMovementV2RejectionDto['code'];
type TrustedMovementTime = Date | (() => Date);
function movementNow(time: TrustedMovementTime): Date {
  return typeof time === 'function' ? time() : time;
}

export class MovementRejection extends Error {
  constructor(
    readonly code: RejectionCode,
    readonly approach?: WorldFreeMovementV2RejectionDto['approach'],
  ) {
    super(code);
  }
}
interface StoredContinuousMovement {
  readonly kind: 'CONTINUOUS_MOVEMENT';
  readonly acceptedByAccountId: string;
  readonly execution: ContinuousCompanyExecution;
  readonly status: 'MOVING' | 'STOPPED' | 'ARRIVED';
  readonly lastBoundaryMs?: string;
}
// Retain legacy startup warmup instead of compiling the field inside the first command.
worldNavigationField(CONTINUOUS_WORLD_REGION);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
export const isWorldMovementRevision = (v: unknown): v is string =>
  typeof v === 'string' && /^(0|[1-9]\d{0,18})$/.test(v);
export const isWorldMovementId = (v: unknown): v is string =>
  typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(v);

function parseContinuousMovementRequest(value: unknown): WorldFreeMovementV2RequestDto | undefined {
  if (
    !object(value) ||
    !exact(value, [
      'schemaVersion',
      'commandId',
      'expectedPublicRevision',
      'expectedMovementEpoch',
      'action',
    ]) ||
    value['schemaVersion'] !== 2 ||
    !isWorldMovementId(value['commandId']) ||
    !isWorldMovementRevision(value['expectedPublicRevision']) ||
    !isWorldMovementRevision(value['expectedMovementEpoch']) ||
    !object(value['action'])
  )
    return undefined;
  const a = value['action'];
  if (a['kind'] === 'STOP')
    return exact(a, ['kind']) ? (value as unknown as WorldFreeMovementV2RequestDto) : undefined;
  if (
    a['kind'] !== 'MOVE_TO' ||
    !exact(a, ['kind', 'mapEdition', 'target']) ||
    !isWorldMovementId(a['mapEdition']) ||
    !object(a['target'])
  )
    return undefined;
  const t = a['target'];
  const valid =
    t['kind'] === 'SITE'
      ? exact(t, ['kind', 'siteId']) && isWorldMovementId(t['siteId'])
      : t['kind'] === 'TERRAIN' &&
        exact(t, ['kind', 'xFp', 'zFp']) &&
        Number.isSafeInteger(t['xFp']) &&
        Number.isSafeInteger(t['zFp']);
  return valid ? (value as unknown as WorldFreeMovementV2RequestDto) : undefined;
}

function readContinuous(row: StoredPartyRoute | undefined): StoredContinuousMovement | undefined {
  if (!row || !object(row.accepted_route) || row.accepted_route['kind'] !== 'CONTINUOUS_MOVEMENT')
    return undefined;
  const s = row.accepted_route as unknown as StoredContinuousMovement;
  if (
    !isWorldMovementId(s.acceptedByAccountId) ||
    s.execution?.schemaVersion !== 2 ||
    s.execution.partyId !== row.party_id ||
    s.execution.routeEpoch !== row.route_epoch ||
    (s.execution.plan?.planVersion !== 2 &&
      s.execution.plan?.planVersion !== 3 &&
      s.execution.plan?.planVersion !== 4) ||
    s.execution.plan.planId !== row.segment_id ||
    !isContinuousRegionVersion(s.execution.plan.mapEdition) ||
    (s.execution.plan.navigationVersion === 'polygon-v1') !==
      (s.execution.plan.mapEdition === 'seroe-porechye-continuous-v5' ||
        s.execution.plan.mapEdition === PAINTED_ATLAS_REGION_VERSION) ||
    s.execution.plan.speedProfileId !== row.profile_id ||
    s.execution.regionVersion !== row.region_version ||
    !['MOVING', 'STOPPED', 'ARRIVED'].includes(s.status)
  )
    throw new Error('Invalid saved continuous movement');
  // Projection also validates the frozen time origin; no current map rebake of accepted plans.
  readContinuousMovementPlan(s.execution.plan);
  if (
    !isWorldMovementRevision(s.execution.startedAt) ||
    !isWorldMovementRevision(s.execution.arrivesAt) ||
    BigInt(s.execution.arrivesAt) < BigInt(s.execution.startedAt) ||
    (s.lastBoundaryMs !== undefined && !isWorldMovementRevision(s.lastBoundaryMs)) ||
    (s.execution.plan.movementEpoch !== s.execution.routeEpoch && s.status === 'MOVING') ||
    (row.status === 'IN_TRANSIT') !== (s.status === 'MOVING')
  )
    throw new Error('Invalid saved continuous movement');
  positionAt(s.execution.plan, s.execution.plan.startedAtMs);
  return s;
}
function root(state: CompanyCombatAggregateState) {
  if (!state.economy.physical) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  return {
    lifecycle: state.economy.lifecycle,
    finance: state.economy.finance,
    physical: state.economy.physical,
  };
}
function withRoot(state: CompanyCombatAggregateState, next: ReturnType<typeof root>) {
  return readCompanyCombatAggregateState({ ...state, economy: { ...state.economy, ...next } });
}
function applyContinuousMove(
  state: CompanyCombatAggregateState,
  input: Parameters<typeof prepareContinuousCompanyMovement>[0],
  events: Readonly<object>[],
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
) {
  const prepared = prepareContinuousCompanyMovement({ ...input, region });
  events.push(...prepared.observationEvents);
  return withRoot(state, prepared.root);
}

function stopContinuousMovement(
  state: CompanyCombatAggregateState,
  stored: StoredContinuousMovement,
  partyId: string,
  prior: ContinuousCompanyExecution,
  nowMs: string,
  events: Readonly<object>[],
  region: NavigationRegion,
) {
  return {
    state: applyContinuousMove(
      state,
      {
        root: root(state),
        partyId,
        segmentId: prior.plan.planId,
        prior,
        next: null,
        nowMs,
      },
      events,
      region,
    ),
    stored: { ...stored, status: 'STOPPED' as const, lastBoundaryMs: nowMs },
  };
}

function segment(
  state: CompanyCombatAggregateState,
  execution: ContinuousCompanyExecution | FreeMovementExecution,
  segmentId: string,
): TrustedTransitSegment {
  return {
    worldId: state.economy.lifecycle.worldId,
    companyId: state.economy.lifecycle.companyId,
    partyId: execution.partyId,
    segmentId,
    routeEpoch: execution.routeEpoch,
    profileId: TRAVEL_RULES.profileId,
    startedAt: campaignTick(execution.startedAt),
    dueTick: campaignTick(execution.arrivesAt),
  };
}
function commandFor(state: CompanyCombatAggregateState, toTick: string, commandId: string) {
  const l = state.economy.lifecycle;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId,
    sourceEventId: travelAdvanceSourceEventId(l.worldId, l.companyId, commandId),
    worldId: l.worldId,
    companyId: l.companyId,
    actorRef: { kind: 'SYSTEM', id: 'world-travel' },
    expectedRevision: canonicalRevision(l.revision),
    campaignTick: toTick,
    rulesetId: COMPANY_RULESET_ID,
    type: 'AdvanceCampaign',
    payload: { toTick, authoritativeInputs: [] },
  });
  if (!parsed.ok || parsed.command.type !== 'AdvanceCampaign')
    throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  return parsed.command;
}
/** Draft only. A late arrival is closed at its deadline before the stationary remainder. */
function advance(
  state: CompanyCombatAggregateState,
  tick: string,
  commandId: string,
  execution?: ContinuousCompanyExecution | FreeMovementExecution,
  segmentId?: string,
  events: Readonly<object>[] = [],
) {
  if (BigInt(tick) < BigInt(state.economy.lifecycle.campaignTick))
    throw new MovementRejection('TRUSTED_TIME_UNAVAILABLE');
  if (tick === state.economy.lifecycle.campaignTick) return state;
  if (state.encounter.active || state.learning.tasks.tasks.some((t) => !t.stop && !t.terminal))
    throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  const party = state.economy.lifecycle.parties[0];
  if (!party) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  const boundary: TravelFoodRouteBoundary =
    execution && segmentId
      ? { kind: 'FREE_MOVEMENT', execution, segmentId, settledThroughTick: tick }
      : {
          kind: 'DEPARTURE',
          partyId: party.partyId,
          location: party.location,
          settledThroughTick: tick,
        };
  // Food for an accepted leg was checked at departure, or the company chose to walk hungry.
  const food = prepareTravelFoodFacts(state, tick, commandId, boundary, true);
  if (food.kind !== 'PREPARED')
    throw new MovementRejection(
      food.reason === 'INSUFFICIENT_ITEMS' ? 'KNOWN_SUPPLY_SHORTAGE' : 'MOVEMENT_NOT_ALLOWED',
    );
  const command = commandFor(state, tick, commandId);
  const l = state.economy.lifecycle;
  const prepared = prepareCompanyEconomy(state.economy, command, {
    worldId: l.worldId,
    companyId: l.companyId,
    principal: { kind: 'SYSTEM', id: 'world-travel' },
    publicRevision: l.knowledge.revision,
    canonicalRevision: l.revision,
    atTick: campaignTick(tick),
    completeGraph: true,
    contactIds: [],
    internalGrant: {
      commandId,
      sourceEventId: command.sourceEventId!,
      canonicalRequest: canonicalJson(command),
    },
    facts: [],
    financeFacts: [],
    physicalFacts: food.facts,
    practiceFacts: [],
    trustedTransitSegments: execution && segmentId ? [segment(state, execution, segmentId)] : [],
  });
  if (prepared.kind !== 'PREPARED' || prepared.replayed || prepared.receipt.requirements.length)
    throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  events.push(...prepared.receipt.events);
  return readCompanyCombatAggregateState({ ...state, economy: prepared.next });
}
/** Arrival stays committed at its deadline if ordinary stock catch-up cannot yet close the rest. */
function advanceStationaryRemainder(
  state: CompanyCombatAggregateState,
  tick: string,
  commandId: string,
  events: Readonly<object>[],
) {
  try {
    return advance(state, tick, commandId, undefined, undefined, events);
  } catch (error) {
    if (error instanceof MovementRejection && error.code === 'KNOWN_SUPPLY_SHORTAGE') return state;
    throw error;
  }
}

export function prepareDueContinuousMovement(
  state: CompanyCombatAggregateState,
  row: StoredPartyRoute | undefined,
  clock: WorldClockReading,
  commandId: string,
  region: NavigationRegion = row?.region_version === PAINTED_ATLAS_REGION_VERSION
    ? PAINTED_ATLAS_REGION
    : CONTINUOUS_WORLD_REGION,
) {
  if (BigInt(clock.tick) < BigInt(state.economy.lifecycle.campaignTick))
    throw new MovementRejection('TRUSTED_TIME_UNAVAILABLE');
  const events: Readonly<object>[] = [];
  const stored = readContinuous(row);
  if (
    stored &&
    BigInt(clock.nowMs) < BigInt(stored.lastBoundaryMs ?? stored.execution.plan.startedAtMs)
  )
    throw new MovementRejection('TRUSTED_TIME_UNAVAILABLE');
  if (
    stored?.status === 'MOVING' &&
    BigInt(clock.nowMs) >= BigInt(stored.execution.plan.arrivesAtMs)
  ) {
    let next = advance(
      state,
      stored.execution.arrivesAt,
      `${commandId}.due`,
      stored.execution,
      row!.segment_id,
      events,
    );
    next = applyContinuousMove(
      next,
      {
        root: root(next),
        partyId: row!.party_id,
        segmentId: row!.segment_id,
        prior: stored.execution,
        next: null,
        nowMs: stored.execution.plan.arrivesAtMs,
      },
      events,
      region,
    );
    next = advanceStationaryRemainder(next, clock.tick, `${commandId}.rest`, events);
    return {
      state: next,
      stored: { ...stored, status: 'ARRIVED' as const, lastBoundaryMs: clock.nowMs },
      epoch: (BigInt(row!.route_epoch) + 1n).toString(),
      events,
      changed: true,
    };
  }
  // Retained V1 execution uses its saved tick schedule, never the new terrain profile.
  if (
    row?.status === 'IN_TRANSIT' &&
    object(row.accepted_route) &&
    row.accepted_route['kind'] === 'FREE_MOVEMENT'
  ) {
    const old = row.accepted_route;
    const execution = old['execution'] as FreeMovementExecution;
    if (
      execution?.schemaVersion !== 1 ||
      execution.regionVersion !== WORLD_REGION_VERSION ||
      execution.partyId !== row.party_id ||
      !isWorldMovementRevision(execution.arrivesAt)
    )
      throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
    if (BigInt(clock.tick) >= BigInt(execution.arrivesAt)) {
      let next = advance(
        state,
        execution.arrivesAt,
        `${commandId}.due`,
        execution,
        row.segment_id,
        events,
      );
      const legacyRegion = requireLegacyRegion();
      const stopped = prepareFreeMovementStop({
        root: root(next),
        region: legacyRegion,
        execution,
        segmentId: row.segment_id,
        trustedTick: campaignTick(execution.arrivesAt),
      });
      events.push(...stopped.observationEvents);
      next = withRoot(next, stopped.root);
      next = advanceStationaryRemainder(next, clock.tick, `${commandId}.rest`, events);
      return {
        state: next,
        stored: undefined,
        legacy: { ...old, status: 'ARRIVED' },
        epoch: row.route_epoch,
        events,
        changed: true,
      };
    }
    throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  }
  return { state, stored, epoch: row?.route_epoch ?? '0', events, changed: false };
}
function requireLegacyRegion() {
  const r = acceptedWorldRegion(WORLD_REGION_VERSION);
  if (!r) throw new Error('Legacy region unavailable');
  return r;
}

function responseFor(
  state: CompanyCombatAggregateState,
  stored: StoredContinuousMovement | undefined,
  epoch: string,
  clock: WorldClockReading,
  commandId?: string,
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
): WorldFreeMovementV2ResponseDto {
  const field = worldNavigationField(region);
  const party = state.economy.lifecycle.parties[0];
  const moving = stored?.status === 'MOVING';
  const point = moving
    ? positionAt(stored.execution.plan, clock.nowMs)
    : party && continuousLocationPoint(party.location, region);
  if (!point) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  return {
    schemaVersion: 2,
    result: 'ACCEPTED',
    ...(commandId ? { commandId } : {}),
    publicRevision: state.economy.lifecycle.knowledge.revision,
    movementEpoch: epoch,
    serverTimeMs: clock.nowMs,
    worldTick: clock.tick,
    mode: moving
      ? 'MOVING'
      : party?.location.kind === 'AT'
        ? 'STATIONARY_SITE'
        : 'STATIONARY_TERRAIN',
    point,
    surface: continuousSurfaceAt(field, {
      xFp: Number(point.xMicroFp) / 65536,
      zFp: Number(point.zMicroFp) / 65536,
    }),
    plan: moving ? stored.execution.plan : null,
  };
}
async function persistWorldRouteReceipt(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly accountId: string;
    readonly commandId: string;
    readonly requestKey: string;
    readonly response: WorldFreeMovementV2ResponseDto;
  },
) {
  await transaction
    .insertInto('world_route_receipts')
    .values({
      world_id: input.worldId,
      company_id: input.companyId,
      account_id: input.accountId,
      command_id: input.commandId,
      request_key: input.requestKey,
      response: { ...input.response },
      resulting_public_revision: input.response.publicRevision,
    })
    .execute();
}

async function persistCandidate(
  transaction: Transaction<DatabaseSchema>,
  prior: CompanyCombatAggregateState,
  next: CompanyCombatAggregateState,
  accountId: string,
  commandId: string,
  requestKey: string,
  response: WorldFreeMovementV2ResponseDto,
  events: readonly Readonly<object>[] = [],
) {
  const l = prior.economy.lifecycle;
  const command = commandFor(prior, next.economy.lifecycle.campaignTick, commandId);
  await updateCompanyAggregateWithReceipt(
    transaction,
    l.revision,
    next.economy.lifecycle.revision,
    next,
    {
      command,
      receipt: {
        receiptId: randomUUID(),
        commandId,
        sourceKey: companySourceKey(command),
        requestKey: canonicalJson({
          kind: 'WORLD_REQUEST',
          worldId: l.worldId,
          companyId: l.companyId,
          commandId,
          requestKey,
        }),
        response: { commandId, ok: true, publicRevision: response.publicRevision },
        resultingRevision: next.economy.lifecycle.revision,
      },
      auditEvents: [
        ...events.map((event) => ({
          eventId: randomUUID(),
          revision: next.economy.lifecycle.revision,
          event,
        })),
        {
          eventId: randomUUID(),
          revision: next.economy.lifecycle.revision,
          event: {
            kind: 'ContinuousMovementCommitted',
            commandId,
            atTick: next.economy.lifecycle.campaignTick,
            movementEpoch: response.movementEpoch,
            point: response.point,
          },
        },
      ],
    },
  );
  await persistWorldRouteReceipt(transaction, {
    worldId: l.worldId,
    companyId: l.companyId,
    accountId,
    commandId,
    requestKey,
    response,
  });
}
async function storeRoute(
  transaction: Transaction<DatabaseSchema>,
  state: CompanyCombatAggregateState,
  stored: StoredContinuousMovement,
  epoch: string,
) {
  const e = stored.execution,
    l = state.economy.lifecycle;
  await transaction
    .insertInto('world_party_routes')
    .values({
      world_id: l.worldId,
      company_id: l.companyId,
      party_id: e.partyId,
      route_epoch: epoch,
      segment_id: e.plan.planId,
      profile_id: e.plan.speedProfileId,
      region_version: e.regionVersion,
      status: stored.status === 'MOVING' ? 'IN_TRANSIT' : 'ARRIVED',
      accepted_route: { ...stored, execution: { ...e, routeEpoch: epoch } },
    })
    .onConflict((c) =>
      c.columns(['world_id', 'company_id', 'party_id']).doUpdateSet({
        route_epoch: epoch,
        segment_id: e.plan.planId,
        profile_id: e.plan.speedProfileId,
        region_version: e.regionVersion,
        status: stored.status === 'MOVING' ? 'IN_TRANSIT' : 'ARRIVED',
        accepted_route: { ...stored, execution: { ...e, routeEpoch: epoch } },
      }),
    )
    .execute();
}

async function recordArrivalVisit(
  transaction: Transaction<DatabaseSchema>,
  candidate: ReturnType<typeof prepareDueContinuousMovement>,
) {
  const lifecycle = candidate.state.economy.lifecycle;
  if (
    !candidate.changed ||
    lifecycle.worldId !== PAINTED_GAME_WORLD_ID ||
    candidate.stored?.status !== 'ARRIVED'
  )
    return;
  const siteId = stationarySite(lifecycle);
  if (!siteId) return;
  const { partyId, plan } = candidate.stored.execution;
  await recordPaintedPlaceVisit(
    transaction,
    lifecycle.worldId,
    { companyId: lifecycle.companyId, partyId },
    siteId,
    plan.arrivesAtMs,
  );
}

export async function persistDueContinuousMovementRoute(
  transaction: Transaction<DatabaseSchema>,
  candidate: ReturnType<typeof prepareDueContinuousMovement>,
) {
  if (!candidate.changed) return;
  await recordArrivalVisit(transaction, candidate);
  if (candidate.stored)
    await storeRoute(transaction, candidate.state, candidate.stored, candidate.epoch);
  else if (candidate.legacy) {
    const l = candidate.state.economy.lifecycle;
    await transaction
      .updateTable('world_party_routes')
      .set({ status: 'ARRIVED', route_epoch: candidate.epoch, accepted_route: candidate.legacy })
      .where('world_id', '=', l.worldId)
      .where('company_id', '=', l.companyId)
      .where('party_id', '=', candidate.state.economy.lifecycle.parties[0]!.partyId)
      .execute();
  }
}
/** Caller holds account/root locks and must roll back a rejected enclosing intent. */
export async function settleDueContinuousMovementInTransaction(
  transaction: Transaction<DatabaseSchema>,
  state: CompanyCombatAggregateState,
  accountId: string,
  clock: WorldClockReading,
) {
  const l = state.economy.lifecycle,
    party = l.parties[0];
  if (!party) return state;
  const row = await readPartyRoute(transaction, l.worldId, l.companyId, party.partyId, true);
  const region =
    row?.region_version === PAINTED_ATLAS_REGION_VERSION
      ? PAINTED_ATLAS_REGION
      : CONTINUOUS_WORLD_REGION;
  const commandId = randomUUID(),
    candidate = prepareDueContinuousMovement(state, row, clock, commandId, region);
  if (candidate.changed) {
    const response = responseFor(
      candidate.state,
      candidate.stored,
      candidate.epoch,
      clock,
      commandId,
      region,
    );
    await persistCandidate(
      transaction,
      state,
      candidate.state,
      accountId,
      commandId,
      canonicalJson({ kind: 'SYSTEM_ARRIVAL', segmentId: row!.segment_id }),
      response,
      candidate.events,
    );
    await persistDueContinuousMovementRoute(transaction, candidate);
  }
  return candidate.state;
}

/** The last way of a company, where it led, and where that puts the company at any moment. */
export function readWay(row: StoredPartyRoute | undefined):
  | {
      readonly state: 'MOVING' | 'STOPPED' | 'ARRIVED';
      readonly siteId: string | null;
      readonly at: (atMs: string) => PointMicroFp;
    }
  | undefined {
  const stored = readContinuous(row);
  if (!stored) return undefined;
  const { status: state, lastBoundaryMs } = stored;
  const { plan, siteId } = stored.execution;
  const boundMs = (atMs: string) => {
    if (state === 'ARRIVED') return plan.arrivesAtMs;
    if (state === 'STOPPED') return lastBoundaryMs ?? plan.startedAtMs;
    return BigInt(atMs) < BigInt(plan.startedAtMs) ? plan.startedAtMs : atMs;
  };
  return { state, siteId, at: (atMs) => positionAt(plan, boundMs(atMs)) };
}

/** Where the company of this route is at any moment. Before the accepted route it is at its start. */
export function companyRoutePosition(
  state: CompanyCombatAggregateState,
  row: StoredPartyRoute | undefined,
  region: NavigationRegion,
): ((atMs: string) => PointMicroFp) | undefined {
  const way = readWay(row);
  if (way?.state === 'MOVING') return way.at;
  const location = state.economy.lifecycle.parties[0]?.location;
  const point = location && continuousLocationPoint(location, region);
  return point && (() => point);
}

/**
 * Stop a company where it is at this moment, because something on its way holds it. Food, wages
 * and fatigue are settled up to then. Writes nothing.
 */
export function prepareSystemStop(
  state: CompanyCombatAggregateState,
  row: StoredPartyRoute | undefined,
  atMs: string,
  now: WorldClockReading,
  region: NavigationRegion,
) {
  const commandId = randomUUID();
  const moment = worldMoment(now, atMs);
  // A new order or a purchase may have settled the company beyond that moment already.
  const clock =
    BigInt(atMs) < BigInt(readContinuous(row)?.lastBoundaryMs ?? '0') ||
    BigInt(moment.tick) < BigInt(state.economy.lifecycle.campaignTick)
      ? now
      : moment;
  const settled = prepareDueContinuousMovement(state, row, clock, commandId, region);
  const party = settled.state.economy.lifecycle.parties[0];
  if (!party) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  const events = [...settled.events];
  const prior = settled.stored?.status === 'MOVING' ? settled.stored.execution : null;
  let current = advance(
    settled.state,
    clock.tick,
    `${commandId}.advance`,
    prior ?? undefined,
    prior?.plan.planId,
    events,
  );
  let { stored, epoch } = settled;
  if (prior && stored) {
    const stopped = stopContinuousMovement(
      current,
      stored,
      party.partyId,
      prior,
      clock.nowMs,
      events,
      region,
    );
    current = stopped.state;
    stored = stopped.stored;
    epoch = (BigInt(epoch) + 1n).toString();
  }
  return {
    commandId,
    previous: state,
    clock,
    state: current,
    settled,
    stored,
    epoch,
    events,
    stopped: prior !== null,
    response: responseFor(current, stored, epoch, clock, commandId, region),
  };
}

/** Save a prepared stop with a receipt of its own. */
export async function persistSystemStop(
  transaction: Transaction<DatabaseSchema>,
  stop: ReturnType<typeof prepareSystemStop>,
  accountId: string,
  cause: Readonly<Record<string, string>>,
) {
  const { previous, state, settled, stored, epoch } = stop;
  if (state === previous) return;
  await persistCandidate(
    transaction,
    previous,
    state,
    accountId,
    stop.commandId,
    canonicalJson(cause),
    stop.response,
    stop.events,
  );
  if (stop.stopped && stored) await storeRoute(transaction, state, stored, epoch);
  else await persistDueContinuousMovementRoute(transaction, settled);
}

async function lockOwnedMovementCompany(
  tx: Transaction<DatabaseSchema>,
  worldId: string,
  accountId: string,
) {
  const companyId = await findOwnedCompanyId(tx, worldId, accountId);
  if (!companyId) throw new MovementRejection('NOT_AUTHORIZED');
  const state = await lockCompanyAggregate(tx, worldId, companyId);
  if (!state) throw new MovementRejection('NOT_AUTHORIZED');
  return { companyId, state };
}
// Snapshot reads have a narrower RangeError policy than movement commands.
function snapshotFailureCode(error: unknown): RejectionCode {
  if (error instanceof MovementRejection) return error.code;
  if (!(error instanceof RangeError)) throw error;
  return error.message === 'TRUSTED_TIME_UNAVAILABLE'
    ? 'TRUSTED_TIME_UNAVAILABLE'
    : 'MOVEMENT_NOT_ALLOWED';
}

export async function handleContinuousMovementRead(
  request: FastifyRequest,
  reply: FastifyReply,
  {
    database,
    worldId,
    region = CONTINUOUS_WORLD_REGION,
    now = () => new Date(),
    sessionCookieName,
  }: ContinuousMovementOptions,
) {
  const accountId = await resolveSessionAccount(request, database, sessionCookieName);
  if (!accountId)
    return reply
      .code(401)
      .send({ schemaVersion: 2, result: 'REJECTED', commandId: null, code: 'AUTH_REQUIRED' });
  try {
    const result = await readContinuousMovementSnapshot(database, worldId, accountId, region, now);
    return reply.header('Cache-Control', 'no-store').send(result);
  } catch (error) {
    const code = snapshotFailureCode(error);
    return reply
      .code(code === 'NOT_AUTHORIZED' ? 403 : code === 'TRUSTED_TIME_UNAVAILABLE' ? 503 : 422)
      .send({ schemaVersion: 2, result: 'REJECTED', commandId: null, code });
  }
}

function movementTransaction<T>(
  database: Kysely<DatabaseSchema>,
  action: (transaction: Transaction<DatabaseSchema>) => Promise<T>,
): Promise<T> {
  return database.isTransaction
    ? action(database as Transaction<DatabaseSchema>)
    : database.transaction().execute(action);
}

export async function readContinuousMovementSnapshot(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  accountId: string,
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
  now: TrustedMovementTime = () => new Date(),
  expectedCompanyId?: string,
): Promise<WorldFreeMovementV2ResponseDto> {
  return movementTransaction(database, async (tx) => {
    await tx
      .selectFrom('identity_accounts')
      .select('id')
      .where('id', '=', accountId)
      .forUpdate()
      .executeTakeFirst();
    const { companyId, state } = await lockOwnedMovementCompany(tx, worldId, accountId);
    if (expectedCompanyId !== undefined && companyId !== expectedCompanyId)
      throw new MovementRejection('NOT_AUTHORIZED');
    const party = state.economy.lifecycle.parties[0];
    if (!party) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
    const row = await readPartyRoute(tx, worldId, companyId, party.partyId, true);
    const commandId = randomUUID();
    // Every client polls this read. Hold the shared world clock only for a due arrival.
    let clock = await readWorldClock(tx, worldId, movementNow(now));
    let settled = prepareDueContinuousMovement(state, row, clock, commandId, region);
    if (settled.changed) {
      clock = await readWorldClock(tx, worldId, movementNow(now), true);
      settled = prepareDueContinuousMovement(state, row, clock, commandId, region);
    }
    const response = responseFor(
      settled.state,
      settled.stored,
      settled.epoch,
      clock,
      undefined,
      region,
    );
    if (settled.changed) {
      await persistCandidate(
        tx,
        state,
        settled.state,
        accountId,
        commandId,
        canonicalJson({ kind: 'SYSTEM_ARRIVAL', segmentId: row!.segment_id }),
        { ...response, commandId },
        settled.events,
      );
      await persistDueContinuousMovementRoute(tx, settled);
    }
    // Only the owner can recall a previous destination. Never add it to observer projections.
    const stopped = settled.stored;
    if (
      region.mapEdition === PAINTED_ATLAS_REGION_VERSION &&
      response.mode === 'STATIONARY_TERRAIN' &&
      stopped?.status === 'STOPPED' &&
      stopped.execution.siteId &&
      stopped.lastBoundaryMs !== undefined
    ) {
      const remaining = BigInt(stopped.execution.plan.arrivesAtMs) - BigInt(stopped.lastBoundaryMs);
      if (remaining > 0n)
        return {
          ...response,
          haltedJourney: { siteId: stopped.execution.siteId, remainingMs: String(remaining) },
        };
    }
    return response;
  });
}

/** Capture another authorized company's route before sampling a shared observation clock. */
export async function prepareContinuousMovementProjection(
  database: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
) {
  const state = await loadCompanyAggregate(database, worldId, companyId);
  const party = state?.economy.lifecycle.parties[0];
  if (!state || !party) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
  const row = await readPartyRoute(database, worldId, companyId, party.partyId);
  const stored = readContinuous(row);
  if (stored && stored.execution.plan.mapEdition !== region.mapEdition)
    throw new MovementRejection('MAP_EDITION_MISMATCH');
  return (clock: WorldClockReading) => ({
    partyId: party.partyId,
    movement: responseFor(state, stored, row?.route_epoch ?? '0', clock, undefined, region),
  });
}

/** Server-only location projection for another already-authorized world observer. */
export async function readContinuousMovementProjection(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string,
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
  now: TrustedMovementTime = () => new Date(),
): Promise<{
  readonly partyId: string;
  readonly movement: WorldFreeMovementV2ResponseDto;
}> {
  return movementTransaction(database, async (transaction) => {
    const project = await prepareContinuousMovementProjection(
      transaction,
      worldId,
      companyId,
      region,
    );
    const clock = await readWorldClock(transaction, worldId, movementNow(now));
    return project(clock);
  });
}

export async function executeContinuousMovement(
  database: ContinuousMovementOptions['database'],
  worldId: string,
  accountId: string,
  expectedCompanyId: unknown,
  input: WorldFreeMovementV2RequestDto,
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
  now: TrustedMovementTime = () => new Date(),
  requestIdentity: unknown = input,
  allowedSegment?: (from: PointFp, to: PointFp) => boolean,
) {
  return movementTransaction(database, async (tx) => {
    const account = await tx
      .selectFrom('identity_accounts')
      .select('id')
      .where('id', '=', accountId)
      .forUpdate()
      .executeTakeFirst();
    if (!account) throw new MovementRejection('AUTH_REQUIRED');
    const companyId = await findOwnedCompanyId(tx, worldId, accountId);
    if (!companyId || companyId !== expectedCompanyId)
      throw new MovementRejection('NOT_AUTHORIZED');
    const state = await lockCompanyAggregate(tx, worldId, companyId);
    if (!state) throw new MovementRejection('NOT_AUTHORIZED');
    const key = canonicalJson(requestIdentity),
      replay = await readWorldRouteReceipt(tx, worldId, companyId, input.commandId);
    if (replay) {
      if (replay.account_id !== accountId) throw new MovementRejection('NOT_AUTHORIZED');
      if (replay.request_key !== key) throw new MovementRejection('COMMAND_ID_CONFLICT');
      return replay.response as WorldFreeMovementV2ResponseDto;
    }
    if (await readCompanyCommandReceipt(tx, worldId, companyId, input.commandId))
      throw new MovementRejection('COMMAND_ID_CONFLICT');
    if (input.expectedPublicRevision !== state.economy.lifecycle.knowledge.revision)
      throw new MovementRejection('STALE_REVISION');
    const party = state.economy.lifecycle.parties[0];
    if (
      !party ||
      !fieldPartySize(state.economy.lifecycle, party.partyId) ||
      state.encounter.active ||
      state.economy.finance.maintenance.some((m) => m.kind === 'FIELD_CAMP' && m.endedAt === null)
    )
      throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
    const row = await readPartyRoute(tx, worldId, companyId, party.partyId, true);
    if (input.expectedMovementEpoch !== (row?.route_epoch ?? '0'))
      throw new MovementRejection('STALE_MOVEMENT_EPOCH');
    const clock = await readWorldClock(tx, worldId, movementNow(now), true);
    let movementState = state;
    const courseEvents: Readonly<object>[] = [];
    if (
      input.action.kind === 'MOVE_TO' &&
      state.learning.tasks.tasks.some((task) => !task.stop && !task.terminal)
    ) {
      const food = prepareStationaryFoodFacts(state, clock.tick, input.commandId);
      if (food.kind !== 'PREPARED') throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
      const interruption = prepareCourseInterruption({
        state,
        commandId: `course-movement-stop-${input.commandId}`,
        sourceEventId: `course-movement-stop-event-${input.commandId}`,
        atTick: clock.tick,
        reason: 'PREREQUISITES',
        physicalFacts: food.facts,
      });
      if (interruption.kind !== 'PREPARED') throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
      movementState = interruption.next;
      courseEvents.push(...interruption.events);
    }
    const settled = prepareDueContinuousMovement(
      movementState,
      row,
      clock,
      input.commandId,
      region,
    );
    let current = settled.state,
      stored = settled.stored,
      epoch = settled.epoch;
    const events = [...courseEvents, ...settled.events];
    const prior = stored?.status === 'MOVING' ? stored.execution : null;
    if (input.action.kind === 'STOP' && !prior) {
      const response = responseFor(current, stored, epoch, clock, input.commandId, region);
      if (settled.changed) {
        await persistCandidate(
          tx,
          state,
          current,
          accountId,
          input.commandId,
          key,
          response,
          events,
        );
        await persistDueContinuousMovementRoute(tx, settled);
        return response;
      }
      await persistWorldRouteReceipt(tx, {
        worldId,
        companyId,
        accountId,
        commandId: input.commandId,
        requestKey: key,
        response,
      });
      return response;
    }
    current = advance(
      current,
      clock.tick,
      `${input.commandId}.advance`,
      prior ?? undefined,
      prior?.plan.planId,
      events,
    );
    epoch = (BigInt(epoch) + 1n).toString();
    if (input.action.kind === 'MOVE_TO') {
      if (input.action.mapEdition !== region.mapEdition)
        throw new MovementRejection('MAP_EDITION_MISMATCH');
      const from = prior
        ? positionAt(prior.plan, clock.nowMs)
        : continuousLocationPoint(current.economy.lifecycle.parties[0]!.location, region);
      if (!from) throw new MovementRejection('MOVEMENT_NOT_ALLOWED');
      const target = input.action.target,
        site =
          target.kind === 'SITE'
            ? region.sites.find((entry) => entry.siteId === target.siteId)
            : undefined;
      if (target.kind === 'SITE' && !site) throw new MovementRejection('TARGET_BLOCKED');
      const goal =
        site?.anchorFp ??
        (target.kind === 'TERRAIN' ? { xFp: target.xFp, zFp: target.zFp } : undefined);
      if (!goal) throw new MovementRejection('TARGET_BLOCKED');
      if (
        goal.xFp < region.origin.xFp ||
        goal.xFp >= region.origin.xFp + region.columns * region.cellSizeFp ||
        goal.zFp < region.origin.zFp ||
        goal.zFp >= region.origin.zFp + region.rows * region.cellSizeFp
      )
        throw new MovementRejection('OUT_OF_BOUNDS');
      if (
        from.xMicroFp === String(goal.xFp * 65536) &&
        from.zMicroFp === String(goal.zFp * 65536)
      ) {
        if (prior) {
          const stopped = stopContinuousMovement(
            current,
            stored!,
            party.partyId,
            prior,
            clock.nowMs,
            events,
            region,
          );
          current = stopped.state;
          stored = stopped.stored;
        } else {
          epoch = settled.epoch;
          current = settled.state;
        }
        const response = {
          ...responseFor(current, stored, epoch, clock, input.commandId, region),
          result: prior ? ('ACCEPTED' as const) : ('ALREADY_AT_TARGET' as const),
        };
        if (prior || settled.changed) {
          await persistCandidate(
            tx,
            state,
            current,
            accountId,
            input.commandId,
            key,
            response,
            events,
          );
          if (prior && stored) await storeRoute(tx, current, stored, epoch);
          else await persistDueContinuousMovementRoute(tx, settled);
        } else
          await persistWorldRouteReceipt(tx, {
            worldId,
            companyId,
            accountId,
            commandId: input.commandId,
            requestKey: key,
            response,
          });
        return response;
      }
      const field = worldNavigationField(region);
      if (!isContinuousPointWalkable(field, goal)) throw new MovementRejection('TARGET_BLOCKED');
      const { path, approach } = searchTravelPath(
        field,
        { xFp: Number(from.xMicroFp) / 65536, zFp: Number(from.zMicroFp) / 65536 },
        goal,
        allowedSegment,
      );
      if (!path || path.length < 2)
        throw new MovementRejection('NO_PATH', !prior && site ? approach : undefined);
      const guests: { readonly personId: string; readonly travelMode?: 'ON_FOOT' | 'STRETCHER' }[] =
        [];
      for (const instanceId of CHARGED_RESCUE_PROFILE_IDS) {
        const profile = ordinaryContractProfile(instanceId);
        if (!profile) throw new TypeError(`Rescue profile ${instanceId} is unavailable`);
        const row = await tx
          .selectFrom('ordinary_contracts')
          .select(['profile_id', 'state'])
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .executeTakeFirst();
        if (row) {
          const contractState = readOrdinaryContractState(profile, row.state, row.profile_id);
          guests.push(...ordinaryCustodyTravelLoads(contractState, companyId));
        }
      }
      const group = await readLedGroup(tx, worldId, companyId, clock.tick);
      const fedGuests = guests.length + (group && !group.ownFood ? group.people.length : 0);
      const custodyModes = [...guests, ...(group ? [group] : [])].flatMap(({ travelMode }) =>
        travelMode ? [travelMode] : [],
      );
      const originSiteId =
        current.economy.lifecycle.parties[0]!.location.kind === 'AT'
          ? current.economy.lifecycle.parties[0]!.location.siteId
          : '';
      const wolfGuideProfile = huntProfile(WHOSE_WOLVES_INSTANCE_ID);
      const wolfGuideRow =
        originSiteId === 'tikhaya-gat' && site?.siteId === 'severny-dvor'
          ? await tx
              .selectFrom('world_hunt_states')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('instance_id', '=', WHOSE_WOLVES_INSTANCE_ID)
              .executeTakeFirst()
          : undefined;
      const wolfGuideState =
        wolfGuideRow && wolfGuideProfile
          ? readHuntWorldState(worldId, wolfGuideProfile, wolfGuideRow).questState
          : undefined;
      const guide = wolfGuideState
        ? whoseWolvesGuideEntitlement(wolfGuideState, companyId, originSiteId, site?.siteId ?? '')
        : undefined;
      // A stop on the way, by order or by a fight, does not make the company forget the way.
      const interrupted =
        site && stored && stored.status !== 'ARRIVED' && stored.execution.siteId === site.siteId
          ? stored.execution.plan.travelModifiers
          : undefined;
      const guideSourceEventId = guide?.sourceEventId ?? interrupted?.wolvesGuideSourceEventId;
      const travelModifiers =
        fedGuests > 0 || custodyModes.length > 0 || guideSourceEventId !== undefined
          ? {
              ...(custodyModes.length > 0 ? { custodyModes } : {}),
              ...(fedGuests > 0 ? { additionalFoodPersons: fedGuests } : {}),
              ...(guideSourceEventId ? { wolvesGuideSourceEventId: guideSourceEventId } : {}),
            }
          : undefined;
      const plan = compileMovementPlan({
        field,
        path,
        startedAtMs: clock.nowMs,
        movementEpoch: epoch,
        planId: randomUUID(),
        ...(travelModifiers ? { travelModifiers } : {}),
      });
      const arrivesAt = campaignTickAt(
        createCampaignClock(clock.epochMs, clock.startingTick),
        plan.arrivesAtMs,
      );
      let dangerAuthorization: ContinuousCompanyExecution['dangerAuthorization'];
      if (plan.dangerAreaIds.length) {
        if (plan.dangerAreaIds.some((area) => area !== 'staraya-melnitsa-yard'))
          throw new MovementRejection('ROUTE_FORBIDDEN');
        const membership = await readDangerousRouteMembership(tx, worldId, companyId);
        const retained = stored?.execution.dangerAuthorization;
        const scopedRetained =
          retained &&
          retained.worldId === worldId &&
          retained.companyId === companyId &&
          retained.partyId === party.partyId &&
          isDangerousRouteContract(retained.instanceId, retained.profileId);
        const location = current.economy.lifecycle.parties[0]!.location;
        const newTrip =
          site?.siteId === FIRST_HUNT_TRAVEL_SCOPE.toSiteId &&
          membership &&
          ((location.kind === 'AT' && location.siteId === FIRST_HUNT_TRAVEL_SCOPE.fromSiteId) ||
            (scopedRetained && retained.purpose === 'NEW'));
        const returnTrip =
          site?.siteId === FIRST_HUNT_TRAVEL_SCOPE.fromSiteId &&
          (scopedRetained ||
            (location.kind === 'AT' &&
              location.siteId === FIRST_HUNT_TRAVEL_SCOPE.toSiteId &&
              membership));
        if (!newTrip && !returnTrip) throw new MovementRejection('ROUTE_FORBIDDEN');
        const grant = membership ?? retained!;
        dangerAuthorization = {
          worldId,
          companyId,
          partyId: party.partyId,
          instanceId: grant.instanceId,
          profileId: grant.profileId,
          termsDigest: grant.termsDigest,
          purpose: newTrip ? 'NEW' : 'RETURN',
        };
      }
      const execution: ContinuousCompanyExecution = {
        schemaVersion: 2,
        partyId: party.partyId,
        regionVersion: plan.mapEdition,
        routeEpoch: epoch,
        startedAt: clock.tick,
        arrivesAt,
        plan,
        siteId: site?.siteId ?? null,
        ...(dangerAuthorization ? { dangerAuthorization } : {}),
      };
      current = applyContinuousMove(
        current,
        {
          root: root(current),
          partyId: party.partyId,
          segmentId: plan.planId,
          prior,
          next: execution,
          nowMs: clock.nowMs,
        },
        events,
        region,
      );
      {
        // Forecast the actual accepted schedule; unavailable stock must not strand a saved trip.
        // A settlement that sells food stays reachable on an empty stomach, and rescued people
        // go hungry together with the company.
        const supply = prepareTravelFoodFacts(
          current,
          arrivesAt,
          `${input.commandId}.supply`,
          {
            kind: 'FREE_MOVEMENT',
            execution,
            segmentId: plan.planId,
            settledThroughTick: arrivesAt,
          },
          site !== undefined && SUPPLY_SHOPS.includes(site.siteId),
        );
        if (supply.kind !== 'PREPARED')
          throw new MovementRejection(
            supply.reason === 'INSUFFICIENT_ITEMS'
              ? 'KNOWN_SUPPLY_SHORTAGE'
              : 'MOVEMENT_NOT_ALLOWED',
          );
      }
      stored = {
        kind: 'CONTINUOUS_MOVEMENT',
        acceptedByAccountId: accountId,
        execution,
        status: 'MOVING',
        lastBoundaryMs: clock.nowMs,
      };
    } else if (prior) {
      const stopped = stopContinuousMovement(
        current,
        stored!,
        party.partyId,
        prior,
        clock.nowMs,
        events,
        region,
      );
      current = stopped.state;
      stored = stopped.stored;
    }
    const response = responseFor(current, stored, epoch, clock, input.commandId, region);
    await persistCandidate(tx, state, current, accountId, input.commandId, key, response, events);
    // A new order can settle the previous arrival and replace its route in one transaction.
    await recordArrivalVisit(tx, settled);
    if (stored) await storeRoute(tx, current, stored, epoch);
    return response;
  });
}
export async function handleContinuousMovementPost(
  request: FastifyRequest,
  reply: FastifyReply,
  options: ContinuousMovementOptions,
) {
  const input = parseContinuousMovementRequest(request.body);
  if (!input)
    return reply
      .code(400)
      .send({ schemaVersion: 2, result: 'REJECTED', commandId: null, code: 'INVALID_COMMAND' });
  const accountId = await resolveSessionAccount(
    request,
    options.database,
    options.sessionCookieName,
  );
  if (!accountId)
    return reply.code(401).send({
      schemaVersion: 2,
      result: 'REJECTED',
      commandId: input.commandId,
      code: 'AUTH_REQUIRED',
    });
  try {
    return reply
      .header('Cache-Control', 'no-store')
      .send(
        options.execute
          ? await options.execute(
              input,
              accountId,
              request.headers[WORLD_EXPECTED_COMPANY_ID_HEADER],
            )
          : await executeContinuousMovement(
              options.database,
              options.worldId,
              accountId,
              request.headers[WORLD_EXPECTED_COMPANY_ID_HEADER],
              input,
              options.region,
              options.now,
            ),
      );
  } catch (error) {
    if (error instanceof MovementRejection || error instanceof RangeError) {
      const code =
        error instanceof MovementRejection
          ? error.code
          : ['ROUTE_TOO_COMPLEX', 'MOVEMENT_NOT_ALLOWED', 'TRUSTED_TIME_UNAVAILABLE'].includes(
                error.message,
              )
            ? (error.message as RejectionCode)
            : 'NO_PATH';
      return reply
        .code(
          code === 'NOT_AUTHORIZED'
            ? 403
            : code === 'AUTH_REQUIRED'
              ? 401
              : code === 'TRUSTED_TIME_UNAVAILABLE'
                ? 503
                : [
                      'STALE_REVISION',
                      'STALE_MOVEMENT_EPOCH',
                      'COMMAND_ID_CONFLICT',
                      'MAP_EDITION_MISMATCH',
                    ].includes(code)
                  ? 409
                  : 422,
        )
        .send({
          schemaVersion: 2,
          result: 'REJECTED',
          commandId: input.commandId,
          code,
          ...(code === 'MAP_INFORMATION_REQUIRED' &&
            error instanceof MovementRejection &&
            error.approach && { approach: error.approach }),
        });
    }
    throw error;
  }
}

export async function processContinuousMovementCandidate(
  database: ContinuousMovementOptions['database'],
  worldId: string,
  candidate: { companyId: string; partyId: string; acceptedByAccountId: string },
  now: TrustedMovementTime = () => new Date(),
  region: NavigationRegion = CONTINUOUS_WORLD_REGION,
) {
  return database.transaction().execute(async (tx) => {
    const account = await tx
      .selectFrom('identity_accounts')
      .select('id')
      .where('id', '=', candidate.acceptedByAccountId)
      .forUpdate()
      .executeTakeFirst();
    if (
      !account ||
      (await findOwnedCompanyId(tx, worldId, candidate.acceptedByAccountId)) !== candidate.companyId
    )
      return;
    const state = await lockCompanyAggregate(tx, worldId, candidate.companyId);
    if (!state) return;
    const row = await readPartyRoute(tx, worldId, candidate.companyId, candidate.partyId, true);
    if (
      !row ||
      row.status !== 'IN_TRANSIT' ||
      !object(row.accepted_route) ||
      row.accepted_route['acceptedByAccountId'] !== candidate.acceptedByAccountId ||
      !['FREE_MOVEMENT', 'CONTINUOUS_MOVEMENT'].includes(String(row.accepted_route['kind']))
    )
      return;
    const clock = await readWorldClock(tx, worldId, movementNow(now), true),
      commandId = randomUUID();
    if (row.accepted_route['kind'] === 'FREE_MOVEMENT') {
      const e = row.accepted_route['execution'] as FreeMovementExecution;
      if (BigInt(clock.tick) < BigInt(e.arrivesAt)) return;
    } else if (BigInt(clock.nowMs) < BigInt(readContinuous(row)!.execution.plan.arrivesAtMs))
      return;
    const settled = prepareDueContinuousMovement(state, row, clock, commandId, region);
    if (!settled.changed) return;
    const response = responseFor(
      settled.state,
      settled.stored,
      settled.epoch,
      clock,
      commandId,
      region,
    );
    await persistCandidate(
      tx,
      state,
      settled.state,
      candidate.acceptedByAccountId,
      commandId,
      canonicalJson({ kind: 'SYSTEM_ARRIVAL', segmentId: row.segment_id }),
      response,
      settled.events,
    );
    await persistDueContinuousMovementRoute(tx, settled);
  });
}
