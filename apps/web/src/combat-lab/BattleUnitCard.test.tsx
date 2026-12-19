// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { UnitCard } from './BattleUnitCard.js';
import type { BattlePresentationView } from './battle-presentation.js';

it('counts down to the server deadline, replaces it on renewal and stops on handoff', () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  const timer = () => host.querySelector('[role="timer"]');
  const render = (ms?: number) => {
    const unit = {
      id: 'a',
      sideId: 'company',
      status: 'active',
      position: { q: 0, r: 0 },
      pools: {},
    } as const;
    const view: BattlePresentationView = {
      sceneKey: 'turn',
      label: 'Бой',
      controlledSideId: unit.sideId,
      controlledUnitIds: [unit.id],
      viewRevision: 1,
      status: 'active',
      round: 1,
      map: { hexes: [], blocked: [] },
      units: [unit],
      activation: {
        id: 'turn',
        actorId: unit.id,
        ...(ms !== undefined && { deadlineAt: new Date(Date.now() + ms).toISOString() }),
      },
    };
    act(() => root.render(<UnitCard actor unit={unit} view={view} />));
  };
  try {
    render(5300);
    expect(timer()?.textContent).toBe('Осталось 6 с');
    expect(timer()?.hasAttribute('data-urgent')).toBe(false);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(timer()?.textContent).toBe('Осталось 5 с');
    expect(timer()?.hasAttribute('data-urgent')).toBe(true);
    render(600);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(timer()?.textContent).toBe('Осталось 0 с');
    expect(vi.getTimerCount()).toBe(0);
    render(30000);
    expect(timer()?.textContent).toBe('Осталось 30 с');
    render();
    expect(timer()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
