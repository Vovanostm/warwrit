import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { PickingInfo } from '@babylonjs/core/Collisions/pickingInfo';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import type {
  CombatLabAction,
  CombatLabHex,
  CombatLabSkillId,
  CombatLabTile,
} from '@warwrit/protocol';
import type { BattlePresentationView, Unit as BattleUnit } from './battle-presentation.js';
import { battlefieldGateLabels } from './battle-hud-format.js';
import { battleSideColor } from './battle-side-color.js';
import { acquireCanvasEngine, releaseCanvasEngine } from '../renderer/canvas-engine.js';
import { mountThreeQuarterCamera } from '../renderer/three-quarter-camera.js';
import {
  actorBadgePlacement,
  impactPlacement,
  opaqueSpritePixel,
  eventLabelUp,
  avoidAnchorOverlap,
  type LabelBox,
} from './sprite-scene-geometry.js';
import { actorMarkerKey, markerPlan, unitEdgeTone } from './sprite-scene-markers.js';
import { createReachContour } from './sprite-reach-contour.js';
import { eventFeedback } from './sprite-scene-feedback.js';
import {
  battleFacings,
  battleMotionFrame,
  planBattleMotion,
  type MotionFrame,
  type MotionPose,
} from './battle-motion.js';
import {
  spriteForUnit,
  spriteGeometry,
  spriteMirror,
  type Facing,
  spriteScale,
  spriteVisibleExtents,
  type StaticSpriteArt,
} from './sprite-art.js';
import { actionLoadoutArt, loadoutActionFrames } from './fighter-loadouts.js';
import {
  SPRITE_MASK_SIZE,
  SPRITE_VISUAL_SIZE,
  SPRITE_VISUAL_OUTLINE_SIZE,
  spriteOutlinePixels,
} from './sprite-outline.js';
import { BATTLE_LAYOUT, battleHexToWorld, nearestOpponent } from './battle-layout.js';
import { createBattleBackdropMaterial } from './battle-backdrop.js';
import { mountBattleTerrain } from './battle-terrain.js';
import { fieldObstacle } from './field-obstacles.js';
import { FIELD_WIDTH, FIELD_HEIGHT, fieldPaintings } from './battlefield-art.js';
import { createBattleShadow } from './battle-shadow.js';
import { hasFieldTrack, paintFieldTrack } from './field-track.js';

import { mountBattleScenery } from './battle-scenery.js';
import { projectCameraPoint } from '../renderer/camera-projection.js';
import {
  battleFrameBounds,
  battleCameraLimits,
  battlePainting,
  sheepfoldPainting,
  campaignActivationFrameSubjects,
  portraitFrameSubjects,
  motionFrameSubjects,
} from './battle-framing.js';
import { MIN_VITAL_PIXELS_PER_WORLD_UNIT, mountBattleFieldVitals } from './battle-field-vitals.js';
import { createBattleCellGrid, type BattleCellStyle } from '../renderer/battle-cell-grid.js';

const millFieldUrl = new URL(
  '../../../../assets/art/combat/readable-terrain-2026-10-16/mill-scenery.webp',
  import.meta.url,
).href;

const siteGroundUrl = new URL(
  '../../../../assets/art/combat/readable-terrain-2026-10-16/field-ground.webp',
  import.meta.url,
).href;

const b023FixtureUrl = new URL(
  '../../../../assets/art/combat/stage1-2026-10-09/roster/b023/fixture.webp',
  import.meta.url,
).href;

const AXIAL_TO_WORLD = battleHexToWorld;
const CAMERA_ELEVATION = (35 * Math.PI) / 180;

const HEX_KEY = ({ q, r }: CombatLabHex) => `${q},${r}`;

interface SpriteBattleScene {
  setHighlightedUnit(id: string | null): void;
  focusUnit(id: string): void;
  showOverview(): void;
  update(
    view: BattlePresentationView,
    selectedUnitId: string | null,
    selectedHex: CombatLabHex | null,
    night: boolean,
    fullGrid: boolean,
    selectedSkillId?: CombatLabSkillId | null,
  ): void;
  destroy(): void;
}

export interface BattleFieldTarget {
  readonly hex: CombatLabHex;
  readonly unitId: string | null;
  readonly anchor?: { readonly x: number; readonly y: number; readonly targetY: number };
}

type SceneMapBounds = Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
type ScenePerspective = Readonly<{ targetX: number; distance: number }>;

function mountBattleEnvironment({
  scene,
  sceneEnvironment,
  tiles,
  mapBounds,
  perspective,
  centerZ,
  initialNight,
  texture,
}: {
  scene: Scene;
  sceneEnvironment: BattlePresentationView['sceneEnvironment'];
  tiles: ReturnType<typeof tilesFor>;
  mapBounds: SceneMapBounds;
  perspective: ScenePerspective;
  centerZ: number;
  initialNight: boolean;
  texture: (url: string) => Texture;
}) {
  const backdropDepth = 40;
  if (sceneEnvironment !== 'old-mill') {
    return { apronDepth: backdropDepth + 1, setNight: (_night: boolean) => {} };
  }

  // Keep the authored mill perimeter in its original projected position and outside the field.
  const backgroundWidth = 35.7;
  const backgroundHeight = (backgroundWidth * 941) / 1672;
  const backgroundX = mapBounds.minX + backgroundWidth * 0.59;
  const backgroundUp = backgroundHeight * 0.38 + 4;
  const background = MeshBuilder.CreatePlane(
    'old-mill-battlefield',
    { width: backgroundWidth, height: backgroundHeight },
    scene,
  );
  background.rotation.x = CAMERA_ELEVATION;
  const backdropScale = (perspective.distance + backdropDepth) / perspective.distance;
  const backdropUp = backgroundUp - (centerZ + 2) * Math.sin(CAMERA_ELEVATION);
  background.scaling.set(backdropScale, backdropScale, 1);
  background.position.set(
    perspective.targetX + (backgroundX - 1.1 - perspective.targetX) * backdropScale,
    backdropUp * backdropScale * Math.cos(CAMERA_ELEVATION) -
      backdropDepth * Math.sin(CAMERA_ELEVATION),
    centerZ +
      backdropUp * backdropScale * Math.sin(CAMERA_ELEVATION) +
      backdropDepth * Math.cos(CAMERA_ELEVATION),
  );
  background.isPickable = false;
  background.alphaIndex = 0;
  const groundMaterial = createBattleBackdropMaterial(scene, texture(millFieldUrl));
  groundMaterial.setColor3('tint', initialNight ? new Color3(0.32, 0.4, 0.53) : Color3.White());
  background.material = groundMaterial;
  const scenery = mountBattleScenery(scene, tiles, CAMERA_ELEVATION);
  scenery.setNight(initialNight);

  return {
    apronDepth: backdropDepth + 1,
    setNight(night: boolean) {
      groundMaterial.setColor3('tint', night ? new Color3(0.32, 0.4, 0.53) : Color3.White());
      scenery.setNight(night);
    },
  };
}

