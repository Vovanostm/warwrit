// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { OrdinaryContractDto, RoadBandDto, WorldSurroundingsDto } from '@warwrit/protocol';
import { ContractBoard, ContractConversation } from './ContractBoard.js';
import { GameShell } from './GameShell.js';
import type * as SurroundingsModule from './surroundings.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const movement = vi.hoisted(() => ({
  mode: 'STATIONARY_SITE' as string | null,
  guests: 0,
  revision: '0',
  haltedJourney: undefined as { siteId: string; remainingMs: string } | undefined,
  send: vi.fn(),
  unknown: false,
  approach: undefined as
    { siteId: string; mapEdition: string; xFp: number; zFp: number } | undefined,
  scouting: undefined as
    { siteId: string; mapEdition: string; xFp: number; zFp: number } | undefined,
  confirmApproach: vi.fn(),
  cancelApproach: vi.fn(),
  goal: null as { readonly xMicroFp: string; readonly zMicroFp: string } | null,
}));
const paintedMap = vi.hoisted(() => ({
  enabled: false,
  edition: 'test',
  mill: null as 'OBSERVED' | 'CHART' | null,
}));
const surroundingsState = vi.hoisted(() => ({
  loading: false,
  stale: false,
  observedAt: '0',
  requestTime: 0,
  phase: 'DAY' as 'DAY' | 'NIGHT',
  msIntoPhase: '0',
  sightings: [] as NonNullable<WorldSurroundingsDto['roadSightings']>,
  lastRoadSightings: undefined as WorldSurroundingsDto['lastRoadSightings'],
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
    approach: movement.approach,
    scouting: movement.scouting,
    send: movement.send,
    unknown: movement.unknown,
    confirmApproach: movement.confirmApproach,
    cancelApproach: movement.cancelApproach,
    current:
      movement.mode === null
        ? null
        : {
            mode: movement.mode,
            point: { xMicroFp: '0', zMicroFp: '0' },
            movementEpoch: '3',
            haltedJourney: movement.haltedJourney,
            plan: movement.goal
              ? {
                  goal: movement.goal,
                  arrivesAtMs: '999999999',
                  ...(movement.guests && {
                    travelModifiers: { additionalFoodPersons: movement.guests },
                  }),
                }
              : null,
            publicRevision: movement.revision,
          },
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
  PaintedMapCanvas: ({
    onSelectSite,
    questTargets,
  }: {
    onSelectSite: (id: string) => void;
    questTargets: { label: string }[];
  }) => (
    <>
      <button onClick={() => onSelectSite('bereznyak')}>Выбрать Березняк на карте</button>
      <output data-testid="markers">{questTargets.map(({ label }) => label).join(',')}</output>
    </>
  ),
}));
vi.mock('./PlaceScene.js', () => ({
  PlaceScene: ({ name, onEquipment }: { name: string; onEquipment: () => void }) => (
    <section aria-label={`Локация: ${name}`}>
      <button onClick={onEquipment}>Снаряжение отряда →</button>
    </section>
  ),
}));
vi.mock('./surroundings.js', async (original) => ({
  ...(await original<typeof SurroundingsModule>()),
  useSurroundings: () => ({
    refresh: () => undefined,
    status: surroundingsState.loading ? 'loading' : 'ready',
    stale: surroundingsState.stale,
    reading: {
      receivedAt: 0,
      requestedAt: surroundingsState.requestTime,
      dto: {
        schemaVersion: 1,
        serverTimeMs: surroundingsState.observedAt,
        campaign: { tick: '0', ticksPerDay: '1000', msPerTick: '21600' },
        light: {
          phase: surroundingsState.phase,
          msIntoPhase: surroundingsState.msIntoPhase,
          phaseMs: surroundingsState.phase === 'NIGHT' ? '300000' : '600000',
        },
        observerSiteId: surroundingsState.observerSiteId,
        observedCompanies: [],
        roadSightings: surroundingsState.sightings,
        ...(surroundingsState.lastRoadSightings === undefined
          ? {}
          : { lastRoadSightings: surroundingsState.lastRoadSightings }),
        observedHostiles: surroundingsState.observedHostiles,
        map: {
          regionVersion: 'test',
          regionName: 'Поречье',
          edges: [],
          ...(paintedMap.enabled
            ? {
                cartography: {
                  mapEdition: paintedMap.edition,
                  sites: [
                    { siteId: 'severny-dvor', point: { xMicroFp: '0', zMicroFp: '0' } },
                    { siteId: 'bereznyak', point: { xMicroFp: '6553600', zMicroFp: '0' } },
                    { siteId: 'kamenny-brod', point: { xMicroFp: '13107200', zMicroFp: '0' } },
                    ...(paintedMap.mill
                      ? [
                          {
                            siteId: 'staraya-melnitsa',
                            point: { xMicroFp: '19660800', zMicroFp: '0' },
                            source: paintedMap.mill,
                            questMarker: true,
                            visited: false,
                          },
                        ]
                      : []),
                  ],
                },
              }
            : {
                continuous: {
                  mapEdition: paintedMap.edition,
                  sites: [
                    { siteId: 'severny-dvor', anchorFp: { xFp: 0, zFp: 0 } },
                    { siteId: 'bereznyak', anchorFp: { xFp: 100, zFp: 0 } },
                    { siteId: 'kamenny-brod', anchorFp: { xFp: 200, zFp: 0 } },
                    { siteId: 'tikhaya-gat', anchorFp: { xFp: 150, zFp: 0 } },
                  ],
                },
              }),
          sites: [
            {
              siteId: 'porechye-atlas-site-08',
              name: 'Земляные редуты',
              kind: 'LANDMARK',
              danger: 'DANGEROUS',
              q: 0,
              r: 0,
            },
            {
              siteId: 'porechye-atlas-site-09',
              name: 'Братские ямы',
              kind: 'LANDMARK',
              danger: 'DANGEROUS',
              q: 0,
              r: 0,
            },
            ...(paintedMap.mill
              ? [
                  {
                    siteId: 'staraya-melnitsa',
                    name: 'Старая мельница',
                    kind: 'LANDMARK',
                    danger: 'DANGEROUS',
                    q: 3,
                    r: 0,
                  },
                ]
              : []),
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
            {
              siteId: 'tikhaya-gat',
              name: 'Тихая Гать',
              kind: 'VILLAGE',
              danger: 'SAFE',
              q: 3,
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
  onRepairItem: () => undefined,
} as unknown as ComponentProps<typeof GameShell>;

function fieldFighter(name: string, characterId = name) {
  return {
    characterId,
    name,
    nicknameTextKey: null,
    knownStatus: 'AVAILABLE' as const,
    perkIds: [],
    inFieldParty: true,
  };
}

function healthyFighter({ characterId }: { characterId: string }) {
  return {
    characterId,
    fallen: false,
    currentHealth: 100,
    maximumHealth: 100,
    currentStamina: 100,
    maximumStamina: 100,
    conditions: [],
  };
}

function emptyHoldings() {
  return { cashQ: '0', wallets: [], fieldCamp: false, wagesOwedQ: '0', wagesDueQ: '0' };
}

function gear(
  itemId: string,
  definitionId: string,
  carrierCharacterId: string | null,
  slot: 'MAIN_HAND' | 'OFF_HAND' | 'HEAD' | 'BODY',
  {
    packed = false,
    condition = [100, 100],
    requiresOffHand,
  }: {
    packed?: boolean;
    condition?: [number, number];
    requiresOffHand?: string;
  } = {},
) {
  const [currentCondition, maximumCondition] = condition;
  return {
    itemId,
    definitionId,
    quantity: 1,
    currentCondition,
    maximumCondition,
    carrierCharacterId,
    equippedBy: packed ? null : carrierCharacterId,
    slot,
    ...(requiresOffHand ? { requiresOffHand } : {}),
  };
}

function captureFrames() {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
  return async () => {
    for (const callback of frames.splice(0)) await act(async () => callback(0));
  };
}

let cleanup: (() => void) | undefined;
// What the party sees goes stale after 18 seconds. A slow machine must not spend them.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] });
});
afterEach(() => {
  unmount();
  localStorage.clear();
  movement.mode = 'STATIONARY_SITE';
  movement.revision = '0';
  movement.goal = null;
  movement.guests = 0;
  movement.haltedJourney = undefined;
  movement.unknown = false;
  movement.send.mockClear();
  surroundingsState.observedAt = '0';
  surroundingsState.requestTime = 0;
  surroundingsState.phase = 'DAY';
  surroundingsState.msIntoPhase = '0';
  movement.approach = undefined;
  movement.scouting = undefined;
  movement.confirmApproach.mockClear();
  movement.cancelApproach.mockClear();
  paintedMap.enabled = false;
  paintedMap.edition = 'test';
  paintedMap.mill = null;
  surroundingsState.loading = false;
  surroundingsState.stale = false;
  surroundingsState.sightings = [];
  surroundingsState.lastRoadSightings = undefined;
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

function unmount() {
  cleanup?.();
  cleanup = undefined;
}

function lead(instanceId: string): OrdinaryContractDto {
  return {
    instanceId,
    template: 'INVESTIGATE',
    issuerRoleId: 'village-elder',
    issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
    rewardQ: '40000000',
    revision: '1',
    yourRole: 'NONE',
    helperSlot: 'AVAILABLE',
    state: 'OFFERED',
    completedByYou: false,
    canAccept: true,
    canHelp: false,
    canWithdraw: false,
    canReturnCargo: false,
    yourCustody: [],
    yourCargo: [],
    steps: [],
  };
}

it('opens the map after the surroundings finish loading', async () => {
  surroundingsState.loading = true;
  const ui = await mount();
  expect(ui.element.querySelector('.travel-panel')).toBeNull();
  surroundingsState.loading = false;
  await ui.rerender({});
  expect(ui.element.querySelector('.travel-panel')).not.toBeNull();
});

it('keeps gear feedback in the roster and unresolved commands recoverable across tabs', async () => {
  paintedMap.enabled = true;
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
  expect(roster?.textContent).toContain('Снаряжение можно сменить по прибытии');
  expect(roster?.querySelector('[aria-label="взять · Меч · Лада"]')).not.toBeNull();
  expect(roster?.textContent).toContain('Снаряжение не изменилось.');
  await ui.click('взять');
  expect(equip).not.toHaveBeenCalled();
  movement.mode = null;
  await ui.rerender({});
  expect(roster?.textContent).toContain('Сверяем положение отряда');
  await ui.click('взять');
  expect(equip).not.toHaveBeenCalled();
  movement.mode = 'STATIONARY_TERRAIN';
  await ui.rerender({});
  const reason = roster?.querySelector('.gear-action')?.getAttribute('aria-describedby');
  expect(roster?.querySelector(`#${reason}`)?.textContent).toContain(
    'Здесь сменить снаряжение нельзя',
  );
  await ui.click('взять');
  expect(equip).not.toHaveBeenCalled();
  movement.mode = 'STATIONARY_SITE';
  await ui.rerender({});
  expect(roster?.textContent).not.toContain('сменить снаряжение');
  expect(roster?.textContent).not.toContain('по прибытии');
  expect(roster?.querySelector('.gear-action')?.hasAttribute('aria-describedby')).toBe(false);
  await ui.click('взять');
  expect(equip).toHaveBeenCalledWith('leader', expect.objectContaining({ itemId: 'blade' }));
  expect(roster?.querySelector('.person [role="alert"]')?.textContent).toBe(
    'Снаряжение не изменилось.',
  );
  expect(roster?.textContent?.match(/Снаряжение не изменилось\./gu)).toHaveLength(1);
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

it.each([false, true])(
  'follows the exact lead or falls back to the board (removed: %s)',
  async (removed) => {
    const first = lead('ci.m1.stretcher-and-sword.01');
    const second = lead('ci.m1.mill-worker.01');
    const commands = vi.fn();
    const frames: FrameRequestCallback[] = [];
    const scrollIntoView = vi.fn();
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    const frame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => frames.push(callback));
    try {
      const ui = await mount({
        initialTab: 'place',
        placeSlot: (context) => {
          const contracts = removed && context.visit ? [first] : [first, second];
          return contracts.map((contract) => (
            <ContractConversation
              key={contract.instanceId}
              {...context}
              contract={contract}
              currentSiteId="severny-dvor"
              busy={false}
              onCommand={commands}
            />
          ));
        },
      });
      const trigger = ui.element.querySelectorAll<HTMLButtonElement>('.contract-lead button')[1]!;
      trigger.focus();
      await act(async () => trigger.click());
      for (const callback of frames.splice(0)) callback(0);
      const selected = document.getElementById('contract-card-ci.m1.mill-worker.01');
      const neighbor = document.getElementById('contract-card-ci.m1.stretcher-and-sword.01')!;
      expect(neighbor.querySelectorAll('details[open]')).toHaveLength(0);
      expect(commands).not.toHaveBeenCalled();
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
      if (removed) {
        expect(selected).toBeNull();
        expect(document.activeElement).toBe(ui.element.querySelector('#place-contracts'));
        return;
      }
      expect(document.activeElement).toBe(selected);
      expect(selected!.querySelectorAll('details[open]')).toHaveLength(2);
      const payment = selected!.querySelectorAll('details')[1]!;
      expect(payment.textContent).toContain(
        'Приведите Сеньку живым в Северный Двор. Кондрат заплатит в доме старейшины.',
      );
      const summary = payment.querySelector('summary')!;
      summary.focus();
      await act(async () => summary.click());
      await ui.rerender({ company: { ...props.company, revision: '1' } });
      expect(payment.open).toBe(false);
      expect(document.activeElement).toBe(summary);
      expect(frames).toHaveLength(0);
      expect(commands).not.toHaveBeenCalled();

      await ui.click('Путь');
      await ui.click('Место');
      expect(ui.element.querySelector<HTMLElement>('.place-panel')?.hidden).toBe(true);
      expect(ui.element.querySelector('#place-contracts')?.textContent).toContain('Разговоры ·');
      await ui.click('Путь');
      await ui.click('Поручения и услуги');
      for (const callback of frames.splice(0)) await act(async () => callback(0));
      const placeContracts = document.getElementById('place-contracts');
      expect(ui.element.querySelector('.place-panel')?.closest('[hidden]')).toBeNull();
      expect(placeContracts?.textContent).toContain('Наводки и журнал отряда');
      expect(document.activeElement).toBe(placeContracts);
      expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
    } finally {
      frame.mockRestore();
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  },
);

it('keeps an earned bearing on the matching atlas during travel until discovery, without marking the mill', async () => {
  paintedMap.enabled = true;
  const placeSlot = vi.fn<ComponentProps<typeof GameShell>['placeSlot']>(() => null);
  const ui = await mount({ placeSlot });
  const bearing = () => ui.element.querySelector('.travel-bearing');
  const directions = placeSlot.mock.calls.at(-1)![0].onMillDirections!;
  expect(bearing()).toBeNull();
  await act(async () => directions(true));
  expect(bearing()).toBeNull();
  paintedMap.edition = 'porechye-atlas-lab-v1';
  movement.mode = 'MOVING';
  await ui.rerender({});
  expect(bearing()?.textContent).toContain('Не переходя реку, сверните на запад');
  expect(ui.element.querySelector('[data-testid="markers"]')?.textContent).toBe('');
  movement.mode = 'STATIONARY_TERRAIN';
  await ui.rerender({});
  expect(bearing()).not.toBeNull();
  await act(async () => directions(false));
  expect(bearing()).toBeNull();
  await act(async () => directions(true));
  paintedMap.mill = 'OBSERVED';
  await ui.rerender({});
  expect(bearing()).toBeNull();
  expect(movement.send).not.toHaveBeenCalled();
  movement.mode = 'STATIONARY_SITE';
  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'staraya-melnitsa' } },
  });
  await ui.click('Место');
  expect(ui.element.querySelector('.place-kind')?.textContent).toBe('Опасное место');
  expect(ui.element.querySelector('.game-footer')?.textContent).toContain(
    'стоянка: Старая мельница',
  );
});

it('keeps one bearing for an unvisited quest marker until the last source is lost or the mill is seen', async () => {
  paintedMap.enabled = true;
  paintedMap.edition = 'porechye-atlas-lab-v1';
  paintedMap.mill = 'CHART';
  const placeSlot = vi.fn<ComponentProps<typeof GameShell>['placeSlot']>(() => null);
  const ui = await mount({ placeSlot });
  const count = () => ui.element.querySelectorAll('.travel-bearing').length;
  const { onMillDirections: rescue, onMillHuntChange: hunt } = placeSlot.mock.calls.at(-1)![0];
  expect(count()).toBe(0);
  await act(async () => hunt!('directions'));
  expect(count()).toBe(1);
  await act(async () => hunt!('absent'));
  expect(count()).toBe(0);
  await act(async () => {
    rescue!(true);
    hunt!('directions');
  });
  expect(count()).toBe(1);
  await act(async () => hunt!('journal'));
  expect(count()).toBe(1);
  await act(async () => rescue!(false));
  expect(count()).toBe(0);
  await act(async () => hunt!('directions'));
  movement.mode = 'MOVING';
  movement.goal = { xMicroFp: '19660800', zMicroFp: '0' };
  await ui.rerender({});
  expect(count()).toBe(0);
  movement.mode = 'STATIONARY_TERRAIN';
  movement.goal = null;
  await ui.rerender({});
  expect(count()).toBe(1);
  paintedMap.mill = 'OBSERVED';
  await ui.rerender({});
  expect(count()).toBe(0);
  expect(ui.element.querySelector('[data-testid="markers"]')?.textContent).toBe('');
  expect(movement.send).not.toHaveBeenCalled();
});

it('shows the name, tier and battle cost of better armour on the roster', async () => {
  const member = fieldFighter('Лада', 'leader');
  const worn = {
    itemId: 'mail',
    definitionId: 'mail-coat',
    nameId: 'oak-door',
    tier: 3 as const,
    burden: 5,
    quantity: 1,
    currentCondition: 50,
    maximumCondition: 93,
    carrierCharacterId: 'leader',
    equippedBy: 'leader',
    slot: 'BODY' as const,
  };
  const ui = await mount({
    company: { ...props.company, leaderId: 'leader', characters: [member] },
    holdings: { ...emptyHoldings(), items: [worn], people: [healthyFighter(member)] },
  });
  await ui.click('Отряд');
  const roster = ui.element.querySelector('.company-panel')?.textContent;
  expect(roster).toContain('Кольчуга «Дубовая дверь» · надето');
  expect(roster).toContain('Броня 50/93 · выносливость −5');
  expect(roster).toContain('Доспех в бою: выносливость −5, инициатива −2');
});

it('shows the server repair quote on armor and reflects refreshed protection', async () => {
  const repair = vi.fn();
  const member = fieldFighter('Лада', 'leader');
  const item = {
    itemId: 'coat',
    definitionId: 'padded-coat',
    quantity: 1,
    currentCondition: 0,
    maximumCondition: 40,
    repairTo: 5,
    carrierCharacterId: 'leader',
    equippedBy: 'leader',
    slot: 'BODY' as const,
  };
  const kit = {
    itemId: 'kit',
    definitionId: 'repair-unit',
    quantity: 1,
    currentCondition: 1,
    maximumCondition: 1,
    carrierCharacterId: null,
    equippedBy: null,
    slot: null,
  };
  const holdings = {
    ...emptyHoldings(),
    items: [
      item,
      { ...kit, inPartySupply: true },
      { ...kit, itemId: 'bag', carrierCharacterId: 'leader', inPartySupply: false },
      { ...kit, itemId: 'ground', inPartySupply: false },
    ],
    people: [healthyFighter(member)],
  };
  const ui = await mount({
    company: { ...props.company, leaderId: 'leader', characters: [member] },
    holdings,
    onRepairItem: repair,
  });
  await ui.click('Отряд');
  const roster = ui.element.querySelector('.company-panel');
  expect(roster?.textContent).toContain('Броня 0/40');
  expect(roster?.textContent).toContain('Броня 0/40 → 5/40');
  expect(roster?.textContent?.match(/Броня 0\/40/gu)).toHaveLength(1);
  const button = roster?.querySelector<HTMLButtonElement>(
    'button[aria-label="Лада · Стёганка. Починить за один ремонтный набор"]',
  );
  expect(button?.textContent).toBe('Починить · 1 набор');
  expect(roster?.textContent).toContain('не защищает');
  expect(roster?.querySelector('.repair-stock')?.textContent).toBe('Ремонтных наборов в обозе: 1.');
  movement.mode = 'MOVING';
  await ui.rerender({});
  expect(button?.disabled).toBe(true);
  movement.mode = 'STATIONARY_SITE';
  await ui.rerender({ equipBusy: true });
  expect(button?.disabled).toBe(true);
  await ui.rerender({ equipBusy: false, holdings: { ...holdings, items: [item, kit] } });
  expect(roster?.querySelector('.repair-stock')).toBeNull();
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [item, kit],
      transfer: {
        containers: [
          {
            containerId: 'wagon',
            kind: 'PARTY_SUPPLY',
            carrierCharacterId: null,
            canReceive: true,
          },
        ],
        items: [{ itemId: 'kit', containerId: 'wagon', quantity: 1 }],
      },
    },
  });
  expect(roster?.querySelector('.repair-stock')?.textContent).toBe('Ремонтных наборов в обозе: 1.');
  await act(async () => button?.click());
  expect(repair).toHaveBeenCalledWith('coat');
  expect(roster?.textContent).not.toContain('Починить до');
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [
        { ...item, repairAll: { kits: 8, repairTo: 40 } },
        { ...kit, quantity: 9, inPartySupply: true },
      ],
    },
  });
  const full = roster?.querySelector<HTMLButtonElement>(
    'button[aria-label="Лада · Стёганка. Починить до 40 из 40, ремонтных наборов: 8"]',
  );
  expect(full?.textContent).toBe('Починить до 40/40 · наборов: 8');
  await act(async () => full?.click());
  expect(repair).toHaveBeenLastCalledWith('coat', 8);

  const { repairTo: _repairTo, ...repairedItem } = item;
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [{ ...repairedItem, currentCondition: 5 }],
    },
  });
  expect(roster?.textContent).toContain('Броня 5/40');
  expect(roster?.textContent).not.toContain('не защищает');
  expect(roster?.textContent).toContain('В обозе нет ремонтных наборов.');
  expect(roster?.textContent).not.toContain('Починить · 1 набор');
});

