// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BattleInitiative } from './BattleInitiative.js';
import type { BattlePresentationView } from './battle-presentation.js';

function renderQueue(count: number) {
  const units = Array.from({ length: count }, (_, index) => ({
    id: `unit-${index}`,
    sideId: 'human',
    status: 'active' as const,
    pools: {},
    position: { q: index % 15, r: Math.floor(index / 15) },
  }));
  const view: BattlePresentationView = {
    sceneKey: 'timeline',
    label: 'Очередь',
    controlledSideId: 'human',
    controlledUnitIds: units.map(({ id }) => id),
    viewRevision: count,
    status: 'active',
    round: 1,
    map: { hexes: [], blocked: [] },
    units,
    activation: null,
    initiativeOrder: units.map(({ id }) => id),
  };
  return (
    <BattleInitiative
      view={view}
      selectedUnitId={null}
      onSelectUnit={() => {}}
      isAttackable={() => undefined}
      setInitiativePointer={() => {}}
      setInitiativeFocus={() => {}}
      setHoveredTarget={() => {}}
    />
  );
}

it('updates the visible initiative range when scrolling and hides it when the queue fits', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const host = document.createElement('div');
  const root = createRoot(host);
  const width = 500;
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return this.querySelectorAll('.initiative-unit').length * 50;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = Number((this as HTMLElement).dataset['unitId']?.slice('unit-'.length));
    return Number.isNaN(index)
      ? new DOMRect(0, 0, width, 50)
      : new DOMRect(index * 50 - (this.closest('.battle-timeline')?.scrollLeft ?? 0), 0, 48, 48);
  });
  Object.defineProperty(Element.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
  Object.defineProperty(Element.prototype, 'scrollBy', {
    configurable: true,
    value: function (this: Element, options: ScrollToOptions) {
      this.scrollLeft += options.left ?? 0;
      this.dispatchEvent(new Event('scroll'));
    },
  });

  try {
    const range = () => host.querySelector('.battle-timeline-range')?.textContent;
    const previous = () =>
      host.querySelector<HTMLButtonElement>(
        '[aria-label="Прокрутить очередь к предыдущим ходам"]',
      )!;
    const next = () =>
      host.querySelector<HTMLButtonElement>('[aria-label="Прокрутить очередь к следующим ходам"]')!;

    act(() => root.render(renderQueue(36)));
    expect(range()).toBe('1–10 / 36');
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(false);

    act(() => next().click());
    expect(range()).toBe('9–18 / 36');
    expect(previous().disabled).toBe(false);

    act(() => previous().click());
    expect(range()).toBe('1–10 / 36');

    act(() => root.render(renderQueue(10)));
    expect(range()).toBeUndefined();
    expect(next().disabled).toBe(true);
  } finally {
    act(() => root.unmount());
    Reflect.deleteProperty(Element.prototype, 'scrollTo');
    Reflect.deleteProperty(Element.prototype, 'scrollBy');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
