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
  fieldExits,
  isNewLocation,
  onSitePath,
  siteGround,
  sitePlans,
  type NewLocation,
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
const objects: Record<keyof typeof legacyLocations, readonly CombatLabObstacle[]> = {
  mill: ['cart', 'millstone', 'timber', 'millstone'],
  wood: ['birch', 'stump', 'boulder', 'birch', 'stump'],
  ford: ['boulder', 'timber', 'stump', 'boulder', 'boulder'],
  field: ['cart', 'fence', 'stump', 'fence'],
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
type Obstacle = CombatLabObstacle | 'fire';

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
  const roll = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const flipped = random() < 0.5;
  const crestQ = roll(5, 9),
    crestR = roll(4, 7);
  const skew = (random() - 0.5) * 1.35;
  const phase = random() * Math.PI * 2,
    breadth = 0.88 + random() * 0.37;
  const bankQ = roll(2, 5),
    bankR = roll(2, 4),
    farQ = roll(9, 12),
    farR = roll(6, 8);
  const pass = roll(4, 10);
  const tiles = createEmptyTiles().map((tile): CombatLabTile => {
    const q = flipped ? 14 - tile.q : tile.q;
    const r = flipped ? 10 - tile.r : tile.r;
    // Elliptical shelves overlap along a ridge, flank a sunken lane or stand apart.
    const hill = (x: number, y: number, width: number, depth: number) =>
      1 - Math.hypot((q - x + skew * (r - y)) / width, (r - y) / (depth * breadth));
    let rise: number;
    let wet: number;
    if (relief === 'ridge') {
      rise = Math.max(hill(crestQ, crestR, 5.8, 2.9), hill(crestQ - 3, crestR + 1, 3.5, 2) - 0.18);
      wet = Math.abs(r - (crestR - 3 + 0.85 * Math.sin(q / 3 + phase)));
    } else if (relief === 'hollow') {
      const lane = 4.8 + 1.3 * Math.sin(q / 4 + phase) + (skew * (q - 7)) / 4;
      rise = Math.max(hill(bankQ + 1, lane + 3.5, 7.2, 2.8), hill(farQ - 1, lane - 3.5, 6.5, 2.6));
      wet = Math.abs(r - lane);
    } else {
      rise = Math.max(hill(bankQ, bankR, 3.6, 2.8), hill(farQ, farR, 3.8, 2.7));
      wet = Math.abs(q - (7.3 + 1.3 * Math.sin(r / 3 + phase)));
    }
    if (isNewLocation(location)) return siteGround(location, tile, rise, phase);
    rise += 0.09 * Math.sin(q * 0.82 + r * 0.64 + phase);
    const height = rise >= 0.57 ? 2 : rise >= 0.02 ? 1 : 0;
    const crossing = relief === 'knolls' ? r : q;
    const muddy =
      !height && wet < (location === 'ford' ? 1.12 : 0.8) && Math.abs(crossing - pass) > 1;
    return { ...tile, height, terrain: muddy ? 'mud' : 'plain' };
  });

  const reserved = new Set(deployment.map(({ q, r }) => `${q},${r}`));
  const sites = tiles
    .map((tile, index) => ({ tile, index, order: random() }))
    .filter(
      ({ tile }) =>
        tile.q > 0 &&
        tile.q < 14 &&
        tile.r > 0 &&
        tile.r < 10 &&
        (isNewLocation(location) ? !onSitePath(location, tile, phase) : tile.terrain === 'plain') &&
        !reserved.has(`${tile.q},${tile.r}`),
    )
    .sort((a, b) => a.order - b.order);
  const recipe = { location, relief, seed };
  const exits = fieldExits(location);
  function tryPlace({ tile, index }: Site, kind: Obstacle) {
    tiles[index] =
      kind === 'fire' ? { ...tile, terrain: 'fire' } : { ...tile, blocked: true, object: kind };
    // All gate cells lie on the unobstructed perimeter.
    if (hasConnectedGround(tiles, exits.human.hexes[0]!)) return true;
    tiles[index] = tile;
    return false;
  }
  if (isNewLocation(location)) {
    placeLandmarks(location, sites, tryPlace);
    return { name: fieldTitle(recipe) + ' · ' + seed, recipe, tiles, exits };
  }
  const placed: CombatLabHex[] = [];
  const kinds: Obstacle[] = [...objects[location], 'fire'];
  for (const [i, kind] of kinds.entries()) {
    const open = sites.filter(({ tile }) => placed.every((used) => distance(used, tile) >= 2));
    const preferred = [0, 1, 0, 2, 1][i % 5];
    const candidates = open.sort(
      (a, b) => Number(b.tile.height === preferred) - Number(a.tile.height === preferred),
    );
    const site = candidates.find((candidate) => tryPlace(candidate, kind));
    if (site) placed.push(site.tile);
  }
  return { name: fieldTitle(recipe) + ' · ' + seed, recipe, tiles, exits };
}

function placeLandmarks(
  location: NewLocation,
  sites: Site[],
  tryPlace: (site: Site, kind: Obstacle) => boolean,
) {
  for (const [object, q, r] of sitePlans[location].landmarks) {
    const score = (site: Site) => distance(site.tile, { q, r }) + site.order * 1.55;
    const candidates = [...sites].sort((a, b) => score(a) - score(b));
    const site = candidates.find((candidate) => tryPlace(candidate, object));
    if (site) sites.splice(sites.indexOf(site), 1);
  }
}
