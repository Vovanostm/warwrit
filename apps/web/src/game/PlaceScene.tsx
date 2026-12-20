import { useEffect, useRef, useState, type PointerEvent, type Ref } from 'react';
import { PlaceActivity } from './PlaceActivity.js';
import { formatCrowns } from './format.js';
import type { ContractPlaceFact } from './contract-visits.js';
import { BUILDINGS, placeBuildings, type BuildingType } from './place-buildings.js';
import { mountPlaceDepth } from '../renderer/place-depth-scene.js';
import { PLACE_LOOK_LIMIT } from '../renderer/place-depth-projection.js';
import './place-scene.css';

interface PlaceProps {
  readonly siteId: string;
  readonly name: string;
  readonly kind: 'CITY' | 'VILLAGE' | 'LANDMARK';
  readonly night: boolean;
  readonly facts?: readonly ContractPlaceFact[];
  readonly canEnter: boolean;
  readonly inside: BuildingType | null;
  readonly onInside: (type: BuildingType | null) => void;
  readonly onMap: () => void;
  readonly onContracts: () => void;
  readonly onEquipment: () => void;
  readonly chapel?: { readonly priceQ: string; readonly onCare: () => void } | undefined;
}
type PlaceLayout = ReturnType<typeof placeBuildings>;
type PaintedBuilding = PlaceLayout['buildings'][number];

export function PlaceScene(props: PlaceProps) {
  const scene = useRef<HTMLDivElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const inside = props.inside;
  const layout = placeBuildings(props.siteId, props.kind);
  const closed = props.facts?.find((fact) => fact.closedBuilding)?.closedBuilding;
  const activeVisit = visitedBuilding(layout, inside, props.canEnter);
  const closure = activeVisit
    ? props.facts?.find((fact) => fact.closedBuilding === activeVisit.type)
    : undefined;
  function leaveBuilding() {
    const type = inside;
    props.onInside(null);
    requestAnimationFrame(() =>
      scene.current?.querySelector<HTMLButtonElement>(`[data-building="${type}"]`)?.focus(),
    );
  }
  function enterBuilding(type: BuildingType) {
    props.onInside(type);
    requestAnimationFrame(() => {
      const back = returnButton.current;
      back?.focus({ preventScroll: true });
      back?.closest('.place-interior')?.scrollIntoView({ block: 'nearest' });
      back?.scrollIntoView({ block: 'nearest' });
    });
  }
  return (
    <section
      className={`place-scene${props.night ? ' place-night' : ''}`}
      aria-label={`Локация: ${props.name}`}
    >
      <PlaceHeader name={props.name} night={props.night} onMap={props.onMap} />
      <PlaceMemory
        facts={closure ? props.facts?.filter((fact) => fact !== closure) : props.facts}
      />
      <div
        ref={scene}
        className="place-diorama"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && activeVisit) {
            event.stopPropagation();
            leaveBuilding();
          }
        }}
      >
        <div hidden={Boolean(activeVisit)}>
          <PlaceOverview
            key={props.siteId}
            closed={closed}
            layout={layout}
            canEnter={props.canEnter}
            onEnter={enterBuilding}
          />
        </div>
        {activeVisit && (
          <PlaceVisit
            name={props.name}
            siteId={props.siteId}
            building={activeVisit}
            closedDetail={closure?.text}
            chapel={props.chapel}
            layout={layout}
            onContracts={props.onContracts}
            onEquipment={props.onEquipment}
            onLeave={leaveBuilding}
            returnRef={returnButton}
          />
        )}
      </div>
      {!activeVisit && (
        <PlaceBuildingMenu
          closed={closed}
          layout={layout}
          canEnter={props.canEnter}
          onEnter={enterBuilding}
        />
      )}
      <PlaceCaption
        canEnter={props.canEnter}
        closed={Boolean(closure)}
        inside={Boolean(activeVisit)}
      />
    </section>
  );
}

