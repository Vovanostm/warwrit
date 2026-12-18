// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { WorldSurroundingsDto } from '@warwrit/protocol';
import { GameShell } from './GameShell.js';
import type * as SurroundingsModule from './surroundings.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const movement = vi.hoisted(() => ({
  mode: 'STATIONARY_SITE' as string | null,
  revision: '0',
}));
const paintedMap = vi.hoisted(() => ({ enabled: false }));
const surroundingsState = vi.hoisted(() => ({
  stale: false,
  observerSiteId: 'severny-dvor' as string | null,
  observedHostiles: [] as {
    entityId: string;
    siteId: string;
    weaponItemId: string;
    wounded: boolean;
  }[],
}));
vi.mock('./continuous-movement.js', () => ({
  useContinuousMovement: () => ({
    current:
      movement.mode === null
        ? null
        : { mode: movement.mode, plan: null, publicRevision: movement.revision },
    clock: { current: { serverMs: 0, receivedAt: 0 } },
  }),
}));
vi.mock('./MovementTerrain.js', () => ({ MovementTerrain: () => null }));
vi.mock('./WorldAmbience.js', () => ({
  WorldAmbience: ({ siteId }: { siteId: string | null }) => (
    <output data-testid="ambient-site">{siteId}</output>
  ),
}));
vi.mock('./ContinuousMapCanvas.js', () => ({
  ContinuousMapCanvas: ({ onSelectSite }: { onSelectSite: (id: string) => void }) => (
    <button onClick={() => onSelectSite('bereznyak')}>Выбрать Березняк на карте</button>
  ),
}));
vi.mock('./PaintedMapCanvas.js', () => ({
  PaintedMapCanvas: ({ onSelectSite }: { onSelectSite: (id: string) => void }) => (
    <button onClick={() => onSelectSite('bereznyak')}>Выбрать Березняк на карте</button>
  ),
}));
vi.mock('./PlaceScene.js', () => ({
  PlaceScene: ({ name }: { name: string }) => <section aria-label={`Локация: ${name}`} />,
}));
vi.mock('./surroundings.js', async (original) => ({
  ...(await original<typeof SurroundingsModule>()),
  useSurroundings: () => ({
    refresh: () => undefined,
    status: 'ready',
    stale: surroundingsState.stale,
    reading: {
      receivedAt: 0,
      dto: {
        schemaVersion: 1,
        serverTimeMs: '0',
        campaign: { tick: '0', ticksPerDay: '1000', msPerTick: '21600' },
        light: { phase: 'DAY', msIntoPhase: '0', phaseMs: '600000' },
        observerSiteId: surroundingsState.observerSiteId,
        observedCompanies: [],
        observedHostiles: surroundingsState.observedHostiles,
        map: {
          regionVersion: 'test',
          regionName: 'Поречье',
          edges: [],
          ...(paintedMap.enabled ? { cartography: { mapEdition: 'test' } } : { continuous: {} }),
          sites: [
            {
              siteId: 'severny-dvor',
              name: 'Северный Двор',
              kind: 'VILLAGE',
              danger: 'SAFE',
              q: 0,
              r: 0,
            },
            { siteId: 'bereznyak', name: 'Березняк', kind: 'VILLAGE', danger: 'SAFE', q: 1, r: 0 },
            {
              siteId: 'kamenny-brod',
              name: 'Каменный Брод',
              kind: 'VILLAGE',
              danger: 'SAFE',
              q: 2,
              r: 0,
            },
          ],
        },
      } as unknown as WorldSurroundingsDto,
    },
  }),
}));

// These tests exercise UI selection against supplied server projections, not travel simulation.
const props = {
  company: {
    companyId: 'company',
    companyPresentation: { name: 'Test', bannerId: 'broken-company' },
    revision: '0',
    leaderId: null,
    characters: [],
    runStatus: 'ACTIVE',
  },
  world: {
    schemaVersion: 2,
    publicRevision: '0',
    execution: null,
    availableDepartures: [],
    party: { location: 'severny-dvor' },
  },
  holdings: undefined,
  freeMovement: null,
  freeMovementScope: { accountId: 'account', companyId: 'company' },
  placeSlot: () => null,
  onSignOut: () => undefined,
  onRefreshWorld: () => undefined,
  onRefreshCompany: () => undefined,
  companyReadBusy: false,
} as unknown as ComponentProps<typeof GameShell>;

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  movement.mode = 'STATIONARY_SITE';
  movement.revision = '0';
  paintedMap.enabled = false;
  surroundingsState.stale = false;
  surroundingsState.observerSiteId = 'severny-dvor';
  surroundingsState.observedHostiles = [];
  vi.useRealTimers();
});

