import { useEffect, useRef, useState } from 'react';
import type {
  WorldFreeMovementV2RequestDto,
  WorldFreeMovementV2ResponseDto,
  WarSideDto,
  WorldLabCartographyDto,
  WorldSurroundingsDto,
} from '@warwrit/protocol';
import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import {
  advanceMapView,
  boundedMapView,
  panMapView,
  wheelPixels,
  zoomMapView,
  type MapView,
} from '../../../../scripts/world-map/map-camera.js';
import { bindMapPanDrag, bindMapPanKeys } from '../../../../scripts/world-map/map-camera-input.js';
import {
  createCartographyView,
  knownCartographyBounds,
} from '../../../../scripts/world-map/cartography-view.js';
import {
  isMapIconName,
  mapIconHref,
  type MapIconName,
} from '../../../../scripts/world-map/map-symbols.js';
import { layoutMapLabels } from '../../../../scripts/world-map/map-labels.js';
import { continuousMovementPositionAt } from '../renderer/continuous-movement-display.js';
import type { ContractTerrainTargetMarker } from './contract-visits.js';
import { bindPaintedMapInput } from './painted-map-input.js';
import { regimentName, roadPeopleName, type StandingRegiment } from './regiments.js';
import { bandPositionAt, type BandTrack } from './road-band.js';
import unknownPaper from '../../../../assets/art/world/fog-paper-v1/unknown-paper.webp?url';
import './painted-map.css';

type PaintedCartography = WorldLabCartographyDto & { readonly mapEdition: string };
type MapSite = WorldSurroundingsDto['map']['sites'][number];
const apiBaseUrl = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');
const toPixel = (
  point: { readonly xMicroFp: string; readonly zMicroFp: string },
  sheet: PaintedCartography['sheet'],
) => ({
  x: Number(point.xMicroFp) / 65536 / sheet.fpPerPixel + sheet.width / 2,
  y: sheet.height / 2 - Number(point.zMicroFp) / 65536 / sheet.fpPerPixel,
});

/** People or wolves in sight now. The marker walks between the places where they were seen. */
type PaintedBandProps = {
  readonly bandId: string;
  readonly track: BandTrack;
  readonly icon: 'bandits' | 'wildlife';
  /** A few words for the map, and all that is known for a screen reader. */
  readonly label: string;
  readonly description: string;
  readonly chasing: boolean;
  readonly onAttack?: () => void;
};

type PaintedMapProps = {
  readonly companyId: string;
  readonly cartography: PaintedCartography;
  readonly sites: readonly MapSite[];
  readonly roadSightings?: WorldSurroundingsDto['roadSightings'];
  readonly roadMemories?: WorldSurroundingsDto['lastRoadSightings'];
  readonly bands?: readonly PaintedBandProps[];
  readonly regiments?: readonly StandingRegiment[];
  readonly selectedSiteId?: string | null;
  readonly questTargets: readonly ContractTerrainTargetMarker[];
  readonly current: WorldFreeMovementV2ResponseDto | null;
  readonly clock: { readonly serverMs: number; readonly receivedAt: number };
  readonly night: boolean;
  readonly onRefreshCartography: () => void;
  readonly onPosition?: (point: { xFp: number; zFp: number } | null) => void;
  readonly onMove: (action: WorldFreeMovementV2RequestDto['action']) => void;
  readonly onSelectSite: (id: string) => void;
};

type MapRef<T> = { current: T };
type PaintedMapRefs = {
  readonly map: MapRef<SVGSVGElement | null>;
  readonly tileLayer: MapRef<SVGGElement | null>;
  readonly knowledgeOverlay: MapRef<SVGImageElement | null>;
  readonly revealMask: MapRef<SVGImageElement | null>;
  readonly visibleFrontier: MapRef<SVGPathElement | null>;
  readonly party: MapRef<SVGGElement | null>;
  readonly position: MapRef<{ readonly x: number; readonly y: number } | undefined>;
  readonly camera: MapRef<MapView | undefined>;
  readonly zoomTarget: MapRef<MapView | undefined>;
  readonly cartographyView: MapRef<ReturnType<typeof createCartographyView> | undefined>;
  readonly latest: MapRef<PaintedMapProps>;
};

