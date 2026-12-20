import type {
  CombatLabFieldRecipe,
  CombatLabHex,
  CombatLabObstacle,
  CombatLabTile,
} from '@warwrit/protocol';
import { hasConnectedGround } from './field-retreat.js';
import { fieldLaneRows, LANE_HALF_WIDTH } from './field-sites.js';

type Location = CombatLabFieldRecipe['location'];
type Ground = 'dry' | 'level' | 'bank' | 'slope';
type Choices = readonly CombatLabObstacle[];
type Group = readonly [
  q: number,
  r: number,
  ground: Ground,
  primary: Choices,
  adjacent?: Choices | 'fire',
];

// Anchors follow the painted margins. A companion needs a neighbour at the same elevation.
const groups: Record<Location, readonly Group[]> = {
  mill: [
    [1, 9, 'dry', ['foundation', 'axle'], ['truss', 'chimney', 'millstone']],
    [5, 9, 'dry', ['shelter'], 'fire'],
    [10, 3, 'level', ['cart'], ['sacks']],
  ],
  wood: [
    [2, 9, 'dry', ['birch', 'spruce', 'windfall'], ['stump', 'thorn']],
    [8, 1, 'dry', ['oak', 'alder', 'juniper'], ['briar', 'thorn']],
    [12, 8, 'dry', ['boulder', 'split-rock', 'stump']],
  ],
  ford: [
    [2, 9, 'bank', ['snag', 'logjam', 'river-rocks']],
    [7, 4, 'slope', ['slate', 'ledge', 'rockfall'], ['split-rock', 'boulder']],
    [9, 4, 'bank', ['river-rocks', 'crown', 'willow']],
    [12, 8, 'dry', ['split-rock', 'boulder']],
  ],
  field: [
    [2, 1, 'dry', ['hedge', 'fence'], ['thorn', 'briar']],
    [4, 9, 'dry', ['rick', 'cairn']],
    [11, 10, 'dry', ['cairn', 'briar'], ['fence', 'hedge']],
  ],
  gat: [
    [1, 8, 'bank', ['piles'], ['skiff', 'revetment']],
    [6, 2, 'bank', ['reeds', 'snag', 'willow']],
    [11, 9, 'bank', ['alder', 'logjam', 'crown']],
  ],
  chapel: [
    [1, 10, 'dry', ['wall'], ['breach', 'pier']],
    [12, 4, 'dry', ['briar', 'thorn'], ['juniper', 'boulder']],
    [2, 0, 'dry', ['hedge', 'fence'], ['thorn', 'briar']],
  ],
  bridge: [
    [2, 9, 'bank', ['footing'], ['revetment', 'river-rocks']],
    [5, 9, 'bank', ['snag', 'logjam', 'crown']],
    [11, 2, 'slope', ['ledge', 'rockfall', 'slate']],
  ],
  willows: [
    [3, 6, 'bank', ['willow', 'alder'], ['reeds', 'crown']],
    [8, 3, 'bank', ['logjam', 'snag', 'river-rocks']],
    [11, 9, 'bank', ['willow', 'reeds', 'clay']],
    [12, 3, 'dry', ['boulder', 'split-rock']],
  ],
  spring: [
    [3, 7, 'slope', ['roots', 'rockfall', 'ledge']],
    [7, 4, 'bank', ['willow', 'alder', 'river-rocks']],
    [3, 1, 'dry', ['juniper', 'briar', 'thorn']],
    [11, 9, 'dry', ['birch', 'spruce', 'oak'], ['stump', 'juniper']],
  ],
  granary: [
    [2, 8, 'dry', ['sacks'], ['sacks']],
    [8, 5, 'dry', ['cart']],
    [11, 9, 'dry', ['rick', 'cairn', 'hedge']],
  ],
  fold: [
    [4, 4, 'dry', ['hurdle'], ['pen', 'hurdle']],
    [9, 8, 'dry', ['hurdle'], ['pen', 'hurdle']],
    [6, 10, 'dry', ['manger', 'rick']],
  ],
  camp: [
    [2, 10, 'dry', ['shelter'], ['oven', 'hearth']],
    [7, 6, 'dry', ['oak', 'boulder', 'juniper']],
    [11, 1, 'dry', ['windfall', 'spruce', 'stump']],
  ],
};

