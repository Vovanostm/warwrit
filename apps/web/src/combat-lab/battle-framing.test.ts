import { Matrix, NullEngine, Scene, Vector3, VertexBuffer } from '@babylonjs/core';
import { expect, it, vi } from 'vitest';
import {
  battleCameraLimits,
  battlePainting,
  sheepfoldPainting,
  battleFrameBounds,
  campaignActivationFrameSubjects,
  portraitFrameSubjects,
  motionFrameSubjects,
} from './battle-framing.js';
import { CAMERA_ELEVATION, mountThreeQuarterCamera } from '../renderer/three-quarter-camera.js';
import { projectCameraPoint } from '../renderer/camera-projection.js';
import { createBattleTerrain, createBattleSurface } from '../renderer/battle-terrain.js';
import { BATTLE_LAYOUT } from './battle-layout.js';

it.each([
  [1440, 900, 192, 650],
  [1280, 800, 192, 550],
  // CSS viewport at genuine native 125%; band bounds vary with text wrapping.
  [1152, 720, 192, 445],
  [1024, 640, 192, 345],
  [1440, 900, 140, 650, Math.PI / 6],
  [1092.8, 614.4, 140, 430, Math.PI / 6],
])(
  'fits the field and edge silhouettes after actual camera clamping at %sx%s',
  (width, height, safeTop, safeBottom, elevation = CAMERA_ELEVATION) => {
    const terrain = createBattleTerrain(
      Array.from({ length: 165 }, (_, i) => ({ q: i % 15, r: Math.floor(i / 15), height: i % 3 })),
      BATTLE_LAYOUT,
    );
    const reference = { targetX: 24.7, targetZ: 11.26, distance: 16 * BATTLE_LAYOUT.spacing };
    const geometryEngine = new NullEngine();
    const geometryScene = new Scene(geometryEngine);
    const field = [...terrain.values()].flatMap((cell, index) => {
      const mesh = createBattleSurface(`ground:${index}`, cell, geometryScene);
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      const world = mesh.computeWorldMatrix(true);
      return Array.from({ length: positions.length / 3 }, (_, i) =>
        Vector3.TransformCoordinates(Vector3.FromArray(positions, i * 3), world),
      );
    });
    geometryScene.dispose();
    geometryEngine.dispose();
    // Large figure at the extreme edge, including the full weapon width/head/foot.
    const figures = [new Vector3(-4, 0, 0), new Vector3(1, 5, 5), new Vector3(51, 3, 25)];
    const projected = field.map((point) => projectCameraPoint(point, reference, elevation));
    const projectedFigures = figures.map((point) =>
      projectCameraPoint(point, reference, elevation),
    );
    const bounds = battleFrameBounds({
      mapBounds: {
        minX: Math.min(...projected.map((p) => p.x)),
        maxX: Math.max(...projected.map((p) => p.x)),
        minZ: Math.min(...projected.map((p) => p.z)),
        maxZ: Math.max(...projected.map((p) => p.z)),
      },
      figures: projectedFigures.map((p) => ({
        minX: p.x,
        maxX: p.x,
        bottom: p.z * Math.sin(elevation),
        top: p.z * Math.sin(elevation),
      })),
      width,
      height,
      safeTop,
      safeBottom,
      badge: { width: 260, height: 34 },
      elevation,
    })!;
    const engine = new NullEngine({
      renderWidth: width,
      renderHeight: height,
      textureSize: 128,
      deterministicLockstep: false,
      lockstepMaxSteps: 4,
    });
    const scene = new Scene(engine);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const canvas = {
      addEventListener() {},
      removeEventListener() {},
      clientHeight: height,
    } as unknown as HTMLCanvasElement;
    const camera = mountThreeQuarterCamera(scene, engine, canvas, {
      ...battleCameraLimits(bounds, width, height, elevation),
      elevation,
      minZoom: 2.2,
      perspective: reference,
      onPick() {},
    });
    try {
      camera.fit(bounds, 0);
      scene.render();
      for (const point of [...field, ...figures]) {
        const pixel = Vector3.Project(
          point,
          Matrix.Identity(),
          scene.getTransformMatrix(),
          scene.activeCamera!.viewport.toGlobal(width, height),
        );
        expect(pixel.x - 130).toBeGreaterThanOrEqual(-0.01);
        expect(pixel.x + 130).toBeLessThanOrEqual(width + 0.01);
        expect(pixel.y - 34).toBeGreaterThanOrEqual(safeTop + 4 - 0.01);
        expect(pixel.y).toBeLessThanOrEqual(safeBottom - 20 + 0.01);
      }
      expect(scene.activeCamera!.orthoTop).toBeGreaterThan(17);
    } finally {
      camera.dispose();
      scene.dispose();
      engine.dispose();
      vi.unstubAllGlobals();
    }
  },
);

