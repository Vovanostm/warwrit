import type { CombatEvent } from '@warwrit/game-core';
import type { CombatLabEvent } from '@warwrit/protocol';

/** Present observed consequences without exposing command input, random rolls or seed. */
export function projectBattleEvent(event: CombatEvent, ordinal: number): CombatLabEvent {
  return {
    id: JSON.stringify([event.battleId, event.revision, ordinal]),
    revision: event.revision,
    ordinal,
    type: event.type,
    unitId:
      event.type === 'attack.resolved' ? event.attackerId : 'unitId' in event ? event.unitId : null,
    targetId:
      ('threat' in event
        ? event.threat.targetId
        : 'targetId' in event
          ? event.targetId
          : undefined) ?? null,
    hit: event.type === 'attack.resolved' ? event.hit : null,
    healthDamage:
      event.type === 'unit.damaged' || event.type === 'unit.fire-damaged'
        ? event.healthDamage
        : null,
    armorDamage: event.type === 'unit.damaged' ? event.armorDamage : null,
    ...(event.type === 'unit.moved'
      ? { actionPointCost: event.actionPointCost, staminaCost: event.staminaCost }
      : {}),
    ...(event.type === 'skill.used' ? { skillId: event.skillId, rank: event.rank } : {}),
  };
}
