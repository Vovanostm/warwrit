import {
  BAND_IDS,
  bandDistanceFp,
  canObserveWorldPoint,
  MICRO_FP_PER_FP,
  PAINTED_ATLAS_REGION,
  type PointMicroFp,
} from '@warwrit/game-core';
import {
  isRecord,
  type RoadBandAttackRefusalDto,
  type RoadBandAttackRequestDto,
  type RoadBandDto,
} from '@warwrit/protocol';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Transaction } from 'kysely';

import { resolveSessionAccount } from '../auth/session.js';
import { findOwnedCompanyId, loadCompanyAggregate } from '../company/repository.js';
import { readExpectedCompanyId, type CompanyRoutesOptions } from '../company/request-scope.js';
import type { DatabaseSchema } from '../db/database.js';
import {
  bandCountry,
  bandNow,
  bandSightConditions,
  countBandPeople,
  readWorldBand,
  type WorldBand,
} from './band-store.js';
import { readWorldClock, type WorldClockReading } from './clock.js';
import { companyRoutePosition } from './continuous-movement.js';
import { readPartyRoute } from './repository.js';
import {
  hasTruce,
  orderAttack,
  reportPlayerOnline,
  wantsToAttack,
  type RoadStatus,
} from './road-status.js';

const toFp = (point: PointMicroFp) => ({
  xFp: Number(point.xMicroFp) / MICRO_FP_PER_FP,
  zFp: Number(point.zMicroFp) / MICRO_FP_PER_FP,
});
const isSamePoint = (left: PointMicroFp, right: PointMicroFp) =>
  left.xMicroFp === right.xMicroFp && left.zMicroFp === right.zMicroFp;

/** Does somebody who stands here see that point now? */
const seesPoint = (from: PointMicroFp, point: PointMicroFp, clock: WorldClockReading) =>
  canObserveWorldPoint(
    bandCountry.sight,
    toFp(from),
    toFp(point),
    bandSightConditions(clock)(clock.nowMs),
  );

interface RoadView {
  readonly companyId: string;
  readonly point: PointMicroFp;
  readonly inOpenCountry: boolean;
  readonly clock: WorldClockReading;
  readonly status: RoadStatus;
  readonly bands: readonly WorldBand[];
}

/** Reading the road is also how the game says that its player is here. */
async function readRoad(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
): Promise<RoadView | undefined> {
  const state = await loadCompanyAggregate(transaction, worldId, companyId);
  const party = state?.economy.lifecycle.parties[0];
  if (!state || !party) return undefined;
  const route = await readPartyRoute(transaction, worldId, companyId, party.partyId);
  const clock = await readWorldClock(transaction, worldId);
  const point = companyRoutePosition(state, route, PAINTED_ATLAS_REGION)?.(clock.nowMs);
  if (!point) return undefined;
  const bands: WorldBand[] = [];
  for (const bandId of BAND_IDS) {
    const band = await readWorldBand(transaction, worldId, bandId);
    if (band) bands.push(band);
  }
  return {
    companyId,
    point,
    inOpenCountry: party.location.kind !== 'AT' && state.encounter.active === null,
    clock,
    bands,
    status: await reportPlayerOnline(transaction, {
      worldId,
      companyId,
      point,
      nowMs: clock.nowMs,
      pursued: bands.some((live) => isAgainst(live, companyId, 'CHASE')),
    }),
  };
}

const isAgainst = ({ activity }: WorldBand, companyId: string, state: 'CHASE' | 'BATTLE') =>
  activity.state === state && activity.targetCompanyId === companyId;

/** The nearest band in sight, unless the company is fighting it already. */
function bandInSight({ bands, companyId, point, clock }: RoadView) {
  return bands
    .flatMap((live) => {
      const now = bandNow(live, clock);
      return now && !isAgainst(live, companyId, 'BATTLE') && seesPoint(point, now.point, clock)
        ? [{ live, ...now, distanceFp: bandDistanceFp(point, now.point) }]
        : [];
    })
    .toSorted((left, right) => left.distanceFp - right.distanceFp)[0];
}