type MapFrameContext = {
  readonly svg: SVGSVGElement;
  readonly latest: MapRef<PaintedMapProps>;
  readonly camera: MapRef<MapView | undefined>;
  readonly zoomTarget: MapRef<MapView | undefined>;
  readonly party: MapRef<SVGGElement | null>;
  readonly position: MapRef<{ readonly x: number; readonly y: number } | undefined>;
  readonly movement: ReturnType<typeof bindMapPanKeys>;
  readonly drag: ReturnType<typeof bindMapPanDrag>;
  readonly updateView: (view: MapView) => void;
  readonly updateSiteMarkerScale: () => number;
  readonly lastLayout: MapRef<number>;
};

function updateMapCameraFrame(context: MapFrameContext, elapsed: number) {
  const current = context.camera.current;
  if (!current) return;
  if (context.zoomTarget.current) {
    const next = advanceMapView(current, context.zoomTarget.current, elapsed);
    if (next === context.zoomTarget.current) context.zoomTarget.current = undefined;
    context.updateView(next);
  }
  if (context.movement.held.size && !context.drag.isDragging()) {
    context.zoomTarget.current = undefined;
    context.updateView(
      panMapView(
        context.camera.current ?? current,
        context.movement.direction(),
        elapsed,
        context.latest.current.cartography.sheet,
      ),
    );
  }
}

function updateMapPartyFrame(context: MapFrameContext, now: number) {
  const point = continuousMovementPositionAt(
    context.latest.current.current,
    context.latest.current.clock.serverMs + now - context.latest.current.clock.receivedAt,
  );
  const party = context.party.current;
  if (!point || !party) {
    context.position.current = undefined;
    if (party) party.setAttribute('visibility', 'hidden');
    context.latest.current.onPosition?.(null);
    return;
  }
  const position = toPixel(point, context.latest.current.cartography.sheet);
  context.position.current = position;
  party.setAttribute('transform', `translate(${position.x} ${position.y})`);
  party.setAttribute('visibility', 'visible');
  context.latest.current.onPosition?.({
    xFp: Number(point.xMicroFp) / 65536,
    zFp: Number(point.zMicroFp) / 65536,
  });
}

function updateBandFrames({ svg, latest }: MapFrameContext, now: number) {
  const { bands = [], cartography } = latest.current;
  if (!bands.length) return;
  for (const marker of svg.querySelectorAll<SVGGElement>('.painted-map-band')) {
    const band = bands.find(({ bandId }) => bandId === marker.dataset['band']);
    if (!band) continue;
    const { x, y } = toPixel(bandPositionAt(band.track, now), cartography.sheet);
    marker.dataset['x'] = String(x);
    marker.dataset['y'] = String(y);
    marker.setAttribute('transform', `translate(${x} ${y})`);
  }
}

function advancePaintedMapFrame(context: MapFrameContext, now: number, elapsed: number) {
  updateMapCameraFrame(context, elapsed);
  updateMapPartyFrame(context, now);
  updateBandFrames(context, now);
  if (now - context.lastLayout.current > 180) {
    context.lastLayout.current = now;
    const scale = context.updateSiteMarkerScale();
    updateRoadSightingLayout(context.svg, context.latest.current, context.position.current, scale);
    layoutMapLabels(
      context.svg,
      (context.camera.current?.width ?? 0) > 2304,
      context.latest.current.selectedSiteId ?? undefined,
    );
  }
}

