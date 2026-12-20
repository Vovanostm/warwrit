import { afterEach, expect, it, vi } from 'vitest';
import { layoutMapLabels } from './map-labels.js';

afterEach(() => vi.unstubAllGlobals());

it('places a roadside quest label beside a co-located village label', () => {
  vi.stubGlobal('getComputedStyle', () => ({ visibility: 'visible' }));

  const hits = [0, 1].map(() => ({
    getBoundingClientRect: () => ({ left: 383, top: 283, right: 417, bottom: 317 }),
  }));
  const addLabel = () => {
    const leader = { style: { visibility: '' }, setAttribute: vi.fn() };
    const marker = {
      getScreenCTM: () => ({ e: 400, f: 300 }),
      getAttribute: () => null,
      querySelector: () => leader,
    };
    return {
      parentElement: marker,
      dataset: { major: 'true', slot: undefined as string | undefined },
      style: { visibility: '' },
      getBBox: () => ({ width: 100, height: 18 }),
      setAttribute: vi.fn(),
      leader,
    };
  };

  const village = addLabel();
  const quest = addLabel();
  const map = {
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600 }),
    querySelectorAll: (selector: string) =>
      selector.includes('.site-label')
        ? selector.includes('.quest-target-label')
          ? [village, quest]
          : [village]
        : hits,
  } as unknown as SVGSVGElement;

  layoutMapLabels(map, false);

  expect(village.style.visibility).toBe('visible');
  expect(quest.style.visibility).toBe('visible');
  expect(quest.dataset['slot']).not.toBe(village.dataset['slot']);
  expect(quest.leader.style.visibility).toBe('visible');
});

it('keeps a town name when its date does not fit and restores the date with room', () => {
  const leader = { style: { visibility: '' }, setAttribute: vi.fn() };
  const label = {
    parentElement: {
      getScreenCTM: () => ({ e: 60, f: 80 }),
      getAttribute: () => 'tikhaya-gat',
      querySelector: () => leader,
    },
    dataset: { major: 'true', dated: 'true' } as Record<string, string>,
    style: { visibility: '' },
    getBBox: () => ({ width: 140, height: 32 }),
    querySelector: () => ({ getComputedTextLength: () => 80 }),
    setAttribute: vi.fn(),
  };
  let right = 120;
  const map = {
    getBoundingClientRect: () => ({ left: 0, top: 0, right, bottom: 160 }),
    querySelectorAll: (selector: string) => (selector.includes('.site-label') ? [label] : []),
  } as unknown as SVGSVGElement;
  layoutMapLabels(map, true, 'tikhaya-gat');
  expect(label.style.visibility).toBe('visible');
  expect(label.dataset['nameOnly']).toBe('true');
  right = 300;
  layoutMapLabels(map, true, 'tikhaya-gat');
  expect(label.style.visibility).toBe('visible');
  expect(label.dataset['nameOnly']).toBeUndefined();
});
