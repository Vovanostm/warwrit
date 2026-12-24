import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { WorldLabCartographyDto } from '@warwrit/protocol';
import { PaintedMapCanvas } from './PaintedMapCanvas.js';

const sheet = { width: 1600, height: 900, fpPerPixel: 10 };
const point = { xMicroFp: '65536', zMicroFp: '-65536' };
const cartography: WorldLabCartographyDto & { readonly mapEdition: string } = {
  schemaVersion: 1,
  revision: '1',
  regionId: 'seroe-porechye',
  gridEdition: 'test',
  mapEdition: 'test',
  weather: 'CLEAR',
  sheet,
  grid: { columns: 1, rows: 1, cellSizeFp: 64, origin: { xFp: 0, zFp: 0 } },
  charted: 'AA==',
  explored: 'AA==',
  visible: 'AA==',
  sites: [
    {
      siteId: 'old-place',
      name: 'Старая застава',
      point,
      icon: 'village',
      source: 'OBSERVED',
      visited: true,
      currentlyVisible: false,
      lastObservedAt: { kind: 'CAMPAIGN', campaignDay: '4', tick: '230' },
    },
    {
      siteId: 'charted-place',
      name: 'Соседний двор',
      point,
      icon: 'village',
      source: 'CHART',
      visited: false,
      currentlyVisible: false,
    },
    {
      siteId: 'visible-place',
      name: 'Текущий двор',
      point,
      icon: 'village',
      source: 'OBSERVED',
      visited: false,
      currentlyVisible: true,
      lastObservedAt: { kind: 'CAMPAIGN', campaignDay: '4', tick: '230' },
    },
    {
      siteId: 'legacy-place',
      name: 'Старая метка',
      point,
      icon: 'village',
      source: 'OBSERVED',
      visited: true,
      currentlyVisible: false,
      lastObservedAt: { kind: 'TIMESTAMP', timestamp: '1970-01-01T00:00:00.000Z' },
    },
  ],
  imageTileSize: 384,
};

it('shows dates only for stale observed markers and preserves map controls and site labels', () => {
  const markup = renderToStaticMarkup(
    <PaintedMapCanvas
      companyId="company-1"
      questTargets={[]}
      cartography={cartography}
      sites={cartography.sites.map(({ siteId, name }) => ({
        siteId,
        name,
        kind: 'VILLAGE' as const,
        q: 0,
        r: 0,
        danger: 'SAFE' as const,
      }))}
      current={null}
      clock={{ serverMs: 0, receivedAt: 0 }}
      night={false}
      onRefreshCartography={() => undefined}
      onMove={() => undefined}
      onSelectSite={() => undefined}
    />,
  );

  expect(markup).toContain('aria-label="Старая застава"');
  expect(markup).toContain('aria-description="Видели в день 4 · Отряд здесь бывал"');
  expect(markup).toContain('Старая застава · Видели в день 4 · Отряд здесь бывал</title>');
  expect(markup).toContain('Видели в день 4');
  expect(markup).toContain('Видели 1 янв. 1970 г., 00:00 UTC');
  expect(markup).toContain('По карте: Соседний двор</title>');
  expect(markup).toContain('По наблюдению: Текущий двор</title>');
  expect(markup.match(/class="site-last-seen"/gu)).toHaveLength(2);
  expect(markup).toContain('колесо мыши меняет масштаб');
  expect(markup).toContain('data-visible="false"');
  expect(markup).toContain('data-visible="true"');
});

it('keeps the town as the only target under a co-located ford note', () => {
  const town = cartography.sites[0]!;
  const note = {
    ...cartography.sites[1]!,
    siteId: 'ford',
    name: 'Старый брод у ив',
    questMarker: true,
  };
  const markup = renderToStaticMarkup(
    <PaintedMapCanvas
      companyId="company-1"
      questTargets={[]}
      cartography={{ ...cartography, sites: [note, town] }}
      sites={[
        { siteId: town.siteId, name: town.name, kind: 'VILLAGE', q: 0, r: 0, danger: 'SAFE' },
      ]}
      current={null}
      clock={{ serverMs: 0, receivedAt: 0 }}
      night={false}
      onRefreshCartography={() => undefined}
      onMove={() => undefined}
      onSelectSite={() => undefined}
    />,
  );
  expect(markup).toContain('data-site-id="old-place"');
  expect(markup).not.toContain('data-site-id="ford"');
  expect(markup).toContain('Видели в день 4 · Старый брод у ив');
  expect(markup.match(/class="site-hit"/gu)).toHaveLength(1);
});

it('renders a previously fetched campaign date without a tag', () => {
  const previous = {
    ...cartography,
    sites: [{ ...cartography.sites[0]!, lastObservedAt: { campaignDay: '2', tick: '1' } }],
  };
  const markup = renderToStaticMarkup(
    <PaintedMapCanvas
      companyId="company-1"
      questTargets={[]}
      cartography={previous}
      sites={[]}
      current={null}
      clock={{ serverMs: 0, receivedAt: 0 }}
      night={false}
      onRefreshCartography={() => undefined}
      onMove={() => undefined}
      onSelectSite={() => undefined}
    />,
  );

  expect(markup).toContain('Видели в день 2');
});

