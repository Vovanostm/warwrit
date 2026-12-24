// @vitest-environment jsdom
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { ItemTransferPanel, type ReviewTransfer } from './ItemTransferPanel.js';
import { WeaponComparison } from './WeaponComparison.js';

type Item = CompanyHoldingsDto['items'][number];
const fighters = ['Mora', 'Rell', 'Дорофей', 'Павел', 'Иван'].map((name) => ({
  characterId: name,
  name,
  nicknameTextKey: null,
  perkIds: [],
  knownStatus: 'AVAILABLE' as const,
  inFieldParty: name !== 'Иван',
}));
const company: CompanySummaryDto = {
  companyId: 'company',
  revision: '7',
  companyPresentation: null,
  leaderId: 'Дорофей',
  runStatus: 'ACTIVE',
  characters: fighters,
};
function weapon(itemId: string, carrier: string | null, equipped = false): Item {
  const spear = itemId === 'spear';
  return {
    itemId,
    carrierCharacterId: carrier,
    equippedBy: equipped ? carrier : null,
    inPartySupply: carrier === null,
    slot: 'MAIN_HAND',
    quantity: 1,
    currentCondition: 100,
    maximumCondition: 100,
    definitionId: spear ? 'spear' : 'sword',
    hands: spear ? 2 : 1,
    ...(!spear ? { requiresOffHand: 'shield' } : {}),
    ordinaryAttack: {
      minimumRange: 1,
      maximumRange: spear ? 2 : 1,
      actionPointCost: 3,
      actionPointsPerActivation: 4,
      staminaCost: spear ? 14 : 12,
      minimumDamage: 17,
      maximumDamage: 23,
      accuracyModifier: 0,
      defenseModifier: spear ? 0 : 5,
      againstArmor: {
        armor: 40,
        minimumHealthDamage: 2,
        maximumHealthDamage: 3,
        minimumArmorDamage: 16,
        maximumArmorDamage: 21,
      },
    },
  };
}
const spear = weapon('spear', 'Mora', true);
const swords = [
  weapon('equipped', 'Дорофей', true),
  weapon('spare', 'Rell'),
  weapon('fallen', 'Павел'),
  weapon('away', 'Иван'),
  weapon('wagon', null),
];
const holdings: CompanyHoldingsDto = {
  cashQ: '0',
  wallets: [],
  fieldCamp: false,
  wagesOwedQ: '0',
  wagesDueQ: '0',
  items: [spear, ...swords],
  people: fighters.map(({ characterId }) => ({
    characterId,
    fallen: characterId === 'Павел',
    currentHealth: null,
    maximumHealth: null,
    currentStamina: null,
    maximumStamina: null,
    conditions: [],
  })),
  transfer: {
    containers: fighters.map(({ characterId }) => ({
      kind: 'CARRIED',
      containerId: 'bag-' + characterId,
      carrierCharacterId: characterId,
    })),
    items: swords.slice(0, 2).map((item) => ({
      itemId: item.itemId,
      containerId: 'bag-' + item.carrierCharacterId,
      quantity: 1,
    })),
  },
};
const review = createRef<ReviewTransfer>();
let root: Root;
const orders = vi.fn();
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => fn(0));
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      orders(JSON.parse(String(init.body)));
      throw new Error('lost response');
    }
    return Response.json(
      url.endsWith('/auth/session') ? { accountId: 'account' } : { company, holdings },
    );
  });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  orders.mockClear();
});
async function render(items = holdings.items, onTake?: (item: Item) => void) {
  await act(async () =>
    root.render(
      <>
        <WeaponComparison
          fighter={fighters[0]!}
          company={company}
          holdings={{ ...holdings, items }}
          onTake={onTake}
          onTransfer={(id) => review.current?.(id, 'Mora')}
        />
        <ItemTransferPanel ref={review} accountId="account" company={company} onRefresh={vi.fn()} />
      </>,
    ),
  );
  document.querySelector<HTMLElement>('.item-transfer')!.scrollIntoView = vi.fn();
}
const chooser = () => document.querySelector<HTMLSelectElement>('.weapon-comparison select')!;
const values = () =>
  Array.from(document.querySelectorAll<HTMLSelectElement>('.item-transfer select'), (s) => s.value);
const clickReview = () =>
  act(() => document.querySelector<HTMLButtonElement>('.weapon-comparison button')!.click());
it('offers only field weapons and the wagon, preferring a spare even for an unarmed hire', async () => {
  await render(swords);
  expect(document.querySelector('summary')?.textContent).toBe('Выбрать оружие');
  expect(Array.from(chooser().options, (o) => o.value)).toEqual(['equipped', 'spare', 'wagon']);
  expect(chooser().value).toBe('spare');
  expect(document.querySelector('table')?.textContent).toContain('Нужен щит');
  await render([spear]);
  expect(document.querySelector('summary')?.textContent).toBe('Обычная атака');
  expect(document.querySelector('table')?.textContent).toContain('1–2');
  const legacy = { ...spear };
  delete legacy.ordinaryAttack;
  await render([legacy]);
  expect(document.querySelector('summary')).toBeNull();
});
it('reviews the exact sword and bag, warns about a disarmed donor and drops an outdated proposal', async () => {
  await render();
  clickReview();
  expect(values()).toEqual(['spare', 'bag-Mora']);
  expect(document.activeElement).toBe(document.querySelector('.item-transfer'));
  expect(document.body.textContent).not.toContain('останется без оружия');
  act(() => {
    chooser().value = 'equipped';
    chooser().dispatchEvent(new Event('change', { bubbles: true }));
  });
  clickReview();
  expect(values()).toEqual(['equipped', 'bag-Mora']);
  expect(document.body.textContent).toContain('Дорофей останется без оружия');
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json(
      url.endsWith('/auth/session')
        ? { accountId: 'account' }
        : { company: { ...company, revision: '8' }, holdings },
    ),
  );
  await act(async () =>
    document.querySelector<HTMLButtonElement>('.item-transfer .quiet-action')!.click(),
  );
  expect(values()).toEqual(['', '']);
  clickReview();
  expect(document.body.textContent).toContain('Не удалось выбрать');
  expect(orders).not.toHaveBeenCalled();
});
it('keeps an uncertain transfer intact when another comparison requests a review', async () => {
  await render();
  clickReview();
  await act(async () =>
    document.querySelector<HTMLButtonElement>('.item-transfer-fields button')!.click(),
  );
  expect(orders).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: {
        itemId: 'spare',
        fromContainerId: 'bag-Rell',
        toContainerId: 'bag-Mora',
        quantity: 1,
      },
    }),
  );
  act(() => review.current?.('equipped', 'Mora'));
  expect(document.querySelector('.item-transfer-pending')?.textContent).toContain('Сумка: Rell');
  expect(values()).toEqual([]);
  expect(orders).toHaveBeenCalledTimes(1);
});

it('takes a free weapon at once and still hands over one that a friend holds', async () => {
  const take = vi.fn();
  await render(holdings.items, take);
  clickReview();
  expect(take).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'spare' }));
  act(() => {
    chooser().value = 'equipped';
    chooser().dispatchEvent(new Event('change', { bubbles: true }));
  });
  clickReview();
  expect(take).toHaveBeenCalledOnce();
  expect(values()).toEqual(['equipped', 'bag-Mora']);
});
