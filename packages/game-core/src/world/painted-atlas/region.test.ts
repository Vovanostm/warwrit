import { expect, it } from 'vitest';

import {
  buildNavigationField,
  compileMovementPlan,
  continuousSurfaceAt,
  findTravelPath,
  searchTravelPath,
  isContinuousPointWalkable,
  positionAt,
  readContinuousMovementPlan,
} from '../continuous-movement.js';
import { continuousLocationPoint } from '../continuous-company.js';
import { CONTINUOUS_WORLD_REGION, isContinuousRegionVersion } from '../continuous-region.js';
import {
  PAINTED_ATLAS_REGION,
  PAINTED_ATLAS_SITES,
  paintedAtlasNearbySite,
  paintedAtlasPixel,
  paintedAtlasPoint,
} from './region.js';

// Match the server's one immutable compiled field per edition.
const field = buildNavigationField(PAINTED_ATLAS_REGION);

it('matches the repaired atlas roads and removes the former shortcut through the field', () => {
  expect(
    [
      [2960, 1410],
      [2998, 1447],
      [2547, 1925],
      [2572, 1858],
      [2640, 1831],
    ].map(([x, y]) => continuousSurfaceAt(field, paintedAtlasPoint([x!, y!])).overlayId),
  ).toEqual(Array(5).fill('dirt_road'));
  expect(continuousSurfaceAt(field, paintedAtlasPoint([2950, 1433])).overlayId).toBeNull();
});

it('uses the drawn field-edge bends instead of cutting across the repaired road connections', () => {
  for (const [from, to, bend] of [
    [
      [2691, 1379],
      [3072, 1454],
      [2970, 1413],
    ],
    [
      [2636, 2048],
      [2800, 1775],
      [2547, 1925],
    ],
  ] as const) {
    const start = paintedAtlasPoint(from);
    const goal = paintedAtlasPoint(to);
    const path = findTravelPath(field, start, goal)!;
    const plan = compileMovementPlan({
      field,
      path,
      startedAtMs: '0',
      movementEpoch: '0',
      planId: 'repaired-road',
    });
    const direct = compileMovementPlan({
      field,
      path: [start, goal],
      startedAtMs: '0',
      movementEpoch: '0',
      planId: 'field-shortcut',
    });
    expect(
      path.map(paintedAtlasPixel).some(([x, y]) => Math.hypot(x - bend[0], y - bend[1]) < 20),
    ).toBe(true);
    expect(BigInt(plan.totalDurationUs)).toBeLessThan(BigInt(direct.totalDurationUs));
  }
});

it('applies custody and exact guide time modifiers to newly compiled plans', () => {
  const start = paintedAtlasPoint([2691, 1379]);
  const goal = paintedAtlasPoint([3072, 1454]);
  const path = findTravelPath(field, start, goal)!;
  const base = compileMovementPlan({
    field,
    path,
    startedAtMs: '0',
    movementEpoch: '0',
    planId: 'base-travel',
  });
  const stretcher = compileMovementPlan({
    field,
    path,
    startedAtMs: '0',
    movementEpoch: '0',
    planId: 'stretcher-travel',
    travelModifiers: { custodyModes: ['STRETCHER'] },
  });
  const guided = compileMovementPlan({
    field,
    path,
    startedAtMs: '0',
    movementEpoch: '0',
    planId: 'guided-travel',
    travelModifiers: {
      custodyModes: ['ON_FOOT', 'STRETCHER'],
      wolvesGuideSourceEventId: 'wolf-guide-source',
    },
  });
  const baseUs = BigInt(base.totalDurationUs);
  expect(stretcher.planVersion).toBe(4);
  expect(BigInt(stretcher.totalDurationUs)).toBe((baseUs * 3n + 1n) / 2n);
  expect(BigInt(guided.totalDurationUs)).toBe((baseUs * 45n + 31n) / 32n);
});