export async function mountSpriteBattleScene(
  canvas: HTMLCanvasElement,
  initialView: BattlePresentationView,
  selectedUnitId: string | null,
  selectedHex: CombatLabHex | null,
  callbacks: {
    readonly onFirstFrame: () => void;
    readonly onSelectUnit: (id: string) => void;
    readonly onSelectHex: (hex: CombatLabHex) => void;
    readonly onHover: (target: BattleFieldTarget | null) => void;
    readonly onAct: (action: CombatLabAction['intent']) => void;
    readonly onRefusal?: (reason: string) => void;
  },
  initialNight = false,
  signal?: AbortSignal,
): Promise<SpriteBattleScene> {
  // Geometric plane hits include transparent canvas margins. Reuse a small alpha mask
  // for input only, so visibly empty corners do not steal neighbouring hex clicks.
  const spriteMasks = new Map<string, Uint8ClampedArray>();
  const spriteSources = new Map<string, HTMLImageElement>();
  const initialSprites = initialView.units.map(spriteForUnit);
  const spriteUrls = [...new Set(initialSprites.map(({ url }) => url))];
  const actionDrawings = [
    ...new Set(
      initialView.units.flatMap((unit, index) =>
        loadoutActionFrames(initialSprites[index]!.id, unit.weaponId ?? 'sword-shield'),
      ),
    ),
  ];
  const loadSpriteMask = async (url: string) => {
    const source = new Image();
    await new Promise<void>((resolve, reject) => {
      source.onload = () => resolve();
      source.onerror = () => reject(new Error('Sprite input mask unavailable'));
      source.src = url;
    });
    const surface = document.createElement('canvas');
    surface.width = surface.height = SPRITE_MASK_SIZE;
    const context = surface.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Sprite input mask unavailable');
    context.drawImage(source, 0, 0, SPRITE_MASK_SIZE, SPRITE_MASK_SIZE);
    spriteSources.set(url, source);
    spriteMasks.set(url, context.getImageData(0, 0, SPRITE_MASK_SIZE, SPRITE_MASK_SIZE).data);
  };
  await Promise.all([
    ...spriteUrls.map(loadSpriteMask),
    ...actionDrawings.map(({ url }) => loadSpriteMask(url).catch(() => undefined)),
  ]);
  ensureMountAllowed(signal);
  const engine = acquireCanvasEngine(canvas);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.075, 0.067, 0.057, 1);
  // Clear terrain depth before drawing world sprites: every ground cue stays
  // below opaque figure pixels. Sprite transparency never writes a rectangle.
  scene.setRenderingAutoClearDepthStencil(1, true, true, true);
  const footDepth = (mesh: AbstractMesh) => {
    const foot = (mesh.metadata as { combatFoot?: Vector3 } | null)?.combatFoot;
    const point = foot ?? mesh.getBoundingInfo().boundingBox.centerWorld;
    return point.z * Math.cos(CAMERA_ELEVATION) - point.y * Math.sin(CAMERA_ELEVATION);
  };
  const entityOrderKey = (mesh: AbstractMesh) => String(mesh.metadata?.combatUnitId ?? mesh.name);
  // During a lunge an overhead strip can otherwise paint across the other face.
  const behindFigures = (mesh: AbstractMesh) => {
    const attack = motion?.attack;
    if (!attack || !mesh.name.startsWith('unit-vitals:')) return 0;
    const id = mesh.metadata?.combatUnitId;
    return Number(id === attack.unitId || id === attack.targetId);
  };
  const compareObjects = (left: AbstractMesh, right: AbstractMesh) =>
    behindFigures(right) - behindFigures(left) ||
    footDepth(right) - footDepth(left) ||
    entityOrderKey(left).localeCompare(entityOrderKey(right)) ||
    left.alphaIndex - right.alphaIndex ||
    left.name.localeCompare(right.name);
  scene.setRenderingOrder(1, undefined, undefined, (left, right) =>
    compareObjects(left.getMesh(), right.getMesh()),
  );
  const light = new HemisphericLight('battle-ink-sky', new Vector3(0.15, 1, -0.2), scene);
  light.intensity = initialNight ? 0.78 : 0.98;
  light.groundColor = new Color3(0.33, 0.29, 0.24);

  const location = initialView.fieldLocation;
  const fieldPainting = location && fieldPaintings[location];
  const initialTiles = tilesFor(initialView);
  const fighterScale = initialView.fieldLocation ? 1.6 : 1;
  const points = initialTiles.map(AXIAL_TO_WORLD);
  const mapBounds = {
    minX: Math.min(...points.map((point) => point.x)),
    maxX: Math.max(...points.map((point) => point.x)),
    minZ: Math.min(...points.map((point) => point.z)),
    maxZ: Math.max(...points.map((point) => point.z)),
  };
  const centerZ = (mapBounds.minZ + mapBounds.maxZ) / 2;
  const perspective = {
    targetX: (mapBounds.minX + mapBounds.maxX) / 2,
    targetZ: centerZ,
    distance: 16 * BATTLE_LAYOUT.spacing,
  };
  const project = (point: { x: number; y: number; z: number }) =>
    fieldPainting
      ? { x: point.x, z: point.z + point.y / Math.tan(CAMERA_ELEVATION) }
      : projectCameraPoint(point, perspective, CAMERA_ELEVATION);
  let currentView = initialView;
  let selectedId = selectedUnitId;
  let selectedSkill: CombatLabSkillId | null = null;
  let highlightedId: string | null = null;
  let selectedCell = selectedHex;
  let isNight = initialNight;
  let showFullGrid = false;
  let hoveredTarget: BattleFieldTarget | null = null;

  const unitMeshes = new Map<string, Mesh>();
  const unitMaterials = new Map<string, StandardMaterial>();
  const unitEdges = new Map<string, Mesh>();
  const unitOutlineTextures = new Map<string, readonly [Texture, Texture]>();
  const contactShadows = new Map<string, ReturnType<typeof createBattleShadow>>();
  const unitStance = new Map<
    string,
    {
      foot: Vector3;
      art: StaticSpriteArt;
      weapon: NonNullable<BattleUnit['weaponId']>;
      geometry: ReturnType<typeof spriteGeometry>;
      meshWidth: number;
      meshHeight: number;
      nativeFace: -1 | 1;
      standing: boolean;
      incapacitated: boolean;
    }
  >();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motion:
    | {
        attack?: MotionFrame['attack'];
        readonly clip: NonNullable<ReturnType<typeof planBattleMotion>>;
        readonly startedAt: number;
        readonly previousActor: string | undefined;
        readonly previousRevision: number;
      }
    | undefined;
  let animatedPoses: ReadonlyMap<string, MotionPose> = new Map();
  // A filled silhouette stays legible against the ground when a one-pixel line disappears.
  const arrow = new Mesh('battle-arrow', scene);
  const projectile = new VertexData();
  projectile.positions = [
    -0.24, 0, -0.016, 0.025, 0, -0.016, 0.025, 0, 0.016, -0.24, 0, 0.016, 0.02, 0, -0.055, 0.12, 0,
    0, 0.02, 0, 0.055,
  ];
  projectile.indices = [0, 1, 2, 0, 2, 3, 4, 5, 6];
  projectile.applyToMesh(arrow);
  const projectileMaterial = new StandardMaterial('battle-arrow-material', scene);
  projectileMaterial.disableLighting = true;
  projectileMaterial.backFaceCulling = false;
  arrow.material = projectileMaterial;
  const arrowColor = new Color3(0.99, 0.84, 0.63);
  const boltColor = new Color3(1, 0.87, 0.65);
  projectileMaterial.emissiveColor.copyFrom(arrowColor);
  arrow.isPickable = false;
  arrow.renderingGroupId = 1;
  arrow.setEnabled(false);
  const impactColor = new Color3(1, 0.39, 0.31);
  const rallyColor = new Color3(1, 0.83, 0.44);
  const fixedLabels: Mesh[] = [];
  const nightTints = [new Color3(0.72, 0.77, 0.88), new Color3(0.68, 0.74, 0.85)];
  const dayTint = Color3.White();
  scene.onBeforeCameraRenderObservable.add((camera) => {
    const pixelsPerWorld = canvas.clientHeight / (2 * camera.orthoTop!);
    for (const label of heightLabels) {
      if (label.isEnabled())
        label.scaling.setAll(20 / (pixelsPerWorld * labelStyles.height.height));
    }
    const far = Number(pixelsPerWorld < 64);
    const lighting = isNight ? nightTints[far]! : dayTint;
    for (const [id, material] of unitMaterials) {
      const pose = animatedPoses.get(id);
      const body = unitMeshes.get(id)!;
      const drawnRecoil =
        pose?.drawing === 'hit' && body.metadata.combatSpriteUrl !== unitStance.get(id)?.art.url;
      material.emissiveColor = pose?.tint
        ? Color3.Lerp(lighting, impactColor, pose.tint * (drawnRecoil ? 0.45 : 1))
        : pose?.rally
          ? Color3.Lerp(lighting, rallyColor, pose.rally)
          : lighting;
      const edge = unitEdges.get(id)!;
      (edge.material as StandardMaterial).diffuseTexture = unitOutlineTextures.get(id)![far]!;
      const padding = SPRITE_VISUAL_OUTLINE_SIZE - SPRITE_VISUAL_SIZE;
      const outlineScale = far
        ? (SPRITE_MASK_SIZE + padding) /
          SPRITE_MASK_SIZE /
          (SPRITE_VISUAL_OUTLINE_SIZE / SPRITE_VISUAL_SIZE)
        : 1;
      edge.scaling.set(body.scaling.x * outlineScale, body.scaling.y * outlineScale, 1);
    }
  });
  const actorMarkerLabels: Mesh[] = [];
  let retainedActorKey: string | null = null;
  let actorPlacementKey = '';
  let actorMarker: ReturnType<typeof createActorMarker> | null = null;
  const eventLabels: Mesh[] = [];
  const statusMarkers = new Map<string, { signature: string; mesh: Mesh }>();
  const threatLabels: Mesh[] = [];
  const textures = new Map<string, Texture>();
  const edgeTextures = new Map<string, DynamicTexture>();
  const texture = (url: string) => {
    let result = textures.get(url);
    if (!result) {
      // Even at close zoom the ink drawings shrink several times. Select mip levels
      // from the projected texture footprint, independent of camera or load timing.
      result = new Texture(url, scene, {
        samplingMode: Texture.TRILINEAR_SAMPLINGMODE,
        // Upload the exact image used for picking. Scenery still loads by URL.
        buffer: spriteSources.get(url) ?? null,
      });
      result.hasAlpha = true;
      textures.set(url, result);
    }
    return result;
  };
  const environment = mountBattleEnvironment({
    scene,
    sceneEnvironment: initialView.sceneEnvironment,
    tiles: initialTiles,
    mapBounds,
    perspective,
    centerZ,
    initialNight,
    texture,
  });

  const addRootedFixture = () => {
    if (initialView.units.some((unit) => spriteForUnit(unit).id === 'B023')) {
      const occupied = initialTiles.find((tile) => tile.blocked);
      if (occupied) {
        const point = AXIAL_TO_WORLD(occupied);
        const fixture = MeshBuilder.CreatePlane(
          'b023-rooted-fixture',
          { width: 1.15, height: 1.15 },
          scene,
        );
        fixture.rotation.x = CAMERA_ELEVATION;
        fixture.position.set(
          point.x,
          occupied.height * BATTLE_LAYOUT.heightStep + 0.575 * Math.cos(CAMERA_ELEVATION),
          point.z + 0.575 * Math.sin(CAMERA_ELEVATION),
        );
        fixture.metadata = {
          combatFoot: new Vector3(point.x, occupied.height * BATTLE_LAYOUT.heightStep, point.z),
        };
        const material = new StandardMaterial('b023-rooted-fixture-ink', scene);
        material.diffuseTexture = texture(b023FixtureUrl);
        material.useAlphaFromDiffuseTexture = true;
        material.disableDepthWrite = true;
        material.backFaceCulling = false;
        material.specularColor = Color3.Black();
        material.emissiveColor = new Color3(0.24, 0.22, 0.19);
        fixture.material = material;
        fixture.isPickable = false;
        fixture.renderingGroupId = 1;
        addLabel(
          scene,
          fixedLabels,
          'ОПОРА · ЗАНЯТА',
          new Vector3(point.x, 1.2, point.z),
          'height',
        );
      }
    }
  };
  addRootedFixture();

  const blockedBorderMaterial = new StandardMaterial('blocked-cell-ochre', scene);
  blockedBorderMaterial.disableLighting = true;
  blockedBorderMaterial.emissiveColor = new Color3(0.85, 0.62, 0.36);
  const selectionMaterial = new StandardMaterial('selection-ochre', scene);
  selectionMaterial.disableLighting = true;
  selectionMaterial.emissiveColor = new Color3(0.68, 0.48, 0.19);
  selectionMaterial.alpha = 0.42;
  const previewMaterial = new StandardMaterial('movement-preview', scene);
  previewMaterial.disableLighting = true;
  previewMaterial.emissiveColor = new Color3(0.4, 0.49, 0.52);
  previewMaterial.alpha = 0.2;
  const movementAreaMaterial = new StandardMaterial('reachable-movement-area', scene);
  movementAreaMaterial.disableLighting = true;
  movementAreaMaterial.emissiveColor = new Color3(0.25, 0.45, 0.5);
  movementAreaMaterial.alpha = 0.13;
  const targetMaterial = new StandardMaterial('attack-target', scene);
  targetMaterial.disableLighting = true;
  targetMaterial.emissiveColor = new Color3(0.83, 0.48, 0.29);
  const actorRingMaterial = new StandardMaterial('active-unit-ring', scene);
  actorRingMaterial.disableLighting = true;
  actorRingMaterial.emissiveColor = new Color3(0.82, 0.77, 0.61);
  const friendlyRingMaterial = new StandardMaterial('friendly-unit-slate', scene);
  friendlyRingMaterial.disableLighting = true;
  friendlyRingMaterial.emissiveColor = new Color3(0.49, 0.59, 0.61);
  const enemyRingMaterial = new StandardMaterial('enemy-unit-rust', scene);
  enemyRingMaterial.disableLighting = true;
  enemyRingMaterial.emissiveColor = new Color3(0.56, 0.3, 0.22);

  const groundCompositionWidth = mapBounds.maxX - mapBounds.minX + (fieldPainting ? 12 : 40);
  const siteCenter = new Vector2(perspective.targetX, 0);
  const siteSize = new Vector2(groundCompositionWidth, (groundCompositionWidth * 941) / 1672);
  const track =
    location && hasFieldTrack(location, initialTiles, initialView.fieldExits)
      ? new DynamicTexture('field-track', { width: FIELD_WIDTH, height: FIELD_HEIGHT }, scene, true)
      : undefined;
  const terrain = mountBattleTerrain(scene, initialTiles, initialNight, {
    texture: texture(fieldPainting || siteGroundUrl),
    center: siteCenter,
    size: siteSize,
    reference: new Vector2(perspective.targetX, perspective.distance),
    crop: new Vector4(0, 0, 1, 1),
    amount: 1,
    paintedField: !!fieldPainting,
    ...(track && { track }),
    elevation: CAMERA_ELEVATION,
  });
  // A quiet continuation sits behind the bounded painting; it must not bury its architecture.
  const apronDepth = environment.apronDepth;
  const apronScale = fieldPainting ? 1 : (perspective.distance + apronDepth) / perspective.distance;
  terrain.apron.rotation.x = CAMERA_ELEVATION - Math.PI / 2;
  terrain.apron.scaling.set(apronScale, 1, apronScale * Math.sin(CAMERA_ELEVATION));
  terrain.apron.position.set(
    perspective.targetX,
    -apronDepth * Math.sin(CAMERA_ELEVATION),
    centerZ + apronDepth * Math.cos(CAMERA_ELEVATION),
  );
  const cellGrid = createBattleCellGrid(scene, initialTiles, terrain.terrainByHex);
  const tileInfo = new Map(initialTiles.map((tile) => [HEX_KEY(tile), tile]));
  const groundYFor = (hex: CombatLabHex) =>
    (tileInfo.get(HEX_KEY(hex))?.height ?? 0) * BATTLE_LAYOUT.heightStep;
  const gates: ReturnType<typeof spriteFigureBounds>[] = [];
  for (const gate of battlefieldGateLabels(initialView)) {
    const center = Vector3.Zero();
    for (const { x, z } of gate.hexes.map(AXIAL_TO_WORLD)) {
      center.x += x;
      center.z += z;
    }
    center.scaleInPlace(1 / gate.hexes.length);
    center.y = Math.max(...gate.hexes.map(groundYFor)) + 0.15;
    // Keep the cart turn and the plank ends visible below the retreat names.
    if (track) {
      center.y += 1.55;
      center.x += (gate.hexes[0]!.q === 0 ? -1 : 1) * BATTLE_LAYOUT.spacing * 0.72;
    }
    addLabel(scene, fixedLabels, gate.label, center, 'gate');
    const projected = project(center);
    const { width, height } = labelStyles.gate;
    gates.push({
      minX: projected.x - width / 2,
      maxX: projected.x + width / 2,
      bottom: projected.z * Math.sin(CAMERA_ELEVATION) - height / 2,
      top: projected.z * Math.sin(CAMERA_ELEVATION) + height / 2,
    });
  }
  const fieldVitals = mountBattleFieldVitals(
    canvas,
    scene,
    (id) => {
      callbacks.onSelectUnit(id);
      focusUnit(id);
    },
    CAMERA_ELEVATION,
    fighterScale,
  );
  const heightLabels: Mesh[] = [];
  initialTiles
    .filter((tile) => tile.height > 0)
    .forEach((tile) => {
      const point = AXIAL_TO_WORLD(tile);
      addLabel(
        scene,
        heightLabels,
        `+${tile.height}`,
        new Vector3(point.x, groundYFor(tile) + 0.09, point.z),
        'height',
      );
      const label = heightLabels.at(-1)!;
      label.renderingGroupId = 0;
      label.metadata = { combatHex: { q: tile.q, r: tile.r } };
      label.setEnabled(false);
    });

  const outlineTexture = (sprite: ReturnType<typeof spriteForUnit>, size = SPRITE_VISUAL_SIZE) => {
    const key = `${size}:${sprite.url}`;
    let edgeTexture = edgeTextures.get(key);
    if (!edgeTexture) {
      const outlineSize = size + SPRITE_VISUAL_OUTLINE_SIZE - SPRITE_VISUAL_SIZE;
      edgeTexture = new DynamicTexture(`ink-edge:${size}:${sprite.id}`, outlineSize, scene, true);
      edgeTexture.hasAlpha = true;
      const context = edgeTexture.getContext() as unknown as CanvasRenderingContext2D;
      const pixels = context.createImageData(outlineSize, outlineSize);
      const surface = document.createElement('canvas');
      surface.width = surface.height = size;
      const maskContext = surface.getContext('2d', { willReadFrequently: true })!;
      maskContext.drawImage(spriteSources.get(sprite.url)!, 0, 0, size, size);
      const mask = maskContext.getImageData(0, 0, size, size).data;
      pixels.data.set(spriteOutlinePixels(mask, size));
      context.putImageData(pixels, 0, 0);
      edgeTexture.update();
      edgeTextures.set(key, edgeTexture);
    }
    return edgeTexture;
  };
  const outlinesFor = (art: StaticSpriteArt) =>
    [outlineTexture(art), outlineTexture(art, SPRITE_MASK_SIZE)] as const;
  for (const art of actionDrawings) {
    if (!spriteSources.has(art.url)) continue;
    texture(art.url);
    outlinesFor(art);
  }
  const createUnitMeshes = (
    unit: BattleUnit,
    sprite: ReturnType<typeof spriteForUnit>,
    width: number,
    height: number,
  ) => {
    const mesh = MeshBuilder.CreatePlane(`unit:${unit.id}`, { width, height }, scene);
    const material = new StandardMaterial(`unit-art:${unit.id}`, scene);
    material.disableLighting = true;
    material.linkEmissiveWithDiffuse = true;
    material.diffuseTexture = texture(sprite.url);
    material.useAlphaFromDiffuseTexture = true;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    material.specularColor = Color3.Black();
    mesh.material = material;
    mesh.isPickable = true;
    mesh.renderingGroupId = 1;
    mesh.alphaIndex = 1;
    const outlines = outlinesFor(sprite);
    unitOutlineTextures.set(unit.id, outlines);
    const outlineScale = SPRITE_VISUAL_OUTLINE_SIZE / SPRITE_VISUAL_SIZE;
    const edge = MeshBuilder.CreatePlane(
      `unit-edge:${unit.id}`,
      { width: width * outlineScale, height: height * outlineScale },
      scene,
    );
    const edgeMaterial = new StandardMaterial(`unit-edge-art:${unit.id}`, scene);
    edgeMaterial.diffuseTexture = outlines[0];
    edgeMaterial.useAlphaFromDiffuseTexture = true;
    edgeMaterial.disableDepthWrite = true;
    edgeMaterial.disableLighting = true;
    edgeMaterial.linkEmissiveWithDiffuse = true;
    edgeMaterial.emissiveColor = Color3.White();
    edgeMaterial.backFaceCulling = false;
    edge.material = edgeMaterial;
    edge.isPickable = false;
    edge.renderingGroupId = 1;
    edge.alphaIndex = 0;
    unitEdges.set(unit.id, edge);
    contactShadows.set(unit.id, createBattleShadow(scene, unit.id));
    unitMeshes.set(unit.id, mesh);
    unitMaterials.set(unit.id, material);
    return mesh;
  };
  const addStatusMarker = (unit: TerminalMarkerUnit) => {
    const { x, z } = AXIAL_TO_WORLD(unit.position);
    const groundHeight = groundYFor(unit.position);
    // A ground status plaque is deliberately separate from the baked figure.
    // Leave the cell centre clear when a living fighter steps onto this tile.
    const marker = addLabel(
      scene,
      [],
      unit.status === 'surrendered' ? 'СДАЛСЯ' : unit.status === 'retreated' ? 'ОТСТУПИЛ' : 'ПОГИБ',
      new Vector3(x - 0.34, groundHeight + 0.055, z + 0.3),
      unit.status === 'surrendered' ? 'event' : 'danger',
    );
    marker.billboardMode = Mesh.BILLBOARDMODE_NONE;
    marker.rotation.x = Math.PI / 2;
    marker.scaling.set(0.55, 0.75, 1);
    marker.renderingGroupId = 0;
    return marker;
  };
  const removeAbsentUnits = (view: BattlePresentationView) => {
    const liveIds = new Set(view.units.map(({ id }) => id));
    for (const [id, mesh] of unitMeshes) {
      if (liveIds.has(id)) continue;
      fieldVitals.remove(id);
      mesh.material?.dispose(false, false);
      mesh.dispose(false, false);
      unitMeshes.delete(id);
      unitMaterials.delete(id);
      unitStance.delete(id);
      unitFacings.delete(id);
      contactShadows.get(id)?.dispose();
      contactShadows.delete(id);
      const edge = unitEdges.get(id);
      edge?.material?.dispose(false, false);
      edge?.dispose(false, false);
      unitEdges.delete(id);
      unitOutlineTextures.delete(id);
    }
  };
  const syncUnit = (unit: BattleUnit) => {
    const sprite = spriteForUnit(unit);
    const geometry = spriteGeometry(sprite, fighterScale);
    const { width, height } = geometry;
    const prior = unitStance.get(unit.id);
    const mesh = unitMeshes.get(unit.id) ?? createUnitMeshes(unit, sprite, width, height);

    const foot = motionFoot(unit.position);
    const standing = unit.status === 'active';
    unitStance.set(unit.id, {
      foot,
      art: sprite,
      weapon: unit.weaponId ?? 'sword-shield',
      geometry,
      meshWidth: prior?.meshWidth ?? width,
      meshHeight: prior?.meshHeight ?? height,
      standing,
      incapacitated: unit.incapacitated === true,
      nativeFace: sprite.facing === 'LEFT' ? -1 : 1,
    });
    mesh.metadata = {
      combatUnitId: unit.id,
      combatHex: unit.position,
      combatFoot: foot.clone(),
      combatSpriteUrl: mesh.metadata?.combatSpriteUrl,
    };
    const edge = unitEdges.get(unit.id)!;
    edge.metadata = { combatUnitId: unit.id, combatFoot: mesh.metadata.combatFoot };
    edge.setEnabled(false);
    mesh.isPickable = standing && !unit.incapacitated;
    placeUnit(unit.id, animatedPoses.get(unit.id));
  };
  const motionFoot = (hex: CombatLabHex) => {
    const { x, z } = AXIAL_TO_WORLD(hex);
    return new Vector3(x, groundYFor(hex), z);
  };
  let unitFacings = battleFacings(initialView, motionFoot, project);
  /** Rotate the figure about its contact point and keep the mask and shadow attached. */
  const placeUnit = (id: string, pose?: MotionPose) => {
    const stance = unitStance.get(id)!;
    const mesh = unitMeshes.get(id)!;
    const edge = unitEdges.get(id)!;
    const shadow = contactShadows.get(id)!;
    const material = unitMaterials.get(id)!;
    const { id: skin } = stance.art;
    const readyAction = (candidate: StaticSpriteArt | undefined) =>
      candidate && spriteSources.has(candidate.url) && texture(candidate.url).isReady()
        ? candidate
        : undefined;
    const ordinary = pose?.drawing && actionLoadoutArt(skin, stance.weapon, pose.drawing);
    const requested =
      pose?.drawing &&
      pose.technique &&
      actionLoadoutArt(skin, stance.weapon, pose.drawing, pose.technique);
    const dedicated = requested !== ordinary ? readyAction(requested) : undefined;
    const ordinaryReady = readyAction(ordinary);
    const techniquePhase =
      pose?.technique && pose.drawing !== 'recover' && pose.drawing !== 'low-strike';
    const fallback =
      pose?.fallback && !dedicated && (techniquePhase || !ordinaryReady)
        ? pose.fallback
        : undefined;
    const action = dedicated ?? (fallback && techniquePhase ? undefined : ordinaryReady);
    const art = action ?? stance.art;
    const geometry = action ? spriteGeometry(action, fighterScale) : stance.geometry;
    if (mesh.metadata.combatSpriteUrl !== art.url) {
      mesh.metadata.combatSpriteUrl = art.url;
      material.diffuseTexture = texture(art.url);
      unitOutlineTextures.set(id, outlinesFor(art));
    }
    const foot = fallback?.foot ?? pose?.foot ?? stance.foot;
    const visible = stance.standing || (pose !== undefined && pose.opacity !== 0);
    if (pose?.face) unitFacings.set(id, pose.face);
    const face = unitFacings.get(id) ?? stance.nativeFace;
    const mirror = spriteMirror(art, face);
    const tilt = action ? 0 : fallback ? -fallback.lean * face : (pose?.tilt ?? 0);
    const support = (fallback?.support ?? 0) * face * fighterScale;
    const pivotX = -geometry.anchorX * mirror - support;
    const offsetX = support + pivotX * Math.cos(tilt) - geometry.footY * Math.sin(tilt);
    const lift = action ? 0 : fallback ? (fallback.lift ?? 0) * fighterScale : (pose?.lift ?? 0);
    const offsetUp = pivotX * Math.sin(tilt) + geometry.footY * Math.cos(tilt) + lift;
    const rotationX = CAMERA_ELEVATION - (stance.incapacitated ? Math.PI / 2 : 0);
    mesh.rotation.set(rotationX, 0, tilt);
    mesh.scaling.set(
      (mirror * geometry.width) / stance.meshWidth,
      geometry.height / stance.meshHeight,
      1,
    );
    mesh.position.set(
      foot.x + offsetX,
      foot.y + offsetUp * Math.cos(rotationX),
      foot.z + offsetUp * Math.sin(rotationX),
    );
    (mesh.metadata.combatFoot as Vector3).set(foot.x, foot.y, foot.z);
    mesh.setEnabled(visible);
    material.alpha = pose?.opacity ?? 1;
    edge.rotation.copyFrom(mesh.rotation);
    edge.position.copyFrom(mesh.position);
    edge.position.y -= 0.002 * Math.sin(rotationX);
    edge.position.z += 0.002 * Math.cos(rotationX);
    shadow.update(
      foot,
      Math.min(2.2, stance.art.bodyHeight * spriteScale(stance.art) * fighterScale),
      visible,
      isNight,
    );
  };
  const updateTerminalMarkerVisibility = () => {
    for (const [id, { mesh }] of statusMarkers) {
      const pose = animatedPoses.get(id);
      mesh.setEnabled(!pose || pose.opacity === 0);
    }
  };
  const unitMeshesForView = (view: BattlePresentationView) => {
    removeAbsentUnits(view);
    for (const unit of view.units) syncUnit(unit);
    reconcileTerminalMarkers(view.units, statusMarkers, addStatusMarker);
    updateTerminalMarkerVisibility();
    if (!motion) fieldVitals.update(view);
  };
  const playMotionFrame = () => {
    if (!motion) return;
    const elapsed = performance.now() - motion.startedAt;
    if (elapsed >= motion.clip.duration || reducedMotion.matches) {
      const { previousActor, previousRevision } = motion;
      motion = undefined;
      delete canvas.dataset['animating'];
      animatedPoses = new Map();
      arrow.setEnabled(false);
      unitFacings = battleFacings(currentView, motionFoot, project);
      unitMeshesForView(currentView);
      updateMarkers();
      followActivation(previousActor, true);
      renderEvents(currentView, previousRevision);
      return;
    }
    const frame = battleMotionFrame(motion.clip, elapsed, project);
    motion.attack = frame.attack;
    const affected = new Set([...animatedPoses.keys(), ...frame.poses.keys()]);
    animatedPoses = frame.poses;
    for (const id of affected) placeUnit(id, animatedPoses.get(id));
    updateTerminalMarkerVisibility();
    if (frame.arrow) {
      const { point, angle, kind } = frame.arrow;
      arrow.position.set(point.x, point.y, point.z);
      arrow.rotation.y = angle;
      arrow.scaling.x = kind === 'bolt' ? 0.56 : 1;
      projectileMaterial.emissiveColor.copyFrom(kind === 'bolt' ? boltColor : arrowColor);
    }
    arrow.setEnabled(frame.arrow !== undefined);
  };

  const upAxis = new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION));
  let renderedEventRevision: number | null = null;
  const impacts = new Map<Mesh, { foot: Vector3; height: number }>();
  let impactCameraKey = '';
  const clearEventLabels = () => {
    impacts.clear();
    impactCameraKey = '';
    for (const mesh of eventLabels.splice(0)) mesh.dispose(false, true);
  };
  const renderEvents = (view: BattlePresentationView, previousRevision = renderedEventRevision) => {
    if (renderedEventRevision === view.viewRevision) return;
    renderedEventRevision = view.viewRevision;
    clearEventLabels();
    if (view.status === 'resolved') return;
    const labels = eventFeedback(view, previousRevision);
    const reserved = [...unitMeshes.values(), ...threatLabels, ...actorMarkerLabels]
      .filter((mesh) => mesh.isEnabled())
      .map(labelBox);
    for (const [id, text] of labels) placeEventLabel(view, id, text, reserved);
    actorPlacementKey = '';
  };
  const eventAnchor = (unit: BattleUnit, mesh: Mesh) => {
    if (unit.status !== 'active') {
      const { x, z } = AXIAL_TO_WORLD(unit.position);
      return { point: new Vector3(x, groundYFor(unit.position), z), up: 0.3 };
    }
    return {
      point: mesh.position,
      up: mesh.getBoundingInfo().boundingBox.extendSize.y + (unit.threat ? 0.65 : 0.23),
    };
  };
  const placeEventLabel = (
    view: BattlePresentationView,
    id: string,
    text: string,
    reserved: LabelBox[],
  ) => {
    const unit = view.units.find(({ id: unitId }) => unitId === id);
    const mesh = unitMeshes.get(id);
    if (!unit || !mesh) return;
    if (view.motion) {
      const art = spriteForUnit(unit);
      const height =
        unit.status === 'active'
          ? (art.footY - art.visibleBounds[1]) * spriteScale(art) * fighterScale
          : 0.3;
      const foot = motionFoot(unit.position);
      const label = addLabel(scene, eventLabels, text, foot, 'event');
      label.setEnabled(false);
      impacts.set(label, { foot, height });
      return;
    }
    const halfWidth = text.startsWith('ШАГ') ? 0.475 : 0.675;
    const { point, up: offset } = eventAnchor(unit, mesh);
    const up = Vector3.Dot(point, upAxis);
    const labelUp = eventLabelUp(point.x, up + offset, halfWidth, reserved);
    reserved.push({ x: point.x, up: labelUp, halfWidth, halfHeight: labelStyles.event.height / 2 });
    addLabel(scene, eventLabels, text, point.add(upAxis.scale(labelUp - up)), 'event');
  };

  // Portrait focus can change the camera without advancing the combat revision.
  const layoutImpacts = () => {
    const camera = scene.activeCamera;
    if (!camera || !impacts.size) return;
    const key = [
      camera.getViewMatrix().updateFlag,
      camera.getProjectionMatrix().updateFlag,
      canvas.clientWidth,
      canvas.clientHeight,
    ].join(':');
    if (key === impactCameraKey) return;
    impactCameraKey = key;
    // Only labels already placed for this camera reserve space.
    for (const label of impacts.keys()) label.setEnabled(false);
    for (const [label, { foot, height }] of impacts) {
      const up = Vector3.Dot(foot, upAxis);
      const pixelsPerWorld = labelPixelScale(foot);
      const box = impactPlacement(
        { x: foot.x, up: up + height },
        pixelsPerWorld,
        actorReservations(foot, pixelsPerWorld),
        labelOpening(foot, pixelsPerWorld),
      );
      if (!box) continue;
      const size = label.getBoundingInfo().boundingBox.extendSize;
      label.scaling.set(box.halfWidth / size.x, box.halfHeight / size.y, 1);
      label.position.copyFrom(foot.add(upAxis.scale(box.up - up)));
      label.position.x = box.x;
      label.setEnabled(true);
    }
  };

  const previewMeshes: Mesh[] = [];
  const reachContourMaterial = new StandardMaterial('weapon-skill-reach-contour', scene);
  reachContourMaterial.disableLighting = true;
  reachContourMaterial.emissiveColor = new Color3(0.92, 0.73, 0.4);
  reachContourMaterial.backFaceCulling = false;
  reachContourMaterial.disableDepthWrite = true;
  const pathMaterial = new StandardMaterial('route-ochre', scene);
  pathMaterial.disableLighting = true;
  pathMaterial.emissiveColor = new Color3(0.86, 0.71, 0.42);
  const threatMaterial = new StandardMaterial('prepared-threat-rust', scene);
  threatMaterial.disableLighting = true;
  threatMaterial.emissiveColor = new Color3(0.89, 0.32, 0.18);
  const targetFill = new StandardMaterial('target-cell-wash', scene);
  targetFill.disableLighting = true;
  targetFill.emissiveColor = targetMaterial.emissiveColor;
  targetFill.alpha = 0.22;
  const threatFill = new StandardMaterial('threat-cell-wash', scene);
  threatFill.disableLighting = true;
  threatFill.emissiveColor = threatMaterial.emissiveColor;
  threatFill.alpha = 0.26;
  const updateHeightLabels = () => {
    // The survey grid also reveals heights. Keep occupied feet free of ground text.
    const inspectedCells = new Set(
      [hoveredTarget?.hex, selectedCell]
        .filter((hex): hex is CombatLabHex => hex != null)
        .map(HEX_KEY),
    );
    const occupiedCells = new Set(
      currentView.units
        .filter((unit) => unit.status === 'active')
        .map((unit) => HEX_KEY(unit.position)),
    );
    for (const label of heightLabels) {
      const key = HEX_KEY(label.metadata.combatHex);
      label.setEnabled(
        (inspectedCells.has(key) || (showFullGrid && !tileInfo.get(key)?.blocked)) &&
          !occupiedCells.has(key),
      );
    }
  };
  const tintUnitEdge = (
    unit: BattleUnit,
    plan: ReturnType<typeof markerPlan>,
    emphasizedIds: readonly (string | null | undefined)[],
  ) => {
    const edge = unitEdges.get(unit.id);
    if (!edge) return;
    edge.setEnabled(
      unit.status === 'active' &&
        (isNight || !!initialView.fieldLocation || emphasizedIds.includes(unit.id)),
    );
    const edgeMaterial = edge.material as StandardMaterial;
    edgeMaterial.alpha = emphasizedIds.includes(unit.id) || isNight ? 1 : 0.42;
    edgeMaterial.emissiveColor = {
      day: initialView.fieldLocation
        ? unit.sideId === currentView.controlledSideId
          ? new Color3(0.72, 0.9, 0.96)
          : new Color3(0.98, 0.8, 0.64)
        : Color3.White(),
      night: new Color3(0.67, 0.7, 0.74),
      hover: new Color3(1, 0.91, 0.68),
      target: new Color3(1, 0.69, 0.46),
    }[unitEdgeTone(unit, currentView, plan.hoveredUnitId, plan.attackableIds, isNight)];
  };
  const drawThreatArrow = (id: string, start: Vector3, end: Vector3) => {
    const direction = end.subtract(start);
    if (direction.lengthSquared() > 0.01) {
      const arrowTip = end.subtract(direction.normalize().scale(0.28));
      const back = arrowTip.subtract(direction.scale(0.24));
      const side = new Vector3(-direction.z, 0, direction.x).scale(0.15);
      for (const [name, points] of [
        ['shaft', [start, arrowTip]],
        ['head', [back.add(side), arrowTip, back.subtract(side)]],
      ] as const) {
        const line = MeshBuilder.CreateTube(
          `threat-${name}:${id}`,
          { path: [...points], radius: 0.025, tessellation: 6 },
          scene,
        );
        line.material = threatMaterial;
        line.isPickable = false;
        previewMeshes.push(line);
      }
    }
  };
  const threatDamageAnchor = (
    threat: NonNullable<BattleUnit['threat']>,
    target: { x: number; z: number },
    groundY: number,
  ) => {
    const targetHex = threat.targetHex;
    if (!targetHex) return new Vector3(target.x, groundY + 0.28, target.z + 0.45);
    const threatenedUnit = currentView.units.find(
      (candidate) =>
        candidate.id === threat.targetId &&
        candidate.status === 'active' &&
        HEX_KEY(candidate.position) === HEX_KEY(targetHex),
    );
    const threatenedFigure = threatenedUnit && unitMeshes.get(threatenedUnit.id);
    return threatenedFigure
      ? threatenedFigure.position.add(
          new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION)).scale(
            threatenedFigure.getBoundingInfo().boundingBox.extendSize.y + 0.25,
          ),
        )
      : new Vector3(target.x, groundY + 0.28, target.z + 0.45);
  };
  const renderThreat = (unit: BattleUnit) => {
    if (unit.status !== 'active' || !unit.threat) return;
    const figure = unitMeshes.get(unit.id);
    if (!figure) return;
    renderThreatVisual(unit, figure);
  };
  const renderThreatVisual = (unit: BattleUnit, figure: Mesh) => {
    const threat = unit.threat;
    if (!threat) return;
    const label = threat.retargeted === true ? 'Новое наведение' : 'Готовит удар';
    const labelPosition = figure.position.add(
      new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION)).scale(
        figure.getBoundingInfo().boundingBox.extendSize.y + 0.25,
      ),
    );
    if (!threat.targetHex) {
      addLabel(scene, threatLabels, label, labelPosition, 'danger');
      return;
    }
    const origin = AXIAL_TO_WORLD(unit.position);
    const target = AXIAL_TO_WORLD(threat.targetHex);
    const groundY = groundYFor(threat.targetHex);
    const start = new Vector3(origin.x, 0.19 + groundYFor(unit.position), origin.z);
    const end = new Vector3(target.x, groundY + 0.19, target.z);
    drawThreatArrow(unit.id, start, end);
    addLabel(scene, threatLabels, label, labelPosition, 'danger');
    const damageAnchor = threatDamageAnchor(threat, target, groundY);
    addLabel(
      scene,
      threatLabels,
      `Удар ${threat.damage.minimum}–${threat.damage.maximum} до брони`,
      damageAnchor,
      'danger',
    );
  };
  const fillMaterials = {
    preview: previewMaterial,
    selection: selectionMaterial,
    movement: movementAreaMaterial,
    'movement-attack': movementAreaMaterial,
    'movement-only': movementAreaMaterial,
    target: targetFill,
    threat: threatFill,
  };
  const borderColours = {
    grid: new Color3(0.77, 0.7, 0.55),
    blocked: blockedBorderMaterial.emissiveColor,
    friendly: friendlyRingMaterial.emissiveColor,
    enemy: enemyRingMaterial.emissiveColor,
    inspection: actorRingMaterial.emissiveColor,
    path: pathMaterial.emissiveColor,
    target: targetMaterial.emissiveColor,
    threat: threatMaterial.emissiveColor,
  };
  const clearPreviewMarkers = () => {
    for (const label of threatLabels.splice(0)) label.dispose(false, true);
    for (const mesh of previewMeshes.splice(0)) mesh.dispose(false, false);
  };
  const refreshFigureMarkers = (plan: ReturnType<typeof markerPlan>) => {
    const emphasizedIds = [
      plan.hoveredUnitId,
      selectedId,
      currentView.activation?.actorId,
      ...plan.attackableIds,
    ];
    for (const unit of currentView.units) tintUnitEdge(unit, plan, emphasizedIds);
    for (const unit of currentView.units) renderThreat(unit);
  };
  const applyCellStyles = (cells: ReturnType<typeof markerPlan>['cells']) => {
    const styles = new Map<string, BattleCellStyle>();
    for (const [key, style] of cells)
      styles.set(key, {
        fill: style.fill ? fillMaterials[style.fill] : null,
        border: style.border ? borderColours[style.border] : null,
        priority: style.priority,
        hatch: style.fill === 'movement-only',
      });
    cellGrid.paint(styles);
  };

  const reachContour = createReachContour(
    scene,
    reachContourMaterial,
    terrain.terrainByHex,
    canvas,
  );

  const actorReservations = (foot: Vector3, pixelsPerWorld: number): LabelBox[] => {
    const footImage = project(foot);
    const imageScale = (project(foot.add(upAxis)).z - footImage.z) * Math.sin(CAMERA_ELEVATION);
    const inActorPlane = (center: Vector3, halfWidth: number, halfHeight: number): LabelBox => {
      const image = project(center);
      const corner = project(
        center.add(new Vector3(halfWidth, 0, 0)).add(upAxis.scale(halfHeight)),
      );
      return {
        x: foot.x + (image.x - footImage.x) / imageScale,
        up:
          Vector3.Dot(foot, upAxis) +
          ((image.z - footImage.z) * Math.sin(CAMERA_ELEVATION)) / imageScale,
        halfWidth: (corner.x - image.x) / imageScale,
        halfHeight: ((corner.z - image.z) * Math.sin(CAMERA_ELEVATION)) / imageScale,
      };
    };
    const bodies = currentView.units
      .filter((unit) => unit.status === 'active')
      .map((unit) => {
        const art = spriteForUnit(unit);
        const scale = spriteScale(art) * fighterScale;
        const foot = animatedPoses.get(unit.id)?.foot ?? motionFoot(unit.position);
        const [left, top, right, lower] = spriteVisibleExtents(art);
        const center = new Vector3(
          foot.x +
            ((left + right) / 2 - art.footX) * scale * spriteMirror(art, unitFacings.get(unit.id)),
          foot.y,
          foot.z,
        ).add(upAxis.scale((art.footY - (top + lower) / 2) * scale));
        return inActorPlane(center, ((right - left) * scale) / 2, ((lower - top) * scale) / 2);
      });
    const vitals = [...unitMeshes.keys()]
      .map((id) => scene.getMeshByName(`unit-vitals:${id}`) as Mesh)
      .filter((mesh) => mesh?.isEnabled());
    const labels = [
      ...fixedLabels,
      ...heightLabels,
      ...[...statusMarkers.values()].map(({ mesh }) => mesh),
      ...threatLabels,
      ...eventLabels,
      ...vitals,
    ]
      .filter((mesh) => mesh.isEnabled())
      .map((mesh) => {
        const box = labelBox(mesh);
        return inActorPlane(mesh.position, box.halfWidth, box.halfHeight);
      });
    const viewport = scene.activeCamera!.viewport.toGlobal(
      engine.getRenderWidth(),
      engine.getRenderHeight(),
    );
    const projected = Vector3.Project(
      foot,
      Matrix.Identity(),
      scene.getTransformMatrix(),
      viewport,
    );
    const rect = canvas.getBoundingClientRect();
    const screenX = (projected.x * rect.width) / engine.getRenderWidth();
    const screenY = (projected.y * rect.height) / engine.getRenderHeight();
    const hud = [
      ...canvas
        .closest('.battle-view')!
        .querySelectorAll(
          '.battle-top-band, .battle-action-dock, .battle-target-forecast, .battle-unit-card, .battle-overview-unit',
        ),
    ]
      .filter((node) => node.getClientRects().length > 0)
      .map((node) => {
        const box = node.getBoundingClientRect();
        return {
          x: foot.x + ((box.left + box.right) / 2 - rect.left - screenX) / pixelsPerWorld,
          up:
            Vector3.Dot(foot, upAxis) +
            (screenY - ((box.top + box.bottom) / 2 - rect.top)) / pixelsPerWorld,
          halfWidth: box.width / pixelsPerWorld / 2,
          halfHeight: box.height / pixelsPerWorld / 2,
        };
      });
    return [...bodies, ...labels, ...hud];
  };
  const labelBox = (mesh: Mesh): LabelBox => ({
    x: mesh.position.x,
    up: Vector3.Dot(mesh.position, upAxis),
    halfWidth: mesh.getBoundingInfo().boundingBox.extendSize.x * Math.abs(mesh.scaling.x),
    halfHeight: mesh.getBoundingInfo().boundingBox.extendSize.y * mesh.scaling.y,
  });
  const labelPixelScale = (point: Vector3): number => {
    const projectedUp = project(point.add(upAxis)).z - project(point).z;
    return (
      (projectedUp * Math.sin(CAMERA_ELEVATION) * canvas.clientHeight) /
      (2 * scene.activeCamera!.orthoTop!)
    );
  };
  const labelOpening = (point: Vector3, pixelsPerWorld: number): LabelBox => {
    const { viewport, safeTop, safeBottom } = cameraOpening();
    const projected = Vector3.Project(
      point,
      Matrix.Identity(),
      scene.getTransformMatrix(),
      scene.activeCamera!.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()),
    );
    const screenX = (projected.x * viewport.width) / engine.getRenderWidth();
    const screenY = (projected.y * viewport.height) / engine.getRenderHeight();
    return {
      x: point.x,
      up: Vector3.Dot(point, upAxis) + (screenY - (safeTop + safeBottom) / 2) / pixelsPerWorld,
      halfWidth: Math.min(screenX - 8, viewport.width - screenX - 8) / pixelsPerWorld,
      halfHeight: (safeBottom - safeTop) / 2 / pixelsPerWorld,
    };
  };
  const placeActorMarker = () => {
    if (!actorMarker || !scene.activeCamera) return;
    const { descriptor, badge, ring, width } = actorMarker;
    const unit = currentView.units.find(({ id }) => id === descriptor.id)!;
    const art = spriteForUnit(unit);
    const scale = spriteScale(art) * fighterScale;
    const occupied = motionFoot(unit.position);
    const activeFoot = animatedPoses.get(unit.id)?.foot;
    const foot = activeFoot ? new Vector3(activeFoot.x, activeFoot.y, activeFoot.z) : occupied;
    const pixelsPerWorld = labelPixelScale(foot);
    badge.scaling.set(width / pixelsPerWorld, 34 / pixelsPerWorld, 1);
    const footUp = Vector3.Dot(foot, upAxis);
    const halfHeight = 17 / pixelsPerWorld;
    const reserved = actorReservations(foot, pixelsPerWorld);
    const placementKey = JSON.stringify([
      scene.activeCamera.getViewMatrix().updateFlag,
      scene.activeCamera.getProjectionMatrix().updateFlag,
      canvas.clientWidth,
      canvas.clientHeight,
      foot.x,
      foot.y,
      foot.z,
      reserved,
    ]);
    if (actorPlacementKey === placementKey) return;
    actorPlacementKey = placementKey;
    const minimumUp = footUp + (art.footY - art.visibleBounds[1]) * scale + halfHeight + 0.08;
    const placement = actorBadgePlacement(
      {
        x: foot.x,
        up: minimumUp,
        halfWidth: width / pixelsPerWorld / 2,
        halfHeight,
      },
      reserved,
      labelOpening(foot, pixelsPerWorld),
      minimumUp,
      // Clear the vital strip, but never point at the fighter in the rank behind.
      minimumUp + 2 * halfHeight,
    );
    ring.position.copyFrom(occupied);
    ring.position.y += 0.13;
    applyActorBadgePlacement(badge, placement, foot, upAxis);
  };
  // Vitals and ground-linked DOM letters must be laid out before reservations are read.
  scene.onBeforeCameraRenderObservable.add(() => {
    layoutImpacts();
    placeActorMarker();
  });
  const clearActorMarker = () => {
    actorMarker?.dispose();
    actorMarker = null;
    actorMarkerLabels.length = 0;
  };
  const syncActorMarker = (descriptor: ReturnType<typeof markerPlan>['actor']) => {
    actorPlacementKey = '';
    const key = actorMarkerKey(descriptor, currentView.controlledSideId);
    if (retainedActorKey !== key) {
      clearActorMarker();
      retainedActorKey = key;
      if (descriptor) {
        actorMarker = createActorMarker(
          scene,
          descriptor,
          currentView.controlledSideId,
          currentView.sides?.map((side) => side.id),
        );
        actorMarkerLabels.push(actorMarker.badge);
      }
    }
    placeActorMarker();
  };

  const updateMarkers = () => {
    clearPreviewMarkers();
    updateHeightLabels();
    const plan = markerPlan(currentView, initialTiles, {
      selectedId,
      selectedSkill,
      selectedCell,
      hoveredTarget,
      highlightedId,
      showFullGrid,
    });
    refreshFigureMarkers(plan);
    syncActorMarker(plan.actor);
    applyCellStyles(plan.cells);
    reachContour.setCells(plan.reachCells);
  };

  const pickFrom = (hit: PickingInfo | null) => {
    const target = targetFrom(hit);
    if (target?.unitId) callbacks.onSelectUnit(target.unitId);
    else if (target) callbacks.onSelectHex({ ...target.hex });
  };
  const pickAt = (x: number, y: number) => {
    const hits = scene.multiPick(x, y, (mesh) => mesh.isPickable && mesh.isEnabled()) ?? [];
    // Rendered sprites cover terrain regardless of geometric plane distance.
    // Inspect the nearest visible entity first using the renderer's foot order.
    const figures = hits.filter(
      (hit) => (hit.pickedMesh?.metadata as { combatUnitId?: string } | null)?.combatUnitId,
    );
    const figureHit = figures
      .toSorted((left, right) => compareObjects(right.pickedMesh!, left.pickedMesh!))
      .find(isOpaqueFigureHit);
    if (figureHit) return figureHit;
    const groundHit = hits
      .filter(
        (hit) => !(hit.pickedMesh?.metadata as { combatUnitId?: string } | null)?.combatUnitId,
      )
      .toSorted((left, right) => left.distance - right.distance)[0];
    if (groundHit) return groundHit;
    return pickTerrainSeam(x, y);
  };
  const pickTerrainSeam = (x: number, y: number) => {
    // Subpixel tolerance samples the same connected surface, never a separate level plane.
    for (const [dx, dy] of [
      [0.2, 0],
      [-0.2, 0],
      [0, 0.2],
      [0, -0.2],
    ]) {
      const nearby = scene.pick(x + dx!, y + dy!, (mesh) => mesh.name.startsWith('ground:'));
      if (nearby?.hit) return nearby;
    }
    return null;
  };
  const spriteMaskForHit = (hit: PickingInfo) => {
    const url = hit.pickedMesh?.metadata?.combatSpriteUrl;
    return typeof url === 'string' ? spriteMasks.get(url) : undefined;
  };
  const isOpaqueFigureHit = (hit: PickingInfo) => {
    const uv = hit.getTextureCoordinates();
    const mask = spriteMaskForHit(hit);
    return !!uv && !!mask && opaqueSpritePixel(mask, uv);
  };
  const occupantAt = (hex: CombatLabHex) =>
    currentView.units.find(
      (candidate) => candidate.status === 'active' && HEX_KEY(candidate.position) === HEX_KEY(hex),
    )?.id ?? null;
  const hitMetadata = (hit: PickingInfo | null) => {
    return hit?.pickedMesh?.metadata as {
      combatUnitId?: string;
      combatHex?: CombatLabHex;
    } | null;
  };
  const anchorForId = (unitId: string | null) =>
    fieldAnchor(unitId ? unitMeshes.get(unitId) : undefined);
  const targetFrom = (hit: PickingInfo | null): BattleFieldTarget | null => {
    const metadata = hitMetadata(hit);
    if (!metadata?.combatHex) return null;
    const hex = metadata.combatHex;
    // Opaque sprite hits win above; uncovered pixels of an occupied cell address
    // its living occupant through the same hover/inspection/action target.
    const unitId = metadata.combatUnitId ?? occupantAt(hex);
    return anchoredTarget(hex, unitId);
  };
  const anchoredTarget = (hex: CombatLabHex, unitId: string | null): BattleFieldTarget => {
    const anchor = anchorForId(unitId);
    return { hex, unitId, ...(anchor ? { anchor } : {}) };
  };
  const fieldAnchor = (unit: Mesh | undefined): BattleFieldTarget['anchor'] => {
    let anchor: BattleFieldTarget['anchor'];
    if (!unit || !scene.activeCamera) return undefined;
    {
      const above = unit.position.add(
        new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION)).scale(
          unit.getBoundingInfo().boundingBox.extendSize.y + 0.7,
        ),
      );
      const point = Vector3.Project(
        above,
        Matrix.Identity(),
        scene.getTransformMatrix(),
        scene.activeCamera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()),
      );
      const rect = canvas.getBoundingClientRect();
      const targetPoint = Vector3.Project(
        above.subtract(
          new Vector3(0, Math.cos(CAMERA_ELEVATION), Math.sin(CAMERA_ELEVATION)).scale(0.58),
        ),
        Matrix.Identity(),
        scene.getTransformMatrix(),
        scene.activeCamera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()),
      );
      anchor = {
        x: Math.max(
          118,
          Math.min(rect.width - 118, (point.x * rect.width) / engine.getRenderWidth()),
        ),
        y: Math.max(
          100,
          Math.min(rect.height - 8, (point.y * rect.height) / engine.getRenderHeight()),
        ),
        targetY: (targetPoint.y * rect.height) / engine.getRenderHeight(),
      };
      const reserved = [
        ...unitMeshes.values(),
        ...eventLabels,
        ...threatLabels,
        ...actorMarkerLabels,
      ]
        .filter((mesh) => mesh.isEnabled())
        .map((mesh) => {
          const corners = mesh.getBoundingInfo().boundingBox.vectorsWorld.map((corner) => {
            const projected = Vector3.Project(
              corner,
              Matrix.Identity(),
              scene.getTransformMatrix(),
              scene.activeCamera!.viewport.toGlobal(
                engine.getRenderWidth(),
                engine.getRenderHeight(),
              ),
            );
            return {
              x: (projected.x * rect.width) / engine.getRenderWidth(),
              y: (projected.y * rect.height) / engine.getRenderHeight(),
            };
          });
          return {
            left: Math.min(...corners.map(({ x }) => x)),
            right: Math.max(...corners.map(({ x }) => x)),
            top: Math.min(...corners.map(({ y }) => y)),
            bottom: Math.max(...corners.map(({ y }) => y)),
          };
        });
      anchor = avoidAnchorOverlap(anchor, reserved);
    }
    return anchor;
  };

  const hoverAt = (event: PointerEvent) => {
    if (event.buttons !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const target = targetFrom(pickAt(event.clientX - rect.left, event.clientY - rect.top));
    if (sameFieldTarget(target, hoveredTarget)) return;
    hoveredTarget = target;
    callbacks.onHover(target);
    updateMarkers();
  };
  const clearHover = () => {
    hoveredTarget = null;
    callbacks.onHover(null);
    updateMarkers();
  };
  const preventContextMenu = (event: MouseEvent) => event.preventDefault();
  canvas.addEventListener('pointermove', hoverAt);
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('pointerdown', clearHover);
  canvas.addEventListener('wheel', clearHover, { capture: true, passive: true });
  canvas.addEventListener('keydown', clearHover);
  canvas.addEventListener('contextmenu', preventContextMenu);
  const refuseSkill = (reason: string | null | undefined) =>
    callbacks.onRefusal?.(reason ?? 'Выберите допустимую цель приёма');
  const useSelectedSkill = (skillId: CombatLabSkillId, targetId: string | null | undefined) => {
    const preview = currentView.skillPreview?.find(
      (row) => row.skillId === skillId && row.targetId === targetId,
    );
    if (preview?.legal) callbacks.onAct({ type: 'use-skill', skillId, targetId: preview.targetId });
    else refuseSkill(preview?.reason);
  };
  const attackUnitIfLegal = (id: string) => {
    if (currentView.attackPreview?.some(({ targetId }) => targetId === id))
      callbacks.onAct({ type: 'attack', targetId: id });
  };
  const actAtTarget = (target: BattleFieldTarget | null) => {
    if (!target) return;
    const unit = currentView.units.find(
      ({ id, status }) => id === target.unitId && status === 'active',
    );
    if (unit) {
      attackUnitIfLegal(unit.id);
    } else if (currentView.movementPreview?.some(({ to }) => HEX_KEY(to) === HEX_KEY(target.hex)))
      callbacks.onAct({ type: 'move', to: target.hex });
  };
  const cameraLimits = { maxZoom: 17, bounds: { ...mapBounds } };
  const camera = mountThreeQuarterCamera(scene, engine, canvas, {
    elevation: CAMERA_ELEVATION,
    ...(!fieldPainting && { perspective }),
    bounds: cameraLimits.bounds,
    get maxZoom() {
      return cameraLimits.maxZoom;
    },
    minZoom: 2.2,
    pick: pickAt,
    pickGround: (x, y) => {
      const hit = scene.pick(
        x,
        y,
        (mesh) => mesh.name.startsWith('ground:') || mesh.name.startsWith('ground-side:'),
      );
      return hit?.hit ? hit.pickedPoint : null;
    },
    panButtons: [0, 1],
    onPick: pickFrom,
    onSecondaryPick(hit) {
      const target = targetFrom(hit);
      if (selectedSkill) useSelectedSkill(selectedSkill, target?.unitId);
      else actAtTarget(target);
    },
  });
  // Both overview and unit focus use the opening between the actual HUD panels.
  const cameraOpening = () => {
    const viewport = canvas.getBoundingClientRect();
    const surface = canvas.closest('.battle-view') ?? canvas.parentElement!;
    const safeTop = Math.max(
      16,
      ...[...surface.querySelectorAll('.battle-top-band')].map(
        (node) => node.getBoundingClientRect().bottom - viewport.top + 4,
      ),
    );
    const safeBottom = Math.min(
      viewport.height - 16,
      ...[...surface.querySelectorAll('.battle-action-dock')].map(
        (node) => node.getBoundingClientRect().top - viewport.top - 4,
      ),
    );
    return { viewport, safeTop, safeBottom };
  };
  const projectedField = scene.meshes
    .filter((mesh) => mesh.name.startsWith('ground:'))
    .flatMap((mesh) => {
      const vertices = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      const world = mesh.computeWorldMatrix(true);
      return Array.from({ length: vertices.length / 3 }, (_, index) =>
        project(Vector3.TransformCoordinates(Vector3.FromArray(vertices, index * 3), world)),
      );
    });
  const fieldBounds = {
    minX: Math.min(...projectedField.map((point) => point.x)),
    maxX: Math.max(...projectedField.map((point) => point.x)),
    minZ: Math.min(...projectedField.map((point) => point.z)),
    maxZ: Math.max(...projectedField.map((point) => point.z)),
  };
  const usesCampaignCamera = () =>
    currentView.sceneEnvironment === 'open-field' && currentView.viewerSideKnown;
  // Full-field limits stay registered to the painting. Only crop the opening
  // when the overview leaves less than a health strip per cell.
  const compactCampaign = () =>
    !!fieldPainting &&
    !currentView.frameAllUnits &&
    usesCampaignCamera() &&
    canvas.clientHeight / (2 * cameraLimits.maxZoom) < MIN_VITAL_PIXELS_PER_WORLD_UNIT;
  // fallow-ignore-next-line complexity
  const overviewBounds = (
    units = currentView.units,
    fullField = true,
    includeInactive = false,
    landmarks: readonly ReturnType<typeof spriteFigureBounds>[] = [],
  ) => {
    const { viewport, safeTop, safeBottom } = cameraOpening();
    const figures = [
      ...(fieldPainting && fullField ? initialView.units : units)
        .filter((unit) => includeInactive || unit.status === 'active')
        .map((unit) =>
          spriteFigureBounds(
            unit,
            groundYFor(unit.position),
            project,
            fighterScale,
            unitFacings.get(unit.id),
          ),
        ),
      ...landmarks,
    ];
    const frame = battleFrameBounds({
      mapBounds: spriteFrameMapBounds(fullField, fieldBounds, figures),
      figures,
      width: viewport.width,
      height: viewport.height,
      safeTop,
      safeBottom,
      badge:
        !fullField &&
        !compactCampaign() &&
        actorMarker &&
        units.some((unit) => unit.id === actorMarker?.descriptor.id)
          ? { width: actorMarker.width, height: 34 }
          : undefined,
      elevation: CAMERA_ELEVATION,
    });
    if (!frame || !fullField) return frame;
    const limits = battleCameraLimits(
      frame,
      viewport.width,
      viewport.height,
      CAMERA_ELEVATION,
      !!fieldPainting,
    );
    if (fieldPainting) {
      const painting =
        location === 'fold' && !initialView.frameAllUnits
          ? sheepfoldPainting(limits.bounds, fieldBounds, CAMERA_ELEVATION)
          : battlePainting(limits.bounds, CAMERA_ELEVATION, FIELD_WIDTH / FIELD_HEIGHT);
      if (
        track &&
        location &&
        (siteCenter.x !== painting.x ||
          siteCenter.y !== painting.up ||
          siteSize.x !== painting.width)
      ) {
        const ctx = track.getContext() as unknown as CanvasRenderingContext2D;
        const scale = FIELD_WIDTH / painting.width;
        ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
        paintFieldTrack(ctx, location, {
          origin: {
            x: FIELD_WIDTH / 2 - painting.x * scale,
            y: FIELD_HEIGHT / 2 + painting.up * scale,
          },
          scale: scale * BATTLE_LAYOUT.spacing,
          sin: Math.sin(CAMERA_ELEVATION),
          width: FIELD_WIDTH,
          height: FIELD_HEIGHT,
        });
        track.update(true);
      }
      siteSize.set(painting.width, painting.height);
      siteCenter.set(painting.x, painting.up);
    }
    cameraLimits.maxZoom = limits.maxZoom;
    Object.assign(cameraLimits.bounds, limits.bounds);
    // Extend only the quiet camera-facing apron; projected artwork/terrain stay registered.
    const base = terrain.apron.getBoundingInfo().boundingBox.extendSize;
    terrain.apron.scaling.set(
      ((limits.bounds.maxX - limits.bounds.minX) * apronScale * 1.01) / (2 * base.x),
      1,
      ((limits.bounds.maxZ - limits.bounds.minZ) * apronScale * Math.sin(CAMERA_ELEVATION) * 1.01) /
        (2 * base.z),
    );
    const up =
      ((limits.bounds.minZ + limits.bounds.maxZ) / 2 - centerZ) * Math.sin(CAMERA_ELEVATION);
    terrain.apron.position.set(
      (limits.bounds.minX + limits.bounds.maxX) / 2,
      up * apronScale * Math.cos(CAMERA_ELEVATION) - apronDepth * Math.sin(CAMERA_ELEVATION),
      centerZ +
        up * apronScale * Math.sin(CAMERA_ELEVATION) +
        apronDepth * Math.cos(CAMERA_ELEVATION),
    );
    // Apron x must use the same reference projection as its vertical displacement.
    terrain.apron.position.x =
      perspective.targetX + (terrain.apron.position.x - perspective.targetX) * apronScale;
    return frame;
  };
  let overview = false;
  const frameBattle = () => {
    const frameAllUnits =
      overview || currentView.frameAllUnits || gates.length > 0 || !!fieldPainting;
    const campaignSubjects = usesCampaignCamera()
      ? campaignActivationFrameSubjects(currentView)
      : [];
    const bounds = overviewBounds(
      frameAllUnits
        ? currentView.units
        : campaignSubjects.length
          ? campaignSubjects
          : initialFrameUnits(currentView),
      overview || (!!fieldPainting && !currentView.frameAllUnits && !compactCampaign()),
      false,
      gates,
    );
    if (!bounds) return;
    if (fieldPainting && currentView.frameAllUnits && !overview) {
      // Leave space outside the flanks while retaining the tighter opening on large maps.
      const field = cameraLimits.bounds;
      const widen = (tight: number, full: number) => tight + (full - tight) * (track ? 0.66 : 0.4);
      const x = widen(bounds.minX, (field.minX + field.maxX) / 2);
      camera.fit(
        {
          minX: x,
          maxX: x,
          minZ: widen(bounds.minZ, field.minZ),
          maxZ: widen(bounds.maxZ, field.maxZ),
        },
        0,
      );
      return;
    }
    if (frameAllUnits || usesCampaignCamera()) {
      camera.fit(bounds, 0);
      return;
    }
    const mid = (bounds.minZ + bounds.maxZ) / 2;
    const half = ((bounds.maxZ - bounds.minZ) / 2) * 0.86;
    camera.fit({ ...bounds, minZ: mid - half, maxZ: mid + half }, 0);
  };
  let focusedId: string | null = null;
  const focusUnit = (id: string) => {
    const subjects = portraitFrameSubjects(currentView, id);
    if (!subjects.length) return;
    const bounds = overviewBounds(subjects, false, true);
    if (!bounds) return;
    camera.fit(bounds, 0);
    focusedId = id;
    cameraMoved = false;
  };
  const frameDefault = () => {
    if (focusedId) focusUnit(focusedId);
    else frameBattle();
  };
  let cameraMoved = false;
  const keepSubjectsInFrame = (subjects: readonly BattleUnit[]) => {
    if (!subjects.length) return;
    const { viewport, safeTop, safeBottom } = cameraOpening();
    const renderWidth = engine.getRenderWidth();
    const renderHeight = engine.getRenderHeight();
    const cameraViewport = scene.activeCamera!.viewport.toGlobal(renderWidth, renderHeight);
    scene.updateTransformMatrix(true);
    const projectToCanvas = (point: Vector3) => {
      const pixel = Vector3.Project(
        point,
        Matrix.Identity(),
        scene.getTransformMatrix(),
        cameraViewport,
      );
      return {
        x: (pixel.x * viewport.width) / renderWidth,
        y: (pixel.y * viewport.height) / renderHeight,
      };
    };
    const allVisible = subjects.every((unit) => {
      const foot = motionFoot(unit.position);
      const art = spriteForUnit(unit);
      const mirror = spriteMirror(art, unitFacings.get(unit.id));
      return spriteGeometry(art, fighterScale).corners.every(({ x, up }) => {
        const point = foot.add(upAxis.scale(up));
        point.x += x * mirror;
        const pixel = projectToCanvas(point);
        return (
          pixel.x >= 24 &&
          pixel.x <= viewport.width - 24 &&
          pixel.y >= safeTop + 18 &&
          pixel.y <= safeBottom
        );
      });
    });
    if (allVisible) return;
    const bounds = overviewBounds(subjects, false, true);
    if (bounds) camera.fit(bounds, 0);
  };
  const markWheel = (event: WheelEvent) => {
    if (event.deltaY !== 0) cameraMoved = true;
  };
  const battleSurface = canvas.closest('.battle-view')!;
  const modifiedKey = (event: KeyboardEvent) =>
    [event.altKey, event.ctrlKey, event.metaKey].some(Boolean);
  const showOverview = () => {
    focusedId = null;
    cameraMoved = true;
    overview = true;
    frameBattle();
  };
  const onOverviewKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    const control = target?.closest(
      'input, textarea, select, [contenteditable="true"], .battle-log-content',
    );
    if (modifiedKey(event) || control || event.code !== 'Home') return;
    event.preventDefault();
    showOverview();
  };
  const markKey = (event: KeyboardEvent) => {
    if (modifiedKey(event)) return;
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
        event.code,
      )
    )
      cameraMoved = true;
  };
  let cameraPress: { x: number; y: number } | null = null;
  const rememberCameraPress = (event: PointerEvent) => {
    cameraPress = [0, 1].includes(event.button) ? { x: event.clientX, y: event.clientY } : null;
  };
  const releaseCameraPress = () => {
    cameraPress = null;
  };
  const markDrag = (event: PointerEvent) => {
    if (!cameraPress || event.buttons === 0) return;
    if (Math.hypot(event.clientX - cameraPress.x, event.clientY - cameraPress.y) > 5)
      cameraMoved = true;
  };
  canvas.addEventListener('wheel', markWheel, { passive: true, capture: true });
  canvas.addEventListener('keydown', markKey);
  battleSurface.addEventListener('keydown', onOverviewKey as EventListener);
  canvas.addEventListener('pointerdown', rememberCameraPress);
  canvas.addEventListener('pointerup', releaseCameraPress);
  canvas.addEventListener('pointercancel', releaseCameraPress);
  canvas.addEventListener('pointermove', markDrag);
  overviewBounds();
  frameDefault();
  scene.updateTransformMatrix(true);
  canvas.setAttribute('aria-label', 'Поле боя с выбором бойца или клетки');

  unitMeshesForView(initialView);
  updateMarkers();
  renderEvents(initialView);
  frameDefault();
  const resizeObserver = new ResizeObserver(() => {
    impactCameraKey = '';
    engine.resize();
    overviewBounds();
    if (!cameraMoved && !motion) frameDefault();
    else camera.clampToBounds();
  });
  resizeObserver.observe(canvas);
  for (const band of battleSurface.querySelectorAll('.battle-top-band, .battle-action-dock'))
    resizeObserver.observe(band);
  // Decoded sprite masks can precede the GPU textures and their shaders.
  scene.onAfterRenderObservable.addOnce(callbacks.onFirstFrame);
  const startRendering = () => {
    if (scene.isDisposed) return;
    engine.runRenderLoop(() => {
      if (scene.isDisposed) return;
      playMotionFrame();
      scene.render();
    });
  };
  // Babylon's two-minute default can outlast the player's entire turn.
  scene.onReadyTimeoutDuration = 3000;
  scene.onReadyTimeoutObservable.addOnce(startRendering);
  scene.executeWhenReady(startRendering);

  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    delete canvas.dataset['animating'];
    signal?.removeEventListener('abort', destroy);
    canvas.removeEventListener('pointermove', hoverAt);
    canvas.removeEventListener('pointerleave', clearHover);
    canvas.removeEventListener('pointerdown', clearHover);
    canvas.removeEventListener('wheel', clearHover, true);
    canvas.removeEventListener('keydown', clearHover);
    canvas.removeEventListener('contextmenu', preventContextMenu);
    resizeObserver.disconnect();
    canvas.removeEventListener('wheel', markWheel, true);
    canvas.removeEventListener('keydown', markKey);
    battleSurface.removeEventListener('keydown', onOverviewKey as EventListener);
    canvas.removeEventListener('pointerdown', rememberCameraPress);
    canvas.removeEventListener('pointerup', releaseCameraPress);
    canvas.removeEventListener('pointercancel', releaseCameraPress);
    canvas.removeEventListener('pointermove', markDrag);
    clearActorMarker();
    fieldVitals.destroy();
    reachContour.dispose();
    camera.dispose();
    engine.stopRenderLoop();
    scene.dispose();
    releaseCanvasEngine(canvas);
  };
  signal?.addEventListener('abort', destroy, { once: true });

  const updateLighting = (night: boolean) => {
    if (isNight === night) return;
    isNight = night;
    const values = night
      ? {
          clear: new Color4(0.025, 0.031, 0.044, 1),
          intensity: 0.78,
          ground: new Color3(0.32, 0.4, 0.53),
        }
      : { clear: new Color4(0.075, 0.067, 0.057, 1), intensity: 0.98, ground: Color3.White() };
    scene.clearColor = values.clear;
    light.intensity = values.intensity;
    environment.setNight(night);
    terrain.setNight(night);
  };
  const followActivation = (previousActor: string | undefined, recheckSubjects = false) => {
    const actorId = currentView.activation?.actorId;
    if (!actorId || cameraMoved) return;
    if (usesCampaignCamera()) {
      if (actorId === previousActor && !recheckSubjects) return;
      focusedId = null;
      keepSubjectsInFrame(campaignActivationFrameSubjects(currentView));
    } else if (actorId !== previousActor) {
      focusUnit(actorId);
    }
  };
  return {
    focusUnit,
    showOverview,
    setHighlightedUnit(id) {
      if (destroyed || highlightedId === id) return;
      highlightedId = id;
      updateMarkers();
    },
    update(view, nextSelectedId, nextSelectedCell, night, fullGrid, selectedSkillId = null) {
      const previousRevision = currentView.viewRevision;
      const changedRevision = previousRevision !== view.viewRevision;
      const previousActor = currentView.activation?.actorId;
      if (changedRevision) {
        const clip = reducedMotion.matches
          ? undefined
          : planBattleMotion(currentView, view, motionFoot, fighterScale);
        motion = clip
          ? { clip, startedAt: performance.now(), previousActor, previousRevision }
          : undefined;
        if (motion) {
          clearEventLabels();
          canvas.dataset['animating'] = 'true';
        } else {
          delete canvas.dataset['animating'];
          unitFacings = battleFacings(view, motionFoot, project);
        }
        animatedPoses = new Map();
        arrow.setEnabled(false);
      }
      showFullGrid = fullGrid;
      currentView = view;
      selectedSkill = selectedSkillId;
      selectedId = nextSelectedId;
      selectedCell = nextSelectedCell;
      updateLighting(night);
      unitMeshesForView(view);
      if (changedRevision) clearHover();
      else updateMarkers();
      if (changedRevision && motion && !cameraMoved) {
        const retained = usesCampaignCamera() ? campaignActivationFrameSubjects(currentView) : [];
        keepSubjectsInFrame(motionFrameSubjects(currentView, retained));
      }
      if (motion) playMotionFrame();
      else {
        followActivation(previousActor, changedRevision && !!view.motion?.length);
        renderEvents(view, previousRevision);
      }
    },
    destroy,
  };
}