function PlaceMemory({ facts }: { facts: readonly ContractPlaceFact[] | undefined }) {
  if (!facts || facts.length === 0) return null;
  return (
    <aside className="place-memory" aria-label="Результаты наших поручений">
      {facts.map((fact) => (
        <p key={fact.instanceId}>{fact.text}</p>
      ))}
    </aside>
  );
}

function visitedBuilding(layout: PlaceLayout, type: BuildingType | null, canEnter: boolean) {
  if (!canEnter) return undefined;
  return layout.buildings.find((building) => building.type === type);
}

function parallax(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse') return;
  const rect = event.currentTarget.getBoundingClientRect();
  if (event.currentTarget.classList.contains('place-depth-active')) return;
  event.currentTarget.style.setProperty(
    '--look-x',
    `${((event.clientX - rect.left) / rect.width - 0.5) * 18}px`,
  );
  event.currentTarget.style.setProperty(
    '--look-y',
    `${((event.clientY - rect.top) / rect.height - 0.5) * 10}px`,
  );
}

function PlaceHeader(props: Pick<PlaceProps, 'name' | 'night' | 'onMap'>) {
  return (
    <header className="place-scene-header">
      <div>
        <span className="place-eyebrow">Серое Поречье · {props.night ? 'ночь' : 'день'}</span>
        <h2>{props.name}</h2>
      </div>
      <button type="button" className="action action-quiet" onClick={props.onMap}>
        ← Карта
      </button>
    </header>
  );
}

function mountOverviewDepth(canvas: HTMLCanvasElement, root: HTMLElement, layout: PlaceLayout) {
  if (!layout.image || !layout.depth) return;
  const anchors = [
    ...root.querySelectorAll<HTMLElement>('.place-building, .place-smoke, .place-activity'),
  ].map((element) => ({
    element,
    x: parseFloat(element.style.left),
    y: parseFloat(element.style.top),
  }));
  const status = (active: boolean) => {
    root.classList.toggle('place-depth-active', active);
    root.dataset['depth'] = active ? 'active' : 'fallback';
    if (!active) {
      root.style.setProperty('--look-x', '0px');
      root.style.setProperty('--look-y', '0px');
    }
  };
  try {
    return mountPlaceDepth(canvas, layout.image, layout.depth, anchors, status, (look) => {
      root.style.setProperty('--look-x', `${(look.x / PLACE_LOOK_LIMIT.x) * 30}px`);
      root.style.setProperty('--look-y', `${(look.y / PLACE_LOOK_LIMIT.y) * 15}px`);
    });
  } catch {
    status(false);
    return undefined;
  }
}

function PlaceOverview(props: {
  readonly closed: BuildingType | undefined;
  readonly layout: PlaceLayout;
  readonly canEnter: boolean;
  readonly onEnter: (type: BuildingType) => void;
}) {
  const [ready, setReady] = useState(false);
  const panorama = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const depth = useRef<ReturnType<typeof mountPlaceDepth> | undefined>(undefined);
  useEffect(() => {
    const root = panorama.current;
    if (!canvas.current || !root) return;
    depth.current = mountOverviewDepth(canvas.current, root, props.layout);
    return () => {
      depth.current?.dispose();
      depth.current = undefined;
    };
  }, [props.layout.image, props.layout.depth]);
  return (
    <div
      ref={panorama}
      className="place-panorama"
      style={{ aspectRatio: props.layout.aspect }}
      onPointerMove={(event) => {
        parallax(event);
        if (event.pointerType !== 'mouse') return;
        const rect = event.currentTarget.getBoundingClientRect();
        depth.current?.look(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          ((event.clientY - rect.top) / rect.height) * 2 - 1,
        );
      }}
      onPointerLeave={(event) => {
        if (!event.currentTarget.classList.contains('place-depth-active')) {
          event.currentTarget.style.setProperty('--look-x', '0px');
          event.currentTarget.style.setProperty('--look-y', '0px');
        }
        depth.current?.look(0, 0);
      }}
    >
      <img
        className="place-distance place-art"
        src={props.layout.distance}
        alt=""
        draggable={false}
      />
      <div className={`place-midground${ready ? ' place-painted' : ''}`}>
        <img
          className="place-settlement place-art"
          src={props.layout.image}
          alt=""
          draggable={false}
          onLoad={() => setReady(true)}
        />
        <canvas ref={canvas} className="place-depth-canvas place-art" aria-hidden="true" />
        <PlaceActivity layout={props.layout} />
        {props.layout.smoke.map(([x, y]) => (
          <BuildingSmoke key={`${x}:${y}`} x={x} y={y} />
        ))}
      </div>
      <img
        className="place-foreground place-art"
        src={props.layout.foreground}
        alt=""
        draggable={false}
      />
      <div className={`place-entrances${ready ? ' place-painted' : ''}`}>
        {props.layout.buildings.map((building) => (
          <BuildingEntrance
            key={building.type}
            closed={props.closed === building.type}
            building={building}
            ruined={props.layout.ruined}
            canEnter={props.canEnter && ready}
            onEnter={props.onEnter}
          />
        ))}
      </div>
      <div className="place-atmosphere" aria-hidden="true" />
      {!ready && (
        <p className="place-loading" role="status">
          Открываем вид поселения…
        </p>
      )}
    </div>
  );
}

