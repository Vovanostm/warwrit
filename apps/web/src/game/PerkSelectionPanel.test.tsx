// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORLD_EXPECTED_COMPANY_ID_HEADER, type CompanySummaryDto } from '@warwrit/protocol';
import { PerkSelectionPanel } from './PerkSelectionPanel.js';

const summary: CompanySummaryDto = {
  companyId: 'company-a',
  revision: '17',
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
      perkChoices: [
        {
          perkId: 'blades-25-a',
          skillId: 'blades',
          milestone: 25,
          effect: { attribute: 'accuracy', value: 3 },
        },
        {
          perkId: 'blades-25-b',
          skillId: 'blades',
          milestone: 25,
          effect: { attribute: 'initiative', value: 3 },
        },
      ],
    },
  ],
};

function response(status: number, value: unknown): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => value } as Response;
}

describe('first perk selection', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;
  afterEach(async () => {
    if (root) await act(async () => root?.unmount());
    root = undefined;
    container?.remove();
    container = undefined;
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  function mount(company = summary, onRefresh = vi.fn()) {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    root.render(<PerkSelectionPanel accountId="owner" company={company} onRefresh={onRefresh} />);
    return onRefresh;
  }

  it('offers the server-supplied choices and sends the explicit selection', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('crypto', Object.assign(Object.create(crypto), { randomUUID: () => 'choose-1' }));
    let body = '';
    let headers: HeadersInit | undefined;
    const onRefresh = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        body = String(init?.body);
        headers = init?.headers;
        const command = JSON.parse(body) as { commandId: string };
        return response(200, { commandId: command.commandId, ok: true, publicRevision: '18' });
      }),
    );
    await act(async () => {
      mount(summary, onRefresh);
    });
    expect(container?.querySelector('.perk-selection-choice strong')?.textContent).toBe('Мора');
    expect(container?.textContent).toContain('только с клинком в руках');
    expect(
      [...container!.querySelectorAll('button')].map((button) => button.textContent?.trim()),
    ).toEqual(['Точность +3', 'Инициатива +3']);
    await act(async () => {
      [...container!.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Точность +3')!
        .click();
      await Promise.resolve();
    });
    expect(JSON.parse(body)).toEqual({
      schemaVersion: 2,
      commandId: 'choose-1',
      expectedPublicRevision: '17',
      type: 'ChoosePerk',
      payload: { characterId: 'mora', perkId: 'blades-25-a', milestone: 25 },
    });
    expect((headers as Record<string, string>)[WORLD_EXPECTED_COMPANY_ID_HEADER]).toBe('company-a');
    expect(onRefresh).toHaveBeenCalled();
  });

  it('persists and retries the exact unknown selection', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
      'crypto',
      Object.assign(Object.create(crypto), { randomUUID: () => 'choose-lost' }),
    );
    const bodies: string[] = [];
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = String(init?.body);
        expect(
          JSON.parse(sessionStorage.getItem('warwrit:perk-selection:v1:owner:company-a') ?? 'null')
            .body,
        ).toBe(body);
        bodies.push(body);
        calls += 1;
        if (calls === 1) throw new Error('reply lost');
        const command = JSON.parse(body) as { commandId: string };
        return response(200, { commandId: command.commandId, ok: true, publicRevision: '18' });
      }),
    );
    await act(async () => {
      mount();
    });
    await act(async () => {
      [...container!.querySelectorAll('button')][1]!.click();
      await Promise.resolve();
    });
    expect(container?.textContent).toContain('Не удалось узнать, сохранился ли выбор.');
    await act(async () => root?.unmount());
    root = undefined;
    await act(async () => {
      mount();
    });
    await act(async () => {
      [...container!.querySelectorAll('button')]
        .find((button) => button.textContent?.includes('Повторить'))!
        .click();
      await Promise.resolve();
    });
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toBe(bodies[0]);
    expect(sessionStorage.getItem('warwrit:perk-selection:v1:owner:company-a')).toBeNull();
  });

  it('shows the pair of an order with its price and counter, and keeps closed options off the tree', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const { showModal, close } = HTMLDialogElement.prototype;
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    try {
      const perk = (perkId: string, milestone: 5 | 15, attribute: string, value: number) => ({
        perkId,
        milestone,
        skillId: 'polearms',
        effect: { attribute, value },
      });
      const thrust = perk('v4-polearms-5-reach-thrust', 5, 'reach-thrust', 1);
      const accuracy = perk('v4-polearms-5-accuracy', 5, 'accuracy', 5);
      const retired = perk('v2-polearms-5-b', 5, 'maxStamina', 6);
      const base = {
        ...summary.characters[0]!,
        skills: [{ skillId: 'polearms', level: 5 }],
      };
      const company: CompanySummaryDto = {
        ...summary,
        perkCatalogue: [thrust, accuracy, retired],
        characters: [
          { ...base, perkChoices: [thrust, accuracy], closedPerkIds: [retired.perkId] },
          {
            ...base,
            characterId: 'miron',
            name: 'Мирон',
            perkIds: [retired.perkId],
            perkChoices: [],
            closedPerkIds: [thrust.perkId, accuracy.perkId],
          },
        ],
      };
      container = document.createElement('div');
      document.body.append(container);
      root = createRoot(container);
      const open = (id: string) =>
        act(async () =>
          root!.render(
            <PerkSelectionPanel
              accountId="owner"
              company={company}
              developing={id}
              onDevelop={vi.fn()}
              onRefresh={vi.fn()}
            />,
          ),
        );
      const options = () =>
        [...container!.querySelectorAll('.perk-option b')].map((option) => option.textContent);
      await open('mora');
      expect(options()).toEqual(['Дальний укол', 'Укол в цель']);
      const detail = container.querySelector('.development-detail')!;
      expect(detail.textContent).toContain('4 ОД · 20 сил');
      expect(detail.textContent).toContain('Врага вплотную так не уколоть.');
      expect(detail.textContent).toContain('Можно взять одно из двух.');
      expect(container.textContent).not.toContain('Запас сил');
      await open('miron');
      expect(options()).toEqual(['✓ К бою']);
      expect(container.querySelector('.perk-confirm')).toBeNull();
      expect(container.textContent).not.toMatch(/v[24]-|reach-thrust|maxStamina/u);
      await act(async () => root?.unmount());
      root = undefined;
    } finally {
      HTMLDialogElement.prototype.showModal = showModal;
      HTMLDialogElement.prototype.close = close;
    }
  });

  it('suggests a usable first order per fighter until the player inspects one for comparison', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const previousShow = HTMLDialogElement.prototype.showModal;
    const previousClose = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    try {
      const orders = ['shield-brace', 'reach-thrust'].map((attribute) => ({
        skillId: 'defense',
        milestone: 3 as const,
        effect: { attribute, value: 1 },
        perkId: 'v3-technique-' + attribute,
      }));
      const common = { ...summary.characters[0]!, perkChoices: orders };
      const company = {
        ...summary,
        founderId: 'founder',
        perkCatalogue: orders,
        characters: [
          {
            ...common,
            sex: 'female',
            appearance: 'W04F' as const,
            nicknameTextKey: 'nickname.resilient',
          },
          { ...common, characterId: 'founder', name: 'Борис', sex: 'male' },
        ],
      };
      const items = ['spear', 'sword', 'shield'].map((definitionId, index) => {
        const owner = index === 0 ? 'mora' : 'founder';
        return {
          definitionId,
          itemId: definitionId,
          quantity: 1,
          currentCondition: 10,
          maximumCondition: 10,
          equippedBy: owner,
          carrierCharacterId: owner,
          slot: index === 2 ? ('OFF_HAND' as const) : ('MAIN_HAND' as const),
        };
      });
      const holdings = {
        items,
        people: [
          {
            characterId: 'mora',
            fallen: false,
            currentHealth: 54,
            currentMorale: 0,
            maximumHealth: 100,
            currentStamina: 94,
            maximumStamina: 100,
            conditions: ['minor-field-wound', 'minor-field-wound'],
          },
        ],
        wallets: [],
        cashQ: '0',
        wagesDueQ: '0',
        wagesOwedQ: '0',
        fieldCamp: false,
      };
      container = document.createElement('div');
      document.body.append(container);
      root = createRoot(container);
      const render = (id: string) =>
        act(async () =>
          root!.render(
            <PerkSelectionPanel
              company={company}
              accountId="owner"
              developing={id}
              onDevelop={vi.fn()}
              holdings={holdings}
              onRefresh={vi.fn()}
            />,
          ),
        );
      const choice = () => container!.querySelector('.perk-confirm')?.textContent;
      const sheet = () => container!.querySelector('.development-fighter')!.textContent;
      await render('mora');
      expect(sheet()).toContain('«Живучая»');
      expect(sheet()).toContain('54/100');
      expect(sheet()).toContain('Мораль 0');
      expect(container.textContent).toContain('В панике боец не сможет применить приём.');
      expect(sheet()).toContain('Лёгкая рана × 2');
      expect(container.querySelector('nav button')?.getAttribute('aria-label')).toBe(
        'Мора · «Живучая» · Доступен выбор',
      );
      expect(choice()).toContain('Дальний укол');
      expect(container.querySelector('.development-art image')?.getAttribute('href')).toContain(
        'female-spear-v1.webp',
      );
      expect(
        Array.from(container.querySelectorAll('nav .battle-portrait'), (node) =>
          node.getAttribute('data-art'),
        ),
      ).toEqual(['W04F', 'W01']);
      await render('founder');
      expect(sheet()).not.toContain('Живучая');
      expect(sheet()).not.toContain('рана');
      expect(sheet()).toContain('Здоровье—');
      expect(choice()).toContain('Упор щитом');
      expect(container.querySelector('.development-art image')?.getAttribute('href')).toContain(
        'ink-fighters-2026-10-27/sword.webp',
      );
      await act(async () =>
        container!.querySelector<HTMLButtonElement>('[aria-label^="Упор щитом ·"]')!.click(),
      );
      await render('mora');
      expect(choice()).toContain('Упор щитом');
      expect(container.textContent).toContain('Сейчас оружие не подходит');
    } finally {
      await act(async () => root?.unmount());
      root = undefined;
      HTMLDialogElement.prototype.showModal = previousShow;
      HTMLDialogElement.prototype.close = previousClose;
    }
  });

  it('inspects future perks without spending and retries an early choice with its original milestone', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
      'crypto',
      Object.assign(Object.create(crypto), { randomUUID: () => 'early-choice' }),
    );
    const showModal = vi.fn();
    const close = vi.fn();
    const previousShow = HTMLDialogElement.prototype.showModal;
    const previousClose = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
    try {
      const calls: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => {
          calls.push(String(init.body));
          throw new Error('offline');
        }),
      );
      const pair = [
        {
          skillId: 'polearms',
          milestone: 10,
          perkId: 'v2-polearms-10-a',
          condition: 'intact',
          effect: { attribute: 'defense', value: 2 },
        },
        {
          skillId: 'polearms',
          milestone: 10,
          perkId: 'v2-polearms-10-b',
          condition: 'exposed',
          effect: { attribute: 'initiative', value: 6 },
        },
      ] as const;
      const onDevelop = vi.fn();
      const company = {
        ...summary,
        perkCatalogue: [...pair, ...summary.characters[0]!.perkChoices!],
        characters: [
          {
            ...summary.characters[0]!,
            skills: [{ skillId: 'polearms', level: 10 }],
            perkChoices: pair,
          },
          {
            ...summary.characters[0]!,
            characterId: 'miron',
            name: 'Мирон',
            appearance: 'W17' as const,
            perkChoices: [],
          },
        ],
      };
      const present = () => {
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
        root.render(
          <PerkSelectionPanel
            accountId="owner"
            company={company}
            developing="mora"
            onDevelop={onDevelop}
            onRefresh={vi.fn()}
          />,
        );
      };
      await act(async () => present());
      expect(showModal).toHaveBeenCalled();
      const click = async (selector: string) =>
        act(async () => container!.querySelector<HTMLButtonElement>(selector)!.click());
      const active = container!.querySelector('nav button[aria-pressed="true"]')!;
      expect(active.textContent).toBe('Мора◆');
      expect(active.querySelector('.battle-portrait')).toBeNull();
      await click('nav button[aria-pressed="false"] .battle-portrait[data-art="W17"]');
      expect(onDevelop).toHaveBeenCalledWith('miron');
      await click('[aria-label^="Клинки · 25"]');
      expect(container!.querySelector('.perk-confirm')).toBeNull();
      await click('[aria-label^="Древковое оружие · 10 · Инициатива"]');
      expect(calls).toHaveLength(0);
      expect(container!.textContent).toContain('Если к началу боя доспех повреждён или его нет.');
      expect(container!.textContent).toContain('Сменить его нельзя');
      await click('.perk-confirm');
      expect(JSON.parse(calls[0]!)).toMatchObject({
        payload: { characterId: 'mora', perkId: 'v2-polearms-10-b', milestone: 10 },
      });
      await act(async () => root?.unmount());
      container?.remove();
      await act(async () => present());
      await click('.perk-selection-pending button');
      expect(calls).toEqual([calls[0], calls[0]]);
      await act(async () => root?.unmount());
      root = undefined;
    } finally {
      HTMLDialogElement.prototype.showModal = previousShow;
      HTMLDialogElement.prototype.close = previousClose;
    }
  });

  it('keeps historical summaries without choice fields readable', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const oldSummary: CompanySummaryDto = {
      ...summary,
      characters: summary.characters.map(({ perkChoices: _choices, ...character }) => character),
    };
    await act(async () => {
      mount(oldSummary);
    });
    expect(container?.querySelector('.perk-selection-panel')).toBeNull();
  });
});
