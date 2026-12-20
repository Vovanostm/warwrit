import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

type BattleFoot = Readonly<{ x: number; y: number; z: number }>;

// Two soft washes share a mesh. The cast shadow falls towards screen lower right.
function shadowGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const segments = 24;
  function wash(
    x: number,
    z: number,
    width: number,
    depth: number,
    angle: number,
    strength: number,
  ) {
    const center = positions.length / 3;
    positions.push(x, 0, z);
    colors.push(0.06, 0.045, 0.035, strength);
    for (let i = 0; i < segments; ++i) {
      const t = (i * 2 * Math.PI) / segments;
      const dx = Math.cos(t) * width;
      const dz = Math.sin(t) * depth;
      positions.push(
        x + dx * Math.cos(angle) - dz * Math.sin(angle),
        0,
        z + dx * Math.sin(angle) + dz * Math.cos(angle),
      );
      colors.push(0.06, 0.045, 0.035, 0);
      indices.push(center, center + i + 1, center + ((i + 1) % segments) + 1);
    }
  }
  wash(0.29, -0.29, 0.61, 0.23, -Math.PI / 4, 0.46);
  wash(0, 0, 0.43, 0.29, 0, 0.94);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.colors = colors;
  return data;
}

const geometry = shadowGeometry();

export function createBattleShadow(scene: Scene, id: string) {
  const mesh = new Mesh(`battle-shadow:${id}`, scene);
  geometry.applyToMesh(mesh);
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  mesh.alphaIndex = 10;
  const material = new StandardMaterial(`battle-shadow-material:${id}`, scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  mesh.material = material;
  return {
    update(foot: BattleFoot, size: number, visible: boolean, night: boolean) {
      mesh.position.set(foot.x, foot.y + 0.012, foot.z);
      mesh.scaling.setAll(size);
      mesh.setEnabled(visible);
      material.alpha = night ? 0.5 : 0.74;
    },
    dispose() {
      mesh.dispose(false, false);
      material.dispose();
    },
  };
}
