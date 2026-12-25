// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ComponentProps } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { FirstHuntReadResponseDto } from '@warwrit/protocol';

import { FirstHunt, firstHuntGuidance } from './FirstHunt.js';
import { localHuntNews } from './game/contract-visits.js';
import { createFirstHuntAttempt, saveFirstHuntAttempt } from './first-hunt-attempt.js';

let root: ReturnType<typeof createRoot> | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  window.sessionStorage.clear();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function wolfHuntView(paid: boolean): FirstHuntReadResponseDto {
  return {
    schemaVersion: 1,
    publicRevision: paid ? '4' : '3',
    contract: {
      instanceId: 'ci.m1.wolf-trail.01',
      definitionEdition: 'ct.m1.wolf-trail.v1',
      termsDigest: 'a'.repeat(64),
      terms: {
        profileId: 'ct.m1.wolf-trail.v1',
        issuerId: 'caller',
        issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        rewardQ: '80000000',
        claimPolicy: 'UNIQUE_CURRENT_BEARER',
        maximumHelpers: 1,
      },
      yourRole: 'OWNER',
      knownState: paid ? 'SETTLED' : 'PROOF_HELD',
      yourJoinIntent: true,
      helperSlot: 'AVAILABLE',
      encounterId: 'saved-battle',
      terminal: { effects: 'APPLIED', hostileRetreated: false },
      pickupTargets: [],
      ...(paid ? { rewardReceived: true as const } : {}),
      yourProof: {
        itemId: 'proof',
        containerId: 'carried',
        redemption: paid ? 'REDEEMED' : 'UNREDEEMED',
      },
    },
  };
}

it('tells late visitors only which neighbours have already paid for their hides', () => {
  const visiting = { siteId: 'bereznyak', building: 'elder' } as const;
  const news = (...contracts: NonNullable<FirstHuntReadResponseDto['contract']>[]) =>
    localHuntNews(
      contracts.map((contract) => ({ ...wolfHuntView(true), contract })),
      visiting,
      'bereznyak',
    );
  const owner = wolfHuntView(true).contract!;
  const guest = { ...owner, yourRole: 'NONE' as const, yourProof: null };
  delete guest.rewardReceived;
  const other = { ...guest, instanceId: 'ci.m1.not-one-pack.01' as const };
  expect(news(owner, { ...other, yourRole: 'HELPER' })).toBeUndefined();
  expect(news({ ...other, knownState: 'PROOF_HELD' })).toBeUndefined();
  expect(news(guest)).toContain('Тихон уже заплатил');
  expect(news(other)).toContain('Савве принесли шкуру');
  expect(news(guest, other)).toContain('Оба расплатились');
  expect(news(guest, other)).not.toMatch(/Тихонов луг|крон|отряд получил/);
  const list = [{ ...wolfHuntView(true), contract: guest }];
  expect(localHuntNews(list, null, 'bereznyak')).toBeUndefined();
  expect(localHuntNews(list, visiting, 'tikhaya-gat')).toBeUndefined();
  expect(localHuntNews(list, { ...visiting, building: 'inn' }, 'bereznyak')).toBeUndefined();
});

