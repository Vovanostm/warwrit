import { expect, it } from 'vitest';
import type { EncounterMotionCueDto } from '@warwrit/protocol';
import { battleHexToWorld } from './battle-layout.js';
import { projectCameraPoint } from '../renderer/camera-projection.js';
import { battleFacings, battleMotionFrame, planBattleMotion } from './battle-motion.js';

const foot = ({ q, r }: { q: number; r: number }) => ({ x: q, y: r, z: r * 2 });
const actor = {
  id: 'actor',
  position: { q: 0, r: 0 },
  status: 'active',
  weaponId: 'spear',
} as const;
const target = { id: 'target', position: { q: 3, r: 1 }, status: 'active' } as const;

function view(
  revision: number,
  units: Parameters<typeof planBattleMotion>[0]['units'] = [actor, target],
  motion?: readonly EncounterMotionCueDto[],
) {
  return { sceneKey: 'campaign', viewRevision: revision, units, ...(motion ? { motion } : {}) };
}

it('starts at the previous foot, follows each committed cell and snaps after a missed revision', () => {
  const path = [
    { q: 0, r: 0 },
    { q: 1, r: 0 },
    { q: 1, r: 1 },
  ];
  const next = view(
    5,
    [{ ...actor, position: path[2]! }, target],
    [{ kind: 'move', unitId: actor.id, path }],
  );
  expect(planBattleMotion(view(3), next, foot)).toBeUndefined();
  expect(planBattleMotion(next, next, foot)).toBeUndefined();
  const clip = planBattleMotion(view(4), next, foot)!;
  expect(battleMotionFrame(clip, 0).poses.get(actor.id)?.foot).toEqual(foot(path[0]!));
  expect(battleMotionFrame(clip, clip.duration / 2).poses.get(actor.id)?.foot).toEqual(
    foot(path[1]!),
  );
  expect(battleMotionFrame(clip, clip.duration).poses.get(actor.id)?.foot).toEqual(foot(path[2]!));
});

it('shows an unlit sidestep on a miss and returns the target to its confirmed cell', () => {
  const attack = { kind: 'attack', unitId: actor.id, targetId: target.id } as const;
  const miss = planBattleMotion(
    view(4),
    view(5, [actor, target], [{ ...attack, hit: false }]),
    foot,
  )!;
  expect(battleMotionFrame(miss, 100).poses.has(target.id)).toBe(false);
  expect(battleMotionFrame(miss, 100).poses.get(actor.id)?.drawing).toBe('windup');
  const impact = battleMotionFrame(miss, 210).poses;
  const stance = foot(target.position);
  const sidestep = impact.get(target.id)!;
  expect(impact.get(actor.id)?.foot).not.toEqual(foot(actor.position));
  expect(impact.get(actor.id)?.drawing).toBe('strike');
  expect(sidestep.foot).not.toEqual(stance);
  expect(sidestep.foot.y).toBe(stance.y);
  expect(sidestep.tint).toBeUndefined();
  expect(sidestep.drawing).toBe('evade');
  expect(sidestep.face).toBe(-1);
  expect(battleMotionFrame(miss, miss.duration).poses.has(target.id)).toBe(false);
});

it('shows impact recoil followed by a grounded fade on a fatal hit', () => {
  const attack = { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true } as const;
  const hit = planBattleMotion(
    view(4),
    view(5, [actor, { ...target, status: 'dead' }], [attack, { kind: 'fall', unitId: target.id }]),
    foot,
  )!;
  const impact = battleMotionFrame(hit, 310);
  expect(impact.attack).toMatchObject({ unitId: actor.id, targetId: target.id });
  expect(battleMotionFrame(hit, 520).attack).toBeUndefined();
  expect(impact.poses.get(target.id)?.tint).toBeGreaterThan(0);
  expect(impact.poses.get(target.id)?.drawing).toBe('hit');
  expect(impact.poses.get(actor.id)?.drawing).toBe('recover');
  expect(battleMotionFrame(hit, 520).poses.get(target.id)?.tilt).toBeLessThan(0);
  expect(battleMotionFrame(hit, hit.duration).poses.get(target.id)?.opacity).toBe(0);
});

