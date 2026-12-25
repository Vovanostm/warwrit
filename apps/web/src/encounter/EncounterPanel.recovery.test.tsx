// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  EncounterCommandDto,
  EncounterCommandResponse,
  EncounterControlGrantDto,
  EncounterPublicProjectionDto,
} from '@warwrit/protocol';

const harness = vi.hoisted(() => ({
  observers: [] as Array<Record<string, (...args: never[]) => void>>,
  selectHex: undefined as ((hex: { q: number; r: number }) => void) | undefined,
  selectUnit: undefined as ((unitId: string) => void) | undefined,
  approachHex: undefined as { q: number; r: number } | undefined,
  afterBrace: undefined as { actionPoints: number; stamina: number } | undefined,
  stop: vi.fn(),
}));

vi.mock('./connection.js', () => ({
  startEncounterConnection: ({
    observer,
  }: {
    observer: Record<string, (...args: never[]) => void>;
  }) => {
    harness.observers.push(observer);
    return harness.stop;
  },
}));

vi.mock('../combat-lab/BattleView.js', () => ({
  BattleView: ({
    children,
    view,
    statusNotice,
    guideNotice,
    terminalNotice,
    onContinue,
    onSelectUnit,
    onSelectHex,
    approachHex,
  }: {
    children?: ReactNode;
    view?: { afterBrace?: { actionPoints: number; stamina: number } };
    statusNotice?: ReactNode;
    guideNotice?: ReactNode;
    terminalNotice?: ReactNode;
    onContinue?: () => void;
    onSelectHex?: (hex: { q: number; r: number }) => void;
    onSelectUnit?: (unitId: string) => void;
    approachHex?: { q: number; r: number };
  }) => {
    harness.selectUnit = onSelectUnit;
    harness.selectHex = onSelectHex;
    harness.approachHex = approachHex;
    harness.afterBrace = view?.afterBrace;
    return (
      <>
        {children}
        {statusNotice}
        {guideNotice}
        {terminalNotice}
        {onContinue && <button onClick={onContinue}>Continue</button>}
      </>
    );
  },
}));

import { EncounterPanel } from '../EncounterPanel.js';
import { encounterCommandAttemptStorageKey } from './command-attempt-storage.js';

const scope = { accountId: 'account-a', companyId: 'company-a' };
const guideKey = 'warwrit:first-order-guide:v1:account-a:company-a';
const encounterId = '11111111-1111-4111-8111-111111111111';
const projection: EncounterPublicProjectionDto = {
  version: 1,
  encounterId,
  revision: 4,
  status: 'active',
  round: 2,
  activationId: 'activation-a',
  actorUnitId: 'fighter-a',
  deadlineAt: null,
  units: [
    {
      id: 'fighter-a',
      sideId: 'company-a',
      q: 0,
      r: 0,
      health: 10,
      status: 'active',
    },
  ],
};
const projectionWithTarget: EncounterPublicProjectionDto = {
  ...projection,
  units: [
    ...projection.units,
    {
      id: 'enemy-a',
      sideId: 'raiders',
      q: 1,
      r: 0,
      health: 8,
      status: 'active',
    },
  ],
};
const grant: EncounterControlGrantDto = {
  version: 1,
  encounterId,
  revision: 4,
  controllableUnitIds: ['fighter-a'],
};

function response(command: EncounterCommandDto): EncounterCommandResponse {
  return {
    version: 1,
    commandId: command.commandId,
    status: 'accepted',
    encounterId: command.encounterId,
    receiptId: 'receipt-a',
    revision: command.expectedRevision + 1,
  };
}

function mount(root: Root) {
  root.render(
    createElement(EncounterPanel, {
      scope,
      onUnauthorized: () => undefined,
    }),
  );
}

async function connectCurrentPanel(
  sender: (command: EncounterCommandDto) => Promise<EncounterCommandResponse>,
  nextProjection = projection,
  nextGrant: EncounterControlGrantDto = grant,
) {
  const observer = harness.observers.at(-1)!;
  await act(async () => {
    observer['onStatus']!('connected' as never);
    observer['onProjection']!(nextProjection as never);
    observer['onControlGrant']!(nextGrant as never);
    observer['onCommandSender']!(sender as never);
  });
}

