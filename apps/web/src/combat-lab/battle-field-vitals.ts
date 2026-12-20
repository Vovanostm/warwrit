import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Scene } from '@babylonjs/core/scene';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
import { CAMERA_ELEVATION as DEFAULT_ELEVATION } from '../renderer/three-quarter-camera.js';
import { battleSideLabel } from './battle-hud-format.js';
import { battleSideColor } from './battle-side-color.js';
import { BATTLE_LAYOUT } from './battle-layout.js';
import { battleUnitMarker } from './battle-framing.js';
import { spriteForUnit, spriteScale } from './sprite-art.js';
import { unitVitalPools } from './unit-vitals.js';
import './battle-field-vitals.css';

const COLORS = ['#a7b98a', '#abc2ca'] as const;
const WIDTH = 56;
const HEIGHT = 16;
// Leave four CSS pixels between the ends of two neighbouring health strips.
export const MIN_VITAL_PIXELS_PER_WORLD_UNIT = (WIDTH + 4) / BATTLE_LAYOUT.spacing;

function drawPools(texture: DynamicTexture, unit: Unit, element: HTMLElement, sideColor: string) {
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  context.clearRect(0, 0, 112, 32);
  context.fillStyle = sideColor;
  context.strokeStyle = '#251e17';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(3, 3);
  context.lineTo(19, 3);
  context.lineTo(19, 20);
  context.lineTo(11, 28);
  context.lineTo(3, 20);
  context.closePath();
  context.fill();
  context.stroke();
  if (unit.packLeader) {
    context.beginPath();
    context.moveTo(5, 16);
    context.lineTo(11, 10);
    context.lineTo(17, 16);
    context.strokeStyle = '#291d10';
    context.lineWidth = 9;
    context.stroke();
    context.strokeStyle = '#ffda7c';
    context.lineWidth = 5;
    context.stroke();
  }
  element.replaceChildren();
  for (const [index, pool] of unitVitalPools(unit).entries()) {
    if (index < COLORS.length) drawPoolBar(context, pool.percent, index);
    element.append(poolLabel(pool));
  }
  texture.update();
}

function drawPoolBar(
  context: CanvasRenderingContext2D,
  percent: number | undefined,
  index: number,
) {
  const y = index * 13 + 3;
  context.fillStyle = '#16150f';
  context.fillRect(25, y, 86, 13);
  context.fillStyle = COLORS[index]!;
  if (percent !== undefined) context.fillRect(27, y + 2, Math.round((82 * percent) / 100), 9);
  context.fillStyle = '#16150fa0';
  if (index === 0) for (let x = 37; x < 109; x += 10) context.fillRect(x, y + 2, 1, 9);
}

function poolLabel(pool: ReturnType<typeof unitVitalPools>[number]) {
  const row = document.createElement('span');
  row.dataset['resource'] = pool.key;
  row.dataset['current'] = String(pool.current);
  if (pool.maximum !== undefined) row.dataset['maximum'] = String(pool.maximum);
  row.textContent = poolReading(pool);
  return row;
}

function poolReading(pool: ReturnType<typeof unitVitalPools>[number]) {
  if (pool.current === undefined) return `${pool.label}: неизвестно`;
  if (pool.maximum === undefined) return `${pool.label}: ${pool.current} · максимум неизвестен`;
  return `${pool.label}: ${pool.current}/${pool.maximum}`;
}

