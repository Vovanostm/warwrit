import { CAMERA_ELEVATION, type GroundBounds } from '../renderer/three-quarter-camera.js';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
import { nearestOpponent } from './battle-layout.js';

type FigureBounds = { minX: number; maxX: number; bottom: number; top: number };

export function campaignActivationFrameSubjects(
  view: Pick<BattlePresentationView, 'activation' | 'controlledSideId' | 'units'>,
): Unit[] {
  const standing = view.units.filter((unit) => unit.status === 'active');
  const actor = standing.find((unit) => unit.id === view.activation?.actorId);
  if (!actor) return [];
  const allies = standing.filter((unit) => unit.sideId === view.controlledSideId);
  if (actor.sideId !== view.controlledSideId) return [actor, ...allies];
  const nearest = nearestOpponent(actor, standing);
  return nearest ? [...allies, nearest] : allies;
}

/** Pair a clicked portrait with the current actor for inspection. */
export function portraitFrameSubjects(
  view: Pick<BattlePresentationView, 'activation' | 'units'>,
  inspectedId: string,
): Unit[] {
  const presented = view.units.find((unit) => unit.id === inspectedId);
  if (!presented) return [];
  const actor = view.units.find(
    (unit) => unit.id === view.activation?.actorId && unit.status === 'active',
  );
  return actor && actor.id !== presented.id ? [actor, presented] : [presented];
}

/** Stable field identity, distinct from the changing activation order. */
export function battleUnitMarker(units: readonly { id: string }[], id: string) {
  const index = units.findIndex((unit) => unit.id === id);
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[index] ?? String(index + 1);
}

/** Include the figures along the confirmed action, even before they reach their saved cells. */
export function motionFrameSubjects(
  view: Pick<BattlePresentationView, 'motion' | 'units'>,
  retained: readonly Unit[] = [],
): Unit[] {
  const units = new Map(view.units.map((unit) => [unit.id, unit]));
  const subjects = new Map<string, Unit>();
  const add = (unit: Unit, position = unit.position) => {
    subjects.set(`${unit.id}:${position.q}:${position.r}`, { ...unit, position });
  };
  for (const cue of view.motion ?? []) {
    const actor = units.get(cue.unitId);
    if (!actor) continue;
    if (cue.kind === 'move') {
      for (const position of cue.path) add(actor, position);
    } else if (cue.kind === 'attack') {
      const target = units.get(cue.targetId);
      if (target) {
        add(actor);
        add(target);
      }
    } else if (cue.kind === 'fall') {
      add(actor);
    }
  }
  for (const unit of retained) add(unit);
  return [...subjects.values()];
}

/** Fit the full reference-image field and silhouettes into the measured HUD opening. */
export function battleFrameBounds({
  mapBounds,
  figures,
  width,
  height,
  safeTop,
  safeBottom,
  badge,
  elevation = CAMERA_ELEVATION,
}: {
  mapBounds: GroundBounds;
  figures: readonly FigureBounds[];
  width: number;
  height: number;
  safeTop: number;
  safeBottom: number;
  badge?: { readonly width: number; readonly height: number } | undefined;
  elevation?: number | undefined;
}): GroundBounds | null {
  // Keep the 56 × 16 vital strip, its gap and the foot ring inside the HUD opening.
  const top = Math.max(0, safeTop) + 24 + (badge?.height ?? 0);
  const bottom = Math.min(height, safeBottom) - 20;
  const horizontalPadding = Math.max(88, badge?.width ?? 0);
  if (width <= horizontalPadding || height <= 0 || bottom <= top) return null;
  const sin = Math.sin(elevation);
  const low = Math.min(mapBounds.minZ * sin, ...figures.map((figure) => figure.bottom));
  const high =
    Math.max(mapBounds.maxZ * sin, ...figures.map((figure) => figure.top)) + (badge ? 0.08 : 0);
  const minX = Math.min(mapBounds.minX, ...figures.map((figure) => figure.minX));
  const maxX = Math.max(mapBounds.maxX, ...figures.map((figure) => figure.maxX));
  const zoom = Math.max(
    ((high - low) * height) / (2 * (bottom - top)),
    ((maxX - minX) * height) / (2 * (width - horizontalPadding)),
    0.01,
  );
  const upCenter = (low + high) / 2 + (((top + bottom) / 2 - height / 2) * 2 * zoom) / height;
  const x = (minX + maxX) / 2;
  return { minX: x, maxX: x, minZ: (upCenter - zoom) / sin, maxZ: (upCenter + zoom) / sin };
}

/** Battle-local containment admits the overview, including its off-centre HUD opening. */
export function battleCameraLimits(
  frame: GroundBounds,
  width: number,
  height: number,
  elevation = CAMERA_ELEVATION,
  painted = false,
) {
  const sin = Math.sin(elevation);
  const fit = ((frame.maxZ - frame.minZ) * sin) / 2;
  // Only the tiled ground can continue beyond the original frame.
  const maxZoom = painted ? fit : Math.max(17, fit);
  const margin = painted ? 0 : 2;
  const halfWidth = maxZoom * (width / height) + margin;
  const halfDepth = maxZoom / sin + margin;
  const x = (frame.minX + frame.maxX) / 2;
  const z = (frame.minZ + frame.maxZ) / 2;
  return {
    maxZoom,
    bounds: { minX: x - halfWidth, maxX: x + halfWidth, minZ: z - halfDepth, maxZ: z + halfDepth },
  };
}

/** The camera crops a fixed image. Do not stretch it on wide or short displays. */
export function battlePainting(bounds: GroundBounds, elevation: number, aspect: number) {
  const sin = Math.sin(elevation);
  const width = Math.max(bounds.maxX - bounds.minX, (bounds.maxZ - bounds.minZ) * sin * aspect);
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    up: ((bounds.minZ + bounds.maxZ) * sin) / 2,
    width,
    height: width / aspect,
  };
}

/** The sheepfold's clear yard lies left of centre, below the shed and inside the rounded fence. */
export function sheepfoldPainting(bounds: GroundBounds, field: GroundBounds, elevation: number) {
  const sin = Math.sin(elevation);
  const aspect = 1216 / 642;
  const x = (field.minX + field.maxX) / 2;
  const up = ((field.minZ + field.maxZ) * sin) / 2;
  // Keep the wicket in view and leave room for the right fence to turn inward.
  const yardX = 0.42;
  const yardY = 0.49;
  const width = Math.max(
    (field.maxX - field.minX) / 0.6,
    ((field.maxZ - field.minZ) * sin * aspect) / 0.5,
    (x - bounds.minX) / yardX,
    (bounds.maxX - x) / (1 - yardX),
    ((bounds.maxZ * sin - up) * aspect) / yardY,
    ((up - bounds.minZ * sin) * aspect) / (1 - yardY),
  );
  const height = width / aspect;
  return { x: x + (0.5 - yardX) * width, up: up + (yardY - 0.5) * height, width, height };
}