function millHuntView(
  contractOverrides: Partial<NonNullable<FirstHuntReadResponseDto['contract']>> = {},
): FirstHuntReadResponseDto {
  const base = wolfHuntView(false).contract!;
  const { terminal: _terminal, ...activeBase } = base;
  return {
    schemaVersion: 1,
    publicRevision: '3',
    contract: {
      ...activeBase,
      instanceId: 'ci.m1.mill-beast.01',
      definitionEdition: 'ct.m1.mill-beast.v1',
      terms: {
        ...base.terms,
        profileId: 'ct.m1.mill-beast.v1',
        issuerId: 'frol',
        issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
        objectiveLocation: { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' },
        rewardQ: '90000000',
      },
      knownState: 'ACTIVE',
      yourRole: 'OWNER',
      yourJoinIntent: false,
      helperSlot: 'AVAILABLE',
      encounterId: null,
      yourProof: null,
      ...contractOverrides,
    },
  };
}

function firstHuntTestHost() {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  return {
    host,
    render: async (props: ComponentProps<typeof FirstHunt>) =>
      act(async () => root!.render(<FirstHunt {...props} />)),
  };
}

it.each([
  ['ci.m1.toll-post.01', 'грамоту'],
  ['ci.m1.river-camp.01', 'наконечника'],
  ['ci.m1.sheepfold.01', 'колокольчик'],
] as const)('reports the next errand only to the paid presenter of %s', (instanceId, clue) => {
  const paid = { ...wolfHuntView(true).contract!, instanceId };
  expect(firstHuntGuidance(paid, null)).toContain(clue);
  const unpaid = { ...paid };
  delete unpaid.rewardReceived;
  expect(firstHuntGuidance(unpaid, null)).not.toContain(clue);
});

it('opens the selected hunt lead and accepts only after a deliberate click', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.wolf-trail.01';
  const offered = {
    ...wolfHuntView(false).contract!,
    knownState: 'OFFERED' as const,
    yourRole: 'NONE' as const,
    yourJoinIntent: false,
    encounterId: null,
    yourProof: null,
  };
  delete offered.terminal;
  const posts: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method !== 'POST')
        return new Response(JSON.stringify({ ...wolfHuntView(false), contract: offered }));
      posts.push(String(init.body));
      const request = JSON.parse(String(init.body)) as { commandId: string; type: string };
      return new Response(
        JSON.stringify({
          schemaVersion: 1,
          commandId: request.commandId,
          ok: true,
          receiptId: 'accepted-once',
          publicRevision: '4',
        }),
      );
    }),
  );
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const onLocalHunt = vi.fn();
  const onVisitIssuer = vi.fn();
  const render = (visit: { siteId: string; building: 'elder'; instanceId: string } | null) =>
    act(async () =>
      root!.render(
        <FirstHunt
          scope={{ accountId: 'owner', companyId: 'company', instanceId }}
          location="bereznyak"
          visit={visit}
          canVisit
          onLocalHunt={onLocalHunt}
          onVisitIssuer={onVisitIssuer}
          onJournal={() => {}}
          onUnauthorized={() => {}}
        />,
      ),
    );
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find((node) => node.textContent === label);

  await render(null);
  expect(onLocalHunt).toHaveBeenLastCalledWith(instanceId, true);
  expect(host.querySelector('.contract-lead')?.id).toBe(`contract-card-${instanceId}`);
  expect(button('Поговорить →')).toBeDefined();
  expect(host.querySelector('.contract-lead .contract-reward')?.textContent).toContain('кр.');
  expect(host.querySelector('.lead-detail')?.textContent).toContain('Боевой заказ');
  expect(host.querySelector('.lead-detail')?.textContent).toContain('бойц');
  expect(button('Договориться и взять поручение')).toBeUndefined();
  expect(posts).toEqual([]);
  await act(async () => button('Поговорить →')!.click());
  expect(onVisitIssuer.mock.calls).toEqual([['bereznyak', 'elder', instanceId]]);

  await render({ siteId: 'bereznyak', building: 'elder', instanceId });
  expect(onLocalHunt).toHaveBeenLastCalledWith(instanceId, false);
  const proofTerms = [...host.querySelectorAll('details')].find(
    (details) => details.querySelector('summary')?.textContent === 'Как получить награду?',
  );
  expect(proofTerms?.open).toBe(true);
  expect(proofTerms?.textContent).toContain('покажите добычу заказчику');
  expect(proofTerms?.textContent).toContain('Всю награду получает один отряд');
  expect(button('Договориться и взять поручение')).toBeDefined();
  expect(posts).toEqual([]);

  await act(async () => button('Договориться и взять поручение')!.click());
  expect(posts).toHaveLength(1);
  expect(JSON.parse(posts[0]!).type).toBe('ACCEPT');
});

it.each(['saved-battle', 'another-battle'])(
  'focuses only the returning encounter once (%s)',
  async (returnedEncounterId) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const read = vi.fn(async () => Response.json(wolfHuntView(false)));
    vi.stubGlobal('fetch', read);
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    const render = (refreshKey: number) =>
      act(async () =>
        root!.render(
          <FirstHunt
            scope={{ accountId: 'owner', companyId: 'company', instanceId: 'ci.m1.wolf-trail.01' }}
            location="bereznyak"
            visit={null}
            canVisit
            refreshKey={refreshKey}
            returnedEncounterId={returnedEncounterId}
            onVisitIssuer={() => {}}
            onJournal={() => {}}
            onUnauthorized={() => {}}
          />,
        ),
      );
    await render(0);
    expect(document.activeElement === host.querySelector('[role="status"]')).toBe(
      returnedEncounterId === 'saved-battle',
    );
    const button = host.querySelector('button')!;
    button.focus();
    await render(1);
    expect(document.activeElement).toBe(button);
    expect(read).toHaveBeenCalledTimes(2);
  },
);

