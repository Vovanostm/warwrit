import {
  compileMovementPlan,
  findTravelPath,
  positionAt,
  type NavigationField,
  type PointFp,
} from '../continuous-movement.js';
import { PAINTED_ATLAS_REGION, PAINTED_ATLAS_SITES } from './region.js';

/**
 * These two non-interactive groups follow fixed shifts from world genesis.
 * Keep the v1 endpoints and timetable stable across loads of this atlas.
 */
export function compileRoadWatch(field: NavigationField) {
  if (field.region.mapEdition !== PAINTED_ATLAS_REGION.mapEdition)
    throw new RangeError('Wrong atlas for road watch');
  const ford = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'kamenny-brod')!;
  const station = (shapeId: string, index: number) => {
    const point = field.region.overlayShapes.find((road) => road.shapeId === shapeId)?.stations?.[
      index
    ];
    if (!point) throw new RangeError('Missing road watch station');
    return point;
  };
  function shift(
    id: string,
    kind: 'PATROL' | 'BANDITS',
    home: PointFp,
    lookout: PointFp,
    pauseMs: number,
  ) {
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
    return { id, kind, outbound, inbound, periodMs: Number(inbound.arrivesAtMs) + pauseMs };
  }
  return [
    // The watch checks the far end of the bridge and returns to the guardhouse.
    shift('watch-v1', 'PATROL', ford.anchorFp, station('center-brod-bridge-0', 1), 45_000),
    // Scouts watch the southern fork and fall back before the village entrance.
    shift(
      'scouts-v1',
      'BANDITS',
      station('center-trunk-south-junction-3', 1),
      station('center-trunk-south-junction-0', 0),
      75_000,
    ),
  ] as const;
}

export function roadWatchAt(shifts: ReturnType<typeof compileRoadWatch>, elapsedMs: number) {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0)
    throw new RangeError('Invalid elapsed world time');
  return shifts.map(({ id, kind, outbound, inbound, periodMs }) => {
    const offset = elapsedMs % periodMs;
    const plan = offset < Number(inbound.startedAtMs) ? outbound : inbound;
    return {
      id,
      kind,
      point: positionAt(plan, String(offset)),
      state: offset < Number(plan.arrivesAtMs) ? ('MOVING' as const) : ('IDLE' as const),
    };
  });
}
