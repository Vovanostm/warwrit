import type {
  CompanyHoldingsDto,
  OrdinaryPlayerCompanyCommandV2Dto,
  SupplyGoodId,
  SupplyShopDto,
} from '@warwrit/protocol';
import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import { formatCrowns, formatRations } from './format.js';

export type SupplyPurchaseAttempt = Extract<
  OrdinaryPlayerCompanyCommandV2Dto,
  { type: 'BuySupplies' }
>;
export type SupplyPurchaseResult =
  { readonly ok: true } | { readonly ok: false; readonly code: string };

/** Our own words, or these when the browser reports a broken connection in English. */
export const shownError = (error: unknown, otherwise: string): string =>
  error instanceof Error && /[а-яё]/iu.test(error.message) ? error.message : otherwise;

/** A receipt must identify this exact request before its uncertain slot can be cleared. */
export function readSupplyPurchaseResult(value: unknown, commandId: string): SupplyPurchaseResult {
  if (!value || typeof value !== 'object')
    throw new Error('Результат неизвестен. Повторите эту же покупку.');
  if (!('commandId' in value) || value.commandId !== commandId)
    throw new Error('Результат неизвестен. Повторите эту же покупку.');
  if (!('publicRevision' in value) || !isPublicRevision(value.publicRevision))
    throw new Error('Результат неизвестен. Повторите эту же покупку.');
  if ('ok' in value && value.ok === true) return { ok: true };
  if ('ok' in value && value.ok === false && 'code' in value && typeof value.code === 'string')
    return { ok: false, code: value.code };
  throw new Error('Результат неизвестен. Повторите эту же покупку.');
}

function isPublicRevision(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value);
}

export async function sendSupplyPurchase(
  apiBaseUrl: string,
  companyId: string,
  attempt: Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'BuySupplies' | 'LineArmor' }>,
): Promise<SupplyPurchaseResult> {
  const response = await fetch(`${apiBaseUrl}/company/commands`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId },
    body: JSON.stringify(attempt),
  });
  if (response.status >= 500)
    throw new Error('Нет ответа. Повторите эту же покупку. Второй раз деньги не возьмут.');
  return readSupplyPurchaseResult(await response.json(), attempt.commandId);
}

/** What each good is called, weighs and costs at this counter. */
export const SUPPLY_GOODS: Readonly<
  Record<
    SupplyGoodId,
    {
      readonly name: string;
      readonly counted: string;
      readonly unitsPerKg: number;
      readonly priceQ: (shop: SupplyShopDto) => string;
      readonly stock: (shop: SupplyShopDto) => number;
    }
  >
> = {
  RATION: {
    name: 'Рацион',
    counted: 'рационов',
    unitsPerKg: 2,
    priceQ: (shop) => shop.rationPriceQ,
    stock: (shop) => shop.rations,
  },
  MEDICAL_UNIT: {
    name: 'Медицинский набор',
    counted: 'медицинских наборов',
    unitsPerKg: 5,
    priceQ: (shop) => shop.medicalUnitPriceQ,
    stock: (shop) => shop.herbalistMedicalUnits,
  },
  REPAIR_UNIT: {
    name: 'Ремонтный набор',
    counted: 'ремонтных наборов',
    unitsPerKg: 4,
    priceQ: (shop) => shop.repairUnitPriceQ,
    stock: (shop) => shop.repairUnits,
  },
};

/** Quote and controls fail closed while local funds or stock are unknown. */
export function supplyPurchaseQuote(
  shop: SupplyShopDto | undefined,
  holdings: CompanyHoldingsDto | undefined,
  quantity: number,
  pending: SupplyPurchaseAttempt | undefined,
  busy: boolean,
  active: boolean,
  goodId: SupplyGoodId = 'RATION',
) {
  const { valid, costQ, affordable, days, stock } = supplyQuantityQuote(
    shop,
    holdings,
    quantity,
    goodId,
  );
  const canPurchase =
    Boolean(pending) || Boolean(active && shop && valid && quantity <= stock && affordable);
  const quantityLabel = goodId === 'RATION' ? formatRations(quantity) : `${quantity} шт.`;
  let buttonText = goodId === 'RATION' ? 'Выберите количество пайков' : 'Выберите число наборов';
  if (!shop) buttonText = 'Цена пока недоступна';
  else if (goodId !== 'RATION' && !stock) buttonText = 'Нет в продаже';
  else if (valid) buttonText = `Купить ${quantityLabel} · ${formatCrowns(costQ)} кр.`;
  if (pending) buttonText = 'Повторить эту же покупку';
  if (!active && !pending) buttonText = 'Компания завершила свой путь';
  if (busy) buttonText = 'Покупаем…';
  return {
    goodId,
    stock,
    costQ,
    affordable,
    days,
    weight: valid ? quantity / SUPPLY_GOODS[goodId].unitsPerKg : 0,
    canPurchase,
    disabled: busy || !canPurchase,
    inputDisabled: busy || Boolean(pending) || !active,
    hideTotals: Boolean(pending),
    buttonText,
  };
}
export type SupplyQuote = ReturnType<typeof supplyPurchaseQuote>;

function supplyQuantityQuote(
  shop: SupplyShopDto | undefined,
  holdings: CompanyHoldingsDto | undefined,
  quantity: number,
  goodId: SupplyGoodId,
) {
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 100;
  const good = SUPPLY_GOODS[goodId];
  const unitPrice = shop && good.priceQ(shop);
  const stock = shop ? good.stock(shop) : 0;
  const costQ =
    shop && valid && unitPrice ? (BigInt(unitPrice) * BigInt(quantity)).toString() : '0';
  const affordable =
    shop?.availableCashQ !== undefined && BigInt(shop.availableCashQ) >= BigInt(costQ);
  const people = holdings?.supplies?.people ?? 0;
  const days = valid && people > 0 ? quantity / people : 0;
  return { valid, costQ, affordable, days, stock };
}
