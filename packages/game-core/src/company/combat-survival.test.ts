import { expect, it } from 'vitest';

import type { BattleState } from '../combat/types.js';
import { permanentInjury, survivesFall } from './combat-survival.js';

const unit = (id: string, partyId: string, status: string, sideId = 'ours') => ({
  id,
  partyId,
  sideId,
  status,
  health: status === 'dead' ? 0 : 10,
});
const battle = (battleId: string, changes: object = {}) =>
  ({
    battleId,
    status: 'resolved',
    outcome: { reason: 'last-side-standing', winnerSideId: 'ours' },
    units: [
      unit('fallen', 'company', 'dead'),
      unit('friend', 'company', 'active'),
      unit('ally', 'other-company', 'active'),
      unit('wolf', 'pack', 'dead', 'theirs'),
    ],
    ...changes,
  }) as unknown as BattleState;
const battleIds = Array.from({ length: 1000 }, (_, index) => `battle-${index}`);
const survivors = (changes?: object, unitId = 'fallen') =>
  battleIds.filter((id) => survivesFall(battle(id, changes), unitId));

it('finds about half of the fallen alive, and the same ones on every retry', () => {
  const found = survivors();
  expect(found.length).toBeGreaterThan(450);
  expect(found.length).toBeLessThan(550);
  expect(survivors()).toEqual(found);
});

it('finds nobody alive unless their own company holds the field', () => {
  const outcome = (reason: string, winnerSideId: string | null) => ({
    outcome: { reason, winnerSideId },
  });
  expect(survivors({ status: 'active', outcome: null })).toEqual([]);
  expect(survivors(outcome('last-side-standing', 'theirs'))).toEqual([]);
  expect(survivors(outcome('round-limit', null))).toEqual([]);
  for (const status of ['retreated', 'dead'])
    expect(
      survivors({
        units: [
          unit('fallen', 'company', 'dead'),
          unit('friend', 'company', status),
          unit('ally', 'other-company', 'active'),
        ],
      }),
    ).toEqual([]);
  expect(survivors({}, 'friend')).toEqual([]);
  expect(survivors({}, 'wolf')).toEqual([]);
});

it('leaves out a body that a beast has eaten', () => {
  const [fallen, ...others] = battle('any').units;
  expect(survivors({ units: [{ ...fallen, eaten: true }, ...others] })).toEqual([]);
});

it('gives an injury the fighter does not have yet until they have all seven', () => {
  const held: string[] = [];
  for (let injury; (injury = permanentInjury('battle', 'fallen', held)) !== undefined;)
    held.push(injury);
  expect(new Set(held).size).toBe(7);
  expect(held.every((id) => id.startsWith('injury-'))).toBe(true);
  const spread = new Set(battleIds.map((id) => permanentInjury(id, 'fallen', [])));
  expect(spread.size).toBe(7);
});