it('roundtrips modified legacy plans and retains legacy timing and positioning', () => {
  const { navigationVersion: _navigationVersion, ...legacyRegion } = CONTINUOUS_WORLD_REGION;
  const field = buildNavigationField({
    ...legacyRegion,
    mapEdition: 'seroe-porechye-continuous-v4',
  });
  const path = [
    { xFp: 0, zFp: 0 },
    { xFp: 1000, zFp: 0 },
  ];
  const base = compileMovementPlan({
    field,
    path,
    startedAtMs: '0',
    movementEpoch: '0',
    planId: 'legacy-base',
  });
  const modified = compileMovementPlan({
    field,
    path,
    startedAtMs: '0',
    movementEpoch: '0',
    planId: 'legacy-modified',
    travelModifiers: { custodyModes: ['STRETCHER'] },
  });
  const restored = readContinuousMovementPlan(JSON.parse(JSON.stringify(modified)));
  const midpointMs = (BigInt(restored.totalDurationUs) / 2000n).toString();
  const midpoint = positionAt(restored, midpointMs);

  expect(modified.planVersion).toBe(4);
  expect(modified.navigationVersion).toBeUndefined();
  expect(BigInt(modified.totalDurationUs)).toBe((BigInt(base.totalDurationUs) * 3n + 1n) / 2n);
  expect(midpoint.xMicroFp).not.toBe(restored.from.xMicroFp);
  expect(midpoint.xMicroFp).not.toBe(restored.goal.xMicroFp);
});

it('uses the rendered atlas frame and resolves its authored settlement zone', () => {
  const bereznyak = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'bereznyak')!;
  const entrance = paintedAtlasPoint([1536 + 195, 1024 + 220]);

  expect(paintedAtlasPoint(paintedAtlasPixel(bereznyak.anchorFp))).toEqual(bereznyak.anchorFp);
  expect(paintedAtlasNearbySite(field, entrance)?.siteId).toBe('bereznyak');
  expect(
    paintedAtlasNearbySite(field, paintedAtlasPoint([1536 + 500, 1024 + 500])),
  ).toBeUndefined();
});

it('routes over the authored atlas bridges while keeping river water impassable', () => {
  const from = paintedAtlasPoint([450, 330]);
  const to = paintedAtlasPoint([4222, 2398]);
  const river = paintedAtlasPoint([600, 1604]);

  expect(isContinuousPointWalkable(field, river)).toBe(false);
  expect(findTravelPath(field, from, to)).toBeDefined();
});

it('keeps both T032 quest journeys connected on the painted atlas roads', () => {
  const anchor = (siteId: string) => {
    const site = PAINTED_ATLAS_SITES.find((entry) => entry.siteId === siteId);
    if (!site) throw new Error(`Missing painted atlas site ${siteId}`);
    return site.anchorFp;
  };
  for (const [fromSite, toSite] of [
    ['bereznyak', 'tikhaya-gat'],
    ['tikhaya-gat', 'bereznyak'],
    ['kamenny-brod', 'bereznyak'],
    ['bereznyak', 'tikhaya-gat'],
    ['tikhaya-gat', 'kamenny-brod'],
  ]) {
    expect(findTravelPath(field, anchor(fromSite!), anchor(toSite!))).toBeDefined();
  }
});

