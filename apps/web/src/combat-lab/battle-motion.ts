import type { CombatLabHex, EncounterMotionCueDto } from '@warwrit/protocol';
import { nearestOpponent } from './battle-layout.js';
import type { Facing } from './sprite-art-types.js';
import type { BattlePresentationView, Unit } from './battle-presentation.js';

type MotionView = Pick<BattlePresentationView, 'sceneKey' | 'viewRevision' | 'motion'> & {
  readonly units: readonly Pick<
    Unit,
    'id' | 'position' | 'status' | 'weaponId' | 'profileId' | 'visualKind'
  >[];
};

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

type Weapon = NonNullable<Unit['weaponId']>;
type Gesture = Extract<EncounterMotionCueDto, { kind: 'gesture' }>['action'];
type Leave = Extract<EncounterMotionCueDto, { kind: 'leave' }>['action'];
type AttackCue = Extract<EncounterMotionCueDto, { kind: 'attack' }>;
export type AttackTechnique = Exclude<NonNullable<AttackCue['skillId']>, Gesture>;
type HumanAttack = Weapon | AttackTechnique;
type AttackStyle = {
  readonly duration: number;
  readonly windup: number;
  readonly impact: number;
  readonly advance: number;
  readonly tilt: number;
  readonly rise?: number;
  readonly projectile?: 'arrow' | 'bolt';
};
const weapons: Readonly<Record<Weapon, AttackStyle>> = {
  'sword-shield': { duration: 380, windup: 0.34, impact: 0.56, advance: 0.41, tilt: 0.16 },
  spear: { duration: 380, windup: 0.34, impact: 0.54, advance: 0.58, tilt: 0.06 },
  raider: { duration: 410, windup: 0.38, impact: 0.57, advance: 0.32, tilt: 0.3 },
  'great-weapon': {
    duration: 560,
    windup: 0.47,
    impact: 0.64,
    advance: 0.37,
    tilt: 0.4,
    rise: 0.15,
  },
  fists: { duration: 290, windup: 0.32, impact: 0.52, advance: 0.31, tilt: 0.12 },
  bow: {
    duration: 480,
    windup: 0.34,
    impact: 0.72,
    advance: 0.03,
    tilt: 0.02,
    projectile: 'arrow',
  },
};
// Distance between grounded figure pivots when a drawn melee weapon makes contact.
const contactDistance: Readonly<Partial<Record<Weapon, number>>> = {
  fists: 0.68,
  'sword-shield': 0.88,
  raider: 0.87,
  'great-weapon': 0.96,
  spear: 1.25,
};
const beasts: Readonly<
  Partial<
    Record<
      string,
      {
        readonly stepMs: number;
        readonly contact: number;
        readonly attack: AttackStyle;
      }
    >
  >
> = {
  B001: {
    stepMs: 168,
    contact: 0.69,
    attack: { duration: 440, windup: 0.39, impact: 0.57, advance: 0.32, tilt: 0.1 },
  },
  B002: {
    stepMs: 205,
    contact: 1.02,
    attack: { duration: 650, windup: 0.47, impact: 0.64, advance: 0.47, tilt: 0.12 },
  },
  B003: {
    stepMs: 181,
    contact: 0.88,
    attack: { duration: 520, windup: 0.41, impact: 0.6, advance: 0.58, tilt: 0.08 },
  },
  B004: {
    stepMs: 218,
    contact: 1.16,
    attack: { duration: 640, windup: 0.43, impact: 0.62, advance: 0.45, tilt: 0.08 },
  },
  B007: {
    stepMs: 148,
    contact: 0.63,
    attack: { duration: 365, windup: 0.35, impact: 0.58, advance: 0.5, tilt: 0.06, rise: 0.15 },
  },
  B017: {
    stepMs: 172,
    contact: 0.78,
    attack: { duration: 430, windup: 0.36, impact: 0.57, advance: 0.46, tilt: 0.09 },
  },
  B019: {
    stepMs: 224,
    contact: 0.87,
    attack: { duration: 540, windup: 0.45, impact: 0.62, advance: 0.32, tilt: 0.14 },
  },
};
const crossbow: AttackStyle = { ...weapons.bow, duration: 530, windup: 0.48, projectile: 'bolt' };
const profiledAttacks: Readonly<Partial<Record<string, readonly [Weapon, AttackStyle]>>> = {
  W02: ['raider', { ...weapons.raider, advance: 0.34, tilt: 0.22 }],
  W03: ['great-weapon', { ...weapons['great-weapon'], duration: 600, tilt: 0.34 }],
  W06: ['raider', { ...weapons.fists, duration: 315, advance: 0.42 }],
  W07: [
    'great-weapon',
    { ...weapons['great-weapon'], duration: 630, impact: 0.62, advance: 0.31, tilt: 0.36 },
  ],
  W08: ['bow', crossbow],
  W09: ['spear', { ...weapons.spear, duration: 460, advance: 0.68 }],
  W11: ['sword-shield', { ...weapons['sword-shield'], duration: 430, advance: 0.33 }],
  W12: ['raider', { ...weapons.raider, duration: 440, advance: 0.43 }],
};
const aimedCrossbow: AttackStyle = { ...crossbow, duration: 700, windup: 0.64, impact: 0.81 };