it('renders a ranged projectile before a hit and omits it on duplicate revisions', () => {
  const units = [{ ...actor, weaponId: 'bow' as const }, target];
  const before = view(7, units);
  const next = view(8, units, [
    { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true },
  ]);
  const clip = planBattleMotion(before, next, foot)!;
  expect(battleMotionFrame(clip, 125).poses.get(actor.id)?.drawing).toBe('draw');
  expect(battleMotionFrame(clip, 125).arrow).toBeUndefined();
  expect(battleMotionFrame(clip, 250).arrow?.point.x).toBeGreaterThan(actor.position.q);
  expect(battleMotionFrame(clip, 250).arrow?.kind).toBe('arrow');
  expect(battleMotionFrame(clip, 250).poses.get(actor.id)?.drawing).toBe('release');
  expect(battleMotionFrame(clip, 425).arrow).toBeUndefined();
  expect(battleMotionFrame(clip, 425).poses.get(target.id)?.tint).toBeGreaterThan(0);
  expect(planBattleMotion(next, next, foot)).toBeUndefined();
});

it('uses separate attack timing for each live technique and gives rally a target response', () => {
  const weaponFor = {
    'aimed-shot': 'bow',
    'reach-thrust': 'spear',
    'armor-pressure': 'sword-shield',
  } as const;
  for (const skillId of Object.keys(weaponFor) as (keyof typeof weaponFor)[]) {
    const units = [{ ...actor, weaponId: weaponFor[skillId] }, target];
    const base = { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true } as const;
    const standard = planBattleMotion(view(4, units), view(5, units, [base]), foot)!;
    const technique = planBattleMotion(
      view(4, units),
      view(5, units, [{ ...base, skillId }]),
      foot,
    )!;
    expect(technique.duration).toBeGreaterThan(standard.duration);
    expect(battleMotionFrame(technique, 120).poses.get(actor.id)?.technique).toBe(skillId);
    expect(battleMotionFrame(standard, 120).poses.get(actor.id)?.technique).toBeUndefined();
  }
  const brace = planBattleMotion(
    view(4),
    view(
      5,
      [actor, target],
      [{ kind: 'gesture', action: 'shield-brace', unitId: actor.id, targetId: actor.id }],
    ),
    foot,
  )!;
  expect(battleMotionFrame(brace, 200).poses.get(actor.id)?.drawing).toBe('brace');
  const defend = planBattleMotion(
    view(4),
    view(
      5,
      [actor, target],
      [{ kind: 'gesture', action: 'defend', unitId: actor.id, targetId: actor.id }],
    ),
    foot,
  )!;
  expect(battleMotionFrame(defend, 160).poses.get(actor.id)).toMatchObject({
    drawing: 'guard',
    foot: foot(actor.position),
  });
  expect(battleMotionFrame(defend, defend.duration).poses.has(actor.id)).toBe(false);
  const rally = planBattleMotion(
    view(4),
    view(
      5,
      [actor, target],
      [{ kind: 'gesture', action: 'rally', unitId: actor.id, targetId: target.id }],
    ),
    foot,
  )!;
  expect(battleMotionFrame(rally, 360).poses.get(actor.id)?.drawing).toBe('rally');
  expect(battleMotionFrame(rally, 360).poses.get(target.id)?.rally).toBeGreaterThan(0);
  expect(battleMotionFrame(rally, 360).poses.get(target.id)?.tint).toBeUndefined();
});

