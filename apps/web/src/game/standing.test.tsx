// @vitest-environment jsdom
import type { CompanyStandingDto, OrdinaryContractDto } from '@warwrit/protocol';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { ContractBoard } from './ContractBoard.js';
import { CompanyRenown, knownCompanyName, SettlementMemory } from './standing.js';

const usual = { paid: 0, abandoned: 0, expired: 0, priceChangePercent: 0 };
const standing: CompanyStandingDto = {
  schemaVersion: 1,
  points: 12,
  name: 'HEARD_OF',
  payRaisePercent: 5,
  next: { name: 'KNOWN', points: 25, payRaisePercent: 10 },
  settlements: [
    { siteId: 'bereznyak', paid: 1, abandoned: 2, expired: 0, priceChangePercent: 3 },
    { siteId: 'kamenny-brod', paid: 4, abandoned: 0, expired: 0, priceChangePercent: -4 },
    { siteId: 'tikhaya-gat', ...usual },
  ],
};

it('tells the owner the name, the points and what comes next', () => {
  const panel = renderToStaticMarkup(<CompanyRenown standing={standing} />);
  expect(panel).toContain('На слуху');
  expect(panel).toContain('12 очков');
  expect(panel).toContain('вам платят на 5% больше');
  expect(panel).toContain('Дальше — «Известные», нужно 25 очков');
  const { next: _, ...best } = standing;
  expect(renderToStaticMarkup(<CompanyRenown standing={best} />)).not.toContain('Дальше');
  expect(knownCompanyName({ companyName: 'Вороны', renown: 'RESPECTED' })).toBe(
    'Вороны · именитые',
  );
  expect(knownCompanyName({ companyName: 'Вороны', renown: 'KNOWN', goalId: 'WILD_LAIR' })).toBe(
    'Вороны «Лесные» · известные',
  );
});

it.each([
  ['bereznyak', 'оплачено 1, брошено 2.', 'дороже на 3%'],
  ['kamenny-brod', 'оплачено 4.', 'дешевле на 4%'],
  ['tikhaya-gat', 'вы ещё не выполняли', 'На цены это не влияет'],
])('says what %s remembers and what it changes', (siteId, memory, price) => {
  const panel = renderToStaticMarkup(<SettlementMemory standing={standing} siteId={siteId} />);
  expect(panel).toContain(memory);
  expect(panel).toContain(price);
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('shows the raise apart from the pay and signs for the sum on the card', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const place = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
  const order: OrdinaryContractDto = {
    instanceId: 'ci.m1.order-severny-dvor-kamenny-brod.3',
    template: 'INVESTIGATE',
    issuerRoleId: 'northern-grain-hauler',
    issuerLocation: place,
    rewardQ: '22050000',
    renownRaiseQ: '1050000',
    revision: '0',
    yourRole: 'NONE',
    helperSlot: 'AVAILABLE',
    state: 'OFFERED',
    deadlineTicks: '4000',
    completedByYou: false,
    canAccept: true,
    canHelp: false,
    canWithdraw: false,
    canReturnCargo: false,
    yourCustody: [],
    yourCargo: [],
    steps: [],
  };
  let boardStanding: unknown = standing;
  const posted: unknown[] = [];
  vi.stubGlobal('fetch', async (_: string, init?: RequestInit) => {
    if (init?.method !== 'POST')
      return Response.json({ schemaVersion: 1, contracts: [order], standing: boardStanding });
    posted.push(JSON.parse(String(init.body)));
    boardStanding = { ...standing, points: 'many' };
    return Response.json({
      schemaVersion: 1,
      commandId: (posted[0] as { commandId: string }).commandId,
      ok: true,
      revision: '1',
      rewardQ: null,
    });
  });
  const container = document.createElement('div');
  root = createRoot(container);
  const onStanding = vi.fn();
  await act(async () =>
    root!.render(
      <ContractBoard
        scope={{ accountId: 'account', companyId: 'company' }}
        siteId={place.siteId}
        refreshKey={0}
        visit={{ siteId: place.siteId, building: 'elder', instanceId: order.instanceId }}
        canVisit
        onStanding={onStanding}
        onVisitIssuer={vi.fn()}
        onJournal={vi.fn()}
        onUnauthorized={vi.fn()}
        onSettlement={vi.fn()}
      />,
    ),
  );
  expect(onStanding).toHaveBeenLastCalledWith(standing);
  expect(container.querySelector('.contract-reward')?.textContent).toBe('22,05 кр.');
  expect(container.textContent).toContain('Плата уже включает 1,05 кр. за славу отряда.');
  const accept = [...container.querySelectorAll('button')].find(({ textContent }) =>
    textContent?.includes('взять поручение'),
  )!;
  await act(async () => accept.click());
  expect(posted).toMatchObject([{ type: 'ACCEPT', rewardQ: '22050000' }]);
  // A damaged reading shows nothing instead of a wrong number.
  expect(onStanding).toHaveBeenLastCalledWith(undefined);
});