const attackTechniques: Readonly<Record<AttackTechnique, AttackStyle>> = {
  'armor-pressure': {
    duration: 560,
    windup: 0.42,
    impact: 0.62,
    advance: 0.48,
    tilt: 0.38,
    rise: 0.08,
  },
  'reach-thrust': { duration: 490, windup: 0.42, impact: 0.57, advance: 0.76, tilt: 0.09 },
  'aimed-shot': { ...weapons.bow, duration: 710, windup: 0.58, impact: 0.84 },
};

const stanceAttacks: Readonly<
  Record<HumanAttack, { leanBack: number; leanForward: number; raise?: number }>
> = {
  'sword-shield': { leanBack: 0.13, leanForward: 0.23 },
  spear: { leanBack: 0.08, leanForward: 0.19 },
  raider: { leanBack: 0.2, leanForward: 0.3, raise: 0.03 },
  'great-weapon': { leanBack: 0.31, leanForward: 0.36, raise: 0.08 },
  fists: { leanBack: 0.09, leanForward: 0.14 },
  bow: { leanBack: 0.07, leanForward: 0.04 },
  'armor-pressure': { leanBack: 0.37, leanForward: 0.46, raise: 0.12 },
  'reach-thrust': { leanBack: 0.12, leanForward: 0.36 },
  'aimed-shot': { leanBack: 0.16, leanForward: 0.13 },
};

type Step =
  | {
      readonly kind: 'move';
      readonly unitId: string;
      readonly path: readonly Point[];
      readonly strides: boolean;
      readonly human: boolean;
    }
  | {
      readonly kind: 'attack';
      readonly unitId: string;
      readonly targetId: string;
      readonly from: Point;
      readonly to: Point;
      readonly hit: boolean;
      readonly lowTarget: boolean;
      readonly technique?: AttackTechnique;
      readonly style: AttackStyle;
      readonly advance: number;
      readonly lateralReach: number;
      readonly humanMotion?: HumanAttack;
    }
  | { readonly kind: 'fall'; readonly unitId: string; readonly at: Point; readonly drawn: boolean }
  | { readonly kind: 'leave'; readonly unitId: string; readonly at: Point; readonly action: Leave }
  | {
      readonly kind: 'gesture';
      readonly unitId: string;
      readonly targetId: string;
      readonly from: Point;
      readonly to: Point;
      readonly action: Gesture;
      readonly human: boolean;
    };

interface Beat {
  readonly step: Step;
  readonly start: number;
  readonly duration: number;
}

interface MotionClip {
  readonly beats: readonly Beat[];
  readonly duration: number;
}

export type DrawnPose =
  | 'windup'
  | 'strike'
  | 'low-strike'
  | 'recover'
  | 'draw'
  | 'release'
  | 'hit'
  | 'evade'
  | 'guard'
  | 'brace'
  | 'rally'
  | 'stride-a'
  | 'stride-b'
  | 'fall';

export interface MotionPose {
  readonly foot: Point;
  readonly lift?: number;
  readonly tilt?: number;
  readonly tint?: number;
  readonly rally?: number;
  readonly opacity?: number;
  readonly face?: Facing;
  readonly drawing?: DrawnPose;
  readonly technique?: AttackTechnique;
  readonly fallback?: {
    readonly lean: number;
    readonly lift?: number;
    readonly foot?: Point;
    /** Offset of the planted foot from the stance anchor, in facing direction. */
    readonly support?: number;
  };
}

export interface MotionFrame {
  readonly attack?: { readonly unitId: string; readonly targetId: string };
  readonly poses: ReadonlyMap<string, MotionPose>;
  readonly arrow?: {
    readonly point: Point;
    readonly angle: number;
    readonly kind: 'arrow' | 'bolt';
  };
}