it('aims, releases a shorter bolt and lowers the crossbow for both shot types', () => {
  const crossbow = { ...actor, profileId: 'W08', weaponId: 'bow' } as const;
  const units = [crossbow, target];
  const cue = { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true } as const;
  const clip = planBattleMotion(view(2, units), view(3, units, [cue]), foot)!;
  expect(battleMotionFrame(clip, 170).poses.get(actor.id)?.drawing).toBe('draw');
  expect(battleMotionFrame(clip, 170).arrow).toBeUndefined();
  const release = battleMotionFrame(clip, 300);
  expect(release.poses.get(actor.id)?.drawing).toBe('release');
  expect(release.arrow?.kind).toBe('bolt');
  expect(release.poses.get(actor.id)?.foot.x).toBeLessThan(actor.position.q - 0.1);
  expect(battleMotionFrame(clip, 420).poses.get(actor.id)?.drawing).toBe('recover');
  const aimed = planBattleMotion(
    view(2, units),
    view(3, units, [{ ...cue, skillId: 'aimed-shot' }]),
    foot,
  )!;
  expect(battleMotionFrame(aimed, 350).poses.get(actor.id)?.drawing).toBe('draw');
  expect(battleMotionFrame(aimed, 485).arrow?.kind).toBe('bolt');
});

it('plays the knife beat faster than the axe and only uses the profile with compatible gear', () => {
  const cue = { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true } as const;
  const attack = (profileId: string, weaponId: 'raider' | 'spear') => {
    const units = [{ ...actor, profileId, weaponId }, target];
    return planBattleMotion(view(4, units), view(5, units, [cue]), foot)!;
  };
  const knife = attack('W06', 'raider');
  expect(knife.duration).toBeLessThan(attack('W02', 'raider').duration);
  expect(battleMotionFrame(knife, 260).poses.get(actor.id)?.drawing).toBe('recover');
  expect(attack('W06', 'spear').duration).toBe(attack('W04', 'spear').duration);
  expect(attack('W09', 'spear').duration).toBeGreaterThan(attack('W04', 'spear').duration);
});

it('draws a confirmed melee lunge close to the target and restores the original cells', () => {
  const human = { ...actor, profileId: 'W06', visualKind: 'human', weaponId: 'raider' } as const;
  const defender = { ...target, position: { q: 1, r: 0 } };
  const units = [human, defender];
  const ground = ({ q, r }: { q: number; r: number }) => ({ x: q * 2.6, y: 0, z: r });
  const result = {
    kind: 'attack',
    unitId: human.id,
    targetId: defender.id,
    hit: true,
  } as const;
  const clip = planBattleMotion(view(3, units), view(4, units, [result]), ground)!;
  const strike = battleMotionFrame(clip, 165).poses.get(human.id)!;
  expect(strike.drawing).toBe('strike');
  expect(strike.foot.x).toBeGreaterThan(1.6);
  expect(strike.foot.x).toBeLessThan(2.6);
  expect(battleMotionFrame(clip, clip.duration).poses.has(human.id)).toBe(false);
  expect(units.map(({ position }) => position.q)).toEqual([0, 1]);
});

it('keeps an extended thrust level and gives a heavy technique a raised windup', () => {
  function attack(weaponId: 'spear' | 'great-weapon', skillId?: 'reach-thrust' | 'armor-pressure') {
    const units = [{ ...actor, visualKind: 'human', weaponId } as const, target];
    return planBattleMotion(
      view(4, units),
      view(5, units, [
        {
          kind: 'attack',
          unitId: actor.id,
          targetId: target.id,
          hit: true,
          ...(skillId && { skillId }),
        },
      ]),
      foot,
    )!;
  }
  const pose = (clip: ReturnType<typeof attack>, progress: number) =>
    battleMotionFrame(clip, clip.duration * progress).poses.get(actor.id)!;

  const thrust = attack('spear', 'reach-thrust');
  const poke = attack('spear');
  const heavy = attack('great-weapon', 'armor-pressure');
  expect(pose(thrust, 0.57).fallback).toMatchObject({ lift: 0 });
  expect(pose(thrust, 0.57).fallback!.lean).toBeGreaterThan(pose(poke, 0.54).fallback!.lean);
  expect(pose(thrust, 0.57).foot.x).toBeGreaterThan(foot(actor.position).x);
  expect(pose(heavy, 0.42).fallback!.lean).toBeCloseTo(-0.37);
  expect(pose(heavy, 0.42).fallback!.lift).toBeCloseTo(0.12);
  expect(pose(heavy, 0.62).fallback!.lean).toBeCloseTo(0.46);
  expect(pose(heavy, 0.62).fallback!.lift).toBeCloseTo(0);
  expect(battleMotionFrame(heavy, heavy.duration).poses.has(actor.id)).toBe(false);
});

