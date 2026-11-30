import { afterEach, expect, it, vi } from 'vitest';
import { retainRecentSandboxComponentTimings } from './sandbox-component-timings.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('bounds only the buffered React component track and stops watching after cleanup', () => {
  const observe = vi.fn();
  const disconnect = vi.fn();
  let deliver: ((list: { getEntries(): readonly unknown[] }) => void) | undefined;
  class Observer {
    static readonly supportedEntryTypes = ['measure'];
    constructor(callback: NonNullable<typeof deliver>) {
      deliver = callback;
    }
    readonly observe = observe;
    readonly disconnect = disconnect;
  }
  vi.stubGlobal('PerformanceObserver', Observer);
  const clear = vi.spyOn(performance, 'clearMeasures').mockImplementation(() => undefined);
  const stop = retainRecentSandboxComponentTimings();
  expect(observe).toHaveBeenCalledWith({ type: 'measure', buffered: true });

  const component = {
    name: '\u200bBattleView',
    detail: { devtools: { track: 'Components ⚛' } },
  };
  const sharedName = { ...component, name: '\u200bShared' };
  deliver!({
    getEntries: () => [
      ...Array.from({ length: 4_000 }, () => component),
      sharedName,
      { name: '\u200bShared', detail: { devtools: { track: 'App' } } },
      { name: 'BattleView', detail: { devtools: { track: 'Components ⚛' } } },
      { name: 'app-measure', detail: null },
    ],
  });
  expect(clear).not.toHaveBeenCalled();
  deliver!({ getEntries: () => Array.from({ length: 96 }, () => component) });
  expect(clear).toHaveBeenCalledExactlyOnceWith(component.name);

  stop?.();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('skips production and browsers without measure observation', () => {
  vi.stubGlobal('PerformanceObserver', undefined);
  expect(retainRecentSandboxComponentTimings()).toBeUndefined();

  vi.stubGlobal(
    'PerformanceObserver',
    class {
      static readonly supportedEntryTypes = ['mark'];
    },
  );
  expect(retainRecentSandboxComponentTimings()).toBeUndefined();

  const observer = vi.fn();
  Object.assign(observer, { supportedEntryTypes: ['measure'] });
  vi.stubGlobal('PerformanceObserver', observer);
  vi.stubEnv('DEV', false);
  expect(retainRecentSandboxComponentTimings()).toBeUndefined();
  expect(observer).not.toHaveBeenCalled();
});
