import { isBattleSetupV3Ruleset } from './setup-v2.js';
import type { CombatRulesetId, CombatUnitState } from './types.js';

/** Incapable units in setup V3 remain alive but receive no action activation. */
export function canTakeCombatActivation(
  unit: CombatUnitState,
  rulesetId: CombatRulesetId,
): boolean {
  if (!isBattleSetupV3Ruleset(rulesetId)) return true;
  return (
    unit.capabilities?.move === true ||
    unit.capabilities?.attack === true ||
    unit.capabilities?.defend === true ||
    unit.capabilities?.retreat === true
  );
}