it('offers a deliberate return only when the bearer can travel to the issuer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.wolf-trail.01';
  const response = wolfHuntView(false);
  let contract = response.contract!;
  const posts: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method === 'POST') posts.push(String(init.body));
      return new Response(JSON.stringify({ ...response, contract }));
    }),
  );
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const start = vi.fn();
  let sites = new Set(['bereznyak']);
  let destination: { siteId: string; progress: string } | undefined;
  const render = (refreshKey: number) =>
    act(async () =>
      root!.render(
        <FirstHunt
          scope={{ accountId: 'owner', companyId: 'company', instanceId }}
          location="tikhaya-gat"
          visit={null}
          canVisit
          objectiveTravel={{ sites, start, ...(destination && { destination }) }}
          onVisitIssuer={() => {}}
          onJournal={() => {}}
          onUnauthorized={() => {}}
          refreshKey={refreshKey}
        />,
      ),
    );
  const returnToIssuer = () =>
    [...host.querySelectorAll('button')].find(
      (button) => button.textContent === 'Вернуться · Березняк →',
    );

  await render(0);
  expect(returnToIssuer()).toBeDefined();
  expect(host.textContent).not.toContain('Показать шкуру Тихону');
  expect(host.textContent).not.toContain('Спросить Савву');
  expect(start).not.toHaveBeenCalled();
  expect(posts).toEqual([]);
  await act(async () => returnToIssuer()!.click());
  expect(start.mock.calls).toEqual([['bereznyak']]);
  expect(posts).toEqual([]);

  destination = { siteId: 'bereznyak', progress: 'Березняк · в пути ещё 1 мин' };
  await render(0);
  expect(returnToIssuer()).toBeUndefined();
  expect(host.textContent).toContain(destination.progress);
  destination = undefined;
  sites = new Set();
  await render(1);
  expect(returnToIssuer()).toBeUndefined();

  sites = new Set(['bereznyak']);
  contract = { ...contract, yourRole: 'NONE', yourProof: null };
  await render(2);
  expect(returnToIssuer()).toBeUndefined();
  expect(start.mock.calls).toEqual([['bereznyak']]);
  expect(posts).toEqual([]);
});

it.each([false, true])(
  'refreshes the company after confirmed payment, lost reply = %s',
  async (loseReply) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    let paid = false;
    const bodies: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        if (init?.method !== 'POST') return new Response(JSON.stringify(wolfHuntView(paid)));
        bodies.push(String(init.body));
        const command = JSON.parse(String(init.body)) as { commandId: string; type: string };
        expect(command.type).toBe('PRESENT');
        paid = true;
        if (loseReply && bodies.length === 1) throw new TypeError('lost response');
        return new Response(
          JSON.stringify({
            schemaVersion: 1,
            commandId: command.commandId,
            ok: true,
            receiptId: 'paid-once',
            publicRevision: '4',
          }),
        );
      }),
    );
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    const onRewardPaid = vi.fn();
    const onVisitIssuer = vi.fn();
    const instanceId = 'ci.m1.wolf-trail.01';
    const render = (inHouse: boolean) =>
      act(async () =>
        root!.render(
          <FirstHunt
            scope={{ accountId: 'owner', companyId: 'company', instanceId }}
            location="bereznyak"
            visit={inHouse ? { siteId: 'bereznyak', building: 'elder', instanceId } : null}
            canVisit
            onVisitIssuer={onVisitIssuer}
            onJournal={() => {}}
            onUnauthorized={() => {}}
            onRewardPaid={onRewardPaid}
          />,
        ),
      );
    const click = async (label: string) => {
      const button = [...host.querySelectorAll('button')].find(
        (node) => node.textContent === label,
      );
      expect(button).toBeDefined();
      await act(async () => button!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    };
    await render(false);
    await click('Вернуться к заказчику · Дом старейшины →');
    expect(onVisitIssuer.mock.calls).toEqual([['bereznyak', 'elder', instanceId]]);
    expect(bodies).toHaveLength(0);
    await render(true);
    const compare = host.querySelector('summary')!;
    expect(compare.textContent).toBe('Спросить Савву, его ли это волк');
    await act(async () => compare.click());
    expect(host.querySelector('details[open]')?.textContent).toContain(
      'Ухо целое. Не мои это волки.',
    );
    expect(bodies).toEqual([]);
    await click('Показать шкуру Тихону');
    if (loseReply) {
      expect(onRewardPaid).not.toHaveBeenCalled();
      await click('Повторить сохранённый запрос');
      expect(bodies[1]).toBe(bodies[0]);
    }
    expect(onRewardPaid).toHaveBeenCalledOnce();
    expect(host.textContent).not.toContain('Спросить Савву');
    expect(host.textContent).not.toContain('Тихонов луг');
    expect(host.textContent).toContain('Ваш отряд получил 80 крон за трофей.');
    expect(document.activeElement?.textContent).toBe('Ваш отряд получил 80 крон за трофей.');
    expect(host.textContent).not.toContain('REDEEMED');
  },
);

