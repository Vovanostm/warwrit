import { SIEGES, siegeErrand, WAR_SIDES } from '../contracts/war.js';
import type { BesiegedSiteId, WarSide, WarSituation } from '../contracts/war.js';
import type { NavigationField, PointFp } from './continuous-movement.js';
import { compileRoadShift, roadShiftAt } from './painted-atlas/road-watch.js';
import { PAINTED_ATLAS_SITES } from './painted-atlas/region.js';

/** Where each regiment pitches its tents, within sight of the besieged settlement. */
export const REGIMENT_CAMPS: Readonly<Record<BesiegedSiteId, Readonly<Record<WarSide, PointFp>>>> =
  {
    'severny-dvor': { zhitnoe: { xFp: -48, zFp: 1111 }, polesye: { xFp: -437, zFp: 1123 } },
    'tikhaya-gat': { zhitnoe: { xFp: 2230, zFp: -1230 }, polesye: { xFp: 1960, zFp: -940 } },
    'kamenny-brod': { zhitnoe: { xFp: 1357, zFp: 290 }, polesye: { xFp: 1310, zFp: 735 } },
  };

const REST_MS = 60_000;

/**
 * The soldiers of both sides walk between their camp and the village where their people gather
 * bread and news. World time alone tells where they are, and they meet nobody.
 */
export function compileSoldierRoads(field: NavigationField) {
  return SIEGES.flatMap(({ siteId }) =>
    WAR_SIDES.map((side) => {
      const village = PAINTED_ATLAS_SITES.find(
        (site) => site.siteId === siegeErrand(side, siteId).from,
      )!;
      return {
        siteId,
        side,
        shift: compileRoadShift(
          field,
          `soldiers-${side}-${siteId}-v1`,
          REGIMENT_CAMPS[siteId][side],
          village.anchorFp,
          REST_MS,
        ),
      };
    }),
  );
}

export type SoldierRoad = ReturnType<typeof compileSoldierRoads>[number];

/** The soldiers on their way. Those who rest in the camp are a part of it. */
export function soldiersAt({ shift, side }: SoldierRoad, elapsedMs: number) {
  const { point, state } = roadShiftAt(shift, elapsedMs);
  const isBackInCamp = elapsedMs % shift.periodMs >= Number(shift.inbound.arrivesAtMs);
  return isBackInCamp ? undefined : { id: shift.id, kind: 'REGIMENT' as const, side, point, state };
}

/** Both regiments besiege a settlement. Afterwards only the one that holds it stays. */
export const isRoadInUse = (
  { siteId, side }: Pick<SoldierRoad, 'siteId' | 'side'>,
  situations: readonly WarSituation[],
): boolean =>
  situations.some(
    (situation) =>
      situation.siteId === siteId && (situation.kind === 'SIEGE' || situation.side === side),
  );
