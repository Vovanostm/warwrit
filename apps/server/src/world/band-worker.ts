import {
  advanceBandChase,
  BAND_RULES,
  bandDistanceFp,
  bandEscapeTruceMs,
  bandHunt,
  bandNoticeFp,
  bandNotices,
  beginBandChase,
  campaignDay,
  isBandSafeGround,
  MICRO_FP_PER_FP,
  PAINTED_ATLAS_REGION,
  type CompanyCombatAggregateState,
  type PointMicroFp,
} from '@warwrit/game-core';
import type { Kysely, Transaction } from 'kysely';

import {
  findOwnedCompanyId,
  loadCompanyAggregate,
  lockCompanyAggregate,
} from '../company/repository.js';
import { carriesParcel } from '../contracts/cargo.js';
import {
  ensureHuntGenesisInTransaction,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import type { DatabaseSchema } from '../db/database.js';
import { startBandBattle } from './band-battle.js';
import { isMusterDue, musterBands } from './band-muster.js';
import {
  bandCountry,
  bandNow,
  bandPatrol,
  bandReturn,
  bandSightConditions,
  bandTarget,
  beaten,
  readWorldBand,
  readWorldBands,
  saveWorldBand,
  sentHome,
  type BandActivity,
  type WorldBand,
} from './band-store.js';
import { readWorldClock, type WorldClockReading } from './clock.js';
import { companyRoutePosition, walkingPosition } from './continuous-movement.js';
import { fieldPartySize, PAINTED_GAME_WORLD_ID } from './map-context.js';
import { readPartyRoute, type StoredPartyRoute } from './repository.js';
import {
  endTruce,
  grantTruce,
  hasTruce,
  isPlayerOnline,
  listPlayedCompanies,
  listUnattendedWalkers,
  readRoadStatus,
  wantsToAttack,
  type RoadStatus,
} from './road-status.js';

type Tx = Transaction<DatabaseSchema>;
type Chase = Extract<BandActivity, { readonly state: 'CHASE' }>;

/** The last report of a company is a few seconds old, so look a little beyond the notice distance. */
const SEARCH_FP = BAND_RULES.cargo.noticeFp.day + 100;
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

/** The world as one step finds it. */
interface BandWorld {
  readonly clock: WorldClockReading;
  readonly bands: readonly WorldBand[];
  /** Companies whose player is here, and those that walk without him. */
  readonly abroad: readonly RoadStatus[];
}

const microFp = BigInt(SEARCH_FP * MICRO_FP_PER_FP);
const isAbout = (left: string, right: string) => {
  const gap = BigInt(left) - BigInt(right);
  return gap <= microFp && gap >= -microFp;
};

async function noticeSomebody(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand,
  { clock, bands, abroad }: BandWorld,
  now: () => Date,
  onError: (error: unknown) => void,
): Promise<void> {
  const { worldId } = seen;
  // By day a pack is in its lair.
  const place = bandNow(seen, clock)?.point;
  if (!place) return;
  const { bandId } = seen.band;
  const inSight = (
    from: PointMicroFp,
    company: PointMicroFp,
    at: WorldClockReading,
    loaded: boolean,
  ) => {
    const conditions = bandSightConditions(at)(at.nowMs);
    const noticeFp = bandNoticeFp(bandId, conditions.time, loaded);
    return bandNotices(bandCountry, from, company, conditions, noticeFp);
  };

  const noticed: { readonly companyId: string; readonly distance: number }[] = [];
  for (const status of abroad) {
    const reported = { xMicroFp: status.x_micro_fp, zMicroFp: status.z_micro_fp };
    // Most companies near a road sit in a village. Their saves are large, so leave them closed.
    if (
      !isAbout(reported.xMicroFp, place.xMicroFp) ||
      !isAbout(reported.zMicroFp, place.zMicroFp) ||
      bands.some((other) => bandTarget(other) === status.company_id) ||
      !isFairGame(seen, status, clock.nowMs) ||
      isBandSafeGround(bandCountry, reported)
    )
      continue;
    try {
      const companyId = status.company_id;
      const { position, loaded } = await database.transaction().execute(async (transaction) => ({
        position: await readCompanyPosition(transaction, worldId, companyId),
        loaded: await carriesParcel(transaction, worldId, companyId),
      }));
      const point = position?.(clock.nowMs);
      if (point && inSight(place, point, clock, loaded))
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
    // Another band may have been faster. Whoever sets a target holds the lock of that company.
    const others = await readWorldBands(transaction, worldId);
    if (others.some((other) => bandTarget(other) === nearest.companyId)) return;
    const current = await readWorldBand(transaction, worldId, seen.band.bandId, true);
    const status = await readRoadStatus(transaction, worldId, nearest.companyId, true);
    const point = companyPosition(company.state, company.route)?.(at.nowMs);
    if (
      JSON.stringify(current) !== JSON.stringify(seen) ||
      !status ||
      (!isPlayerOnline(status, at.nowMs) && !walkingPosition(company.route)) ||
      !isFairGame(seen, status, at.nowMs) ||
      !point
    )
      return;
    const from = bandNow(seen, at)?.point;
    const loaded = await carriesParcel(transaction, worldId, nearest.companyId);
    if (!from || !inSight(from, point, at, loaded)) return;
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
    const loaded = await carriesParcel(transaction, worldId, companyId);
    const goHome = async (
      reason: 'ESCAPE' | 'REFUSED',
      point: PointMicroFp,
      fromMs: string,
    ): Promise<void> => {
      await saveWorldBand(transaction, sentHome(current, point, fromMs));
      await grantTruce(transaction, worldId, companyId, {
        reason,
        fromMs,
        bandId: band.bandId,
        ...(reason === 'ESCAPE' && { lastsMs: bandEscapeTruceMs(band.bandId, loaded) }),
      });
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
      loaded,
    });
    switch (result.kind) {
      case 'ONGOING':
        if (result.chase !== chase)
          await saveWorldBand(transaction, {
            ...current,
            activity: { ...current.activity, chase: result.chase },
          });
        return;
      case 'ENDED':
        return goHome('ESCAPE', result.point, result.atMs);
      case 'CONTACT':
        if (
          !(await startBandBattle(
            transaction,
            { live: current, company, contactMs: result.atMs },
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
    await saveWorldBand(transaction, sentHome(current, point, clock.nowMs));
    await grantTruce(transaction, worldId, activity.targetCompanyId, {
      reason: 'REFUSED',
      fromMs: clock.nowMs,
      bandId: band.bandId,
    });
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

async function stepBand(
  database: Kysely<DatabaseSchema>,
  seen: WorldBand,
  world: BandWorld,
  onError: (error: unknown) => void,
  now: () => Date,
): Promise<void> {
  const { clock } = world;
  const { band, activity } = seen;
  const patrol = { state: 'PATROL', sinceMs: clock.nowMs } as const;
  switch (activity.state) {
    case 'AWAY':
      return;
    case 'BEATEN': {
      const day = campaignDay(clock.tick);
      if (day >= activity.backOnDay)
        await changeBand(database, seen, { ...seen, band: { ...band, day }, activity: patrol });
      return;
    }
    case 'BATTLE':
      if (
        BigInt(clock.nowMs) - BigInt(activity.sinceMs) > BigInt(UNSETTLED_BATTLE_MS) &&
        (await isBattleUnsettled(database, activity.encounterId))
      )
        await changeBand(database, seen, beaten(seen, clock));
      return;
    case 'CHASE':
      try {
        await followCompany(database, { ...seen, activity }, now);
      } catch (error) {
        onError(error);
        await abandonChase(database, { ...seen, activity }, now);
      }
      return;
    case 'RETURN': {
      const { resumesAtMs } = bandReturn(band.bandId, activity, clock.epochMs);
      if (BigInt(clock.nowMs) >= BigInt(resumesAtMs)) {
        await changeBand(database, seen, { ...seen, activity: patrol });
        return;
      }
      break;
    }
    case 'PATROL':
  }
  await noticeSomebody(database, seen, world, now, onError);
}

/** Those who walk without a player are where their route says, not where he last saw them. */
const placeWalkers = (
  walkers: Awaited<ReturnType<typeof listUnattendedWalkers>>,
  nowMs: string,
  onError: (error: unknown) => void,
) =>
  walkers.flatMap(({ status, route }) => {
    try {
      const point = walkingPosition(route)?.(nowMs);
      return point ? [{ ...status, x_micro_fp: point.xMicroFp, z_micro_fp: point.zMicroFp }] : [];
    } catch (error) {
      onError(error);
      return [];
    }
  });

/**
 * One step of all bands. Several servers may take it at once: the row of a band decides. While
 * nobody is on the road and no band is busy, a step is four small reads and writes nothing.
 */
export async function tickWorldBands(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  onError: (error: unknown) => void = () => undefined,
  now: () => Date = () => new Date(),
): Promise<void> {
  const world = await database.transaction().execute(async (transaction): Promise<BandWorld> => {
    const clock = await readWorldClock(transaction, worldId, now());
    return {
      clock,
      bands: await readWorldBands(transaction, worldId),
      abroad: [
        ...(await listPlayedCompanies(transaction, worldId, clock.nowMs)),
        ...placeWalkers(
          await listUnattendedWalkers(transaction, worldId, clock.nowMs),
          clock.nowMs,
          onError,
        ),
      ],
    };
  });
  try {
    if (isMusterDue(world.bands, campaignDay(world.clock.tick)))
      return await musterBands(database, worldId, now);
  } catch (error) {
    // Lairs that cannot answer must not stop those who walk already.
    onError(error);
  }
  for (const seen of world.bands) {
    try {
      await stepBand(database, seen, world, onError, now);
    } catch (error) {
      onError(error);
    }
  }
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
  const timer = setInterval(() => {
    active ??= tickWorldBands(database, worldId, onError)
      .catch(onError)
      .finally(() => {
        active = undefined;
      });
  }, intervalMs);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