it('saves the guide preference per account and company across hide and reload', async () => {
  paintedMap.enabled = true;
  const firstScope = { accountId: 'guide-account', companyId: 'guide-company' };
  const sharedProps = {
    freeMovementScope: firstScope,
    company: { ...props.company, companyId: firstScope.companyId },
  };
  let ui = await mount(sharedProps);
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).toBeNull();
  await ui.click('Первые шаги');
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).not.toBeNull();
  await ui.click('Скрыть');
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).toBeNull();
  expect(ui.element.textContent).toContain('Продолжить подсказки');

  unmount();
  ui = await mount(sharedProps);
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).toBeNull();
  expect(ui.element.textContent).toContain('Продолжить подсказки');
  await ui.click('Продолжить подсказки');
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).not.toBeNull();

  for (const freeMovementScope of [
    { accountId: firstScope.accountId, companyId: 'another-company' },
    { accountId: 'another-account', companyId: firstScope.companyId },
  ]) {
    unmount();
    ui = await mount({
      freeMovementScope,
      company: { ...props.company, companyId: freeMovementScope.companyId },
    });
    expect(ui.element.querySelector('#first-steps-toggle')?.textContent).toBe('Первые шаги');
    await ui.click('Первые шаги');
    expect(ui.element.querySelector('[aria-label="Первые шаги"]')).not.toBeNull();
  }
});

