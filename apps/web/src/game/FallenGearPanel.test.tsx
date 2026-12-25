// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';

import { FallenGearPanel } from './FallenGearPanel.js';

const company: CompanySummaryDto = {
  companyId: 'company-one',
  revision: '8',
  companyPresentation: null,
  leaderId: 'mora',
  runStatus: 'ACTIVE',
  characters: [
    {
      characterId: 'mora',
      name: 'Мора',
      nicknameTextKey: null,
      perkIds: [],
      knownStatus: 'AVAILABLE',
    },
  ],
};
const item = (itemId: string, definitionId: string): CompanyHoldingsDto['items'][number] => ({
  itemId,
  definitionId,
  quantity: 1,
  slot: 'MAIN_HAND',
  carrierCharacterId: null,
  equippedBy: null,
  currentCondition: 40,
  maximumCondition: 100,
});
const holdings: CompanyHoldingsDto = {
  cashQ: '0',
  wallets: [],
  fieldCamp: false,
  wagesOwedQ: '0',
  wagesDueQ: '0',
  items: [item('sword-one', 'sword'), item('bow-one', 'bow')],
  people: [],
  transfer: {
    containers: [
      { containerId: 'mora-pack', carrierCharacterId: 'mora', kind: 'CARRIED' },
      { containerId: 'body', carrierCharacterId: null, kind: 'CORPSE', canReceive: false },
    ],
    items: [
      { itemId: 'sword-one', containerId: 'body', quantity: 1 },
      { itemId: 'bow-one', containerId: 'mora-pack', quantity: 1 },
    ],
  },
};

let root: Root;
let host: HTMLElement;
let read: CompanyHoldingsDto;
const orders: unknown[] = [];
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const order = JSON.parse(String(init.body)) as { commandId: string };
      orders.push(order);
      read = {
        ...holdings,
        transfer: { ...holdings.transfer!, items: holdings.transfer!.items.slice(1) },
      };
      return Response.json({ commandId: order.commandId, ok: true, publicRevision: '9' });
    }
    return Response.json(
      url.endsWith('/auth/session') ? { accountId: 'account' } : { company, holdings: read },
    );
  });
  read = holdings;
  orders.length = 0;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const show = () =>
  act(async () =>
    root.render(<FallenGearPanel accountId="account" company={company} onRefresh={vi.fn()} />),
  );

it('lists what a fallen comrade left and takes it into the only bag', async () => {
  await show();
  expect(host.textContent).toContain('Вещи ваших людей');
  expect(host.textContent).toContain('При погибшем');
  expect(host.querySelectorAll('li')).toHaveLength(1);
  await act(async () => host.querySelector<HTMLButtonElement>('li button')!.click());
  expect(orders).toMatchObject([
    {
      type: 'TransferItem',
      expectedPublicRevision: '8',
      payload: {
        itemId: 'sword-one',
        quantity: 1,
        fromContainerId: 'body',
        toContainerId: 'mora-pack',
      },
    },
  ]);
  expect(host.querySelectorAll('li')).toHaveLength(0);
  expect(host.textContent).toContain('Вещи переданы.');
});

it('says nothing when nobody left anything', async () => {
  read = { ...holdings, transfer: { ...holdings.transfer!, items: [] } };
  await show();
  expect(host.textContent).toBe('');
});
