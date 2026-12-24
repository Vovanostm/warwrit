import {
  bandInstanceId,
  bandPatrolAt,
  bandReturnAt,
  campaignDay,
  compileBandPatrol,
  compileBandReturn,
  huntProfile,
  type Band,
  type BandChase,
  type BandId,
  type BandPatrol,
  type BandReturn,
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
  | { readonly state: 'BEATEN'; readonly sinceMs: string; readonly backOnDay: number };

export interface WorldBand {
  readonly worldId: string;
  readonly band: Band;
  readonly activity: BandActivity;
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

/** Where the band is at this moment, and who walks in it. Nothing while it is gone. */
export function bandNow(
  { band, activity }: WorldBand,
  clock: WorldClockReading,
): { readonly band: Band; readonly point: PointMicroFp; readonly moving: boolean } | undefined {
  const onPatrol = (walking: Band) => {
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
      return { band, point, moving: state === 'MOVING' };
    }
    case 'BEATEN': {
      const day = campaignDay(clock.tick);
      return day >= activity.backOnDay ? onPatrol({ ...band, day }) : undefined;
    }
  }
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
  return (
    row && {
      worldId,
      band: { bandId, day: row.generation_day },
      activity: readActivity(row),
    }
  );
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

function activityColumns(
  activity: BandActivity,
): Omit<BandRow, 'world_id' | 'band_id' | 'generation_day'> {
  const at = (point: PointMicroFp) => ({ x_micro_fp: point.xMicroFp, z_micro_fp: point.zMicroFp });
  const { state } = activity;
  switch (state) {
    case 'PATROL':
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

/** The caller holds the lock of this band. */
export async function saveWorldBand(
  transaction: Transaction<DatabaseSchema>,
  { worldId, band, activity }: WorldBand,
): Promise<void> {
  await transaction
    .updateTable('world_bands')
    .set({ generation_day: band.day, ...activityColumns(activity) })
    .where('world_id', '=', worldId)
    .where('band_id', '=', band.bandId)
    .execute();
}

/** A new world gets its bands with the first tick. */
export async function createWorldBand(
  transaction: Transaction<DatabaseSchema>,
  { worldId, band, activity }: WorldBand,
): Promise<void> {
  await transaction
    .insertInto('world_bands')
    .values({
      world_id: worldId,
      band_id: band.bandId,
      generation_day: band.day,
      ...activityColumns(activity),
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'band_id']).doNothing())
    .execute();
}

/** How many of its people still walk. Before the first battle they are all there. */
export async function countBandPeople(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  band: Band,
): Promise<number> {
  const profile = huntProfile(bandInstanceId(band))!;
  const row = await selectHuntWorldRow(transaction, worldId, profile, false);
  return row
    ? readHuntWorldState(worldId, profile, row).hostiles.filter(isAvailableHuntHostile).length
    : profile.hostiles.length;
}
