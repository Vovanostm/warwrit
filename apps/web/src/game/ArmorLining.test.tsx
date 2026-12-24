// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  CompanyHoldingsDto,
  CompanySummaryDto,
  LiningOfferDto,
  SupplyShopDto,
} from '@warwrit/protocol';
import { ArmorLining } from './ArmorLining.js';

type Item = CompanyHoldingsDto['items'][number];

const COAT = '11111111-1111-4111-8111-111111111111';
const PADDED = '22222222-2222-4222-8222-222222222222';
const body = (facts: Partial<Item> & Pick<Item, 'itemId' | 'definitionId'>): Item => ({
  quantity: 1,
  currentCondition: 40,
  maximumCondition: 40,
  carrierCharacterId: null,
  equippedBy: null,
  slot: 'BODY',
  ...facts,
});
const leather = body({
  itemId: COAT,
  definitionId: 'leather-coat',
  currentCondition: 35,
  maximumCondition: 60,
  burden: 4,
  carrierCharacterId: 'pavel',
  equippedBy: 'pavel',
});
const padded = body({ itemId: PADDED, definitionId: 'padded-coat' });
const holdings: CompanyHoldingsDto = {
  cashQ: '30000000',
  wallets: [],
  fieldCamp: false,
  wagesOwedQ: '0',
  wagesDueQ: '0',
  people: [],
  items: [leather, padded],
};
const company: CompanySummaryDto = {
  companyId: 'one',
  revision: '7',
  companyPresentation: null,
  leaderId: 'pavel',
  runStatus: 'ACTIVE',
  characters: [
    {
      characterId: 'pavel',
      name: 'Павел',
      nicknameTextKey: null,
      perkIds: [],
      knownStatus: 'AVAILABLE',
      inFieldParty: true,
    },
  ],
};
const linings: readonly LiningOfferDto[] = [
  {
    liningId: 'wolf-fur',
    priceQ: '15000000',
    part: { definitionId: 'wolf-hide', needed: 3, held: 3 },
    coats: [
      { itemId: COAT, after: { currentCondition: 35, maximumCondition: 60, burden: 1 } },
      { itemId: PADDED, refusal: 'NO_BURDEN' },
    ],
  },
  {
    liningId: 'boar-leather',
    priceQ: '25000000',
    part: { definitionId: 'boar-hide', needed: 3, held: 2 },
    coats: [
      { itemId: COAT, after: { currentCondition: 45, maximumCondition: 70, burden: 4 } },
      { itemId: PADDED, after: { currentCondition: 50, maximumCondition: 50 } },
    ],
  },
  {
    liningId: 'bone-charm',
    priceQ: '40000000',
    part: { definitionId: 'old-bone', needed: 3, held: 3 },
    coats: [
      {
        itemId: COAT,
        after: { currentCondition: 35, maximumCondition: 60, burden: 4, defense: 3 },
      },
      { itemId: PADDED, after: { currentCondition: 40, maximumCondition: 40, defense: 3 } },
    ],
  },
];
const shop: SupplyShopDto = {
  siteId: 'kamenny-brod',
  revision: '5',
  rations: 300,
  rationPriceQ: '4000000',
  herbalistMedicalUnits: 0,
  medicalUnitPriceQ: '5000000',
  repairUnits: 120,
  repairUnitPriceQ: '2000000',
  availableCashQ: '30000000',
  linings,
};

afterEach(() => {
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('shows what each lining changes, and repeats the same order after a lost answer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const orders: { readonly commandId: string }[] = [];
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json(shop);
    const order = JSON.parse(String(init.body)) as (typeof orders)[number];
    orders.push(order);
    if (orders.length === 1) throw new TypeError('connection lost');
    const { commandId } = order;
    return Response.json({ commandId, ok: true, publicRevision: '8', code: 'APPLIED' });
  });
  const container = document.createElement('div');
  document.body.append(container);
  const onLined = vi.fn();
  /** A page that has just been opened, with nothing but the browser's own storage behind it. */
  const open = async () => {
    const root = createRoot(container);
    await act(async () =>
      root.render(<ArmorLining company={company} holdings={holdings} onLined={onLined} />),
    );
    return root;
  };
  const rows = () => [...container.querySelectorAll('li')].map((row) => row.textContent!);
  const button = (label: string) =>
    [...container.querySelectorAll('button')].find(
      (entry) => (entry.getAttribute('aria-label') ?? entry.textContent) === label,
    )!;

  const root = await open();
  const [wolf, boar, bone] = rows();
  expect(wolf).toContain('выносливость −4 → −1');
  expect(wolf).not.toContain('броня');
  expect(wolf).toContain('Волчий мех: 3 из 3');
  expect(boar).toContain('броня 35/60 → 45/70');
  expect(boar).toContain('2 из 3');
  expect(boar).toContain('Не хватает ещё 1.');
  expect(button('Заказать · Кабаньи нашивки · Кожаный доспех').disabled).toBe(true);
  expect(bone).toContain('защита 0 → +3');
  expect(bone).toContain('Не хватает денег.');
  expect(button('Заказать · Костяной оберег · Кожаный доспех').disabled).toBe(true);

  const chooser = container.querySelector('select')!;
  const choose = (itemId: string) =>
    act(() => {
      chooser.value = itemId;
      chooser.dispatchEvent(new Event('change', { bubbles: true }));
    });
  choose(PADDED);
  expect(rows()[0]).toContain('Мех ничего не даст.');
  expect(button('Заказать · Волчья подкладка · Стёганка').disabled).toBe(true);
  choose(COAT);

  await act(async () => button('Заказать · Волчья подкладка · Кожаный доспех').click());
  expect(orders).toEqual([
    {
      schemaVersion: 2,
      commandId: expect.any(String),
      expectedPublicRevision: '7',
      type: 'LineArmor',
      payload: {
        siteId: 'kamenny-brod',
        itemId: COAT,
        liningId: 'wolf-fur',
        shopRevision: '5',
      },
    },
  ]);
  expect(container.textContent).toContain('Ответ не пришёл.');
  expect(button('Заказать · Волчья подкладка · Кожаный доспех').disabled).toBe(true);

  act(() => root.unmount());
  await open();
  expect(container.textContent).toContain('Вы заказывали: Волчья подкладка · Кожаный доспех.');
  await act(async () => button('Повторить этот же заказ').click());
  expect(orders[1]).toEqual(orders[0]);
  expect(container.textContent).toContain('Готово: Волчья подкладка · Кожаный доспех.');
  expect(onLined).toHaveBeenCalledOnce();
  expect(sessionStorage.length).toBe(0);
});
