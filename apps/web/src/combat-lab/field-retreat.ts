import type {
  CombatLabBattleConfig,
  CombatLabExits,
  CombatLabHex,
  CombatLabTile,
} from '@warwrit/protocol';
import { HEX_NEIGHBOURS } from '../renderer/hex-projection.js';

type Side = keyof CombatLabExits;
export type FieldDeployment = Pick<CombatLabBattleConfig['units'][number], 'sideId' | 'position'>;
export const retreatSides = ['human', 'opponent'] as const;

const key = ({ q, r }: CombatLabHex) => `${q},${r}`;

function walkableGround(tiles: readonly CombatLabTile[]) {
  return new Map(
    tiles
      .filter((tile) => !tile.blocked && tile.terrain !== 'fire')
      .map((tile) => [key(tile), tile]),
  );
}

function pathsToGate(walkable: ReturnType<typeof walkableGround>, gate: readonly CombatLabHex[]) {
  const queue: CombatLabTile[] = [];
  const towardGate = new Map<string, CombatLabTile | null>();
  for (const hex of gate) {
    const tile = walkable.get(key(hex));
    if (!tile) continue;
    queue.push(tile);
    towardGate.set(key(tile), null);
  }
  for (const tile of queue) {
    for (const [dq, dr] of HEX_NEIGHBOURS) {
      const neighbour = key({ q: tile.q + dq, r: tile.r + dr });
      const next = walkable.get(neighbour);
      if (!next || towardGate.has(neighbour)) continue;
      towardGate.set(neighbour, tile);
      queue.push(next);
    }
  }
  return towardGate;
}

export function hasConnectedGround(tiles: readonly CombatLabTile[], gate: CombatLabHex) {
  const walkable = walkableGround(tiles);
  return pathsToGate(walkable, [gate]).size === walkable.size;
}

/** Plan one shortest path by hex count per fighter from the named gate's unblocked cells. */
export function planRetreatRoutes(
  tiles: readonly CombatLabTile[],
  exits: CombatLabExits,
  deployment: readonly FieldDeployment[],
) {
  const walkable = walkableGround(tiles);

  function routesFor(side: Side) {
    const towardGate = pathsToGate(walkable, exits[side].hexes);

    const paths: CombatLabTile[][] = [];
    const unreachable: CombatLabHex[] = [];
    for (const { sideId, position } of deployment) {
      if (sideId !== side) continue;
      let tile: CombatLabTile | null | undefined = walkable.get(key(position));
      if (!tile || !towardGate.has(key(tile))) {
        unreachable.push(position);
        continue;
      }
      const path: CombatLabTile[] = [];
      while (tile) {
        path.push(tile);
        tile = towardGate.get(key(tile));
      }
      paths.push(path);
    }
    return { paths, unreachable };
  }

  return { human: routesFor('human'), opponent: routesFor('opponent') };
}

export type FieldRetreatRoutes = ReturnType<typeof planRetreatRoutes>;
