// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  CompanyHoldingsDto,
  CompanyOpeningOptionsResponseDto,
  CompanySummaryDto,
} from '@warwrit/protocol';
import { App } from './App.js';
import { CompanyPanel } from './game/CompanyPanel.js';
import { saveWorldTravelAttempt } from './world-travel-attempt.js';

// The real roster panel without the map canvas around it.
vi.mock('./game/GameShell.js', () => ({
  GameShell: (props: {
    company: CompanySummaryDto;
    holdings: CompanyHoldingsDto | undefined;
    travelPending: boolean;
  }) => (
    <main data-testid="game-shell" data-company={props.company.companyId}>
      {props.travelPending && <p>Старый приказ ждёт ответа</p>}
      <CompanyPanel
        accountId="account-1"
        company={props.company}
        holdings={props.holdings}
        ticksPerDay={1000}
        msPerTick={21600}
        onRefreshItems={() => {}}
        supplyVenueName="Базар"
        canBuySupplies={false}
        onBuySupplies={() => {}}
        equipBusy={false}
        onEquip={() => {}}
        onRepairItem={() => {}}
        onJoinFieldParty={() => {}}
      />
    </main>
  ),
}));

const opening: CompanyOpeningOptionsResponseDto['opening'] = {
  candidateSetId: 'options-2',
  companyId: 'company-2',
  origin: { id: 'broken-company', label: 'Разорившаяся дружина' },
  culture: { id: 'north', label: 'Северная культура' },
  homeland: { id: 'severny-dvor', label: 'Северный Двор' },
  familyStory: { id: 'no-present-kin', label: 'Без близких рядом' },
  bannerId: 'broken-company',
  leaderDefaults: {
    sex: 'male',
    birthCultureId: 'north',
    birthplaceId: 'severny-dvor',
    originId: 'broken-company',
    speciesId: 'human',
    bornAt: '0',
  },
  startingAssets: { crowns: 900, signingCrowns: 50, rations: 30 },
  candidates: [
    { characterId: 'rell', templateId: 'front', name: 'Релл', sex: 'male' },
    { characterId: 'mora', templateId: 'reach', name: 'Мора', sex: 'female' },
    { characterId: 'kest', templateId: 'support', name: 'Кест', sex: 'male' },
  ],
  selection: { minCount: 1, maxCount: 2 },
  availability: { allCanonicalPlayerChoicesOpen: false },
};

const response = (body: unknown, status = 200): Response =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

afterEach(() => {
  if (root) act(() => root.unmount());
  host?.remove();
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('leaves a finished company for the ordinary creation and opens only the new one', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let companyId = 'company-1';
  const bodies: string[] = [];
  const worldReads: (string | null)[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/session')) return response({ accountId: 'account-1' });
    if (url.endsWith('/company'))
      return response({
        schemaVersion: 1,
        company: {
          companyId,
          revision: '1',
          companyPresentation: null,
          leaderId: null,
          runStatus: companyId === 'company-1' ? 'GAME_OVER' : 'ACTIVE',
          characters: [],
        },
        holdings: { cashQ: '0', wallets: [], items: [], people: [], wagesOwedQ: '0' },
      });
    if (url.endsWith('/world/party')) {
      worldReads.push(new Headers(init?.headers).get('x-warwrit-expected-company-id'));
      return response({
        schemaVersion: 1,
        worldTick: '1',
        publicRevision: '1',
        party: null,
        route: null,
        availableDepartures: [],
      });
    }
    if (url.endsWith('/company/opening-options'))
      return response({ schemaVersion: 1, opening }, companyId === 'company-1' ? 200 : 409);
    if (url.endsWith('/company/commands')) {
      bodies.push(String(init?.body));
      // The server saved the first request, but its answer was lost on the way.
      if (bodies.length === 1) throw new Error('response lost');
      companyId = 'company-2';
      const { commandId } = JSON.parse(bodies[0]!) as { commandId: string };
      return response({ commandId, ok: true, publicRevision: '1' });
    }
    return response({}, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  // An order the finished company sent without hearing back.
  const oldOrder = {
    schemaVersion: 2,
    commandId: 'old-order',
    expectedPublicRevision: '1',
    expectedRouteEpoch: '0',
    purpose: 'NEW',
    edgeIds: ['old-road'],
  } as const;
  saveWorldTravelAttempt(window.sessionStorage, {
    scope: { accountId: 'account-1', companyId: 'company-1' },
    request: oldOrder,
    body: JSON.stringify(oldOrder),
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find((entry) => entry.textContent?.trim() === label);
  const type = async (name: string, value: string) => {
    const field = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  await act(async () => root.render(<App />));
  expect(host.querySelector('[data-company="company-1"]')).not.toBeNull();
  expect(host.textContent).toContain('Старый приказ ждёт ответа');
  expect(host.textContent).toContain(
    'Новая компания начнёт с нуля: деньги, вещи, люди и заказы к ней не перейдут.',
  );
  expect(fetchMock.mock.calls.map(([url]) => String(url))).not.toContain(
    '/api/company/opening-options',
  );

  await act(async () => button('Собрать новую компанию')!.click());
  expect(host.querySelector('[data-testid="game-shell"]')).toBeNull();
  expect(host.querySelector('h1')?.textContent).toBe('Соберите компанию');
  await type('leaderName', 'Алда');
  await type('companyName', 'Вторая рота');
  await act(async () => host.querySelector<HTMLInputElement>('.candidate-choice input')!.click());
  await act(async () => button('Открыть компанию')!.click());
  expect(host.textContent).toContain('Повторите сохранение с тем же отрядом.');
  await act(async () => button('Повторить сохранение компании')!.click());

  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toBe(bodies[0]);
  expect(host.querySelector('[data-company="company-2"]')).not.toBeNull();
  expect(host.querySelector('[data-company="company-1"]')).toBeNull();
  expect(worldReads.at(-1)).toBe('company-2');
  expect(host.textContent).not.toMatch(/Старый приказ ждёт ответа|Путь компании завершён/u);
  expect(button('Собрать новую компанию')).toBeUndefined();
});
