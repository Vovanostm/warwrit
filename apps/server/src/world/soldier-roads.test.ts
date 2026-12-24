import {
  compileSoldierRoads,
  isRoadInUse,
  PAINTED_ATLAS_SITES,
  REGIMENT_CAMPS,
  SIEGES,
  soldiersAt,
  WAR_SIDES,
  warSituations,
  type WarSide,
} from '@warwrit/game-core';
import { expect, it } from 'vitest';
import { navigationField } from '../world-lab/cartography-field.js';

const roads = compileSoldierRoads(navigationField);

it('pitches two camps in sight of every besieged settlement, but not in its streets', () => {
  for (const { siteId } of SIEGES) {
    const { anchorFp } = PAINTED_ATLAS_SITES.find((site) => site.siteId === siteId)!;
    for (const side of WAR_SIDES) {
      const { xFp, zFp } = REGIMENT_CAMPS[siteId][side];
      const distance = Math.hypot(xFp - anchorFp.xFp, zFp - anchorFp.zFp);
      expect(distance, `${side} at ${siteId}`).toBeGreaterThan(160);
      expect(distance, `${side} at ${siteId}`).toBeLessThan(260);
    }
  }
});

it('walks soldiers out of their camp and back by world time alone', () => {
  expect(roads).toHaveLength(SIEGES.length * WAR_SIDES.length);
  for (const road of roads) {
    const camp = REGIMENT_CAMPS[road.siteId][road.side];
    const { periodMs } = road.shift;
    // One round is short enough for a company that waits beside the road to see them.
    expect(periodMs, road.shift.id).toBeLessThan(45 * 60_000);
    expect(soldiersAt(road, 0)).toEqual({
      id: road.shift.id,
      kind: 'REGIMENT',
      side: road.side,
      state: 'MOVING',
      point: { xMicroFp: String(camp.xFp * 65_536), zMicroFp: String(camp.zFp * 65_536) },
    });
    expect(soldiersAt(road, periodMs * 3 + 1000)).toEqual(soldiersAt(road, 1000));
    // Back in the camp they rest among the tents.
    expect(soldiersAt(road, periodMs - 1000)).toBeUndefined();
  }
});

it('empties the road when a regiment leaves', () => {
  const walking = (today: number, freed?: ReadonlySet<string>) => {
    const situations = warSituations(
      today,
      SIEGES.map(() => ({ zhitnoe: 0, polesye: 0 })),
      freed,
    );
    return roads
      .filter((road) => isRoadInUse(road, situations))
      .map(({ siteId, side }): [string, WarSide] => [siteId, side]);
  };
  const both = (siteId: string) => WAR_SIDES.map((side) => [siteId, side]);
  expect(walking(19)).toEqual([]);
  expect(walking(20)).toEqual(both('severny-dvor'));
  // The northern regiment was first at Severny Dvor, so it holds the place while the war goes on.
  expect(walking(24)).toEqual([['severny-dvor', 'polesye'], ...both('tikhaya-gat')]);
  expect(walking(24, new Set(['severny-dvor']))).toEqual(both('tikhaya-gat'));
  expect(walking(32)).toEqual([
    ['severny-dvor', 'polesye'],
    ['tikhaya-gat', 'zhitnoe'],
  ]);
  expect(walking(36)).toEqual([]);
});
