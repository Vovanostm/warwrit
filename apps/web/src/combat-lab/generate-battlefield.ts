import {
  COMBAT_LAB_LOCATIONS,
  COMBAT_LAB_RELIEFS,
  type CombatLabBattleConfig,
  type CombatLabFieldRecipe,
  type CombatLabHex,
  type CombatLabObstacle,
  type CombatLabTile,
} from '@warwrit/protocol';
import { createEmptyTiles } from './editor-model.js';
import { hasConnectedGround } from './field-retreat.js';
import {
  fieldLaneRows,
  LANE_HALF_WIDTH,
  fieldExits,
  isNewLocation,
  sitePlans,
} from './field-sites.js';

const legacyLocations = {
  mill: 'Старая мельница',
  wood: 'Березняк',
  ford: 'Каменный Брод',
  field: 'Северный Двор',
} as const;
export const fieldLocations = Object.fromEntries(
  COMBAT_LAB_LOCATIONS.map((id) => [
    id,
    isNewLocation(id) ? sitePlans[id].name : legacyLocations[id],
  ]),
) as Record<CombatLabFieldRecipe['location'], string>;
export const fieldReliefs = { ridge: 'Гряда', hollow: 'Ложбина', knolls: 'Две высоты' } as const;

const fieldNames = {
  mill: {
    ridge: 'Над мельничным двором',
    hollow: 'Старая мельничная канава',
    knolls: 'У каменных оснований',
  },
  wood: { ridge: 'Берёзовая гряда', hollow: 'Лесной овраг', knolls: 'Холмы за просекой' },
  ford: {
    ridge: 'Высокий берег Мутни',
    hollow: 'Спуск к переправе',
    knolls: 'Каменные гряды у брода',
  },
  field: {
    ridge: 'Поле над дорогой',
    hollow: 'Ложбина у дороги',
    knolls: 'Холмы над жнивьём',
  },
} as const;
const legacyLandmarks: Record<
  keyof typeof legacyLocations,
  readonly (readonly [CombatLabObstacle, number, number])[]
> = {
  mill: [
    ['millstone', 2, 9],
    ['timber', 4, 9],
    ['cart', 9, 3],
  ],
  wood: [
    ['birch', 3, 9],
    ['stump', 4, 9],
    ['boulder', 5, 8],
    ['birch', 10, 1],
    ['stump', 11, 2],
  ],
  ford: [
    ['birch', 2, 9],
    ['stump', 3, 10],
    ['boulder', 7, 3],
    ['boulder', 9, 2],
  ],
  field: [
    ['cart', 3, 1],
    ['fence', 4, 2],
    ['stump', 10, 9],
    ['fence', 11, 8],
  ],
};

// Map numbers are permanent links and bookmark IDs. Preserve the original edition.
const originalOrder = ['mill', 'wood', 'ford', 'field'] as const;
const secondEditionOrder = [
  'gat',
  'chapel',
  'bridge',
  'willows',
  'spring',
  'granary',
  'fold',
  'camp',
] as const;
function edition(
  locations: readonly CombatLabFieldRecipe['location'][],
  variants: number,
  offset: number,
) {
  return Array.from(
    { length: locations.length * COMBAT_LAB_RELIEFS.length * variants },
    (_, i) => ({
      location: locations[i % locations.length]!,
      relief: COMBAT_LAB_RELIEFS[i % COMBAT_LAB_RELIEFS.length]!,
      seed: offset + i + 1,
    }),
  );
}
const originalFields = edition(originalOrder, 10, 0);
const newFields = edition(secondEditionOrder, 5, originalFields.length);
export const fieldCatalogue: readonly CombatLabFieldRecipe[] = [...originalFields, ...newFields];
export const fieldLibrary = [...newFields, ...originalFields];

export function fieldTitle(recipe: CombatLabFieldRecipe) {
  return (
    isNewLocation(recipe.location) ? sitePlans[recipe.location].titles : fieldNames[recipe.location]
  )[recipe.relief];
}

const distance = (a: CombatLabHex, b: CombatLabHex) =>
  Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));

