// Elevation-only regression adapted from frozen #179's supplemental projection test.
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, it } from 'vitest';
import { mountBattleTerrain } from './battle-terrain.js';

it.each([undefined, Math.PI / 6])(
  'shares composition axes and rooted terrain art at elevation %s',
  (elevation) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
      mountBattleTerrain(
        scene,
        [
          { q: 0, r: 0, height: 1, terrain: 'plain', blocked: true },
          { q: 1, r: 0, height: 0, terrain: 'fire', blocked: false },
        ],
        false,
        {
          texture: new Texture(null, scene),
          center: Vector2.Zero(),
          size: Vector2.One(),
          reference: Vector2.One(),
          crop: new Vector4(0, 0, 1, 1),
          amount: 1,
          elevation,
        },
      );
      const expected = elevation ?? (50 * Math.PI) / 180;
      for (const name of ['rubble:0,0', 'fire-embers:1,0']) {
        const mesh = scene.getMeshByName(name)!;
        expect(mesh.rotation.x).toBeCloseTo(expected, 12);
      }
      const rubble = scene.getMeshByName('rubble:0,0')!;
      expect(scene.textures.some((texture) => texture.name.endsWith('paving.webp'))).toBe(true);
      expect((rubble.material as StandardMaterial).diffuseTexture).toBeTruthy();
      expect(
        scene.materials.filter((m) => m.name.startsWith('battle-ground:fire-embers:')),
      ).toHaveLength(1);
      const height = rubble.getBoundingInfo().boundingBox.extendSize.y * 2;
      const root = Vector3.TransformCoordinates(
        new Vector3(0, -height * 0.3, 0),
        rubble.computeWorldMatrix(true),
      );
      expect(Vector3.Distance(root, rubble.metadata.combatFoot)).toBeLessThan(1e-5);
      // This child deliberately retains main's 3-unit rubble width.
      expect(rubble.getBoundingInfo().boundingBox.extendSize.x * 2).toBeCloseTo(3, 6);
      const material = scene.getMeshByName('ground:0,0')!.material as ShaderMaterial;
      const shader = material.shaderPath as { fragmentSource: string };
      const axes = [...shader.fragmentSource.matchAll(/dot\(ray,vec3\(([^)]+)\)\)/g)].map((match) =>
        match[1]!.split(',').map(Number),
      );
      expect(axes).toHaveLength(2);
      expect(axes[0]![0]).toBe(0);
      expect(axes[0]![1]).toBeCloseTo(-Math.sin(expected), 12);
      expect(axes[0]![2]).toBeCloseTo(Math.cos(expected), 12);
      expect(axes[1]![0]).toBe(0);
      expect(axes[1]![1]).toBeCloseTo(Math.cos(expected), 12);
      expect(axes[1]![2]).toBeCloseTo(Math.sin(expected), 12);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  },
);

it('clamps the landscape and keeps a grounded obstacle off the pick surface', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const siteTexture = new Texture(null, scene);
    mountBattleTerrain(
      scene,
      [
        { q: 0, r: 0, height: 1, terrain: 'plain', blocked: true, object: 'millstone' },
        { q: 1, r: 0, height: 0, terrain: 'mud', blocked: false },
      ],
      false,
      {
        texture: siteTexture,
        center: Vector2.Zero(),
        size: Vector2.One(),
        reference: Vector2.One(),
        crop: new Vector4(0, 0, 1, 1),
        amount: 1,
        paintedField: true,
      },
    );

    const shadow = scene.getMeshByName('battle-shadow:landmark:0,0')!;
    const obstacle = scene.getMeshByName('rubble:0,0')!;
    expect(scene.textures.some((texture) => /fire|yard-fringe|paving/.test(texture.name))).toBe(
      false,
    );
    expect((obstacle.material as StandardMaterial).diffuseTexture).toBeTruthy();
    expect(shadow.isPickable).toBe(false);
    expect(obstacle.isPickable).toBe(false);
    expect(shadow.position.y).toBeCloseTo(obstacle.metadata.combatFoot.y + 0.012);
    expect(obstacle.getBoundingInfo().boundingBox.extendSize.x).toBeLessThan(1.3);
    expect(scene.getMeshByName('ground:0,0')!.isPickable).toBe(true);
    expect(siteTexture.wrapU).toBe(Texture.CLAMP_ADDRESSMODE);
    expect(siteTexture.wrapV).toBe(Texture.CLAMP_ADDRESSMODE);
    expect(scene.getMeshByName('ground:1,0')!.material!.name).toBe('battle-ground:mud-puddles');
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('reuses the selected ember art and relights every visible variant', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const terrain = mountBattleTerrain(
      scene,
      [0, 1, 2, 3].map((q) => ({
        q,
        r: 0,
        height: 0,
        terrain: 'fire' as const,
        blocked: false,
      })),
      false,
    );
    const embers = [0, 1, 2, 3].map(
      (q) => scene.getMeshByName(`fire-embers:${q},0`)!.material as StandardMaterial,
    );
    expect(embers[0]).toBe(embers[3]);
    expect(embers.map((material) => material.diffuseTexture?.name.split('/').pop())).toEqual([
      'fire.webp',
      'fire-stubs.webp',
      'fire-crescent.webp',
      'fire.webp',
    ]);
    terrain.setNight(true);
    for (const material of embers) expect(material.emissiveColor.r).toBeCloseTo(0.62);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
