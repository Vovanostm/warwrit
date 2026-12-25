import { createHexagon } from '../combat/hex.js';
import type { CombatMap, CombatTile, Hex } from '../combat/types.js';
import { FIRST_HUNT_COMBAT_MAP } from './population.js';

const hexes = Object.freeze(createHexagon(3).map((hex) => Object.freeze(hex)));

function tiles(
  mapHexes: readonly Hex[],
  features: readonly (CombatTile & { readonly terrain: 'plain' | 'mud' })[],
): readonly CombatTile[] {
  const featuresByHex = new Map(features.map((tile) => [`${tile.q},${tile.r}`, tile]));
  return Object.freeze(
    mapHexes.map((hex) =>
      Object.freeze(
        featuresByHex.get(`${hex.q},${hex.r}`) ?? {
          ...hex,
          height: 0 as const,
          terrain: 'plain' as const,
        },
      ),
    ),
  );
}

function battlefield(
  blocked: readonly Hex[],
  features: readonly (CombatTile & { readonly terrain: 'plain' | 'mud' })[],
): CombatMap {
  return Object.freeze({
    hexes,
    blocked: Object.freeze(blocked.map((hex) => Object.freeze({ ...hex }))),
    tiles: tiles(hexes, features),
  });
}

/** Immutable authored map data for terrain content version 1. */
export const HUNT_BATTLEFIELD_MAPS_V1 = Object.freeze({
  raiderStandard: battlefield(FIRST_HUNT_COMBAT_MAP.blocked, [
    { q: -1, r: 0, height: 1, terrain: 'plain' },
    { q: 0, r: -1, height: 2, terrain: 'plain' },
    { q: 0, r: 1, height: 1, terrain: 'plain' },
    { q: 1, r: -1, height: 1, terrain: 'plain' },
    { q: -2, r: 0, height: 0, terrain: 'mud' },
  ]),
  wolfTrail: battlefield(
    [{ q: 1, r: 1 }],
    [
      { q: -1, r: -1, height: 1, terrain: 'plain' },
      { q: 0, r: -1, height: 2, terrain: 'plain' },
      { q: 1, r: -2, height: 1, terrain: 'plain' },
      { q: -2, r: 1, height: 1, terrain: 'plain' },
      { q: -1, r: 1, height: 0, terrain: 'mud' },
      { q: 0, r: 2, height: 0, terrain: 'mud' },
    ],
  ),
  notOnePack: battlefield(
    [{ q: 1, r: 1 }],
    [
      { q: -1, r: 0, height: 1, terrain: 'plain' },
      { q: 0, r: 0, height: 2, terrain: 'plain' },
      { q: 1, r: 0, height: 1, terrain: 'plain' },
      { q: -2, r: -1, height: 1, terrain: 'plain' },
      { q: 0, r: -2, height: 0, terrain: 'mud' },
    ],
  ),
  whoseWolves: battlefield(
    [{ q: 1, r: 1 }],
    [
      { q: -1, r: -2, height: 1, terrain: 'plain' },
      { q: 0, r: -2, height: 2, terrain: 'plain' },
      { q: 1, r: -2, height: 1, terrain: 'plain' },
      { q: -1, r: 1, height: 1, terrain: 'plain' },
      { q: 0, r: 1, height: 0, terrain: 'mud' },
      { q: 1, r: 0, height: 0, terrain: 'mud' },
    ],
  ),
  millBeast: battlefield(FIRST_HUNT_COMBAT_MAP.blocked, [
    { q: -1, r: -1, height: 1, terrain: 'plain' },
    { q: 0, r: -1, height: 2, terrain: 'plain' },
    { q: 1, r: -1, height: 1, terrain: 'plain' },
    { q: -1, r: 1, height: 1, terrain: 'plain' },
    { q: 1, r: 1, height: 1, terrain: 'plain' },
    { q: -2, r: 0, height: 0, terrain: 'mud' },
    { q: 2, r: 0, height: 0, terrain: 'mud' },
  ]),
  // The track stays level. The archer covers it from the wooded shoulder.
  tollPost: battlefield(
    [{ q: 0, r: 1 }],
    [
      { q: 0, r: -2, height: 1, terrain: 'plain' },
      { q: 1, r: -2, height: 2, terrain: 'plain' },
      { q: 2, r: -2, height: 1, terrain: 'plain' },
      { q: 1, r: -1, height: 1, terrain: 'plain' },
    ],
  ),
  // One dry approach along the bank, one slower approach through the shallows.
  riverCamp: battlefield(
    [{ q: 0, r: 0 }],
    [
      { q: -1, r: -2, height: 2, terrain: 'plain' },
      { q: -1, r: -1, height: 1, terrain: 'plain' },
      { q: 0, r: -3, height: 2, terrain: 'plain' },
      { q: 0, r: -2, height: 1, terrain: 'plain' },
      { q: 1, r: -3, height: 1, terrain: 'plain' },
      { q: 0, r: 1, height: 0, terrain: 'mud' },
      { q: 0, r: 2, height: 0, terrain: 'mud' },
      { q: 1, r: 2, height: 0, terrain: 'mud' },
    ],
  ),
  // A raised lip above the landing. The level centre is a shorter crossing than the silt.
  raidCamp: battlefield(
    [{ q: 1, r: -1 }],
    [
      { q: -1, r: -2, height: 1, terrain: 'plain' },
      { q: 0, r: -3, height: 2, terrain: 'plain' },
      { q: 0, r: -2, height: 1, terrain: 'plain' },
      { q: 1, r: -3, height: 2, terrain: 'plain' },
      { q: 1, r: -2, height: 1, terrain: 'plain' },
      { q: 2, r: -3, height: 1, terrain: 'plain' },
      { q: -1, r: 3, height: 0, terrain: 'mud' },
      { q: 0, r: 2, height: 0, terrain: 'mud' },
      { q: 0, r: 3, height: 0, terrain: 'mud' },
    ],
  ),
  // A central gap between two stretches of enclosure, exposed on both ends.
  sheepfold: battlefield(
    [
      { q: 0, r: -2 },
      { q: 0, r: 1 },
    ],
    [
      { q: -1, r: 2, height: 1, terrain: 'plain' },
      { q: -1, r: 3, height: 2, terrain: 'plain' },
      { q: 0, r: 3, height: 1, terrain: 'plain' },
      { q: 0, r: 0, height: 0, terrain: 'mud' },
    ],
  ),
});
