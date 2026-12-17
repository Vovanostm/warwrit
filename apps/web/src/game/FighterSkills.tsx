import type { CompanySummaryDto } from '@warwrit/protocol';
import { bladeSpecialization, skillLabel } from './format.js';

type Fighter = CompanySummaryDto['characters'][number];

export function FighterSkills({
  fighter,
  fallen,
  active,
  onVisitWatch,
}: {
  fighter: Fighter;
  fallen: boolean;
  active: boolean;
  onVisitWatch: (() => void) | undefined;
}) {
  if (!fighter.skills?.length) return null;
  const blades = fighter.skills.find(({ skillId }) => skillId === 'blades');
  const chosen = fighter.perkIds.map(bladeSpecialization).find(Boolean);
  const available = active && !fallen && fighter.knownStatus === 'AVAILABLE';
  const offered =
    blades && active && !fallen && fighter.perkChoices?.some(({ skillId }) => skillId === 'blades');
  return (
    <details className="person-skills">
      <summary>
        Навыки {fighter.name}
        {offered && ' · доступен выбор'}
      </summary>
      <p>Последние известные уровни</p>
      <ul>
        {fighter.skills.map(({ skillId, level }) => {
          const practice =
            !fallen && fighter.lastBattlePractice?.find((row) => row.skillId === skillId);
          return (
            <li key={skillId}>
              <span>{skillLabel(skillId)}</span>
              <span>Уровень {level}</span>
              {practice && (
                <small>
                  Последний бой ·{' '}
                  {practice.levelAfter === practice.levelBefore
                    ? 'практика без повышения уровня'
                    : `${practice.levelBefore} → ${practice.levelAfter}`}
                </small>
              )}
            </li>
          );
        })}
      </ul>
      {blades && (
        <div className="blade-path">
          <strong>Клинки · специализация на уровне 25</strong>
          {chosen ? (
            <p>
              Выбрана {chosen}. {available && 'Сменить выбор можно у Гордея Лапы в Каменном Броде.'}
            </p>
          ) : offered ? (
            <button
              type="button"
              className="gear-action"
              onClick={() => document.getElementById(`perk-choice-${fighter.characterId}`)?.focus()}
            >
              Сравнить специализации
            </button>
          ) : (
            <p>
              Точность повышает шанс попасть, инициатива помогает ходить раньше.{' '}
              {blades.level < 25
                ? `Пройдено ${blades.level} из 25 уровней.`
                : 'Сейчас выбор недоступен.'}
            </p>
          )}
          {available &&
            (onVisitWatch ? (
              <button type="button" className="gear-action" onClick={onVisitWatch}>
                Обучение → Караульня
              </button>
            ) : (
              <p>Обучение клинкам · Каменный Брод, Караульня.</p>
            ))}
        </div>
      )}
      {available && (
        <p>
          Оружейный навык растёт, когда боец атакует врага этим оружием. Попадание даёт больше
          практики, чем промах.
        </p>
      )}
    </details>
  );
}