it('keeps the failed hunt in the journal and permits only an already-saved request', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const scope = {
    accountId: 'owner',
    companyId: 'company',
    instanceId: 'ci.m1.wolf-trail.01',
  } as const;
  const previous = wolfHuntView(false);
  const available: FirstHuntReadResponseDto = {
    ...previous,
    contract: {
      ...previous.contract!,
      knownState: 'ACTIVE',
      repeatAvailable: true,
      yourJoinIntent: false,
      yourProof: null,
    },
  };
  const pending = createFirstHuntAttempt({
    scope,
    current: available,
    commandId: 'd17e07b4-4b0f-4ceb-9921-c630133b56d4',
    type: 'JOIN',
  });
  const commands: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method !== 'POST') return new Response(JSON.stringify(available));
      commands.push(String(init.body));
      return new Response(
        JSON.stringify({
          schemaVersion: 1,
          commandId: pending.request.commandId,
          ok: false,
          code: 'NOT_AVAILABLE',
          publicRevision: available.publicRevision,
        }),
        { status: 409 },
      );
    }),
  );
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = async (companyRunEnded: boolean) =>
    act(async () =>
      root!.render(
        <FirstHunt
          key={String(companyRunEnded)}
          companyRunEnded={companyRunEnded}
          scope={scope}
          location="bereznyak"
          visit={null}
          canVisit
          onVisitIssuer={() => {}}
          onJournal={() => {}}
          onUnauthorized={() => {}}
        />,
      ),
    );
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find((node) => node.textContent === label);

  await render(false);
  expect(button('Вступить в бой снова')?.disabled).toBe(false);
  saveFirstHuntAttempt(window.sessionStorage, pending);
  await render(true);

  expect(host.textContent).toContain('участие завершено');
  expect(host.textContent).toContain('Путь компании завершён');
  expect(button('Вступить в бой снова')).toBeUndefined();
  expect(button('Обновить контракт')).toBeDefined();
  expect(commands).toEqual([]);
  await act(async () => button('Повторить сохранённый запрос')!.click());
  expect(commands).toEqual([pending.body]);
  expect(button('Повторить сохранённый запрос')).toBeUndefined();
  expect(button('Вступить в бой снова')).toBeUndefined();
});

it('shows named issuer and proof art only when the hunt projection supports them', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.mill-beast.01';
  const issuerId = 'npc.local-warning-keeper.tikhaya-gat.01';
  const previous = wolfHuntView(false);
  const heldProof = previous.contract!.yourProof;
  let contract: NonNullable<FirstHuntReadResponseDto['contract']> = {
    ...previous.contract!,
    instanceId,
    definitionEdition: 'ct.m1.mill-beast.v1',
    terms: {
      ...previous.contract!.terms,
      profileId: 'ct.m1.mill-beast.v1',
      issuerId,
      issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    },
    yourRole: 'NONE',
    knownState: 'OFFERED',
    encounterId: null,
    yourJoinIntent: false,
    yourProof: null,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ ...previous, contract }))),
  );
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = async (refreshKey: number) =>
    act(async () =>
      root!.render(
        <FirstHunt
          scope={{ accountId: 'owner', companyId: 'company', instanceId }}
          location="tikhaya-gat"
          visit={{ siteId: 'tikhaya-gat', building: 'inn' }}
          canVisit
          refreshKey={refreshKey}
          onVisitIssuer={() => {}}
          onJournal={() => {}}
          onUnauthorized={() => {}}
        />,
      ),
    );
  const issuerArt = () => host.querySelector('.first-hunt-issuer img')?.getAttribute('src');
  const rewardArt = () => host.querySelector('.contract-conversation .trophy-art');
  const custodyArt = () => host.querySelector('.state-note .trophy-art');

  await render(0);
  expect(issuerArt()).toContain('frol-zvonar-v1.webp');
  expect(rewardArt()).toBeNull();
  expect(custodyArt()).toBeNull();

  contract = {
    ...contract,
    terms: { ...contract.terms, issuerId: 'another-issuer' },
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
  };
  await render(1);
  expect(issuerArt()).toBeUndefined();
  expect(rewardArt()?.getAttribute('src')).toContain('beast-claw-v1.webp');
  expect(custodyArt()).toBeNull();

  contract = { ...contract, knownState: 'PROOF_HELD', yourProof: heldProof };
  await render(2);
  expect(rewardArt()).toBeNull();
  expect(custodyArt()?.getAttribute('src')).toContain('beast-claw-v1.webp');
});

