import { expect, it } from 'vitest';

import { repairUnitStock, settlementShelves, supplyPriceQ } from './supplies.js';

it('restocks ten repair kits a day up to a full shelf in one town', () => {
  const stock = (sold: number, tick: string) => repairUnitStock('kamenny-brod', sold, tick);
  expect(stock(0, '0')).toBe(120);
  expect(stock(0, '30000')).toBe(120);
  expect(stock(120, '999')).toBe(0);
  expect(stock(120, '1000')).toBe(10);
  expect(stock(135, '1000')).toBe(0);
  expect(repairUnitStock('bereznyak', 0, '1000')).toBe(0);
});

it('brings food and dressings every day up to full shelves', () => {
  const emptied = { rations: 0, herbalistMedicalUnits: 0, atTick: '4500' };
  const at = (tick: string) => settlementShelves('bereznyak', emptied, tick);
  expect(at('4999')).toEqual({ rations: 0, herbalistMedicalUnits: 0 });
  expect(at('5000')).toEqual({ rations: 60, herbalistMedicalUnits: 6 });
  expect(at('9000')).toEqual({ rations: 300, herbalistMedicalUnits: 12 });
  expect(at('90000')).toEqual({ rations: 300, herbalistMedicalUnits: 12 });
  // A clock that a tester moved back takes nothing away.
  expect(at('0')).toEqual({ rations: 0, herbalistMedicalUnits: 0 });
});

it('sells dressings in two towns, dearer away from the herbs', () => {
  const units = (siteId: string) => settlementShelves(siteId, undefined, '0').herbalistMedicalUnits;
  expect(['bereznyak', 'kamenny-brod', 'severny-dvor', 'tikhaya-gat'].map(units)).toEqual([
    12, 12, 0, 0,
  ]);
  expect(supplyPriceQ('MEDICAL_UNIT', 'bereznyak', 0)).toBe('5000000');
  expect(supplyPriceQ('MEDICAL_UNIT', 'kamenny-brod', 0)).toBe('8000000');
});