describe('EncounterPanel command recovery', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = undefined;
    container?.remove();
    container = undefined;
    sessionStorage.clear();
    localStorage.clear();
    harness.observers.length = 0;
    harness.selectUnit = undefined;
    harness.selectHex = undefined;
    harness.approachHex = undefined;
    harness.afterBrace = undefined;
    harness.stop.mockClear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('retries resume in the same room and waits for the next manual grant before offering orders', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ version: 1, encounterId, afterEpoch: 6 }));
    vi.stubGlobal('fetch', fetcher);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn();
    await connectCurrentPanel(sender, projection, {
      ...grant,
      selfAfk: true,
      resumeRequestedAfterEpoch: null,
    });
    const resume = () => container!.querySelector<HTMLButtonElement>('.encounter-afk button');
    await act(async () => resume()!.click());
    expect(container.textContent).toContain('Не удалось вернуть управление');
    await act(async () => resume()!.click());
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(resume()).toBeNull();
    expect(container.textContent).toContain('следующий ход вашего бойца');
    expect(container.querySelector('.combat-lab-controls')).toBeNull();
    expect(harness.observers).toHaveLength(1);
    await connectCurrentPanel(
      sender,
      { ...projection, revision: 5, activationId: 'next' },
      { ...grant, revision: 5, selfAfk: false },
    );
    expect(container.querySelector('.encounter-afk')).toBeNull();
    expect(container.querySelector('.combat-lab-controls')).not.toBeNull();
    expect(sender).not.toHaveBeenCalled();
  });

  it('does not replace a battle result with a late resume reply', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    let reply!: (value: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      reply = resolve;
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockReturnValueOnce(pending)
        .mockResolvedValue(new Response(null, { status: 404 })),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    await connectCurrentPanel(vi.fn(), projection, { ...grant, selfAfk: true });
    await act(async () =>
      container!.querySelector<HTMLButtonElement>('.encounter-afk button')!.click(),
    );
    expect(container.textContent).toContain('Отправляем запрос');
    await act(async () =>
      harness.observers[0]!['onProjection']!({
        ...projection,
        revision: 5,
        status: 'resolved',
        actorUnitId: null,
        activationId: null,
      } as never),
    );
    await act(async () => reply(Response.json({ version: 1, encounterId, afterEpoch: 6 })));
    expect(harness.observers).toHaveLength(1);
    expect(container.textContent).not.toContain('Вернуться к управлению');
    expect(container.textContent).not.toContain('следующий ход вашего бойца');
  });

  it('waits for the first leadership read and retries before offering a return', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    let release!: (response: Response) => void;
    const first = new Promise<Response>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockReturnValueOnce(first)
        .mockResolvedValue(new Response(null, { status: 404 })),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root!.render(
        createElement(EncounterPanel, {
          scope,
          onUnauthorized: vi.fn(),
          onReturn: vi.fn(),
        }),
      ),
    );
    await connectCurrentPanel(vi.fn(), {
      ...projection,
      status: 'resolved',
      actorUnitId: null,
      activationId: null,
    });
    expect(container.textContent).toContain('Проверяем состав');
    expect(container.textContent).not.toContain('Continue');
    await act(async () => release(new Response(null, { status: 503 })));
    expect(container.textContent).toContain('Пробуем снова');
    expect(container.textContent).not.toContain('Continue');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(container.textContent).toContain('Continue');
  });

  it('sends a private equipped shield technique to the acting fighter', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const turn = { activationId: 'activation-a', actorId: 'fighter-a' };
    await connectCurrentPanel(sender, projection, {
      ...grant,
      actorActions: { ...turn, permittedIntents: ['wait', 'defend', 'use-skill'] },
      tactical: {
        ...turn,
        actionPoints: 4,
        stamina: 60,
        attacks: [],
        moves: [],
        techniques: [
          {
            skillId: 'armor-pressure',
            actionPointCost: 4,
            staminaCost: 22,
            refusal: 'NO_TARGET',
            targets: [],
          },
          {
            skillId: 'shield-brace',
            actionPointCost: 2,
            staminaCost: 12,
            targets: [{ targetId: 'fighter-a' }],
          },
        ],
      },
    });
    const button = container.querySelector<HTMLButtonElement>('[aria-label^="Упор щитом"]');
    expect(button?.getAttribute('aria-disabled')).toBe('false');
    const pressure = container.querySelector<HTMLButtonElement>('[aria-label^="Удар по броне"]')!;
    expect(pressure.getAttribute('aria-label')).toContain('На соседних клетках нет врага.');
    await act(async () => pressure.click());
    expect(sender).not.toHaveBeenCalled();
    await act(async () => button!.click());
    expect(sender).toHaveBeenCalledWith(
      expect.objectContaining({
        ...turn,
        version: 2,
        intent: { type: 'use-skill', skillId: 'shield-brace', targetId: 'fighter-a' },
      }),
    );
  });

  it('shows only the current legal self-brace budget before a move', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const turn = { activationId: 'activation-a', actorId: 'fighter-a' };
    const technique = {
      skillId: 'shield-brace' as const,
      actionPointCost: 2,
      staminaCost: 12,
      targets: [{ targetId: 'fighter-a' }],
    };
    const tactical = {
      ...turn,
      actionPoints: 4,
      stamina: 60,
      attacks: [],
      moves: [],
      techniques: [technique],
    };
    const legalGrant: EncounterControlGrantDto = {
      ...grant,
      actorActions: { ...turn, permittedIntents: ['move', 'use-skill'] },
      tactical,
    };
    await connectCurrentPanel(sender, projectionWithTarget, legalGrant);
    expect(harness.afterBrace).toEqual({ actionPoints: 2, stamina: 48 });
    const unavailable: EncounterControlGrantDto[] = [
      { ...legalGrant, actorActions: { ...turn, permittedIntents: ['move'] } },
      { ...legalGrant, actorActions: { ...turn, permittedIntents: ['use-skill'] } },
      { ...legalGrant, tactical: { ...tactical, techniques: [{ ...technique, targets: [] }] } },
      {
        ...legalGrant,
        tactical: { ...tactical, techniques: [{ ...technique, skillId: 'rally' }] },
      },
      { ...legalGrant, revision: 3 },
      { ...legalGrant, selfAfk: true },
      { ...legalGrant, tactical: { ...tactical, activationId: 'old' } },
      {
        ...legalGrant,
        tactical: {
          ...tactical,
          techniques: [{ ...technique, targets: [{ targetId: 'enemy-a' }] }],
        },
      },
    ];
    for (const invalid of unavailable) {
      await connectCurrentPanel(sender, projectionWithTarget, invalid);
      expect(harness.afterBrace).toBeUndefined();
    }

    await connectCurrentPanel(
      sender,
      {
        ...projectionWithTarget,
        units: projectionWithTarget.units.map((unit) =>
          unit.id === 'fighter-a' ? { ...unit, panicking: true } : unit,
        ),
      },
      legalGrant,
    );
    expect(harness.afterBrace).toBeUndefined();

    await connectCurrentPanel(sender, projectionWithTarget, legalGrant);
    expect(harness.afterBrace).toEqual({ actionPoints: 2, stamina: 48 });
    await act(async () => harness.observers.at(-1)!['onStatus']!('reconnecting' as never));
    expect(harness.afterBrace).toBeUndefined();
    expect(sender).not.toHaveBeenCalled();
  });

  it('offers the granted flee order instead of coaching a panicked fighter to wait or pick an exit', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem(
      guideKey,
      JSON.stringify({ version: 1, status: 'active', step: 2, hidden: false }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const turn = { activationId: 'activation-a', actorId: 'fighter-a' };
    const connect = (blocked: boolean) =>
      connectCurrentPanel(
        sender,
        {
          ...projection,
          units: [{ ...projection.units[0]!, panicking: true }],
        },
        {
          ...grant,
          actorActions: { ...turn, permittedIntents: ['wait', 'flee'] },
          tactical: {
            ...turn,
            actionPoints: 4,
            stamina: 60,
            attacks: [],
            moves: [],
            ...(blocked && { fleeBlocked: true as const }),
            retreatHexes: [{ q: -1, r: 0 }],
          },
        },
      );
    await connect(false);
    expect(container.textContent).toContain('Боец в панике');
    expect(container.textContent).toContain('Враги могут ударить вслед.');
    expect(container.textContent).not.toMatch(
      /Выберите (цель|клетку)|Клетки отхода|только завершение хода|Нажмите «Завершить ход»/,
    );
    await connect(true);
    expect(container.textContent).toContain('Путь отрезан.');
    expect(container.textContent).not.toContain('Враги могут ударить вслед.');
    const observer = harness.observers.at(-1)!;
    await act(async () => {
      observer['onControlGrant']!(undefined as never);
      observer['onCommandSender']!(undefined as never);
      observer['onStatus']!('reconnecting' as never);
    });
    expect(container.textContent).not.toContain('Путь отрезан.');
    await connect(true);
    const flee = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Бежать',
    );
    await act(async () => flee!.click());
    expect(sender).toHaveBeenCalledWith(
      expect.objectContaining({ ...turn, intent: { type: 'flee' } }),
    );
  });

  it('finishes first-order coaching only after an accepted legal action', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem(
      guideKey,
      JSON.stringify({ version: 1, status: 'active', step: 2, hidden: false }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    await connectCurrentPanel(sender, projection, {
      ...grant,
      actorActions: {
        activationId: 'activation-a',
        actorId: 'fighter-a',
        permittedIntents: ['wait'],
      },
    });
    expect(container.textContent).toContain('Нажмите «Завершить ход»');
    const wait = container.querySelector<HTMLButtonElement>('[aria-label="Завершить ход"]');
    expect(wait?.disabled).toBe(false);
    expect(wait?.dataset['suggested']).toBe('true');
    expect(container.querySelector<HTMLButtonElement>('[aria-label="Защищаться"]')?.disabled).toBe(
      true,
    );
    expect(container.textContent).not.toContain('Переноска и спасение');
    await act(async () => {
      wait!.click();
      await Promise.resolve();
    });
    expect(sender).toHaveBeenCalledWith(expect.objectContaining({ intent: { type: 'wait' } }));
    expect(container.textContent).not.toContain('Продолжить подсказку');
    expect(localStorage.getItem(guideKey)).toContain('complete');
  });

  it('does not advance coaching when a status message displaces the guide', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem(
      guideKey,
      JSON.stringify({ version: 1, status: 'active', step: 0, hidden: false }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    await connectCurrentPanel(sender, projectionWithTarget);
    const observer = harness.observers.at(-1)!;

    await act(async () => observer['onError']!('Сводка временно устарела.' as never));
    expect(container.textContent).not.toContain('ПЕРВЫЙ ХОД');
    act(() => harness.selectUnit?.('fighter-a'));
    expect(localStorage.getItem(guideKey)).toContain('"step":0');

    await act(async () => observer['onProjection']!(projectionWithTarget as never));
    act(() => harness.selectUnit?.('fighter-a'));
    expect(localStorage.getItem(guideKey)).toContain('"step":1');
    await act(async () => observer['onError']!('Сводка временно устарела.' as never));
    act(() => harness.selectUnit?.('enemy-a'));
    expect(localStorage.getItem(guideKey)).toContain('"step":1');
  });

  it('does not complete coaching for an accepted action chosen while the guide is displaced', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem(
      guideKey,
      JSON.stringify({ version: 1, status: 'active', step: 2, hidden: false }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    await connectCurrentPanel(sender, projection, {
      ...grant,
      actorActions: {
        activationId: 'activation-a',
        actorId: 'fighter-a',
        permittedIntents: ['wait'],
      },
    });
    const observer = harness.observers.at(-1)!;
    await act(async () => observer['onError']!('Сводка временно устарела.' as never));
    expect(container.textContent).not.toContain('ПЕРВЫЙ ХОД');
    const wait = container.querySelector<HTMLButtonElement>('[aria-label="Завершить ход"]');
    expect(wait?.disabled).toBe(false);
    await act(async () => {
      wait!.click();
      await Promise.resolve();
    });
    expect(sender).toHaveBeenCalledWith(expect.objectContaining({ intent: { type: 'wait' } }));
    expect(localStorage.getItem(guideKey)).toContain('"step":2');
    expect(localStorage.getItem(guideKey)).not.toContain('complete');
  });

  it('lets a failed battle check rediscover that the company has already left combat', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root!.render(
        createElement(EncounterPanel, {
          scope,
          idleContent: <div>Пока вас не было</div>,
          onUnauthorized: () => undefined,
        }),
      ),
    );
    expect(container.textContent).toBe('');
    await act(async () => harness.observers.at(-1)!['onStatus']!('failed' as never));
    expect(container.textContent).not.toContain('Пока вас не было');
    const retry = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Повторить проверку боя',
    );
    expect(retry).toBeDefined();
    await act(async () => retry!.click());
    expect(harness.stop).toHaveBeenCalledTimes(1);
    expect(harness.observers).toHaveLength(2);
    await act(async () => harness.observers.at(-1)!['onStatus']!('no-active' as never));
    expect(container.textContent).toBe('Пока вас не было');
  });

  it('offers a fresh company read if settlement beats battle recovery', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const reload = vi.fn();
    await act(async () =>
      root!.render(<EncounterPanel scope={scope} onUnauthorized={vi.fn()} onReturn={reload} />),
    );
    expect(container.textContent).not.toContain('Вернуться к отряду');
    await act(async () => harness.observers.at(-1)!['onStatus']!('no-active' as never));
    const back = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Вернуться к отряду',
    );
    expect(back).toBeDefined();
    expect(reload).not.toHaveBeenCalled();
    await act(async () => back!.click());
    expect(reload).toHaveBeenCalledWith();
  });

  it('keeps the absence report and settlement shortcuts out of a reconnecting battle', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const settlementShortcut = vi.fn();
    const Report = vi.fn(() => <div>Пока вас не было</div>);
    await act(async () =>
      root!.render(
        <div onKeyDown={settlementShortcut}>
          <EncounterPanel scope={scope} onUnauthorized={vi.fn()} idleContent={<Report />} />
        </div>,
      ),
    );
    const sender = vi.fn();
    await connectCurrentPanel(sender);
    await act(async () => harness.observers.at(-1)!['onStatus']!('reconnecting' as never));
    const panel = container.querySelector('.encounter-panel--fullscreen')!;
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    panel.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
    expect(settlementShortcut).not.toHaveBeenCalled();
    expect(Report).not.toHaveBeenCalled();
    expect(sender).not.toHaveBeenCalled();
  });

  it('retains and restores a pending command when its accepted response arrives after unmount', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    let resolveFirst: ((value: EncounterCommandResponse) => void) | undefined;
    const firstSender = vi.fn(
      (_command: EncounterCommandDto) =>
        new Promise<EncounterCommandResponse>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    await connectCurrentPanel(firstSender);

    const waitButton = container.querySelector<HTMLButtonElement>('[aria-label="Завершить ход"]');
    expect(waitButton?.disabled).toBe(false);
    await act(async () => waitButton!.click());
    expect(firstSender).toHaveBeenCalledTimes(1);
    const sentCommand = firstSender.mock.calls[0]![0];
    const storageKey = encounterCommandAttemptStorageKey(scope, encounterId);
    const storedBeforeUnmount = sessionStorage.getItem(storageKey);
    expect(storedBeforeUnmount).not.toBeNull();
    expect(container.textContent).not.toContain('полномочие управления устарели');

    await act(async () => root!.unmount());
    root = undefined;
    expect(harness.stop).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFirst!(response(sentCommand));
      await Promise.resolve();
    });
    expect(sessionStorage.getItem(storageKey)).toBe(storedBeforeUnmount);

    harness.observers.length = 0;
    const retrySender = vi.fn(async (command: EncounterCommandDto) => response(command));
    root = createRoot(container);
    await act(async () => mount(root!));
    await act(async () => {
      const observer = harness.observers.at(-1)!;
      observer['onStatus']!('connected' as never);
      observer['onProjection']!(projection as never);
      observer['onControlGrant']!(grant as never);
    });
    expect(
      [...container.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('Повторить команду'),
      )?.disabled,
    ).toBe(true);
    await connectCurrentPanel(retrySender);
    expect(container.textContent).toContain('Повторить команду');
    expect(container.textContent).not.toContain('полномочие управления устарели');
    const retry = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Повторить команду'),
    );
    expect(retry).toBeDefined();
    await act(async () => {
      retry!.click();
      await Promise.resolve();
    });
    expect(retrySender).toHaveBeenCalledWith(sentCommand);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it('offers orders for the chosen enemy or path without silently switching targets', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem(
      guideKey,
      JSON.stringify({ version: 1, status: 'active', step: 2, hidden: false }),
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const exit = { q: -1, r: 0 };
    const damage = { minimum: 2, maximum: 3 };
    const tactical = {
      activationId: 'activation-a',
      actorId: 'fighter-a',
      actionPoints: 4,
      stamina: 80,
      retreatHexes: [exit],
      moves: [
        {
          to: exit,
          path: [exit],
          actionPointCost: 1,
          staminaCost: 4,
          fireDamage: 0,
          reactionCount: 1,
        },
      ],
      attacks: [
        {
          targetId: 'enemy-a',
          hitChance: 60,
          actionPointCost: 3,
          staminaCost: 12,
          damage: { health: damage, armor: damage },
        },
      ],
    };
    await connectCurrentPanel(sender, projectionWithTarget, { ...grant, tactical });
    const button = (label: string) =>
      container!.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const attack = button('Атаковать');
    const move = button('Переместиться');
    expect(move.disabled).toBe(true);
    expect(attack.disabled).toBe(true);
    act(() => harness.selectUnit?.('enemy-a'));
    expect(attack.dataset['suggested']).toBe('true');
    act(() => button('Клетка отхода (-1, 0)').click());
    expect(container.textContent).toContain('ПРИКАЗЫ · Клетка отхода (-1, 0)');
    expect(move.dataset['suggested']).toBe('true');
    expect(attack.disabled).toBe(true);
    act(() => harness.selectHex?.({ q: 8, r: 8 }));
    expect(move.disabled).toBe(true);
    act(() => harness.selectHex?.(exit));
    act(() => harness.selectUnit?.('enemy-a'));
    expect(move.disabled).toBe(true);
    expect(attack.disabled).toBe(false);
    expect(sender).not.toHaveBeenCalled();
    await act(async () => attack.click());
    expect(sender.mock.calls[0]?.[0].intent).toEqual({ type: 'attack', targetId: 'enemy-a' });
    const activationId = 'activation-b';
    await connectCurrentPanel(
      sender,
      { ...projectionWithTarget, activationId },
      { ...grant, tactical: { ...tactical, activationId } },
    );
    expect(button('Атаковать').disabled).toBe(true);
  });

  it('offers the current quoted approach for the inspected enemy and waits for an explicit move', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const approach = { q: -2, r: -1 };
    const tactical = {
      activationId: 'activation-a',
      actorId: 'fighter-a',
      actionPoints: 4,
      stamina: 80,
      moves: [
        {
          to: approach,
          path: [approach],
          actionPointCost: 1,
          staminaCost: 4,
          fireDamage: 0,
          reactionCount: 1,
          attackAffordableAfter: true,
          attackTargetIdsAfter: ['enemy-a'],
        },
      ],
      attacks: [],
    };
    const approachProjection: EncounterPublicProjectionDto = {
      ...projectionWithTarget,
      units: [
        { ...projectionWithTarget.units[0]!, q: -1, r: -2 },
        { ...projectionWithTarget.units[1]!, q: 0, r: -1 },
      ],
    };

    await connectCurrentPanel(sender, approachProjection, { ...grant, tactical });
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toEqual(approach);
    expect(sender).not.toHaveBeenCalled();

    act(() => harness.selectUnit?.('missing-enemy'));
    expect(harness.approachHex).toBeUndefined();
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toEqual(approach);

    const observer = harness.observers.at(-1)!;
    await act(async () => observer['onStatus']!('reconnecting' as never));
    expect(harness.approachHex).toBeUndefined();

    const currentProjection = { ...approachProjection, revision: approachProjection.revision + 1 };
    await connectCurrentPanel(sender, currentProjection, { ...grant, tactical });
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toBeUndefined();

    const currentGrant = { ...grant, revision: currentProjection.revision };
    await connectCurrentPanel(sender, currentProjection, {
      ...currentGrant,
      tactical: {
        ...tactical,
        attacks: [
          {
            targetId: 'enemy-a',
            hitChance: 60,
            actionPointCost: 3,
            staminaCost: 12,
            damage: {
              health: { minimum: 2, maximum: 3 },
              armor: { minimum: 2, maximum: 3 },
            },
          },
        ],
      },
    });
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toBeUndefined();

    await connectCurrentPanel(sender, currentProjection, {
      ...currentGrant,
      controllableUnitIds: [],
      tactical,
    });
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toBeUndefined();

    for (const intent of ['move', 'attack'] as const) {
      await connectCurrentPanel(sender, currentProjection, {
        ...currentGrant,
        actorActions: {
          actorId: tactical.actorId,
          activationId: tactical.activationId,
          permittedIntents: [intent],
        },
        tactical,
      });
      expect(harness.approachHex).toBeUndefined();
    }

    await connectCurrentPanel(sender, currentProjection, { ...currentGrant, tactical });
    act(() => harness.selectUnit?.('enemy-a'));
    expect(harness.approachHex).toEqual(approach);

    await act(async () => harness.selectHex?.(harness.approachHex!));
    expect(harness.approachHex).toBeUndefined();
    expect(sender).not.toHaveBeenCalled();
    await act(async () =>
      container!.querySelector<HTMLButtonElement>('button[aria-label="Переместиться"]')!.click(),
    );
    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender.mock.calls[0]?.[0]).toMatchObject({
      expectedRevision: currentProjection.revision,
      actorId: 'fighter-a',
      intent: { type: 'move', to: approach },
    });
  });

  it('previews a reachable retreat cell before either explicit battle order', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const reachable = { q: -3, r: 0 };
    const alternative = { q: -3, r: 1 };
    const unreachable = { q: -3, r: 2 };
    const tactical = {
      activationId: 'activation-a',
      actorId: 'fighter-a',
      actionPoints: 4,
      stamina: 80,
      moves: [
        { to: { q: 1, r: 0 }, actionPointCost: 1, staminaCost: 3 },
        { to: reachable, actionPointCost: 3, staminaCost: 9 },
        { to: alternative, actionPointCost: 2, staminaCost: 6 },
      ].map((move) => ({ ...move, path: [move.to], fireDamage: 0, reactionCount: 0 })),
      attacks: [],
      retreatHexes: [reachable, alternative, unreachable],
    };
    const tacticalGrant = { ...grant, tactical };
    const button = (label: string) =>
      container!.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const exit = () => button('Клетка отхода (-3, 0)');
    const other = () => button('Клетка отхода (-3, 1)');
    const move = () => button('Переместиться');
    const retreat = () => button('Отступить');

    await connectCurrentPanel(sender, projection, tacticalGrant);
    expect(exit().getAttribute('aria-pressed')).toBe('false');
    expect(exit().textContent).toBe('3 ОД');
    expect(button('Клетка отхода (-3, 2)').disabled).toBe(true);
    await act(async () => button('Клетка отхода (-3, 2)').click());
    await act(async () => other().click());
    expect(other().getAttribute('aria-pressed')).toBe('true');
    expect(
      move().closest('.battle-command')?.querySelector('[aria-label="2 ОД · 6 сил"]'),
    ).not.toBeNull();
    await act(async () => exit().click());
    expect(exit().getAttribute('aria-pressed')).toBe('true');
    expect(other().getAttribute('aria-pressed')).toBe('false');
    expect(move().title).toBe('Клетка отхода (-3, 0)');
    expect(
      move().closest('.battle-command')?.querySelector('[aria-label="3 ОД · 9 сил"]'),
    ).not.toBeNull();
    expect(retreat().disabled).toBe(true);
    expect(sender).not.toHaveBeenCalled();

    const next = { ...projection, revision: projection.revision + 1 };
    await connectCurrentPanel(sender, next, tacticalGrant);
    expect(exit()).toBeNull();
    expect(move()).toBeNull();
    await connectCurrentPanel(sender, next, {
      ...tacticalGrant,
      revision: next.revision,
      tactical: { ...tactical, actorId: 'another-fighter' },
    });
    expect(exit()).toBeNull();
    expect(sender).not.toHaveBeenCalled();

    const current = { ...tacticalGrant, revision: next.revision };
    await connectCurrentPanel(sender, next, current);
    await act(async () => exit().click());
    expect(sender).not.toHaveBeenCalled();
    await act(async () => move().click());
    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender.mock.calls[0]?.[0]).toMatchObject({
      expectedRevision: next.revision,
      actorId: 'fighter-a',
      intent: { type: 'move', to: reachable },
    });
    const arrived = {
      ...next,
      revision: next.revision + 1,
      units: [{ ...next.units[0]!, ...reachable }],
    };
    await connectCurrentPanel(sender, arrived, {
      ...current,
      revision: arrived.revision,
      tactical: { ...tactical, moves: [] },
    });
    expect(retreat().disabled).toBe(false);
    expect(sender).toHaveBeenCalledTimes(1);
    await act(async () => retreat().click());
    expect(sender).toHaveBeenCalledTimes(2);
    expect(sender.mock.calls[1]?.[0]).toMatchObject({
      expectedRevision: arrived.revision,
      intent: { type: 'retreat' },
    });
  });

  it('requires a current owned retreat cell before sending retreat, independently of capability', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => mount(root!));
    const sender = vi.fn(async (command: EncounterCommandDto) => response(command));
    const tacticalGrant = {
      ...grant,
      actorActions: {
        activationId: 'activation-a',
        actorId: 'fighter-a',
        permittedIntents: ['move', 'attack', 'defend', 'wait', 'retreat'] as const,
      },
      tactical: {
        activationId: 'activation-a',
        actorId: 'fighter-a',
        actionPoints: 4,
        stamina: 80,
        moves: [],
        attacks: [],
        retreatHexes: [{ q: -3, r: 0 }],
      },
    };
    await connectCurrentPanel(sender, projection, tacticalGrant);
    const retreat = () => container!.querySelector<HTMLButtonElement>('[aria-label="Отступить"]')!;
    expect(retreat().disabled).toBe(true);
    expect(container.querySelector('[aria-label="Клетки отхода вашей стороны"]')).not.toBeNull();
    const cell = () => container!.querySelector('[aria-label="Клетка отхода (-3, 0)"]');
    expect(cell()?.textContent).toBe('далеко');
    await act(async () => retreat().click());
    expect(sender).not.toHaveBeenCalled();
    await connectCurrentPanel(sender, projection, {
      ...tacticalGrant,
      tactical: { ...tacticalGrant.tactical, retreatHexes: [{ q: 0, r: 0 }] },
    });
    expect(retreat().disabled).toBe(false);

    await connectCurrentPanel(
      sender,
      {
        ...projection,
        units: [{ ...projection.units[0]!, q: -3, r: 0 }],
      },
      tacticalGrant,
    );
    expect(cell()?.textContent).toBe('здесь');
    expect(retreat().disabled).toBe(false);
    await act(async () => retreat().click());
    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender.mock.calls[0]![0].intent).toEqual({ type: 'retreat' });

    await connectCurrentPanel(
      sender,
      {
        ...projection,
        units: [{ ...projection.units[0]!, q: -3, r: 0 }],
      },
      {
        ...tacticalGrant,
        actorActions: {
          ...tacticalGrant.actorActions,
          permittedIntents: ['wait'],
        },
      },
    );
    expect(retreat().disabled).toBe(true);
    await connectCurrentPanel(sender, projection, grant);
    expect(retreat().disabled).toBe(true);
  });

  it('tells the game when it loses a running battle, and only then', async () => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const onLink = vi.fn();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const show = (idleContent?: ReactNode) =>
      act(async () =>
        root!.render(
          createElement(EncounterPanel, {
            scope,
            onUnauthorized: () => undefined,
            onLink,
            ...(idleContent === undefined ? {} : { idleContent }),
          }),
        ),
      );
    const say = (name: string, value: unknown) =>
      act(async () => harness.observers.at(-1)![name]!(value as never));

    // On the map a failed look for a battle says nothing about the player.
    await show(null);
    await say('onStatus', 'failed');
    expect(onLink).not.toHaveBeenCalled();

    await say('onProjection', projection);
    await say('onStatus', 'connected');
    expect(onLink).toHaveBeenLastCalledWith(true);
    await say('onStatus', 'reconnecting');
    expect(onLink).toHaveBeenLastCalledWith(false);
    await say('onProjection', undefined);
    await say('onStatus', 'failed');
    expect(onLink).toHaveBeenLastCalledWith(false);
    await say('onStatus', 'connected');
    expect(onLink).toHaveBeenLastCalledWith(true);

    // A finished battle needs no orders.
    await say('onProjection', { ...projection, status: 'resolved' });
    await say('onStatus', 'failed');
    expect(onLink).toHaveBeenLastCalledWith(true);

    // After a reload in a battle the page has nothing else to show.
    act(() => root!.unmount());
    root = createRoot(container);
    onLink.mockClear();
    await show();
    await say('onStatus', 'failed');
    expect(onLink).toHaveBeenLastCalledWith(false);
  });
});