it('includes empty map margins and terminal battles with no standing figures', () => {
  const bounds = battleFrameBounds({
    mapBounds: { minX: 0, maxX: 100, minZ: 0, maxZ: 20 },
    figures: [],
    width: 1440,
    height: 900,
    safeTop: 24,
    safeBottom: 876,
  })!;
  expect(Object.values(bounds).every(Number.isFinite)).toBe(true);
  expect(bounds.minX).toBe(50);
  expect(((bounds.maxZ - bounds.minZ) * Math.sin(CAMERA_ELEVATION) * 1440) / 900).toBeGreaterThan(
    100,
  );
});

it.each([undefined, Math.PI / 6])(
  'separates initial figure fit from full-field containment at elevation %s',
  (elevation) => {
    const sin = Math.sin(elevation ?? CAMERA_ELEVATION);
    const opening = {
      width: 1440,
      height: 900,
      safeTop: 140,
      safeBottom: 650,
      elevation,
      figures: [{ minX: 2, maxX: 8, bottom: 1, top: 5 }],
      mapBounds: { minX: 2, maxX: 8, minZ: 1 / sin, maxZ: 5 / sin },
    };
    const squad = battleFrameBounds(opening)!;
    const overview = battleFrameBounds({
      ...opening,
      mapBounds: { minX: -20, maxX: 60, minZ: -30, maxZ: 40 },
    })!;
    expect(squad.maxZ - squad.minZ).toBeLessThan(overview.maxZ - overview.minZ);
    const limits = battleCameraLimits(overview, 1440, 900, elevation);
    expect(limits.bounds.minX).toBeLessThan(squad.minX);
    expect(limits.bounds.maxX).toBeGreaterThan(squad.maxX);
    expect(limits.bounds.minZ).toBeLessThan(squad.minZ);
    expect(limits.bounds.maxZ).toBeGreaterThan(squad.maxZ);
  },
);

it.each([
  [1280, 800, 500, 400],
  [1280, 800, 400, 420],
  [0, 0, 0, 0],
])(
  'does not invent usable space for overlapping HUD bands',
  (width, height, safeTop, safeBottom) => {
    expect(
      battleFrameBounds({
        mapBounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
        figures: [],
        width,
        height,
        safeTop,
        safeBottom,
      }),
    ).toBeNull();
  },
);

it('frames a confirmed creature path and both strike subjects without duplicate positions', () => {
  const wolf = {
    id: 'wolf',
    position: { q: 2, r: 0 },
    sideId: 'enemy',
    status: 'active',
    pools: {},
  } as const;
  const defender = { ...wolf, id: 'defender', position: { q: 1, r: 1 } };
  const frames = motionFrameSubjects({
    units: [wolf, defender],
    motion: [
      { kind: 'move', unitId: wolf.id, path: [{ q: 4, r: 0 }, { q: 3, r: 0 }, wolf.position] },
      { kind: 'attack', unitId: wolf.id, targetId: defender.id, hit: true },
    ],
  });
  expect(frames.map(({ id, position }) => [id, position])).toEqual([
    ['wolf', { q: 4, r: 0 }],
    ['wolf', { q: 3, r: 0 }],
    ['wolf', wolf.position],
    ['defender', defender.position],
  ]);
  expect(wolf.position).toEqual({ q: 2, r: 0 });
});

it('frames the living company and the relevant opponent on either turn', () => {
  const wolf = {
    id: 'wolf',
    sideId: 'wolves',
    position: { q: 4, r: 0 },
    status: 'active',
    pools: {},
  } as const;
  const party = { ...wolf, id: 'swordsman', sideId: 'own', position: { q: 1, r: 1 } };
  const closerFallen = {
    ...party,
    id: 'fallen',
    position: { q: 3, r: 0 },
    status: 'dead',
  } as const;
  const closerOtherSide = {
    ...closerFallen,
    id: 'other',
    sideId: 'third',
    status: 'active',
  } as const;
  const distantParty = { ...party, id: 'distant', position: { q: 0, r: 0 } };
  const view = {
    activation: { id: 'turn-one', actorId: wolf.id },
    controlledSideId: party.sideId,
    units: [wolf, closerFallen, closerOtherSide, distantParty, party],
  };
  expect(campaignActivationFrameSubjects(view)).toEqual([wolf, distantParty, party]);
  expect(
    campaignActivationFrameSubjects({ ...view, activation: { id: 'turn-two', actorId: party.id } }),
  ).toEqual([distantParty, party, closerOtherSide]);
  expect(campaignActivationFrameSubjects({ ...view, activation: null })).toEqual([]);
});

