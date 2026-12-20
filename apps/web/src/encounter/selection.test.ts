import { expect, it } from 'vitest';
import { attackApproach, inspectEncounterUnit } from './selection.js';

it('compares approaches to one enemy without changing the order of the private quotes', () => {
  const step = {
    to: { q: -2, r: -1 },
    path: [{ q: -2, r: -1 }],
    actionPointCost: 1,
    staminaCost: 4,
    reactionCount: 1,
    fireDamage: 0,
    attackAffordableAfter: true,
    attackTargetIdsAfter: ['wolf'],
  };
  const strike = {
    attackerId: 'guard',
    hitChance: 100,
    damage: { health: { minimum: 8, maximum: 8 }, armor: { minimum: 0, maximum: 0 } },
  };
  expect(attackApproach([{ ...step, reactions: [strike] }], 'wolf', 8)).toBeUndefined();
  expect(
    attackApproach([{ ...step, reactions: [{ ...strike, hitChance: 95 }] }], 'wolf', 8),
  ).toEqual(step.to);
  const alternate = { ...step, to: { q: -1, r: 0 } };
  for (const other of [
    { ...alternate, attackTargetIdsAfter: ['different'] },
    { ...alternate, attackAffordableAfter: false },
    { ...alternate, reactionCount: 0, fireDamage: 8 },
    { ...alternate, reactionCount: 2 },
    { ...alternate, fireDamage: 1 },
    { ...alternate, actionPointCost: 2 },
    { ...alternate, staminaCost: 5 },
  ]) {
    expect(attackApproach(Object.freeze([other, step]), 'wolf', 8)).toEqual(step.to);
  }
  expect(attackApproach([step, alternate], 'wolf', 8)).toEqual(step.to);
  expect(attackApproach([step, alternate], 'missing', 8)).toBeUndefined();
  expect(attackApproach([{ ...step, fireDamage: 8 }], 'wolf', 8)).toBeUndefined();
});

it('pins an inspected enemy without changing the authorized actor selection', () => {
  expect(inspectEncounterUnit('enemy', 'company-unit')).toEqual({
    inspectedUnitId: 'enemy',
    commandUnitId: undefined,
  });
});

it('updates command selection only for a controllable owned unit', () => {
  expect(inspectEncounterUnit('company-unit', 'company-unit')).toEqual({
    inspectedUnitId: 'company-unit',
    commandUnitId: 'company-unit',
  });
});

it('does not replace the active actor when another owned unit is inspected', () => {
  expect(inspectEncounterUnit('other-company-unit', 'active-company-unit')).toEqual({
    inspectedUnitId: 'other-company-unit',
    commandUnitId: undefined,
  });
});
