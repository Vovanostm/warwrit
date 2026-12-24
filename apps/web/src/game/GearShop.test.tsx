// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  CompanyHoldingsDto,
  CompanySummaryDto,
  GearOfferDto,
  SupplyShopDto,
} from '@warwrit/protocol';
import { GearShop } from './GearShop.js';

type Item = CompanyHoldingsDto['items'][number];

const attack = (minimumDamage: number, maximumDamage: number, maximumRange: number) => ({
  minimumRange: 1,
  maximumRange,
  actionPointCost: 3,
  actionPointsPerActivation: 4,
  staminaCost: 14,
  minimumDamage,
  maximumDamage,
  accuracyModifier: 0,
  defenseModifier: 0,
  againstArmor: {
    armor: 40,
    minimumHealthDamage: 2,
    maximumHealthDamage: 3,
    minimumArmorDamage: 16,
    maximumArmorDamage: 21,
  },
});
const item = (definitionId: string, facts: Partial<Item>): Item => ({
  itemId: definitionId,
  definitionId,
  quantity: 1,
  currentCondition: 100,
  maximumCondition: 100,
  carrierCharacterId: null,
  equippedBy: null,
  slot: 'MAIN_HAND',
  ...facts,
});
const offer = (goodId: GearOfferDto['goodId'], facts: Partial<GearOfferDto>): GearOfferDto => ({
  goodId,
  priceQ: '20000000',
  left: 3,
  weightG: 1500,
  fitsWagon: true,
  item: item(goodId, {}),
  ...facts,
});
const bow = offer('bow', {
  left: 2,
  nextAtTick: '3000',
  item: item('bow', { hands: 2, ordinaryAttack: attack(14, 22, 4) }),
});
const coat = offer('leather-coat', {
  priceQ: '90000000',
  left: 1,
  weightG: 7000,
  item: item('leather-coat', {
    slot: 'BODY',
    tier: 2,
    burden: 4,
    currentCondition: 60,
    maximumCondition: 60,
  }),
});
const shopWith = (gear: readonly GearOfferDto[]): SupplyShopDto => ({
  siteId: 'kamenny-brod',
  revision: '5',
  rations: 300,
  rationPriceQ: '4000000',
  herbalistMedicalUnits: 0,
  medicalUnitPriceQ: '5000000',
  repairUnits: 120,
  repairUnitPriceQ: '2000000',
  availableCashQ: '95000000',
  gear,
});
const company: CompanySummaryDto = {
  companyId: 'one',
  revision: '7',
  companyPresentation: null,
  leaderId: 'pavel',
  runStatus: 'ACTIVE',
  characters: ['Павел', 'Мора'].map((name) => ({
    characterId: name,
    name,
    nicknameTextKey: null,
    perkIds: [],
    knownStatus: 'AVAILABLE' as const,
    inFieldParty: true,
  })),
};
const holdings: CompanyHoldingsDto = {
  cashQ: '95000000',
  wallets: [],
  fieldCamp: false,
  wagesOwedQ: '0',
  wagesDueQ: '0',
  people: [],
  items: [
    item('padded-coat', {
      slot: 'BODY',
      equippedBy: 'Павел',
      carrierCharacterId: 'Павел',
      currentCondition: 13,
      maximumCondition: 40,
    }),
    item('spear', {
      hands: 2,
      equippedBy: 'Павел',
      carrierCharacterId: 'Павел',
      ordinaryAttack: attack(17, 23, 2),
    }),
  ],
};

