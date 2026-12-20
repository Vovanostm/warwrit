// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App.js';

vi.mock('./game/GameShell.js', () => ({
  GameShell: () => <main data-testid="game-shell">Company map</main>,
}));

vi.mock('./EncounterPanel.js', () => ({
  EncounterPanel: ({
    onReturn,
    scope,
  }: {
    onReturn: () => void;
    scope: { accountId: string; companyId: string };
  }) => (
    <section data-testid="encounter-panel" data-scope={`${scope.accountId}:${scope.companyId}`}>
      <button type="button" onClick={() => onReturn()}>
        Return to company
      </button>
    </section>
  ),
}));

const companyResponse = (inBattle: boolean) => ({
  schemaVersion: 1,
  company: {
    companyId: 'company-1',
    revision: inBattle ? '4' : '5',
    companyPresentation: null,
    leaderId: 'fighter-1',
    runStatus: 'ACTIVE',
    characters: [],
  },
  holdings: {
    cashQ: '0',
    wallets: [],
    items: [],
    people: [],
    care: { readiness: { inBattle, waiting: [], recovering: [], restOnly: [] }, treatments: [] },
  },
});

const response = (body: unknown): Response =>
  ({ ok: true, status: 200, json: async () => body }) as Response;

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

afterEach(() => {
  if (root) act(() => root.unmount());
  host?.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('restores the encounter before the map, then rereads the company on return', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let companyReads = 0;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/session')) return response({ accountId: 'account-1' });
    if (url.endsWith('/company')) return response(companyResponse(++companyReads === 1));
    if (url.endsWith('/world/party'))
      return response({
        schemaVersion: 1,
        worldTick: '1',
        publicRevision: '1',
        party: null,
        route: null,
        availableDepartures: [],
      });
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);

  await act(async () => {
    root.render(<App />);
  });

  expect(host.querySelector('[data-testid="encounter-panel"]')?.getAttribute('data-scope')).toBe(
    'account-1:company-1',
  );
  expect(host.querySelector('[data-testid="game-shell"]')).toBeNull();
  expect(companyReads).toBe(1);
  expect(fetchMock.mock.calls.map(([url]) => String(url))).not.toContain('/api/world/party');

  await act(async () => {
    host.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  // The map also refreshes the roster after the first world read.
  const calls = fetchMock.mock.calls.map(([url]) => String(url));
  expect(calls.filter((url) => url.endsWith('/company'))).toHaveLength(3);
  expect(
    calls.slice(0, calls.indexOf('/api/world/party')).filter((url) => url.endsWith('/company')),
  ).toHaveLength(2);
  expect(host.querySelector('[data-testid="game-shell"]')).not.toBeNull();
});
