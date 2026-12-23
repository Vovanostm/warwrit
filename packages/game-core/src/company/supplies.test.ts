import { expect, it } from 'vitest';

import { repairUnitStock } from './supplies.js';

it('restocks ten repair kits a day up to a full shelf in one town', () => {
  const stock = (sold: number, tick: string) => repairUnitStock('kamenny-brod', sold, tick);
  expect(stock(0, '0')).toBe(120);
  expect(stock(0, '30000')).toBe(120);
  expect(stock(120, '999')).toBe(0);
  expect(stock(120, '1000')).toBe(10);
  expect(stock(135, '1000')).toBe(0);
  expect(repairUnitStock('bereznyak', 0, '1000')).toBe(0);
});