it('guides only known steps, keeps alternatives open and distinguishes payment from completion', async () => {
  paintedMap.enabled = true;
  const placeSlot = vi.fn((_context: Parameters<typeof props.placeSlot>[0]) => null);
  const ui = await mount({ placeSlot });
  const update = placeSlot.mock.calls.at(-1)![0].onFirstJob!;
  await ui.click('Первые шаги');
  const guide = () => ui.element.querySelector('[aria-label="Первые шаги"]')?.textContent;
  const offer = lead('ci.m1.dragged-sack.01');
  const trail = {
    stepId: 'trace-flour',
    action: 'INSPECT',
    location: { siteId: 'kamenny-brod', areaId: 'ford' },
    doneByYou: false,
    blocker: 'WRONG_PLACE',
    completes: false,
  } as const;
  const boys = {
    ...trail,
    stepId: 'find-boys',
    action: 'SEARCH',
    blocker: 'MISSING_EVIDENCE',
  } as const;
  const active = { ...offer, state: 'ACTIVE', yourRole: 'OWNER', steps: [trail, boys] } as const;
  await act(async () => update({ active, offer }));
  expect(guide()).toContain('Каменный Брод · Проследить полосу муки');
  expect(guide()).not.toContain('К заказчику');
  expect(guide()).not.toContain('Осмотреть ивы');
  movement.mode = 'MOVING';
  movement.goal = { xMicroFp: '13107200', zMicroFp: '0' };
  await ui.rerender({});
  await ui.click('Выбрать Березняк на карте');
  expect(guide()).toContain('На месте снова откройте поручение');
  movement.goal = { xMicroFp: '6553600', zMicroFp: '0' };
  await ui.rerender({});
  expect(guide()).toContain('Отряд идёт в другое место');
  expect(guide()).toContain('Каменный Брод · Проследить полосу муки');
  movement.unknown = true;
  await ui.rerender({});
  expect(guide()).not.toContain('другое место');
  expect(guide()).not.toContain('На месте');
  movement.unknown = false;
  movement.mode = 'STATIONARY_SITE';
  movement.goal = null;
  await ui.rerender({});
  await act(async () =>
    update({ active: { ...active, steps: [trail, { ...boys, blocker: null }] } }),
  );
  expect(guide()).toContain('сравните варианты');
  expect(guide()).not.toContain('Проследить полосу');
  const completed = { ...active, state: 'COMPLETED' } as const;
  await act(async () => update({ completed }));
  expect(guide()).toContain('другим отрядом');
  expect(guide()).not.toContain('получил');
  await act(async () => update({ completed: { ...completed, terminalPayout: 'NO_PAYOUT' } }));
  expect(guide()).toContain('без оплаты');
  await act(async () => update({ completed: { ...completed, completedByYou: true } }));
  expect(guide()).toContain('отряд получил 40 кр.');
  await act(async () => update('retry'));
  expect(guide()).toContain('Открыть журнал');
  expect(guide()).not.toContain('отряд получил');
});

it('reopens the latest personal outcome without taking the next offer', async () => {
  paintedMap.enabled = true;
  const onUnauthorized = vi.fn();
  const first = {
    ...lead('ci.m1.dragged-sack.01'),
    state: 'COMPLETED',
    yourRole: 'OWNER',
    canAccept: false,
    completedByYou: true,
    yourCompletionTick: '98',
    rewardQ: '25000000',
  } as const;
  const rescue = {
    ...first,
    instanceId: 'ci.m1.stretcher-and-sword.01',
    template: 'RESCUE',
    yourCompletionTick: '105',
    rewardQ: '90000000',
  };
  const read = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      schemaVersion: 1,
      contracts: [first, rescue, lead('ci.m1.mill-worker.01')],
    }),
  );
  try {
    const ui = await mount({
      placeSlot: (context) => (
        <ContractBoard
          {...context}
          scope={props.freeMovementScope}
          siteId="severny-dvor"
          refreshKey={0}
          onUnauthorized={onUnauthorized}
          onSettlement={vi.fn()}
        />
      ),
    });
    await ui.click('Первые шаги');
    const guide = ui.element.querySelector('[aria-label="Первые шаги"]')?.textContent;
    expect(guide).toContain('отряд получил 90 кр.');
    expect(guide).not.toContain('25 кр.');
    expect(guide).toContain('К заказчику');
    const card = ui.element.querySelector<HTMLElement>('[aria-label="Девочка в синем платке"]')!;
    card.scrollIntoView = vi.fn();
    await ui.click('Итоги поручения');
    await new Promise(requestAnimationFrame);
    expect(document.activeElement).toBe(card);
    expect(read.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    expect(movement.send).not.toHaveBeenCalled();
  } finally {
    read.mockRestore();
  }
});

it('points to the first field fighter with a carried kit and returns to Path without commands', async () => {
  paintedMap.enabled = true;
  const fighters = [fieldFighter('Лада', 'lada'), fieldFighter('Иван', 'ivan')];
  const holdings = {
    ...emptyHoldings(),
    people: fighters.map(healthyFighter),
    items: [gear('ivan-spear', 'spear', 'ivan', 'MAIN_HAND', { packed: true })],
  };
  const command = vi.fn();
  const flushFrame = captureFrames();
  const ui = await mount({
    company: { ...props.company, characters: fighters },
    holdings,
    onEquip: command,
    onJoinFieldParty: command,
    onTravel: command,
  });
  await ui.click('Первые шаги');
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).not.toBeNull();
  expect(ui.element.textContent).toContain('К снаряжению · Иван');
  await ui.click('К снаряжению · Иван');
  const ivan = document.getElementById('roster-card-ivan');
  expect(ivan).not.toBeNull();
  ivan!.scrollIntoView = vi.fn();
  await flushFrame();
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Отряд');
  expect(document.activeElement).toBe(ivan);
  expect(ivan?.querySelector('.person-name')?.textContent).toContain('Иван');
  expect(ivan?.textContent).toContain('Вернуться к подсказкам');
  await ui.click('Вернуться к подсказкам');
  const toggle = ui.element.querySelector<HTMLElement>('#first-steps-toggle')!;
  toggle.scrollIntoView = vi.fn();
  await flushFrame();
  expect(document.activeElement).toBe(toggle);
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Путь');
  expect(ui.element.querySelector('[aria-label="Первые шаги"]')).not.toBeNull();
  expect(command).not.toHaveBeenCalled();
  expect(movement.send).not.toHaveBeenCalled();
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

  expect(ui.element.querySelectorAll('[data-art="B001"]')).toHaveLength(3);
  expect(ui.element.querySelectorAll('.observed-hostile-art')).toHaveLength(3);
  expect(
    [...ui.element.querySelectorAll('.hostiles li')].map((row) =>
      [...row.querySelectorAll('span')].map((cell) => cell.textContent),
    ),
  ).toEqual([
    ['Вожак волчьей стаи', 'цел'],
    ['Волк', 'ранен'],
    ['Волк', 'цел'],
    ['Налётчик · меч', 'ранен'],
  ]);

  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.querySelector('.hostiles')).toBeNull();

  surroundingsState.stale = false;
  surroundingsState.observerSiteId = 'tikhaya-gat';
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.wolf.krivonos.leader.01',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.raider.river-camp.front.01',
      siteId: 'tikhaya-gat',
      weaponItemId: 'raider-weapon',
      wounded: false,
    },
    {
      entityId: 'world.wolf.krivonos.02',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.02',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.03',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.04',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.leader.01',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
  ];
  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'tikhaya-gat' } },
  });
  expect(ui.element.querySelectorAll('[data-art="B001"]')).toHaveLength(5);
  expect(
    [...ui.element.querySelectorAll('.hostiles li')].map((row) =>
      [...row.querySelectorAll('span')].map((cell) => cell.textContent),
    ),
  ).toEqual([
    ['Вожак с рваным ухом', 'цел'],
    ['Волк', 'ранен'],
    ['Налётчик с топором', 'цел'],
    ['Вожак волчьей стаи', 'цел'],
    ['Волки · 2', 'ранены'],
    ['Волк', 'цел'],
  ]);

  surroundingsState.observerSiteId = 'severny-dvor';
  await ui.rerender({});
  expect(ui.element.querySelector('.hostiles')).toBeNull();

  surroundingsState.observedHostiles = [
    {
      entityId: 'world.wolf.sheepfold.02',
      siteId: 'severny-dvor',
      weaponItemId: 'wolf-fangs',
      wounded: true,
    },
    {
      entityId: 'world.wolf.sheepfold.04',
      siteId: 'severny-dvor',
      weaponItemId: 'wolf-fangs',
      wounded: true,
    },
  ];
  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'severny-dvor' } },
  });
  expect(ui.element.querySelectorAll('[data-art="B001"]')).toHaveLength(1);
  expect(ui.element.querySelectorAll('.hostiles li')).toHaveLength(1);
  expect(ui.element.querySelector('.hostiles')?.textContent).toContain('Волки · 2');
  expect(ui.element.querySelector('.hostiles')?.textContent).not.toContain('Вожак');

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

it.each([
  {
    siteId: 'staraya-melnitsa',
    kind: 'mill beast',
    hostiles: [
      {
        entityId: 'world.beast.old-mill.01',
        siteId: 'staraya-melnitsa',
        weaponItemId: 'beast-claws',
        wounded: true,
      },
    ],
    art: 'B053',
    summary: 'Во дворе мельницы',
    row: 'Огромный зверь',
  },
  {
    siteId: 'severny-dvor',
    kind: 'night sheepfold',
    hostiles: [
      {
        entityId: 'world.wolf.sheepfold.leader.01',
        siteId: 'severny-dvor',
        weaponItemId: 'wolf-fangs',
        wounded: false,
      },
      {
        entityId: 'world.wolf.sheepfold.02',
        siteId: 'severny-dvor',
        weaponItemId: 'wolf-fangs',
        wounded: true,
      },
      {
        entityId: 'world.wolf.sheepfold.04',
        siteId: 'severny-dvor',
        weaponItemId: 'wolf-fangs',
        wounded: true,
      },
    ],
    art: 'B001',
    summary: 'У овчарни',
    row: 'Волки · 2',
  },
])('shows fresh $kind sightings at their observed site on a night reading', async (scenario) => {
  paintedMap.enabled = true;
  paintedMap.mill = scenario.siteId === 'staraya-melnitsa' ? 'OBSERVED' : null;
  surroundingsState.phase = 'NIGHT';
  surroundingsState.msIntoPhase = '120000';
  surroundingsState.observerSiteId = scenario.siteId;
  surroundingsState.observedHostiles = scenario.hostiles;
  const ui = await mount({
    initialTab: 'place',
    world: { ...props.world, party: { ...props.world.party!, location: scenario.siteId } },
  });
  const local = ui.element.querySelector('.local-sightings');
  expect(local).not.toBeNull();
  expect(local?.querySelectorAll('details')).toHaveLength(1);
  expect(local?.querySelector('summary')?.textContent).toContain(scenario.summary);
  expect(ui.element.querySelector('.camp-row')?.textContent).toContain('нельзя разбить лагерь');
  expect(ui.element.querySelector('.camp-row button')).toBeNull();
  expect(local?.querySelector(`[data-art="${scenario.art}"]`)).not.toBeNull();
  expect(local?.querySelector('.hostiles')?.textContent).toContain(scenario.row);
  expect(local?.querySelector('.hostiles')?.textContent).toContain('ранен');
});

