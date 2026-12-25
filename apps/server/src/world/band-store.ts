import {
  BAND_IDS,
  bandInstanceId,
  bandLairPlaces,
  bandPatrolAt,
  bandReturnAt,
  campaignDay,
  compileBandPatrol,
  compileBandReturn,
  hasSent,
  huntProfile,
  isBandAbroad,
  type Band,
  type BandChase,
  type BandId,
  type BandPatrol,
  type BandReturn,
  type HuntProfile,
  type Lair,
  type PointMicroFp,
} from '@warwrit/game-core';
import type { Selectable, Transaction } from 'kysely';

import {
  isAvailableHuntHostile,
  readHuntWorldState,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import type { DatabaseSchema } from '../db/database.js';
import {
  navigationField,
  sightField,
  worldSightConditionsAt,
} from '../world-lab/cartography-field.js';
import type { WorldClockReading } from './clock.js';

export const bandCountry = { navigation: navigationField, sight: sightField };

/** What a band does now. Every time and place is on the world clock and the painted map. */
export type BandActivity =
  | { readonly state: 'PATROL'; readonly sinceMs: string }
  | { readonly state: 'CHASE'; readonly targetCompanyId: string; readonly chase: BandChase }
  | {
      readonly state: 'BATTLE';
      readonly sinceMs: string;
      readonly point: PointMicroFp;
      readonly targetCompanyId: string;
      readonly encounterId: string;
    }
  | { readonly state: 'RETURN'; readonly sinceMs: string; readonly point: PointMicroFp }
  /** The southern road gets new people on this day. */
  | { readonly state: 'BEATEN'; readonly sinceMs: string; readonly backOnDay: number }
  /** No lair sends anybody here now. */
  | { readonly state: 'AWAY'; readonly sinceMs: string };

export interface WorldBand {
  readonly worldId: string;
  /** Who walks, or who walked here last. */
  readonly band: Band;
  readonly activity: BandActivity;
  /** The last campaign day on which a band from a lair was beaten or lost that lair. */
  readonly brokenOnDay?: number;
  /** The campaign day on which the lairs were last asked for people. */
  readonly askedOnDay?: number;
}

type BandRow = Selectable<DatabaseSchema['world_bands']>;

const patrols = new Map<BandId, BandPatrol>();
export function bandPatrol(bandId: BandId): BandPatrol {
  let patrol = patrols.get(bandId);
  if (!patrol) {
    patrol = compileBandPatrol(bandCountry, bandId);
    patrols.set(bandId, patrol);
  }
  return patrol;
}

/** The way home is worked out once for each walk home and kept while it lasts. */
const returns = new Map<BandId, { readonly key: string; readonly way: BandReturn }>();
export function bandReturn(
  bandId: BandId,
  { point, sinceMs }: Extract<BandActivity, { readonly state: 'RETURN' }>,
  epochMs: string,
): BandReturn {
  const key = [point.xMicroFp, point.zMicroFp, sinceMs, epochMs].join();
  const known = returns.get(bandId);
  if (known?.key === key) return known.way;
  const way = compileBandReturn(bandCountry, bandPatrol(bandId), point, sinceMs, epochMs);
  returns.set(bandId, { key, way });
  return way;
}

export const bandSightConditions = (clock: WorldClockReading) => (atMs: string) =>
  worldSightConditionsAt(clock.epochMs, atMs);

/** Where the band is at this moment, and who walks in it. Nothing while it is gone or asleep. */
export function bandNow(
  { band, activity }: WorldBand,
  clock: WorldClockReading,
): { readonly band: Band; readonly point: PointMicroFp; readonly moving: boolean } | undefined {
  const { time } = bandSightConditions(clock)(clock.nowMs);
  const abroad = isBandAbroad(band.bandId, time);
  const onPatrol = (walking: Band) => {
    if (!abroad) return undefined;
    const elapsedMs = Number(BigInt(clock.nowMs) - BigInt(clock.epochMs));
    const { point, state } = bandPatrolAt(bandPatrol(band.bandId), elapsedMs);
    return { band: walking, point, moving: state === 'MOVING' };
  };
  switch (activity.state) {
    case 'PATROL':
      return onPatrol(band);
    case 'CHASE':
      return { band, point: activity.chase.point, moving: true };
    case 'BATTLE':
      return { band, point: activity.point, moving: false };
    case 'RETURN': {
      const way = bandReturn(band.bandId, activity, clock.epochMs);
      if (BigInt(clock.nowMs) >= BigInt(way.resumesAtMs)) return onPatrol(band);
      const { point, state } = bandReturnAt(way, clock.nowMs);
      return abroad ? { band, point, moving: state === 'MOVING' } : undefined;
    }
    case 'BEATEN': {
      const day = campaignDay(clock.tick);
      return day >= activity.backOnDay ? onPatrol({ ...band, day }) : undefined;
    }
    case 'AWAY':
      return undefined;
  }
}

/** It is after a company, or fights one. */
export const isBandBusy = ({ activity }: WorldBand) =>
  activity.state === 'CHASE' || activity.state === 'BATTLE';

/** The company that this band is after or fights. */
export const bandTarget = ({ activity }: WorldBand): string | undefined =>
  activity.state === 'CHASE' || activity.state === 'BATTLE' ? activity.targetCompanyId : undefined;

/** Its lair fell while the band was busy, so it has nowhere to go back to. */
const hasLostItsLair = ({ band, brokenOnDay = -1 }: WorldBand) =>
  band.place !== undefined && brokenOnDay >= band.day;

/** The band that this lair keeps on a road or in a wood now. */
export const bandSentBy = (bands: readonly WorldBand[], lair: Lair): BandId | undefined =>
  bands.find(
    (live) => hasSent(lair, live.band) && live.activity.state !== 'AWAY' && !hasLostItsLair(live),
  )?.band.bandId;

/** What a band does when nobody holds it any longer: it walks home, if it still has a home. */
export const sentHome = (live: WorldBand, point: PointMicroFp, sinceMs: string): WorldBand => ({
  ...live,
  activity: hasLostItsLair(live) ? { state: 'AWAY', sinceMs } : { state: 'RETURN', sinceMs, point },
});

/**
 * Nobody of the band is left. The southern road gets others tomorrow, a lair sends others only
 * when it grows again.
 */
export function beaten(live: WorldBand, clock: WorldClockReading): WorldBand {
  const today = campaignDay(clock.tick);
  const sinceMs = clock.nowMs;
  return live.band.place === undefined
    ? { ...live, activity: { state: 'BEATEN', sinceMs, backOnDay: today + 1 } }
    : { ...live, activity: { state: 'AWAY', sinceMs }, brokenOnDay: today };
}

/** The lair of this band has fallen. Whoever chases or fights somebody plays that out first. */
export const homeless = (live: WorldBand, clock: WorldClockReading): WorldBand => ({
  ...live,
  ...(!isBandBusy(live) && { activity: { state: 'AWAY', sinceMs: clock.nowMs } }),
  brokenOnDay: campaignDay(clock.tick),
});

const readRow =
  (worldId: string) =>
  (row: BandRow): WorldBand | undefined => {
    // A later build may have sent out a band that this one does not know.
    const bandId = BAND_IDS.find((known) => known === row.band_id);
    if (!bandId) return undefined;
    const place = bandLairPlaces(bandId).find((sender) => sender === row.lair_place);
    return {
      worldId,
      band: { bandId, ...(place && { place }), day: row.generation_day },
      activity: readActivity(row),
      ...(row.broken_on_day !== null && { brokenOnDay: row.broken_on_day }),
      ...(row.asked_on_day !== null && { askedOnDay: row.asked_on_day }),
    };
  };

/** All bands of the world, always in the same order. */
export async function readWorldBands(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  lock = false,
): Promise<readonly WorldBand[]> {
  let query = transaction
    .selectFrom('world_bands')
    .selectAll()
    .where('world_id', '=', worldId)
    .orderBy('band_id');
  if (lock) query = query.forUpdate();
  return (await query.execute()).flatMap((row) => readRow(worldId)(row) ?? []);
}

export async function readWorldBand(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  bandId: BandId,
  lock = false,
): Promise<WorldBand | undefined> {
  let query = transaction
    .selectFrom('world_bands')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('band_id', '=', bandId);
  if (lock) query = query.forUpdate();
  const row = await query.executeTakeFirst();
  return row && readRow(worldId)(row);
}

function readActivity(row: BandRow): BandActivity {
  const sinceMs = row.since_ms;
  const point = { xMicroFp: row.x_micro_fp!, zMicroFp: row.z_micro_fp! };
  switch (row.state) {
    case 'PATROL':
      return { state: 'PATROL', sinceMs };
    case 'CHASE':
      return {
        state: 'CHASE',
        targetCompanyId: row.target_company_id!,
        chase: {
          startedAtMs: sinceMs,
          atMs: row.chase_at_ms!,
          point,
          seenAtMs: row.seen_at_ms!,
          seenPoint: { xMicroFp: row.seen_x_micro_fp!, zMicroFp: row.seen_z_micro_fp! },
        },
      };
    case 'BATTLE':
      return {
        state: 'BATTLE',
        sinceMs,
        point,
        targetCompanyId: row.target_company_id!,
        encounterId: row.encounter_id!,
      };
    case 'RETURN':
      return { state: 'RETURN', sinceMs, point };
    case 'BEATEN':
      return { state: 'BEATEN', sinceMs, backOnDay: row.back_on_day! };
    case 'AWAY':
      return { state: 'AWAY', sinceMs };
  }
}

const NOTHING_ELSE = {
  x_micro_fp: null,
  z_micro_fp: null,
  target_company_id: null,
  chase_at_ms: null,
  seen_at_ms: null,
  seen_x_micro_fp: null,
  seen_z_micro_fp: null,
  encounter_id: null,
  back_on_day: null,
};

function activityColumns(activity: BandActivity) {
  const at = (point: PointMicroFp) => ({ x_micro_fp: point.xMicroFp, z_micro_fp: point.zMicroFp });
  const { state } = activity;
  switch (state) {
    case 'PATROL':
    case 'AWAY':
      return { ...NOTHING_ELSE, state, since_ms: activity.sinceMs };
    case 'CHASE': {
      const { chase } = activity;
      return {
        ...NOTHING_ELSE,
        ...at(chase.point),
        state,
        since_ms: chase.startedAtMs,
        target_company_id: activity.targetCompanyId,
        chase_at_ms: chase.atMs,
        seen_at_ms: chase.seenAtMs,
        seen_x_micro_fp: chase.seenPoint.xMicroFp,
        seen_z_micro_fp: chase.seenPoint.zMicroFp,
      };
    }
    case 'BATTLE':
      return {
        ...NOTHING_ELSE,
        ...at(activity.point),
        state,
        since_ms: activity.sinceMs,
        target_company_id: activity.targetCompanyId,
        encounter_id: activity.encounterId,
      };
    case 'RETURN':
      return { ...NOTHING_ELSE, ...at(activity.point), state, since_ms: activity.sinceMs };
    case 'BEATEN':
      return {
        ...NOTHING_ELSE,
        state,
        since_ms: activity.sinceMs,
        back_on_day: activity.backOnDay,
      };
  }
}

const columnsOf = ({ band, activity, brokenOnDay, askedOnDay }: WorldBand) => ({
  generation_day: band.day,
  lair_place: activity.state === 'AWAY' ? null : (band.place ?? null),
  broken_on_day: brokenOnDay ?? null,
  asked_on_day: askedOnDay ?? null,
  ...activityColumns(activity),
});

/** The caller holds the lock of this band and changes what it has read under that lock. */
export async function saveWorldBand(
  transaction: Transaction<DatabaseSchema>,
  live: WorldBand,
): Promise<void> {
  await transaction
    .updateTable('world_bands')
    .set(columnsOf(live))
    .where('world_id', '=', live.worldId)
    .where('band_id', '=', live.band.bandId)
    .execute();
}

/** A world gets the row of a band when it first needs it. */
export async function createWorldBand(
  transaction: Transaction<DatabaseSchema>,
  live: WorldBand,
): Promise<void> {
  await transaction
    .insertInto('world_bands')
    .values({ world_id: live.worldId, band_id: live.band.bandId, ...columnsOf(live) })
    .onConflict((conflict) => conflict.columns(['world_id', 'band_id']).doNothing())
    .execute();
}

/** Those of the band who still walk. Before the first battle they are all there. */
export async function readBandPeople(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  band: Band,
): Promise<HuntProfile['hostiles']> {
  const profile = huntProfile(bandInstanceId(band))!;
  const row = await selectHuntWorldRow(transaction, worldId, profile, false);
  if (!row) return profile.hostiles;
  const alive = new Set(
    readHuntWorldState(worldId, profile, row)
      .hostiles.filter(isAvailableHuntHostile)
      .map(({ entityId }) => entityId),
  );
  return profile.hostiles.filter(({ entityId }) => alive.has(entityId));
}
