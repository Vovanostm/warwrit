import { useState, type FormEvent } from 'react';

import type { CompanyOpeningOptionsResponseDto } from '@warwrit/protocol';
import { CompanyPortrait } from './game/CompanyPortrait.js';
import { formatDailyWage, itemLabel } from './game/format.js';
import './company-opening.css';

type Opening = CompanyOpeningOptionsResponseDto['opening'];

function candidateRole({ templateId, gearIds, sex }: Opening['candidates'][number]) {
  if (templateId === 'support') return 'Умеет лечить раны';
  if (gearIds?.includes('spear')) return 'Бьёт копьём на две клетки';
  if (gearIds?.includes('sword') && gearIds.includes('shield'))
    return 'С мечом и щитом +5 к защите';
  return sex === 'female' ? 'Спутница' : 'Спутник';
}

export function CompanyOpening(props: {
  readonly opening: Opening;
  readonly accountId: string;
  readonly pendingAttempt: boolean;
  readonly onRetryPending: (accountId: string) => Promise<void>;
  readonly onCreate: (
    opening: Opening,
    input: {
      readonly name: string;
      readonly leaderName: string;
      readonly selectedCandidateIds: string[];
    },
    accountId: string,
  ) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  // The same server ID can return revised terms. Only carry names across offers.
  const [selection, setSelection] = useState<{ offer: Opening; ids: string[] }>();
  const selectedCandidateIds = selection?.offer === props.opening ? selection.ids : [];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const assets = props.pendingAttempt ? undefined : props.opening.startingAssets;

  const toggleCandidate = (candidateId: string) => {
    setError(undefined);
    setSelection({
      offer: props.opening,
      ids: selectedCandidateIds.includes(candidateId)
        ? selectedCandidateIds.filter((id) => id !== candidateId)
        : [...selectedCandidateIds, candidateId],
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || selectedCandidateIds.length < props.opening.selection.minCount) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await props.onCreate(
        props.opening,
        { name, leaderName, selectedCandidateIds },
        props.accountId,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось открыть компанию.');
      setSubmitting(false);
    }
  };

  const retryPending = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await props.onRetryPending(props.accountId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось повторить сохранение.');
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="journey-message">
        <p className="eyebrow">Новое начало · {props.opening.homeland.label}</p>
        <h1>Соберите компанию</h1>
      </div>
      <form className="opening-form" onSubmit={(event) => void submit(event)}>
        <div className="opening-captain">
          <CompanyPortrait member={props.opening.leaderDefaults} founder />
          <label className="opening-field">
            Имя главы
            <input
              autoComplete="off"
              maxLength={48}
              name="leaderName"
              required
              value={leaderName}
              onChange={(event) => setLeaderName(event.currentTarget.value)}
              disabled={submitting || props.pendingAttempt}
            />
          </label>
          <label className="opening-field">
            Название компании
            <input
              autoComplete="off"
              maxLength={64}
              name="companyName"
              required
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              disabled={submitting || props.pendingAttempt}
            />
          </label>
          <p className="opening-origin">
            {props.opening.origin.label} · {props.opening.familyStory.label}
          </p>
          {!!assets?.leaderGearIds?.length && (
            <p className="opening-loadout">
              <strong>Снаряжение главы</strong> {assets.leaderGearIds.map(itemLabel).join(' · ')}
            </p>
          )}
        </div>
        <fieldset className="opening-candidates" disabled={submitting || props.pendingAttempt}>
          <legend>Выберите одного или двух спутников</legend>
          <div className="candidate-list">
            {props.opening.candidates.map((candidate) => {
              const checked = selectedCandidateIds.includes(candidate.characterId);
              const full = selectedCandidateIds.length >= props.opening.selection.maxCount;
              return (
                <label className="candidate-choice" key={candidate.characterId}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && full}
                    onChange={() => toggleCandidate(candidate.characterId)}
                  />
                  <CompanyPortrait member={candidate} />
                  <strong>{candidate.name}</strong>
                  <span className="candidate-details">
                    <small>{candidateRole(candidate)}</small>
                    {!!candidate.gearIds?.length && (
                      <small>{candidate.gearIds.map(itemLabel).join(' · ')}</small>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {assets && <StartingSupplies assets={assets} companions={selectedCandidateIds.length} />}
        {error !== undefined && (
          <p className="opening-error" role="alert">
            {error}
          </p>
        )}
        {props.pendingAttempt ? (
          <button
            className="primary-action button-action"
            type="button"
            disabled={submitting}
            onClick={() => void retryPending()}
          >
            {submitting ? 'Повторяем сохранение…' : 'Повторить сохранение компании'}
          </button>
        ) : (
          <div className="opening-confirm">
            <p className="opening-kit">
              Вещи в сумках. Снарядите каждого через «Путь» → «Снарядить отряд».
            </p>
            <button
              className="primary-action button-action"
              type="submit"
              disabled={
                submitting ||
                name.trim().length === 0 ||
                leaderName.trim().length === 0 ||
                selectedCandidateIds.length < props.opening.selection.minCount
              }
            >
              {submitting ? 'Сохраняем компанию…' : 'Открыть компанию'}
            </button>
          </div>
        )}
      </form>
    </>
  );
}

function StartingSupplies(props: {
  readonly assets: NonNullable<Opening['startingAssets']>;
  readonly companions: number;
}) {
  const { crowns, signingCrowns, rations, dailyWageMilli } = props.assets;
  const count = props.companions;
  const cost = count * signingCrowns;
  return (
    <div className="opening-quote" aria-live="polite" aria-atomic="true">
      <dl>
        <div>
          <dt>Найм · по {signingCrowns} кр.</dt>
          <dd>{cost} кр.</dd>
        </div>
        <div>
          <dt>{count ? 'В казне после найма' : 'В казне'}</dt>
          <dd>{crowns - cost} кр.</dd>
        </div>
        {dailyWageMilli !== undefined && (
          <div>
            <dt>Жалованье за день</dt>
            <dd>{formatDailyWage(dailyWageMilli, count)} кр.</dd>
          </div>
        )}
        <div>
          <dt>В обозе · {rations} пайков</dt>
          <dd>{count ? `на ${Math.floor(rations / (count + 1))} дн.` : '—'}</dd>
        </div>
      </dl>
      {count === 0 && dailyWageMilli !== undefined && (
        <p>
          Каждому спутнику полагается {formatDailyWage(dailyWageMilli)} кр. в день. Глава не
          получает жалованья.
        </p>
      )}
      {count === 1 && (
        <p>Вдвоём в бою лидерство не развить. Ещё одного бойца можно поискать в трактире.</p>
      )}
      {count === 2 && <p>Если оба спутника атакуют в одном бою, глава получит опыт лидерства.</p>}
    </div>
  );
}
