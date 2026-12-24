import { expect, it } from 'vitest';

import { ORDER_SETTLEMENT_IDS, repeatOrderId } from './repeat-orders.js';
import {
  hiringClosedBy,
  localPrices,
  situationByTurn,
  situationOrder,
  type Situation,
} from './situations.js';

const situation = (kind: Situation['kind']): Situation => ({
  kind,
  siteId: 'bereznyak',
  firstDay: 3,
  lastDay: 4,
});

it('keeps the usual price when nothing happens', () => {
  expect(localPrices(0, [])).toEqual({ rations: 0, goods: 0, signing: 0 });
  expect(localPrices(-4, [])).toEqual({ rations: -4, goods: -4, signing: -4 });
});

it('counts the dearest misfortune once and adds what the settlement remembers', () => {
  expect(localPrices(3, [situation('EVE')])).toEqual({ rations: 28, goods: 3, signing: 3 });
  expect(localPrices(3, [situation('EVE'), situation('ROBBED')])).toEqual({
    rations: 28,
    goods: 28,
    signing: 3,
  });
});

it('makes a fair cheaper, even right after a raid', () => {
  expect(localPrices(0, [situation('FAIR')])).toEqual({ rations: -20, goods: -20, signing: 0 });
  expect(localPrices(0, [situation('ROBBED'), situation('FAIR')])).toEqual({
    rations: 5,
    goods: 5,
    signing: 0,
  });
  expect(localPrices(-4, [situation('PLAGUE'), situation('RECRUITERS')])).toEqual({
    rations: 46,
    goods: -4,
    signing: 46,
  });
});

it('visits every settlement with every event in 48 days of peace, three days in four', () => {
  expect([0, 1, 2, 3].map(situationByTurn)).toEqual(Array(4).fill(undefined));
  const days = Array.from({ length: 48 }, (_, day) => situationByTurn(day + 48));
  for (const [day, now] of days.entries()) {
    const today = day + 48;
    if (today % 4 === 3) expect(now).toBeUndefined();
    else
      expect(now).toMatchObject({
        firstDay: today - (today % 4),
        lastDay: today - (today % 4) + 2,
      });
  }
  const pairs = days.flatMap((now) => (now ? [`${now.kind} ${now.siteId}`] : []));
  expect(new Set(pairs).size).toBe(3 * ORDER_SETTLEMENT_IDS.length);
  expect(situationByTurn(52)).toEqual({ ...situationByTurn(4), firstDay: 52, lastDay: 54 });
  const inWar = Array.from({ length: 16 }, (_, day) => situationByTurn(day + 20));
  expect(inWar).toEqual(Array(16).fill(undefined));
});

it('asks for a delivery wherever one helps', () => {
  const asked = (kind: Situation['kind']) => {
    const order = situationOrder(situation(kind));
    return order && repeatOrderId(order);
  };
  expect(asked('EVE')).toBeUndefined();
  expect(asked('ROBBED')).toBe('ci.m1.order-robbed-bereznyak.3');
  expect(asked('FAIR')).toBe('ci.m1.order-fair-bereznyak.3');
  expect(asked('SIEGE')).toBeUndefined();
});

it('closes hiring on the eve of a raid and during a siege', () => {
  expect(hiringClosedBy([situation('ROBBED'), situation('WAR_COMES')])).toBeUndefined();
  expect(hiringClosedBy([situation('ROBBED'), situation('EVE')])).toBe('EVE');
  expect(hiringClosedBy([situation('EVE'), situation('SIEGE')])).toBe('SIEGE');
});