/** Keep a failed overhead placement explicit instead of drawing an overlapping plaque. */
function applyActorBadgePlacement(
  badge: Mesh,
  placement: LabelBox | null,
  foot: Vector3,
  upAxis: Vector3,
) {
  badge.setEnabled(placement !== null);
  badge.metadata.actorBadgePlacement = placement ? 'placed' : 'no-overhead-space';
  if (!placement) return;
  badge.position.copyFrom(foot.add(upAxis.scale(placement.up - Vector3.Dot(foot, upAxis))));
  badge.position.x = placement.x;
  badge.computeWorldMatrix(true);
}

/** Keep the ring on the ground and the collision-checked name above scenery. */
function createActorMarker(
  scene: Scene,
  descriptor: NonNullable<ReturnType<typeof markerPlan>['actor']>,
  controlledSideId: string,
  sideIds: readonly string[] = [],
) {
  const side =
    sideIds.length > 2
      ? battleSideColor(descriptor.sideId, sideIds)
      : descriptor.sideId === controlledSideId
        ? '#9bb9c2'
        : '#cf927c';
  const badgeTexture = new DynamicTexture('actor-name', { width: 1024, height: 68 }, scene, false);
  const context = badgeTexture.getContext() as unknown as CanvasRenderingContext2D;
  context.font = 'bold 28px sans-serif';
  const width = Math.ceil(context.measureText(descriptor.name).width / 2) + 24;
  const textureWidth = width * 2;
  badgeTexture.scaleTo(textureWidth, 68);
  context.fillStyle = '#171b1c';
  context.fillRect(1, 1, textureWidth - 2, 44);
  context.strokeStyle = side;
  context.lineWidth = 3;
  context.strokeRect(2, 2, textureWidth - 4, 42);
  context.font = 'bold 28px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#f4ead5';
  context.fillText(descriptor.name, textureWidth / 2, 23);
  context.beginPath();
  context.moveTo(textureWidth / 2 - 12, 48);
  context.lineTo(textureWidth / 2, 61);
  context.lineTo(textureWidth / 2 + 12, 48);
  context.strokeStyle = '#171b1c';
  context.lineWidth = 10;
  context.stroke();
  context.strokeStyle = side;
  context.lineWidth = 5;
  context.stroke();
  badgeTexture.update();
  const ringTexture = new DynamicTexture('actor-foot-ring', 128, scene, false);
  const ringContext = ringTexture.getContext() as unknown as CanvasRenderingContext2D;
  ringContext.beginPath();
  ringContext.arc(64, 64, 51, 0, 2 * Math.PI);
  ringContext.strokeStyle = '#171b1c';
  ringContext.lineWidth = 16;
  ringContext.stroke();
  ringContext.strokeStyle = side;
  ringContext.lineWidth = 7;
  ringContext.stroke();
  ringTexture.update();
  const makePlane = (name: string, texture: DynamicTexture) => {
    texture.hasAlpha = true;
    const material = new StandardMaterial(name, scene);
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    material.specularColor = Color3.Black();
    const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, scene);
    mesh.material = material;
    mesh.renderingGroupId = 0;
    mesh.alphaIndex = 100;
    mesh.isPickable = false;
    mesh.metadata = { actorMarkerId: descriptor.id };
    return mesh;
  };
  const badge = makePlane('actor-chevron-name', badgeTexture);
  badge.renderingGroupId = 2;
  badge.rotation.x = CAMERA_ELEVATION;
  const ring = makePlane('actor-foot-ring', ringTexture);
  ring.rotation.x = Math.PI / 2;
  ring.scaling.set(1.05, 1.05, 1);
  return {
    descriptor,
    badge,
    ring,
    width,
    dispose() {
      badge.dispose(false, true);
      ring.dispose(false, true);
    },
  };
}