it('tells what a place in the wilds looks like and who is there over the open map', async () => {
  paintedMap.enabled = true;
  const siteId = 'porechye-atlas-site-08';
  const foe = (role: string, number: number) => ({
    entityId: `world.raider.lair-redoubt.${role}.12.${number}`,
    siteId,
    weaponItemId: 'battle-axe',
    wounded: false,
  });
  surroundingsState.observerSiteId = siteId;
  surroundingsState.observedHostiles = [
    foe('veteran', 1),
    foe('front', 2),
    foe('bow', 3),
    foe('veteran', 4),
  ];
  const ui = await mount({
    initialTab: 'place',
    world: { ...props.world, party: { ...props.world.party!, location: siteId } },
  });
  const panel = ui.element.querySelector('.place-panel')!;
  expect(panel.querySelector('h2')?.textContent).toBe('Земляные редуты');
  expect(panel.textContent).toContain('Опасное место');
  expect(panel.textContent).toContain('Низкие старые насыпи.');
  expect(panel.querySelector('summary')?.textContent).toBe('За насыпями 4 налётчика');
  expect(panel.querySelector('.hostiles')?.textContent).toContain('Ветераны налётчиков · 2');
  expect(panel.textContent).toContain('Здесь нельзя разбить лагерь');
  expect(ui.element.querySelector('[aria-label="Локация: Земляные редуты"]')).toBeNull();
  expect(ui.element.querySelector('.map-frame-visiting')).toBeNull();

  surroundingsState.observedHostiles = [];
  await ui.rerender({});
  expect(panel.querySelector('.local-sightings')).toBeNull();
  expect(panel.textContent).toContain('Врагов сейчас не видно.');
  expect(panel.querySelector('.camp-row button')?.textContent).toBe('Разбить лагерь');
});

it('explains by day why nobody camps where a pack comes at night', async () => {
  paintedMap.enabled = true;
  const siteId = 'porechye-atlas-site-09';
  surroundingsState.observerSiteId = siteId;
  surroundingsState.observedHostiles = [];
  const placeSlot = vi.fn((_context: Parameters<typeof props.placeSlot>[0]) => null);
  const ui = await mount({
    initialTab: 'place',
    placeSlot,
    world: { ...props.world, party: { ...props.world.party!, location: siteId } },
  });
  const camp = () => ui.element.querySelector('.camp-row')!;
  expect(camp().textContent).toBe('Разбить лагерь');
  const register = placeSlot.mock.calls.at(-1)![0].onLocalHunt!;
  await act(async () => register('ci.m1.lair-graves.0.1', true));
  expect(camp().textContent).toBe('Ночью сюда приходят волки. Лагерь здесь не разбить.');
  // The pack is dead: its card no longer offers a fight here.
  await act(async () => register('ci.m1.lair-graves.0.1', false));
  expect(camp().textContent).toBe('Разбить лагерь');
});

it('drops local sightings on a mismatched site, slow read, phase boundary and stale read, then restores', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  paintedMap.mill = 'OBSERVED';
  surroundingsState.phase = 'NIGHT';
  surroundingsState.msIntoPhase = '299000';
  surroundingsState.observerSiteId = 'staraya-melnitsa';
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.beast.old-mill.01',
      siteId: 'staraya-melnitsa',
      weaponItemId: 'beast-claws',
      wounded: false,
    },
  ];
  const ui = await mount({
    initialTab: 'place',
    world: { ...props.world, party: { ...props.world.party!, location: 'severny-dvor' } },
  });
  expect(ui.element.querySelector('.local-sightings')).toBeNull();

  await ui.rerender({
    world: { ...props.world, party: { ...props.world.party!, location: 'staraya-melnitsa' } },
  });
  expect(ui.element.querySelector('.local-sightings')).not.toBeNull();
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.beast.old-mill.01',
      siteId: 'severny-dvor',
      weaponItemId: 'beast-claws',
      wounded: false,
    },
  ];
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).toBeNull();
  surroundingsState.observedHostiles[0]!.siteId = 'staraya-melnitsa';
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).not.toBeNull();
  surroundingsState.requestTime = -18_001;
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).toBeNull();

  surroundingsState.requestTime = 0;
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).not.toBeNull();
  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).toBeNull();
  expect(ui.element.querySelector('.camp-row button')).toBeNull();
  expect(ui.element.textContent).toContain('Не удалось осмотреть окрестности');
  surroundingsState.stale = false;
  await ui.rerender({});
  expect(ui.element.querySelector('.local-sightings')).not.toBeNull();

  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(ui.element.querySelector('.local-sightings')).toBeNull();
});

it('keeps separate bank groups and focuses the matching journal card from Path', async () => {
  paintedMap.enabled = true;
  surroundingsState.observerSiteId = 'tikhaya-gat';
  surroundingsState.observedHostiles = [
    {
      entityId: 'world.wolf.krivonos.leader.01',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.wolf.krivonos.02',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.leader.01',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: false,
    },
    {
      entityId: 'world.wolf.tikhaya-gat.02',
      siteId: 'tikhaya-gat',
      weaponItemId: 'wolf-bite',
      wounded: true,
    },
  ];
  const placeSlot = vi.fn<ComponentProps<typeof GameShell>['placeSlot']>(() => (
    <div id="contract-card-ci.m1.not-one-pack.01" tabIndex={-1} />
  ));
  const ui = await mount({
    world: { ...props.world, party: { ...props.world.party!, location: 'tikhaya-gat' } },
    placeSlot,
  });
  const local = ui.element.querySelector<HTMLElement>('.local-sightings');
  expect(local?.querySelectorAll('details')).toHaveLength(2);
  expect(local?.querySelectorAll('.hostiles li')).toHaveLength(4);
  expect([...local!.querySelectorAll('summary')].map((summary) => summary.textContent)).toEqual([
    expect.stringContaining('На берегу'),
    expect.stringContaining('У мостков'),
  ]);
  expect(local?.querySelectorAll('button')).toHaveLength(0);

  local!.scrollIntoView = vi.fn();
  await ui.click('Осмотреть окрестности');
  await new Promise(requestAnimationFrame);
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Место');
  expect(document.activeElement).toBe(local);

  const context = placeSlot.mock.calls.at(-1)![0];
  expect(context.onLocalHunt).toBeDefined();
  await act(async () => context.onLocalHunt?.('ci.m1.not-one-pack.01', true));
  expect(local?.querySelectorAll('button')).toHaveLength(1);
  expect(local?.querySelector('button')?.textContent).toBe('«Вожак с рваным ухом» →');
  const card = document.getElementById('contract-card-ci.m1.not-one-pack.01')!;
  card.scrollIntoView = vi.fn();
  await ui.click('«Вожак с рваным ухом» →');
  await new Promise(requestAnimationFrame);
  expect(document.activeElement).toBe(card);

  await act(async () => context.onLocalHunt?.('ci.m1.not-one-pack.01', false));
  expect(local?.querySelector('button')).toBeNull();
});

it('keeps Place at the actual settlement after a distant map selection', async () => {
  const ui = await mount();
  await ui.click('Выбрать Березняк на карте');
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Путь');
  expect(ui.element.querySelector('[aria-label^="Локация:"]')).toBeNull();
  expect(ui.element.textContent).toContain('На карте выбрано: Березняк');
  const journal = ui.element.querySelector<HTMLElement>('#place-contracts')!;
  journal.scrollIntoView = vi.fn();
  await ui.click('Поручения и услуги');
  await new Promise(requestAnimationFrame);
  expect(document.activeElement).toBe(journal);
  expect(ui.element.querySelector('[aria-label^="Локация:"]')?.getAttribute('aria-label')).toBe(
    'Локация: Северный Двор',
  );
  expect(ui.element.querySelector('.place-panel h2')?.textContent).toBe('Северный Двор');
});

it.each([
  { painted: true, moving: false },
  { painted: false, moving: false },
  { painted: true, moving: true },
  { painted: false, moving: true },
])(
  'offers an explicit destination order beside the selected site (painted=$painted, moving=$moving)',
  async ({ painted, moving: isMoving }) => {
    const mapEdition = painted ? 'porechye-atlas-lab-v1' : 'seroe-porechye-continuous-v5';
    paintedMap.enabled = painted;
    paintedMap.edition = mapEdition;
    if (isMoving) {
      movement.mode = 'MOVING';
      movement.goal = { xMicroFp: '13107200', zMicroFp: '0' };
    }
    const ui = await mount();
    await ui.click('Выбрать Березняк на карте');

    expect(ui.element.textContent).toContain('На карте выбрано: Березняк');
    expect(movement.send).not.toHaveBeenCalled();
    const label = isMoving ? 'Сменить цель · Березняк' : 'Выступить · Березняк';
    await ui.click(label);
    expect(movement.send).toHaveBeenCalledOnce();
    expect(movement.send).toHaveBeenCalledWith({
      kind: 'MOVE_TO',
      mapEdition,
      target: { kind: 'SITE', siteId: 'bereznyak' },
    });
  },
);

it('blocks departure while the last order is unresolved or the map is stale', async () => {
  paintedMap.enabled = true;
  const ui = await mount();
  await ui.click('Выбрать Березняк на карте');
  movement.unknown = true;
  await ui.rerender({});
  await ui.click('Выступить · Березняк');
  expect(movement.send).not.toHaveBeenCalled();

  movement.unknown = false;
  surroundingsState.stale = true;
  await ui.rerender({});
  await ui.click('Выступить · Березняк');
  expect(movement.send).not.toHaveBeenCalled();

  surroundingsState.stale = false;
  await ui.rerender({});
  await ui.click('Выступить · Березняк');
  expect(movement.send).toHaveBeenCalledOnce();
});

it.each([
  ['current site', 'current'],
  ['accepted destination', 'accepted'],
  ['resumed destination', 'resumed'],
  ['approach target', 'approach'],
] as const)('does not duplicate the %s as a new order', async (_label, target) => {
  paintedMap.enabled = true;
  paintedMap.edition = 'porechye-atlas-lab-v1';
  if (target === 'accepted') {
    movement.mode = 'MOVING';
    movement.goal = { xMicroFp: '6553600', zMicroFp: '0' };
  } else if (target === 'resumed') {
    movement.mode = 'STATIONARY_TERRAIN';
    movement.haltedJourney = { siteId: 'bereznyak', remainingMs: '25000' };
  } else if (target === 'approach') {
    movement.approach = {
      siteId: 'bereznyak',
      mapEdition: 'porechye-atlas-lab-v1',
      xFp: 100,
      zFp: 0,
    };
  }
  const ui = await mount(
    target === 'current'
      ? { world: { ...props.world, party: { ...props.world.party!, location: 'bereznyak' } } }
      : {},
  );
  await ui.click('Выбрать Березняк на карте');
  expect(ui.element.textContent).not.toContain('На карте выбрано: Березняк');
  expect(ui.element.textContent).not.toContain('Выступить · Березняк');
  expect(ui.element.textContent).not.toContain('Сменить цель · Березняк');
  expect(movement.send).not.toHaveBeenCalled();
});

