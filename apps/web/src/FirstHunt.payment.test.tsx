// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { FirstHuntReadResponseDto } from '@warwrit/protocol';

import { FirstHunt, firstHuntGuidance } from './FirstHunt.js';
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
  const onVisitIssuer = vi.fn();
  const render = (visit: { siteId: string; building: 'elder'; instanceId: string } | null) =>
    act(async () =>
      root!.render(
        <FirstHunt
          scope={{ accountId: 'owner', companyId: 'company', instanceId }}
          location="bereznyak"
          visit={visit}
          canVisit
          onVisitIssuer={onVisitIssuer}
          onJournal={() => {}}
          onUnauthorized={() => {}}
        />,
      ),
    );
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find((node) => node.textContent === label);

  await render(null);
  expect(button('Поговорить →')).toBeDefined();
  expect(host.querySelector('.contract-lead .contract-reward')?.textContent).toContain('кр.');
  expect(host.querySelector('.lead-detail')?.textContent).toContain('Боевой заказ');
  expect(button('Договориться и взять поручение')).toBeUndefined();
  expect(posts).toEqual([]);
  await act(async () => button('Поговорить →')!.click());
  expect(onVisitIssuer.mock.calls).toEqual([['bereznyak', 'elder', instanceId]]);

  await render({ siteId: 'bereznyak', building: 'elder', instanceId });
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
  expect(host.textContent).not.toContain('Показать шкуру вожака');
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
    await click('Показать шкуру вожака');
    if (loseReply) {
      expect(onRewardPaid).not.toHaveBeenCalled();
      await click('Повторить сохранённый запрос');
      expect(bodies[1]).toBe(bodies[0]);
    }
    expect(onRewardPaid).toHaveBeenCalledOnce();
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
  expect(issuerArt()).toContain('frol-zvonar-v1.png');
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
  expect(rewardArt()?.getAttribute('src')).toContain('beast-claw-v1.png');
  expect(custodyArt()).toBeNull();

  contract = { ...contract, knownState: 'PROOF_HELD', yourProof: heldProof };
  await render(2);
  expect(rewardArt()).toBeNull();
  expect(custodyArt()?.getAttribute('src')).toContain('beast-claw-v1.png');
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