it('shows outsiders that an already-admitted hunt is closed to new helpers', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const previous = wolfHuntView(false);
  const response = {
    ...previous,
    contract: {
      ...previous.contract!,
      knownState: 'ACTIVE',
      yourRole: 'NONE',
      yourJoinIntent: false,
      yourProof: null,
      repeatAvailable: false,
    },
  } satisfies FirstHuntReadResponseDto;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(response))),
  );
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = async (visitingIssuer: boolean) =>
    act(async () =>
      root!.render(
        <FirstHunt
          scope={{ accountId: 'outsider', companyId: 'another', instanceId: 'ci.m1.wolf-trail.01' }}
          location="bereznyak"
          visit={visitingIssuer ? { siteId: 'bereznyak', building: 'elder' } : null}
          canVisit
          onVisitIssuer={() => {}}
          onJournal={() => {}}
          onUnauthorized={() => {}}
        />,
      ),
    );
  await render(false);
  expect(host.textContent).toContain('Выберите другое поручение.');
  expect(host.querySelector('.contract-reward')).toBeNull();
  expect(host.textContent).not.toContain('Поговорить');
  await render(true);
  expect(host.textContent).toContain('принят другой компанией');
  expect(host.textContent).toContain('Выберите другое поручение.');
  expect(host.textContent).not.toContain('Предложить помощь');
});

it.each(['ci.m1.sheepfold.01', 'ci.m1.mill-beast.01'] as const)(
  'waits for night before opening %s to a fresh join without submitting it automatically',
  async (instanceId) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const scope = { accountId: 'owner', companyId: 'company', instanceId };
    const previous = wolfHuntView(false);
    const active = { ...previous.contract! };
    delete active.terminal;
    const available: FirstHuntReadResponseDto = {
      ...previous,
      contract: {
        ...active,
        instanceId,
        knownState: 'ACTIVE',
        yourJoinIntent: false,
        yourProof: null,
        encounterId: null,
      },
    };
    const posts = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        if (init?.method === 'POST') posts();
        return Response.json(available);
      }),
    );
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    const render = (lightPhase: 'DAY' | 'NIGHT', restingFighters: string[] = []) =>
      act(async () =>
        root!.render(
          <FirstHunt
            scope={scope}
            location="bereznyak"
            visit={null}
            canVisit
            lightPhase={lightPhase}
            restingFighters={restingFighters}
            onVisitIssuer={() => {}}
            onJournal={() => {}}
            onUnauthorized={() => {}}
          />,
        ),
      );
    const join = () =>
      [...host.querySelectorAll('button')].find((button) =>
        button.textContent?.startsWith('Вступить в бой'),
      );
    await render('DAY');
    expect(join()?.disabled).toBe(true);
    expect(host.textContent).toContain('Дождитесь заката');
    expect(host.textContent).toContain('Помощников пока нет');
    expect(host.querySelector('details')?.open).toBe(false);
    expect(host.querySelector('details')?.textContent).toContain('Всю награду получает один отряд');
    await render('NIGHT', ['Кест', 'Релл']);
    expect(join()?.disabled).toBe(false);
    expect(host.textContent).toContain('На отдыхе: Кест, Релл');
    expect(host.textContent).toContain('Стемнело. Можно вступить в бой.');
    await render('DAY');
    expect(host.textContent).not.toContain('На отдыхе:');
    expect(join()?.disabled).toBe(true);
    expect(posts).not.toHaveBeenCalled();
  },
);

it('offers the helper a company equipment slot before a daylight hunt join without submitting', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.mill-beast.01';
  const contract = millHuntView({
    yourRole: 'HELPER',
    knownState: 'ACTIVE',
    yourJoinIntent: false,
    encounterId: null,
    helperSlot: 'OCCUPIED',
  }).contract!;
  const posts = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method === 'POST') posts();
      return Response.json({ ...millHuntView(), contract });
    }),
  );
  const ui = firstHuntTestHost();
  const renderHuntEquipment = vi.fn((id: string) => (
    <button type="button" data-equipment-for={id}>
      Проверить снаряжение
    </button>
  ));
  await ui.render({
    scope: { accountId: 'helper', companyId: 'company', instanceId },
    location: 'staraya-melnitsa',
    visit: null,
    canVisit: true,
    lightPhase: 'DAY',
    renderHuntEquipment,
    onVisitIssuer: () => {},
    onJournal: () => {},
    onUnauthorized: () => {},
  });

  const equipment = ui.host.querySelector<HTMLButtonElement>('[data-equipment-for]');
  const join = [...ui.host.querySelectorAll('button')].find((button) =>
    button.textContent?.startsWith('Подтвердить готовность после заката'),
  );
  expect(equipment?.dataset['equipmentFor']).toBe(instanceId);
  expect(join?.disabled).toBe(true);
  expect(equipment!.compareDocumentPosition(join!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(renderHuntEquipment).toHaveBeenCalledWith(instanceId);
  expect(posts).not.toHaveBeenCalled();
});