it.each([true, false])(
  'labels the accepted travel destination separately from a later map selection (painted %s)',
  async (painted) => {
    paintedMap.enabled = painted;
    movement.mode = 'MOVING';
    movement.goal = { xMicroFp: '13107200', zMicroFp: '0' };
    const ui = await mount({
      placeSlot: ({ objectiveTravel }) => (
        <output data-testid="journal-route">{objectiveTravel?.destination?.progress}</output>
      ),
    });
    await ui.click('Выбрать Березняк на карте');
    expect(ui.element.textContent).toContain('Цель перехода — Каменный Брод.');
    expect(ui.element.textContent).toContain('На карте выбрано: Березняк');
    expect(ui.element.textContent).toContain('Отряд движется.');
    const route = ui.element.querySelector('[data-testid="journal-route"]');
    expect(route?.textContent).toContain('Каменный Брод · в пути ещё');
    expect(ui.element.textContent).toContain('бойцы будут драться без вас, а потом пойдут дальше.');
    expect(ui.element.textContent).not.toContain('на отряд могут напасть');
    movement.mode = 'STATIONARY_TERRAIN';
    await ui.rerender({});
    expect(route?.textContent).toBe('');
    expect(ui.element.textContent).toContain('Если закроете игру здесь, на отряд могут напасть.');
  },
);

it('sends the painted roadside coordinates once, then opens the journal only on confirmed arrival', async () => {
  paintedMap.enabled = true;
  const instanceId = 'ci.m1.man-by-road.01';
  const target = { mapEdition: 'test', xFp: -2548, zFp: 1127, radiusFp: 128 };
  const contract: OrdinaryContractDto = {
    ...lead(instanceId),
    state: 'ACTIVE',
    yourRole: 'OWNER',
    canAccept: false,
    steps: [
      {
        stepId: 'find-sidor',
        action: 'SEARCH',
        terrainTarget: target,
        location: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        doneByYou: false,
        blocker: 'WRONG_PLACE',
        completes: false,
      },
    ],
  };
  const read = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      schemaVersion: 1,
      contracts: [
        movement.mode === 'STATIONARY_TERRAIN'
          ? { ...contract, steps: [{ ...contract.steps[0]!, blocker: null }] }
          : contract,
      ],
    }),
  );
  const onUnauthorized = vi.fn();
  try {
    const ui = await mount({
      initialTab: 'place',
      placeSlot: (context) => (
        <ContractBoard
          {...context}
          scope={props.freeMovementScope}
          siteId={null}
          refreshKey={0}
          onUnauthorized={onUnauthorized}
          onSettlement={vi.fn()}
        />
      ),
    });
    await ui.click('К отметке на дороге →');
    expect(movement.send).toHaveBeenCalledWith({
      kind: 'MOVE_TO',
      mapEdition: 'test',
      target: { kind: 'TERRAIN', xFp: -2548, zFp: 1127 },
    });
    movement.mode = 'MOVING';
    movement.goal = {
      xMicroFp: String(target.xFp * 65_536),
      zMicroFp: String(target.zFp * 65_536),
    };
    await ui.rerender({});
    expect(ui.element.textContent).toContain('Цель перехода — Человек на обочине');
    expect(ui.element.textContent).not.toContain('К отметке на дороге →');
    expect(ui.element.textContent).not.toContain('К поручению «Человек на обочине»');
    movement.mode = 'STATIONARY_TERRAIN';
    await ui.rerender({});
    expect(ui.element.textContent).toContain('К поручению «Человек на обочине»');
    const card = ui.element.querySelector<HTMLElement>('.contract-card')!;
    card.scrollIntoView = vi.fn();
    await ui.click('К поручению «Человек на обочине» →');
    await new Promise(requestAnimationFrame);
    expect(document.activeElement).toBe(card);
    expect(movement.send).toHaveBeenCalledOnce();
  } finally {
    read.mockRestore();
  }
});

it('marks a known road offer only in its own map edition and waits for the captain', async () => {
  paintedMap.enabled = true;
  movement.approach = { siteId: 'kamenny-brod', mapEdition: 'old', xFp: 11, zFp: 7 };
  const ui = await mount();
  expect(ui.element.textContent).not.toContain('Идти до отметки');
  movement.approach.mapEdition = 'test';
  await ui.rerender({});
  expect(ui.element.querySelector('[data-testid="markers"]')?.textContent).toBe('Место остановки');
  expect(ui.element.querySelector('[aria-label="Разведка пути"]')?.textContent).toContain(
    'Каменный Брод',
  );
  expect(ui.element.querySelector('[aria-label="Разведка пути"]')?.textContent).toContain(
    'оттуда может не быть прохода',
  );
  expect(movement.confirmApproach).not.toHaveBeenCalled();
  await ui.click('Идти до отметки');
  expect(movement.confirmApproach).toHaveBeenCalledOnce();
});

it('dismisses the old proposal when a different place is selected', async () => {
  paintedMap.enabled = true;
  movement.approach = { siteId: 'kamenny-brod', mapEdition: 'test', xFp: 11, zFp: 7 };
  const ui = await mount();
  await ui.click('Выбрать Березняк на карте');
  expect(movement.cancelApproach).toHaveBeenCalledOnce();
  expect(ui.element.textContent).not.toContain('Идти до отметки');
  expect(ui.element.textContent).toContain('Выступить · Березняк');
  expect(movement.send).not.toHaveBeenCalled();
});

it('keeps the scouting stop and journal distinct from arrival at the intended site', async () => {
  paintedMap.enabled = true;
  movement.mode = 'MOVING';
  movement.goal = { xMicroFp: '720896', zMicroFp: '458752' };
  movement.scouting = { siteId: 'bereznyak', mapEdition: 'test', xFp: 11, zFp: 7 };
  const ui = await mount({
    placeSlot: ({ objectiveTravel }) => (
      <output data-testid="journal-route">{objectiveTravel?.destination?.progress}</output>
    ),
  });
  await ui.click('Выбрать Березняк на карте');
  expect(ui.element.textContent).toContain('Цель — Березняк. У отметки отряд остановится');
  expect(ui.element.textContent).not.toContain('Сменить цель · Березняк');
  expect(ui.element.querySelector('[data-testid="markers"]')?.textContent).toBe('Место остановки');
  expect(ui.element.querySelector('[data-testid="journal-route"]')?.textContent).toContain(
    'Березняк · до отметки ещё',
  );
  movement.scouting.siteId = 'unseen';
  await ui.rerender({});
  expect(ui.element.textContent).toContain('Цель перехода — точка на местности.');
  expect(ui.element.textContent).not.toContain('Место остановки');
  movement.scouting = undefined;
  movement.mode = 'STATIONARY_TERRAIN';
  movement.goal = null;
  await ui.rerender({});
  expect(ui.element.textContent).toContain('Выступить · Березняк');
  expect(movement.send).not.toHaveBeenCalled();
});

it('halts only on request, watches successive sightings and walks to a fixed point', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  movement.mode = 'MOVING';
  const sight = (x: number) => ({
    id: 'group',
    kind: 'ARMED_GROUP' as const,
    state: 'MOVING' as const,
    point: { xMicroFp: String(x * 65_536), zMicroFp: '-6553600' },
  });
  surroundingsState.sightings = [sight(100)];
  const ui = await mount();
  expect(ui.element.textContent).toContain('к юго-востоку');
  expect(movement.send).not.toHaveBeenCalled();
  await ui.click('Остановиться и понаблюдать');
  expect(movement.send).toHaveBeenCalledWith({ kind: 'STOP' });
  movement.mode = 'STATIONARY_TERRAIN';
  await ui.rerender({});
  surroundingsState.observedAt = '15000';
  surroundingsState.sightings = [sight(50)];
  await ui.rerender({});
  expect(ui.element.textContent).toContain('стал ближе');
  surroundingsState.observedAt = '30000';
  surroundingsState.sightings = [sight(85.7)];
  await ui.rerender({});
  expect(ui.element.textContent).toContain('отошёл дальше');
  await ui.click('К месту, где видели отряд →');
  expect(movement.send).toHaveBeenLastCalledWith({
    kind: 'MOVE_TO',
    mapEdition: 'test',
    target: { kind: 'TERRAIN', xFp: 86, zFp: -100 },
  });
  surroundingsState.observedAt = '60000';
  surroundingsState.sightings = [sight(20)];
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('стал ближе');
  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('К месту, где видели');
  surroundingsState.observedAt = '61000';
  surroundingsState.stale = false;
  surroundingsState.sightings = [sight(100)];
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('отошёл дальше');
});

it('quotes the extra daily food only for passengers on the confirmed journey', async () => {
  paintedMap.enabled = true;
  const placeSlot = vi.fn((_context: Parameters<typeof props.placeSlot>[0]) => null);
  const ui = await mount({
    placeSlot,
    holdings: {
      cashQ: '0',
      wallets: [],
      fieldCamp: false,
      wagesOwedQ: '0',
      wagesDueQ: '0',
      people: [],
      items: [],
      supplies: { rations: 28, people: 2, days: 14.81 },
    },
  });
  const update = placeSlot.mock.calls.at(-1)![0].onFirstJob!;
  await act(async () => update({ travelFoodPersons: 2 }));
  await ui.click('Отряд');
  const supply = () => ui.element.querySelector('.supply-summary')?.textContent;
  expect(supply()).toContain('на 2 чел. — 14,8 дн.');
  expect(supply()).toContain('В пути со спасёнными — 7,4 дн.');
  await act(async () => update('pending'));
  expect(supply()).not.toContain('со спасёнными');
  await act(async () => update({ travelFoodPersons: 2 }));
  await ui.click('Путь');
  movement.mode = 'MOVING';
  movement.goal = { xMicroFp: '13107200', zMicroFp: '0' };
  movement.guests = 1;
  await ui.rerender({});
  expect(ui.element.querySelector('.travel-panel')?.textContent).toContain('ещё 1 рацион в день');
  await ui.click('Отряд');
  expect(supply()).toContain('В пути со спасёнными — 9,9 дн.');
  expect(ui.element.querySelector('.supply-summary')?.textContent).toContain('ещё 1 рацион в день');
  movement.unknown = true;
  await ui.rerender({});
  expect(supply()).not.toContain('со спасёнными');
  expect(ui.element.textContent).not.toContain('на спасённых');
  movement.unknown = false;
  movement.guests = 2;
  await ui.rerender({});
  expect(ui.element.textContent).toContain('ещё 2 рациона в день');
  movement.mode = 'STATIONARY_SITE';
  await act(async () => update({}));
  await ui.rerender({});
  expect(supply()).not.toContain('со спасёнными');
  expect(ui.element.textContent).not.toContain('на спасённых');
});

it('recalls a charted destination and spends daylight without consuming the halted leg', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  movement.mode = 'STATIONARY_TERRAIN';
  movement.haltedJourney = { siteId: 'kamenny-brod', remainingMs: '595000' };
  const ui = await mount();
  const resume = 'Продолжить путь · Каменный Брод →';
  expect(ui.element.textContent).toContain('можно ждать ещё 5 с');
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(ui.element.textContent).toContain('В пути вас застанет ночь');
  expect(ui.element.textContent).toContain('9 мин 55 с');
  expect(movement.send).not.toHaveBeenCalled();
  movement.unknown = true;
  await ui.rerender({});
  await ui.click(resume);
  expect(movement.send).not.toHaveBeenCalled();
  movement.unknown = false;
  await ui.rerender({});
  await ui.click(resume);
  expect(movement.send).toHaveBeenCalledWith({
    kind: 'MOVE_TO',
    mapEdition: 'test',
    target: { kind: 'SITE', siteId: 'kamenny-brod' },
  });
  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('В пути вас застанет ночь');
  expect(ui.element.textContent).not.toContain('Дозора и вооружённых людей не видно.');
  expect(ui.element.textContent).toContain('Пока не удалось осмотреть дорогу.');
  movement.haltedJourney = { siteId: 'hidden', remainingMs: '25000' };
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('Продолжить путь');
});

