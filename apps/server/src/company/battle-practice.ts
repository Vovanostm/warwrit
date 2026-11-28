import { skillLevel } from '@warwrit/game-core';
import type { CompanyCombatAggregateState, ConsumeCombatAggregateInput } from '@warwrit/game-core';
import { isBattlePracticeSkill, type BattlePracticeSkillDto } from '@warwrit/protocol';
import type { Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { firstHuntTerminalReceiptIdentity } from './repository.js';

export function summarizeBattlePractice(
  previous: CompanyCombatAggregateState,
  progressed: CompanyCombatAggregateState,
  applications: ConsumeCombatAggregateInput['applications'],
  completed: CompanyCombatAggregateState['encounter']['completed'][number],
) {
  const before = new Map(
    previous.economy.lifecycle.characters.map((person) => [
      String(person.identity.characterId),
      person,
    ]),
  );
  const after = new Map(
    progressed.economy.lifecycle.characters.map((person) => [
      String(person.identity.characterId),
      person,
    ]),
  );
  const returned = new Map(
    completed.dispositions
      .filter(({ status }) => status === 'PRESENT')
      .map(({ characterId }) => [String(characterId), new Map<string, BattlePracticeSkillDto>()]),
  );
  for (const application of applications) {
    for (const { command } of application.practiceCredits) {
      const { characterId, skillId } = command.payload;
      const skills = returned.get(characterId);
      const start = before.get(characterId)?.skills[skillId];
      const end = after.get(characterId)?.skills[skillId];
      if (skills && !skills.has(skillId) && start !== undefined && end !== undefined) {
        skills.set(skillId, {
          skillId,
          levelBefore: skillLevel(start),
          levelAfter: skillLevel(end),
        });
      }
    }
  }
  return [...returned].map(([characterId, skills]) => ({
    characterId,
    skills: [...skills.values()],
  }));
}

export async function readLastBattlePractice(
  transaction: Transaction<DatabaseSchema>,
  state: CompanyCombatAggregateState,
): Promise<ReadonlyMap<string, readonly BattlePracticeSkillDto[]>> {
  const reports = new Map<string, readonly BattlePracticeSkillDto[]>();
  const completed = state.encounter.completed.at(-1);
  const encounterId = completed?.terminalSourceEventId.match(/^encounter:([^:]+):terminal$/u)?.[1];
  if (!completed || !encounterId) return reports;
  const { companyId, worldId } = state.economy.lifecycle;
  const { receiptId } = firstHuntTerminalReceiptIdentity({
    companyId,
    worldId,
    encounterId,
    terminalRevision: completed.terminalRevision,
  });
  const receipt = await transaction
    .selectFrom('company_receipts')
    .select('response')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .where('receipt_id', '=', receiptId)
    .executeTakeFirst();
  const response = receipt?.response as { battlePractice?: unknown } | undefined;
  if (!Array.isArray(response?.battlePractice)) return reports;

  const returned = new Set<string>(
    completed.dispositions
      .filter(({ status }) => status === 'PRESENT')
      .map(({ characterId }) => characterId),
  );
  for (const entry of response.battlePractice) {
    if (entry === null || typeof entry !== 'object') continue;
    const { characterId, skills } = entry as { characterId?: unknown; skills?: unknown };
    if (
      typeof characterId === 'string' &&
      returned.has(characterId) &&
      Array.isArray(skills) &&
      skills.every(isBattlePracticeSkill)
    ) {
      reports.set(
        characterId,
        skills.map(({ skillId, levelBefore, levelAfter }) => ({
          skillId,
          levelBefore,
          levelAfter,
        })),
      );
    }
  }
  return reports;
}
