import { expect, it } from 'vitest';

import { ORDER_SETTLEMENT_IDS, repeatOrderId } from './repeat-orders.js';
import {
  isHiringClosed,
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

it('visits every settlement with every event in 48 days, three days in four', () => {
  const days = Array.from({ length: 52 }, (_, day) => situationByTurn(day));
  expect(days.slice(0, 4)).toEqual([undefined, undefined, undefined, undefined]);
  for (const [day, now] of days.slice(4).entries()) {
    const today = day + 4;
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
});

it('asks for a delivery during everything but the eve of a raid', () => {
  const asked = (kind: Situation['kind']) => {
    const order = situationOrder(situation(kind));
    return order && repeatOrderId(order);
  };
  expect(asked('EVE')).toBeUndefined();
  expect(asked('ROBBED')).toBe('ci.m1.order-robbed-bereznyak.3');
  expect(asked('FAIR')).toBe('ci.m1.order-fair-bereznyak.3');
});

it('closes hiring on the eve of a raid alone', () => {
  expect(isHiringClosed([situation('ROBBED')])).toBe(false);
  expect(isHiringClosed([situation('ROBBED'), situation('EVE')])).toBe(true);
});
