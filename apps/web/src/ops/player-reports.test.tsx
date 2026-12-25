// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GameErrorBoundary } from './GameErrorBoundary.js';
import { installClientErrorReports } from './player-reports.js';
import { ReportProblem } from './ReportProblem.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
installClientErrorReports();

let host: HTMLDivElement;
let root: Root;
let status = 204;
const fetcher = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status }));
const sent = () =>
  fetcher.mock.calls.map(([url, init]) => ({
    url,
    ...(JSON.parse(String(init.body)) as Record<string, unknown>),
  }));

beforeEach(() => {
  status = 204;
  sessionStorage.clear();
  vi.stubGlobal('fetch', fetcher);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  fetcher.mockClear();
});

it('sends written feedback with the open screen and keeps the text when sending fails', async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  await act(async () => root.render(<ReportProblem screen="travel" />));
  await act(async () => host.querySelector('button')!.click());
  const field = host.querySelector('textarea')!;
  const write = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => {
    write.call(field, '  Мост не пускает отряд ');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const submit = () => act(async () => host.querySelector('form')!.requestSubmit());

  status = 500;
  await submit();
  expect(field.value).toContain('Мост не пускает отряд');
  expect(host.querySelector('[role=status]')?.textContent).toContain('не отправлено');
  status = 204;
  await submit();
  expect(field.value).toBe('');
  expect(sent().at(-1)).toEqual({
    url: '/api/feedback',
    text: 'Мост не пускает отряд',
    screen: 'travel',
    buildId: 'dev',
  });
});

it('replaces a broken screen with a reload action and reports it once', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = (): never => {
    throw new Error('broken panel');
  };
  await act(async () =>
    root.render(
      <GameErrorBoundary>
        <Broken />
      </GameErrorBoundary>,
    ),
  );
  expect(host.querySelector('button')?.textContent).toBe('Обновить страницу');
  window.dispatchEvent(new ErrorEvent('error', { error: new Error('broken panel') }));
  expect(sent()).toMatchObject([
    { url: '/api/client-errors', kind: 'render', message: 'Error: broken panel', screen: 'start' },
  ]);
  quiet.mockRestore();
});

it('caps window errors per session and ignores extensions and cancelled requests', () => {
  const fail = (message: string, filename = '') =>
    window.dispatchEvent(new ErrorEvent('error', { error: new Error(message), filename }));
  fail('from an extension', 'chrome-extension://abc/content.js');
  fail('ResizeObserver loop completed with undelivered notifications.');
  const cancelled = new Event('unhandledrejection') as Event & { reason: unknown };
  cancelled.reason = new DOMException('The user aborted a request.', 'AbortError');
  window.dispatchEvent(cancelled);
  expect(fetcher).not.toHaveBeenCalled();
  for (let i = 0; i < 30; i++) fail(`failure ${i}`);
  expect(fetcher).toHaveBeenCalledTimes(10);
});
