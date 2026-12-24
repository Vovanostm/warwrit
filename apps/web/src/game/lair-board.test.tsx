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
import { lairFacts } from './lair-text.js';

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

type LairFoe = NonNullable<FirstHuntContractViewDto['lair']>['foes'][number];
const veteran: LairFoe = { kind: 'VETERAN', count: 1 };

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
  const payloads: unknown[] = [];
  const local = new Set<string>();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const { commandId, type, payload } = JSON.parse(String(init.body)) as Record<string, string>;
      posts.push(type!);
      payloads.push(payload);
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
    payloads,
    local,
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
            campaignClock={{ tick: 1_000, msPerTick: 21_600 }}
            refreshKey={0}
            onUnauthorized={vi.fn()}
            onRefreshCompany={vi.fn()}
            onEncounterDiscovered={vi.fn()}
            onVisitIssuer={vi.fn()}
            onJournal={vi.fn()}
            onLocalHunt={(id, here) => (here ? local.add(id) : local.delete(id))}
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

const mill = (...kinds: LairFoe['kind'][]): FirstHuntContractViewDto => ({
  ...youngGate,
  instanceId: `ci.m1.lair-mill.12.${kinds.length - 1}`,
  definitionEdition: 'ct.m1.lair-mill.v1',
  terms: {
    ...youngGate.terms,
    profileId: 'ct.m1.lair-mill.v1',
    objectiveLocation: { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' },
    rewardQ: '135000000',
  },
  lair: {
    foes: kinds.map((kind) => ({ kind, count: 1 })),
    days: 1,
    growing: kinds.length < 4,
    advice: 'FOUR_ARMORED',
  },
});

it('tells who holds the old mill and that the fighters need better armour', async () => {
  const { host, show } = board(mill('DESERTER', 'AXEMAN', 'DESERTER_ARCHER'));
  await show('kamenny-brod');
  expect(host.textContent).toContain('Сапоги на продажу');
  expect(host.textContent).toContain(
    'Врагов трое: дезертир с мечом и щитом, налётчик с топором и дезертир с луком. Пришли вчера.',
  );
  expect(host.textContent).toContain('Нужны четверо бойцов, на каждом доспех не хуже кожаного.');
});

it.each<[FirstHuntContractViewDto, string]>([
  [
    mill('DESERTER', 'AXEMAN', 'DESERTER_ARCHER', 'CAPTAIN'),
    'Врагов четверо: дезертир с мечом и щитом, налётчик с топором, дезертир с луком и главарь с двуручником. Пришли вчера.',
  ],
  [
    { ...youngGate, lair: { ...youngGate.lair!, foes: [...youngGate.lair!.foes, veteran] } },
    'Налётчиков трое: один с топором, один с луком и ветеран с боевым топором. Пришли сегодня.',
  ],
  [
    { ...youngGate, lair: { ...youngGate.lair!, foes: [{ kind: 'AXEMAN', count: 2 }] } },
    'Налётчиков двое, оба с топорами. Пришли сегодня.',
  ],
  [
    {
      ...youngGate,
      lair: { ...youngGate.lair!, foes: [{ kind: 'AXEMAN', count: 2 }], watches: 'wood-road' },
    },
    'Налётчиков двое, оба с топорами. Пришли сегодня. Их люди ходят и по дороге между Березняком и Северным Двором. Победите здесь, и дорога освободится.',
  ],
  [
    {
      ...youngGate,
      lair: { ...youngGate.lair!, foes: [{ kind: 'AXEMAN', count: 2 }], raidsTomorrow: false },
    },
    'Налётчиков двое, оба с топорами. Пришли сегодня. Больше к ним никто не придёт. Если заказ никто не возьмёт, послезавтра они ограбят поселение заказчика и уйдут.',
  ],
  [
    {
      ...youngGate,
      lair: { ...youngGate.lair!, foes: [{ kind: 'WOLF', count: 4 }], raidsTomorrow: true },
    },
    'Волков четверо. Пришли сегодня. Больше волков не станет. Если заказ никто не возьмёт, завтра стая зарежет скот в поселении заказчика и уйдёт.',
  ],
  [
    { ...youngGate, lair: { ...youngGate.lair!, foes: [{ kind: 'BOAR', count: 2 }] } },
    'Вепрей двое. Пришли сегодня.',
  ],
  [
    {
      ...youngGate,
      lair: { ...youngGate.lair!, foes: [{ kind: 'BEAR', count: 1 }], raidsTomorrow: false },
    },
    'Там один медведь. Пришёл сегодня. Если заказ никто не возьмёт, послезавтра медведь разорит кладовые в поселении заказчика и уйдёт.',
  ],
  [
    {
      ...youngGate,
      lair: { ...youngGate.lair!, foes: [{ kind: 'BONES', count: 5 }], raidsTomorrow: true },
    },
    'Костяных сторожей пятеро. Встали сегодня. Больше никто не встанет. Если заказ никто не возьмёт, завтра они сами лягут обратно в глину.',
  ],
])('names every kind of foe on the card', (hunt, text) => {
  expect(lairFacts(hunt.lair!)).toBe(text);
});

it('replaces an order that grew before it was taken and says why', async () => {
  const { server, posts, host, show, click } = board(youngFerry);
  await show('tikhaya-gat');
  expect(host.textContent).toContain('Паром на том берегу');
  expect(host.textContent).toContain('65');
  expect(host.textContent).toContain(
    'Налётчиков двое: один с топором и один с двуручным мечом. Пришли сегодня. Если заказ никто не возьмёт, завтра придёт ещё один',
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
  expect(host.textContent).not.toContain('завтра придёт');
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
  const { server, posts, local, host, show, click } = board(lost);
  await show(null);
  expect([...local]).toEqual([]);
  expect(host.textContent).toContain('Награда всё ещё открыта');
  expect(host.textContent).not.toContain('Взять заказ здесь');
  await show('tikhaya-gat');
  expect(host.textContent).toContain('Награда всё ещё открыта');
  // The foes are still there, whoever holds the order.
  expect([...local]).toEqual([lost.instanceId]);
  await click('Взять заказ здесь');
  expect(posts).toEqual(['ACCEPT']);

  // While the other company fights, there is nothing to take.
  server.hunt = { ...lost, knownState: 'ENCOUNTER_ACTIVE', repeatAvailable: false };
  delete (server.hunt as { terminal?: unknown }).terminal;
  await click('Обновить контракт');
  expect(host.textContent).toContain('Там сейчас бьётся другой отряд');
  expect(host.textContent).not.toContain('Взять заказ здесь');
});

const { lair: _lair, ...hunt } = youngGate;
const veterans: FirstHuntContractViewDto = {
  ...hunt,
  instanceId: 'ci.m1.heavy-kamenny-brod-veterans.0',
  definitionEdition: 'ct.m1.heavy-kamenny-brod-veterans.v1',
  terms: { ...hunt.terms, profileId: 'ct.m1.heavy-kamenny-brod-veterans.v1', rewardQ: '131000000' },
  heavy: {
    foes: [
      { kind: 'VETERAN', count: 2 },
      { kind: 'ARCHER', count: 1 },
    ],
    advice: 'FOUR',
    deadlineTicks: '4000',
    refusal: { kind: 'RENOWN', points: 7, needed: 25 },
  },
};
const { refusal: _refusal, ...open } = veterans.heavy!;
const known: FirstHuntContractViewDto = {
  ...veterans,
  terms: { ...veterans.terms, rewardQ: '144000000' },
  heavy: { ...open, renownRaiseQ: '13000000' },
};
const watch: ContractVisit = { siteId: 'kamenny-brod', building: 'watch' };
const accept = 'Договориться и взять поручение';

it('shows a little known company the heavy order and what it lacks', async () => {
  const { server, host, show, posts, click } = board(veterans);
  await show('kamenny-brod');
  for (const text of [
    'Стражники без шлемов',
    'Налётчиков трое: двое ветеранов с боевыми топорами и один с луком.',
    'Нужны четверо бойцов или помощь второго отряда.',
    'Нужно 25 очков славы, у вас 7.',
  ])
    expect(host.textContent).toContain(text);
  await show('kamenny-brod', watch);
  expect(host.textContent).toContain('Личный боевой заказ');
  expect(host.textContent).toContain('131 крон');
  expect(host.textContent).toContain('Нужно 25 очков славы, у вас 7.');
  expect(host.textContent).not.toContain(accept);

  server.hunt = known;
  await click('Обновить контракт');
  expect(host.textContent).toContain('144 крон');
  expect(host.textContent).toContain('Плата уже включает 13 кр. за славу отряда.');
  expect(host.textContent).toContain('Срок — четыре игровых дня (24 часа).');
  await click(accept);
  expect(posts).toEqual(['ACCEPT']);
});

it('tells what a fight for a duchy changes and refuses those who serve the other one', async () => {
  const fight: FirstHuntContractViewDto = {
    ...veterans,
    instanceId: 'ci.m1.heavy-war-zhitnoe-siege-severny-dvor.20.2',
    heavy: {
      ...open,
      foes: [
        { kind: 'DESERTER', count: 1 },
        { kind: 'VETERAN', count: 1 },
        { kind: 'ARCHER', count: 1 },
      ],
      refusal: { kind: 'OTHER_SIDE' },
    },
  };
  const { server, host, show, posts, click } = board(fight);
  await show('kamenny-brod', watch);
  for (const text of [
    'Солдат трое: один с мечом и щитом, один с боевым топором и один с луком.',
    'Если победите до конца осады, это поможет полку как две посылки.',
    'вражеское знамя',
    'В этой осаде вы уже служите другому полку.',
  ])
    expect(host.textContent).toContain(text);
  expect(host.textContent).not.toContain(accept);
  server.hunt = { ...fight, heavy: open };
  await click('Обновить контракт');
  await click(accept);
  expect(posts).toEqual(['ACCEPT']);
});

it('counts the time of a signed heavy order and tells when it has run out', async () => {
  const signed: FirstHuntContractViewDto = {
    ...known,
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
    heavy: { ...known.heavy!, deadlineAtTick: '4000' },
  };
  const { server, host, show, click } = board(signed);
  await show('kamenny-brod', watch);
  expect(host.textContent).toContain('До конца срока около 18 ч 00 мин.');
  expect(host.textContent).toContain('Отказ отнимет 2 очка славы, и заказчик это запомнит.');
  expect(host.textContent).toContain('Другим отрядам этот заказ уже не дадут.');

  server.hunt = { ...signed, knownState: 'EXPIRED' };
  await click('Обновить контракт');
  expect(host.textContent).toContain('Срок вышел. За этот заказ уже не заплатят.');
  expect(host.textContent).toContain('Отряд потерял 3 очка славы');
  for (const gone of ['Отказаться от поручения', 'кроны', 'До конца срока'])
    expect(host.textContent).not.toContain(gone);
});

it('lets the owner at the place begin without a helper who is not ready', async () => {
  const waiting: FirstHuntContractViewDto = {
    ...known,
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
    yourJoinIntent: true,
    helperSlot: 'OCCUPIED',
    helper: { companyName: 'Вольные клинки', ready: false },
    heavy: { ...known.heavy!, deadlineAtTick: '4000' },
  };
  const alone = 'Начать без второго отряда';
  const { server, host, payloads, show, click } = board(waiting);
  await show('kamenny-brod');
  expect(host.textContent).not.toContain(alone);
  await show('bereznyak');
  expect(host.textContent).toContain(
    'Отряд «Вольные клинки» ещё не готов к бою. Можно начать без него.',
  );
  server.hunt = { ...waiting, helper: { companyName: 'Вольные клинки', ready: true } };
  await click('Обновить контракт');
  expect(host.textContent).toContain('Отряд «Вольные клинки» готов к бою.');
  expect(host.textContent).not.toContain(alone);
  server.hunt = { ...waiting, yourJoinIntent: false };
  await click('Обновить контракт');
  expect(host.textContent).toContain('Подтвердить готовность');
  await click(alone);
  expect(payloads).toEqual([{ instanceId: waiting.instanceId, withoutHelper: true }]);
});

it.each([
  { ...known, knownState: 'ENCOUNTER_ACTIVE' as const },
  { ...youngGate, knownState: 'ACTIVE' as const, repeatAvailable: true },
])('tells a helper on the road that the battle began without it', async (hunt) => {
  const { host, show } = board({ ...hunt, encounterId: 'battle', startedWithoutYou: true });
  await show(null);
  expect(host.textContent).toContain(
    'Вас не дождались: бой начался без вашего отряда. Славы вы не потеряли.',
  );
});
