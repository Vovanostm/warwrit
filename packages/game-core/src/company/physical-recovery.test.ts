import { expect, it } from 'vitest';
import { remainingRecoveryTicks } from './physical-recovery.js';
import type { ConditionInstance, PhysicalVitals } from './physical-types.js';
import { campaignTick } from './values.js';

const pools: PhysicalVitals = {
  characterId: 'mora',
  sourceId: 'observed-pools',
  maximumHealth: 73,
  currentHealth: 71,
  healthCarry: '54',
  maximumStamina: 100,
  currentStamina: 100,
  staminaCarry: '0',
};

const wound: ConditionInstance = {
  characterId: 'mora',
  conditionId: 'wound',
  definitionId: 'minor-field-wound',
  sourceEventId: 'combat-wound',
  causeId: 'wolf-combat',
  onsetTick: campaignTick('100'),
  deadlineTick: null,
  care: null,
  recoveryTicks: '36',
  resolvedAt: null,
  resolutionSourceId: null,
  scarId: null,
};

it('inverts pool recovery with the carried fraction and rounds up any remaining fraction', () => {
  expect(remainingRecoveryTicks(pools, [])).toBe(2n);
  expect(remainingRecoveryTicks({ ...pools, healthCarry: '53' }, [])).toBe(3n);
  expect(remainingRecoveryTicks({ ...pools, currentStamina: 50 }, [])).toBe(5n);
  expect(remainingRecoveryTicks({ ...pools, currentHealth: 73 }, [])).toBe(0n);
});

it('uses the longest remaining pool or wound duration and the actual treatment modifier', () => {
  expect(remainingRecoveryTicks(pools, [wound])).toBe(14n);
  const serious = { ...wound, definitionId: 'severe-stable-wound' };
  expect(remainingRecoveryTicks(pools, [serious])).toBeUndefined();
  expect(
    remainingRecoveryTicks(pools, [
      {
        ...serious,
        care: {
          careDefinitionId: 'wound-care',
          sourceId: 'covered-care',
          fulfilledAt: campaignTick('110'),
          channel: 'MATERIAL',
          recoveryTicksRequired: '185',
        },
      },
    ]),
  ).toBe(149n);
});
