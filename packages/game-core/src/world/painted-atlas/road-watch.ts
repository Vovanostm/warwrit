import {
  compileMovementPlan,
  findTravelPath,
  positionAt,
  type NavigationField,
  type PointFp,
} from '../continuous-movement.js';
import { PAINTED_ATLAS_REGION, PAINTED_ATLAS_SITES } from './region.js';

/** A place on a painted road, by the road's segment and one of its two ends. */
export function roadStation(field: NavigationField, shapeId: string, index: 0 | 1): PointFp {
  const point = field.region.overlayShapes.find((road) => road.shapeId === shapeId)?.stations?.[
    index
  ];
  if (!point) throw new RangeError('Missing road watch station');
  return point;
}

/** Walks between two places for ever, by world time alone. */
export type RoadShift = ReturnType<typeof compileRoadShift>;

export function compileRoadShift(
  field: NavigationField,
  id: string,
  home: PointFp,
  lookout: PointFp,
  pauseMs: number,
) {
  if (field.region.mapEdition !== PAINTED_ATLAS_REGION.mapEdition)
    throw new RangeError('Wrong atlas for road watch');
  const leg = (from: PointFp, to: PointFp, startedAtMs: string, direction: string) => {
    const path = findTravelPath(field, from, to);
    if (!path || path.length < 2) throw new RangeError('Unreachable road watch station');
    return compileMovementPlan({
      field,
      path,
      startedAtMs,
      movementEpoch: '1',
      planId: id + '.' + direction,
    });
  };
  const outbound = leg(home, lookout, '0', 'out');
  const inbound = leg(lookout, home, String(Number(outbound.arrivesAtMs) + pauseMs), 'back');
  return { id, outbound, inbound, periodMs: Number(inbound.arrivesAtMs) + pauseMs };
}

export function roadShiftAt({ outbound, inbound, periodMs }: RoadShift, elapsedMs: number) {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0)
    throw new RangeError('Invalid elapsed world time');
  const offset = elapsedMs % periodMs;
  const plan = offset < Number(inbound.startedAtMs) ? outbound : inbound;
  return {
    point: positionAt(plan, String(offset)),
    state: offset < Number(plan.arrivesAtMs) ? ('MOVING' as const) : ('IDLE' as const),
  };
}

/**
 * The town watch follows a fixed shift from world genesis and meets nobody.
 * Keep the v1 endpoints and timetable stable across loads of this atlas.
 */
export function compileRoadWatch(field: NavigationField) {
  const ford = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'kamenny-brod')!;
  // The watch checks the far end of the bridge and returns to the guardhouse.
  return [
    compileRoadShift(
      field,
      'watch-v1',
      ford.anchorFp,
      roadStation(field, 'center-brod-bridge-0', 1),
      45_000,
    ),
  ] as const;
}

export function roadWatchAt(shifts: ReturnType<typeof compileRoadWatch>, elapsedMs: number) {
  return shifts.map((shift) => ({
    id: shift.id,
    kind: 'PATROL' as const,
    ...roadShiftAt(shift, elapsedMs),
  }));
}
