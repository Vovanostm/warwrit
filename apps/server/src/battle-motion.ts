import type { CombatEvent } from '@warwrit/game-core';
import {
  ENCOUNTER_MOTION_CUE_LIMIT,
  ENCOUNTER_MOTION_PATH_LIMIT,
  type EncounterMotionCueDto,
} from '@warwrit/protocol';

/** Only the confirmed revision and actors already visible to this viewer. */
export function projectBattleMotion(
  revision: number,
  events: readonly CombatEvent[],
  visible: ReadonlySet<string>,
): EncounterMotionCueDto[] {
  const earlier = events.findLastIndex((event) => event.revision < revision);
  const cues: EncounterMotionCueDto[] = [];
  let attackSkill: Extract<CombatEvent, { type: 'skill.used' }> | undefined;
  for (const event of events.slice(earlier + 1)) {
    if (event.revision !== revision) continue;
    switch (event.type) {
      case 'unit.moved':
        if (
          visible.has(event.unitId) &&
          event.path.length > 0 &&
          event.path.length < ENCOUNTER_MOTION_PATH_LIMIT
        ) {
          cues.push({
            kind: 'move',
            unitId: event.unitId,
            path: [event.from, ...event.path].map(({ q, r }) => ({ q, r })),
          });
        }
        break;
      case 'unit.pushed':
        if (visible.has(event.unitId))
          cues.push({
            kind: 'move',
            unitId: event.unitId,
            path: [event.from, event.to].map(({ q, r }) => ({ q, r })),
          });
        break;
      case 'skill.used': {
        const targetId = event.targetId ?? event.unitId;
        if (!visible.has(event.unitId) || !visible.has(targetId)) break;
        if (event.skillId === 'shield-brace' || event.skillId === 'rally') {
          cues.push({ kind: 'gesture', unitId: event.unitId, targetId, action: event.skillId });
        } else attackSkill = event;
        break;
      }
      case 'attack.resolved':
        if (visible.has(event.attackerId) && visible.has(event.targetId)) {
          const skillId =
            attackSkill?.unitId === event.attackerId && attackSkill.targetId === event.targetId
              ? attackSkill.skillId
              : undefined;
          cues.push({
            kind: 'attack',
            unitId: event.attackerId,
            targetId: event.targetId,
            hit: event.hit,
            ...(skillId && { skillId }),
          });
          if (skillId) attackSkill = undefined;
        }
        break;
      case 'unit.defended':
        if (visible.has(event.unitId)) {
          cues.push({
            kind: 'gesture',
            unitId: event.unitId,
            targetId: event.unitId,
            action: 'defend',
          });
        }
        break;
      case 'unit.died':
        if (visible.has(event.unitId)) cues.push({ kind: 'fall', unitId: event.unitId });
        break;
      case 'unit.retreated':
      case 'unit.surrendered':
        if (visible.has(event.unitId)) {
          cues.push({
            kind: 'leave',
            unitId: event.unitId,
            action: event.type === 'unit.retreated' ? 'retreat' : 'surrender',
          });
        }
        break;
    }
    if (cues.length > ENCOUNTER_MOTION_CUE_LIMIT) return [];
  }
  return cues;
}
