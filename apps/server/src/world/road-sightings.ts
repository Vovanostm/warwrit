import {
  bandHunt,
  campaignDay,
  compileRoadWatch,
  compileSoldierRoads,
  isHumanFoe,
  isRoadInUse,
  isWarOn,
  roadWatchAt,
  sightHasCell,
  soldiersAt,
  worldSightIndex,
  type PointMicroFp,
} from '@warwrit/game-core';
import { sql, type Transaction } from 'kysely';
import { readWar } from '../contracts/war.js';
import type { DatabaseSchema } from '../db/database.js';
import type { readPaintedCartography } from './cartography.js';
import type { WorldSurroundingsDto } from '@warwrit/protocol';
import { navigationField, sightField } from '../world-lab/cartography-field.js';
import { bandNow, readWorldBands } from './band-store.js';
import type { WorldClockReading } from './clock.js';

let shifts: ReturnType<typeof compileRoadWatch> | undefined;
let soldierRoads: ReturnType<typeof compileSoldierRoads> | undefined;

/** Does this company see the point now? */
function sees(mask: Uint8Array, point: PointMicroFp) {
  return sightHasCell(
    mask,
    worldSightIndex(sightField, {
      xFp: Number(point.xMicroFp) / 65_536,
      zFp: Number(point.zMicroFp) / 65_536,
    }),
  );
}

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
  ].filter(({ point }) => sees(mask, point));
}

/** Soldiers of the two duchies on the roads around a besieged or taken settlement. */
async function readSoldiersInSight(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  visible: string,
  clock: WorldClockReading,
) {
  const today = campaignDay(clock.tick);
  if (!isWarOn(today)) return [];
  const mask = Buffer.from(visible, 'base64');
  soldierRoads ??= compileSoldierRoads(navigationField);
  const elapsedMs = Number(clock.nowMs) - Number(clock.epochMs);
  const near = soldierRoads.flatMap((road) => {
    const soldiers = soldiersAt(road, elapsedMs);
    return soldiers && sees(mask, soldiers.point) ? [{ road, soldiers }] : [];
  });
  // Who holds a settlement is worked out from saved orders. Ask only when somebody may be there.
  if (near.length === 0) return [];
  const { situations } = await readWar(transaction, worldId, today);
  return near.flatMap(({ road, soldiers }) => (isRoadInUse(road, situations) ? [soldiers] : []));
}

/** A pack leaves no memory of armed people: the game tells of it only while it is in sight. */
async function readPeopleNow(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  clock: WorldClockReading,
) {
  return (await readWorldBands(transaction, worldId)).flatMap((live) => {
    const now = bandNow(live, clock);
    return now && bandHunt(now.band).hostiles.every(isHumanFoe) ? [now] : [];
  });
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
    await readPeopleNow(transaction, worldId, clock),
  );
  // Everybody hears where the regiments are, so nobody needs a memory of their soldiers.
  const soldiers = await readSoldiersInSight(transaction, worldId, cartography.visible, clock);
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
  return { roadSightings: [...roadSightings, ...soldiers], lastRoadSightings: rows };
}