/** Track public health and armor above each figure and keep overview markers at its feet. */
export function mountBattleFieldVitals(
  canvas: HTMLCanvasElement,
  scene: Scene,
  onInspect: (id: string) => void,
  CAMERA_ELEVATION = DEFAULT_ELEVATION,
  fighterScale = 1,
) {
  const UP = new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION));
  const layer = document.createElement('div');
  layer.className = 'battle-field-vitals';
  canvas.insertAdjacentElement('afterend', layer);
  const makeStrip = (unit: Unit) => {
    const portrait = document.createElement('button');
    portrait.type = 'button';
    portrait.hidden = true;
    portrait.className = 'battle-overview-unit';
    portrait.dataset['unitId'] = unit.id;
    portrait.title = `${unit.name ?? unit.id} · Осмотреть и приблизить`;
    portrait.setAttribute('aria-label', portrait.title);
    portrait.onclick = () => onInspect(unit.id);
    layer.append(portrait);
    const element = document.createElement('div');
    element.className = 'battle-field-vital';
    element.dataset['unitId'] = unit.id;
    element.setAttribute('aria-label', `Ресурсы: ${unit.name ?? unit.id}`);
    layer.append(element);
    const texture = new DynamicTexture(
      `vital-pools:${unit.id}`,
      { width: 112, height: 32 },
      scene,
      false,
    );
    texture.hasAlpha = true;
    const material = new StandardMaterial(`vital-pools:${unit.id}`, scene);
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.disableLighting = true;
    material.linkEmissiveWithDiffuse = true;
    material.emissiveColor = Color3.White();
    material.specularColor = Color3.Black();
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    const mesh = MeshBuilder.CreatePlane(`unit-vitals:${unit.id}`, { size: 1 }, scene);
    mesh.material = material;
    mesh.rotation.x = CAMERA_ELEVATION;
    mesh.renderingGroupId = 1;
    mesh.alphaIndex = 2;
    mesh.isPickable = false;
    // The scene creates unit meshes before updating their field readouts.
    const source = scene.getMeshByName(`unit:${unit.id}`)!;
    const art = spriteForUnit(unit);
    const headHeight = (art.footY - art.visibleBounds[1]) * spriteScale(art) * fighterScale;
    return { element, texture, mesh, source, portrait, headHeight };
  };
  const figureMinimum = 30 / fighterScale;
  let stripMinimum = figureMinimum;
  const strips = new Map<string, ReturnType<typeof makeStrip>>();
  function remove(id: string) {
    const strip = strips.get(id);
    if (!strip) return;
    strip.mesh.dispose(false, true);
    strip.element.remove();
    strip.portrait.remove();
    strips.delete(id);
  }
  const observer = scene.onBeforeCameraRenderObservable.add((camera) => {
    const viewport = camera.viewport.toGlobal(
      scene.getEngine().getRenderWidth(),
      scene.getEngine().getRenderHeight(),
    );
    const entries = [...strips];
    const reference = entries[0]?.[1].source.metadata.combatFoot as Vector3 | undefined;
    const projected = (point: Vector3) =>
      Vector3.Project(point, Matrix.Identity(), scene.getTransformMatrix(), viewport);
    const overview = isOverviewScale(
      reference,
      projected,
      canvas.clientHeight / scene.getEngine().getRenderHeight(),
      UP,
      stripMinimum,
    );
    canvas.closest('.battle-view')?.classList.toggle('battle-overview', overview);
    for (const [id, { mesh, source, portrait, headHeight }] of entries) {
      const foot = source.metadata.combatFoot as Vector3;
      const screen = (point: Vector3) =>
        Vector3.Project(point, Matrix.Identity(), scene.getTransformMatrix(), viewport);
      const base = screen(foot),
        above = screen(foot.add(UP));
      const pixelsPerWorld =
        (Math.hypot(above.x - base.x, above.y - base.y) * canvas.clientHeight) /
        scene.getEngine().getRenderHeight();
      const worldPerPixel = 1 / pixelsPerWorld;
      mesh.setEnabled(!overview && !layer.hidden);
      portrait.hidden = !overview;
      // Anchor centre is the actual projected foot. Never displace it into another cell.
      portrait.style.left = `${(base.x * canvas.clientWidth) / scene.getEngine().getRenderWidth()}px`;
      portrait.style.top = `${(base.y * canvas.clientHeight) / scene.getEngine().getRenderHeight()}px`;
      mesh.position.copyFrom(foot.add(UP.scale(headHeight + (HEIGHT / 2 + 4) * worldPerPixel)));
      mesh.scaling.set(WIDTH * worldPerPixel, HEIGHT * worldPerPixel, 1);
      mesh.metadata = { combatUnitId: id, combatFoot: foot };
    }
  });
  return {
    remove,
    update(view: BattlePresentationView) {
      stripMinimum =
        view.fieldLocation && !view.frameAllUnits
          ? Math.max(figureMinimum, MIN_VITAL_PIXELS_PER_WORLD_UNIT)
          : figureMinimum;
      layer.hidden = view.status !== 'active';
      const active = new Set(
        view.units.filter((unit) => unit.status === 'active').map((unit) => unit.id),
      );
      for (const id of strips.keys()) if (!active.has(id)) remove(id);
      const sideIds = view.sides?.map(({ id }) => id);
      for (const unit of view.units.filter((unit) => active.has(unit.id))) {
        let strip = strips.get(unit.id);
        if (!strip) {
          strip = makeStrip(unit);
          strips.set(unit.id, strip);
        }
        const ally = unit.sideId === view.controlledSideId;
        const color =
          sideIds && sideIds.length > 2 ? battleSideColor(unit.sideId, sideIds) : undefined;
        updatePortraitState(strip.portrait, unit, view, color);
        strip.mesh.setEnabled(view.status === 'active');
        drawPools(strip.texture, unit, strip.element, color ?? (ally ? '#6c98ad' : '#ab6448'));
      }
    },
    destroy() {
      scene.onBeforeCameraRenderObservable.remove(observer);
      for (const strip of strips.values()) strip.mesh.dispose(false, true);
      layer.remove();
      strips.clear();
    },
  };
}

function updatePortraitState(
  portrait: HTMLButtonElement,
  unit: Unit,
  view: BattlePresentationView,
  color: string | undefined,
) {
  const ally = unit.sideId === view.controlledSideId;
  const marker = battleUnitMarker(view.units, unit.id);
  portrait.textContent = marker;
  portrait.style.borderColor = color ?? '';
  portrait.title = unitInspectionTitle(unit, marker, battleSideLabel(view, unit.sideId));
  portrait.setAttribute('aria-label', portrait.title);
  portrait.dataset['side'] = ally ? 'human' : 'opponent';
  portrait.setAttribute('aria-current', unit.id === view.activation?.actorId ? 'step' : 'false');
}

function unitInspectionTitle(unit: Unit, marker: string, side: string) {
  return `Метка ${marker} · ${side} · ${unit.name ?? unit.id} · клетка ${unit.position.q}, ${unit.position.r} · Осмотреть и приблизить`;
}

function isOverviewScale(
  foot: Vector3 | undefined,
  project: (point: Vector3) => Vector3,
  pixelScale: number,
  UP: Vector3,
  stripMinimum: number,
) {
  if (!foot) return false;
  const pixelsPerWorld = project(foot.add(UP)).subtract(project(foot)).length() * pixelScale;
  return pixelsPerWorld < stripMinimum;
}