it('alternates the stance foot for a confirmed human move and lands on the saved position', () => {
  const human = { ...actor, visualKind: 'human' } as const;
  const endpoint = { q: 1, r: 0 };
  const clip = planBattleMotion(
    view(4, [human, target]),
    view(
      5,
      [{ ...human, position: endpoint }, target],
      [{ kind: 'move', unitId: human.id, path: [human.position, endpoint] }],
    ),
    foot,
  )!;
  const first = battleMotionFrame(clip, clip.duration * 0.125).poses.get(human.id)!;
  const second = battleMotionFrame(clip, clip.duration * 0.625).poses.get(human.id)!;

  expect(first.drawing).toBe('stride-a');
  expect(second.drawing).toBe('stride-b');
  expect(first.fallback!.support).toBeGreaterThan(0);
  expect(second.fallback!.support).toBeLessThan(0);
  expect(first.fallback!.foot!.x).toBeLessThan(first.foot.x);
  expect(second.fallback!.foot!.x).toBeGreaterThan(first.fallback!.foot!.x);
  expect(battleMotionFrame(clip, clip.duration).poses.get(human.id)).toMatchObject({
    foot: foot(endpoint),
  });
  expect(battleMotionFrame(clip, clip.duration).poses.get(human.id)?.fallback).toBeUndefined();
});

it('animates a public wolf walking, lunging and falling without advancing the saved cells', () => {
  const wolf = {
    id: 'wolf',
    profileId: 'B001',
    visualKind: 'creature',
    status: 'active',
    position: { q: 1, r: 0 },
  } as const;
  const moved = { ...wolf, position: { q: 2, r: 0 } };
  const dead = { ...moved, status: 'dead' } as const;
  const ground = ({ q, r }: { q: number; r: number }) => ({ x: q * 2.5, y: 0, z: r });
  const walk = planBattleMotion(
    view(8, [actor, wolf]),
    view(
      9,
      [actor, moved],
      [{ kind: 'move', unitId: wolf.id, path: [wolf.position, moved.position] }],
    ),
    ground,
  )!;
  expect(battleMotionFrame(walk, 35).poses.get(wolf.id)?.drawing).toBe('stride-a');
  expect(battleMotionFrame(walk, 119).poses.get(wolf.id)?.drawing).toBe('stride-b');
  expect(battleMotionFrame(walk, walk.duration).poses.get(wolf.id)).toMatchObject({
    foot: ground(moved.position),
  });

  const bite = planBattleMotion(
    view(9, [actor, moved]),
    view(10, [actor, moved], [{ kind: 'attack', unitId: wolf.id, targetId: actor.id, hit: true }]),
    ground,
  )!;
  expect(battleMotionFrame(bite, 120).poses.get(wolf.id)?.drawing).toBe('windup');
  const strike = battleMotionFrame(bite, 250).poses.get(wolf.id);
  expect(strike?.drawing).toBe('strike');
  expect(strike?.foot.x).toBeCloseTo(0.69, 1);
  expect(battleMotionFrame(bite, bite.duration).poses.has(wolf.id)).toBe(false);

  const defeat = planBattleMotion(
    view(10, [actor, moved]),
    view(
      11,
      [actor, dead],
      [
        { kind: 'attack', unitId: actor.id, targetId: wolf.id, hit: true },
        { kind: 'fall', unitId: wolf.id },
      ],
    ),
    ground,
  )!;
  expect(battleMotionFrame(defeat, 290).poses.get(wolf.id)?.drawing).toBe('hit');
  expect(battleMotionFrame(defeat, 580).poses.get(wolf.id)).toMatchObject({
    drawing: 'fall',
    foot: ground(moved.position),
  });
  expect(battleMotionFrame(defeat, defeat.duration).poses.get(wolf.id)?.opacity).toBe(0);
});

