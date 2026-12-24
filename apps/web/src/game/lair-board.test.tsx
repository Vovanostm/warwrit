// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import {
  isFirstHuntReadResponse,
  type CompanySummaryDto,
  type FirstHuntContractViewDto,
  type FirstHuntReadResponseDto,
} from '@warwrit/protocol';
import type { ContractVisit } from './contract-visits.js';
import { HuntList } from './HuntList.js';

let root: Root | undefined;

const company: CompanySummaryDto = {
  companyId: 'company',
  revision: '8',
  companyPresentation: null,
  leaderId: 'mora',
  runStatus: 'ACTIVE',
  characters: [],
};

const youngGate: FirstHuntContractViewDto = {
  instanceId: 'ci.m1.lair-gate.12.1',
  definitionEdition: 'ct.m1.lair-gate.v1',
  termsDigest: 'terms',
  terms: {
    profileId: 'ct.m1.lair-gate.v1',
    issuerId: 'npc.city-watch-contact.kamenny-brod.01',
    issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
    objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    rewardQ: '55000000',
    claimPolicy: 'UNIQUE_CURRENT_BEARER',
    maximumHelpers: 1,
  },
  yourRole: 'NONE',
  knownState: 'OFFERED',
  yourJoinIntent: false,
  helperSlot: 'AVAILABLE',
  encounterId: null,
  repeatAvailable: false,
  pickupTargets: [],
  yourProof: null,
  lair: {
    foes: [
      { kind: 'AXEMAN', count: 1 },
      { kind: 'ARCHER', count: 1 },
    ],
    days: 0,
    growing: false,
    advice: 'THREE',
  },
};

const youngFerry: FirstHuntContractViewDto = {
  ...youngGate,
  instanceId: 'ci.m1.lair-ferry.12.1',
  definitionEdition: 'ct.m1.lair-ferry.v1',
  terms: {
    ...youngGate.terms,
    profileId: 'ct.m1.lair-ferry.v1',
    issuerId: 'npc.local-warning-keeper.tikhaya-gat.01',
    issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    rewardQ: '65000000',
  },
  lair: {
    foes: [
      { kind: 'AXEMAN', count: 1 },
      { kind: 'HEAVY', count: 1 },
    ],
    days: 0,
    growing: true,
    advice: 'THREE',
  },
};

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

/** The real board over a server that holds these hunts and may refuse an order. */
function board(initial: FirstHuntContractViewDto) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const server = { hunt: initial, accept: undefined as (() => string | undefined) | undefined };
  const posts: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const { commandId, type } = JSON.parse(String(init.body)) as Record<string, string>;
      posts.push(type!);
      const code = server.accept?.();
      return Response.json({
        schemaVersion: 1,
        commandId,
        publicRevision: '1',
        ...(code ? { ok: false, code } : { ok: true, receiptId: 'accepted' }),
      });
    }
    if (url.includes('/company/hostile-loot/')) return new Response(null, { status: 404 });
    const response = (contract: FirstHuntContractViewDto | null): FirstHuntReadResponseDto => ({
      schemaVersion: 1,
      publicRevision: '0',
      contract,
    });
    expect(isFirstHuntReadResponse(response(server.hunt))).toBe(true);
    if (url === '/api/contracts/hunts')
      return Response.json({ schemaVersion: 1, hunts: [response(server.hunt)] });
    return Response.json(response(url.includes(server.hunt.instanceId) ? server.hunt : null));
  });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  return {
    server,
    posts,
    host,
    show: (location: string | null, visit: ContractVisit | null = null) =>
      act(async () => {
        root!.render(
          <HuntList
            scope={{ accountId: 'account', companyId: company.companyId }}
            company={company}
            location={location}
            visit={visit}
            canVisit
            refreshKey={0}
            onUnauthorized={vi.fn()}
            onRefreshCompany={vi.fn()}
            onEncounterDiscovered={vi.fn()}
            onVisitIssuer={vi.fn()}
            onJournal={vi.fn()}
          />,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      }),
    click: (label: string) =>
      act(async () => {
        [...host.querySelectorAll('button')].find((node) => node.textContent === label)!.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      }),
  };
}

it('replaces an order that grew before it was taken and says why', async () => {
  const { server, posts, host, show, click } = board(youngFerry);
  await show('tikhaya-gat');
  expect(host.textContent).toContain('Паром на том берегу');
  expect(host.textContent).toContain('65');
  expect(host.textContent).toContain(
    'Налётчиков двое: один с топором и один с двуручным мечом. Пришли сегодня. Завтра придёт ещё один',
  );
  expect(host.textContent).toContain('Нужны трое бойцов.');

  await show('tikhaya-gat', { siteId: 'tikhaya-gat', building: 'inn' });
  server.accept = () => {
    server.hunt = {
      ...youngFerry,
      instanceId: 'ci.m1.lair-ferry.12.3',
      terms: { ...youngFerry.terms, rewardQ: '125000000' },
      lair: {
        foes: [
          { kind: 'AXEMAN', count: 1 },
          { kind: 'HEAVY', count: 1 },
          { kind: 'ARCHER', count: 2 },
        ],
        days: 2,
        growing: false,
        advice: 'TWO_COMPANIES',
      },
    };
    return 'TERMS_CHANGED';
  };
  await click('Договориться и взять поручение');
  expect(posts).toEqual(['ACCEPT']);
  expect(host.querySelectorAll('.first-hunt')).toHaveLength(1);
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('врагов стало больше');
  expect(host.textContent).toContain(
    'Налётчиков четверо: один с топором, один с двуручным мечом и двое с луками. Они здесь уже 2 дня.',
  );
  expect(host.textContent).toContain('125 крон');
  expect(host.textContent).not.toContain('Завтра придёт');
});

it('lets a company far from the payer take the reward at the lair', async () => {
  const { posts, host, show, click } = board(youngGate);
  await show('severny-dvor');
  expect(host.textContent).toBe('');
  await show('bereznyak');
  expect(host.textContent).toContain('Выкуп за колесо');
  await click('Взять заказ здесь');
  expect(posts).toEqual(['ACCEPT']);
});

it('tells a company on the road that its order was taken over and offers it back in the field', async () => {
  const lost: FirstHuntContractViewDto = {
    ...youngFerry,
    knownState: 'ACTIVE',
    helperSlot: 'OCCUPIED',
    encounterId: 'lost-battle',
    repeatAvailable: true,
    terminal: { effects: 'APPLIED', hostileRetreated: false },
    lair: { ...youngFerry.lair!, growing: false, takenOver: true },
  };
  const { server, posts, host, show, click } = board(lost);
  await show(null);
  expect(host.textContent).toContain('награда снова открыта');
  expect(host.textContent).not.toContain('Взять заказ здесь');
  await show('tikhaya-gat');
  expect(host.textContent).toContain('награда снова открыта');
  await click('Взять заказ здесь');
  expect(posts).toEqual(['ACCEPT']);

  // While the other company fights, there is nothing to take.
  server.hunt = { ...lost, knownState: 'ENCOUNTER_ACTIVE', repeatAvailable: false };
  delete (server.hunt as { terminal?: unknown }).terminal;
  await click('Обновить контракт');
  expect(host.textContent).toContain('Там сейчас бьётся другой отряд');
  expect(host.textContent).not.toContain('Взять заказ здесь');
});