it('closes mill help during a battle, reopens it after a loss and states the single payout', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let contract = millHuntView({ yourRole: 'NONE' }).contract!;
  const commands: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method === 'POST') commands.push(String(init.body));
      return Response.json({ ...millHuntView(), contract });
    }),
  );
  const ui = firstHuntTestHost();
  const render = (refreshKey: number) =>
    ui.render({
      scope: { accountId: 'owner', companyId: 'company', instanceId: 'ci.m1.mill-beast.01' },
      location: 'tikhaya-gat',
      visit: { siteId: 'tikhaya-gat', building: 'inn', instanceId: 'ci.m1.mill-beast.01' },
      canVisit: true,
      refreshKey,
      onVisitIssuer: () => {},
      onJournal: () => {},
      onUnauthorized: () => {},
    });
  const help = () =>
    [...ui.host.querySelectorAll('button')].find(
      (button) => button.textContent === 'Предложить помощь',
    );

  await render(0);
  expect(help()).toBeDefined();
  expect(ui.host.querySelector('.contract-reward')?.textContent).toContain('90');
  expect(ui.host.textContent).toContain('Можете предложить помощь.');
  expect(ui.host.querySelector('[role="status"]')?.textContent).toContain(
    'Всю награду получает один отряд',
  );
  expect(commands).toEqual([]);

  contract = { ...contract, encounterId: 'mill-battle' };
  await render(1);
  expect(help()).toBeUndefined();
  expect(ui.host.textContent).toContain('Выберите другое поручение.');
  contract = { ...contract, repeatAvailable: true };
  await render(2);
  expect(help()).toBeDefined();
  expect(commands).toEqual([]);
});

it('asks each mill participant to confirm readiness before sending a join', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let contract = millHuntView({ helperSlot: 'OCCUPIED' }).contract!;
  const commands: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      if (init?.method === 'POST') {
        commands.push(String(init.body));
        contract = { ...contract, yourJoinIntent: true };
        const command = JSON.parse(String(init.body)) as { commandId: string };
        return Response.json({
          schemaVersion: 1,
          commandId: command.commandId,
          ok: true,
          receiptId: 'mill-ready',
          publicRevision: '4',
        });
      }
      return Response.json({ ...millHuntView(), contract });
    }),
  );
  const ui = firstHuntTestHost();
  const render = (refreshKey: number) =>
    ui.render({
      scope: { accountId: 'owner', companyId: 'company', instanceId: 'ci.m1.mill-beast.01' },
      location: 'staraya-melnitsa',
      visit: null,
      canVisit: true,
      lightPhase: 'NIGHT',
      refreshKey,
      onVisitIssuer: () => {},
      onJournal: () => {},
      onUnauthorized: () => {},
    });
  await render(0);
  const confirm = [...ui.host.querySelectorAll('button')].find(
    (button) => button.textContent === 'Подтвердить готовность',
  );
  expect(ui.host.textContent).toContain('Бой начнётся, когда оба отряда будут готовы.');
  expect(confirm).toBeDefined();
  expect(commands).toEqual([]);
  await act(async () => confirm!.click());
  expect(JSON.parse(commands[0]!).type).toBe('JOIN');
  expect(ui.host.textContent).toContain('Отряд готов к бою. Ожидаем подтверждения помощника.');
  expect(
    [...ui.host.querySelectorAll('button')].some(
      (button) => button.textContent === 'Подтвердить готовность',
    ),
  ).toBe(false);

  contract = {
    ...contract,
    yourJoinIntent: false,
    repeatAvailable: true,
    encounterId: 'mill-battle',
    terminal: { effects: 'APPLIED', hostileRetreated: false },
  };
  await render(1);
  const repeat = [...ui.host.querySelectorAll('button')].find(
    (button) => button.textContent === 'Снова подтвердить готовность',
  );
  expect(ui.host.textContent).toContain(
    'Для нового боя оба отряда должны снова подтвердить готовность.',
  );
  expect(repeat).toBeDefined();
  expect(commands).toHaveLength(1);
  contract = { ...contract, repeatAvailable: false, knownState: 'PROOF_AVAILABLE' };
  await render(2);
  expect(ui.host.textContent).toContain('Решите, кто заберёт коготь зверя.');
  expect(ui.host.textContent).toContain('Всю награду получает один отряд');
  expect(ui.host.querySelector('.contract-brief')).toBeNull();
});

