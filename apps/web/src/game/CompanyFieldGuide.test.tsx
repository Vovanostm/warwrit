// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { CompanyFieldGuide } from './CompanyFieldGuide.js';

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  container?.remove();
  container = undefined;
  vi.unstubAllGlobals();
});

it('shows empty/loading states, retries failures and clears the previous company scope', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ companyId: 'company-a', entries: [] }),
    })
    .mockImplementationOnce(() => new Promise(() => {}));
  vi.stubGlobal('fetch', fetchMock);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(<CompanyFieldGuide accountId="account-a" companyId="company-a" />),
  );
  expect(container.textContent).toContain('Не удалось открыть справочник');
  const retry = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Повторить',
  );
  expect(retry).toBeDefined();
  await act(async () => retry?.click());
  await act(async () => Promise.resolve());
  expect(container.textContent).toContain('Пока нет записей о встречах');

  await act(async () =>
    root?.render(<CompanyFieldGuide accountId="account-b" companyId="company-b" />),
  );
  expect(container.textContent).toContain('Сверяем записи');
  expect(container.textContent).not.toContain('Пока нет записей');
});

it('renders recorded species using the public wolf and mill beast art', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        companyId: 'company-a',
        entries: [
          { speciesId: 'wolf', encounterCount: 2 },
          { speciesId: 'mill-beast', encounterCount: 1 },
        ],
      }),
    }),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(<CompanyFieldGuide accountId="account-a" companyId="company-a" />),
  );
  await act(async () => Promise.resolve());
  expect(container.textContent).toContain('Волк');
  expect(container.textContent).toContain('Мельничная тварь');
  expect(container.querySelector('[data-creature-profile="B001"]')).not.toBeNull();
  expect(container.querySelector('[data-creature-profile="B053"]')).not.toBeNull();
});

it('ignores a late response and fails closed on a different company after refresh', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let finishOld!: (result: unknown) => void;
  const old = new Promise((resolve) => {
    finishOld = resolve;
  });
  const wolf = {
    ok: true,
    json: async () => ({
      companyId: 'company-a',
      entries: [{ speciesId: 'wolf', encounterCount: 3 }],
    }),
  };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(old)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ companyId: 'company-b', entries: [] }),
      })
      .mockResolvedValueOnce(wolf),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root?.render(<CompanyFieldGuide accountId="a" companyId="company-a" />));
  await act(async () => root?.render(<CompanyFieldGuide accountId="b" companyId="company-b" />));
  await act(async () => finishOld(wolf));
  expect(container.textContent).toContain('Пока нет записей');
  await act(async () => container?.querySelector('button')?.click());
  expect(container.textContent).toContain('Не удалось открыть');
  expect(container.textContent).not.toContain('Волк');
});
