import { describe, expect, it } from 'vitest';

import { hexKey } from '../combat/hex.js';
import { areBattleSpawnsConnected } from '../combat/map-connectivity.js';
import type { Dealing } from '../contracts/standing.js';
import { foeKind } from './bandits.js';
import {
  heavyOrderAdvice,
  heavyOrderId,
  heavyOrderPayQ,
  heavyOrderProfile,
  heavyOrderRefusal,
  heavyOrdersOnDay,
  isHuntPay,
  readHeavyOrder,
} from './heavy-orders.js';
import { huntProfile } from './lairs.js';

/** The rotation from day 0, with the measured advice and the pay before and after it rose. */
const SPEC = [
  ['kamenny-brod', 'veterans', 'FOUR', ['veteran', 'veteran', 'bow'], '131000000', '262000000'],
  [
    'tikhaya-gat',
    'captain',
    'TWO_COMPANIES',
    ['captain', 'deserter', 'deserter-archer'],
    '250000000',
    '500000000',
  ],
  [
    'kamenny-brod',
    'deserters',
    'TWO_COMPANIES',
    ['deserter', 'deserter', 'deserter-archer'],
    '200000000',
    '400000000',
  ],
  ['tikhaya-gat', 'veterans', 'FOUR', ['veteran', 'great-weapon', 'bow'], '131000000', '262000000'],
  [
    'kamenny-brod',
    'captain',
    'FOUR_ARMORED',
    ['captain', 'raider-weapon', 'bow'],
    '187000000',
    '375000000',
  ],
  [
    'tikhaya-gat',
    'deserters',
    'FOUR_ARMORED',
    ['deserter', 'deserter', 'deserter-archer'],
    '200000000',
    '400000000',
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
      const { group, day } = order;
      const [siteId, , advice, foes, olderQ, rewardQ] = SPEC[index]!;
      const hunt = heavyOrderProfile(order);
      expect(heavyOrderAdvice(order)).toBe(advice);
      expect(hunt.hostiles.map(foeKind)).toEqual(foes);
      expect(hunt.rewardQ).toBe(rewardQ);
      expect(heavyOrderProfile({ siteId, group, day }).rewardQ).toBe(olderQ);
      expect(BigInt(hunt.genesisWalletQ)).toBe(BigInt(heavyOrderPayQ(hunt, 20)));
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
    'ci.m1.heavy-kamenny-brod-veterans.2.2.2',
    'ci.m1.heavy-kamenny-brod-veterans.12345678',
    'ci.m1.heavy-kamenny-brod-veterans.2\n',
    'ci.m1.heavy-bereznyak-veterans.2',
    'ci.m1.heavy-kamenny-brod-toString.2',
    'CI.m1.heavy-kamenny-brod-veterans.2',
  ])('refuses the ID %j', (id) => {
    expect(readHeavyOrder(id)).toBeUndefined();
    expect(huntProfile(id)).toBeUndefined();
  });

  it('pays whole crowns, and what was signed before that', () => {
    const [veterans, captain] = heavyOrdersOnDay(0).map(({ siteId, group, day }) =>
      heavyOrderProfile({ siteId, group, day }),
    );
    expect([0, 5, 10, 15, 20].map((raise) => heavyOrderPayQ(veterans!, raise))).toEqual([
      '131000000',
      '137000000',
      '144000000',
      '150000000',
      '157000000',
    ]);
    expect(heavyOrderPayQ(captain!, 5)).toBe('262000000');
    for (const signedQ of ['131000000', '144000000', '131250000', '144375000'])
      expect(isHuntPay(veterans!, signedQ), signedQ).toBe(true);
    for (const wrongQ of ['130000000', '144100000', '145000000', '250000000'])
      expect(isHuntPay(veterans!, wrongQ), wrongQ).toBe(false);
    const lair = huntProfile('ci.m1.lair-gate.0.1')!;
    expect(isHuntPay(lair, lair.rewardQ)).toBe(true);
    expect(isHuntPay(lair, heavyOrderPayQ(lair, 10))).toBe(false);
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