it('exposes mill directions only for its active participant and hides them after failed read or leave', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let contract = millHuntView().contract!;
  let fail = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      if (fail) throw new TypeError('read failed');
      return Response.json({ ...millHuntView(), contract });
    }),
  );
  const ui = firstHuntTestHost();
  const onMillHuntChange = vi.fn();
  const render = (refreshKey: number) =>
    ui.render({
      scope: { accountId: 'owner', companyId: 'company', instanceId: 'ci.m1.mill-beast.01' },
      location: 'tikhaya-gat',
      visit: null,
      canVisit: true,
      refreshKey,
      onMillHuntChange,
      onVisitIssuer: () => {},
      onJournal: () => {},
      onUnauthorized: () => {},
    });

  await render(0);
  expect(onMillHuntChange).toHaveBeenLastCalledWith('directions');
  fail = true;
  await render(1);
  expect(onMillHuntChange).toHaveBeenLastCalledWith('journal');
  fail = false;
  contract = { ...contract, yourRole: 'NONE' };
  await render(2);
  expect(onMillHuntChange).toHaveBeenLastCalledWith('absent');
});

it('offers the charted mill destination after a terrain stop', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const contract = millHuntView().contract!;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ...millHuntView(), contract })),
  );
  const ui = firstHuntTestHost();
  const start = vi.fn();
  await ui.render({
    scope: { accountId: 'owner', companyId: 'company', instanceId: 'ci.m1.mill-beast.01' },
    location: null,
    visit: null,
    canVisit: false,
    objectiveTravel: {
      mapEdition: 'porechye-atlas-lab-v1',
      sites: new Set(['staraya-melnitsa']),
      start,
    },
    onVisitIssuer: () => {},
    onJournal: () => {},
    onUnauthorized: () => {},
  });
  expect(ui.host.textContent).not.toContain('Не переходя реку, сверните на запад');
  const travel = [...ui.host.querySelectorAll('button')].find(
    (button) => button.textContent === 'Выступить · Старая мельница →',
  );
  expect(travel).toBeDefined();
  await act(async () => travel!.click());
  expect(start).toHaveBeenCalledWith('staraya-melnitsa');
});

it('routes Savva’s party to the bank and reserves his confession for the paid bearer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.not-one-pack.01';
  const base = millHuntView().contract!;
  const terms = {
    ...base.terms,
    profileId: 'ct.m1.not-one-pack.v1',
    issuerId: 'npc.woodland-village-caller.savva-krivonos.01',
    issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    rewardQ: '60000000',
  };
  let contract: typeof base = { ...base, instanceId, definitionEdition: terms.profileId, terms };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ...wolfHuntView(false), contract })),
  );
  const ui = firstHuntTestHost();
  const start = vi.fn();
  const sites = new Set<string>();
  const render = (refreshKey: number, location = 'bereznyak') =>
    ui.render({
      scope: { accountId: 'hunter', companyId: 'pack', instanceId },
      location,
      visit: location === 'bereznyak' ? { siteId: location, building: 'elder' } : null,
      canVisit: true,
      refreshKey,
      objectiveTravel: { sites, start },
      onVisitIssuer: () => {},
      onJournal: () => {},
      onUnauthorized: () => {},
    });
  const button = (text: string) =>
    [...ui.host.querySelectorAll('button')].find((node) => node.textContent === text);
  const depart = 'Выступить · Тихая Гать →';
  await render(0);
  expect(ui.host.textContent).toContain('60 крон за шкуру вожака с рваным ухом');
  expect(button(depart)).toBeUndefined();
  sites.add('tikhaya-gat');
  await render(1);
  expect(start).not.toHaveBeenCalled();
  await act(async () => button(depart)!.click());
  expect(start.mock.calls).toEqual([['tikhaya-gat']]);
  await render(2, 'tikhaya-gat');
  expect(button(depart)).toBeUndefined();
  expect(button('Вступить в бой')).toBeDefined();
  expect(ui.host.textContent).toContain('Савва узнает его по рваному уху');
  contract = {
    ...wolfHuntView(false).contract!,
    instanceId,
    definitionEdition: terms.profileId,
    terms,
  };
  await render(3);
  expect(button('Показать Савве шкуру вожака с рваным ухом')).toBeDefined();
  expect(ui.host.textContent).not.toContain('Тихонов луг');
  contract = { ...contract, knownState: 'SETTLED', yourProof: null };
  await render(4);
  expect(ui.host.textContent).not.toContain('Тихонов луг');
  contract = {
    ...contract,
    rewardReceived: true,
    yourProof: wolfHuntView(true).contract!.yourProof,
  };
  await render(5);
  expect(ui.host.textContent).toContain('получил 60 крон');
  expect(ui.host.textContent).toContain('Завтра опять погоню коров на Тихонов луг.');
});

