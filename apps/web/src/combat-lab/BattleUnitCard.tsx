import { useEffect, useState } from 'react';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
import { portraitForUnit, spriteMirror, type Facing, type StaticSpriteArt } from './sprite-art.js';
import { battleSideLabel, poolLabels, unitStatus } from './battle-hud-format.js';
const iconPaths = {
  health: 'M14 24 4 14Q-1 3 8 4q4 0 6 5 2-5 6-5 9-1 4 10Z',
  armor: 'M14 3 5 7v8q1 7 9 10 8-3 9-10V7ZM14 6v15',
  stamina: 'M15 2 5 16h8l-1 10 11-15h-8Z',
  morale: 'M5 14l6 6L24 6',
  fear: 'M9 19q5-4 10 0M9 11h1m8 0h1M14 3C1 3 2 23 14 25 26 23 27 3 14 3Z',
  wound: 'M14 3 5 17q-3 9 9 9t9-9ZM9 21q0 3 4 3',
  grid: 'M6 4h8l4 7-4 7H6l-4-7ZM18 11h6l4 7-4 7h-8l-4-7',
  sun: 'M14 2v3m0 18v3M2 14h3m18 0h3M5 5l2 2m14 14 2 2M5 23l2-2M21 7l2-2M19 14a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  skill: 'M14 5v18M5 14h18',
  overview: 'M4 10V4h6m8 0h6v6m0 8v6h-6m-8 0H4v-6',
};
export function Icon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}
export function Portrait({ unit, view }: { unit: Unit; view: BattlePresentationView }) {
  const art = portraitForUnit(unit);
  if (!view.controlledSideId || view.viewerSideKnown === false) return <PortraitArt art={art} />;
  return <PortraitArt art={art} face={unit.sideId === view.controlledSideId ? 1 : -1} />;
}