function updateRoadSightingLayout(
  svg: SVGSVGElement,
  latest: PaintedMapProps,
  player: { readonly x: number; readonly y: number } | undefined,
  scale: number,
) {
  const markers = Array.from(svg.querySelectorAll<SVGGElement>('.painted-road-sighting'));
  const badge = player && svg.querySelector<SVGGElement>('.painted-party-badge');
  if (badge) markers.unshift(badge);
  if (!markers.length) return;
  const safeScale = Math.max(0.0001, scale);
  const obstacles = latest.cartography.sites.map(({ point }) =>
    toPixel(point, latest.cartography.sheet),
  );
  const placed: { readonly x: number; readonly y: number }[] = [];
  const offsets = [
    [-38, -28],
    [38, -28],
    [-38, 28],
    [38, 28],
    [0, -44],
    [0, 44],
    [-52, 0],
    [52, 0],
  ] as const;
  for (const [index, marker] of markers.entries()) {
    // The parent of the party and of each band follows its exact position every frame. Move only
    // the badge within it.
    const band = marker.closest<SVGGElement>('.painted-map-band');
    const own =
      marker === badge
        ? player
        : band
          ? { x: Number(band.dataset['x']), y: Number(band.dataset['y']) }
          : undefined;
    const anchorX = own?.x ?? Number(marker.dataset['x']);
    const anchorY = own?.y ?? Number(marker.dataset['y']);
    const nearObstacle = obstacles.some(
      (obstacle) => Math.hypot(anchorX - obstacle.x, anchorY - obstacle.y) * safeScale < 42,
    );
    const nearAnother = placed.some(
      (other) => Math.hypot(anchorX - other.x, anchorY - other.y) * safeScale < 34,
    );
    let display = { x: anchorX, y: anchorY };
    if (nearObstacle || nearAnother) {
      const candidates = offsets.map(([x, y]) => ({
        x: anchorX + x / safeScale,
        y: anchorY + y / safeScale,
      }));
      display =
        candidates.find(
          (candidate) =>
            obstacles.every(
              (obstacle) =>
                Math.hypot(candidate.x - obstacle.x, candidate.y - obstacle.y) * safeScale >= 34,
            ) &&
            placed.every(
              (other) => Math.hypot(candidate.x - other.x, candidate.y - other.y) * safeScale >= 34,
            ),
        ) ?? candidates[index % candidates.length]!;
    }
    placed.push(display);
    if (own) obstacles.push(own);
    const dx = display.x - anchorX;
    const dy = display.y - anchorY;
    const tether = marker.querySelector<SVGLineElement>('.road-sighting-tether');
    if (tether) {
      tether.setAttribute('x1', String(-dx * safeScale));
      tether.setAttribute('y1', String(-dy * safeScale));
      tether.setAttribute('x2', '0');
      tether.setAttribute('y2', '0');
      tether.setAttribute('visibility', dx || dy ? 'visible' : 'hidden');
    }
    marker.setAttribute(
      'transform',
      `translate(${own ? dx : display.x} ${own ? dy : display.y}) scale(${1 / safeScale})`,
    );
  }
}

