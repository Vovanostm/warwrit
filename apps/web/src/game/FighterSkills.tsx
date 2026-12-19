import type { CompanySummaryDto } from '@warwrit/protocol';
import { groupedSkills, skillTips } from './skills.js';
import { bladeSpecialization, skillLabel } from './format.js';
import { techniqueId } from './techniques.js';

type Fighter = CompanySummaryDto['characters'][number];

export function FighterSkills({
  fighter,
  fallen,
  active,
  onVisitWatch,
  onDevelop,
}: {
  fighter: Fighter;
  onDevelop?: (() => void) | undefined;
  fallen: boolean;
  active: boolean;
  onVisitWatch: (() => void) | undefined;
}) {
  if (!fighter.skills?.length) return null;
  const blades = fighter.skills.find(({ skillId }) => skillId === 'blades');
  const chosen = fighter.perkIds.map(bladeSpecialization).find(Boolean);
  const available = active && !fallen && fighter.knownStatus === 'AVAILABLE';
  const choices = active && !fallen ? (fighter.perkChoices ?? []) : [];
  const offered = onDevelop ? choices.length > 0 : choices.some((p) => p.skillId === 'blades');
  const technique = onDevelop && choices.some((p) => techniqueId(p.effect.attribute));
  const heading = technique
    ? 'Навыки · можно выбрать один приём навсегда'
    : offered
      ? onDevelop
        ? 'Навыки · доступен выбор'
        : 'Навыки · выберите специализацию'
      : 'Навыки';
  return (
    <details className="person-skills">
      <summary aria-label={`${heading} · ${fighter.name}`}>{heading}</summary>
      {onDevelop && !fallen && (
        <button type="button" className="gear-action" onClick={onDevelop}>
          {technique
            ? 'Открыть выбор приёма'
            : offered
              ? 'Открыть выбор'
              : 'Открыть дерево развития'}
        </button>
      )}
      <p>Последние известные уровни</p>
      {groupedSkills(fighter.skills).map(([title, rows]) => (
        <div className="skill-group" key={title}>
          <strong>{title}</strong>
          <ul>
            {rows.map(({ skillId, level }) => {
              const practice =
                !fallen && fighter.lastBattlePractice?.find((row) => row.skillId === skillId);
              const tip = skillTips.get(skillId);
              const label = (
                <>
                  <span>{skillLabel(skillId)}</span>
                  <span>Уровень {level}</span>
                </>
              );
              return (
                <li key={skillId}>
                  {tip ? (
                    <details>
                      <summary>{label}</summary>
                      <p>{tip}</p>
                    </details>
                  ) : (
                    <div>{label}</div>
                  )}
                  {practice && (
                    <small>
                      Последний бой ·{' '}
                      {practice.levelAfter === practice.levelBefore
                        ? 'опыт получен, уровень прежний'
                        : `${practice.levelBefore} → ${practice.levelAfter}`}
                    </small>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {blades && (
        <div className="blade-path">
          {!onDevelop && (
            <>
              <strong>Клинки · специализация</strong>
              {chosen ? (
                <p>Выбрана {chosen}. Бонус действует только с клинком в руках.</p>
              ) : offered ? (
                <button
                  type="button"
                  className="gear-action"
                  onClick={() =>
                    document.getElementById(`perk-choice-${fighter.characterId}`)?.focus()
                  }
                >
                  Сравнить специализации
                </button>
              ) : (
                <p>
                  {blades.level < 25
                    ? 'На 25-м уровне можно выбрать точность или инициативу.'
                    : 'Сейчас выбрать специализацию нельзя.'}
                </p>
              )}
            </>
          )}
          {available && chosen && <p>Сменить специализацию можно у Гордея Лапы.</p>}
          {available &&
            (onVisitWatch ? (
              <button type="button" className="gear-action" onClick={onVisitWatch}>
                Обучение → Караульня
              </button>
            ) : (
              <p>Каменный Брод · Караульня · Гордей Лапа</p>
            ))}
        </div>
      )}
    </details>
  );
}