it('clears observed road groups on lost contact, including when a poll stalls', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  surroundingsState.sightings = [
    { id: 'watch', kind: 'PATROL', state: 'IDLE', point: { xMicroFp: '0', zMicroFp: '0' } },
  ];
  const ui = await mount();
  expect(ui.element.textContent).toContain('Дозор на стоянке');
  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.textContent).not.toContain('Дозор');
  surroundingsState.stale = false;
  await ui.rerender({});
  expect(ui.element.textContent).toContain('Дозор');
  await act(async () => vi.advanceTimersByTimeAsync(18_000));
  expect(ui.element.textContent).not.toContain('Дозор');
});

it('prefers fresh road contacts, then shows dated memory without actions after sight is lost', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  surroundingsState.observedAt = '10000';
  surroundingsState.sightings = [
    { id: 'live-watch', kind: 'PATROL', state: 'IDLE', point: { xMicroFp: '0', zMicroFp: '0' } },
  ];
  surroundingsState.lastRoadSightings = [
    {
      kind: 'PATROL',
      point: { xMicroFp: '0', zMicroFp: '0' },
      observedAtMs: '5000',
      expiresAtMs: '305000',
    },
    {
      kind: 'ARMED_GROUP',
      point: { xMicroFp: '6553600', zMicroFp: '-6553600' },
      observedAtMs: '4000',
      expiresAtMs: '304000',
    },
  ];
  const ui = await mount();
  expect(ui.element.querySelector('.road-observation')?.textContent).toContain('Дозор на стоянке');
  expect(ui.element.querySelector('.road-memory')?.textContent).toContain(
    'Вооружённый отряд видели',
  );
  expect(ui.element.querySelector('.road-memory')?.textContent).not.toContain('Дозор видели');

  surroundingsState.stale = true;
  await ui.rerender({});
  expect(ui.element.querySelector('.road-observation')).toBeNull();
  const memory = ui.element.querySelectorAll('.road-memory');
  expect(memory).toHaveLength(2);
  expect(memory[0]?.textContent).toContain('Дозор видели');
  expect(memory[1]?.textContent).toContain('Вооружённый отряд видели');
  expect(memory[0]?.textContent).toMatch(/5\s*с/);
  expect(ui.element.querySelectorAll('.road-memory button')).toHaveLength(0);
});

it('does not count the wait for a slow response twice against a remembered point', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  surroundingsState.requestTime = -21_000;
  surroundingsState.observedAt = '295000';
  const point = { xMicroFp: '0', zMicroFp: '0' };
  surroundingsState.sightings = [{ id: 'watch', kind: 'PATROL', state: 'MOVING', point }];
  surroundingsState.lastRoadSightings = [
    { kind: 'PATROL', point, observedAtMs: '295000', expiresAtMs: '595000' },
    { kind: 'ARMED_GROUP', point, observedAtMs: '0', expiresAtMs: '300000' },
  ];
  const ui = await mount();
  expect(ui.element.querySelector('.road-observation')).toBeNull();
  expect(ui.element.textContent).toContain('Вооружённый отряд видели 4 мин 55 с назад.');
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  expect(ui.element.textContent).not.toContain('Вооружённый отряд видели');
  expect(ui.element.querySelectorAll('.road-memory')).toHaveLength(1);
});