function mountPaintedMap(refs: PaintedMapRefs, setTileError: (error: boolean) => void) {
  const svg = refs.map.current;
  const tiles = refs.tileLayer.current;
  const knowledge = refs.knowledgeOverlay.current;
  const reveal = refs.revealMask.current;
  const frontier = refs.visibleFrontier.current;
  if (!svg || !tiles || !knowledge || !reveal || !frontier) return undefined;

  const updateSiteMarkerScale = () => {
    const screenScale = Math.max(0.0001, Math.abs(svg.getScreenCTM()?.a ?? 1));
    const scale = 1 / screenScale;
    for (const marker of svg.querySelectorAll<SVGGElement>(
      '.painted-site, .painted-quest-target, [data-terrain-target]',
    ))
      marker.setAttribute(
        'transform',
        `translate(${marker.dataset['x']} ${marker.dataset['y']}) scale(${scale})`,
      );
    return screenScale;
  };
  const updateView = (view: MapView) => {
    refs.camera.current = boundedMapView(view, refs.latest.current.cartography.sheet);
    svg.setAttribute(
      'viewBox',
      `${refs.camera.current.x} ${refs.camera.current.y} ${refs.camera.current.width} ${refs.camera.current.height}`,
    );
    updateSiteMarkerScale();
    refs.cartographyView.current?.sync(refs.latest.current.cartography, refs.camera.current);
  };
  const viewLayer = createCartographyView(tiles, knowledge, reveal, frontier, {
    loadTile: async (revision, x, y, signal) => {
      const response = await fetch(
        `${apiBaseUrl}/world/cartography/tiles/${encodeURIComponent(revision)}/${x}/${y}.png`,
        {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { [WORLD_EXPECTED_COMPANY_ID_HEADER]: refs.latest.current.companyId },
          signal,
        },
      );
      if (response.status === 409) return null;
      if (!response.ok) throw new Error(`Map tile request failed (${response.status}).`);
      const url = URL.createObjectURL(await response.blob());
      return { url, dispose: () => URL.revokeObjectURL(url) };
    },
    onTileRevisionConflict: (revision) => {
      if (refs.latest.current.cartography.revision === revision)
        refs.latest.current.onRefreshCartography();
    },
    onTileError: () => setTileError(true),
  });
  refs.cartographyView.current = viewLayer;
  const initial = fittedView(
    refs.latest.current.cartography,
    (svg.clientWidth || 3) / (svg.clientHeight || 2),
  );
  viewLayer.render(refs.latest.current.cartography);
  updateView(initial);

  const lastLayout = { current: 0 };
  const drag = bindMapPanDrag(svg, {
    getView: () => refs.camera.current ?? initial,
    setView: updateView,
    cancelZoom: () => (refs.zoomTarget.current = undefined),
  });
  const movement = bindMapPanKeys(
    svg,
    () => {
      if (refs.latest.current.current?.mode === 'MOVING')
        refs.latest.current.onMove({ kind: 'STOP' });
    },
    () => {
      if (refs.latest.current.current?.mode === 'MOVING')
        refs.latest.current.onMove({ kind: 'STOP' });
    },
  );
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    svg.focus({ preventScroll: true });
    const transform = svg.getScreenCTM();
    if (!transform || !refs.camera.current) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const target = zoomMapView(
      refs.zoomTarget.current ?? refs.camera.current,
      [
        (point.x - refs.camera.current.x) / refs.camera.current.width,
        (point.y - refs.camera.current.y) / refs.camera.current.height,
      ],
      wheelPixels(event.deltaY, event.deltaMode, svg.clientHeight),
      refs.latest.current.cartography.sheet,
    );
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      refs.zoomTarget.current = undefined;
      updateView(target);
    } else {
      refs.zoomTarget.current = target;
    }
  };
  const movementInput = bindPaintedMapInput(svg, ({ clientX, clientY, target }) => {
    const transform = svg.getScreenCTM();
    if (!transform) return;
    svg.focus({ preventScroll: true });
    const point = new DOMPoint(clientX, clientY).matrixTransform(transform.inverse());
    const siteId = target.closest<SVGGElement>('[data-site-id]')?.dataset['siteId'];
    const cartography = refs.latest.current.cartography;
    const site = cartography.sites.find((entry) => entry.siteId === siteId);
    refs.latest.current.onMove({
      kind: 'MOVE_TO',
      mapEdition: cartography.mapEdition,
      target:
        site && refs.latest.current.sites.some((entry) => entry.siteId === site.siteId)
          ? { kind: 'SITE', siteId: site.siteId }
          : {
              kind: 'TERRAIN',
              xFp: Math.round(
                (point.x - cartography.sheet.width / 2) * cartography.sheet.fpPerPixel,
              ),
              zFp: Math.round(
                (cartography.sheet.height / 2 - point.y) * cartography.sheet.fpPerPixel,
              ),
            },
    });
  });
  svg.addEventListener('wheel', onWheel, { passive: false });

  let frame = 0;
  let previous = performance.now();
  const frameContext: MapFrameContext = {
    svg,
    latest: refs.latest,
    camera: refs.camera,
    zoomTarget: refs.zoomTarget,
    party: refs.party,
    position: refs.position,
    movement,
    drag,
    updateView,
    updateSiteMarkerScale,
    lastLayout,
  };
  const animate = (now: number) => {
    advancePaintedMapFrame(frameContext, now, now - previous);
    previous = now;
    frame = requestAnimationFrame(animate);
  };
  frame = requestAnimationFrame(animate);
  const resize = new ResizeObserver(() => {
    refs.zoomTarget.current = undefined;
    if (refs.camera.current)
      updateView({
        ...refs.camera.current,
        height: (refs.camera.current.width * svg.clientHeight) / Math.max(1, svg.clientWidth),
      });
  });
  resize.observe(svg);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    movement.destroy();
    drag.destroy();
    svg.removeEventListener('wheel', onWheel);
    movementInput.destroy();
    viewLayer.clear();
    refs.cartographyView.current = undefined;
    refs.camera.current = undefined;
  };
}