it('keeps the active fighter and clicked campaign portrait in the focus bounds', () => {
  const actor = {
    id: 'actor',
    sideId: 'company',
    position: { q: 1, r: 0 },
    status: 'active',
    pools: {},
  } as const;
  const enemy = { ...actor, id: 'enemy', sideId: 'wolves', position: { q: 2, r: 0 } };
  const view = { activation: { id: 'turn-one', actorId: actor.id }, units: [actor, enemy] };

  expect(portraitFrameSubjects(view, enemy.id)).toEqual([actor, enemy]);
  expect(portraitFrameSubjects(view, actor.id)).toEqual([actor]);
  expect(portraitFrameSubjects({ ...view, activation: null }, enemy.id)).toEqual([enemy]);
  expect(portraitFrameSubjects(view, 'missing')).toEqual([]);
});

it('keeps a distant company and the moving wolf’s whole route in one frame', () => {
  const wolf = {
    id: 'wolf',
    sideId: 'wolves',
    position: { q: 10, r: 2 },
    status: 'active',
    pools: {},
  } as const;
  const swordsman = { ...wolf, id: 'swordsman', sideId: 'own', position: { q: 1, r: 7 } };
  const scout = { ...swordsman, id: 'scout', position: { q: 0, r: 8 } };
  const start = { q: 11, r: 0 };
  const view = {
    activation: { id: 'wolf-turn', actorId: wolf.id },
    controlledSideId: swordsman.sideId,
    units: [wolf, swordsman, scout],
    motion: [{ kind: 'move', unitId: wolf.id, path: [start, { q: 10, r: 1 }, wolf.position] }],
  } as const;
  const subjects = campaignActivationFrameSubjects(view);
  expect(motionFrameSubjects(view, subjects)).toEqual([
    { ...wolf, position: start },
    { ...wolf, position: { q: 10, r: 1 } },
    wolf,
    swordsman,
    scout,
  ]);
  expect(subjects).toEqual([wolf, swordsman, scout]);
});

it.each([
  [1280, 720],
  [1440, 900],
  [1920, 816],
  [915, 412],
])('covers the whole painted pan area at %s by %s with uniform scale', (width, height) => {
  const pitch = (35 * Math.PI) / 180;
  const frame = { minX: -3, maxX: -3, minZ: -12, maxZ: 6 };
  const { bounds, maxZoom } = battleCameraLimits(frame, width, height, pitch, true);
  const art = battlePainting(bounds, pitch, 1672 / 941);
  expect(maxZoom).toBeCloseTo(9 * Math.sin(pitch));
  expect(bounds.minZ).toBeCloseTo(frame.minZ);
  expect(bounds.maxZ).toBeCloseTo(frame.maxZ);
  expect(art.x).toBeCloseTo(-3);
  expect(art.up).toBeCloseTo(-3 * Math.sin(pitch));
  expect(art.width / art.height).toBeCloseTo(1672 / 941);
  expect(art.width + 1e-6).toBeGreaterThanOrEqual((2 * maxZoom * width) / height);
  expect(art.height + 1e-6).toBeGreaterThanOrEqual(2 * maxZoom);
});

it.each([
  [1440, 900, 97, 704],
  [1280, 720, 90, 542],
  [1280, 720, 90, 704],
  [915, 412, 60, 290],
])(
  'keeps the sheepfold inside the yard and covers the pan area at %s by %s with floor %s/%s',
  (width, height, safeTop, safeBottom) => {
    const field = { minX: -9.1, maxX: 9.1, minZ: -8.26, maxZ: 8.82 };
    const frame = battleFrameBounds({
      mapBounds: field,
      figures: [],
      width,
      height,
      safeTop,
      safeBottom,
    })!;
    const { bounds } = battleCameraLimits(frame, width, height, CAMERA_ELEVATION, true);
    const art = sheepfoldPainting(bounds, field, CAMERA_ELEVATION);
    const screenX = (x: number) => (0.5 + (x - art.x) / art.width) * 1216;
    const screenY = (z: number) =>
      (0.5 - (z * Math.sin(CAMERA_ELEVATION) - art.up) / art.height) * 642;
    expect(art.width / art.height).toBeCloseTo(1216 / 642);
    expect(screenX(bounds.minX)).toBeGreaterThanOrEqual(-0.001);
    expect(screenX(bounds.maxX)).toBeLessThanOrEqual(1216.001);
    expect(screenY(bounds.maxZ)).toBeGreaterThanOrEqual(-0.001);
    expect(screenY(bounds.minZ)).toBeLessThanOrEqual(642.001);
    // Shed posts end at row 146. The right fence starts near column 910.
    expect(screenY(field.maxZ)).toBeGreaterThan(146);
    expect(screenY(field.minZ)).toBeLessThan(480);
    expect(screenX(field.minX)).toBeGreaterThan(140);
    expect(screenX(field.maxX)).toBeLessThan(910);
  },
);
