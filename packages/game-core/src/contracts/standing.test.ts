import { describe, expect, it } from 'vitest';

import {
  ordinaryContractGenesis,
  prepareOrdinaryContractCommand,
  readOrdinaryContractState,
} from './ordinary.js';
import { ordinaryContractProfile, repeatOrderId } from './repeat-orders.js';
import { companyRenown, localPriceQ, RENOWN, settlementMemory, type Dealing } from './standing.js';

const paid = (crowns: number, siteId = 'bereznyak'): Dealing => ({
  kind: 'PAID',
  siteId,
  rewardQ: `${crowns}000000`,
});
const abandoned: Dealing = { kind: 'ABANDONED', siteId: 'bereznyak' };
const expired: Dealing = { kind: 'EXPIRED', siteId: 'bereznyak' };
const times = (count: number, dealing: Dealing) => Array.from({ length: count }, () => dealing);

describe('renown', () => {
  it('counts a point for every 20 crowns and at least one for a job', () => {
    expect(companyRenown([paid(5)]).points).toBe(1);
    expect(companyRenown([paid(39)]).points).toBe(1);
    expect(companyRenown([paid(40), paid(125)]).points).toBe(8);
    expect(companyRenown([{ kind: 'PAID', siteId: null, rewardQ: '60000000' }]).points).toBe(3);
  });

  it('gives no thanks for an escort who lost people, in renown or in memory', () => {
    const halved: Dealing = { ...paid(40), peopleLost: 1 };
    expect(companyRenown([paid(40), halved]).points).toBe(2);
    expect(settlementMemory([halved], 'bereznyak')).toMatchObject({ paid: 0, expired: 0 });
  });

  it('never falls below zero and never leaves a debt', () => {
    expect(companyRenown([expired, abandoned, expired]).points).toBe(0);
    expect(companyRenown([expired, paid(20)]).points).toBe(1);
    expect(companyRenown([...times(5, paid(20)), abandoned, expired]).points).toBe(0);
  });

  it.each([
    [0, 'UNKNOWN', 0, 'HEARD_OF'],
    [7, 'UNKNOWN', 0, 'HEARD_OF'],
    [8, 'HEARD_OF', 5, 'KNOWN'],
    [24, 'HEARD_OF', 5, 'KNOWN'],
    [25, 'KNOWN', 10, 'RESPECTED'],
    [59, 'KNOWN', 10, 'RESPECTED'],
    [60, 'RESPECTED', 15, 'FAMOUS'],
    [119, 'RESPECTED', 15, 'FAMOUS'],
    [120, 'FAMOUS', 20, undefined],
    [500, 'FAMOUS', 20, undefined],
  ])('calls a company with %i points %s', (points, name, raise, next) => {
    const renown = companyRenown(times(points, paid(20)));
    expect(renown.current).toMatchObject({ name, payRaisePercent: raise });
    expect(renown.next?.name).toBe(next);
  });
});

describe('settlement memory', () => {
  it('keeps the last ten dealings of one settlement', () => {
    const record = [
      ...times(3, expired),
      ...times(9, paid(20)),
      paid(20, 'tikhaya-gat'),
      abandoned,
    ];
    expect(settlementMemory(record, 'bereznyak')).toEqual({
      paid: 9,
      abandoned: 1,
      expired: 0,
      priceChangePercent: -7,
    });
    expect(settlementMemory(record, 'tikhaya-gat').priceChangePercent).toBe(-1);
    expect(settlementMemory(record, 'kamenny-brod').priceChangePercent).toBe(0);
  });

  it('moves prices by a tenth at most and never to zero', () => {
    expect(settlementMemory(times(12, paid(20)), 'bereznyak').priceChangePercent).toBe(-10);
    expect(settlementMemory(times(10, expired), 'bereznyak').priceChangePercent).toBe(10);
    expect(localPriceQ('4000000', -7)).toBe('3720000');
    expect(localPriceQ('4000000', 10)).toBe('4400000');
    expect(localPriceQ('5', 1)).toBe('6');
    expect(localPriceQ('1', -10)).toBe('1');
    expect(localPriceQ('4000000', 0)).toBe('4000000');
  });
});

describe('pay of a known company', () => {
  const order = ordinaryContractProfile(
    repeatOrderId({ from: 'severny-dvor', to: 'kamenny-brod', day: 3 }),
  )!;
  const accept = (profile: typeof order, payRaisePercent: number) => {
    const signed = prepareOrdinaryContractCommand(
      profile,
      ordinaryContractGenesis(profile),
      { type: 'ACCEPT' },
      {
        companyId: 'company.a',
        standingAt: profile.issuerPlace,
        atTick: '3000',
        expectedRevision: '0',
        sourceEventId: 'accept',
        gates: {
          DAYLIGHT: true,
          RAIDERS_DEFEATED: false,
          BEAST_DEFEATED: false,
          LIVING_MILL_BEAST_AT_NIGHT: false,
          HERBALIST_PRESENT: true,
          HERBALIST_EXILED: false,
        },
        payRaisePercent,
      },
    );
    if (signed.kind !== 'PREPARED') throw new Error(signed.code);
    return signed.next;
  };

  it('is signed with a repeat order, fits its purse and does not touch written jobs', () => {
    for (const { payRaisePercent } of RENOWN) {
      const { acceptedTerms } = readOrdinaryContractState(order, accept(order, payRaisePercent));
      expect(acceptedTerms!.rewardQ).toBe(String(21_000_000 + 210_000 * payRaisePercent));
      expect(BigInt(acceptedTerms!.rewardQ)).toBeLessThanOrEqual(BigInt(order.genesisWalletQ));
    }
    const nails = ordinaryContractProfile('ci.m1.ferry-nails.01')!;
    expect(accept(nails, 20).acceptedTerms!.rewardQ).toBe(nails.rewardQ);
  });

  it('is refused in a saved order when no renown gives it', () => {
    const signed = accept(order, 5);
    const forged = { ...signed, acceptedTerms: { ...signed.acceptedTerms!, rewardQ: '25000000' } };
    expect(() => readOrdinaryContractState(order, forged)).toThrow(TypeError);
  });
});