function fittedView(cartography: PaintedCartography, aspect: number): MapView {
  const bounds = knownCartographyBounds(cartography);
  let width = Math.max(1, bounds.right - bounds.left + 520);
  let height = Math.max(1, bounds.bottom - bounds.top + 520);
  if (width / height < aspect) width = height * aspect;
  else height = width / aspect;
  const scaleDown = Math.min(1, cartography.sheet.width / width, cartography.sheet.height / height);
  width *= scaleDown;
  height *= scaleDown;
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  return boundedMapView(
    { x: centerX - width / 2, y: centerY - height / 2, width, height },
    cartography.sheet,
  );
}

type PaintedSiteProps = {
  readonly site: PaintedCartography['sites'][number];
  readonly sheet: PaintedCartography['sheet'];
  readonly actionable: boolean;
  readonly note?: string;
  readonly selected: boolean;
  readonly onSelectSite: PaintedMapProps['onSelectSite'];
};

function PaintedSiteMarker({
  site,
  sheet,
  actionable,
  selected,
  onSelectSite,
  note,
}: PaintedSiteProps) {
  const position = toPixel(site.point, sheet);
  const icon = isMapIconName(site.icon) ? site.icon : undefined;
  const lastObservedAt = site.lastObservedAt;
  const lastSeen =
    site.source === 'OBSERVED' && site.currentlyVisible === false && lastObservedAt
      ? lastObservedAt.kind !== 'TIMESTAMP'
        ? `Видели в день ${lastObservedAt.campaignDay}`
        : `Видели ${new Intl.DateTimeFormat('ru-RU', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'UTC',
          }).format(new Date(lastObservedAt.timestamp))} UTC`
      : undefined;
  const sourceLabel = site.source === 'CHART' ? 'По карте' : 'По наблюдению';
  const visit = site.visited ? 'Отряд здесь бывал' : undefined;
  const title = lastSeen ? `${site.name} · ${lastSeen}` : `${sourceLabel}: ${site.name}`;
  return (
    <g
      className={`site-marker painted-site${site.visited ? ' site-visited' : ''}`}
      data-site-id={site.siteId}
      data-source={site.source.toLowerCase()}
      data-visible={site.currentlyVisible === undefined ? undefined : String(site.currentlyVisible)}
      data-x={position.x}
      data-y={position.y}
      transform={`translate(${position.x} ${position.y})`}
      role={actionable ? 'button' : 'img'}
      tabIndex={actionable ? 0 : undefined}
      aria-label={site.name}
      aria-current={selected || undefined}
      aria-description={[lastSeen, note, visit].filter(Boolean).join(' · ') || undefined}
      onClick={actionable ? () => onSelectSite(site.siteId) : undefined}
      onKeyDown={
        actionable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelectSite(site.siteId);
              }
            }
          : undefined
      }
    >
      <title>{visit ? `${title} · ${visit}` : title}</title>
      <circle className="site-hit" r="18" />
      <line className="site-leader" />
      <circle className="site-disc" r="11" />
      {selected && <circle className="site-focus-ring" r="16" />}
      {icon && (
        <use className="map-icon" href={mapIconHref(icon)} x="-10" y="-10" width="20" height="20" />
      )}
      <text
        key={`${site.name} · ${lastSeen ?? ''} · ${note ?? ''}`}
        className="site-label"
        data-dated={lastSeen && !note ? true : undefined}
        data-major={String(
          actionable || site.questMarker === true || ['town', 'village'].includes(site.icon),
        )}
        textAnchor="middle"
        y="-20"
      >
        <tspan x="0">{site.name}</tspan>
        {lastSeen && (
          <tspan className="site-last-seen" x="0" dy="14">
            {lastSeen}
          </tspan>
        )}
        {note && (
          <tspan className="site-last-seen" x="0" dy="14">
            {note}
          </tspan>
        )}
      </text>
    </g>
  );
}

