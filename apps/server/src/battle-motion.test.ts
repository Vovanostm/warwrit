import * as combat from '@warwrit/game-core';
import { expect, it } from 'vitest';
import { projectBattleMotion } from './battle-motion.js';

const battleId = combat.battleId('motion');
const actor = combat.unitId('actor');
const target = combat.unitId('target');
const revision = 2;

it('pairs a technique with its resolved strike and excludes hidden targets and old events', () => {
  const events = [
    { type: 'unit.defended', battleId, revision: 1, unitId: actor },
    {
      type: 'skill.used',
      battleId,
      revision,
      unitId: actor,
      targetId: target,
      skillId: 'reach-thrust',
      rank: 1,
    },
    {
      type: 'attack.resolved',
      battleId,
      revision,
      attackerId: actor,
      targetId: target,
      hitChance: 90,
      roll: 75,
      hit: true,
    },
  ] as const;
  expect(projectBattleMotion(revision, events, new Set([actor, target]))).toEqual([
    { kind: 'attack', unitId: actor, targetId: target, hit: true, skillId: 'reach-thrust' },
  ]);
  expect(projectBattleMotion(revision, events, new Set([actor]))).toEqual([]);
});

it('keeps defensive and ally techniques as visible gestures without inventing a hit', () => {
  const events = [
    {
      type: 'skill.used',
      battleId,
      revision,
      unitId: actor,
      targetId: actor,
      skillId: 'shield-brace',
      rank: 1,
    },
    {
      type: 'skill.used',
      battleId,
      revision,
      unitId: actor,
      targetId: target,
      skillId: 'rally',
      rank: 1,
    },
  ] as const;
  expect(projectBattleMotion(revision, events, new Set([actor, target]))).toEqual([
    { kind: 'gesture', unitId: actor, targetId: actor, action: 'shield-brace' },
    { kind: 'gesture', unitId: actor, targetId: target, action: 'rally' },
  ]);
});