it('hides expired road memory and does not invent memory for older payloads', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  surroundingsState.stale = true;
  surroundingsState.observedAt = '10000';
  surroundingsState.lastRoadSightings = [
    {
      kind: 'ARMED_GROUP',
      point: { xMicroFp: '6553600', zMicroFp: '0' },
      observedAtMs: '5000',
      expiresAtMs: '20000',
    },
  ];
  const ui = await mount();
  expect(ui.element.querySelector('.road-memory')?.textContent).toContain(
    'Вооружённый отряд видели',
  );

  await act(async () => vi.advanceTimersByTimeAsync(10_000));
  expect(ui.element.querySelector('.road-memory')).toBeNull();

  surroundingsState.lastRoadSightings = undefined;
  surroundingsState.observedAt = '12000';
  await ui.rerender({});
  expect(ui.element.querySelector('.road-memory')).toBeNull();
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

it('keeps the place open while an order only changes the company, and not when it moves', async () => {
  paintedMap.enabled = true;
  const ui = await mount();
  await ui.click('Место');
  const scene = () => ui.element.querySelector('[aria-label^="Локация:"]');
  const open = scene();
  expect(open).not.toBeNull();
  await ui.rerender({ world: { ...props.world, publicRevision: '1' } });
  expect(scene()).toBe(open);
  const party = { ...props.world.party!, location: 'bereznyak' };
  await ui.rerender({ world: { ...props.world, publicRevision: '1', party } });
  expect(scene()).toBeNull();
  movement.revision = '1';
  await ui.rerender({});
  expect(scene()?.getAttribute('aria-label')).toBe('Локация: Березняк');
});

it('reviews only present field fighters and actual equipped hands before a painted departure', async () => {
  paintedMap.enabled = true;
  const fighters = ['Лада', 'Иван', 'Запасной', 'Павшая'].map((name, index) => ({
    name,
    sex: index === 3 || index === 0 ? ('female' as const) : ('male' as const),
    characterId: name,
    nicknameTextKey: index < 2 ? 'nickname.resilient' : null,
    perkIds: [],
    skills:
      name === 'Лада' || name === 'Запасной'
        ? [{ skillId: 'medicine', level: 3 }]
        : name === 'Иван'
          ? [{ skillId: 'medicine', level: 0 }]
          : [],
    knownStatus: name === 'Запасной' ? ('OUT_OF_CONTACT' as const) : ('AVAILABLE' as const),
    inFieldParty: index !== 2,
  }));
  const blade = gear('blade', 'sword', 'Лада', 'MAIN_HAND', { requiresOffHand: 'shield' });
  const holdings = {
    ...emptyHoldings(),
    cashQ: '700000000',
    people: fighters.map(({ characterId }) => ({
      characterId,
      fallen: characterId === 'Павшая',
      currentHealth: characterId === 'Иван' ? 100 : 55,
      maximumHealth: 100,
      currentStamina: characterId === 'Лада' ? 25 : 60,
      maximumStamina: 100,
      conditions: ['Лада', 'Иван'].includes(characterId)
        ? ['minor-field-wound', 'minor-field-wound']
        : [],
    })),
    supplies: { rations: 4, people: 2, days: 2.5 },
    items: [
      blade,
      { ...blade, itemId: 'carried', carrierCharacterId: 'Иван', equippedBy: null },
      {
        ...blade,
        itemId: 'carried-shield',
        definitionId: 'shield',
        slot: 'OFF_HAND' as const,
        carrierCharacterId: 'Иван',
        equippedBy: null,
      },
      {
        ...blade,
        itemId: 'helmet-zero',
        definitionId: 'simple-helmet',
        carrierCharacterId: 'Лада',
        equippedBy: 'Лада',
        slot: 'HEAD' as const,
        currentCondition: 0,
        maximumCondition: 40,
      },
      {
        ...blade,
        itemId: 'coat-damaged',
        definitionId: 'padded-coat',
        carrierCharacterId: 'Иван',
        equippedBy: 'Иван',
        slot: 'BODY' as const,
        currentCondition: 12,
        maximumCondition: 60,
      },
    ],
  };
  const command = vi.fn();
  const flushFrame = captureFrames();
  const ui = await mount({
    company: { ...props.company, characters: fighters },
    holdings,
    onEquip: command,
    onJoinFieldParty: command,
    onTravel: command,
    onToggleCamp: command,
  });
  const review = () => ui.element.querySelector('.departure-review');
  expect(review()?.textContent).toContain(
    'Лада · «Живучая» · Выносливость 25 · мало сил для боя · Меч · возьмите щит',
  );
  expect(review()?.textContent?.match(/мало сил/gu)).toHaveLength(1);
  expect(review()?.textContent).toContain('Здоровье 55/100 · Лёгкая рана × 2');
  expect(review()?.textContent?.match(/Лёгкая рана × 2/gu)).toHaveLength(2);
  expect(review()?.textContent).toContain('Броня 0/40 · не защищает');
  expect(review()?.textContent).toContain('В обозе нет ремонтных наборов.');
  expect(review()?.textContent).toContain('Броня 12/60');
  expect(review()?.textContent).toContain(
    'Почти без защиты: Лада · «Живучая», Иван · «Живучий». Число бойцов в заказах',
  );
  expect(review()?.textContent).not.toContain('Здоровье 100/100');
  expect(review()?.textContent).toContain('Иван · «Живучий» · без оружия');
  expect(
    review()?.querySelector('[aria-label="Снаряжение: Иван · «Живучий»"]')?.textContent,
  ).toContain('В сумке: Меч, Щит');
  expect(review()?.textContent).not.toMatch(/Запасной|Павшая/);
  expect(review()?.textContent).toContain('2,5 дн.');
  expect(review()?.textContent).toContain('Цена пайков · Амбар');
  expect(review()?.textContent).not.toContain('Здесь остались ваши вещи');
  await ui.click('Отряд');
  const hints = (name: string) => {
    const person = ui.element.querySelector(`#roster-card-${name}`)!;
    return [...person.querySelectorAll('.person-role')].map((line) => line.textContent);
  };
  expect(hints('Лада')).toContain('Медицина 3 · умеет перевязывать раны');
  expect(hints('Лада')).not.toContain('С мечом и щитом +5 к защите');
  expect(hints('Иван')).toEqual([]);
  expect(hints('Запасной')).toEqual([]);
  await ui.click('Путь');
  const equippedHoldings = {
    ...holdings,
    transfer: {
      containers: [
        { containerId: 'body', kind: 'CORPSE', carrierCharacterId: null, canReceive: false },
      ],
      items: [{ itemId: 'lost', containerId: 'body', quantity: 1 }],
    },
    items: [
      ...holdings.items,
      {
        ...blade,
        itemId: 'lost',
        carrierCharacterId: null,
        equippedBy: null,
        inPartySupply: false,
      },
      {
        ...blade,
        itemId: 'packed',
        definitionId: 'ration',
        carrierCharacterId: null,
        equippedBy: null,
        inPartySupply: true,
      },
      { ...blade, itemId: 'shield', definitionId: 'shield', slot: 'OFF_HAND' as const },
    ],
  };
  await ui.rerender({
    holdings: equippedHoldings,
  });
  expect(review()?.textContent).toContain('мало сил для боя · Меч · Щит');
  expect(review()?.textContent).toContain('Здесь остались ваши вещи');
  expect(review()?.textContent).not.toContain('возьмите щит');
  await ui.click('Снарядить отряд');
  expect(ui.element.querySelector('.company-panel')?.closest('[hidden]')).toBeNull();
  const ivan = [...ui.element.querySelectorAll<HTMLElement>('.person')].find((row) =>
    row.textContent?.includes('Иван'),
  )!;
  expect(ivan.querySelector('.person-name')?.textContent).toContain('Иван · «Живучий»');
  const ivanScroll = vi.fn();
  ivan.scrollIntoView = ivanScroll;
  await flushFrame();
  expect(document.activeElement).toBe(ivan);
  expect(ivanScroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
  expect(hints('Лада')).toContain('С мечом и щитом +5 к защите');
  expect(hints('Лада')).toContain('Медицина 3 · умеет перевязывать раны');
  await ui.rerender({
    holdings: {
      ...equippedHoldings,
      items: [
        ...equippedHoldings.items.filter(
          (item) => item.itemId !== 'blade' && item.itemId !== 'shield',
        ),
        gear('spear', 'spear', 'Лада', 'MAIN_HAND'),
      ],
    },
  });
  expect(hints('Лада')).toContain('Бьёт копьём на две клетки');
  expect(hints('Лада')).not.toContain('С мечом и щитом +5 к защите');

  await ui.click('Путь');
  const lada = [...ui.element.querySelectorAll<HTMLElement>('.person')].find((row) =>
    row.textContent?.includes('Лада'),
  )!;
  const ladaText = lada.textContent;
  expect(lada.querySelector('.person-name')?.textContent).toContain('Лада · «Живучая»');
  expect(ladaText).toContain('Лёгкая рана × 2');
  const ladaScroll = vi.fn();
  lada.scrollIntoView = ladaScroll;
  const namedTrigger = ui.element.querySelector<HTMLButtonElement>(
    'button[aria-label="Снаряжение: Лада · «Живучая»"]',
  );
  expect(namedTrigger).not.toBeNull();
  await act(async () => namedTrigger!.click());
  await flushFrame();
  expect(document.activeElement).toBe(lada);
  expect(ladaScroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
  expect(lada.textContent).toBe(ladaText);
  expect(command).not.toHaveBeenCalled();
  expect(movement.send).not.toHaveBeenCalled();

  const care = ui.element.querySelector('[aria-label="Уход за ранами"]')!.parentElement!;
  care.scrollIntoView = vi.fn();
  await ui.click('Уход за ранами и отдых ↓');
  expect(care.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  expect(document.activeElement).toBe(care);
  const fallen = ui.element.querySelector('.person-dead');
  expect(fallen?.textContent).toContain('Погибла');
  expect(fallen?.querySelector('.meter')).toBeNull();
  expect(ui.element.querySelector('.person-available .meter')).not.toBeNull();
  expect(ui.element.querySelector('ul[aria-label="Обоз"]')?.textContent).toContain('Паёк');
  expect(ui.element.querySelector('ul[aria-label="Обоз"]')?.textContent).not.toContain('Меч');
  await ui.click('Место');
  await ui.click('Снаряжение отряда →');
  await flushFrame();
  expect(document.activeElement).toBe(lada);
  await ui.rerender({
    holdings: {
      ...holdings,
      items: holdings.items.map((item) =>
        item.itemId === 'helmet-zero' ? { ...item, equippedBy: null } : item,
      ),
    },
  });
  await ui.click('Место');
  await ui.click('Снаряжение отряда →');
  await flushFrame();
  expect(document.activeElement).toBe(ivan);
  const placeSlot = vi.fn<ComponentProps<typeof GameShell>['placeSlot']>(() => null);
  const unwounded = holdings.people.map((person) => ({ ...person, conditions: [] }));
  const maimed = unwounded.map((person) => ({ ...person, conditions: ['injury-lost-eye'] }));
  const learned = {
    ...fighters.find((person) => person.name === 'Лада')!,
    backgroundId: 'old-mercenary',
    traits: {
      traitIds: ['trait-weak-sighted', 'trait-hardy'],
      talentAfter: { battles: 2, days: 4 },
    },
  };
  await ui.rerender({
    placeSlot,
    company: {
      ...props.company,
      characters: fighters.map((person) => (person.name === 'Лада' ? learned : person)),
    },
    holdings: { ...holdings, people: maimed },
  });
  expect(lada.querySelector('.person-name')?.textContent).toContain('Лада · «Живучая»');
  expect(lada.querySelector('.person-conditions')?.textContent).toBe(
    'Увечье: потерян глаз (точность −10)',
  );
  expect([...lada.querySelectorAll('.person-traits li')].map((line) => line.textContent)).toEqual([
    'Прошлое: старая наёмница',
    'Характер: подслеповатая (точность −4), двужильная (здоровье +8)',
    'Талант проявится после 2 боёв или через 4 игровых дня',
  ]);
  expect(ivan.querySelector('.person-traits')).toBeNull();
  expect(ui.element.textContent).not.toContain('Уход за ранами и отдых ↓');
  await ui.rerender({ holdings: { ...holdings, people: unwounded } });
  expect(ui.element.textContent).not.toContain('Уход за ранами и отдых ↓');
  await ui.rerender({
    holdings: {
      ...holdings,
      people: unwounded.map((person) => ({
        ...person,
        recovery: {
          assignment: 'FIELD',
          canRest: true,
          canReturnToField: false,
          forecast: { ticks: 4 },
        },
      })),
    },
  });
  await ui.click('Уход за ранами и отдых ↓');
  expect(document.activeElement).toBe(care);
  expect(placeSlot.mock.calls.at(-1)?.[0].restingFighters).toEqual([]);
  await ui.rerender({
    holdings: {
      ...holdings,
      people: unwounded.map((person) => ({
        ...person,
        recovery: { assignment: 'RECOVERY', canRest: false, canReturnToField: true },
      })),
    },
  });
  expect(placeSlot.mock.calls.at(-1)?.[0].restingFighters).toEqual(['Лада', 'Иван']);
  await ui.rerender({ holdings: { ...holdings, wagesOwedQ: '11840000', wagesDueQ: '10000000' } });
  const payroll = ui.element.querySelector('[aria-label="Жалованье"]')!.parentElement!;
  payroll.scrollIntoView = vi.fn();
  Object.defineProperty(payroll.closest('.game-side'), 'scrollHeight', { value: 1200 });
  await ui.click('Жалованье · к выплате 10 кр. ↓');
  expect(document.activeElement).toBe(payroll);
  expect(payroll.scrollIntoView).toHaveBeenCalledWith({ block: 'start', container: 'nearest' });
  expect(command).not.toHaveBeenCalled();
  await ui.rerender({ holdings });
  movement.mode = 'MOVING';
  await ui.rerender({});
  expect(review()).toBeNull();
  movement.mode = 'STATIONARY_SITE';
  await ui.rerender({ holdings: undefined });
  expect(review()).toBeNull();
  expect(ui.element.textContent).not.toContain('Уход за ранами и отдых ↓');
  await ui.click('Место');
  await ui.rerender({
    company: {
      ...props.company,
      runStatus: 'GAME_OVER',
      characters: fighters.map((fighter) => ({ ...fighter, canJoinFieldParty: true })),
    },
    holdings,
  });
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Отряд');
  expect(ui.element.querySelector('.person .gear-action')).toBeNull();
  expect(ui.element.querySelector('.people')?.textContent).not.toContain('Присоединить к отряду');
});

it('shows serviceable armour in a fighter’s bag and focuses the next useful equipment card', async () => {
  paintedMap.enabled = true;
  const fighters = ['Старший', 'Без щита', 'С бронёй'].map((name) => ({
    ...fieldFighter(name),
    sex: 'male' as const,
  }));
  const holdings = {
    ...emptyHoldings(),
    cashQ: '700000000',
    people: fighters.map((fighter) => ({ ...healthyFighter(fighter), currentStamina: 60 })),
    items: [
      gear('first-sword', 'sword', 'Старший', 'MAIN_HAND', { requiresOffHand: 'shield' }),
      gear('first-shield', 'shield', 'Старший', 'OFF_HAND'),
      gear('worn-coat', 'padded-coat', 'Старший', 'BODY', { condition: [30, 40] }),
      gear('spare-coat', 'padded-coat', 'Старший', 'BODY', { packed: true }),
      gear('missing-shield-sword', 'sword', 'Без щита', 'MAIN_HAND', { requiresOffHand: 'shield' }),
      gear('armoured-sword', 'sword', 'С бронёй', 'MAIN_HAND', { requiresOffHand: 'shield' }),
      gear('armoured-shield', 'shield', 'С бронёй', 'OFF_HAND'),
      gear('packed-helmet', 'simple-helmet', 'С бронёй', 'HEAD', {
        packed: true,
        condition: [18, 20],
      }),
      gear('packed-helmet-copy', 'simple-helmet', 'С бронёй', 'HEAD', {
        packed: true,
        condition: [20, 20],
      }),
      gear('packed-coat', 'padded-coat', 'С бронёй', 'BODY', { packed: true, condition: [1, 40] }),
      gear('broken-armour', 'broken-armour', 'С бронёй', 'BODY', {
        packed: true,
        condition: [0, 40],
      }),
      gear('other-owner', 'other-owner-armour', 'Чужой', 'HEAD', { packed: true }),
      gear('wagon-stock', 'wagon-armour', null, 'BODY'),
    ],
  };
  const command = vi.fn();
  const flushFrame = captureFrames();
  const hunt = 'ci.m1.sheepfold.01';
  const placeSlot = vi.fn<ComponentProps<typeof GameShell>['placeSlot']>(
    ({ renderHuntEquipment }) => (
      <section id={`contract-card-${hunt}`} tabIndex={-1}>
        {renderHuntEquipment?.(hunt)}
      </section>
    ),
  );
  const ui = await mount({
    placeSlot,
    company: { ...props.company, characters: fighters },
    holdings,
    onEquip: command,
    onTravel: command,
  });
  const review = ui.element.querySelector('.departure-review')!;
  const named = (name: string) =>
    review.querySelector<HTMLButtonElement>(`button[aria-label="Снаряжение: ${name}"]`)!;
  const first = named('Старший');
  const packed = named('С бронёй');
  const packedNote = [...packed.querySelectorAll('.person-warning')].find((node) =>
    node.textContent?.includes('В сумке'),
  );
  expect(packedNote?.textContent).toContain('В сумке');
  expect(packedNote?.textContent).toContain('Простой шлем');
  expect(packedNote?.textContent).toContain('Стёганка');
  expect(packedNote?.textContent?.match(/Простой шлем/gu)).toHaveLength(1);
  expect(packedNote?.textContent).not.toMatch(/broken-armour|other-owner-armour|wagon-armour/);
  expect(first.textContent).not.toContain('В сумке');

  const focusRoster = async (name: string) => {
    const row = [...ui.element.querySelectorAll<HTMLElement>('.person')].find((person) =>
      person.textContent?.includes(name),
    )!;
    row.scrollIntoView = vi.fn();
    await flushFrame();
    expect(document.activeElement).toBe(row);
  };
  const localCard = ui.element.querySelector<HTMLElement>('.hunt-equipment')!.parentElement!;
  const register = placeSlot.mock.calls.at(-1)![0].onLocalHunt!;
  await act(async () => register(hunt, true));
  await ui.click('Место');
  expect(localCard.textContent).toContain('для боя возьмите щит');
  expect(localCard.textContent).toContain('Простой шлем, Стёганка');
  expect(localCard.textContent).not.toMatch(/Старший|other-owner|wagon-armour/);
  const morale = async (value: number | null, fallen = false) => {
    await ui.rerender({
      holdings: {
        ...holdings,
        people: holdings.people.map((person) =>
          person.characterId === 'Старший'
            ? { ...person, currentMorale: value, maximumMorale: 100, fallen }
            : person,
        ),
      },
    });
  };
  await morale(0);
  expect(localCard.textContent).toContain('Старший · Мораль 0 · возможна паника');
  expect(localCard.textContent).toContain('не может атаковать или применять приёмы');
  expect(named('Старший').textContent).toContain('Мораль 0');
  expect(ui.element.querySelector('.meter-morale')?.textContent).toContain('0/100');
  await morale(20);
  expect(localCard.textContent).toContain('Мораль 20 · возможна паника');
  await morale(21);
  expect(localCard.textContent).not.toContain('Старший');
  await morale(0, true);
  expect(localCard.textContent).not.toContain('Старший');
  expect(ui.element.querySelector('.meter-morale')).toBeNull();
  await morale(null);
  expect(localCard.textContent).not.toContain('возможна паника');
  expect(command).not.toHaveBeenCalled();
  localCard.scrollIntoView = vi.fn();
  await act(async () => localCard.querySelector('button')!.click());
  await focusRoster('Без щита');
  // Equipping refreshes the world revision before the location and card catch up.
  await act(async () => register(hunt, false));
  expect(ui.element.querySelector('.return-hunt')).toBeNull();
  await act(async () => register(hunt, true));
  await ui.click('← К поручению');
  await flushFrame();
  expect(document.activeElement).toBe(localCard);
  expect(ui.element.querySelector('.return-hunt')).toBeNull();
  await ui.rerender({ companyReadFailed: true });
  expect(localCard.textContent).toContain('Не удалось проверить снаряжение');
  expect(localCard.textContent).not.toContain('Без щита');
  await ui.rerender({
    companyReadFailed: false,
    holdings: {
      ...holdings,
      items: holdings.items.filter((gear) => gear.slot !== 'MAIN_HAND'),
    },
  });
  expect(localCard.textContent).toContain('с одним щитом в бой не пустят');
  expect(localCard.textContent).toContain('будет драться кулаками');
  const incompatible = [
    { ...gear('blade', 'raider-weapon', 'Старший', 'MAIN_HAND'), hands: 1 as const },
    gear('shield', 'shield', 'Старший', 'OFF_HAND'),
    { ...gear('spear', 'spear', 'Старший', 'MAIN_HAND', { packed: true }), hands: 2 as const },
  ];
  await ui.rerender({ holdings: { ...holdings, items: incompatible } });
  expect(localCard.textContent).toContain('с этим оружием и щитом в бой не пустят');
  expect(localCard.textContent).toContain('доспех не защищает');
  expect(ui.element.querySelector('.departure-review')?.textContent).toContain(
    'с этим оружием и щитом в бой не пустят',
  );
  expect(ui.element.querySelector('.person')?.textContent).toContain('уберите щит в обоз');
  await ui.click('Путь');
  await ui.click('Первые шаги');
  const tip = () => ui.element.querySelector('.first-steps')?.textContent;
  expect(tip()).toContain('В сумке — копьё');
  await ui.rerender({ holdings: { ...holdings, items: incompatible.slice(1) } });
  expect(tip()).toContain('В сумке — копьё');
  expect(ui.element.querySelector('.person')?.textContent).toContain('щит вернётся в обоз');
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [
        gear('shield', 'shield', 'Старший', 'OFF_HAND', { packed: true }),
        { ...gear('spear', 'spear', 'Старший', 'MAIN_HAND'), hands: 2 },
      ],
    },
  });
  expect(ui.element.querySelector('.person')?.textContent).toContain('оружие вернётся в обоз');
  expect(localCard.textContent).not.toContain('с этим оружием и щитом в бой не пустят');
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [
        gear('blade', 'sword', 'Старший', 'MAIN_HAND', { requiresOffHand: 'shield' }),
        gear('wrong', 'other-shield', 'Старший', 'OFF_HAND'),
        gear('carried', 'shield', 'Старший', 'OFF_HAND', { packed: true }),
      ],
    },
  });
  expect(tip()).toContain('В сумке — щит');
  await ui.click('Скрыть');
  await ui.rerender({ holdings });
  await ui.click('Путь');
  await ui.click('Снарядить отряд');
  await focusRoster('Без щита');
  await ui.click('Путь');
  await ui.rerender({
    holdings: {
      ...holdings,
      items: [...holdings.items, gear('missing-shield', 'shield', 'Без щита', 'OFF_HAND')],
    },
  });
  await ui.click('Снарядить отряд');
  await focusRoster('С бронёй');
  expect(
    document.activeElement?.querySelector('[aria-label="надеть · Стёганка · С бронёй"]'),
  ).not.toBeNull();

  expect(command).not.toHaveBeenCalled();
  expect(movement.send).not.toHaveBeenCalled();
});