function buildingName(type: BuildingType, ruined: boolean) {
  return ruined ? 'Двор мельницы' : BUILDINGS[type].name;
}

function BuildingEntrance(props: {
  readonly closed: boolean;
  readonly building: PaintedBuilding;
  readonly ruined: boolean;
  readonly canEnter: boolean;
  readonly onEnter: (type: BuildingType) => void;
}) {
  const name = buildingName(props.building.type, props.ruined);
  return (
    <button
      type="button"
      data-building={props.building.type}
      className="place-building"
      style={{ left: `${props.building.x}%`, top: `${props.building.y}%` }}
      disabled={!props.canEnter}
      aria-label={props.closed ? `Осмотреть: ${name} (закрыто)` : `Войти: ${name}`}
      aria-describedby="place-access"
      onClick={() => props.onEnter(props.building.type)}
    >
      <span className="place-door" aria-hidden="true">
        ◆
      </span>
      <span className="place-building-label">
        {name}
        {props.closed && ' · закрыто'}
      </span>
    </button>
  );
}

function BuildingSmoke(props: { readonly x: number; readonly y: number }) {
  return (
    <span
      className="place-smoke"
      aria-hidden="true"
      style={{ left: `${props.x}%`, top: `${props.y}%` }}
    >
      <i />
      <i />
      <i />
    </span>
  );
}

function PlaceBuildingMenu(props: {
  readonly closed: BuildingType | undefined;
  readonly layout: PlaceLayout;
  readonly canEnter: boolean;
  readonly onEnter: (type: BuildingType) => void;
}) {
  return (
    <nav className="place-building-menu" aria-label="Здания поселения">
      {props.layout.buildings.map(({ type }) => (
        <button
          key={type}
          type="button"
          disabled={!props.canEnter}
          aria-label={`${type === props.closed ? 'Осмотреть' : 'Открыть'}: ${buildingName(type, props.layout.ruined)}`}
          onClick={() => props.onEnter(type)}
        >
          {buildingName(type, props.layout.ruined)}
          {type === props.closed && ' · закрыто'}
        </button>
      ))}
    </nav>
  );
}

const RUIN_VISIT = {
  name: 'У колеса',
  interior: 'Мельничный двор',
  detail: 'Крыша провалилась. Вода всё ещё бежит под колесом. У стены виден дощатый люк.',
  service: '',
};