it('plays the two human steps and a fatal fall only on their confirmed cells', () => {
  const human = { ...actor, visualKind: 'human' } as const;
  const moved = { ...human, position: { q: 1, r: 0 } };
  const walk = planBattleMotion(
    view(8, [human]),
    view(9, [moved], [{ kind: 'move', unitId: human.id, path: [human.position, moved.position] }]),
    foot,
  )!;
  expect(battleMotionFrame(walk, 45).poses.get(human.id)?.drawing).toBe('stride-a');
  expect(battleMotionFrame(walk, 140).poses.get(human.id)?.drawing).toBe('stride-b');
  const landed = battleMotionFrame(walk, walk.duration).poses.get(human.id);
  expect(landed?.drawing).toBeUndefined();
  expect(landed?.foot).toEqual(foot(moved.position));

  const fallCue = { kind: 'fall', unitId: human.id } as const;
  expect(planBattleMotion(view(9, [moved]), view(10, [moved], [fallCue]), foot)).toBeUndefined();
  const fall = planBattleMotion(
    view(9, [moved]),
    view(10, [{ ...moved, status: 'dead' }], [fallCue]),
    foot,
  )!;
  expect(battleMotionFrame(fall, 10).poses.get(human.id)?.drawing).toBeUndefined();
  expect(battleMotionFrame(fall, 255).poses.get(human.id)).toMatchObject({
    drawing: 'fall',
    foot: foot(moved.position),
    opacity: 1,
  });
  expect(battleMotionFrame(fall, fall.duration).poses.get(human.id)?.opacity).toBe(0);
});

const groundFoot = (hex: { q: number; r: number }) => ({
  ...battleHexToWorld(hex),
  y: 0,
});
const project = (point: ReturnType<typeof groundFoot>) =>
  projectCameraPoint(point, { targetX: 0, targetZ: 0, distance: 41.6 }, Math.PI / 6);

it.each([
  [1, 0, 1],
  [0, 1, 1],
  [-1, 1, -1],
  [-1, 0, -1],
  [0, -1, -1],
  [1, -1, 1],
] as const)('faces hex (%i, %i) during movement, attack and reaction', (q, r, face) => {
  const position = { q, r };
  const walk = planBattleMotion(
    view(1, [actor]),
    view(
      2,
      [{ ...actor, position }],
      [{ kind: 'move', unitId: actor.id, path: [actor.position, position] }],
    ),
    groundFoot,
  )!;
  expect(battleMotionFrame(walk, 50, project).poses.get(actor.id)?.face).toBe(face);
  const units = [actor, { ...target, position }];
  const distant = { ...target, position: { q: 2 * q, r: 2 * r } };
  const ranged = [{ ...actor, weaponId: 'bow' as const }, distant];
  const shot = planBattleMotion(
    view(1, ranged),
    view(2, ranged, [{ kind: 'attack', unitId: actor.id, targetId: target.id, hit: true }]),
    groundFoot,
  )!;
  const flight = battleMotionFrame(shot, 250, project);
  expect(flight.poses.get(actor.id)?.face).toBe(face);
  expect(Math.sign(project(flight.arrow!.point).x)).toBe(face);
  expect(battleMotionFrame(shot, 400, project).poses.get(target.id)?.face).toBe(-face);
  for (const hit of [true, false]) {
    const clip = planBattleMotion(
      view(1, units),
      view(2, units, [{ kind: 'attack', unitId: actor.id, targetId: target.id, hit }]),
      groundFoot,
    )!;
    for (const ms of [90, 210, 310]) {
      const poses = battleMotionFrame(clip, ms, project).poses;
      expect(poses.get(actor.id)?.face).toBe(face);
      if (ms > 200) expect(poses.get(target.id)?.face).toBe(-face);
    }
  }
});