async function describeRoad(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  road: RoadView,
): Promise<RoadBandDto> {
  const { bands, companyId, clock, point, status } = road;
  const seen = bandInSight(road);
  const battle = bands.find((live) => isAgainst(live, companyId, 'BATTLE'))?.activity;
  const encounter =
    battle?.state === 'BATTLE'
      ? await transaction
          .selectFrom('encounters')
          .select('id')
          .where('id', '=', battle.encounterId)
          .where('status', '=', 'active')
          .executeTakeFirst()
      : undefined;
  const battlePoint = { xMicroFp: status.battle_x_micro_fp!, zMicroFp: status.battle_z_micro_fp! };
  return {
    schemaVersion: 1,
    serverTimeMs: clock.nowMs,
    band: seen
      ? {
          bandId: seen.band.bandId,
          kind: 'AXEMEN',
          count: await countBandPeople(transaction, worldId, seen.band),
          point: seen.point,
          moving: seen.moving,
          distanceFp: Math.round(seen.distanceFp),
          busy: seen.live.activity.state === 'BATTLE',
        }
      : null,
    pursued: bands.some((live) => isAgainst(live, companyId, 'CHASE')),
    attacking: BAND_IDS.some((bandId) => wantsToAttack(status, bandId, clock.nowMs)),
    truce: hasTruce(status, clock.nowMs)
      ? { reason: status.truce_reason!, untilMs: status.truce_until_ms! }
      : null,
    encounterId: encounter?.id ?? null,
    lastBattle:
      status.battle_instance_id !== null &&
      status.battle_won !== null &&
      isSamePoint(point, battlePoint)
        ? { instanceId: status.battle_instance_id, won: status.battle_won }
        : null,
  };
}

const readAttackRequest = (body: unknown): RoadBandAttackRequestDto | undefined =>
  isRecord(body) &&
  Object.keys(body).length === 2 &&
  body['schemaVersion'] === 1 &&
  typeof body['bandId'] === 'string'
    ? { schemaVersion: 1, bandId: body['bandId'] }
    : undefined;

/** What the company sees of the bands on its road, and its order to attack one of them. */
export function registerRoadBandRoutes(
  app: FastifyInstance,
  { database, worldId }: CompanyRoutesOptions,
): void {
  const onRoad = async <Answer>(
    request: FastifyRequest,
    accountId: string,
    answer: (transaction: Transaction<DatabaseSchema>, road: RoadView) => Promise<Answer>,
  ): Promise<Answer | undefined> => {
    const expectedCompanyId = readExpectedCompanyId(request.raw.rawHeaders);
    return database.transaction().execute(async (transaction) => {
      const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
      if (!companyId || companyId !== expectedCompanyId) return undefined;
      const road = await readRoad(transaction, worldId, companyId);
      return road && answer(transaction, road);
    });
  };

  app.get('/world/road-band', async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    const body = await onRoad(request, accountId, (transaction, road) =>
      describeRoad(transaction, worldId, road),
    );
    if (!body) return reply.code(403).send({ error: 'company context mismatch' });
    reply.header('cache-control', 'no-store');
    return body;
  });

  app.post('/world/road-band/attack', { bodyLimit: 1024 }, async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    const input = readAttackRequest(request.body);
    if (!input) return reply.code(400).send({ error: 'invalid attack order' });
    const refuse = (code: RoadBandAttackRefusalDto['code']) => ({ status: 409, body: { code } });
    const result = await onRoad(request, accountId, async (transaction, road) => {
      const seen = bandInSight(road);
      if (!road.inOpenCountry) return refuse('NOT_ON_THE_ROAD');
      if (seen?.band.bandId !== input.bandId) return refuse('NOT_IN_SIGHT');
      if (seen.live.activity.state === 'BATTLE') return refuse('BUSY');
      const { companyId, clock } = road;
      const { bandId } = seen.band;
      const status = await orderAttack(transaction, worldId, companyId, bandId, clock.nowMs);
      return {
        status: 200,
        body: await describeRoad(transaction, worldId, { ...road, status: status ?? road.status }),
      };
    });
    if (!result) return reply.code(403).send({ error: 'company context mismatch' });
    reply.header('cache-control', 'no-store');
    return reply.code(result.status).send(result.body);
  });
}