/** Adapt the earlier COMBAT-FEEL prototype to committed campaign motion cues. */
export function planBattleMotion(
  previous: MotionView,
  next: MotionView,
  foot: (hex: CombatLabHex) => Point,
  fighterScale = 1,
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
    const beast =
      unit.visualKind === 'creature' && unit.profileId ? beasts[unit.profileId] : undefined;
    const human = unit.visualKind === 'human';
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
      step = {
        kind: 'move',
        unitId: unit.id,
        path: cue.path.map(foot),
        strides: human || !!beast,
        human,
      };
      milliseconds = Math.min(560, (beast?.stepMs ?? (human ? 190 : 145)) * (cue.path.length - 1));
    } else if (cue.kind === 'attack') {
      const target = units.get(cue.targetId);
      if (!target || target.id === unit.id) continue;
      const weapon = unit.weaponId ?? 'sword-shield';
      const profiled = unit.profileId ? profiledAttacks[unit.profileId] : undefined;
      const base = profiled?.[0] === weapon ? profiled[1] : weapons[weapon];
      const technique =
        cue.skillId && cue.skillId !== 'shield-brace' && cue.skillId !== 'rally'
          ? cue.skillId
          : undefined;
      const techniqueStyle =
        technique === 'aimed-shot' && base === crossbow
          ? aimedCrossbow
          : technique && attackTechniques[technique];
      const style = beast?.attack ?? techniqueStyle ?? base;
      const from = foot(unit.position);
      const to = foot(target.position);
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const contact = beast?.contact ?? (human && contactDistance[weapon]);
      // Draw the lunge only. The occupied cells and the action result stay server-owned.
      const advance = contact
        ? Math.max(Math.min(style.advance, distance * 0.5), distance - contact)
        : style.advance;
      // The weapon drawing points sideways even on a diagonal approach. Preserve
      // room for it between the two silhouettes while closing the depth gap.
      const separation = Math.abs(to.x - from.x);
      const lateralReach = contact ? Math.max(0, separation - contact * fighterScale) : separation;
      step = {
        kind: 'attack',
        unitId: unit.id,
        targetId: target.id,
        hit: cue.hit,
        lowTarget:
          human &&
          !style.projectile &&
          (target.profileId === 'B001' || target.profileId === 'B007'),
        ...(technique && !beast && { technique }),
        from,
        to,
        style,
        advance,
        lateralReach,
        ...(human && { humanMotion: technique ?? weapon }),
      };
      milliseconds = style.duration;
    } else if (cue.kind === 'gesture') {
      const target = units.get(cue.targetId);
      if (!target) continue;
      step = {
        kind: 'gesture',
        unitId: unit.id,
        targetId: target.id,
        from: foot(unit.position),
        to: foot(target.position),
        action: cue.action,
        human,
      };
      milliseconds = cue.action === 'rally' ? 640 : cue.action === 'shield-brace' ? 420 : 320;
    } else if (cue.kind === 'fall') {
      if (unit.status !== 'dead') continue;
      step = {
        kind: 'fall',
        unitId: unit.id,
        at: foot(unit.position),
        drawn: human || !!beast,
      };
      milliseconds = beast ? 380 : human ? 420 : 300;
    } else {
      if (unit.status !== (cue.action === 'retreat' ? 'retreated' : 'surrendered')) continue;
      step = { kind: 'leave', unitId: unit.id, at: foot(unit.position), action: cue.action };
      milliseconds = 390;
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

type Project = (point: Point) => { readonly x: number };

function facing(x: number): Facing | undefined {
  return Math.abs(x) < 0.02 ? undefined : x < 0 ? -1 : 1;
}

/** Rebuild from a public snapshot, including reconnects and skipped animation. */
export function battleFacings(
  view: Pick<BattlePresentationView, 'units' | 'motion'>,
  foot: (hex: CombatLabHex) => Point,
  project: Project,
) {
  const faces = new Map<string, Facing>();
  const byId = new Map(view.units.map((unit) => [unit.id, unit]));
  const turn = (unit: Unit, target: Unit) => {
    const face = facing(project(foot(target.position)).x - project(foot(unit.position)).x);
    if (face) faces.set(unit.id, face);
  };
  for (const unit of view.units) {
    if (unit.status !== 'active' || unit.incapacitated) continue;
    const target = nearestOpponent(unit, view.units);
    if (target) turn(unit, target);
  }
  for (const cue of view.motion ?? []) {
    if (cue.kind !== 'attack') continue;
    const actor = byId.get(cue.unitId);
    const target = byId.get(cue.targetId);
    if (actor && target) {
      turn(actor, target);
      turn(target, actor);
    }
  }
  return faces;
}

function stanceStride(
  from: Point,
  to: Point,
  progress: number,
): NonNullable<MotionPose['fallback']> {
  const support = progress < 0.5 ? 1 : -1;
  const step = progress * 2 - (support === 1 ? 0 : 1);
  const plant = step * step * (3 - 2 * step);
  const effort = Math.sin(Math.PI * step);
  return {
    foot: between(from, to, (plant + (support === 1 ? 0 : 1)) / 2),
    support: 0.16 * support,
    lean: 0.11 * effort * support,
    lift: 0.035 * effort,
  };
}

function stanceAttack(
  motion: HumanAttack,
  t: number,
  windup: number,
  impact: number,
): NonNullable<MotionPose['fallback']> {
  const style = stanceAttacks[motion];
  const release = Math.min(1, Math.max(0, (t - windup) / (impact - windup)));
  const recover = Math.max(0, (t - impact) / (1 - impact));
  const load = Math.min(1, t / windup) * (1 - release);
  const contact = release * (1 - recover);
  return {
    lean: style.leanForward * contact - style.leanBack * load,
    lift: (style.raise ?? 0) * load,
  };
}

export function battleMotionFrame(
  clip: MotionClip,
  elapsed: number,
  project: Project = (point) => point,
): MotionFrame {
  const poses = new Map<string, MotionPose>();
  let arrow: MotionFrame['arrow'];
  let attack: MotionFrame['attack'];
  for (const { step, start, duration } of clip.beats) {
    const t = Math.max(0, Math.min(1, (elapsed - start) / duration));
    if (step.kind === 'move') {
      if (elapsed < start && poses.has(step.unitId)) continue;
      const travel = t * (step.path.length - 1);
      const index = Math.min(step.path.length - 2, Math.floor(travel));
      const from = step.path[index]!;
      const to = step.path[index + 1]!;
      const progress = travel - index;
      const face = facing(project(to).x - project(from).x);
      poses.set(step.unitId, {
        foot: between(from, to, progress),
        lift: 0.06 * Math.sin(Math.PI * progress),
        ...(step.strides &&
          elapsed >= start &&
          t < 1 && {
            drawing: progress < 0.5 ? 'stride-a' : 'stride-b',
            ...(step.human && { fallback: stanceStride(from, to, progress) }),
          }),
        ...(face ? { face } : {}),
      });
    } else if (step.kind === 'fall') {
      if (elapsed < start && poses.has(step.unitId)) continue;
      const tilt = t * -1.28;
      const fade = step.drawn ? Math.max(0, (t - 0.65) / 0.35) : t;
      const opacity = 1 - fade * fade;
      poses.set(step.unitId, {
        foot: step.at,
        tilt,
        opacity,
        ...(step.drawn && t >= 0.2 && { drawing: 'fall' }),
      });
    } else if (step.kind === 'leave') {
      if (elapsed < start && poses.has(step.unitId)) continue;
      poses.set(step.unitId, {
        foot: step.at,
        tilt: step.action === 'retreat' ? -0.24 * t : -0.52 * t,
        lift: step.action === 'retreat' ? Math.abs(Math.sin(3 * Math.PI * t)) * 0.07 : -0.26 * t,
        opacity: 1 - t,
      });
    } else if (step.kind === 'gesture') {
      if (elapsed < start || t === 1) continue;
      const effort = Math.sin(Math.PI * t);
      if (step.action === 'rally') {
        const face = facing(project(step.to).x - project(step.from).x);
        poses.set(step.unitId, {
          foot: step.from,
          lift: 0.19 * effort,
          tilt: 0.11 * effort * (face ?? 1),
          rally: effort * 0.32,
          ...(t > 0.16 &&
            t < 0.84 && {
              drawing: 'rally',
              ...(step.human && { fallback: { lean: 0.18 * effort, lift: 0.08 * effort } }),
            }),
          ...(face && { face }),
        });
        if (step.targetId !== step.unitId && t > 0.34) {
          poses.set(step.targetId, {
            foot: step.to,
            rally: Math.sin((Math.PI * (t - 0.34)) / 0.66) * 0.68,
          });
        }
      } else {
        const brace = step.action === 'shield-brace';
        const hold = Math.min(t / 0.18, (1 - t) / 0.22, 1);
        poses.set(step.unitId, {
          foot: step.from,
          lift: (brace ? -0.18 : -0.08) * effort,
          tilt: (brace ? -0.2 : -0.12) * effort,
          ...(brace ? { drawing: 'brace' } : t > 0.12 && t < 0.9 && { drawing: 'guard' }),
          ...(step.human && { fallback: { lean: brace ? -0.25 * hold : 0.09 * effort } }),
        });
      }
    } else if (elapsed >= start && t < 1) {
      attack = step;
      const aim = direction(step.from, step.to);
      const dx = project(step.to).x - project(step.from).x;
      const face = facing(dx);
      const towardAttack = facing(-dx);
      const { impact, windup, projectile, tilt, rise = 0 } = step.style;
      const reach = step.advance;
      const phase = attackDrawing(t, windup, impact, projectile);
      const drawing = phase === 'strike' && step.lowTarget ? 'low-strike' : phase;
      const pullback = projectile ? 0.035 : 0.13;
      const stepStart = reach > 0.9 ? windup * 0.4 : windup;
      const advance =
        t < stepStart
          ? -pullback * (t / stepStart)
          : t < impact
            ? -pullback + (reach + pullback) * ((t - stepStart) / (impact - stepStart))
            : reach * (1 - (t - impact) / (1 - impact));
      const flight =
        projectile && t >= windup && t < impact ? (t - windup) / (impact - windup) : undefined;
      const kick =
        projectile === 'bolt' && flight !== undefined ? 0.22 * Math.sin(Math.PI * flight) : 0;
      const approach =
        advance > 0 && !projectile
          ? { x: Math.sign(aim.x) * Math.min(Math.abs(aim.x), step.lateralReach / reach), z: aim.z }
          : aim;
      poses.set(step.unitId, {
        foot: offset(step.from, approach, advance - kick),
        tilt: reach > 0 ? -(advance / reach) * aim.x * tilt : 0,
        ...(rise ? { lift: rise * Math.sin(Math.PI * t) } : {}),
        ...(face ? { face } : {}),
        ...(drawing && { drawing, ...(step.technique && { technique: step.technique }) }),
        ...(drawing &&
          step.humanMotion && {
            fallback: stanceAttack(step.humanMotion, t, windup, impact),
          }),
      });
      if (step.hit && t >= impact) {
        const recoil = Math.sin((Math.PI * (t - impact)) / (1 - impact));
        poses.set(step.targetId, {
          foot: offset(step.to, aim, recoil * 0.28),
          tilt: -recoil * aim.x * 0.19,
          tint: recoil * 0.58,
          ...(towardAttack ? { face: towardAttack } : {}),
          ...(recoil > 0.2 && { drawing: 'hit' }),
        });
      } else if (!step.hit && t >= windup) {
        const progress = t < impact ? (t - windup) / (impact - windup) : (1 - t) / (1 - impact);
        const lean = Math.sin((Math.PI / 2) * progress);
        const side = { x: -aim.z, z: aim.x };
        poses.set(step.targetId, {
          foot: offset(step.to, side, lean * 0.32),
          tilt: (side.x < 0 ? 1 : -1) * lean * 0.15,
          ...(towardAttack ? { face: towardAttack } : {}),
          ...(lean >= 0.36 ? { drawing: 'evade' } : {}),
        });
      }
      if (projectile && flight !== undefined) {
        const point = between(step.from, step.to, flight);
        const bolt = projectile === 'bolt';
        arrow = {
          point: {
            ...point,
            y: point.y + 0.72 + (bolt ? 0.035 : 0.16) * Math.sin(Math.PI * flight),
          },
          angle: Math.atan2(-aim.z, aim.x),
          kind: projectile,
        };
      }
    }
  }
  return { poses, ...(attack && { attack }), ...(arrow && { arrow }) };
}

function attackDrawing(
  t: number,
  windup: number,
  impact: number,
  projectile?: AttackStyle['projectile'],
): DrawnPose | undefined {
  if (t < 0.12 || t >= 0.94) return undefined;
  if (projectile) {
    if (t < windup) return 'draw';
    if (t < impact) return 'release';
    return 'recover';
  }
  if (t < windup) return 'windup';
  if (t < 0.78) return 'strike';
  return 'recover';
}
