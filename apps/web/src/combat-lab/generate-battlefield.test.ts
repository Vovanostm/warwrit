import { describe, expect, it } from 'vitest';
import { hexDistance } from '@warwrit/game-core';
import { planRetreatRoutes } from './field-retreat.js';
import { fieldCatalogue, generateBattlefield } from './generate-battlefield.js';
import { createEmptyTiles, paintBattleTile, validateMapDraft } from './editor-model.js';
import { sitePlans, type NewLocation } from './field-sites.js';

describe('battlefield generation', () => {
  it('keeps the original folios and gives each new place its own terrain for the same seed', () => {
    fieldCatalogue.slice(0, 120).forEach(({ seed, location, relief }, i) => {
      expect([seed, location, relief]).toEqual([
        i + 1,
        ['mill', 'wood', 'ford', 'field'][i % 4],
        ['ridge', 'hollow', 'knolls'][i % 3],
      ]);
    });
    const locations = Object.keys(sitePlans) as NewLocation[];
    const maps = locations.map((location) => generateBattlefield(418, [], location, 'ridge'));
    expect(new Set(maps.map((m) => m.tiles.map((t) => t.height).join(''))).size).toBe(
      locations.length,
    );
    for (const map of maps) {
      for (const cell of [...map.exits!.human.hexes, ...map.exits!.opponent.hexes]) {
        expect(map.tiles.find((t) => t.q === cell.q && t.r === cell.r)).toMatchObject({
          height: 0,
          terrain: 'plain',
          blocked: false,
        });
      }
    }
  });
  it('reproduces the layout and objects from the number and deployment', () => {
    const map = generateBattlefield(418, []);
    expect(generateBattlefield(418, [])).toEqual(map);
    expect(generateBattlefield(419, []).tiles).not.toEqual(map.tiles);
    const occupied = map.tiles.filter((tile) => tile.blocked || tile.terrain === 'fire');
    const moved = generateBattlefield(418, occupied);
    for (const hex of occupied) {
      const tile = moved.tiles.find((t) => t.q === hex.q && t.r === hex.r);
      expect(tile).toMatchObject({ height: hex.height, blocked: false, terrain: 'plain' });
    }
    for (const seed of [-1, 1.5, NaN, 2 ** 32]) {
      expect(() => generateBattlefield(seed, [])).toThrow(RangeError);
    }
  });

  it('exports all levels, the crossing and field objects, and keeps both exits open', () => {
    for (const seed of [
      0,
      1,
      418,
      0xffff_ffff,
      ...Array.from({ length: 32 }, (_, i) => i * 37031987),
    ]) {
      const map = generateBattlefield(seed, []);
      expect(validateMapDraft(JSON.parse(JSON.stringify({ version: 1, ...map })))).toEqual([]);
      expect(new Set(map.tiles.map((tile) => tile.height))).toEqual(new Set([0, 1, 2]));
      expect(new Set(map.tiles.map((tile) => tile.terrain))).toEqual(
        new Set(['plain', 'mud', 'fire']),
      );
      expect(new Set(map.tiles.filter((tile) => tile.blocked).map((tile) => tile.object))).toEqual(
        new Set(['cart', 'millstone', 'timber']),
      );
      expect(map.tiles.some((tile) => (tile.q === 0 || tile.q === 14) && tile.blocked)).toBe(false);
    }
  });

  it('gives every catalogue entry distinct playable ground and retains its recipe on export', () => {
    const elevations = new Set<string>();
    const deployment = [
      { sideId: 'human', position: { q: 3, r: 5 } },
      { sideId: 'opponent', position: { q: 11, r: 7 } },
    ] as const;
    const reserved = deployment.map(({ position }) => position);
    for (const { seed, location, relief } of fieldCatalogue) {
      const map = generateBattlefield(seed, reserved, location, relief);
      elevations.add(map.tiles.map((tile) => tile.height).join(''));
      expect(map.tiles).toHaveLength(165);
      expect(new Set(map.tiles.map((tile) => tile.height))).toEqual(new Set([0, 1, 2]));
      expect(
        map.tiles
          .filter((tile) => tile.blocked || tile.terrain === 'fire')
          .every(
            (t) => t.q !== 0 && t.q !== 14 && reserved.every((p) => p.q !== t.q || p.r !== t.r),
          ),
      ).toBe(true);
      expect(validateMapDraft({ version: 1, ...map })).toEqual([]);
      expect(generateBattlefield(seed, reserved, location, relief)).toEqual(map);
      const routes = planRetreatRoutes(map.tiles, map.exits!, deployment);
      for (const { sideId, position } of deployment) {
        const { paths, unreachable } = routes[sideId];
        expect(unreachable).toEqual([]);
        const path = paths[0]!;
        expect(path[0]).toMatchObject(position);
        expect(map.exits![sideId].hexes).toContainEqual({
          q: path.at(-1)!.q,
          r: path.at(-1)!.r,
        });
        expect(
          path.every(
            (tile, i) =>
              !tile.blocked &&
              tile.terrain !== 'fire' &&
              (!i || hexDistance(tile, path[i - 1]!) === 1),
          ),
        ).toBe(true);
      }
    }
    expect(elevations.size).toBe(fieldCatalogue.length);
    expect(elevations.size).toBeGreaterThanOrEqual(100);
  });

  it('reports a fighter with no path around fire and obstacles in the edited draft', () => {
    const deployment = [
      { sideId: 'human', position: { q: 3, r: 5 } },
      { sideId: 'opponent', position: { q: 14, r: 5 } },
    ] as const;
    const map = generateBattlefield(
      121,
      deployment.map(({ position }) => position),
      'gat',
    );
    const edited = map.tiles.map((tile) =>
      hexDistance(tile, deployment[0].position) === 1
        ? tile.q === 2
          ? { ...tile, terrain: 'fire' as const }
          : { ...tile, blocked: true }
        : tile,
    );
    const routes = planRetreatRoutes(edited, map.exits!, deployment);
    expect(routes.human).toEqual({ paths: [], unreachable: [deployment[0].position] });
    expect(routes.opponent.unreachable).toEqual([]);
    expect(routes.opponent.paths).toEqual([[expect.objectContaining(deployment[1].position)]]);
  });

  it('leaves an escape when the only open obstacle sites surround a deployment cell', () => {
    const position = { q: 2, r: 2 };
    const reserved = createEmptyTiles().filter((tile) => hexDistance(tile, position) !== 1);
    const map = generateBattlefield(222, reserved, 'fold');
    expect(map.tiles.filter((tile) => tile.object === 'hurdle')).toHaveLength(5);
    const routes = planRetreatRoutes(map.tiles, map.exits!, [{ sideId: 'human', position }]);
    expect(routes.human.unreachable).toEqual([]);
    expect(routes.human.paths[0]?.[0]).toMatchObject(position);
    expect(map.tiles.every((tile) => !tile.blocked || hexDistance(tile, position) === 1)).toBe(
      true,
    );
  });

  it('removes the object when its hex is cleared and rejects inconsistent imported objects', () => {
    const map = generateBattlefield(418, []);
    const cart = map.tiles.find((tile) => tile.object === 'cart')!;
    const cleared = paintBattleTile(map.tiles, cart, { blocked: false });
    expect(cleared.find((tile) => tile.q === cart.q && tile.r === cart.r)).not.toHaveProperty(
      'object',
    );
    for (const bad of [
      { ...cart, object: 'wheelhouse' },
      { ...cart, blocked: false },
    ]) {
      expect(
        validateMapDraft({
          version: 1,
          ...map,
          tiles: map.tiles.map((tile) => (tile === cart ? bad : tile)),
        }),
      ).not.toEqual([]);
    }
  });
});
