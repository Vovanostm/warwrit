// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrdinaryContractBoardDto, OrdinaryContractCommandDto } from '@warwrit/protocol';
import { ContractBoard } from './ContractBoard.js';
import {
  ordinaryContractAttemptStorageKey,
  writeOrdinaryContractAttempt,
} from './ordinary-contract-attempt-storage.js';

const scope = { accountId: 'account-a', companyId: 'company-a' };
const commandId = '11111111-1111-4111-8111-111111111111';
const board: OrdinaryContractBoardDto = {
  schemaVersion: 1,
  contracts: [
    {
      instanceId: 'ci.m1.road-tracks.01',
      template: 'INVESTIGATE',
      issuerRoleId: 'village-provisioner',
      issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
      rewardQ: '40000000',
      revision: '1',
      yourRole: 'OWNER',
      helperSlot: 'AVAILABLE',
      state: 'ACTIVE',
      completedByYou: false,
      canAccept: false,
      canHelp: false,
      canWithdraw: true,
      canReturnCargo: false,
      yourCustody: [],
      yourCargo: [],
      steps: [
        {
          stepId: 'inspect-bank',
          action: 'INSPECT',
          location: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
          doneByYou: false,
          blocker: null,
          completes: false,
        },
      ],
    },
  ],
};

function jsonResponse(status: number, value: unknown): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => value } as Response;
}

function renderBoard(
  root: Root,
  attemptScope = scope,
  companyRunEnded = false,
  siteId = 'bereznyak',
) {
  root.render(
    createElement(ContractBoard, {
      scope: attemptScope,
      companyRunEnded,
      siteId,
      refreshKey: 0,
      visit: null,
      canVisit: true,
      onVisitIssuer: () => undefined,
      onJournal: () => undefined,
      onUnauthorized: () => undefined,
      onSettlement: () => undefined,
    }),
  );
}

