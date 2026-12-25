import { lethalRoute } from '../combat-lab/battle-presentation.js';
import type { EncounterTacticalPreviewDto } from '@warwrit/protocol';

/** One way into ordinary attack range, using only the actor's current quotes. */
export function attackApproach(
  moves: EncounterTacticalPreviewDto['moves'],
  targetId: string,
  health: number,
) {
  return moves
    .filter(
      (move) =>
        move.attackAffordableAfter &&
        move.attackTargetIdsAfter?.includes(targetId) &&
        !lethalRoute(move, health),
    )
    .sort(
      (a, b) =>
        a.reactionCount - b.reactionCount ||
        a.fireDamage - b.fireDamage ||
        a.actionPointCost - b.actionPointCost ||
        a.staminaCost - b.staminaCost,
    )[0]?.to;
}

/** Keep visual inspection independent from the currently authorized command actor. */
export function inspectEncounterUnit(unitId: string, authorizedActorId: string | null) {
  return {
    inspectedUnitId: unitId,
    commandUnitId: unitId === authorizedActorId ? unitId : undefined,
  };
}
