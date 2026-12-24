// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { WorldLabCartographyDto } from '@warwrit/protocol';
import { createCartographyView } from '../../../../scripts/world-map/cartography-view.js';
import { PaintedMapCanvas } from './PaintedMapCanvas.js';
import { useSurroundings } from './surroundings.js';

const cartography = (revision: string, charted: string) =>
  ({
    schemaVersion: 1,
    revision,
    regionId: 'porechye',
    gridEdition: 'test',
    mapEdition: 'test',
    weather: 'CLEAR',
    sheet: { width: 1536, height: 384, fpPerPixel: 1 },
    grid: { columns: 4, rows: 1, cellSizeFp: 384, origin: { xFp: -768, zFp: -192 } },
    charted,
    explored: 'AA==',
    visible: 'AA==',
    sites: [],
    imageTileSize: 384,
  }) satisfies WorldLabCartographyDto & { mapEdition: string };

function surroundingReply(revision: string, charted: string) {
  return Response.json({
    schemaVersion: 1,
    serverTimeMs: '0',
    campaign: {},
    light: {},
    observedCompanies: [],
    map: { sites: [], edges: [], cartography: cartography(revision, charted) },
  });
}

function stubCanvas() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      ({
        createImageData: (width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
        putImageData: () => undefined,
      }) as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AA==');
}

function MapView() {
  const surroundings = useSurroundings('test');
  if (surroundings.status !== 'ready') return null;
  return (
    <PaintedMapCanvas
      companyId="company-1"
      questTargets={[]}
      cartography={surroundings.reading.dto.map.cartography!}
      sites={[]}
      current={null}
      clock={{ serverMs: 0, receivedAt: 0 }}
      night={false}
      onRefreshCartography={surroundings.refresh}
      onMove={() => undefined}
      onSelectSite={() => undefined}
    />
  );
}

it('coalesces stale tile responses into one read and retains errors for current tile failures', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:late-tile'),
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1536);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(384);
  const transform = Object.getOwnPropertyDescriptor(SVGSVGElement.prototype, 'getScreenCTM');
  Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => null,
  });
  stubCanvas();

  let reading = 0;
  const requests: string[] = [];
  const oldSignals: AbortSignal[] = [];
  let lateTile!: (response: Response) => void;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/surroundings')) {
      reading += 1;
      return reading === 1 ? surroundingReply('old', 'Bw==') : surroundingReply('new', 'CA==');
    }
    requests.push(url);
    if (url.includes('/old/')) {
      oldSignals.push(init.signal!);
      if (url.endsWith('/2/0.png')) return new Promise<Response>((resolve) => (lateTile = resolve));
      return new Response(null, { status: 409 });
    }
    return new Response(null, { status: 403 });
  });
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<MapView />));
    await act(async () => {});
    expect(reading).toBe(2);
    expect(oldSignals).toHaveLength(3);
    expect(oldSignals.every(({ aborted }) => aborted)).toBe(true);
    expect(requests).toEqual([
      '/api/world/cartography/tiles/old/0/0.png',
      '/api/world/cartography/tiles/old/1/0.png',
      '/api/world/cartography/tiles/old/2/0.png',
      '/api/world/cartography/tiles/new/3/0.png',
    ]);
    expect(host.querySelector('.painted-map-tiles')?.getAttribute('mask')).toBe(
      'url(#painted-known-terrain-mask)',
    );
    expect(host.textContent).not.toContain('Часть карты недоступна');
    await act(async () => lateTile(new Response('old PNG', { status: 200 })));
    expect(host.querySelector('[data-tile="2,0"]')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:late-tile');
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(requests.slice(3)).toEqual(Array(2).fill('/api/world/cartography/tiles/new/3/0.png'));
    expect(reading).toBe(2);
    expect(host.textContent).toContain('Часть карты недоступна');
  } finally {
    await act(async () => root.unmount());
    if (transform) Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', transform);
    else Reflect.deleteProperty(SVGSVGElement.prototype, 'getScreenCTM');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

it('downloads after a step of exploration only the tiles whose known cells changed', async () => {
  stubCanvas();
  const svg = <Name extends keyof SVGElementTagNameMap>(name: Name) =>
    document.createElementNS('http://www.w3.org/2000/svg', name);
  const layer = svg('g');
  const requests: string[] = [];
  const view = createCartographyView(layer, svg('image'), svg('image'), svg('path'), {
    loadTile: async (revision, x, y) => {
      requests.push(`${revision}:${x},${y}`);
      return { url: `blob:${revision}`, dispose: () => undefined };
    },
  });
  // Two known cells fit into one tile.
  const grid = { columns: 8, rows: 1, cellSizeFp: 192, origin: { xFp: -768, zFp: -192 } };
  const explore = async (revision: string, charted: string) => {
    const known = { ...cartography(revision, charted), grid };
    view.render(known);
    view.sync(known, { x: 0, y: 0, width: 1536, height: 384 });
    await Promise.resolve();
    for (const tile of layer.querySelectorAll('image')) tile.dispatchEvent(new Event('load'));
  };
  try {
    await explore('1', 'BQ==');
    expect(requests).toEqual(['1:0,0', '1:1,0']);
    await explore('2', 'DQ==');
    expect(requests.slice(2)).toEqual(['2:1,0']);
    await explore('3', 'HQ==');
    expect(requests.slice(3)).toEqual(['3:2,0']);
    expect([...layer.children].map((tile) => tile.getAttribute('href')).sort()).toEqual([
      'blob:1',
      'blob:2',
      'blob:3',
    ]);
  } finally {
    vi.restoreAllMocks();
  }
});