function refreshPaintedCartography(
  cartography: PaintedCartography,
  view: PaintedMapRefs['cartographyView']['current'],
  camera: MapView | undefined,
) {
  view?.render(cartography);
  if (camera) view?.sync(cartography, camera);
}

function PaintedRoute({
  current,
  sheet,
}: {
  readonly current: PaintedMapProps['current'];
  readonly sheet: PaintedCartography['sheet'];
}) {
  const route = current?.plan?.path ?? [];
  if (route.length < 2) return null;
  return (
    <polyline
      className="painted-map-route"
      points={route
        .map((point) => {
          const at = toPixel(point, sheet);
          return `${at.x},${at.y}`;
        })
        .join(' ')}
    />
  );
}

function PaintedTerrainGoal({
  current,
  cartography,
  questTargets,
}: Pick<PaintedMapProps, 'current' | 'cartography' | 'questTargets'>) {
  const plan = current?.plan;
  if (current?.mode !== 'MOVING' || !plan || plan.mapEdition !== cartography.mapEdition)
    return null;
  const goal = plan.goal;
  if (
    cartography.sites.some(
      ({ point }) => point.xMicroFp === goal.xMicroFp && point.zMicroFp === goal.zMicroFp,
    ) ||
    questTargets.some(
      (target) =>
        target.mapEdition === plan.mapEdition &&
        String(target.xFp * 65_536) === goal.xMicroFp &&
        String(target.zFp * 65_536) === goal.zMicroFp,
    )
  )
    return null;
  const position = toPixel(goal, cartography.sheet);
  return (
    <g
      className="painted-map-terrain-target"
      data-terrain-target=""
      data-x={position.x}
      data-y={position.y}
      transform={`translate(${position.x} ${position.y})`}
      role="img"
      aria-label="Цель маршрута"
      style={{ pointerEvents: 'none' }}
    >
      <circle
        r="9"
        fill="#242119"
        fillOpacity="0.92"
        stroke="#e0cfa1"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M -15 0 H -7 M 7 0 H 15 M 0 -15 V -7 M 0 7 V 15"
        fill="none"
        stroke="#e0cfa1"
        strokeLinecap="round"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
      />
      <circle r="2" fill="#ffe29b" />
    </g>
  );
}