async function mount(overrides: Partial<ComponentProps<typeof GameShell>> = {}) {
  let currentProps = { ...props, ...overrides };
  const element = document.createElement('div');
  document.body.append(element);
  const root = createRoot(element);
  await act(async () => root.render(<GameShell {...currentProps} />));
  cleanup = () => {
    act(() => root.unmount());
    element.remove();
  };
  return {
    element,
    rerender: async (changes: Partial<ComponentProps<typeof GameShell>>) => {
      currentProps = { ...currentProps, ...changes };
      await act(async () => root.render(<GameShell {...currentProps} />));
    },
    click: async (label: string) => {
      const button = [...element.querySelectorAll('button')].find(
        (node) => node.textContent === label,
      );
      expect(button, label).toBeDefined();
      await act(async () => button!.click());
    },
  };
}

it('keeps gear feedback in the roster and unresolved commands recoverable across tabs', async () => {
  movement.mode = 'MOVING';
  const retry = vi.fn();
  const equip = vi.fn();
  const ui = await mount({
    company: {
      ...props.company,
      characters: [
        {
          characterId: 'leader',
          name: 'Лада',
          nicknameTextKey: null,
          knownStatus: 'AVAILABLE',
          perkIds: [],
        },
      ],
    },
    holdings: {
      cashQ: '0',
      wallets: [],
      people: [],
      fieldCamp: false,
      wagesOwedQ: '0',
      wagesDueQ: '0',
      items: [
        {
          itemId: 'blade',
          definitionId: 'sword',
          quantity: 1,
          currentCondition: 100,
          maximumCondition: 100,
          carrierCharacterId: 'leader',
          equippedBy: null,
          slot: 'MAIN_HAND',
        },
      ],
    },
    onEquip: equip,
    equipMessage: 'Снаряжение не изменилось.',
    onRetryCompanyAction: retry,
  });
  await ui.click('Отряд');
  const roster = ui.element.querySelector('.company-panel');
  expect(roster?.textContent).toContain('остановите отряд');
  expect(roster?.textContent).toContain('Снаряжение не изменилось.');
  await ui.click('взять');
  expect(equip).not.toHaveBeenCalled();
  movement.mode = 'STATIONARY_SITE';
  await ui.rerender({});
  expect(roster?.textContent).not.toContain('остановите отряд');
  await ui.click('взять');
  expect(equip).toHaveBeenCalledWith('leader', expect.objectContaining({ itemId: 'blade' }));
  await ui.click('Место');
  expect(roster?.closest('[hidden]')).not.toBeNull();
  expect(ui.element.querySelector('.game-header')?.textContent).not.toContain('Снаряжение');
  await ui.rerender({
    companyActionPending: true,
    companyActionMessage: 'Ответ на приказ неизвестен.',
  });
  await ui.click('Повторить сохранённый приказ');
  expect(retry).toHaveBeenCalledOnce();
});

it('shows only known live hostile art while the fresh observation matches the visited site', async () => {
  surroundingsState.observerSiteId = 'bereznyak';
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.wolf.bereznyak.leader.01',
      siteId: 'bereznyak',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.wolf.unknown.01',
      siteId: 'bereznyak',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
    {
      entityId: 'world.wolf.bereznyak.06',
      siteId: 'bereznyak',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.raider.bereznyak.01',
      siteId: 'bereznyak',
      weaponItemId: 'sword',
      wounded: true,
    },
  ];
  const ui = await mount({
    initialTab: 'place',
    world: { ...props.world, party: { ...props.world.party!, location: 'bereznyak' } },
  });

  expect(ui.element.querySelectorAll('[data-art="B001"]')).toHaveLength(1);
  expect(ui.element.querySelectorAll('.observed-hostile-art')).toHaveLength(1);
  expect(ui.element.querySelector('.hostiles')?.textContent).toContain('Вожак волчьей стаи');
  expect(ui.element.querySelector('.hostiles')?.textContent).toContain('ранен');

  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.querySelector('.hostiles')).toBeNull();

  surroundingsState.stale = false;
  surroundingsState.observerSiteId = 'severny-dvor';
  await ui.rerender({});
  expect(ui.element.querySelector('.hostiles')).toBeNull();

  surroundingsState.observedHostiles = [
    {
      entityId: 'world.wolf.sheepfold.leader.01',
      siteId: 'severny-dvor',
      weaponItemId: 'wolf-fangs',
      wounded: false,
    },
  ];
  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'severny-dvor' } },
  });
  expect(ui.element.querySelector('[data-art="B001"]')).not.toBeNull();

  surroundingsState.observerSiteId = 'kamenny-brod';
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.beast.old-mill.01',
      siteId: 'kamenny-brod',
      weaponItemId: 'beast-claws',
      wounded: true,
    },
  ];
  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'kamenny-brod' } },
  });
  expect(ui.element.querySelector('[data-art="B053"]')).not.toBeNull();
  expect(ui.element.querySelector('.hostiles')?.textContent).toContain('Огромный зверь');
  expect(ui.element.querySelector('.hostiles')?.textContent).toContain('ранен');
});

