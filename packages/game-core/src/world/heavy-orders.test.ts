import { describe, expect, it } from 'vitest';

import { hexKey } from '../combat/hex.js';
import { areBattleSpawnsConnected } from '../combat/map-connectivity.js';
import type { Dealing } from '../contracts/standing.js';
import { foeKind } from './bandits.js';
import {
  heavyOrderAdvice,
  heavyOrderId,
  heavyOrderProfile,
  heavyOrderRefusal,
  heavyOrdersOnDay,
  readHeavyOrder,
} from './heavy-orders.js';
import { huntProfile } from './lairs.js';

/** The rotation from day 0, with the measured advice. */
const SPEC = [
  ['kamenny-brod', 'veterans', 'FOUR', ['veteran', 'veteran', 'bow'], '131250000'],
  [
    'tikhaya-gat',
    'captain',
    'TWO_COMPANIES',
    ['captain', 'deserter', 'deserter-archer'],
    '250000000',
  ],
  [
    'kamenny-brod',
    'deserters',
    'TWO_COMPANIES',
    ['deserter', 'deserter', 'deserter-archer'],
    '200000000',
  ],
  ['tikhaya-gat', 'veterans', 'FOUR', ['veteran', 'great-weapon', 'bow'], '131250000'],
  ['kamenny-brod', 'captain', 'FOUR_ARMORED', ['captain', 'raider-weapon', 'bow'], '187500000'],
  [
    'tikhaya-gat',
    'deserters',
    'FOUR_ARMORED',
    ['deserter', 'deserter', 'deserter-archer'],
    '200000000',
  ],
] as const;

const orders = [9_999_998, 1_000_000, 1_000_002].flatMap(heavyOrdersOnDay);

describe('heavy orders', () => {
  it('asks for the three groups of each payer in turn, every second day', () => {
    const asked = [0, 2, 4].flatMap(heavyOrdersOnDay);
    expect(asked.map(({ siteId, group }) => [siteId, group])).toEqual(
      SPEC.map(([siteId, group]) => [siteId, group]),
    );
    expect(heavyOrdersOnDay(3)).toEqual(heavyOrdersOnDay(2));
    expect(heavyOrdersOnDay(6).map(({ group }) => group)).toEqual(['veterans', 'captain']);
    for (const [index, order] of asked.entries()) {
      const [siteId, , advice, foes, rewardQ] = SPEC[index]!;
      const hunt = heavyOrderProfile(order);
      expect(heavyOrderAdvice(order)).toBe(advice);
      expect(hunt.hostiles.map(foeKind)).toEqual(foes);
      expect(hunt.rewardQ).toBe(rewardQ);
      expect(hunt.genesisWalletQ).toBe(String((BigInt(rewardQ) * 120n) / 100n));
      expect(hunt.issuerLocation.siteId).toBe(siteId);
    }
  });

  it.each(orders)('rebuilds $siteId $group from its ID and finds room for everyone', (order) => {
    const id = heavyOrderId(order);
    const hunt = huntProfile(id)!;
    expect(readHeavyOrder(id)).toEqual(order);
    expect(hunt).toEqual(heavyOrderProfile(order));

    // A loot ID embeds the foe ID twice and still has to fit in 256 characters.
    const ids = hunt.hostiles.map(({ entityId }) => entityId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const foe of ids) expect(foe.length).toBeLessThanOrEqual(51);

    const lines = [
      { allies: hunt.alliedSlots, foes: hunt.hostiles.map(({ position }) => position) },
      { allies: hunt.repeatAlliedSlots ?? hunt.alliedSlots, foes: hunt.repeatHostileSlots! },
    ];
    expect(hunt.repeatHostileSlots!.length).toBeGreaterThanOrEqual(hunt.hostiles.length);
    for (const { allies, foes } of lines) {
      const taken = [...allies, ...hunt.combatMap.blocked, ...foes].map(hexKey);
      expect(new Set(taken).size).toBe(taken.length);
      expect(areBattleSpawnsConnected(hunt.combatMap, [...allies, ...foes])).toBe(true);
    }
  });

  it.each([
    'ci.m1.heavy-kamenny-brod-veterans.3',
    'ci.m1.heavy-kamenny-brod-veterans.02',
    'ci.m1.heavy-kamenny-brod-veterans.-2',
    'ci.m1.heavy-kamenny-brod-veterans.2.1',
    'ci.m1.heavy-kamenny-brod-veterans.12345678',
    'ci.m1.heavy-kamenny-brod-veterans.2\n',
    'ci.m1.heavy-bereznyak-veterans.2',
    'ci.m1.heavy-kamenny-brod-toString.2',
    'CI.m1.heavy-kamenny-brod-veterans.2',
  ])('refuses the ID %j', (id) => {
    expect(readHeavyOrder(id)).toBeUndefined();
    expect(huntProfile(id)).toBeUndefined();
  });

  it('opens to a known company and closes to one that broke its word there', () => {
    const paid = (siteId: string, crowns: number): Dealing => ({
      kind: 'PAID',
      siteId,
      rewardQ: `${crowns}000000`,
    });
    const missed: Dealing = { kind: 'EXPIRED', siteId: 'kamenny-brod' };
    const left: Dealing = { kind: 'ABANDONED', siteId: 'kamenny-brod' };
    const known = paid('bereznyak', 500);

    expect(heavyOrderRefusal([], 'kamenny-brod')).toBe('RENOWN');
    expect(heavyOrderRefusal([paid('bereznyak', 480)], 'kamenny-brod')).toBe('RENOWN');
    expect(heavyOrderRefusal([known], 'kamenny-brod')).toBeUndefined();

    const famous = paid('bereznyak', 2_000);
    expect(heavyOrderRefusal([famous, left, left], 'kamenny-brod')).toBeUndefined();
    expect(heavyOrderRefusal([famous, left, missed], 'kamenny-brod')).toBe('DISTRUST');
    expect(heavyOrderRefusal([famous, left, missed], 'tikhaya-gat')).toBeUndefined();
  });
});
