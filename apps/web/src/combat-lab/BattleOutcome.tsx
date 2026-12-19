import type { BattlePresentationView } from './battle-presentation.js';
import { battleSideLabel } from './battle-hud-format.js';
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
  return (
    <>
      {' '}
      {view.status === 'resolved' && view.outcome && (
        <section className="battle-outcome-panel" aria-label="Результат боя" role="status">
          <p>РАУНД {view.round} · БОЙ ЗАВЕРШЁН</p>
          <h2>{outcomeTitle(view)}</h2>
          <small>{outcomeDescription(view)}</small>
          {view.outcomeNote && <p className="battle-outcome-note">{view.outcomeNote}</p>}
          <div className="battle-outcome-sides">
            {outcomeSideIds(view).map((sideId) => (
              <OutcomeSide key={sideId} sideId={sideId} view={view} />
            ))}
          </div>
          <footer>
            {onContinue && (
              <button className="battle-control" type="button" disabled={busy} onClick={onContinue}>
                {view.returnToHunt ? 'К поручению' : 'Вернуться к отряду'}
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
  return view.outcome?.winnerSideId === view.controlledSideId ? 'Победа' : 'Поражение';
}

function outcomeDescription(view: BattlePresentationView) {
  if (view.outcome?.reason === 'round-limit') return 'Достигнут предел раундов.';
  if ((view.sides?.length ?? 0) > 2) return 'Бой завершён.';
  if (view.viewerSideKnown === false)
    return 'Победившая сторона определена; принадлежность вашей компании неизвестна.';
  if (view.outcome?.winnerSideId === view.controlledSideId)
    return 'У противника не осталось бойцов в строю.';
  if (view.otherCompanyUnitIds?.length)
    return 'В вашей роте и у союзников не осталось бойцов в строю.';
  if (view.returnToHunt && view.outcome?.winnerSideId) {
    const party = view.units.filter((unit) => unit.sideId === view.controlledSideId);
    if (party.length && party.every((unit) => unit.status === 'retreated'))
      return 'Весь отряд отступил. Откройте «Отряд», чтобы осмотреть раны и назначить отдых.';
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
  const units = view.units.filter((unit) => unit.sideId === sideId);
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
        Погибли <b>{units.filter((unit) => unit.status === 'dead').length}</b>
      </span>
      <span>
        Ушли <b>{units.filter((unit) => unit.status === 'retreated').length}</b>
      </span>
      <span>
        Сдались <b>{units.filter((unit) => unit.status === 'surrendered').length}</b>
      </span>
    </div>
  );
}