type Site = { tile: CombatLabTile; index: number; order: number };
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function laneDistance(tile: CombatLabHex, lanes: readonly number[]) {
  return Math.min(...lanes.map((row) => Math.abs(tile.r - row)));
}

function reliefAt(
  tile: CombatLabHex,
  location: CombatLabFieldRecipe['location'],
  relief: CombatLabFieldRecipe['relief'],
  lanes: readonly number[],
  variation: {
    readonly phase: number;
    readonly amplitude: number;
    readonly side: number;
    readonly crestQ: number;
    readonly spread: number;
  },
) {
  const { q, r } = tile;
  const lane = lanes.reduce((nearest, candidate) =>
    Math.abs(r - candidate) < Math.abs(r - nearest) ? candidate : nearest,
  );
  const offset = r - lane;
  const { amplitude, phase, side, crestQ, spread } = variation;
  let rise = 0;

  if (relief === 'ridge') {
    const crest = lane + side * (2.9 + 0.28 * Math.sin(q * 0.31 + phase));
    const along = clamp01(1 - Math.abs(q - crestQ) / (6.4 + spread));
    const across = clamp01(1 - Math.abs(r - crest) / 2.6);
    rise = amplitude * along * across;
  } else if (relief === 'hollow') {
    const shoulderOffset = Math.abs(offset - 0.4 * Math.sin(q * 0.43 + phase));
    const shoulder = clamp01((shoulderOffset - LANE_HALF_WIDTH) / (3.4 + spread * 0.25));
    const along = 0.62 + 0.38 * clamp01(1 - Math.abs(q - 7 + Math.sin(phase) * 1.4) / 9);
    rise = amplitude * shoulder * along;
  } else {
    // Two distinct crowns. Keep the centre of each on the board, even on a bend.
    for (const centreQ of [3.8 + (crestQ - 7) * 0.46, 10.2 + Math.sin(phase) * 0.8]) {
      const centres = fieldLaneRows(location, centreQ);
      const preferred = centreQ < 7 ? side : -side;
      const gap = 3.1 + 0.38 * Math.cos(phase + centreQ);
      const low = centres[0]! - gap,
        high = centres.at(-1)! + gap;
      const centreR = Math.max(
        0,
        Math.min(10, (preferred < 0 && low >= 0.4) || high > 9.6 ? low : high),
      );
      const widthQ = 2.7 + spread * 0.34;
      const widthR = 2.2 + 0.31 * Math.sin(phase + centreQ);
      const mound = clamp01(1 - Math.hypot((q - centreQ) / widthQ, (r - centreR) / widthR));
      rise = Math.max(rise, amplitude * mound);
    }
  }

  const height = rise >= 0.68 ? 2 : rise >= 0.2 ? 1 : 0;
  const wetCentre = lane - side * (2.1 + Math.sin(q * 0.42 + phase));
  const wetFlank = (() => {
    switch (location) {
      case 'mill':
        return Math.abs(r - (lane - 1.9)) <= 0.8;
      case 'wood':
        return (
          Math.abs(offset) > 1.4 &&
          Math.abs(offset) < 3.8 &&
          Math.sin(q * 0.55 + r * 0.7 + phase) > 0.25
        );
      case 'ford':
        return Math.abs(r - wetCentre) <= 0.85;
      case 'field':
        return Math.abs(offset + 2.4) < 0.78 && q < 7;
      case 'gat':
        return Math.abs(offset) < 4.2 || Math.cos(q * 0.5 + phase) > 0.25;
      case 'chapel':
        return Math.abs(r - 1.5) < 0.8 && q > 7;
      case 'bridge':
        return r > lane + 1 || (r < 2 && q < 6);
      case 'willows':
        return Math.abs(Math.abs(offset) - 2.5) < 1.5;
      case 'spring':
        return Math.abs(offset + 1.45) < 0.95;
      case 'granary':
        return Math.abs(offset - 1.8) < 0.55 || Math.abs(offset + 1.7) < 0.55;
      case 'fold':
        return Math.abs(q - 7 + (r - 5) * 0.55) < 1.45;
      case 'camp':
        return r < 2.2 && q > 7;
    }
  })();
  const lowWetFlank = height === 0 && wetFlank;
  return {
    height: height as 0 | 1 | 2,
    terrain: lowWetFlank ? ('mud' as const) : ('plain' as const),
  };
}

