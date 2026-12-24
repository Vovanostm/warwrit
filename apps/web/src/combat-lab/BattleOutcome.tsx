import { conditionLabel } from '../game/format.js';
import type { BattlePresentationView } from './battle-presentation.js';
import { battleSideLabel, unitStatus } from './battle-hud-format.js';
import { Icon, Portrait } from './BattleUnitCard.js';

function HuntCompany({
  view,
  fighters,
  label = 'Бойцы вашей компании',
}: {
  view: BattlePresentationView;
  fighters: BattlePresentationView['units'];
  label?: string;
}) {
  const explainHealth = fighters.some(
    ({ id, status, pools: { health } }) =>
      !view.escortedUnitIds?.includes(id) &&
      status !== 'dead' &&
      health &&
      (health.maximum === undefined || health.current < health.maximum),
  );
  return (
    <>
      <ul className="hunt-company" aria-label={label}>
        {fighters.map((unit) => (
          <li key={unit.id} data-status={unit.status}>
            <Portrait unit={unit} view={view} />
            <div>
              <strong>{unit.name}</strong>
              <span>{unitStatus(view, unit)}</span>
              {unit.injuryId && <span>{conditionLabel(unit.injuryId)}</span>}
              {unit.status !== 'dead' && (
                <div className="hunt-field-pools">
                  {(['health', 'armor'] as const).map((key) => {
                    const pool = unit.pools[key];
                    if (!pool) return null;
                    const title = key === 'health' ? 'Здоровье в конце боя' : 'Остаток брони';
                    const value =
                      key === 'health' && pool.maximum !== undefined
                        ? `${pool.current}/${pool.maximum}`
                        : pool.current;
                    return (
                      <span
                        key={key}
                        data-resource={key}
                        title={title}
                        aria-label={`${title}: ${value}`}
                        role="img"
                      >
                        <Icon name={key} />
                        {value}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {explainHealth && (
        <small className="hunt-health-note">
          В бою запас здоровья может быть меньше, чем в «Отряде». Сколько очков боец потерял в бою,
          столько он потеряет и в «Отряде».
        </small>
      )}
    </>
  );
}

export function BattleOutcome({
  view,
  busy,
  onRestart,
  onEditor,
  onContinue,
}: {
  view: BattlePresentationView;
  busy: boolean;
  onRestart: (() => void) | undefined;
  onEditor: (() => void) | undefined;
  onContinue: (() => void) | undefined;
}) {
  const party =
    view.status === 'resolved' && view.returnToHunt && view.viewerSideKnown
      ? view.units.filter(
          (unit) =>
            unit.sideId === view.controlledSideId && !view.otherCompanyUnitIds?.includes(unit.id),
        )
      : [];
  const escorted = party.filter(({ id }) => view.escortedUnitIds?.includes(id));
  const fighters = party.filter((unit) => !escorted.includes(unit));
  const allFallen = fighters.length > 0 && fighters.every((unit) => unit.status === 'dead');
  return (
    <>
      {' '}
      {view.status === 'resolved' && view.outcome && (
        <section className="battle-outcome-panel" aria-label="Результат боя" role="status">
          <p>РАУНД {view.round} · БОЙ ЗАВЕРШЁН</p>
          <h2>{outcomeTitle(view)}</h2>
          <small>{outcomeDescription(view)}</small>
          {fighters.length > 0 && <HuntCompany view={view} fighters={fighters} />}
          {escorted.length > 0 && (
            <>
              <small>Под вашей охраной</small>
              <HuntCompany view={view} fighters={escorted} label="Люди под вашей охраной" />
            </>
          )}
          {view.outcome.winnerSideId === view.controlledSideId &&
            fighters.some((unit) => unit.status === 'active') && (
              <small>Победа подняла дух бойцов, которые устояли.</small>
            )}
          {view.outcomeNote && <p className="battle-outcome-note">{view.outcomeNote}</p>}
          <div className="battle-outcome-sides">
            {outcomeSideIds(view).map((sideId) => (
              <OutcomeSide key={sideId} sideId={sideId} view={view} />
            ))}
          </div>
          <footer>
            {onContinue && (
              <button className="battle-control" type="button" disabled={busy} onClick={onContinue}>
                {allFallen
                  ? 'К компании'
                  : view.returnToHunt && !view.roadBattle
                    ? 'К поручению'
                    : 'Вернуться к отряду'}
              </button>
            )}
            {onRestart && (
              <button className="battle-control" type="button" disabled={busy} onClick={onRestart}>
                Начать заново
              </button>
            )}
            {onEditor && (
              <button className="battle-control" type="button" disabled={busy} onClick={onEditor}>
                К редактору
              </button>
            )}
          </footer>
        </section>
      )}
    </>
  );
}

function outcomeTitle(view: BattlePresentationView) {
  if (view.outcome?.winnerSideId === null) return 'Ничья';
  if ((view.sides?.length ?? 0) > 2 && view.outcome?.winnerSideId)
    return `Победила сторона ${view.sides!.findIndex(({ id }) => id === view.outcome?.winnerSideId) + 1}`;
  if (view.viewerSideKnown === false) return 'Бой завершён';
  if (view.outcome?.winnerSideId !== view.controlledSideId) return 'Поражение';
  if (!view.huntUnfinished) return 'Победа';
  return view.units.every(
    (unit) => unit.sideId === view.controlledSideId || unit.status === 'retreated',
  )
    ? 'Охота не завершена'
    : 'Победа · охота не завершена';
}

function outcomeDescription(view: BattlePresentationView) {
  if (view.outcome?.reason === 'round-limit') return 'Достигнут предел раундов.';
  if ((view.sides?.length ?? 0) > 2) return 'Бой завершён.';
  if (view.viewerSideKnown === false)
    return 'Победившая сторона определена; принадлежность вашей компании неизвестна.';
  if (view.huntUnfinished) return 'Поле за вами.';
  if (view.outcome?.winnerSideId === view.controlledSideId)
    return 'У противника не осталось бойцов в строю.';
  if (view.otherCompanyUnitIds?.length)
    return 'В вашей роте и у союзников не осталось бойцов в строю.';
  if (view.returnToHunt && view.outcome?.winnerSideId) {
    const party = view.units.filter((unit) => unit.sideId === view.controlledSideId);
    if (party.length && party.every((unit) => unit.status === 'retreated'))
      return 'Весь отряд отступил. Откройте «Отряд», чтобы осмотреть раны и назначить отдых.';
    if (
      party.some((unit) => unit.status === 'retreated') &&
      party.some((unit) => unit.status === 'dead')
    )
      return 'В «Отряде» проверьте раны выживших и жалованье погибших.';
  }
  return 'В вашем отряде не осталось бойцов в строю.';
}

function outcomeSideIds(view: BattlePresentationView): string[] {
  const sides = [
    ...new Set([
      ...(view.sides ?? []).map((side) => side.id),
      ...view.units.map((unit) => unit.sideId),
    ]),
  ];
  return sides.length > 2 || view.viewerSideKnown === false
    ? sides
    : [view.controlledSideId, ...sides.filter((id) => id !== view.controlledSideId)];
}

function OutcomeSide({ sideId, view }: { sideId: string; view: BattlePresentationView }) {
  const units = view.units.filter(
    (unit) => unit.sideId === sideId && !view.escortedUnitIds?.includes(unit.id),
  );
  const survived = units.filter((unit) => unit.survived).length;
  const label =
    outcomeSideIds(view).length > 2 || view.viewerSideKnown === false
      ? battleSideLabel(view, sideId)
      : sideId === view.controlledSideId
        ? view.otherCompanyUnitIds?.length
          ? 'Ваш отряд и союзники'
          : 'Ваш отряд'
        : 'Противник';
  return (
    <div data-side-id={sideId}>
      <strong>{label}</strong>
      <span>
        В строю <b>{units.filter((unit) => unit.status === 'active').length}</b>
      </span>
      <span>
        Погибли <b>{units.filter((unit) => unit.status === 'dead').length - survived}</b>
      </span>
      {survived > 0 && (
        <span>
          Тяжело ранены <b>{survived}</b>
        </span>
      )}
      <span>
        Отступили <b>{units.filter((unit) => unit.status === 'retreated').length}</b>
      </span>
      <span>
        Сдались <b>{units.filter((unit) => unit.status === 'surrendered').length}</b>
      </span>
    </div>
  );
}
