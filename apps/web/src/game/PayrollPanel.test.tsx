// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { PayrollPanel } from './PayrollPanel.js';

const company: CompanySummaryDto = {
  companyId: 'company-one',
  revision: '7',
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

const holdings: CompanyHoldingsDto = {
  cashQ: '22060000',
  wallets: [],
  items: [],
  people: [],
  fieldCamp: false,
  wagesOwedQ: '22060000',
  wagesDueQ: '22000000',
  payroll: {
    atTick: '100',
    publicRevision: '7',
    pools: [
      {
        poolId: 'local',
        walletId: 'company-wallet',
        location: { kind: 'AT', siteId: 'severny-dvor', areaId: 'courtyard' },
        cashQ: '22060000',
        reservedQ: '0',
        spendableQ: '22060000',
      },
    ],
    services: [],
    claims: [
      {
        claimId: 'claim-one',
        membershipId: 'membership-one',
        poolId: 'local',
        payee: { kind: 'CHARACTER', id: 'mora' },
        dueAt: '0',
        estimatedQ: '22000000',
        cashPaidQ: '0',
        currentMaintenanceQ: '0',
        pendingQ: '0',
        unsecuredQ: '22000000',
      },
    ],
    owedQ: '22000000',
    dueQ: '22000000',
    payableQ: '22000000',
    duePayableQ: '22000000',
  },
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.unstubAllGlobals();
});

async function mount(
  payrollSiteId: string | null | undefined,
  testHoldings: CompanyHoldingsDto = holdings,
  testCompany: CompanySummaryDto = company,
) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async (input: string) => {
    if (input.endsWith('/auth/session')) return Response.json({ accountId: 'account-one' });
    if (input.endsWith('/company'))
      return Response.json({ company: testCompany, holdings: testHoldings });
    throw new Error(`unexpected request: ${input}`);
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <PayrollPanel
        accountId="account-one"
        company={testCompany}
        holdings={testHoldings}
        payrollSiteId={payrollSiteId}
        ticksPerDay={100}
        onRefresh={() => {}}
      />,
    ),
  );
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

function allocationButton() {
  return [...container!.querySelectorAll('button')].find((button) =>
    button.textContent?.startsWith('Выплатить по очереди'),
  );
}

it.each([
  ['12501', 'По договору за день — 12,501 кр.'],
  ['0', 'По договору за день — 0 кр.'],
  ['bad', null],
  [undefined, null],
] as const)('distinguishes the agreed rate %s from claims due now', async (rate, expected) => {
  await mount('severny-dvor', {
    ...holdings,
    payroll: { ...holdings.payroll!, ...(rate !== undefined && { agreedDailyWageMilli: rate }) },
  });
  if (expected) expect(container?.textContent).toContain(expected);
  else expect(container?.textContent).not.toContain('По договору за день');
  expect(container?.textContent).toContain('К выплате сейчас — 22 кр.');
  expect(allocationButton()?.disabled).toBe(false);
});

it('blocks a known remote company wallet and names the site needed for payroll', async () => {
  await mount('bereznyak');

  expect(container?.textContent).toContain('Северный Двор');
  expect(container?.textContent).toContain('Отряд и кошелёк сейчас в разных поселениях');
  expect(allocationButton()?.disabled).toBe(true);
});

it('distinguishes reserved wages from the outstanding amount a captain can allocate', async () => {
  const payroll = holdings.payroll!;
  await mount('severny-dvor', {
    ...holdings,
    payroll: {
      ...payroll,
      payableQ: '17000000',
      duePayableQ: '17000000',
      claims: [{ ...payroll.claims[0]!, pendingQ: '5000000', unsecuredQ: '17000000' }],
    },
  });
  expect(container?.textContent).toContain('К выплате сейчас — 22 кр.');
  expect(container?.textContent).toContain('Зарезервировано, но ещё не выдано: 5 кр.');
  expect(container?.textContent).toContain('Осталось распределить 17 кр.');
  expect(allocationButton()?.textContent).toContain('17 кр.');
});

it('shows a distant personal purse once while overdue wages are fully reserved', async () => {
  const payroll = holdings.payroll!;
  await mount('tikhaya-gat', {
    ...holdings,
    wallets: [{ walletId: 'm', ownerCharacterId: 'mora', siteId: 'severny-dvor', cashQ: '0' }],
    payroll: {
      ...payroll,
      payableQ: '0',
      duePayableQ: '0',
      claims: ['first', 'second'].map((claimId) => ({
        ...payroll.claims[0]!,
        claimId,
        pendingQ: '11000000',
        unsecuredQ: '0',
      })),
    },
  });
  expect(
    container?.textContent?.match(/Мора · кошелёк в другом месте — Северный Двор/g),
  ).toHaveLength(1);
  expect(container?.textContent).toContain('Деньги отложены');
  expect(container?.textContent).not.toContain('Просроченного жалованья');
  expect(container?.textContent).not.toContain('Осталось распределить 0');
  expect(allocationButton()).toBeUndefined();
});