function PlaceVisit(
  props: Pick<PlaceProps, 'name' | 'siteId' | 'onContracts' | 'onEquipment' | 'chapel'> & {
    readonly building: PaintedBuilding;
    readonly closedDetail: string | undefined;
    readonly layout: PlaceLayout;
    readonly onLeave: () => void;
    readonly returnRef: Ref<HTMLButtonElement>;
  },
) {
  const selected = props.layout.ruined ? RUIN_VISIT : BUILDINGS[props.building.type];
  const supplies = props.siteId === 'severny-dvor' && props.building.type === 'granary';
  const service =
    props.building.type === 'herbalist' && props.siteId === 'bereznyak'
      ? 'За медицинскими наборами загляните на базар.'
      : supplies
        ? BUILDINGS.market.service
        : selected.service;
  return (
    <div className="place-interior" aria-label={selected.interior}>
      <PlaceDetail building={props.building} layout={props.layout} />
      <div className="place-interior-copy">
        <span className="place-eyebrow">
          {props.name} · {props.closedDetail ? 'У закрытой двери' : selected.interior}
        </span>
        <h3>{selected.name}</h3>
        <p>{props.closedDetail ?? selected.detail}</p>
        {props.closedDetail === undefined && (
          <>
            {props.building.type === 'chapel' && props.siteId === 'kamenny-brod' ? (
              <>
                {props.chapel && (
                  <p className="place-service">
                    Перевязка — {formatCrowns(props.chapel.priceQ)} кр.
                  </p>
                )}
                <button className="action" type="button" onClick={props.onContracts}>
                  К поручениям →
                </button>
                {props.chapel && (
                  <button className="action" type="button" onClick={props.chapel.onCare}>
                    Уход за ранами →
                  </button>
                )}
              </>
            ) : (
              service && <p className="place-service">{service}</p>
            )}
            <VisitAction
              type={props.building.type}
              ruined={props.layout.ruined}
              supplies={supplies}
              onContracts={props.onContracts}
              onEquipment={props.onEquipment}
            />
          </>
        )}
        <button
          ref={props.returnRef}
          className="action action-quiet"
          type="button"
          onClick={props.onLeave}
        >
          {props.layout.ruined ? '← Во двор' : '← На площадь'}
        </button>
      </div>
    </div>
  );
}

function PlaceDetail(props: { readonly building: PaintedBuilding; readonly layout: PlaceLayout }) {
  const [x, y, width, height] = props.building.crop;
  // Crops are percentages of a non-square painting. Use one scale for both axes.
  const { aspect, painting } = props.layout;
  return (
    <svg
      className="place-detail place-art"
      viewBox={`${x * aspect} ${y} ${width * aspect} ${height}`}
      aria-hidden="true"
    >
      <image href={painting} width={100 * aspect} height="100" />
    </svg>
  );
}

function VisitAction(
  props: Pick<PlaceProps, 'onContracts' | 'onEquipment'> & {
    readonly type: BuildingType;
    readonly ruined: boolean;
    readonly supplies: boolean;
  },
) {
  if (props.supplies || props.type === 'market') {
    return (
      <button className="action" type="button" onClick={props.onContracts}>
        Купить припасы →
      </button>
    );
  }
  return <OrdinaryVisitAction {...props} />;
}

function OrdinaryVisitAction(
  props: Pick<PlaceProps, 'onContracts' | 'onEquipment'> & {
    readonly type: BuildingType;
    readonly ruined: boolean;
  },
) {
  if (['elder', 'herbalist', 'watch', 'inn'].includes(props.type) || props.ruined) {
    return (
      <button className="action" type="button" onClick={props.onContracts}>
        Поручения и действия →
      </button>
    );
  }
  if (props.type !== 'forge') return null;
  return (
    <button className="action" type="button" onClick={props.onEquipment}>
      Снаряжение отряда →
    </button>
  );
}

function PlaceCaption(props: {
  readonly canEnter: boolean;
  readonly inside: boolean;
  readonly closed: boolean;
}) {
  return (
    <footer className="place-scene-footer">
      <span id="place-access" className="place-access">
        {props.closed
          ? '◇ Дверь заколочена'
          : props.canEnter
            ? '◆ Входы доступны вашему отряду'
            : '◇ Вид издали · чтобы войти, прибудьте сюда'}
      </span>
      <span>
        {props.inside ? 'Esc — назад' : 'Выберите вход · на узком экране листайте панораму'}
      </span>
    </footer>
  );
}