function addLabel(
  scene: Scene,
  collection: Mesh[],
  text: string,
  position: Vector3,
  tone: keyof typeof labelStyles,
): Mesh {
  const style = labelStyles[tone];
  const labelWidth = style.textureWidth;
  const texture = new DynamicTexture(
    `label:${text}`,
    { width: labelWidth, height: 64 },
    scene,
    false,
  );
  texture.hasAlpha = true;
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  context.clearRect(0, 0, labelWidth, 64);
  context.fillStyle = style.fill;
  context.strokeStyle = style.stroke;
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(3, 3, labelWidth - 6, 58, 8);
  context.fill();
  context.stroke();
  context.fillStyle = '#efe3c7';
  context.font = style.font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, labelWidth / 2, 32, labelWidth - 18);
  texture.update();
  const material = new StandardMaterial(`label-material:${text}`, scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.emissiveColor = Color3.White();
  material.backFaceCulling = false;
  material.specularColor = Color3.Black();
  const label = MeshBuilder.CreatePlane(
    `label:${text}`,
    {
      width: tone !== 'height' && text.startsWith('ШАГ') ? 0.95 : style.width,
      height: style.height,
    },
    scene,
  );
  label.position.copyFrom(position);
  label.billboardMode = Mesh.BILLBOARDMODE_ALL;
  label.material = material;
  label.isPickable = false;
  label.renderingGroupId = 2;
  collection.push(label);
  return label;
}

