import { expect, it } from 'vitest';

import { isHiringClosed, localPrices, type Situation } from './situations.js';

const situation = (kind: Situation['kind']): Situation => ({
  kind,
  siteId: 'bereznyak',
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

it('closes hiring on the eve of a raid alone', () => {
  expect(isHiringClosed([situation('ROBBED')])).toBe(false);
  expect(isHiringClosed([situation('ROBBED'), situation('EVE')])).toBe(true);
});
