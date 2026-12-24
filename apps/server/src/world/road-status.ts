import {
  BAND_RULES,
  type BandId,
  type BandTruceReason,
  type PointMicroFp,
} from '@warwrit/game-core';
import { sql, type Selectable, type Transaction, type UpdateObject } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import type { StoredPartyRoute } from './repository.js';

/**
 * An open game asks for the road every few seconds, on every page. A company counts as played
 * for this long after the last question, in world time.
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

/**
 * The player is here, and his company is at this point. Whoever comes back after a silence gets
 * a minute of peace, unless a band is after him already. A longer peace stays as it is, and
 * leaving the game again and again does not make a peace of many minutes.
 */
export async function reportPlayerOnline(
  transaction: Transaction<DatabaseSchema>,
  report: {
    readonly worldId: string;
    readonly companyId: string;
    readonly point: PointMicroFp;
    readonly nowMs: string;
    readonly pursued: boolean;
  },
): Promise<RoadStatus> {
  const { worldId, companyId, point, nowMs, pursued } = report;
  const seen = { online_at_ms: nowMs, x_micro_fp: point.xMicroFp, z_micro_fp: point.zMicroFp };
  const silentSince = String(BigInt(nowMs) - BigInt(PLAYER_ONLINE_MS));
  const lastReturn = String(BigInt(nowMs) - BigInt(BAND_RULES.returnPauseMs));
  const cameBack = sql`not ${pursued}::boolean
    and company_road_status.online_at_ms <= ${silentSince}::bigint
    and coalesce(company_road_status.truce_until_ms, 0) < excluded.truce_until_ms
    and (company_road_status.truce_reason is distinct from 'RETURN'
      or company_road_status.truce_until_ms <= ${lastReturn}::bigint)`;
  return transaction
    .insertInto('company_road_status')
    .values({
      world_id: worldId,
      company_id: companyId,
      ...seen,
      truce_reason: 'RETURN',
      truce_until_ms: until(nowMs, BAND_RULES.truceMs.RETURN),
    })
    .onConflict((conflict) =>
      conflict.columns(['world_id', 'company_id']).doUpdateSet({
        ...seen,
        truce_reason: sql`case when ${cameBack}
          then excluded.truce_reason else company_road_status.truce_reason end`,
        truce_until_ms: sql`case when ${cameBack}
          then excluded.truce_until_ms else company_road_status.truce_until_ms end`,
      }),
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** Companies whose player is here, each at the place where it was last heard of. */
export async function listPlayedCompanies(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  nowMs: string,
): Promise<readonly RoadStatus[]> {
  return transaction
    .selectFrom('company_road_status')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('online_at_ms', '>', String(BigInt(nowMs) - BigInt(PLAYER_ONLINE_MS)))
    .orderBy('company_id')
    .execute();
}

/** Companies on their way while nobody has the game open, each with its route. */
export async function listUnattendedWalkers(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  nowMs: string,
) {
  const rows = await transaction
    .selectFrom('company_road_status as status')
    .innerJoin('world_party_routes as route', (join) =>
      join
        .onRef('route.world_id', '=', 'status.world_id')
        .onRef('route.company_id', '=', 'status.company_id'),
    )
    .selectAll('status')
    .select([
      'route.party_id',
      'route.route_epoch',
      'route.segment_id',
      'route.profile_id',
      'route.region_version',
      'route.accepted_route',
    ])
    .where('status.world_id', '=', worldId)
    .where('status.online_at_ms', '<=', String(BigInt(nowMs) - BigInt(PLAYER_ONLINE_MS)))
    .where('route.status', '=', 'IN_TRANSIT')
    .orderBy('status.company_id')
    .execute();
  return rows.map(
    ({
      party_id,
      route_epoch,
      segment_id,
      profile_id,
      region_version,
      accepted_route,
      ...status
    }): { readonly status: RoadStatus; readonly route: StoredPartyRoute } => ({
      status,
      route: {
        party_id,
        route_epoch,
        segment_id,
        profile_id,
        region_version,
        accepted_route,
        status: 'IN_TRANSIT',
      },
    }),
  );
}

async function updateRoadStatus(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  change: UpdateObject<DatabaseSchema, 'company_road_status'>,
): Promise<RoadStatus | undefined> {
  return transaction
    .updateTable('company_road_status')
    .set(change)
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .returningAll()
    .executeTakeFirst();
}

/** No band touches this company for a while, unless it attacks first or has ordered it already. */
export const grantTruce = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  truce: {
    readonly reason: BandTruceReason;
    readonly fromMs: string;
    /** The one that lets the company go. An order to attack another band still holds. */
    readonly bandId: BandId;
    readonly won?: boolean;
    /** When this peace is not as long as others of its kind. */
    readonly lastsMs?: number;
  },
) => {
  const { reason, fromMs, bandId, won, lastsMs = BAND_RULES.truceMs[reason] } = truce;
  const unlessForThisBand = (column: 'attack_band_id' | 'attack_until_ms') =>
    sql<string | null>`case when attack_band_id = ${bandId} then null else ${sql.ref(column)} end`;
  return updateRoadStatus(transaction, worldId, companyId, {
    truce_reason: reason,
    truce_until_ms: until(fromMs, lastsMs),
    attack_band_id: unlessForThisBand('attack_band_id'),
    attack_until_ms: unlessForThisBand('attack_until_ms'),
    ...(won !== undefined && { battle_won: won }),
  });
};

/** Peace lasts until the band answers. The order alone overrides it. */
export const orderAttack = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  bandId: BandId,
  nowMs: string,
) =>
  updateRoadStatus(transaction, worldId, companyId, {
    attack_band_id: bandId,
    attack_until_ms: until(nowMs, ATTACK_ORDER_MS),
  });

/** A band goes after this company, which has no peace or has given it up. */
export const endTruce = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
) =>
  updateRoadStatus(transaction, worldId, companyId, { truce_reason: null, truce_until_ms: null });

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