type TerminalMarkerUnit = Pick<BattleUnit, 'id' | 'status' | 'position' | 'incapacitated'>;
type TerminalMarker = { readonly signature: string; readonly mesh: Mesh };

/** Keep terminal plaques alive while their public status and ground position stay unchanged. */
function reconcileTerminalMarkers(
  units: readonly TerminalMarkerUnit[],
  markers: Map<string, TerminalMarker>,
  createMarker: (unit: TerminalMarkerUnit) => Mesh,
) {
  const liveIds = new Set(units.map(({ id }) => id));
  for (const [id, marker] of markers) {
    if (!liveIds.has(id)) {
      marker.mesh.dispose(false, true);
      markers.delete(id);
    }
  }

  for (const unit of units) {
    const existing = markers.get(unit.id);
    if (unit.status === 'active') {
      existing?.mesh.dispose(false, true);
      markers.delete(unit.id);
      continue;
    }

    const signature = `${unit.status}:${unit.position.q},${unit.position.r}`;
    if (existing?.signature === signature) continue;
    existing?.mesh.dispose(false, true);
    markers.set(unit.id, { signature, mesh: createMarker(unit) });
  }
}

export function initialFrameUnits(view: BattlePresentationView) {
  const standing = view.units.filter((u) => u.status === 'active');
  const allies = standing.filter((u) => u.sideId === view.controlledSideId);
  if (!allies.length) return standing;
  const nearest = allies.map((ally) => nearestOpponent(ally, standing));
  return standing.filter((u) => allies.includes(u) || nearest.includes(u));
}