it('keeps Place at the actual settlement after a distant map selection', async () => {
  const ui = await mount();
  await ui.click('Выбрать Березняк на карте');
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Путь');
  expect(ui.element.querySelector('[aria-label^="Локация:"]')).toBeNull();
  expect(ui.element.textContent).toContain('Выбрано на карте: Березняк');
  await ui.click('Поручения и услуги');
  expect(ui.element.querySelector('[aria-label^="Локация:"]')?.getAttribute('aria-label')).toBe(
    'Локация: Северный Двор',
  );
  expect(ui.element.querySelector('.place-panel h2')?.textContent).toBe('Северный Двор');
});

it('keeps the battle recovery action above a contract awaiting its active battle', async () => {
  const onRetry = vi.fn();
  const ui = await mount({
    initialTab: 'place',
    placeSlot: () => <p>Бой идёт</p>,
    battleSlot: (
      <section aria-label="Активное сражение">
        <p role="status">Не удалось восстановить бой</p>
        <button type="button" onClick={onRetry}>
          Повторить проверку боя
        </button>
      </section>
    ),
  });
  const header = ui.element.querySelector('.game-header');
  const recovery = header?.querySelector('[aria-label="Активное сражение"]');
  expect(recovery?.textContent).toContain('Не удалось восстановить бой');
  expect(ui.element.querySelector('#place-contracts')?.textContent).toContain('Бой идёт');
  await ui.click('Повторить проверку боя');
  expect(onRetry).toHaveBeenCalledOnce();
});

it.each([
  ['STATIONARY_TERRAIN', 'Здания и услуги доступны после прибытия'],
  [null, 'Сверяем положение отряда'],
])('does not open a remembered settlement with movement mode %s', async (mode, message) => {
  movement.mode = mode;
  const ui = await mount();
  await ui.click('Выбрать Березняк на карте');
  expect(ui.element.textContent).not.toContain('Поручения и услуги');
  await ui.click('Место');
  expect(ui.element.querySelector('[aria-label^="Локация:"]')).toBeNull();
  expect(ui.element.querySelector('.place-panel')?.textContent).toContain(message!);
});

it.each([false, true])('keeps Place closed until arrival agrees (painted=%s)', async (painted) => {
  paintedMap.enabled = painted;
  vi.useFakeTimers();
  movement.revision = '1';
  const onRefreshWorld = vi.fn();
  const placeSlot = vi.fn(
    (_context: Parameters<ComponentProps<typeof GameShell>['placeSlot']>[0]) => null,
  );
  const ui = await mount({ onRefreshWorld, placeSlot });
  await ui.click('Место');
  expect(ui.element.querySelector('[aria-label^="Локация:"]')).toBeNull();
  expect(ui.element.querySelector('.place-panel')?.textContent).toContain('Сверяем положение');
  expect(ui.element.querySelector('[data-testid="ambient-site"]')?.textContent).toBe('');
  expect(placeSlot.mock.calls.at(-1)?.[0].canVisit).toBe(false);
  expect(onRefreshWorld).toHaveBeenCalledTimes(1);
  await act(async () => {
    vi.advanceTimersByTime(15_000);
  });
  expect(onRefreshWorld).toHaveBeenCalledTimes(2);
  await ui.rerender({
    world: {
      ...props.world,
      publicRevision: '1',
      party: { ...props.world.party!, location: 'bereznyak' },
    },
  });
  expect(ui.element.querySelector('[aria-label^="Локация:"]')?.getAttribute('aria-label')).toBe(
    'Локация: Березняк',
  );
  expect(ui.element.querySelector('[data-testid="ambient-site"]')?.textContent).toBe('bereznyak');
  expect(placeSlot.mock.calls.at(-1)?.[0].canVisit).toBe(true);
  await act(async () => {
    vi.advanceTimersByTime(15_000);
  });
  expect(onRefreshWorld).toHaveBeenCalledTimes(2);
});
