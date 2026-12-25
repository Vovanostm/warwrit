import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { CombatLabHex } from '@warwrit/protocol';
import { BATTLE_HEIGHT_STEP, HEX_RADIUS, hexToWorld } from './hex-projection.js';

type TerrainTile = CombatLabHex & { readonly height: number };
export interface BattleTerrainLayout {
  readonly spacing?: number;
  readonly heightStep?: number;
}
export interface BattleTerrainCell {
  readonly centre: Vector3;
  readonly corners: readonly Vector3[];
  readonly cornerNormals: readonly Vector3[];
}
const cornerKey = (point: Vector3) => `${Math.round(point.x * 1e6)},${Math.round(point.z * 1e6)}`;

// A fully shared corner belongs to three non-collinear centres in the hex lattice.
function normalThroughCentres(centres: readonly Vector3[]): Vector3 {
  const [a, b, c] = centres;
  if (!a || !b || !c) return Vector3.Up();
  const normal = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize();
  return normal.y < 0 ? normal.scaleInPlace(-1) : normal;
}

/** Shared corners join the earth; canonical cell centres retain their exact height. */
export function createBattleTerrain(
  tiles: readonly TerrainTile[],
  layout: BattleTerrainLayout = { spacing: 1, heightStep: BATTLE_HEIGHT_STEP },
) {
  const spacing = layout.spacing ?? 1;
  const heightStep = layout.heightStep ?? BATTLE_HEIGHT_STEP;
  const cells = new Map<
    string,
    { centre: Vector3; corners: Vector3[]; cornerNormals: Vector3[] }
  >();
  const shared = new Map<string, { sum: number; centres: Vector3[] }>();
  for (const tile of tiles) {
    const { x, z } = hexToWorld(tile.q, tile.r, spacing);
    const centre = new Vector3(x, tile.height * heightStep, z);
    const corners = Array.from({ length: 6 }, (_, i) => {
      const angle = Math.PI / 6 + (i * Math.PI) / 3;
      const point = new Vector3(
        x + Math.cos(angle) * HEX_RADIUS * spacing,
        0,
        z + Math.sin(angle) * HEX_RADIUS * spacing,
      );
      const key = cornerKey(point),
        value = shared.get(key) ?? { sum: 0, centres: [] };
      value.sum += centre.y;
      value.centres.push(centre);
      shared.set(key, value);
      return point;
    });
    cells.set(`${tile.q},${tile.r}`, {
      centre,
      corners,
      cornerNormals: [],
    });
  }
  for (const cell of cells.values()) {
    for (const corner of cell.corners) {
      const value = shared.get(cornerKey(corner))!;
      // Fade the finite board into the underlying painting at its perimeter.
      corner.y = value.centres.length === 3 ? value.sum / 3 : 0;
      cell.cornerNormals.push(normalThroughCentres(value.centres));
    }
  }
  return cells;
}

/** A small level foot area joins shared corner heights with continuous earth slopes. */
export function createBattleSurface(
  name: string,
  cell: BattleTerrainCell,
  scene: Scene,
  offset = 0,
) {
  const radius = Math.max(
    ...cell.corners.map((corner) => Math.hypot(corner.x - cell.centre.x, corner.z - cell.centre.z)),
  );
  const positions = [0, 0, 0];
  const radii = cell.corners.map((_, index) => {
    const phase = index * 2.399 + cell.centre.x * 0.73 + cell.centre.z * 1.17;
    const top = 0.6 + 0.055 * Math.sin(phase);
    return { top, middle: top + (0.88 - top) * 0.58 };
  });
  for (const [index, corner] of cell.corners.entries()) {
    positions.push(
      (corner.x - cell.centre.x) * radii[index]!.top,
      0,
      (corner.z - cell.centre.z) * radii[index]!.top,
    );
  }
  for (const [index, corner] of cell.corners.entries()) {
    const { top, middle } = radii[index]!;
    const t = (middle - top) / (1 - top);
    const easedHeight = t * t * (3 - 2 * t);
    positions.push(
      (corner.x - cell.centre.x) * middle,
      (corner.y - cell.centre.y) * easedHeight,
      (corner.z - cell.centre.z) * middle,
    );
  }
  for (const corner of cell.corners) {
    positions.push(corner.x - cell.centre.x, corner.y - cell.centre.y, corner.z - cell.centre.z);
  }
  const indices: number[] = [];
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    const topCurrent = i + 1;
    const topNext = next + 1;
    const middleCurrent = i + 7;
    const middleNext = next + 7;
    const edgeCurrent = i + 13;
    const edgeNext = next + 13;
    indices.push(
      0,
      topCurrent,
      topNext,
      topCurrent,
      middleCurrent,
      topNext,
      topNext,
      middleCurrent,
      middleNext,
      middleCurrent,
      edgeCurrent,
      middleNext,
      middleNext,
      edgeCurrent,
      edgeNext,
    );
  }
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.uvs = Array.from({ length: positions.length / 3 }, (_, i) => [
    positions[i * 3]! / (2 * radius) + 0.5,
    positions[i * 3 + 2]! / (2 * radius) + 0.5,
  ]).flat();
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  for (const [index, normal] of cell.cornerNormals.entries()) {
    normal.toArray(data.normals, (index + 13) * 3);
    // A raised centre can meet y=0 only at the map perimeter. Its apron skirt
    // should fade into the painting without suggesting a playable cliff.
    if (cell.centre.y > 0 && cell.corners[index]!.y === 0) {
      normal.toArray(data.normals, (index + 7) * 3);
      normal.toArray(data.normals, (index + 1) * 3);
    }
  }
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.position.copyFrom(cell.centre);
  mesh.position.y += offset;
  mesh.computeWorldMatrix(true);
  return mesh;
}