export function spriteFrameMapBounds(
  fullField: boolean,
  field: SceneMapBounds,
  figures: readonly ReturnType<typeof spriteFigureBounds>[],
): SceneMapBounds {
  if (fullField || !figures.length) return field;
  const sin = Math.sin(CAMERA_ELEVATION);
  return {
    minX: Math.min(...figures.map((f) => f.minX)),
    maxX: Math.max(...figures.map((f) => f.maxX)),
    minZ: Math.min(...figures.map((f) => f.bottom)) / sin,
    maxZ: Math.max(...figures.map((f) => f.top)) / sin,
  };
}

export function spriteFigureBounds(
  unit: BattleUnit,
  groundY: number,
  project: (point: { x: number; y: number; z: number }) => { x: number; z: number },
  scale = 1,
  face?: Facing,
) {
  const point = AXIAL_TO_WORLD(unit.position);
  const sin = Math.sin(CAMERA_ELEVATION);
  const cos = Math.cos(CAMERA_ELEVATION);
  const art = spriteForUnit(unit);
  const mirror = spriteMirror(art, face);
  const corners = spriteGeometry(art, scale).corners.map(({ x, up }) =>
    project({ x: point.x + x * mirror, y: groundY + up * cos, z: point.z + up * sin }),
  );
  return {
    minX: Math.min(...corners.map((c) => c.x)),
    maxX: Math.max(...corners.map((c) => c.x)),
    bottom: Math.min(...corners.map((c) => c.z)) * sin,
    top: Math.max(...corners.map((c) => c.z)) * sin,
  };
}

