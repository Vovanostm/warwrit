import { useEffect, useRef, useState } from 'react';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
import { Portrait, UnitStates } from './BattleUnitCard.js';
import { battleSideLabel, unitStatus } from './battle-hud-format.js';
import { UnitVitals } from './UnitVitals.js';
import { battleUnitMarker } from './battle-framing.js';
import { battleSideColor } from './battle-side-color.js';

interface Props {
  view: BattlePresentationView;
  selectedUnitId: string | null;
  onSelectUnit: (id: string) => void;
  isAttackable: (unit: Unit) => boolean | undefined;
  setInitiativePointer: (id: string | null) => void;
  setInitiativeFocus: (id: string | null) => void;
  setHoveredTarget: (target: null) => void;
}

export function BattleInitiative(props: Props) {
  const { view } = props;
  const timeline = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ before: false, after: false });
  const [forecastRound, setForecastRound] = useState<number | null>(null);
  const forecast = view.nextRoundInitiative;
  const hasForecast = Boolean(forecast?.unitIds.length);
  const showingForecast = hasForecast && forecast?.round === forecastRound;
  useEffect(() => {
    timeline.current?.scrollTo({ left: 0 });
  }, [view.round, showingForecast]);
  useEffect(() => {
    const element = timeline.current;
    if (!element) return;
    const update = () =>
      setScroll({
        before: element.scrollLeft > 1,
        after: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
      });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener('scroll', update);
    update();
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', update);
    };
  }, [view.status, view.viewRevision, showingForecast]);
  if (view.status !== 'active') return null;
  return (
    <nav className="battle-initiative" aria-label="Очередь инициативы">
      <RoundMarker round={showingForecast && forecast ? forecast.round : view.round} />
      <button
        className="battle-control battle-timeline-arrow"
        type="button"
        aria-label="Предыдущие ходы"
        disabled={!scroll.before}
        onClick={() =>
          timeline.current?.scrollBy({
            left: -timeline.current.clientWidth * 0.75,
            behavior: 'smooth',
          })
        }
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 5-7 7 7 7" />
        </svg>
      </button>
      <div className="battle-timeline" ref={timeline}>
        <div
          className="battle-current-queue"
          role="group"
          aria-label="Ходы текущего раунда"
          hidden={showingForecast}
        >
          {(view.initiativeOrder ?? []).map((id, index) => (
            <InitiativeUnit
              key={id}
              {...props}
              id={id}
              index={index}
              round={view.round}
              past={index < (view.turnIndex ?? 0)}
            />
          ))}
        </div>
        {forecast && hasForecast && (
          <div
            className="battle-next-queue"
            role="group"
            aria-label="Прогноз следующего раунда"
            hidden={!showingForecast}
          >
            {forecast.unitIds.map((id, index) => (
              <InitiativeUnit
                key={id}
                {...props}
                id={id}
                index={index}
                round={forecast.round}
                forecast
              />
            ))}
          </div>
        )}
      </div>
      <button
        className="battle-control battle-timeline-arrow"
        type="button"
        aria-label="Следующие ходы"
        disabled={!scroll.after}
        onClick={() =>
          timeline.current?.scrollBy({
            left: timeline.current.clientWidth * 0.75,
            behavior: 'smooth',
          })
        }
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
      {forecast && hasForecast ? (
        <button
          className="battle-next-round-button"
          type="button"
          aria-pressed={showingForecast}
          title={showingForecast ? 'Показать текущий раунд' : 'Показать прогноз следующего раунда'}
          onClick={() => setForecastRound(showingForecast ? null : forecast.round)}
        >
          <span aria-hidden="true">{showingForecast ? '«' : '»'}</span>
          {showingForecast ? `Раунд ${view.round}` : `Раунд ${forecast.round}`}
        </button>
      ) : (
        <span />
      )}
    </nav>
  );
}

function RoundMarker({ round }: { round: number }) {
  return (
    <div className="battle-round-divider">
      <span>Раунд</span>
      <b>{round}</b>
    </div>
  );
}

function InitiativeUnit({
  view,
  selectedUnitId,
  onSelectUnit,
  isAttackable,
  setInitiativePointer,
  setInitiativeFocus,
  setHoveredTarget,
  id,
  index,
  round,
  forecast = false,
  past = false,
}: Props & { id: string; index: number; round: number; forecast?: boolean; past?: boolean }) {
  const unit = view.units.find((candidate) => candidate.id === id);
  if (unit?.status !== 'active') return null;
  const side = battleSideLabel(view, unit.sideId);
  const sideIds = view.sides?.map(({ id }) => id);
  const color = sideIds && sideIds.length > 2 ? battleSideColor(unit.sideId, sideIds) : undefined;
  const current = !forecast && view.activation?.actorId === id;
  const attackable = isAttackable(unit);
  const label = initiativeLabel({ unit, forecast, round, index, side, attackable });
  const currentStep = current ? 'step' : undefined;
  return (
    <button
      className="initiative-unit battle-control"
      type="button"
      data-unit-id={id}
      data-side={unit.sideId === view.controlledSideId ? 'human' : 'opponent'}
      data-side-id={unit.sideId}
      style={color ? ({ '--battle-side-color': color } as React.CSSProperties) : undefined}
      title={side}
      data-forecast={forecast || undefined}
      data-past={past || undefined}
      aria-label={`${label} · Метка ${battleUnitMarker(view.units, id)}${past ? ' · Ход завершён' : ''}`}
      aria-current={currentStep}
      aria-pressed={selectedUnitId === id}
      data-attackable={attackable ? 'true' : undefined}
      onClick={() => onSelectUnit(id)}
      onMouseEnter={() => setInitiativePointer(id)}
      onMouseLeave={() => setInitiativePointer(null)}
      onFocus={() => {
        setHoveredTarget(null);
        setInitiativeFocus(id);
      }}
      onBlur={() => setInitiativeFocus(null)}
    >
      <Portrait unit={unit} />
      <UnitVitals unit={unit} />
      <span
        className="battle-side-mark battle-field-key"
        aria-label={side}
        title="Метка бойца на поле"
      >
        {battleUnitMarker(view.units, id)}
      </span>
      <b className="battle-order-number">{index + 1}</b>
      {current && <span className="battle-turn-now">ХОД</span>}
      <UnitStates unit={unit} view={view} compact />
      <InitiativeTooltip unit={unit} attackable={attackable} />
    </button>
  );
}

function InitiativeTooltip({ unit, attackable }: { unit: Unit; attackable: boolean | undefined }) {
  return (
    <span className="battle-initiative-tip" role="tooltip">
      <strong>{unit.name ?? unit.id}</strong>
      <span>
        {unitStatus[unit.status]}
        {unit.initiative === undefined ? '' : ` · инициатива ${unit.initiative}`}
      </span>
      {attackable && <span>Можно атаковать</span>}
    </span>
  );
}

function initiativeLabel({
  unit,
  forecast,
  round,
  index,
  side,
  attackable,
}: {
  unit: Unit;
  forecast: boolean;
  round: number;
  index: number;
  side: string;
  attackable: boolean | undefined;
}): string {
  return `${forecast ? 'Прогноз: ' : ''}Раунд ${round}, ${index + 1}. ${unit.name ?? unit.id} · ${side}${attackable ? ' · Можно атаковать' : ''}`;
}
