import type { CombatLabHex } from '@warwrit/protocol';
import type { BattlePresentationView, Unit } from './battle-presentation.js';

type MotionView = Pick<BattlePresentationView, 'sceneKey' | 'viewRevision' | 'motion'> & {
  readonly units: readonly Pick<Unit, 'id' | 'position' | 'status' | 'weaponId'>[];
};

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

type Step =
  | { readonly kind: 'move'; readonly unitId: string; readonly path: readonly Point[] }
  | {
      readonly kind: 'attack';
      readonly unitId: string;
      readonly targetId: string;
      readonly from: Point;
      readonly to: Point;
      readonly hit: boolean;
      readonly ranged: boolean;
    }
  | { readonly kind: 'fall'; readonly unitId: string; readonly at: Point };

interface Beat {
  readonly step: Step;
  readonly start: number;
  readonly duration: number;
}

interface MotionClip {
  readonly beats: readonly Beat[];
  readonly duration: number;
}

export type DrawnPose = 'windup' | 'strike' | 'evade';

export interface MotionPose {
  readonly foot: Point;
  readonly lift?: number;
  readonly tilt?: number;
  readonly tint?: number;
  readonly opacity?: number;
  readonly face?: -1 | 1;
  readonly drawing?: DrawnPose;
}

export interface MotionFrame {
  readonly poses: ReadonlyMap<string, MotionPose>;
  readonly arrow?: { readonly point: Point; readonly angle: number };
}

/** Adapt the earlier COMBAT-FEEL prototype to committed campaign motion cues. */
export function planBattleMotion(
  previous: MotionView,
  next: MotionView,
  foot: (hex: CombatLabHex) => Point,
): MotionClip | undefined {
  if (previous.sceneKey !== next.sceneKey || next.viewRevision !== previous.viewRevision + 1)
    return undefined;
  const units = new Map(next.units.map((unit) => [unit.id, unit]));
  const before = new Map(previous.units.map((unit) => [unit.id, unit]));
  const beats: Beat[] = [];
  let duration = 0;
  for (const cue of next.motion ?? []) {
    const unit = units.get(cue.unitId);
    const prior = before.get(cue.unitId);
    if (!unit || prior?.status !== 'active') continue;
    let step: Step;
    let milliseconds: number;
    if (cue.kind === 'move') {
      const start = cue.path[0];
      const end = cue.path.at(-1);
      if (
        !start ||
        !end ||
        cue.path.length < 2 ||
        start.q !== prior.position.q ||
        start.r !== prior.position.r ||
        end.q !== unit.position.q ||
        end.r !== unit.position.r ||
        !cue.path.slice(1).every((point, index) => adjacent(cue.path[index]!, point))
      )
        continue;
      step = { kind: 'move', unitId: unit.id, path: cue.path.map(foot) };
      milliseconds = Math.min(560, 145 * (cue.path.length - 1));
    } else if (cue.kind === 'attack') {
      const target = units.get(cue.targetId);
      if (!target || target.id === unit.id) continue;
      const ranged = unit.weaponId === 'bow';
      step = {
        kind: 'attack',
        unitId: unit.id,
        targetId: target.id,
        hit: cue.hit,
        from: foot(unit.position),
        to: foot(target.position),
        ranged,
      };
      milliseconds = ranged ? 480 : 380;
    } else {
      if (unit.status !== 'dead') continue;
      step = { kind: 'fall', unitId: unit.id, at: foot(unit.position) };
      milliseconds = 300;
    }
    beats.push({ step, start: duration, duration: milliseconds });
    duration += milliseconds;
  }
  // Avoid showing a long queue after several rapid reactions or a newly committed action.
  return beats.length && duration <= 2200 ? { beats, duration } : undefined;
}

function adjacent(a: CombatLabHex, b: CombatLabHex): boolean {
  const q = a.q - b.q;
  const r = a.r - b.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1;
}

function between(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

function direction(a: Point, b: Point): { x: number; z: number } {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
}

function offset(point: Point, vector: { x: number; z: number }, amount: number): Point {
  return { x: point.x + vector.x * amount, y: point.y, z: point.z + vector.z * amount };
}

function facing(x: number): -1 | 1 | undefined {
  return Math.abs(x) < 0.02 ? undefined : x < 0 ? -1 : 1;
}

export function battleMotionFrame(clip: MotionClip, elapsed: number): MotionFrame {
  const poses = new Map<string, MotionPose>();
  let arrow: MotionFrame['arrow'];
  for (const { step, start, duration } of clip.beats) {
    const t = Math.max(0, Math.min(1, (elapsed - start) / duration));
    if (step.kind === 'move') {
      if (elapsed < start && poses.has(step.unitId)) continue;
      const travel = t * (step.path.length - 1);
      const index = Math.min(step.path.length - 2, Math.floor(travel));
      const from = step.path[index]!;
      const to = step.path[index + 1]!;
      const progress = travel - index;
      const face = facing(to.x - from.x);
      poses.set(step.unitId, {
        foot: between(from, to, progress),
        lift: 0.06 * Math.sin(Math.PI * progress),
        ...(face ? { face } : {}),
      });
    } else if (step.kind === 'fall') {
      if (elapsed < start && poses.has(step.unitId)) continue;
      const tilt = t * -1.28;
      const opacity = 1 - t * t;
      poses.set(step.unitId, { foot: step.at, tilt, opacity });
    } else if (elapsed >= start && t < 1) {
      const aim = direction(step.from, step.to);
      const face = facing(aim.x);
      const impact = step.ranged ? 0.72 : 0.56;
      const windup = step.ranged ? 0.29 : 0.34;
      const drawing =
        !step.ranged && t >= 0.12 && t < 0.82 ? (t < windup ? 'windup' : 'strike') : undefined;
      const advance =
        t < windup
          ? -0.13 * (t / windup)
          : t < impact
            ? -0.13 + (step.ranged ? 0.24 : 0.54) * ((t - windup) / (impact - windup))
            : (step.ranged ? 0.11 : 0.41) * (1 - (t - impact) / (1 - impact));
      poses.set(step.unitId, {
        foot: offset(step.from, aim, advance),
        tilt: -advance * aim.x * 0.34,
        ...(face ? { face } : {}),
        ...(drawing ? { drawing } : {}),
      });
      if (step.hit && t >= impact) {
        const recoil = Math.sin((Math.PI * (t - impact)) / (1 - impact));
        poses.set(step.targetId, {
          foot: offset(step.to, aim, recoil * 0.28),
          tilt: -recoil * aim.x * 0.19,
          tint: recoil * 0.58,
        });
      } else if (!step.hit && t >= windup) {
        const progress = t < impact ? (t - windup) / (impact - windup) : (1 - t) / (1 - impact);
        const lean = Math.sin((Math.PI / 2) * progress);
        const side = { x: -aim.z, z: aim.x };
        const towardAttack = facing(-aim.x);
        poses.set(step.targetId, {
          foot: offset(step.to, side, lean * 0.32),
          tilt: (side.x < 0 ? 1 : -1) * lean * 0.15,
          ...(towardAttack ? { face: towardAttack } : {}),
          ...(lean >= 0.36 ? { drawing: 'evade' } : {}),
        });
      }
      if (step.ranged && t >= windup && t < impact) {
        const flight = (t - windup) / (impact - windup);
        const point = between(step.from, step.to, flight);
        arrow = {
          point: { ...point, y: point.y + 0.72 + 0.16 * Math.sin(Math.PI * flight) },
          angle: Math.atan2(-aim.z, aim.x),
        };
      }
    }
  }
  return { poses, ...(arrow ? { arrow } : {}) };
}