function tilesFor(view: BattlePresentationView): readonly CombatLabTile[] {
  const { map, fieldLocation } = view;
  const blocked = new Set(map.blocked.map(HEX_KEY));
  const tiles =
    map.tiles ??
    map.hexes.map((hex): CombatLabTile => ({
      ...hex,
      height: 0,
      terrain: 'plain',
      blocked: blocked.has(HEX_KEY(hex)),
    }));
  return tiles.map((tile) =>
    tile.blocked ? { ...tile, object: fieldObstacle(tile, fieldLocation) } : tile,
  );
}

const labelStyles = {
  gate: {
    textureWidth: 600,
    fill: '#24352d',
    stroke: '#d2bc88',
    font: 'bold 41px sans-serif',
    width: 7.4,
    height: 0.9,
  },
  height: {
    textureWidth: 96,
    fill: '#363b38',
    stroke: '#8e9185',
    font: 'bold 36px sans-serif',
    width: 0.32,
    height: 0.18,
  },
  danger: {
    textureWidth: 256,
    fill: '#713b2d',
    stroke: '#c17646',
    font: 'bold 26px sans-serif',
    width: 1.35,
    height: 0.3,
  },
  event: {
    textureWidth: 256,
    fill: '#24201c',
    stroke: '#b99a60',
    font: 'bold 26px sans-serif',
    width: 1.35,
    height: 0.3,
  },
};

function sameFieldTarget(left: BattleFieldTarget | null, right: BattleFieldTarget | null): boolean {
  if (!left || !right) return left === right;
  return left.unitId === right.unitId && HEX_KEY(left.hex) === HEX_KEY(right.hex);
}

function ensureMountAllowed(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new Error('Scene mount cancelled');
}