/** A separate random stream keeps terrain generation independent of combat rolls. */
export function generateBattlefield(
  seed: number,
  deployment: readonly CombatLabHex[],
  location: CombatLabFieldRecipe['location'] = 'mill',
  relief: CombatLabFieldRecipe['relief'] = 'ridge',
): CombatLabBattleConfig['map'] {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) {
    throw new RangeError('Введите целое число от 0 до 4294967295.');
  }
  let state = seed;
  function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 0x1_0000_0000;
  }
  const phase = random() * Math.PI * 2;
  const variation = {
    phase,
    amplitude: 1.12 + random() * 0.2,
    side: random() < 0.5 ? -1 : 1,
    crestQ: 5.2 + random() * 3.6,
    spread: 0.7 + random() * 1.1,
  };
  const exits = fieldExits(location);
  const tiles = createEmptyTiles().map((tile): CombatLabTile => {
    const lanes = fieldLaneRows(location, tile.q);
    if (laneDistance(tile, lanes) <= LANE_HALF_WIDTH)
      return { ...tile, height: 0, terrain: 'plain' };
    return { ...tile, ...reliefAt(tile, location, relief, lanes, variation) };
  });

  const reserved = new Set(deployment.map(({ q, r }) => `${q},${r}`));
  const sites = tiles
    .map((tile, index) => ({ tile, index, order: random() }))
    .filter(
      ({ tile }) =>
        tile.q > 0 &&
        tile.q < 14 &&
        laneDistance(tile, fieldLaneRows(location, tile.q)) > LANE_HALF_WIDTH &&
        tile.terrain === 'plain' &&
        !reserved.has(`${tile.q},${tile.r}`),
    );
  const recipe = { location, relief, seed };
  function tryPlace({ tile, index }: Site, kind: CombatLabObstacle) {
    tiles[index] = { ...tile, blocked: true, object: kind };
    // All gate cells lie on the unobstructed perimeter.
    if (hasConnectedGround(tiles, exits.human.hexes[0]!)) return true;
    tiles[index] = tile;
    return false;
  }
  const landmarks = isNewLocation(location)
    ? sitePlans[location].landmarks
    : legacyLandmarks[location];
  for (const [object, q, r] of landmarks) {
    const score = (site: Site) => distance(site.tile, { q, r }) + site.order * 1.1;
    sites.sort((a, b) => score(a) - score(b));
    const index = sites.findIndex((site) => tryPlace(site, object));
    if (index >= 0) sites.splice(index, 1);
  }
  if (location === 'mill') placeMillHearth(tiles, reserved, exits);
  return { name: fieldTitle(recipe) + ' · ' + seed, recipe, tiles, exits };
}

function placeMillHearth(
  tiles: CombatLabTile[],
  reserved: ReadonlySet<string>,
  exits: NonNullable<CombatLabBattleConfig['map']['exits']>,
) {
  const timber = tiles.find((tile) => tile.object === 'timber');
  if (!timber) return;
  const candidates = tiles
    .map((tile, index) => ({ tile, index }))
    .filter(
      ({ tile }) =>
        distance(tile, timber) === 1 &&
        tile.q > 0 &&
        tile.q < 14 &&
        tile.terrain === 'plain' &&
        !tile.blocked &&
        !reserved.has(`${tile.q},${tile.r}`) &&
        laneDistance(tile, fieldLaneRows('mill', tile.q)) > LANE_HALF_WIDTH,
    )
    .sort(
      (a, b) =>
        Number(a.tile.height !== 0) - Number(b.tile.height !== 0) ||
        distance(a.tile, { q: 6, r: 8 }) - distance(b.tile, { q: 6, r: 8 }) ||
        a.tile.q - b.tile.q ||
        a.tile.r - b.tile.r,
    );
  for (const { tile, index } of candidates) {
    tiles[index] = { ...tile, terrain: 'fire' };
    if (hasConnectedGround(tiles, exits.human.hexes[0]!)) return;
    tiles[index] = tile;
  }
}
