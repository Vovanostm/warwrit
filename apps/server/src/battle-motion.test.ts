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

it.each([
  ['armor-pressure', 'sword-shield', 1],
  ['reach-thrust', 'spear', 2],
  ['aimed-shot', 'bow', 3],
] as const)('projects the resolved %s from the combat engine', (skillId, weaponId, range) => {
  const first = combat.sideId('first');
  const second = combat.sideId('second');
  const attributes = {
    health: 100,
    armor: 40,
    stamina: 100,
    initiative: 100,
    accuracy: 80,
    defense: 5,
    morale: 80,
  };
  const { state } = combat.startBattle({
    schemaVersion: 1,
    battleId,
    rulesetId: combat.SPRITE_PROTOTYPE_V3_RULESET_ID,
    seed: 31,
    map: { hexes: combat.createHexagon(4), blocked: [] },
    sides: [
      { id: first, retreatHexes: [{ q: -4, r: 0 }] },
      { id: second, retreatHexes: [{ q: 4, r: 0 }] },
    ],
    units: [
      {
        id: actor,
        sideId: first,
        position: { q: 0, r: 0 },
        weaponId,
        skillRanks: { [skillId]: 1 },
        attributes,
      },
      {
        id: target,
        sideId: second,
        position: { q: range, r: 0 },
        weaponId: 'raider',
        attributes: { ...attributes, initiative: 10 },
      },
    ],
  });
  const result = combat.applyCombatCommand(state, {
    type: 'use-skill',
    commandId: combat.commandId(skillId),
    activationId: state.activation!.id,
    actorId: actor,
    targetId: target,
    skillId,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  const attack = result.events.find((event) => event.type === 'attack.resolved')!;
  expect(
    projectBattleMotion(result.state.revision, result.events, new Set([actor, target])),
  ).toEqual([{ kind: 'attack', unitId: actor, targetId: target, hit: attack.hit, skillId }]);
});