it('shows only supplied road sightings as named, noninteractive markers and clears omitted sightings', () => {
  const sightings = [
    { id: 'watch-1', kind: 'PATROL' as const, point, state: 'MOVING' as const },
    {
      id: 'scout-1',
      kind: 'ARMED_GROUP' as const,
      point: { xMicroFp: '131072', zMicroFp: '65536' },
      state: 'IDLE' as const,
    },
    {
      id: 'soldiers-1',
      kind: 'REGIMENT' as const,
      side: 'polesye' as const,
      point: { xMicroFp: '196608', zMicroFp: '65536' },
      state: 'MOVING' as const,
    },
  ];
  const render = (
    roadSightings?: ComponentProps<typeof PaintedMapCanvas>['roadSightings'],
    remembered = false,
  ) =>
    renderToStaticMarkup(
      <PaintedMapCanvas
        companyId="company-1"
        questTargets={[]}
        cartography={{ ...cartography, sites: [] }}
        sites={[]}
        current={null}
        clock={{ serverMs: 0, receivedAt: 0 }}
        night={false}
        onRefreshCartography={() => undefined}
        onMove={() => undefined}
        onSelectSite={() => undefined}
        {...(roadSightings === undefined ? {} : { roadSightings })}
        roadMemories={
          remembered ? [{ kind: 'PATROL', point, observedAtMs: '500', expiresAtMs: '300500' }] : []
        }
      />,
    );

  const visible = render(sightings);
  expect(visible).toContain('aria-label="Дозор"');
  expect(visible).toContain('aria-label="Вооружённый отряд"');
  expect(visible).toContain('data-side="polesye"');
  expect(visible).toContain('aria-label="Полесский дозор"');
  expect(visible).toContain('aria-description="движется"');
  expect(visible).toContain('aria-description="стоит"');
  expect(visible).toContain('#patrol"');
  expect(visible).toContain('#bandits"');
  expect(visible.match(/class="painted-road-sighting"/gu)).toHaveLength(3);
  expect(visible.match(/class="site-label" data-major="true"/gu)).toHaveLength(3);
  expect(visible.match(/class="site-leader"/gu)).toHaveLength(3);
  expect(visible).not.toContain('role="button"');
  expect(visible).not.toContain('враг');

  const memory = render(undefined, true);
  expect(memory).toContain('data-memory="true"');
  expect(memory).toContain('aria-label="Видели дозор"');
  expect(memory).toContain('data-x="800.1" data-y="450.1"');
  expect(memory).not.toContain('#patrol"');
  expect(memory).not.toContain('движется');
  expect(memory).not.toContain('role="button"');

  const cleared = render();
  expect(cleared).not.toContain('class="painted-road-sighting"');
});

it('names bands in words, says who is chasing the company, and offers an attack', () => {
  const render = (bands: NonNullable<ComponentProps<typeof PaintedMapCanvas>['bands']>) =>
    renderToStaticMarkup(
      <PaintedMapCanvas
        companyId="company-1"
        questTargets={[]}
        cartography={{ ...cartography, sites: [] }}
        sites={[]}
        current={null}
        clock={{ serverMs: 0, receivedAt: 0 }}
        night={false}
        onRefreshCartography={() => undefined}
        onMove={() => undefined}
        onSelectSite={() => undefined}
        bands={bands}
      />,
    );
  const track = { from: point, to: point, startsAt: 0, endsAt: 0 };
  const people = {
    bandId: 'wood-road',
    track,
    icon: 'bandits' as const,
    label: 'Двое вооружённых · идут за вами',
    description: 'Двое: один с топором и один с луком · идут за вами',
    chasing: true,
    onAttack: () => undefined,
  };
  const wolves = {
    bandId: 'grey-pack',
    track,
    icon: 'wildlife' as const,
    label: 'Три волка · в пути',
    description: 'Три волка · в пути',
    chasing: false,
  };
  const chased = render([people]);
  expect(chased).toContain('Двое вооружённых · идут за вами</text>');
  expect(chased).toContain('data-chasing="true"');
  expect(chased).toContain('#bandits"');
  expect(chased).toContain('role="button"');
  expect(chased).toContain(
    'aria-label="Двое: один с топором и один с луком · идут за вами. Напасть"',
  );
  const passing = render([wolves]);
  expect(passing).toContain('aria-label="Три волка · в пути"');
  expect(passing).toContain('#wildlife"');
  expect(passing).not.toContain('#bandits"');
  expect(passing).not.toContain('data-chasing');
  expect(passing).not.toContain('role="button"');
  expect(render([people, wolves]).match(/class="painted-map-band"/gu)).toHaveLength(2);
});
