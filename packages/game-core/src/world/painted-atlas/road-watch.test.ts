import { expect, it } from 'vitest';
import { buildNavigationField } from '../continuous-movement.js';
import { PAINTED_ATLAS_REGION } from './region.js';
import { compileRoadWatch, roadWatchAt } from './road-watch.js';

it('walks both directions, stops at both ends and resumes at the same instant across a restart', () => {
  const field = buildNavigationField(PAINTED_ATLAS_REGION);
  const shifts = compileRoadWatch(field);
  const reloaded = compileRoadWatch(field);
  for (const [index, shift] of shifts.entries()) {
    const at = (ms: number) => roadWatchAt(shifts, ms)[index]!;
    const start = at(0);
    expect(start.state).toBe('MOVING');
    const arrival = Number(shift.outbound.arrivesAtMs);
    const dwell = at(arrival);
    expect(dwell).toMatchObject({ state: 'IDLE', point: shift.outbound.goal });
    expect(at(Number(shift.inbound.startedAtMs) - 1)).toEqual(dwell);
    expect(at(Number(shift.inbound.startedAtMs))).toEqual({ ...dwell, state: 'MOVING' });
    expect(at(shift.periodMs - 1)).toEqual({ ...start, state: 'IDLE' });
    expect(at(shift.periodMs)).toEqual(start);
    const later = shift.periodMs * 9000 + Math.floor(arrival / 2);
    expect(at(later).point).not.toEqual(start.point);
    expect(at(later)).toEqual(roadWatchAt(reloaded, later)[index]);
    expect(at(later)).toEqual(at(Math.floor(arrival / 2)));
  }
  expect(() => roadWatchAt(shifts, -1)).toThrow();
});