async function open(answer: () => Response, ...shops: readonly SupplyShopDto[]) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const orders = vi.fn();
  let reads = 0;
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json(shops[Math.min(reads++, shops.length - 1)]);
    orders(JSON.parse(String(init.body)));
    return answer();
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const purchased = vi.fn();
  const equip = vi.fn();
  const show = (items = holdings.items) =>
    act(async () =>
      root.render(
        <GearShop
          company={company}
          holdings={{ ...holdings, items }}
          campaignClock={{ tick: 2500, msPerTick: 21600 }}
          onPurchased={purchased}
          equipBusy={false}
          equipMessage={undefined}
          onEquip={equip}
        />,
      ),
    );
  await show();
  const button = (label: string) =>
    [...container.querySelectorAll('button')].find(
      (entry) => (entry.getAttribute('aria-label') ?? entry.textContent) === label,
    )!;
  return { button, container, equip, orders, purchased, show };
}
afterEach(() => {
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('shows numbers, stock, the next delivery and what the chosen fighter would change', async () => {
  const heavy = { ...coat, fitsWagon: false };
  const { button, container } = await open(() => Response.json({}), shopWith([bow, heavy]));
  const [bowRow, coatRow] = [...container.querySelectorAll('li')];
  expect(bowRow!.textContent).toContain('урон 14–22 · достаёт на 4 кл. · две руки · 1,5 кг');
  expect(bowRow!.textContent).toContain('Осталось: 2. Ещё одну вещь привезут через 3 ч 00 мин.');
  expect(bowRow!.querySelector('thead')!.textContent).toContain('КопьёВ рукахЛукУ Нила');
  expect(coatRow!.textContent).toContain('броня 60 · выносливость −4 · 7 кг');
  expect(coatRow!.textContent).toContain('В обозе не хватит места ещё на 7 кг.');
  expect(button('Купить · Кожаный доспех').disabled).toBe(true);
  expect(coatRow!.querySelector('tbody')!.textContent).toBe(
    'Броня13 из 4060Выносливость в бою0−4Инициатива в бою0−2',
  );
  const chooser = container.querySelector('select')!;
  act(() => {
    chooser.value = 'Мора';
    chooser.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(coatRow!.querySelector('thead')!.textContent).toContain('НичегоСейчас');
});

it('sends the price it showed, refreshes a changed shelf and says what changed', async () => {
  const refusal = () =>
    Response.json(
      {
        commandId: JSON.parse(sessionStorage.getItem('warwrit:gear-purchase:one')!).commandId,
        ok: false,
        publicRevision: '7',
        code: 'STALE_REVISION',
      },
      { status: 409 },
    );
  const dearer = shopWith([{ ...coat, priceQ: '92700000' }]);
  const { button, container, orders, purchased } = await open(refusal, shopWith([coat]), dearer);
  await act(async () => button('Купить · Кожаный доспех').click());
  expect(orders).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'BuySupplies',
      expectedPublicRevision: '7',
      payload: {
        siteId: 'kamenny-brod',
        goodId: 'leather-coat',
        quantity: 1,
        shopRevision: '5',
        unitPriceQ: '90000000',
      },
    }),
  );
  expect(container.textContent).toContain('Нил просит уже 92,7 кр., а было 90. Деньги пока у вас.');
  expect(container.querySelector('li')!.textContent).toContain('92,7 кр.');
  expect(purchased).toHaveBeenCalledOnce();
  expect(sessionStorage.length).toBe(0);
});

it('lets the chosen fighter put a bought thing on at once', async () => {
  const sold = () => {
    const { commandId } = JSON.parse(sessionStorage.getItem('warwrit:gear-purchase:one')!);
    return Response.json({ commandId, ok: true, publicRevision: '8', code: 'APPLIED' });
  };
  const { button, container, equip, orders, show } = await open(sold, shopWith([coat]));
  await act(async () => button('Купить · Кожаный доспех').click());
  expect(container.querySelector('li')!.textContent).toContain('Куплено: Кожаный доспех.');
  const bought = { ...coat.item, itemId: orders.mock.calls[0]![0].commandId as string };
  await show([...holdings.items, bought]);
  expect(container.querySelector('li')!.textContent).toContain('Лежит в обозе.');
  act(() => button('Надеть · Павел').click());
  expect(equip).toHaveBeenCalledWith('Павел', bought);
  await show([...holdings.items, { ...bought, equippedBy: 'Павел' }]);
  expect(button('Надеть · Павел')).toBeUndefined();
  expect(container.querySelector('li')!.textContent).toContain('Надето · Павел.');
});