export function PortraitArt({ art, face }: { art: StaticSpriteArt; face?: Facing }) {
  const bounds = art.portraitBounds ?? art.visibleBounds;
  const mirror = spriteMirror(art, face);
  return (
    <span className="battle-portrait" data-art={art.id}>
      <span className="battle-portrait-art" aria-hidden="true">
        <svg viewBox={bounds.join(' ')} preserveAspectRatio="xMidYMid meet">
          <image
            href={art.url}
            width={art.width}
            height={art.height}
            transform={
              mirror === -1 ? `translate(${2 * bounds[0] + bounds[2]} 0) scale(-1 1)` : undefined
            }
          />
        </svg>
      </span>
    </span>
  );
}
function PanicState({
  unit,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return (
    <>
      {' '}
      {unit.status === 'active' && unit.panicking && (
        <span
          title="В панике нельзя атаковать и выбирать путь. Если безопасного выхода нет, бойцу иногда можно сдаться людям."
          aria-label="Паника"
        >
          <Icon name="fear" />
          {!compact && 'Паника'}
        </span>
      )}
    </>
  );
}
function ThreatState({
  unit,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return (
    <>
      {' '}
      {unit.status === 'active' && unit.threat && (
        <span
          title={`Тяжёлый удар: ${unit.threat.damage.minimum}–${unit.threat.damage.maximum}. ${unit.threat.responseReceived ? 'Ответный ход прошёл' : 'До удара будет ответный ход'}`}
          aria-label="Готовит тяжёлый удар"
        >
          <Icon name="wound" />
          {!compact && 'Готовит удар'}
        </span>
      )}
    </>
  );
}
/** What a beast has eaten or left open, and a body that nobody will save any more. */
function BeastState({ unit, compact = false }: { unit: Unit; compact?: boolean }) {
  return (
    <>
      {' '}
      {unit.status === 'active' && unit.feasts && (
        <span
          title={`Съел павших: ${unit.feasts}. Урон +${unit.feasts * 20}%.`}
          aria-label={`Сыт: урон +${unit.feasts * 20}%`}
        >
          <Icon name="health" />
          {!compact && `Сыт · урон +${unit.feasts * 20}%`}
        </span>
      )}{' '}
      {unit.status === 'active' && unit.exposed && (
        <span
          title="Открылся после тяжёлого удара. Защита −20 до его следующего хода."
          aria-label="Открыт: защита −20"
        >
          <Icon name="armor" />
          {!compact && 'Открыт'}
        </span>
      )}{' '}
      {unit.eaten && !compact && <span>Тело съедено</span>}
    </>
  );
}
function ShakenState({
  unit,
  view,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  const rules = view.ruleHints;
  const shaken =
    rules !== undefined &&
    unit.status === 'active' &&
    unit.pools.morale !== undefined &&
    unit.pools.morale.current <= rules.hit.shakenMoraleThreshold;
  return (
    <>
      {' '}
      {shaken && rules && !unit.panicking && (
        <span
          title={`Мораль ${unit.pools.morale.current} ≤ ${rules.hit.shakenMoraleThreshold}. Точность и защита −${rules.hit.shakenPenalty}.`}
          aria-label={`Дрогнул: точность и защита −${rules.hit.shakenPenalty}`}
        >
          <Icon name="fear" />
          {!compact && 'Дрогнул'}
        </span>
      )}
    </>
  );
}
function ExhaustedState({
  unit,
  view,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  const rules = view.ruleHints;
  const exhausted =
    rules !== undefined &&
    unit.status === 'active' &&
    unit.pools.stamina?.maximum !== undefined &&
    unit.pools.stamina.current * 100 <=
      unit.pools.stamina.maximum * rules.hit.lowStaminaThresholdPercent;
  return (
    <>
      {' '}
      {exhausted && rules && (
        <span
          title={`Силы не выше ${rules.hit.lowStaminaThresholdPercent}% максимума. Точность −${rules.hit.lowStaminaPenalty}.`}
          aria-label={`Истощён: точность −${rules.hit.lowStaminaPenalty}`}
        >
          <Icon name="stamina" />
          {!compact && 'Истощён'}
        </span>
      )}
    </>
  );
}
function GuardState({
  unit,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return (
    <>
      {' '}
      {unit.status === 'active' && unit.guarding && (
        <span
          title={
            unit.shieldBraceRank
              ? `Упор щитом · ранг ${unit.shieldBraceRank}${unit.guardDamageReductionPercent !== undefined ? `: сила входящего удара −${unit.guardDamageReductionPercent}%` : ''}, до следующего хода`
              : unit.guardDamageReductionPercent !== undefined
                ? `Защита: сила входящего удара −${unit.guardDamageReductionPercent}%, до следующего хода`
                : 'Защита'
          }
          aria-label={unit.shieldBraceRank ? `Упор щитом · ранг ${unit.shieldBraceRank}` : 'Защита'}
        >
          <Icon name="armor" />
          {!compact && (unit.shieldBraceRank ? `Упор щитом · ${unit.shieldBraceRank}` : 'Защита')}
        </span>
      )}
    </>
  );
}
function WoundState({
  unit,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return (
    <>
      {' '}
      {(unit.wounds?.length ?? 0) > 0 && (
        <span
          title={`Ранения: ${unit.wounds!.map((w) => (w === 'severe' ? 'тяжёлое' : 'лёгкое')).join(', ')}`}
          aria-label={`Ранений: ${unit.wounds!.length}`}
        >
          <Icon name="wound" />
          {!compact && `Ранений: ${unit.wounds!.length}`}
        </span>
      )}
    </>
  );
}
function StatusState({
  unit,
  view,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return <> {unit.status !== 'active' && <span>{unitStatus(view, unit)}</span>}</>;
}
function TerrainState({
  unit,
  view,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  const tile = view.map.tiles?.find(({ q, r }) => q === unit.position.q && r === unit.position.r);
  return (
    <>
      {' '}
      {!compact && tile && (tile.height > 0 || tile.terrain !== 'plain') && (
        <span title={`Клетка ${tile.q}, ${tile.r}; текущая поверхность, без постоянного эффекта`}>
          {tile.height > 0 && `Высота +${tile.height}`}
          {tile.height > 0 && tile.terrain !== 'plain' && ' · '}
          {tile.terrain === 'mud' ? 'Грязь' : tile.terrain === 'fire' ? 'Огонь' : ''}
        </span>
      )}
    </>
  );
}
export function UnitStates({
  unit,
  view,
  compact = false,
}: {
  unit: Unit;
  view: BattlePresentationView;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'battle-effects' : 'battle-unit-states'}>
      <PanicState unit={unit} view={view} compact={compact} />
      <ThreatState unit={unit} view={view} compact={compact} />
      <BeastState unit={unit} compact={compact} />
      <ShakenState unit={unit} view={view} compact={compact} />
      <ExhaustedState unit={unit} view={view} compact={compact} />
      <GuardState unit={unit} view={view} compact={compact} />
      <WoundState unit={unit} view={view} compact={compact} />
      <StatusState unit={unit} view={view} compact={compact} />
      <TerrainState unit={unit} view={view} compact={compact} />
    </div>
  );
}
export function UnitCard({
  unit,
  actor,
  view,
}: {
  unit: Unit | undefined;
  actor?: boolean;
  view: BattlePresentationView;
}) {
  const points = actor ? view.activation?.actionPoints : undefined;
  return (
    <section
      className={`battle-unit-card ${actor ? 'battle-acting-unit' : 'battle-inspected-unit'}`}
      tabIndex={actor ? undefined : 0}
      aria-label={
        actor ? 'Действующий боец' : unit ? `Состояние: ${unit.name ?? unit.id}` : 'Осмотр бойца'
      }
    >
      <UnitCardHeader unit={unit} actor={actor} view={view} />
      <UnitCardContents unit={unit} view={view} points={points} />
    </section>
  );
}

function UnitCardHeader({
  unit,
  actor,
  view,
}: {
  unit: Unit | undefined;
  actor: boolean | undefined;
  view: BattlePresentationView;
}) {
  return (
    <div className="battle-card-header">
      <span>{cardHeading(view, unit, actor)}</span>
      {actor && view.activation?.deadlineAt && (
        <TurnTimer key={view.activation.deadlineAt} deadlineAt={view.activation.deadlineAt} />
      )}
      {!actor && unit && (
        <small className="battle-inspection-scroll-cue">↓ Ресурсы и состояния ниже</small>
      )}
    </div>
  );
}

function TurnTimer({ deadlineAt }: { deadlineAt: string }) {
  const deadline = Date.parse(deadlineAt);
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setNow(Date.now()), deadline - now - (seconds - 1) * 1000);
    return () => clearTimeout(timer);
  }, [deadline, now, seconds]);
  if (!Number.isFinite(seconds)) return null;
  return (
    <strong role="timer" className="battle-turn-timer" data-urgent={seconds <= 5 || undefined}>
      Осталось {seconds} с
    </strong>
  );
}

function ActionPointReading({ points }: { points: { current: number; maximum?: number } }) {
  return (
    <div
      className="battle-action-points"
      aria-label={`Очки действий: ${points.current}${points.maximum === undefined ? ', максимум неизвестен' : ` из ${points.maximum}`}`}
    >
      {points.maximum !== undefined && (
        <span className="battle-ap-pips" aria-hidden="true">
          {Array.from({ length: points.maximum }, (_, i) => (
            <i key={i} data-filled={i < points.current} />
          ))}
        </span>
      )}
      <b>
        ОД {points.current}
        {points.maximum !== undefined && `/${points.maximum}`}
      </b>
    </div>
  );
}

function UnitCardContents({
  unit,
  view,
  points,
}: {
  unit: Unit | undefined;
  view: BattlePresentationView;
  points: { current: number; maximum?: number } | undefined;
}) {
  if (!unit) {
    return (
      <p className="battle-empty-inspection">
        Наведите на портрет или фигуру.
        <br />
        ЛКМ закрепляет осмотр.
      </p>
    );
  }
  return (
    <>
      <div className="battle-card-main">
        <Portrait unit={unit} view={view} />
        <div className="battle-card-data">
          <div className="battle-card-title">
            <h2>{unit.name ?? unit.id}</h2>
            {points && <ActionPointReading points={points} />}
          </div>
          <UnitPoolList unit={unit} />
        </div>
      </div>
      <UnitStates unit={unit} view={view} />
      {unit.habit && <p className="battle-unit-habit">{unit.habit}</p>}
    </>
  );
}

function UnitPoolList({ unit }: { unit: Unit }) {
  const keys = ['health', 'armor', 'stamina', 'morale'] as const;
  return (
    <dl className="battle-pools">
      {keys
        .filter((key) => unit.pools[key] !== undefined)
        .map((key) => {
          const pool = unit.pools[key]!;
          return (
            <div
              className="battle-resource"
              data-resource={key}
              key={key}
              title={pool.maximum === undefined ? 'Максимум неизвестен' : undefined}
            >
              <Icon name={key} />
              <dt>{poolLabels[key]}</dt>
              <dd>
                <strong>{pool.current}</strong>
                {pool.maximum !== undefined && <small>/{pool.maximum}</small>}
              </dd>
              <span className="battle-resource-track">
                <i style={{ width: resourceWidth(pool) }} />
              </span>
            </div>
          );
        })}
    </dl>
  );
}

function cardHeading(
  view: BattlePresentationView,
  unit: Unit | undefined,
  actor: boolean | undefined,
) {
  if (!actor) return unit ? `${battleSideLabel(view, unit.sideId)} · осмотр` : 'Осмотр бойца';
  if (view.status === 'resolved') return 'Бой завершён';
  if (unit === undefined) return 'Ожидается следующий ход';
  if (unit.partyId && (view.sides?.length ?? 0) > 2) {
    const side = battleSideLabel(view, unit.sideId);
    const index =
      view.parties
        ?.filter((party) => party.sideId === unit.sideId)
        .findIndex((party) => party.id === unit.partyId) ?? -1;
    return index === -1 ? side : `${side} · Отряд ${index + 1}`;
  }
  if (view.controlledUnitIds.includes(unit.id)) {
    if (!view.skippingTurns) return 'Ваш ход';
    return view.roadBattle ? 'Действует без приказа' : 'Пропуск хода';
  }
  if (view.escortedUnitIds?.includes(unit.id)) return 'Под вашей охраной';
  if (view.otherCompanyUnitIds) {
    if (unit.sideId !== view.controlledSideId) return 'Ход противника';
    return view.otherCompanyUnitIds.includes(unit.id) ? 'Ход союзного отряда' : 'Ход вашего отряда';
  }
  return 'Ход другого участника';
}

function resourceWidth(pool: { current: number; maximum?: number }) {
  return `${pool.maximum !== undefined && pool.maximum > 0 ? Math.max(0, Math.min(100, (100 * pool.current) / pool.maximum)) : 0}%`;
}
