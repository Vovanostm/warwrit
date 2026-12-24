import {
  BAND_IDS,
  compileRoadWatch,
  roadWatchAt,
  sightHasCell,
  worldSightIndex,
  type PointMicroFp,
} from '@warwrit/game-core';
import { sql, type Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import type { readPaintedCartography } from './cartography.js';
import type { WorldSurroundingsDto } from '@warwrit/protocol';
import { navigationField, sightField } from '../world-lab/cartography-field.js';
import { bandNow, readWorldBand } from './band-store.js';
import type { WorldClockReading } from './clock.js';

let shifts: ReturnType<typeof compileRoadWatch> | undefined;

/** Use only the requesting party's current visibility, never its chart or explored cells. */
export function visibleRoadGroups(
  visible: string,
  elapsedMs: number,
  bands: readonly { readonly point: PointMicroFp; readonly moving: boolean }[],
): NonNullable<WorldSurroundingsDto['roadSightings']> {
  const mask = Buffer.from(visible, 'base64');
  shifts ??= compileRoadWatch(navigationField);
  return [
    ...roadWatchAt(shifts, elapsedMs),
    ...bands.map(({ point, moving }, index) => ({
      id: `group-v${index + 1}`,
      kind: 'ARMED_GROUP' as const,
      point,
      state: moving ? ('MOVING' as const) : ('IDLE' as const),
    })),
  ].filter(({ point }) =>
    sightHasCell(
      mask,
      worldSightIndex(sightField, {
        xFp: Number(point.xMicroFp) / 65_536,
        zFp: Number(point.zMicroFp) / 65_536,
      }),
    ),
  );
}

async function readBandsNow(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  clock: WorldClockReading,
) {
  const bands = [];
  for (const bandId of BAND_IDS) {
    const live = await readWorldBand(transaction, worldId, bandId);
    const now = live && bandNow(live, clock);
    if (now) bands.push(now);
  }
  return bands;
}

// A night of evidence, measured from the actual sighting, even while disconnected.
const ROAD_MEMORY_MS = 300_000;

export async function observeRoad(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  painted: Awaited<ReturnType<typeof readPaintedCartography>>,
) {
  const { companyId, cartography, clock, hasObserver } = painted;
  if (!hasObserver) return { roadSightings: [], lastRoadSightings: [] };
  const roadSightings = visibleRoadGroups(
    cartography.visible,
    Number(clock.nowMs) - Number(clock.epochMs),
    await readBandsNow(transaction, worldId, clock),
  );
  const expiresAt = (BigInt(clock.nowMs) + BigInt(ROAD_MEMORY_MS)).toString();
  for (const { kind, point } of roadSightings) {
    await sql`
      insert into company_road_observations
        (world_id, company_id, map_edition, kind, x_micro_fp, z_micro_fp, observed_at_ms, expires_at_ms)
      values (${worldId}, ${companyId}, ${cartography.mapEdition}, ${kind},
              ${point.xMicroFp}, ${point.zMicroFp}, ${clock.nowMs}, ${expiresAt})
      on conflict (world_id, company_id, map_edition, kind) do update set
        x_micro_fp = excluded.x_micro_fp, z_micro_fp = excluded.z_micro_fp,
        observed_at_ms = excluded.observed_at_ms, expires_at_ms = excluded.expires_at_ms
      where company_road_observations.observed_at_ms < excluded.observed_at_ms
    `.execute(transaction);
  }
  const { rows } = await sql<NonNullable<WorldSurroundingsDto['lastRoadSightings']>[number]>`
    select kind, json_build_object('xMicroFp', x_micro_fp::text, 'zMicroFp', z_micro_fp::text) as point,
           observed_at_ms::text as "observedAtMs", expires_at_ms::text as "expiresAtMs"
    from company_road_observations
    where world_id = ${worldId} and company_id = ${companyId} and map_edition = ${cartography.mapEdition}
      and observed_at_ms <= ${clock.nowMs} and expires_at_ms > ${clock.nowMs}
    order by observed_at_ms desc, kind
  `.execute(transaction);
  return { roadSightings, lastRoadSightings: rows };
}
