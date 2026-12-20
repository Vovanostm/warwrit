import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { CombatLabHex } from '@warwrit/protocol';
import { createBattleSurface, type BattleTerrainCell } from './battle-terrain.js';

type GridTile = CombatLabHex & { readonly height: number };
export interface BattleCellStyle {
  readonly fill: Material | null;
  readonly border: Color3 | null;
  readonly priority: number;
  readonly hatch?: boolean;
}

function createMovementHatch(cellKey: string, fill: Mesh) {
  const hatch = fill.clone(`cell-hatch:${cellKey}`)!;
  hatch.position.y += 0.013;
  hatch.isPickable = false;
  hatch.renderingGroupId = 0;
  hatch.alphaIndex = 2;
  hatch.setEnabled(false);
  return hatch;
}

/** One fill per cell and one strip per shared physical edge, recoloured in place. */
export function createBattleCellGrid(
  scene: Scene,
  tiles: readonly GridTile[],
  terrain: ReadonlyMap<string, BattleTerrainCell>,
) {
  const key = (hex: CombatLabHex) => `${hex.q},${hex.r}`;
  const fills = new Map<string, Mesh>();
  const hatches = new Map<string, Mesh>();
  const edges = new Map<string, { cells: string[]; start: Vector3; end: Vector3 }>();
  const neighbours = [
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
    [1, 0],
  ] as const;
  for (const tile of tiles) {
    const cellKey = key(tile);
    const surface = terrain.get(cellKey)!;
    const fill = createBattleSurface(`cell-fill:${cellKey}`, surface, scene, 0.025);
    fill.isPickable = false;
    fill.renderingGroupId = 0;
    fill.alphaIndex = 1;
    fill.setEnabled(false);
    fills.set(cellKey, fill);
    hatches.set(cellKey, createMovementHatch(cellKey, fill));
    for (let side = 0; side < 6; side++) {
      const [dq, dr] = neighbours[side]!;
      const neighbourKey = key({ q: tile.q + dq, r: tile.r + dr });
      const edgeKey = [cellKey, neighbourKey].sort().join('|');
      const existing = edges.get(edgeKey);
      if (existing) {
        existing.cells.push(cellKey);
        continue;
      }
      edges.set(edgeKey, {
        cells: [cellKey],
        start: surface.corners[side]!.add(new Vector3(0, 0.045, 0)),
        end: surface.corners[(side + 1) % 6]!.add(new Vector3(0, 0.045, 0)),
      });
    }
  }
  const edgeList = [...edges.values()];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const edge of edgeList) {
    const direction = edge.end.subtract(edge.start);
    const offset = new Vector3(-direction.z, 0, direction.x).normalize().scale(0.014);
    const first = positions.length / 3;
    for (const point of [
      edge.start.add(offset),
      edge.end.add(offset),
      edge.end.subtract(offset),
      edge.start.subtract(offset),
    ]) {
      positions.push(point.x, point.y, point.z);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const borders = new Mesh('tactical-grid', scene);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.colors = new Array(edgeList.length * 16).fill(0);
  data.applyToMesh(borders, true);
  borders.isPickable = false;
  borders.renderingGroupId = 0;
  borders.alphaIndex = 2;
  borders.hasVertexAlpha = true;
  borders.useVertexColors = true;
  borders.metadata = { edgeCells: edgeList.map((edge) => edge.cells) };
  const material = new StandardMaterial('tactical-grid-colours', scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.White();
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND;
  borders.material = material;

  // Two muted, rounded travel marks distinguish movement-only cells without stripes.
  const hatchMaterial = new ShaderMaterial(
    'movement-only-hatch',
    scene,
    {
      vertexSource: `precision highp float;
        attribute vec3 position;
        attribute vec2 uv;
        uniform mat4 worldViewProjection;
        varying vec2 cellUv;
        void main() {
          cellUv = uv;
          gl_Position = worldViewProjection * vec4(position, 1.0);
        }`,
      fragmentSource: `#extension GL_OES_standard_derivatives : enable
        precision highp float;
        varying vec2 cellUv;
        float capsuleDistance(vec2 point, vec2 start, vec2 end, float radius) {
          vec2 segment = end - start;
          float along = clamp(dot(point - start, segment) / dot(segment, segment), 0.0, 1.0);
          return length(point - start - segment * along) - radius;
        }
        void main() {
          vec2 point = (cellUv - 0.5) * 2.0;
          float first = capsuleDistance(point, vec2(-0.19, -0.07), vec2(-0.10, 0.02), 0.055);
          float second = capsuleDistance(point, vec2(0.08, 0.04), vec2(0.17, 0.13), 0.055);
          float mark = min(first, second);
          float antialias = max(fwidth(mark), 0.012);
          float coverage = 1.0 - smoothstep(-antialias, antialias, mark);
          gl_FragColor = vec4(vec3(0.76, 0.95, 0.88), coverage * 0.66);
        }`,
    },
    { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], needAlphaBlending: true },
  );
  hatchMaterial.disableDepthWrite = true;
  hatchMaterial.backFaceCulling = false;
  for (const hatch of hatches.values()) hatch.material = hatchMaterial;

  return {
    paint(styles: ReadonlyMap<string, BattleCellStyle>) {
      for (const [cellKey, fill] of fills) {
        const style = styles.get(cellKey);
        fill.material = style?.fill ?? null;
        fill.setEnabled(style?.fill != null);
        hatches.get(cellKey)?.setEnabled(style?.hatch === true);
      }
      const colours: number[] = [];
      for (const edge of edgeList) {
        const style = edge.cells
          .map((cell) => styles.get(cell))
          .filter((value): value is BattleCellStyle => value !== undefined && value.border !== null)
          .sort((a, b) => b.priority - a.priority)[0];
        for (let vertex = 0; vertex < 4; vertex++) {
          colours.push(
            style?.border?.r ?? 0,
            style?.border?.g ?? 0,
            style?.border?.b ?? 0,
            style?.border ? 1 : 0,
          );
        }
      }
      borders.updateVerticesData(VertexBuffer.ColorKind, colours);
    },
  };
}