describe('ordinary contract command recovery', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = undefined;
    container?.remove();
    container = undefined;
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('retains the next local pickup after withdrawal with one traveller', async () => {
    const base = board.contracts[0]!;
    const held = {
      ...base,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      template: 'RESCUE',
      issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      yourRole: 'NONE',
      yourCustody: ['person.luka.01'],
      canWithdraw: false,
      steps: [
        {
          ...base.steps[0]!,
          action: 'SEARCH',
          stepId: 'pick-up-nastya',
          location: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
        },
      ],
    } satisfies OrdinaryContractBoardDto['contracts'][number];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(200, { ...board, contracts: [held] })),
    );
    container = document.createElement('div');
    root = createRoot(container);
    await act(async () => renderBoard(root!, scope, false, 'kamenny-brod'));
    expect(container.textContent).toContain('С отрядом: Лука');
    expect(container.textContent).toContain('Без оплаты');
    expect(container.textContent).toContain('Поднять Настю на носилки');
    expect(container.textContent).not.toContain('Отказаться от поручения');
  });

  it('drops the mill bearing on a failed reread and when the new company lacks the testimony', async () => {
    const active = board.contracts[0]!;
    const visit = {
      ...active.steps[0]!,
      stepId: 'ask-keeper',
      action: 'ASK',
      doneByYou: true,
    } as const;
    const rescue = {
      ...active,
      instanceId: 'ci.m1.mill-worker.01',
      template: 'RESCUE',
      steps: [visit],
    } satisfies OrdinaryContractBoardDto['contracts'][number];
    const learned = { ...board, contracts: [rescue] };
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse(200, learned))
        .mockResolvedValueOnce(jsonResponse(503, {}))
        .mockResolvedValueOnce(jsonResponse(200, learned))
        .mockResolvedValueOnce(
          jsonResponse(200, {
            ...board,
            contracts: [{ ...rescue, steps: [{ ...visit, doneByYou: false }] }],
          }),
        ),
    );
    const directions = vi.fn();
    const props = {
      siteId: null,
      visit: null,
      canVisit: false,
      onVisitIssuer: vi.fn(),
      onJournal: vi.fn(),
      onUnauthorized: vi.fn(),
      onSettlement: vi.fn(),
      onMillDirections: directions,
    };
    container = document.createElement('div');
    root = createRoot(container);
    const render = (refreshKey: number, companyId = scope.companyId) =>
      act(async () => {
        root!.render(
          <ContractBoard {...props} scope={{ ...scope, companyId }} refreshKey={refreshKey} />,
        );
      });
    await render(0);
    expect(directions).toHaveBeenLastCalledWith(true);
    await render(1);
    expect(directions).toHaveBeenLastCalledWith(false);
    await render(2);
    expect(directions).toHaveBeenLastCalledWith(true);
    await render(3, 'company-b');
    expect(directions).toHaveBeenLastCalledWith(false);
  });

  it.each([true, false])(
    'keeps a withdrawn rescue only for the company that delivered (carrier: %s)',
    async (carrier) => {
      const rescue: OrdinaryContractBoardDto['contracts'][number] = {
        ...board.contracts[0]!,
        instanceId: 'ci.m1.man-by-road.01',
        template: 'RESCUE',
        yourRole: 'NONE',
        state: 'COMPLETED',
        terminalPayout: 'NO_PAYOUT',
        canWithdraw: false,
        steps: [
          {
            ...board.contracts[0]!.steps[0]!,
            action: 'DELIVER',
            stepId: 'arrive-on-foot',
            completes: true,
            doneByYou: carrier,
            blocker: 'NOT_AVAILABLE',
          },
        ],
      };
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => jsonResponse(200, { ...board, contracts: [rescue] })),
      );
      container = document.createElement('div');
      root = createRoot(container);
      await act(async () => renderBoard(root!));
      if (carrier) {
        expect(container.textContent).toContain('выполнен, платы не было');
        expect(container.textContent).toContain('Привести Сидора к Агафье');
        expect(container.querySelector('button')).toBeNull();
      } else {
        expect(container.textContent).toBe('');
      }
    },
  );

  it('points a late visitor to a local offer without exposing the rescue or accepting the job', async () => {
    const offer = {
      ...board.contracts[0]!,
      instanceId: 'ci.m1.two-receipts.01',
      state: 'OFFERED',
      yourRole: 'NONE',
      canAccept: true,
    } as const;
    const contracts = [
      { ...offer, instanceId: 'ci.m1.man-by-road.01', state: 'COMPLETED', canAccept: false },
      { ...offer, instanceId: 'ci.m1.toll-notice.01', canAccept: false },
      offer,
    ];
    const read = vi.fn(async () => jsonResponse(200, { ...board, contracts }));
    vi.stubGlobal('fetch', read);
    container = document.createElement('div');
    root = createRoot(container);
    const open = vi.fn();
    await act(async () =>
      root!.render(
        <ContractBoard
          scope={scope}
          siteId="bereznyak"
          refreshKey={0}
          visit={{ siteId: 'bereznyak', building: 'herbalist' }}
          canVisit
          onVisitIssuer={open}
          onJournal={vi.fn()}
          onUnauthorized={vi.fn()}
          onSettlement={vi.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain('У Агафьи сейчас нет для вас поручений');
    expect(container.textContent).toContain('Чужая расписка');
    expect(container.textContent).not.toMatch(/Сидор|Человек на обочине|Грамота для косарей/);
    await act(async () => container!.querySelector('button')!.click());
    expect(open).toHaveBeenCalledWith('bereznyak', 'elder', offer.instanceId);
    expect(read).toHaveBeenCalledOnce();
  });

  it('keeps only records and a saved retry when a company ends', async () => {
    const active = board.contracts[0]!;
    const contracts = [
      {
        ...active,
        instanceId: 'ci.m1.missing-herbs.01',
        yourRole: 'NONE',
        state: 'OFFERED',
        canAccept: true,
      },
      { ...active, instanceId: 'ci.m1.cellar-rescue.01' },
      {
        ...active,
        state: 'COMPLETED',
        completedByYou: true,
        steps: [{ ...active.steps[0]!, doneByYou: true }],
      },
    ] satisfies OrdinaryContractBoardDto['contracts'];
    writeOrdinaryContractAttempt(sessionStorage, scope, {
      schemaVersion: 1,
      commandId,
      instanceId: active.instanceId,
      expectedRevision: '1',
      type: 'STEP',
      stepId: 'inspect-bank',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(200, { ...board, contracts })),
    );
    container = document.createElement('div');
    root = createRoot(container);
    await act(async () => renderBoard(root!, scope, true));
    expect([...container.querySelectorAll('article')].map((card) => card.id)).toEqual([
      'contract-card-ci.m1.road-tracks.01',
      'contract-card-ci.m1.cellar-rescue.01',
    ]);
    expect(container.textContent).toContain('выполнен, плату получили вы');
    expect(container.textContent).toContain('Следы уходят к Старой мельнице');
    expect([...container.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
      'Повторить',
    ]);
  });

  it.each([false, true])(
    'pins unresolved replies ahead of work, cargo, offers and history (reply lost: %s)',
    async (lost) => {
      const active = board.contracts[0]!;
      const offer = {
        ...active,
        yourRole: 'NONE',
        state: 'OFFERED',
        instanceId: 'ci.m1.missing-herbs.01',
        canAccept: true,
      } as const;
      const contracts = [
        { ...active, instanceId: 'ci.m1.cellar-rescue.01', state: 'COMPLETED' },
        offer,
        active,
        { ...offer, instanceId: 'ci.m1.dragged-sack.01', yourCargo: ['dragged-sack.01'] },
      ] satisfies OrdinaryContractBoardDto['contracts'];
      if (lost)
        writeOrdinaryContractAttempt(sessionStorage, scope, {
          schemaVersion: 1,
          commandId,
          instanceId: 'ci.m1.cellar-rescue.01',
          expectedRevision: '1',
          type: 'STEP',
          stepId: 'deliver',
        });
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => jsonResponse(200, { ...board, contracts })),
      );
      container = document.createElement('div');
      root = createRoot(container);
      await act(async () => renderBoard(root!));
      const cards = [...container.querySelectorAll('article')];
      if (lost) {
        expect(cards[0]?.id).toBe('contract-card-ci.m1.cellar-rescue.01');
        expect(cards[0]?.querySelector('[role=status] button')?.textContent).toBe('Повторить');
        return;
      }
      expect(cards.map((card) => card.id)).toEqual([
        'contract-card-ci.m1.road-tracks.01',
        'contract-card-ci.m1.dragged-sack.01',
        '',
        'contract-card-ci.m1.cellar-rescue.01',
      ]);
      expect(cards[2]?.textContent).toContain('Поговорить');
    },
  );

  it('writes before send, keeps a lost committed response across reload, then clears the matching receipt', async () => {
    let storedBodyAtPost: string | null = null;
    let firstBody: string | undefined;
    let postCount = 0;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method !== 'POST')
        return postCount === 1 ? jsonResponse(503, {}) : jsonResponse(200, board);
      postCount += 1;
      const body = String(init.body);
      if (postCount === 1) {
        firstBody = body;
        storedBodyAtPost = sessionStorage.getItem(ordinaryContractAttemptStorageKey(scope));
        throw new Error('response lost after server commit');
      }
      expect(body).toBe(firstBody);
      const command = JSON.parse(body) as OrdinaryContractCommandDto;
      return jsonResponse(200, {
        schemaVersion: 1,
        commandId: command.commandId,
        ok: true,
        revision: '2',
        rewardQ: null,
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', { ...crypto, randomUUID: () => commandId });

    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      renderBoard(root!);
      await Promise.resolve();
    });
    const action = container.querySelector<HTMLButtonElement>('.gear-action');
    expect(action).not.toBeNull();
    await act(async () => {
      action!.click();
      await Promise.resolve();
    });
    expect(storedBodyAtPost).not.toBeNull();
    expect(firstBody).toBe(JSON.parse(storedBodyAtPost!).body);
    expect(container.textContent).toContain('результат неизвестен');

    await act(async () => root!.unmount());
    root = createRoot(container);
    await act(async () => {
      renderBoard(root!);
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Повтор');
    expect(container.textContent).toContain('Не удалось обновить поручения');
    const retry = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Повторить'),
    );
    expect(retry).toBeDefined();
    await act(async () => {
      retry!.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(postCount).toBe(2);
    expect(sessionStorage.getItem(ordinaryContractAttemptStorageKey(scope))).toBeNull();
  });

  it('keeps a claim conflict by the offer and ignores a slower pre-claim read', async () => {
    const offer = {
      ...board.contracts[0]!,
      yourRole: 'NONE',
      state: 'OFFERED',
      canAccept: true,
      canWithdraw: false,
    } as const;
    const taken = {
      ...offer,
      revision: '2',
      state: 'ACTIVE',
      canAccept: false,
      canHelp: true,
    } as const;
    const offers = { schemaVersion: 1, contracts: [offer] };
    let releaseSlowRead!: (value: Response) => void;
    let reads = 0;
    let posts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts++;
          const command = JSON.parse(String(init.body)) as OrdinaryContractCommandDto;
          return jsonResponse(409, {
            schemaVersion: 1,
            commandId: command.commandId,
            ok: false,
            code: 'STALE_REVISION',
          });
        }
        reads++;
        if (reads === 1) return jsonResponse(200, offers);
        if (reads === 2)
          return new Promise<Response>((resolve) => {
            releaseSlowRead = resolve;
          });
        if (reads === 3) return jsonResponse(503, {});
        return jsonResponse(200, { schemaVersion: 1, contracts: [taken] });
      }),
    );
    const journal = vi.fn();
    const props = {
      scope,
      siteId: 'bereznyak',
      visit: { siteId: 'bereznyak', building: 'market' as const },
      canVisit: true,
      onVisitIssuer: vi.fn(),
      onJournal: journal,
      onUnauthorized: vi.fn(),
      onSettlement: vi.fn(),
    };
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const render = (refreshKey: number) =>
      act(async () => {
        root!.render(<ContractBoard {...props} refreshKey={refreshKey} />);
      });
    await render(0);
    await render(1);
    const button = (text: string) =>
      [...container!.querySelectorAll('button')].find((item) => item.textContent === text);
    await act(async () => button('Договориться и взять поручение')!.click());
    expect(container.querySelector('.contract-card [role=status]')?.textContent).toContain(
      'Поручение изменилось',
    );
    expect(container.textContent).toContain('Не удалось обновить поручения');
    expect(button('Договориться и взять поручение')?.disabled).toBe(true);
    expect(sessionStorage.getItem(ordinaryContractAttemptStorageKey(scope))).toBeNull();
    await act(async () => button('Обновить поручения')!.click());
    await act(async () => releaseSlowRead(jsonResponse(200, offers)));
    expect(container.textContent).toContain('Поручение уже взял другой отряд');
    expect(button('Договориться и взять поручение')).toBeUndefined();
    expect(button('Предложить помощь')?.disabled).toBe(false);
    await act(async () => button('К журналу отряда')!.click());
    expect(journal).toHaveBeenCalledOnce();
    expect(posts).toBe(1);
  });

  it('does not let a late response from an unmounted scope clear its pending attempt', async () => {
    let resolvePost: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method !== 'POST') return jsonResponse(200, board);
      return await new Promise<Response>((resolve) => {
        resolvePost = resolve;
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', { ...crypto, randomUUID: () => commandId });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      renderBoard(root!);
      await Promise.resolve();
    });
    await act(async () => {
      container!.querySelector<HTMLButtonElement>('.gear-action')!.click();
      await Promise.resolve();
    });
    const key = ordinaryContractAttemptStorageKey(scope);
    const beforeLateResponse = sessionStorage.getItem(key);
    expect(beforeLateResponse).not.toBeNull();
    await act(async () => root!.unmount());
    root = undefined;
    const saved = JSON.parse(beforeLateResponse!) as { body: string };
    const command = JSON.parse(saved.body) as OrdinaryContractCommandDto;
    await act(async () => {
      resolvePost!(
        jsonResponse(200, {
          schemaVersion: 1,
          commandId: command.commandId,
          ok: true,
          revision: '2',
          rewardQ: null,
        }),
      );
      await Promise.resolve();
    });
    expect(sessionStorage.getItem(key)).toBe(beforeLateResponse);
  });
});
