import type { BattlePresentationView } from './battle-presentation.js';
import { eventText, unitStatus } from './battle-hud-format.js';
export function BattleLog({
  view,
  status,
  selectedUnitId,
  onSelectUnit,
}: {
  view: BattlePresentationView;
  status: string;
  selectedUnitId: string | null;
  onSelectUnit: (id: string) => void;
}) {
  const events = view.eventLog?.events ?? view.events ?? [];
  const omitted = view.eventLog?.omittedEventPrefix ?? view.omittedEventPrefix ?? 0;
  return (
    <details
      className="battle-log"
      onToggle={({ currentTarget }) => {
        if (currentTarget.open && view.eventLog) {
          currentTarget.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest' });
        }
      }}
    >
      <summary>
        События боя ({omitted ? `${events.length} из ${omitted + events.length}` : events.length})
      </summary>
      <div className="battle-log-content" role="region" aria-label="Записи боя" tabIndex={0}>
        <p className="battle-status-line">{status}</p>
        <p>{view.sourceNote ?? view.label}</p>
        {omitted > 0 && <p>Пропущено ранних событий: {omitted}</p>}
        <ol start={omitted + 1}>
          {events.map((event) => (
            <li key={event.id}>{eventText(view, event)}</li>
          ))}
        </ol>
        {view.outcome && (
          <p className="battle-result">
            {view.outcome.reason === 'round-limit'
              ? 'Достигнут предел раундов.'
              : 'На поле осталась одна сторона.'}
          </p>
        )}
        <p className="battle-icon-credits">
          Иконки: Lorc, Delapouite, Sbed ·{' '}
          <a href="https://game-icons.net" target="_blank" rel="noreferrer">
            Game Icons
          </a>
          {' · '}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
            CC BY 3.0
          </a>
          {' · адаптированы для интерфейса'}
        </p>
        <div className="battle-unit-rail" aria-label="Бойцы на поле">
          {view.units.map((unit) => (
            <button
              className="battle-roster-unit battle-control"
              key={unit.id}
              type="button"
              aria-pressed={selectedUnitId === unit.id}
              onClick={() => onSelectUnit(unit.id)}
            >
              {unit.name ?? unit.id} · {unitStatus(unit.status, unit.sex)}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