function wolfDecisionJournal() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const instanceId = 'ci.m1.whose-wolves.01';
  const base = millHuntView().contract!;
  let contract: typeof base = {
    ...base,
    instanceId,
    definitionEdition: 'ct.m1.whose-wolves.v1',
    terms: {
      ...base.terms,
      profileId: 'ct.m1.whose-wolves.v1',
      issuerId: 'npc.kondrat-ovsyanik.severny-dvor.01',
      issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      rewardQ: '80000000',
    },
    yourRole: 'HELPER',
    whoseWolves: { findings: [] },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ...millHuntView(), contract })),
  );
  const ui = firstHuntTestHost();
  const start = vi.fn();
  const onVisitIssuer = vi.fn();
  const sites = new Set(['tikhaya-gat']);
  const render = (refreshKey: number, raidOffered = false, location = 'severny-dvor') =>
    ui.render({
      scope: { accountId: 'hunter', companyId: 'shields', instanceId },
      location,
      visit: null,
      canVisit: true,
      refreshKey,
      raidOffered,
      objectiveTravel: { sites, start },
      onVisitIssuer,
      onJournal: () => {},
      onUnauthorized: () => {},
    });
  const button = (text: string) =>
    [...ui.host.querySelectorAll('button')].find((node) => node.textContent === text);
  return {
    ui,
    sites,
    start,
    render,
    button,
    onVisitIssuer,
    update: (next: Partial<typeof contract>) => {
      contract = { ...contract, ...next };
    },
  };
}

it('offers Efim’s one-way route and records which job the captain lost', async () => {
  const { ui, sites, start, render, button, update } = wolfDecisionJournal();
  const route = 'В Северный Двор по тропе Ефима →';
  const spared = { outcome: 'PACK_SPARED_AND_EXPOSED' as const, findings: [] };
  sites.add('severny-dvor');
  update({ whoseWolves: spared });
  await render(0, false, 'tikhaya-gat');
  expect(ui.host.textContent).not.toMatch(/ивовые прутья|Волков ему жалко/);
  expect(button(route)).toBeUndefined();
  const guide = { ...spared, guideAvailable: true };
  update({ yourRole: 'OWNER', whoseWolves: { ...guide, issuerRefusalPending: true } });
  await render(1);
  expect(ui.host.textContent).toContain('Следующее поручение он вам не даст');
  expect(button(route)).toBeUndefined();
  update({ whoseWolves: { ...guide, deniedOfferInstanceId: 'ci.m1.mill-worker.01' } });
  await render(2, false, 'tikhaya-gat');
  expect(ui.host.textContent).toContain('отказал вам в поручении «Когда молчит мельница»');
  expect(ui.host.textContent).not.toContain('Следующее поручение');
  expect(start).not.toHaveBeenCalled();
  await act(async () => button(route)!.click());
  expect(start.mock.calls).toEqual([['severny-dvor']]);
  sites.clear();
  await render(3, false, 'tikhaya-gat');
  expect(button(route)).toBeUndefined();
});

it('links the paid wolf hunt to Frol only after the bell and while the raid offer is open', async () => {
  const { ui, sites, start, render, button, onVisitIssuer, update } = wolfDecisionJournal();
  await render(0);
  expect(button('Выступить · Тихая Гать →')).toBeDefined();
  expect(ui.host.textContent).not.toContain('Ефима');
  update({
    encounterId: 'wolves',
    knownState: 'SETTLED',
    whoseWolves: { findings: [], outcome: 'PACK_KILLED' },
  });
  await render(1, true);
  expect(ui.host.textContent).not.toMatch(/овец было две|колокол|к Фролу/);
  update({ rewardReceived: true });
  await render(2);
  expect(ui.host.textContent).toContain('А овец было две.');
  expect(ui.host.textContent).not.toContain('следы подкованных сапог');
  update({
    whoseWolves: { findings: [], outcome: 'PACK_KILLED', raidAtTick: '8052' },
  });
  await render(3, true);
  expect(start).not.toHaveBeenCalled();
  await act(async () => button('В Тихую Гать к Фролу →')!.click());
  expect(start.mock.calls).toEqual([['tikhaya-gat']]);
  sites.clear();
  await render(4, true);
  expect(button('В Тихую Гать к Фролу →')).toBeUndefined();
  await render(5, true, 'tikhaya-gat');
  await act(async () => button('К Фролу в трактир →')!.click());
  expect(onVisitIssuer.mock.calls).toEqual([['tikhaya-gat', 'inn', 'ci.m1.raid-camp.01']]);
  await render(6, false, 'tikhaya-gat');
  expect(ui.host.textContent).toContain('следы подкованных сапог');
  expect(ui.host.textContent).not.toContain('Фрол');
});
