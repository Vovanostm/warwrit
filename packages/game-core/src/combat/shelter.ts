import { invariant } from '../primitives.js';
import { withoutRun } from './habits.js';
import { compareHex, hexDistance, hexKey } from './hex.js';
import { combatActionAllowed, combatRules, isCombatPanicked, unitWeapon } from './rules.js';
import {
  combatAttackResourceFailure,
  previewCombatMovement,
  previewCombatWeaponReach,
  type CombatMovementPreview,
} from './sprite-prototype.js';
import type { BattleState, CombatUnitState, Hex } from './types.js';

/**
 * A person the companies protect: somebody of an NPC party who cannot strike. No battle stored
 * before escorts has one. A player's own fighter stays a fighter whatever has happened to his arms.
 */
export function isGuarded(state: BattleState, unit: CombatUnitState): boolean {
  return (
    unit.capabilities?.attack === false &&
    state.parties?.some(({ id, kind }) => id === unit.partyId && kind === 'npc') === true
  );
}

/** A reply projection is a resource envelope, not a predicted turn or RNG result. */
export function replyState(state: BattleState, enemy: CombatUnitState): BattleState {
  invariant(state.activation !== null, 'Tactical reply requires an activation');
  const rules = combatRules(state.rulesetId);
  return {
    ...state,
    activation: {
      ...state.activation,
      unitId: enemy.id,
      remainingActionPoints: rules.actionPointsPerActivation,
    },
    units: state.units.map((unit) =>
      unit.id === enemy.id
        ? {
            ...withoutRun(unit),
            guarding: false,
            stamina: Math.min(
              unit.attributes.stamina,
              unit.stamina + rules.recovery.staminaPerActivation,
            ),
          }
        : unit,
    ),
  };
}

const fightersBeside = (state: BattleState, actor: CombatUnitState) =>
  state.units.filter((unit) => unit.sideId === actor.sideId && !isGuarded(state, unit));

/** The people go when the first fighter has gone, or when nobody stands before them any more. */
export function shouldLeaveWithFighters(state: BattleState, actor: CombatUnitState): boolean {
  const fighters = fightersBeside(state, actor);
  return (
    fighters.some(({ status }) => status === 'retreated') ||
    !fighters.some(({ status }) => status === 'active')
  );
}

/** Every hex this foe can strike in his next activation, after a step or from where he stands. */
function hexesInReach(state: BattleState, foe: CombatUnitState): ReadonlySet<string> {
  if (isCombatPanicked(state, foe) || !combatActionAllowed(state, foe, 'attack')) return new Set();
  const reply = replyState(state, foe);
  const { stamina } = reply.units.find(({ id }) => id === foe.id)!;
  const weapon = unitWeapon(combatRules(state.rulesetId), foe);
  const stand = { to: foe.position, actionPointCost: 0, staminaCost: 0 };
  return new Set(
    [stand, ...previewCombatMovement(reply)]
      .filter(
        ({ actionPointCost, staminaCost }) =>
          combatAttackResourceFailure(
            weapon,
            reply.activation!.remainingActionPoints - actionPointCost,
            stamina - staminaCost,
          ) === undefined,
      )
      .flatMap(({ to }) => {
        const units = reply.units.map((unit) =>
          unit.id === foe.id ? { ...unit, position: to } : unit,
        );
        return previewCombatWeaponReach({ ...reply, units }, foe.id)!.cells.map(hexKey);
      }),
  );
}

/**
 * The step to the place where the fewest foes can strike, then nearest to a fighter, then farthest
 * from the foes. Nothing when the best place is the one under the feet.
 */
export function chooseShelterMove(
  state: BattleState,
  actor: CombatUnitState,
  moves: readonly CombatMovementPreview[],
): CombatMovementPreview | undefined {
  // Whoever could step onto the person's new place could already strike him from the hex before it,
  // so one look at the field without him answers for every place.
  const field = { ...state, units: state.units.filter(({ id }) => id !== actor.id) };
  const foes = field.units.filter(
    ({ status, sideId }) => status === 'active' && sideId !== actor.sideId,
  );
  const fighters = fightersBeside(field, actor).filter(({ status }) => status === 'active');
  const reaches = foes.map((foe) => hexesInReach(field, foe));
  const nearest = (units: readonly CombatUnitState[], hex: Hex) =>
    Math.min(...units.map(({ position }) => hexDistance(position, hex)));
  const place = (to: Hex, move?: CombatMovementPreview) => ({
    to,
    move,
    strikers: reaches.filter((reach) => reach.has(hexKey(to))).length,
    toFighter: nearest(fighters, to),
    toFoe: nearest(foes, to),
    cost: move?.actionPointCost ?? 0,
  });
  return [place(actor.position), ...moves.map((move) => place(move.to, move))].toSorted(
    (left, right) =>
      left.strikers - right.strikers ||
      left.toFighter - right.toFighter ||
      right.toFoe - left.toFoe ||
      left.cost - right.cost ||
      compareHex(left.to, right.to),
  )[0]!.move;
}