it('does not send a fallen company back for supplies, recovery or a new watch posting', async () => {
  const placeSlot = vi.fn(
    (_context: Parameters<ComponentProps<typeof GameShell>['placeSlot']>[0]) => null,
  );
  const retry = vi.fn();
  const ui = await mount({
    placeSlot,
    initialTab: 'place',
    onRetryCompanyAction: retry,
    companyActionPending: true,
    companyActionMessage: 'Проверяем сохранённый приказ…',
    company: { ...props.company, runStatus: 'GAME_OVER' },
    holdings: {
      cashQ: '800000000',
      wallets: [],
      items: [],
      people: [],
      fieldCamp: false,
      wagesOwedQ: '0',
      wagesDueQ: '0',
      supplies: { people: 0, rations: 27, days: 0 },
    },
    onGuardServiceCommand: vi.fn(),
  });
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Отряд');
  expect(ui.element.querySelector('.tabs')?.textContent).toBe('ЖурналОтряд');
  expect(ui.element.querySelector('.travel-panel')).toBeNull();
  expect(ui.element.querySelector('.map-frame')?.hasAttribute('inert')).toBe(true);
  await ui.click('Повторить сохранённый приказ');
  expect(retry).toHaveBeenCalledOnce();
  const roster = ui.element.querySelector('.company-panel');
  expect(roster?.textContent).toContain('Путь компании завершён');
  expect(roster?.textContent).toContain('800 кр.');
  expect(roster?.textContent).not.toMatch(
    /для 0 чел|Купить припасы|Передать вещи|Уход за ранами|На отдыхе боец|Служба в караульне/,
  );
  await ui.click('Журнал');
  expect(ui.element.querySelector('.tab-active')?.textContent).toBe('Журнал');
  expect(ui.element.querySelector('.place-panel')?.hasAttribute('hidden')).toBe(true);
  expect(ui.element.querySelector('.camp-row')).toBeNull();
  expect(ui.element.querySelector('#place-contracts')?.closest('[hidden]')).toBeNull();
  const context = placeSlot.mock.calls.at(-1)?.[0];
  expect(context).toMatchObject({ companyRunEnded: true, canVisit: false, visit: null });
  expect(context?.objectiveTravel).toBeUndefined();
  expect(movement.send).not.toHaveBeenCalled();
});

it('warns of a pursuit on every page, takes orders, and opens the battle once', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  movement.mode = 'MOVING';
  const point = { xMicroFp: '6553600', zMicroFp: '-6553600' };
  const road: RoadBandDto = {
    carriesParcel: false,
    leadsPeople: false,
    schemaVersion: 1,
    serverTimeMs: '0',
    bands: [
      {
        bandId: 'south-road',
        foes: [{ kind: 'AXEMAN', count: 2 }],
        advice: 'TWO',
        point,
        moving: true,
        distanceFp: 281,
        busy: false,
        pursuing: false,
        attacked: false,
      },
    ],
    pursued: false,
    truce: null,
    encounterId: null,
    lastBattle: null,
  };
  let answer: RoadBandDto = road;
  const fetch = vi.fn((url: string, _init?: RequestInit) =>
    Promise.resolve(
      url.includes('/world/road-band')
        ? new Response(JSON.stringify(answer))
        : new Response('{}', { status: 404 }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  const onBandBattle = vi.fn();
  const next = async (change: Partial<RoadBandDto>) => {
    answer = { ...road, ...change };
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
  };
  // The slower survey still shows the same people as strangers.
  surroundingsState.sightings = [{ id: 'group-v1', kind: 'ARMED_GROUP', state: 'MOVING', point }];
  const armed = fieldFighter('Лада', 'armed');
  const unarmed = fieldFighter('Иван', 'unarmed');
  const kit = [
    gear('blade', 'sword', 'armed', 'MAIN_HAND'),
    gear('coat', 'padded-coat', 'armed', 'BODY'),
  ];
  const holdings = {
    ...emptyHoldings(),
    items: kit,
    people: [{ ...healthyFighter(armed), currentStamina: 39 }, healthyFighter(unarmed)],
  };
  const ui = await mount({
    company: { ...props.company, characters: [armed, unarmed] },
    holdings,
    onBandBattle,
    bandLoot: (instanceId) => <output>Добыча {instanceId}</output>,
  });
  await next({});
  expect(ui.element.textContent).toContain(
    'Двое с топорами к юго-востоку от вас, до них шагов 180.',
  );
  expect(ui.element.querySelector('.road-band')?.textContent).toContain(
    'Хватит двоих бойцов.Без оружия: Иван. Почти без защиты: Иван. Мало сил: Лада. Число',
  );
  expect(ui.element.textContent).toContain('За вами пока не идут.');
  expect(ui.element.textContent).not.toContain('Вооружённый отряд');

  await ui.click('Отряд');
  await next({ pursued: true, bands: [{ ...road.bands[0]!, pursuing: true }] });
  expect(ui.element.querySelector('[role="alert"]')?.textContent).toContain('За вами погоня');
  await ui.click('Повернуть в поселение · Северный Двор');
  expect(movement.send).toHaveBeenLastCalledWith(
    expect.objectContaining({ target: { kind: 'SITE', siteId: 'severny-dvor' } }),
  );
  await ui.click('Напасть первыми');
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining('/world/road-band/attack'),
    expect.objectContaining({ body: JSON.stringify({ schemaVersion: 1, bandId: 'south-road' }) }),
  );
  expect(movement.send).toHaveBeenLastCalledWith(
    expect.objectContaining({ target: { kind: 'TERRAIN', xFp: 100, zFp: -100 } }),
  );
  await next({ pursued: true, bands: [] });
  expect(ui.element.textContent).toContain('погоню не видно, но она не отстала');

  await ui.click('Место');
  await next({ bands: [], encounterId: 'battle' });
  await next({ bands: [], encounterId: 'battle' });
  expect(onBandBattle).toHaveBeenCalledTimes(1);

  movement.mode = 'STATIONARY_TERRAIN';
  await next({
    bands: [],
    lastBattle: { instanceId: 'ci.m1.band-south-road.4', won: true },
    truce: { reason: 'WIN', untilMs: '300000' },
  });
  expect(ui.element.textContent).toContain('Вы победили');
  expect(ui.element.textContent).toContain('Добыча ci.m1.band-south-road.4');
  await next({ bands: [], truce: { reason: 'REFUSED', untilMs: '300000' } });
  expect(ui.element.textContent).toContain('отряд не готов к бою');
  await next({ bands: [] });
  expect(ui.element.querySelector('.road-band')).toBeNull();
});

it('stops saying that the player is here once the page has lost his battle', async () => {
  vi.useFakeTimers();
  paintedMap.enabled = true;
  const fetch = vi.fn((_url: string) => Promise.resolve(new Response('{}', { status: 500 })));
  vi.stubGlobal('fetch', fetch);
  const questions = () => fetch.mock.calls.filter(([url]) => url.includes('/world/road-band'));
  await mount({ battleLinked: false });
  await act(async () => vi.advanceTimersByTimeAsync(30_000));
  expect(questions()).toHaveLength(0);
  await mount({ battleLinked: true });
  await act(async () => vi.advanceTimersByTimeAsync(30_000));
  expect(questions().length).toBeGreaterThan(3);
});
