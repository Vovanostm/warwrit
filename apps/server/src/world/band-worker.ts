import {
  advanceBandChase,
  BAND_IDS,
  BAND_RULES,
  bandDistanceFp,
  bandHunt,
  bandNotices,
  beginBandChase,
  campaignDay,
  isBandSafeGround,
  PAINTED_ATLAS_REGION,
  type BandId,
  type CompanyCombatAggregateState,
  type PointMicroFp,
} from '@warwrit/game-core';
import type { Kysely, Transaction } from 'kysely';

import {
  findOwnedCompanyId,
  loadCompanyAggregate,
  lockCompanyAggregate,
} from '../company/repository.js';
import {
  ensureHuntGenesisInTransaction,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import type { DatabaseSchema } from '../db/database.js';
import { startBandBattle } from './band-battle.js';
import {
  bandCountry,
  bandNow,
  bandPatrol,
  bandReturn,
  bandSightConditions,
  countBandPeople,
  createWorldBand,
  readWorldBand,
  saveWorldBand,
  type BandActivity,
  type WorldBand,
} from './band-store.js';
import { readWorldClock, type WorldClockReading } from './clock.js';
import { companyRoutePosition } from './continuous-movement.js';
import { fieldPartySize, PAINTED_GAME_WORLD_ID } from './map-context.js';
import { readPartyRoute, type StoredPartyRoute } from './repository.js';
import {
  endTruce,
  grantTruce,
  hasTruce,
  isPlayerOnline,
  listCompaniesNear,
  readRoadStatus,
  wantsToAttack,
  type RoadStatus,
} from './road-status.js';

type Tx = Transaction<DatabaseSchema>;
type Chase = Extract<BandActivity, { readonly state: 'CHASE' }>;

/** The last report of a company is a few seconds old, so look a little beyond the notice distance. */
const SEARCH_FP = BAND_RULES.noticeFp.day + 100;
/** A finished battle may wait for its player to name an heir. The band does not wait with him. */
const UNSETTLED_BATTLE_MS = 900_000;

/** A company outside every place, with nobody fighting it. It walks or stands. */
function isOutside(state: CompanyCombatAggregateState): boolean {
  const { lifecycle } = state.economy;
  const party = lifecycle.parties[0];
  return (
    party !== undefined &&
    fieldPartySize(lifecycle, party.partyId) > 0 &&
    state.encounter.active === null &&
    (party.location.kind === 'MOVING' || party.location.kind === 'TERRAIN')
  );
}

const hasCamp = (state: CompanyCombatAggregateState) =>
  state.economy.finance.maintenance.some(
    ({ kind, endedAt }) => kind === 'FIELD_CAMP' && endedAt === null,
  );

const companyPosition = (
  state: CompanyCombatAggregateState,
  route: StoredPartyRoute | undefined,
) => (isOutside(state) ? companyRoutePosition(state, route, PAINTED_ATLAS_REGION) : undefined);

async function readCompanyPosition(transaction: Tx, worldId: string, companyId: string) {
  const state = await loadCompanyAggregate(transaction, worldId, companyId);
  const party = state?.economy.lifecycle.parties[0];
  if (!state || !party || hasCamp(state)) return undefined;
  return companyPosition(
    state,
    await readPartyRoute(transaction, worldId, companyId, party.partyId),
  );
}

/** Account, company, route and clock, in the order that every other command takes them. */
async function lockCompany(transaction: Tx, worldId: string, companyId: string) {
  const owner = await transaction
    .selectFrom('company_account_owners')
    .select('account_id')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirst();
  if (!owner) return undefined;
  const accountId = owner.account_id;
  await transaction
    .selectFrom('identity_accounts')
    .select('id')
    .where('id', '=', accountId)
    .forUpdate()
    .execute();
  if ((await findOwnedCompanyId(transaction, worldId, accountId)) !== companyId) return undefined;
  const state = await lockCompanyAggregate(transaction, worldId, companyId);
  const party = state?.economy.lifecycle.parties[0];
  if (!state || !party) return undefined;
  const route = await readPartyRoute(transaction, worldId, companyId, party.partyId, true);
  return { accountId, state, route };
}

/** Write a change that concerns nobody but the band, if it still does what this server saw. */
async function changeBand(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand,
  next: WorldBand,
): Promise<void> {
  await database.transaction().execute(async (transaction) => {
    const current = await readWorldBand(transaction, seen.worldId, seen.band.bandId, true);
    if (JSON.stringify(current) === JSON.stringify(seen)) await saveWorldBand(transaction, next);
  });
}

/** Does this company attract the band? Peace holds unless the company itself attacks. */
const isFairGame = (seen: WorldBand, status: RoadStatus, nowMs: string) =>
  wantsToAttack(status, seen.band.bandId, nowMs) ||
  (seen.activity.state === 'PATROL' && !hasTruce(status, nowMs));

async function noticeSomebody(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand,
  clock: WorldClockReading,
  now: () => Date,
  onError: (error: unknown) => void,
): Promise<void> {
  const { worldId } = seen;
  const place = bandNow(seen, clock)!.point;
  const inSight = (from: PointMicroFp, company: PointMicroFp, at: WorldClockReading) =>
    bandNotices(bandCountry, from, company, bandSightConditions(at)(at.nowMs));

  const near = await database
    .transaction()
    .execute((transaction) =>
      listCompaniesNear(transaction, worldId, place, clock.nowMs, SEARCH_FP),
    );
  const noticed: { readonly companyId: string; readonly distance: number }[] = [];
  for (const status of near) {
    const reported = { xMicroFp: status.x_micro_fp, zMicroFp: status.z_micro_fp };
    // Most companies near a road sit in a village. Their saves are large, so leave them closed.
    if (!isFairGame(seen, status, clock.nowMs) || isBandSafeGround(bandCountry, reported)) continue;
    try {
      const companyId = status.company_id;
      const position = await database
        .transaction()
        .execute((transaction) => readCompanyPosition(transaction, worldId, companyId));
      const point = position?.(clock.nowMs);
      if (point && inSight(place, point, clock))
        noticed.push({ companyId, distance: bandDistanceFp(place, point) });
    } catch (error) {
      // One unreadable company must not make the band blind to the others.
      onError(error);
    }
  }
  // Listed by company ID, so an equal distance always gives the same answer.
  const nearest = noticed.toSorted((left, right) => left.distance - right.distance)[0];
  if (!nearest) return;

  await database.transaction().execute(async (transaction) => {
    const company = await lockCompany(transaction, worldId, nearest.companyId);
    if (!company || hasCamp(company.state)) return;
    const at = await readWorldClock(transaction, worldId, now(), true);
    const current = await readWorldBand(transaction, worldId, seen.band.bandId, true);
    const status = await readRoadStatus(transaction, worldId, nearest.companyId, true);
    const point = companyPosition(company.state, company.route)?.(at.nowMs);
    if (
      JSON.stringify(current) !== JSON.stringify(seen) ||
      !status ||
      !isPlayerOnline(status, at.nowMs) ||
      !isFairGame(seen, status, at.nowMs) ||
      !point
    )
      return;
    const from = bandNow(seen, at)!.point;
    if (!inSight(from, point, at)) return;
    await saveWorldBand(transaction, {
      ...seen,
      activity: {
        state: 'CHASE',
        targetCompanyId: nearest.companyId,
        chase: beginBandChase(from, point, at.nowMs),
      },
    });
    await endTruce(transaction, worldId, nearest.companyId);
  });
}

/** The band's people enter the world before the first contact, away from the locks of a battle. */
async function ensureBandPeople(database: Kysely<DatabaseSchema>, { worldId, band }: WorldBand) {
  const profile = bandHunt(band);
  await database.transaction().execute(async (transaction) => {
    if (!(await selectHuntWorldRow(transaction, worldId, profile, false)))
      await ensureHuntGenesisInTransaction(transaction, worldId, profile);
  });
}

async function followCompany(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand & { readonly activity: Chase },
  now: () => Date,
): Promise<void> {
  const { worldId, band } = seen;
  const companyId = seen.activity.targetCompanyId;
  await ensureBandPeople(database, seen);
  await database.transaction().execute(async (transaction) => {
    const company = await lockCompany(transaction, worldId, companyId);
    const clock = await readWorldClock(transaction, worldId, now(), true);
    const current = await readWorldBand(transaction, worldId, band.bandId, true);
    if (current?.activity.state !== 'CHASE' || !isSameChase(current.activity, seen.activity))
      return;
    const { chase } = current.activity;
    const goHome = async (
      reason: 'ESCAPE' | 'REFUSED',
      point: PointMicroFp,
      sinceMs: string,
    ): Promise<void> => {
      await saveWorldBand(transaction, {
        ...seen,
        activity: { state: 'RETURN', sinceMs, point },
      });
      await grantTruce(transaction, worldId, companyId, reason, sinceMs);
    };

    const companyAt = company && companyPosition(company.state, company.route);
    // It reached a place, or something else holds it now.
    if (!companyAt) return goHome('ESCAPE', chase.point, clock.nowMs);
    const result = advanceBandChase({
      country: bandCountry,
      patrol: bandPatrol(band.bandId),
      chase,
      toMs: clock.nowMs,
      companyAt,
      conditionsAt: bandSightConditions(clock),
    });
    switch (result.kind) {
      case 'ONGOING':
        if (result.chase !== chase)
          await saveWorldBand(transaction, {
            ...seen,
            activity: { ...current.activity, chase: result.chase },
          });
        return;
      case 'ENDED':
        return goHome('ESCAPE', result.point, result.atMs);
      case 'CONTACT':
        if (
          !(await startBandBattle(
            transaction,
            { ...seen, company, contactMs: result.atMs },
            clock,
            now(),
          ))
        )
          await goHome('REFUSED', result.point, clock.nowMs);
    }
  });
}

const isSameChase = (left: Chase, right: Chase) =>
  left.targetCompanyId === right.targetCompanyId &&
  left.chase.startedAtMs === right.chase.startedAtMs;

/** A pursuit that cannot be worked out ends with peace. Otherwise it would fail every second. */
async function abandonChase(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand & { readonly activity: Chase },
  now: () => Date,
): Promise<void> {
  const { worldId, band, activity } = seen;
  await database.transaction().execute(async (transaction) => {
    const clock = await readWorldClock(transaction, worldId, now());
    const current = await readWorldBand(transaction, worldId, band.bandId, true);
    if (current?.activity.state !== 'CHASE' || !isSameChase(current.activity, activity)) return;
    const { point } = current.activity.chase;
    await saveWorldBand(transaction, {
      ...seen,
      activity: { state: 'RETURN', sinceMs: clock.nowMs, point },
    });
    await grantTruce(transaction, worldId, activity.targetCompanyId, 'REFUSED', clock.nowMs);
  });
}

async function isBattleUnsettled(database: Kysely<DatabaseSchema>, encounterId: string) {
  const encounter = await database
    .selectFrom('encounters')
    .select('status')
    .where('id', '=', encounterId)
    .executeTakeFirst();
  return encounter?.status === 'resolved';
}

/** One step of one band. Several servers may take it at once: the row of the band decides. */
export async function tickWorldBand(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  bandId: BandId,
  onError: (error: unknown) => void = () => undefined,
  now: () => Date = () => new Date(),
): Promise<void> {
  const { clock, seen } = await database.transaction().execute(async (transaction) => ({
    clock: await readWorldClock(transaction, worldId, now()),
    seen: await readWorldBand(transaction, worldId, bandId),
  }));
  const today = campaignDay(clock.tick);
  const patrol = { state: 'PATROL', sinceMs: clock.nowMs } as const;
  if (!seen) {
    const band = { bandId, day: today };
    await database.transaction().execute(async (transaction) => {
      // Today's people may have fallen already, before this row was lost to a rollback.
      const people = await countBandPeople(transaction, worldId, band);
      await createWorldBand(transaction, {
        worldId,
        band,
        activity: people ? patrol : { state: 'BEATEN', sinceMs: clock.nowMs, backOnDay: today + 1 },
      });
    });
    return;
  }

  const { activity } = seen;
  switch (activity.state) {
    case 'BEATEN':
      if (today >= activity.backOnDay)
        await changeBand(database, seen, {
          worldId,
          band: { bandId, day: today },
          activity: patrol,
        });
      return;
    case 'BATTLE':
      if (
        BigInt(clock.nowMs) - BigInt(activity.sinceMs) > BigInt(UNSETTLED_BATTLE_MS) &&
        (await isBattleUnsettled(database, activity.encounterId))
      )
        await changeBand(database, seen, {
          ...seen,
          activity: { state: 'BEATEN', sinceMs: clock.nowMs, backOnDay: today + 1 },
        });
      return;
    case 'CHASE':
      try {
        await followCompany(database, { ...seen, activity }, now);
      } catch (error) {
        onError(error);
        await abandonChase(database, { ...seen, activity }, now);
      }
      return;
    case 'RETURN':
      if (BigInt(clock.nowMs) >= BigInt(bandReturn(bandId, activity, clock.epochMs).resumesAtMs)) {
        await changeBand(database, seen, { ...seen, activity: patrol });
        return;
      }
      break;
    case 'PATROL':
  }
  await noticeSomebody(database, seen, clock, now, onError);
}

/** Walk the bands of the painted world once a second. Other worlds have none. */
export function startWorldBandWorker(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  onError: (error: unknown) => void,
  intervalMs = 1_000,
): () => Promise<void> {
  if (worldId !== PAINTED_GAME_WORLD_ID) return () => Promise.resolve();
  let active: Promise<void> | undefined;
  const tick = async () => {
    for (const bandId of BAND_IDS) {
      try {
        await tickWorldBand(database, worldId, bandId, onError);
      } catch (error) {
        onError(error);
      }
    }
  };
  const timer = setInterval(() => {
    active ??= tick().finally(() => {
      active = undefined;
    });
  }, intervalMs);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