export const hexDistance = (a: CombatLabHex, b: CombatLabHex) =>
  Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));

type Site = { tile: CombatLabTile; index: number; order: number };

export function placeFieldObstacles(
  tiles: CombatLabTile[],
  location: Location,
  deployment: readonly CombatLabHex[],
  gate: CombatLabHex,
  random: () => number,
) {
  const reserved = new Set(deployment.map(({ q, r }) => `${q},${r}`));
  const sites = tiles
    .map((tile, index) => ({ tile, index, order: random() }))
    .filter(
      ({ tile }) =>
        tile.q > 0 &&
        tile.q < 14 &&
        !reserved.has(`${tile.q},${tile.r}`) &&
        fieldLaneRows(location, tile.q).every((row) => Math.abs(tile.r - row) > LANE_HALF_WIDTH),
    );

  function suitable(tile: CombatLabTile, ground: Ground) {
    if (ground === 'bank')
      return (
        tile.height === 0 && tiles.some((t) => t.terrain === 'mud' && hexDistance(tile, t) <= 1)
      );
    if (tile.terrain !== 'plain') return false;
    if (ground === 'level') return tile.height === 0;
    if (ground === 'slope')
      return tiles.some((t) => t.height !== tile.height && hexDistance(tile, t) === 1);
    return tile.height < 2;
  }

  function place(
    anchor: CombatLabHex,
    ground: Ground,
    choices: Choices | 'fire',
    neighbour?: CombatLabTile,
  ) {
    const kind = choices === 'fire' ? 'fire' : choices[Math.floor(random() * choices.length)]!;
    const score = ({ tile, order }: Site) => hexDistance(tile, anchor) + order * 1.65;
    const candidates = sites
      .filter(
        ({ tile, index }) =>
          !tiles[index]!.blocked &&
          tiles[index]!.terrain !== 'fire' &&
          hexDistance(tile, anchor) <= 2 &&
          (!neighbour ||
            (tile.height === neighbour.height && hexDistance(tile, neighbour) === 1)) &&
          suitable(tile, ground),
      )
      .sort((a, b) => score(a) - score(b));
    for (const { tile, index } of candidates) {
      tiles[index] =
        kind === 'fire' ? { ...tile, terrain: 'fire' } : { ...tile, blocked: true, object: kind };
      if (hasConnectedGround(tiles, gate)) return tile;
      tiles[index] = tile;
    }
    return undefined;
  }

  for (const [q, r, ground, primary, adjacent] of groups[location]) {
    const anchor = { q, r };
    const placed = place(anchor, ground, primary);
    if (!placed) continue;
    if (adjacent) place(anchor, ground, adjacent, placed);
  }
}

// Older maps used stacked beams and mill debris as generic blockers. Only
// substitute their art, leaving the saved tile and movement rules untouched.
const millOnly = new Set<CombatLabObstacle>([
  'millstone',
  'foundation',
  'axle',
  'truss',
  'chimney',
]);

export function fieldObstacle(
  tile: CombatLabTile,
  location?: Location,
): Exclude<CombatLabObstacle, 'timber'> {
  if (tile.object === 'timber' && location === 'mill') return 'truss';
  if (
    tile.object &&
    tile.object !== 'timber' &&
    !(location && location !== 'mill' && millOnly.has(tile.object))
  )
    return tile.object;
  if (location === 'fold' && tile.blocked && tile.object === undefined) return 'hurdle';
  const wet = tile.terrain === 'mud';
  switch (location) {
    case 'wood':
      return wet ? 'alder' : 'windfall';
    case 'gat':
    case 'willows':
      return wet ? 'reeds' : 'willow';
    case 'bridge':
    case 'ford':
      return wet ? 'snag' : 'river-rocks';
    case 'spring':
      return wet ? 'alder' : 'roots';
    case 'field':
    case 'fold':
    case 'granary':
    case 'chapel':
      return 'briar';
    case 'camp':
      return 'stump';
    case 'mill':
      return 'foundation';
    default:
      return 'boulder';
  }
}