/** A badge of people that the captain sees, remembers or has heard of. */
function PaintedRoadBadge(props: {
  readonly point: { readonly xMicroFp: string; readonly zMicroFp: string };
  readonly sheet: PaintedCartography['sheet'];
  readonly kind: string;
  readonly side?: WarSideDto | undefined;
  /** Absent for a memory, which shows a clock hand instead. */
  readonly icon?: MapIconName;
  readonly name: string;
  readonly state?: string | undefined;
}) {
  const { name, state, icon } = props;
  const label = state ? `${name} · ${state}` : name;
  const position = toPixel(props.point, props.sheet);
  return (
    <g
      className="painted-road-sighting"
      data-kind={props.kind}
      data-side={props.side}
      data-memory={!icon || undefined}
      data-x={position.x}
      data-y={position.y}
      transform={`translate(${position.x} ${position.y})`}
      role="img"
      aria-label={name}
      aria-description={state}
      style={{ pointerEvents: 'none' }}
    >
      <title>{label}</title>
      <line className="road-sighting-tether" visibility="hidden" />
      <line className="site-leader" />
      <circle className="road-sighting-disc" r="13" />
      {icon ? (
        <use className="map-icon" href={mapIconHref(icon)} x="-10" y="-10" width="20" height="20" />
      ) : (
        <path
          d="M0 -8 V0 L6 3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      <text key={state} className="site-label" data-major="true" textAnchor="middle" y="-29">
        {label}
      </text>
    </g>
  );
}

const memoryNames = { PATROL: 'Видели дозор', ARMED_GROUP: 'Видели отряд' } as const;
const sightingIcons = { PATROL: 'patrol', ARMED_GROUP: 'bandits', REGIMENT: 'patrol' } as const;

function PaintedBand({
  band,
  sheet,
}: {
  readonly band: PaintedBandProps;
  readonly sheet: PaintedCartography['sheet'];
}) {
  const { bandId, track, icon, label, description, chasing, onAttack } = band;
  const position = toPixel(track.from, sheet);
  return (
    <g
      className="painted-map-band"
      data-band={bandId}
      data-x={position.x}
      data-y={position.y}
      transform={`translate(${position.x} ${position.y})`}
    >
      <g
        className="painted-road-sighting"
        data-chasing={chasing || undefined}
        role={onAttack ? 'button' : 'img'}
        tabIndex={onAttack ? 0 : undefined}
        aria-label={onAttack ? `${description}. Напасть` : description}
        onClick={onAttack}
        onKeyDown={(event) => {
          if (!onAttack || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          event.stopPropagation();
          onAttack();
        }}
      >
        <title>{onAttack ? `${description}. Нажмите, чтобы напасть` : description}</title>
        <line className="road-sighting-tether" visibility="hidden" />
        <line className="site-leader" />
        <circle className="road-sighting-disc" r="13" />
        <use className="map-icon" href={mapIconHref(icon)} x="-10" y="-10" width="20" height="20" />
        <text key={label} className="site-label" data-major="true" textAnchor="middle" y="-29">
          {label}
        </text>
      </g>
    </g>
  );
}

function PaintedQuestTarget({
  target,
  sheet,
}: {
  readonly target: ContractTerrainTargetMarker;
  readonly sheet: PaintedCartography['sheet'];
}) {
  const position = toPixel(
    {
      xMicroFp: String(target.xFp * 65536),
      zMicroFp: String(target.zFp * 65536),
    },
    sheet,
  );
  return (
    <g
      className="painted-quest-target"
      data-x={position.x}
      data-y={position.y}
      transform={`translate(${position.x} ${position.y})`}
      role="img"
      aria-label={`${target.label}: место на дороге`}
    >
      <line className="site-leader" visibility="hidden" />
      <circle className="quest-target-halo" r="17" />
      <path className="quest-target-mark" d="M 0 -11 L 8 0 L 0 11 L -8 0 Z" />
      <text className="quest-target-label" data-major="true" textAnchor="middle" y="-22">
        {target.label}
      </text>
    </g>
  );
}

export function PaintedMapCanvas(props: PaintedMapProps) {
  const refs = useRef<PaintedMapRefs>({
    map: { current: null },
    tileLayer: { current: null },
    knowledgeOverlay: { current: null },
    revealMask: { current: null },
    visibleFrontier: { current: null },
    party: { current: null },
    position: { current: undefined },
    camera: { current: undefined },
    zoomTarget: { current: undefined },
    cartographyView: { current: undefined },
    latest: { current: props },
  }).current;
  const { map, tileLayer, knowledgeOverlay, revealMask, visibleFrontier, party } = refs;
  const [tileError, setTileError] = useState(false);
  refs.latest.current = props;

  useEffect(() => mountPaintedMap(refs, setTileError), [props.cartography.mapEdition, refs]);

  useEffect(() => {
    setTileError(false);
  }, [props.cartography.revision]);

  useEffect(() => {
    refreshPaintedCartography(props.cartography, refs.cartographyView.current, refs.camera.current);
  }, [props.cartography, refs]);

  const actions = new Set(props.sites.map((site) => site.siteId));
  // An approximate quest clue can share a town anchor. Keep the town as the only hit target.
  const markers = props.cartography.sites;
  const notes = new Map<string, string>();
  const sites = markers.filter((site) => {
    if (!site.questMarker || actions.has(site.siteId)) return true;
    const town = markers.find(
      (other) =>
        actions.has(other.siteId) &&
        other.point.xMicroFp === site.point.xMicroFp &&
        other.point.zMicroFp === site.point.zMicroFp,
    );
    if (!town) return true;
    notes.set(town.siteId, site.name);
    return false;
  });
  return (
    <div className="painted-map-stage">
      <svg
        ref={map}
        className={`world-map painted-world-map${props.night ? ' painted-world-map-night' : ''}`}
        aria-label="Карта Серого Поречья. Перетаскивание двигает карту, колесо мыши меняет масштаб, правая кнопка задаёт путь, S или пробел останавливает отряд."
        tabIndex={0}
        preserveAspectRatio="none"
      >
        <defs>
          <mask
            id="painted-known-terrain-mask"
            x="0"
            y="0"
            width={props.cartography.sheet.width}
            height={props.cartography.sheet.height}
            maskUnits="userSpaceOnUse"
            style={{ maskType: 'alpha' }}
          >
            <image
              ref={revealMask}
              x="0"
              y="0"
              width={props.cartography.sheet.width}
              height={props.cartography.sheet.height}
            />
          </mask>
        </defs>
        <rect
          className="painted-map-ground"
          x="0"
          y="0"
          width={props.cartography.sheet.width}
          height={props.cartography.sheet.height}
        />
        <image
          className="painted-map-unknown"
          x="0"
          y="0"
          width={props.cartography.sheet.width}
          height={props.cartography.sheet.height}
          href={unknownPaper}
        />
        <g ref={tileLayer} className="painted-map-tiles" mask="url(#painted-known-terrain-mask)" />
        <image
          ref={knowledgeOverlay}
          className="painted-map-knowledge"
          x="0"
          y="0"
          mask="url(#painted-known-terrain-mask)"
        />
        <path ref={visibleFrontier} className="painted-map-frontier" />
        <g className="painted-map-sites">
          {sites.map((site) => (
            <PaintedSiteMarker
              key={site.siteId}
              site={site}
              sheet={props.cartography.sheet}
              actionable={actions.has(site.siteId)}
              {...(notes.has(site.siteId) && { note: notes.get(site.siteId)! })}
              selected={site.siteId === props.selectedSiteId}
              onSelectSite={props.onSelectSite}
            />
          ))}
        </g>
        <g className="painted-map-quest-targets">
          {props.questTargets
            .filter((target) => target.mapEdition === props.cartography.mapEdition)
            .map((target) => (
              <PaintedQuestTarget
                key={`${target.mapEdition}:${target.xFp}:${target.zFp}`}
                target={target}
                sheet={props.cartography.sheet}
              />
            ))}
        </g>
        <PaintedRoute current={props.current} sheet={props.cartography.sheet} />
        <PaintedTerrainGoal
          current={props.current}
          cartography={props.cartography}
          questTargets={props.questTargets}
        />
        <g className="painted-map-road-sightings">
          {props.bands?.map((band) => (
            <PaintedBand key={band.bandId} band={band} sheet={props.cartography.sheet} />
          ))}
          {props.regiments?.map(({ side, siteId, stands, point }) => (
            <PaintedRoadBadge
              key={`${side}:${siteId}`}
              point={point}
              sheet={props.cartography.sheet}
              kind={stands}
              side={side}
              icon={stands === 'CAMP' ? 'camp' : 'patrol'}
              name={regimentName(side)}
            />
          ))}
          {props.roadSightings?.map(({ id, kind, side, state, point }) => (
            <PaintedRoadBadge
              key={id}
              point={point}
              sheet={props.cartography.sheet}
              kind={kind}
              side={side}
              icon={sightingIcons[kind]}
              name={roadPeopleName({ kind, ...(side && { side }) })}
              state={state === 'MOVING' ? 'движется' : 'стоит'}
            />
          ))}
          {props.roadMemories?.map(({ kind, point }) => (
            <PaintedRoadBadge
              key={kind}
              point={point}
              sheet={props.cartography.sheet}
              kind={kind}
              name={memoryNames[kind]}
            />
          ))}
        </g>
        <g ref={party} className="painted-map-party" visibility="hidden" aria-label="Ваш отряд">
          <g className="painted-party-badge">
            <line className="road-sighting-tether" visibility="hidden" />
            <circle r="15" />
            <use href={mapIconHref('company')} x="-12" y="-12" width="24" height="24" />
          </g>
        </g>
      </svg>
      {tileError && (
        <p className="painted-map-error" role="alert">
          Часть карты недоступна. Обновите страницу, чтобы повторить загрузку.
        </p>
      )}
    </div>
  );
}