it('promises immediate wages to people in the party and folds away paid days', async () => {
  const payroll = holdings.payroll!;
  const paid = { ...payroll.claims[0]!, claimId: 'paid', cashPaidQ: '22000000', unsecuredQ: '0' };
  await mount(
    'tikhaya-gat',
    {
      ...holdings,
      wallets: [{ walletId: 'm', ownerCharacterId: 'mora', siteId: 'severny-dvor', cashQ: '0' }],
      payroll: { ...payroll, claims: [payroll.claims[0]!, paid] },
    },
    {
      ...company,
      characters: company.characters.map((person) => ({ ...person, inFieldParty: true })),
    },
  );
  expect(container?.textContent).not.toContain('деньги отложат');
  expect(container?.textContent).not.toContain('кошелёк в другом месте');
  expect(container?.querySelector('details')?.open).toBe(false);
  expect(container?.querySelector('summary')?.textContent).toBe('Выплачено раньше · 1');
});

it('blocks payroll while the party has no confirmed site', async () => {
  await mount(null);

  expect(container?.textContent).toContain('Отряд сейчас не стоит в поселении');
  expect(container?.textContent).toContain('Северный Двор');
  expect(allocationButton()?.disabled).toBe(true);
});

it('leaves same-site access to the server because area and recipients remain authoritative', async () => {
  const sameSite = {
    ...holdings,
    payroll: {
      ...holdings.payroll!,
      pools: holdings.payroll!.pools.map((pool) => ({
        ...pool,
        location: { kind: 'AT' as const, siteId: 'severny-dvor', areaId: 'another-area' },
      })),
    },
  };
  await mount('severny-dvor', sameSite);

  expect(container?.textContent).toContain('Тем, кого нет с отрядом, деньги отложат');
  expect(allocationButton()?.disabled).toBe(false);
});

it('distinguishes known estates without revealing an unknown payee ID', async () => {
  const claims = ['mora', 'unknown-estate'].map((id) => ({
    ...holdings.payroll!.claims[0]!,
    claimId: id,
    payee: { kind: 'ESTATE' as const, id },
  }));
  await mount(
    'severny-dvor',
    { ...holdings, payroll: { ...holdings.payroll!, claims } },
    {
      ...company,
      characters: [{ ...company.characters[0]!, knownStatus: 'DEAD' }],
    },
  );
  const history = container!.querySelector('.payroll-history')!.textContent;
  expect(history).toContain('Наследство · Мора');
  expect(history).toContain('Наследство · срок');
  expect(history).not.toContain('unknown-estate');
});

it('groups payees consistently and orders newer deadlines first within each group', async () => {
  const grouped = {
    ...holdings,
    payroll: {
      ...holdings.payroll!,
      atTick: '2000',
      claims: [
        {
          ...holdings.payroll!.claims[0]!,
          claimId: 'mora-day-2',
          dueAt: '100',
        },
        {
          ...holdings.payroll!.claims[0]!,
          claimId: 'mora-day-12',
          dueAt: '1100',
        },
        {
          ...holdings.payroll!.claims[0]!,
          claimId: 'other-day-5',
          membershipId: 'membership-other',
          payee: { kind: 'CHARACTER' as const, id: 'other' },
          dueAt: '400',
        },
      ],
    },
  };
  const groupedCompany = {
    ...company,
    characters: [
      ...company.characters,
      {
        characterId: 'other',
        name: 'Ждан',
        nicknameTextKey: null,
        perkIds: [],
        knownStatus: 'AVAILABLE' as const,
      },
    ],
  };
  await mount('severny-dvor', grouped, groupedCompany);

  const deadlines = [...container!.querySelectorAll('.payroll-history li span:first-child')].map(
    (entry) => entry.textContent,
  );
  expect(deadlines).toEqual([
    'Ждан · срок: День 5 · такт 0',
    'Мора · срок: День 12 · такт 0',
    'Мора · срок: День 2 · такт 0',
  ]);
});

it('hides payment-location guidance when no unpaid wages are due', async () => {
  const paid: CompanyHoldingsDto = {
    ...holdings,
    wagesOwedQ: '0',
    wagesDueQ: '0',
    payroll: {
      ...holdings.payroll!,
      owedQ: '0',
      dueQ: '0',
      payableQ: '0',
      duePayableQ: '0',
      pools: holdings.payroll!.pools.map((pool) => ({ ...pool, spendableQ: '0' })),
      claims: holdings.payroll!.claims.map((claim) => ({
        ...claim,
        cashPaidQ: claim.unsecuredQ,
        unsecuredQ: '0',
      })),
    },
  };
  await mount('severny-dvor', paid);

  expect(container?.textContent).toContain('Просроченного жалованья для этого кошелька нет.');
  expect(container?.textContent).not.toContain('Для выплаты остановите отряд');
  expect(container?.textContent).not.toContain('Место кошелька — Северный Двор.');
});
