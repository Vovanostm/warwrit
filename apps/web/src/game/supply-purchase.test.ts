import { expect, it } from 'vitest';
import { readSupplyPurchaseResult, supplyPurchaseQuote } from './supply-purchase.js';
import { foodReserve, formatRations } from './format.js';

it('distinguishes a little remaining food from an empty wagon', () => {
  expect(foodReserve({ rations: 0, people: 2, days: 0.08 }, 2)).toContain('меньше 0,1 дн.');
  expect(foodReserve({ rations: 0, people: 2, days: 0 }, 2)).toContain('— 0 дн.');
  expect(foodReserve({ rations: 1, people: 0, days: 0 })).toBe('Целых пайков: 1.');
});

it.each([
  [1, '1 рацион'],
  [2, '2 рациона'],
  [5, '5 рационов'],
  [11, '11 рационов'],
  [21, '21 рацион'],
])('declines %i rations in the visible quantity', (quantity, text) =>
  expect(formatRations(quantity)).toBe(text),
);

it('keeps an uncertain request until the server identifies its definitive receipt', () => {
  expect(
    readSupplyPurchaseResult({ commandId: 'order', ok: true, publicRevision: '2' }, 'order'),
  ).toEqual({ ok: true });
  expect(
    readSupplyPurchaseResult(
      { commandId: 'order', ok: false, code: 'CAPACITY', publicRevision: '1' },
      'order',
    ),
  ).toEqual({ ok: false, code: 'CAPACITY' });
  for (const body of [
    null,
    {},
    { commandId: 'other', ok: true },
    { commandId: 'order' },
    { commandId: 'order', ok: false },
    { commandId: 'order', ok: true },
    { commandId: 'order', ok: false, code: 'CAPACITY' },
    { commandId: 'order', ok: true, publicRevision: 'invalid' },
  ]) {
    expect(() => readSupplyPurchaseResult(body, 'order')).toThrow('Результат неизвестен');
  }
});

it('quotes only shop-accessible money and validates quantity while allowing an exact pending retry', () => {
  const shop = {
    siteId: 'kamenny-brod',
    revision: '0',
    rations: 300,
    herbalistMedicalUnits: 12,
    medicalUnitPriceQ: '5000000',
    repairUnits: 3,
    repairUnitPriceQ: '2000000',
    rationPriceQ: '4000000',
    availableCashQ: '800000000',
  };
  expect(supplyPurchaseQuote(shop, undefined, 10, undefined, false, false)).toMatchObject({
    canPurchase: false,
    disabled: true,
    inputDisabled: true,
    buttonText: 'Компания завершила свой путь',
  });
  expect(supplyPurchaseQuote(shop, undefined, 10, undefined, false, true)).toMatchObject({
    costQ: '40000000',
    affordable: true,
    canPurchase: true,
    disabled: false,
    weight: 5,
  });
  expect(
    supplyPurchaseQuote({ ...shop, availableCashQ: '0' }, undefined, 1, undefined, false, true)
      .canPurchase,
  ).toBe(false);
  expect(
    supplyPurchaseQuote(
      {
        siteId: shop.siteId,
        revision: shop.revision,
        rations: shop.rations,
        herbalistMedicalUnits: shop.herbalistMedicalUnits,
        medicalUnitPriceQ: shop.medicalUnitPriceQ,
        repairUnits: shop.repairUnits,
        repairUnitPriceQ: shop.repairUnitPriceQ,
        rationPriceQ: shop.rationPriceQ,
      },
      undefined,
      1,
      undefined,
      false,
      true,
    ).canPurchase,
  ).toBe(false);
  for (const quantity of [0, 101, 1.5, NaN])
    expect(supplyPurchaseQuote(shop, undefined, quantity, undefined, false, true).canPurchase).toBe(
      false,
    );
  expect(
    supplyPurchaseQuote({ ...shop, rations: 9 }, undefined, 10, undefined, false, true).canPurchase,
  ).toBe(false);
  expect(
    supplyPurchaseQuote(shop, undefined, 3, undefined, false, true, 'REPAIR_UNIT'),
  ).toMatchObject({ costQ: '6000000', weight: 0.75, buttonText: 'Купить 3 шт. · 6 кр.' });
  expect(
    supplyPurchaseQuote(shop, undefined, 4, undefined, false, true, 'REPAIR_UNIT').canPurchase,
  ).toBe(false);
  const pending = {
    schemaVersion: 2 as const,
    commandId: 'pending',
    type: 'BuySupplies' as const,
    expectedPublicRevision: '1',
    payload: { siteId: 'kamenny-brod', shopRevision: '0', quantity: 10 },
  };
  const empty = { ...shop, siteId: 'bereznyak', herbalistMedicalUnits: 0 };
  expect(
    supplyPurchaseQuote(empty, undefined, 1, undefined, false, true, 'MEDICAL_UNIT'),
  ).toMatchObject({ disabled: true, buttonText: 'Нет в продаже' });
  const retryKit = {
    ...pending,
    payload: { ...pending.payload, siteId: 'bereznyak', goodId: 'MEDICAL_UNIT' as const },
  };
  expect(
    supplyPurchaseQuote(empty, undefined, 1, retryKit, false, true, 'MEDICAL_UNIT'),
  ).toMatchObject({ disabled: false, buttonText: 'Повторить эту же покупку' });
  expect(supplyPurchaseQuote(undefined, undefined, 10, pending, false, true)).toMatchObject({
    canPurchase: true,
    inputDisabled: true,
    hideTotals: true,
    buttonText: 'Повторить эту же покупку',
  });
  expect(supplyPurchaseQuote(shop, undefined, 10, pending, false, false).canPurchase).toBe(true);
  expect(supplyPurchaseQuote(shop, undefined, 10, undefined, true, true)).toMatchObject({
    disabled: true,
    buttonText: 'Покупаем…',
  });
});

it('does not quote zero crowns before the shop responds', () => {
  expect(supplyPurchaseQuote(undefined, undefined, 10, undefined, false, true)).toMatchObject({
    buttonText: 'Цена пока недоступна',
    disabled: true,
  });
});