it('uses the projected target after a change of opponent and on re-entry', () => {
  const fighter = { ...actor, sideId: 'company', pools: {}, position: { q: 3, r: 0 } };
  const near = { ...target, sideId: 'wild', pools: {}, position: { q: 4, r: 0 } };
  // The farther unit has the same world x, but projects to the left.
  const far = { ...near, id: 'far', sideId: 'third', position: { q: 2, r: 2 } };
  const units = [fighter, near, far];
  const attack = { kind: 'attack', unitId: fighter.id, targetId: far.id, hit: true } as const;
  expect(battleFacings({ units }, groundFoot, project).get(fighter.id)).toBe(1);
  const faces = battleFacings({ units, motion: [attack] }, groundFoot, project);
  expect(faces.get(fighter.id)).toBe(-1);
  expect(faces.get(far.id)).toBe(1);
  const clip = planBattleMotion(view(1, units), view(2, units, [attack]), groundFoot)!;
  expect(battleMotionFrame(clip, 210, project).poses.get(fighter.id)?.face).toBe(-1);
  expect(battleMotionFrame(clip, 210).poses.get(fighter.id)?.face).toBeUndefined();
  expect(
    battleFacings(
      { units: [fighter, { ...near, incapacitated: true }, far] },
      groundFoot,
      project,
    ).get(fighter.id),
  ).toBe(-1);
  expect(battleFacings({ units: [fighter] }, groundFoot, project).size).toBe(0);
});

it.each([
  ['B001', 'low-strike'],
  ['B007', 'low-strike'],
  ['B004', 'strike'],
] as const)(
  'aims melee contact at the height of %s without changing the order',
  (profileId, drawing) => {
    const units = [
      { ...actor, visualKind: 'human' as const },
      { ...target, profileId, visualKind: 'creature' as const },
    ];
    const cue = { kind: 'attack', unitId: actor.id, targetId: target.id, hit: true } as const;
    const clip = planBattleMotion(view(1, units), view(2, units, [cue]), foot)!;
    expect(battleMotionFrame(clip, 210).poses.get(actor.id)?.drawing).toBe(drawing);
  },
);

it.each([
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
])('keeps scaled blade space at impact against a lynx at %s,%s', (q, r) => {
  const human = {
    ...actor,
    visualKind: 'human',
    profileId: 'W17',
    weaponId: 'sword-shield',
  } as const;
  const lynx = {
    ...target,
    visualKind: 'creature',
    profileId: 'B007',
    position: { q, r },
  } as const;
  const units = [human, lynx];
  const cue = { kind: 'attack', unitId: human.id, targetId: lynx.id, hit: true } as const;
  const ground = (hex: { q: number; r: number }) => ({ ...battleHexToWorld(hex), y: 0 });
  const clip = planBattleMotion(view(1, units), view(2, units, [cue]), ground, 1.6)!;
  const strike = battleMotionFrame(clip, clip.duration * 0.56).poses.get(human.id)!;
  const destination = ground(lynx.position);
  expect(strike.drawing).toBe('low-strike');
  expect(Math.abs(destination.x - strike.foot.x)).toBeCloseTo(
    Math.min(Math.abs(destination.x), 0.88 * 1.6),
  );
  expect(Math.abs(destination.z - strike.foot.z)).toBeLessThan(0.9);
});