it('maps company positions to the selected edition without crossing atlas frames', () => {
  const bereznyak = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'bereznyak')!;
  const location = { kind: 'AT' as const, siteId: bereznyak.siteId, areaId: bereznyak.areaId };
  const expected = {
    xMicroFp: String(bereznyak.anchorFp.xFp * 65_536),
    zMicroFp: String(bereznyak.anchorFp.zFp * 65_536),
  };

  expect(continuousLocationPoint(location, PAINTED_ATLAS_REGION)).toEqual(expected);
  expect(isContinuousRegionVersion(PAINTED_ATLAS_REGION.mapEdition)).toBe(true);
  const insideBereznyakZone = paintedAtlasPoint([1536 + 200, 1024 + 220]);
  expect(
    continuousLocationPoint(
      {
        kind: 'TERRAIN',
        regionVersion: PAINTED_ATLAS_REGION.mapEdition,
        q: String(insideBereznyakZone.xFp * 65_536),
        r: String(insideBereznyakZone.zFp * 65_536),
      },
      PAINTED_ATLAS_REGION,
    ),
  ).toEqual({
    xMicroFp: String(insideBereznyakZone.xFp * 65_536),
    zMicroFp: String(insideBereznyakZone.zFp * 65_536),
  });
  expect(
    continuousLocationPoint(
      { kind: 'TERRAIN', regionVersion: PAINTED_ATLAS_REGION.mapEdition, q: '100', r: '200' },
      CONTINUOUS_WORLD_REGION,
    ),
  ).toBeUndefined();
  expect(
    continuousLocationPoint(
      { kind: 'TERRAIN', regionVersion: 'seroe-porechye-continuous-v4', q: '100', r: '200' },
      CONTINUOUS_WORLD_REGION,
    ),
  ).toEqual({ xMicroFp: '100', zMicroFp: '200' });
});

it('avoids a long trip across the bridge to scout the mill from Tikhaya Gat', () => {
  const anchor = (id: string) =>
    PAINTED_ATLAS_REGION.sites.find((site) => site.siteId === id)!.anchorFp;
  const start = anchor('tikhaya-gat');
  const goal = anchor('staraya-melnitsa');
  // Both banks and the crossing are reachable, but the western mill trail is unknown.
  const known = (a: typeof start, b: typeof start) =>
    [a, b].every((p) => p.xFp > 1100 || p.zFp > 220);
  const { approach } = searchTravelPath(field, start, goal, known);
  expect(approach).toBeDefined();
  const path = findTravelPath(field, start, approach!, known)!;
  expect(path.every((p) => p.zFp < 0)).toBe(true);
  expect(approach!.xFp).toBeLessThan(start.xFp);
  const plan = compileMovementPlan({
    field,
    path,
    movementEpoch: '1',
    planId: 'scout',
    startedAtMs: '0',
  });
  expect(plan.speedSpans.some((span) => span.overlayId === 'bridge')).toBe(false);
  expect(Number(plan.arrivesAtMs)).toBeLessThan(600_000);

  // At the end of the known southern road, the only closer station is
  // back across the river. Leave the captain free to scout nearby terrain.
  const end = { xFp: 938, zFp: -1127 };
  const corridor = (a: typeof start, b: typeof start) =>
    [a, b].every((p) => p.xFp > 1300 || p.zFp > 220 || (p.xFp >= 900 && p.zFp < -900));
  expect(findTravelPath(field, end, { xFp: -273, zFp: 532 }, corridor)).toBeDefined();
  expect(searchTravelPath(field, end, goal, corridor)).toEqual({});
});

it('suggests only a nearer reachable road station from the failed restricted search', () => {
  const start = paintedAtlasPoint([2691, 1379]);
  const goal = paintedAtlasPoint([3072, 1454]);
  const limit = paintedAtlasPoint([2980, 1415]).xFp;
  const known = (a: typeof start, b: typeof start) => a.xFp <= limit && b.xFp <= limit;
  const result = searchTravelPath(field, start, goal, known);
  expect(result.path).toBeUndefined();
  expect(result.approach).toBeDefined();
  const station = result.approach!;
  expect(station.xFp).toBeLessThanOrEqual(limit);
  expect(station.xFp).toBeGreaterThan(start.xFp);
  expect(field.roadPoints).toContainEqual(station);
  expect(findTravelPath(field, start, station, known)).toBeDefined();
  expect(searchTravelPath(field, start, goal, () => false)).toEqual({});
  expect(searchTravelPath(field, start, goal, () => true)).toEqual({
    path: findTravelPath(field, start, goal),
  });
});
