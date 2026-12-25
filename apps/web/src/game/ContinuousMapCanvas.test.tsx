// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mountContinuousMapScene } from '../renderer/continuous-map-scene.js';
import { ContinuousMapCanvas } from './ContinuousMapCanvas.js';

vi.mock('../renderer/continuous-map-scene.js', () => ({ mountContinuousMapScene: vi.fn() }));

it('keeps only named destinations with anchors and retries the canvas without moving', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const scene = { update: vi.fn(), destroy: vi.fn() };
  vi.mocked(mountContinuousMapScene)
    .mockImplementationOnce(() => {
      throw new Error('WebGL unavailable');
    })
    .mockReturnValue(scene);
  const element = document.createElement('div');
  const root = createRoot(element);
  const onSelect = vi.fn();
  const onMove = vi.fn();
  const origin = { xFp: 0, zFp: 0 };
  const village = { kind: 'VILLAGE', danger: 'SAFE', q: 0, r: 0 } as const;
  try {
    await act(async () =>
      root.render(
        <ContinuousMapCanvas
          region={{
            mapEdition: 'test',
            origin,
            columns: 1,
            rows: 1,
            cellSizeFp: 64,
            boundary: [],
            terrainShapes: [],
            overlayShapes: [],
            blockingShapes: [],
            dangerAreaShapes: [],
            sites: ['here', 'unnamed'].map((siteId) => ({
              siteId,
              areaId: siteId,
              anchorFp: origin,
            })),
          }}
          sites={[
            { ...village, siteId: 'here', name: 'Березняк' },
            { ...village, siteId: 'away', name: 'Северный Двор' },
          ]}
          current={null}
          selectedSiteId="here"
          clock={{ serverMs: 0, receivedAt: 0 }}
          night={false}
          onSelectSite={onSelect}
          onMove={onMove}
        />,
      ),
    );
    const buttons = [...element.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['Березняк', 'Снова открыть карту']);
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('true');
    await act(async () => buttons[0]!.click());
    expect(onSelect).toHaveBeenCalledWith('here');
    await act(async () => buttons[1]!.click());
    expect(mountContinuousMapScene).toHaveBeenCalledTimes(2);
    expect(scene.update).toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
  expect(scene.destroy).toHaveBeenCalledOnce();
});
