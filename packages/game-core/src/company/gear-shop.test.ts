import { expect, it } from 'vitest';

import { localPrices } from '../contracts/situations.js';
import { localPriceQ } from '../contracts/standing.js';
import { COMPANY_CATALOGUE } from './definitions.js';
import { equipmentSaleQuote } from './equipment-sale.js';
import { GEAR_GOOD_IDS, gearPriceQ, gearShelf, marketPurseQ } from './gear-shop.js';
import { supplyPriceQ } from './supplies.js';

it('restocks an ordinary thing every day and a better one every second day', () => {
  expect(gearShelf('bow', [], '30000')).toEqual({ left: 3 });
  expect(gearShelf('bow', ['30100', '30200', '30300'], '30999')).toEqual({
    left: 0,
    nextAtTick: '31000',
  });
  expect(gearShelf('bow', ['30100', '30200', '30300'], '32500')).toEqual({
    left: 2,
    nextAtTick: '33000',
  });
  // A shelf that was full for a month did not save the deliveries it had no room for.
  expect(gearShelf('bow', ['100', '30300', '30300', '30300'], '30300').left).toBe(0);
  expect(gearShelf('war-axe', ['3500'], '3999')).toEqual({ left: 0, nextAtTick: '4000' });
  expect(gearShelf('war-axe', ['4500'], '5999')).toEqual({ left: 0, nextAtTick: '6000' });
  expect(gearShelf('war-axe', ['4500'], '6000')).toEqual({ left: 1 });
});

it('fills a poor purse to 60 crowns once a day', () => {
  expect(marketPurseQ('5000000', undefined, '40500')).toBe('150000000');
  expect(marketPurseQ('5000000', '39999', '40500')).toBe('150000000');
  expect(marketPurseQ('5000000', '40001', '40500')).toBe('5000000');
  expect(marketPurseQ('190000000', undefined, '40500')).toBe('190000000');
});

it('never pays a company to buy gear and bring it back', () => {
  for (const goodId of GEAR_GOOD_IDS) {
    const whole = { definitionId: goodId, currentCondition: 1, maximumCondition: 1 };
    const cheapest = BigInt(localPriceQ(gearPriceQ(goodId), -30));
    expect(BigInt(equipmentSaleQuote(whole)!), goodId).toBeLessThan(cheapest);
  }
});

it('pays for better loot by its condition', () => {
  const mail = { definitionId: 'mail-coat', maximumCondition: 85 };
  expect(equipmentSaleQuote({ ...mail, currentCondition: 85 })).toBe('28000000');
  expect(equipmentSaleQuote({ ...mail, currentCondition: 43 })).toBe('14164705');
  // Ruined mail is still iron. Nobody has to carry it for ever.
  expect(equipmentSaleQuote({ ...mail, currentCondition: 0 })).toBe('1000000');
});

it('never pays more for a repaired thing than the cheapest kits cost', () => {
  const kit = COMPANY_CATALOGUE.items.find(({ id }) => id === 'repair-unit')!.repairArmorPoints!;
  const kitQ = BigInt(supplyPriceQ('REPAIR_UNIT', 'kamenny-brod', localPrices(-10, [])));
  expect(kitQ).toBe(1_800_000n);
  for (const { id, maxArmor } of COMPANY_CATALOGUE.items) {
    if (!maxArmor) continue;
    const quote = (condition: number) =>
      BigInt(
        equipmentSaleQuote({
          definitionId: id,
          currentCondition: Math.min(condition, maxArmor),
          maximumCondition: maxArmor,
        }) ?? '0',
      );
    for (let worn = 0; worn < maxArmor; worn += 1)
      expect(quote(worn + kit) - quote(worn), `${id} at ${worn}`).toBeLessThanOrEqual(kitQ);
  }
});
