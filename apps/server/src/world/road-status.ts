import {
  BAND_RULES,
  MICRO_FP_PER_FP,
  type BandId,
  type BandTruceReason,
  type PointMicroFp,
} from '@warwrit/game-core';
import { sql, type Selectable, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/**
 * An open game asks for the road every few seconds, on every page. A company counts as played
 * for this long after the last question, in world time. Whoever cannot be warned is not hunted.
 */
export const PLAYER_ONLINE_MS = 15_000;
/** An order to attack holds while the company walks to the band. */
const ATTACK_ORDER_MS = 300_000;

export type RoadStatus = Selectable<DatabaseSchema['company_road_status']>;

const until = (fromMs: string, durationMs: number) => String(BigInt(fromMs) + BigInt(durationMs));
const isRunning = (untilMs: string | null, nowMs: string) =>
  untilMs !== null && BigInt(untilMs) > BigInt(nowMs);

export const isPlayerOnline = (status: RoadStatus | undefined, nowMs: string): boolean =>
  status !== undefined && isRunning(until(status.online_at_ms, PLAYER_ONLINE_MS), nowMs);

export const hasTruce = (status: RoadStatus, nowMs: string): boolean =>
  isRunning(status.truce_until_ms, nowMs);

export const wantsToAttack = (status: RoadStatus, bandId: BandId, nowMs: string): boolean =>
  status.attack_band_id === bandId && isRunning(status.attack_until_ms, nowMs);

export async function readRoadStatus(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  lock = false,
): Promise<RoadStatus | undefined> {
  let query = transaction
    .selectFrom('company_road_status')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId);
  if (lock) query = query.forUpdate();
  return query.executeTakeFirst();
}

/** The player is here, and his company is at this point. */
export async function reportPlayerOnline(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  point: PointMicroFp,
  nowMs: string,
): Promise<RoadStatus> {
  const seen = { online_at_ms: nowMs, x_micro_fp: point.xMicroFp, z_micro_fp: point.zMicroFp };
  return transaction
    .insertInto('company_road_status')
    .values({ world_id: worldId, company_id: companyId, ...seen })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id']).doUpdateSet(seen))
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** Companies whose player is here and which were near this point when last heard of. */
export async function listCompaniesNear(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  point: PointMicroFp,
  nowMs: string,
  withinFp: number,
): Promise<readonly RoadStatus[]> {
  const within = withinFp * MICRO_FP_PER_FP;
  return transaction
    .selectFrom('company_road_status')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('online_at_ms', '>', String(BigInt(nowMs) - BigInt(PLAYER_ONLINE_MS)))
    .where(sql<boolean>`abs(x_micro_fp - ${point.xMicroFp}::bigint) <= ${within}::bigint`)
    .where(sql<boolean>`abs(z_micro_fp - ${point.zMicroFp}::bigint) <= ${within}::bigint`)
    .orderBy('company_id')
    .execute();
}

async function updateRoadStatus(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  change: Partial<Omit<RoadStatus, 'world_id' | 'company_id'>>,
): Promise<RoadStatus | undefined> {
  return transaction
    .updateTable('company_road_status')
    .set(change)
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .returningAll()
    .executeTakeFirst();
}

/** No band touches this company for a while, unless it attacks first. */
export const grantTruce = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  reason: BandTruceReason,
  fromMs: string,
  battle?: { readonly won: boolean },
) =>
  updateRoadStatus(transaction, worldId, companyId, {
    truce_reason: reason,
    truce_until_ms: until(fromMs, BAND_RULES.truceMs[reason]),
    attack_band_id: null,
    attack_until_ms: null,
    ...(battle && { battle_won: battle.won }),
  });

/** Whoever attacks gives up his truce. */
export const orderAttack = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  bandId: BandId,
  nowMs: string,
) =>
  updateRoadStatus(transaction, worldId, companyId, {
    truce_reason: null,
    truce_until_ms: null,
    attack_band_id: bandId,
    attack_until_ms: until(nowMs, ATTACK_ORDER_MS),
  });

export const recordBandBattle = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  instanceId: string,
  point: PointMicroFp,
) =>
  updateRoadStatus(transaction, worldId, companyId, {
    attack_band_id: null,
    attack_until_ms: null,
    battle_instance_id: instanceId,
    battle_x_micro_fp: point.xMicroFp,
    battle_z_micro_fp: point.zMicroFp,
    battle_won: null,
  });
