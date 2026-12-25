import { hexDistance, hexEquals, hexNeighbors } from './hex.js';
import {
  combatRules,
  isCombatPanicked,
  unitWeapon,
  type CombatRules,
  type WeaponProfile,
} from './rules.js';
import type {
  BattleState,
  CombatRun,
  CombatThreatProfile,
  CombatUnitState,
  Hex,
  UnitId,
} from './types.js';

/**
 * What one kind of foe does that nobody else does. A stored battle keeps the name of the habit
 * and replays by these numbers, so a released habit never changes: other numbers need a new name.
 */
const CHARGE = { percentPerHex: 25, longest: 3, pushesFrom: 2 } as const;
const MAUL = { damagePercent: 150, penetrationPercent: 30 } as const;
export const MAUL_CANCEL_ACTION_POINTS = 1;
export const FEED = { actionPoints: 2, healthPercent: 40, most: 3 } as const;

/** These two raise a heavy blow in plain sight before they strike. They hold nobody near them. */
export const announcesBlow = (unit: { readonly threatProfile?: CombatThreatProfile }): boolean =>
  unit.threatProfile === 'mill-slam' || unit.threatProfile === 'maul';

/** The straight run that ends at the last hex of the path. Any turn starts it anew. */
export function runAlong(
  run: CombatRun | undefined,
  from: Hex,
  path: readonly Hex[],
): CombatRun | undefined {
  let current = run;
  let last = from;
  for (const to of path) {
    const q = to.q - last.q;
    const r = to.r - last.r;
    const straight = current?.q === q && current.r === r;
    current = { q, r, hexes: straight ? current!.hexes + 1 : 1 };
    last = to;
  }
  return current;
}

/** A run lasts as long as the activation: whoever stands has no weight behind a blow. */
export const withoutRun = ({ run: _run, ...unit }: CombatUnitState): CombatUnitState => unit;

/** How long a run ends in this very target: one that stands aside of the line meets no charge. */
export function chargeHexes(actor: CombatUnitState, target: CombatUnitState): number {
  const { run } = actor;
  if (actor.threatProfile !== 'charge' || run === undefined) return 0;
  const ahead = { q: actor.position.q + run.q, r: actor.position.r + run.r };
  return hexEquals(ahead, target.position) ? Math.min(CHARGE.longest, run.hexes) : 0;
}

export const pushesBack = (hexes: number): boolean => hexes >= CHARGE.pushesFrom;

const harder = (weapon: WeaponProfile, percent: number): WeaponProfile =>
  percent === 0
    ? weapon
    : { ...weapon, baseDamage: Math.floor((weapon.baseDamage * (100 + percent)) / 100) };

/** The weapon as it lands on this target: a run and eaten bodies make it heavier. */
export function strikeWeapon(
  rules: CombatRules,
  actor: CombatUnitState,
  target: CombatUnitState,
): WeaponProfile {
  return harder(
    unitWeapon(rules, actor),
    chargeHexes(actor, target) * CHARGE.percentPerHex + (actor.feasts ?? 0) * 20,
  );
}

/** A spear set against the run strikes first, with the weight of the runner behind it. */
export function spearAgainstCharge(
  state: BattleState,
  actor: CombatUnitState,
  target: CombatUnitState,
): WeaponProfile | undefined {
  const hexes = chargeHexes(actor, target);
  return hexes > 0 &&
    target.weaponId === 'spear' &&
    target.capabilities?.attack === true &&
    target.reactionSpent !== true &&
    !isCombatPanicked(state, target)
    ? harder(unitWeapon(combatRules(state.rulesetId), target), hexes * CHARGE.percentPerHex)
    : undefined;
}

/** Where a charge throws its target, when nothing and nobody stands behind it. */
export function pushedTo(
  state: BattleState,
  actor: CombatUnitState,
  target: CombatUnitState,
): Hex | undefined {
  const { q, r } = actor.run!;
  const to = { q: target.position.q + q, r: target.position.r + r };
  const tile = (hex: Hex) => state.map.tiles?.find((entry) => hexEquals(entry, hex));
  return state.map.hexes.some((hex) => hexEquals(hex, to)) &&
    !state.map.blocked.some((hex) => hexEquals(hex, to)) &&
    !state.units.some((unit) => unit.status === 'active' && hexEquals(unit.position, to)) &&
    tile(to)?.terrain !== 'fire' &&
    (tile(to)?.height ?? 0) - (tile(target.position)?.height ?? 0) <= 1
    ? to
    : undefined;
}

/** The announced blow. A bear's goes through armour, the mill beast's is its ordinary one. */
export function announcedWeapon(rules: CombatRules, actor: CombatUnitState): WeaponProfile {
  const weapon = unitWeapon(rules, actor);
  return actor.threatProfile === 'maul'
    ? {
        ...harder(weapon, MAUL.damagePercent - 100),
        armorPenetrationPercent: weapon.armorPenetrationPercent + MAUL.penetrationPercent,
      }
    : weapon;
}

/** Bodies within reach that nobody of the other side stands on. Bones feed no one. */
export function previewCombatFeeds(state: BattleState): readonly UnitId[] {
  const actor = state.units.find(({ id }) => id === state.activation?.unitId);
  if (
    state.status !== 'active' ||
    actor?.threatProfile !== 'scavenge' ||
    !isHungry(actor) ||
    isCombatPanicked(state, actor) ||
    state.activation!.remainingActionPoints < FEED.actionPoints
  )
    return [];
  return state.units
    .filter((body) => isFood(state, actor, body) && hexDistance(actor.position, body.position) <= 1)
    .map(({ id }) => id);
}

export const isFood = (
  state: BattleState,
  eater: CombatUnitState,
  body: CombatUnitState,
): boolean =>
  body.status === 'dead' &&
  body.eaten !== true &&
  body.threatProfile !== 'bones' &&
  !state.units.some(
    (unit) =>
      unit.status === 'active' &&
      unit.sideId !== eater.sideId &&
      hexEquals(unit.position, body.position),
  );

export const isHungry = (unit: CombatUnitState): boolean => (unit.feasts ?? 0) < FEED.most;

/** Hexes from which a body can be eaten. */
export const feedingHexes = (body: CombatUnitState): readonly Hex[] => [
  body.position,
  ...hexNeighbors(body.position),
];
