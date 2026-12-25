import { useRef, useState } from 'react';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';
import type { ContractVisitProps } from './contract-visits.js';
import { conditionSummary, formatTickDuration, needsHealing, panicRisk } from './format.js';
import './company-recovery.css';
import {
  clearBrowserCompanyRosterAttempt,
  persistBrowserCompanyRosterAttempt,
  postCompanyRosterAttempt,
  readBrowserCompanyRosterAttempt,
  type CompanyRosterAttempt,
} from './company-roster-attempt.js';

const api = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');

/** Mounted per account/company so an old reply cannot change another company's controls. */
export function CompanyRecoveryPanel(props: {
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto;
  readonly objectiveTravel?: ContractVisitProps['objectiveTravel'];
  readonly currentSiteId?: string | null | undefined;
  readonly msPerTick: number;
  readonly onRefresh: () => void;
  readonly refreshBusy?: boolean;
  readonly refreshMessage?: string;
}) {
  const scope = { accountId: props.accountId, companyId: props.company.companyId };
  const [pending, setPending] = useState<CompanyRosterAttempt | undefined>(() => {
    const restored = readBrowserCompanyRosterAttempt(scope, 'SetAssignment');
    return restored.kind === 'AVAILABLE' ? restored.attempt : undefined;
  });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState<string>();

  function prepare(characterId: string, assignment: 'FIELD' | 'RECOVERY') {
    const saved = persistBrowserCompanyRosterAttempt(scope, {
      schemaVersion: 2,
      commandId: crypto.randomUUID(),
      expectedPublicRevision: props.company.revision,
      type: 'SetAssignment',
      payload: { characterId, assignment },
    });
    if (saved.kind === 'SAVED' || saved.kind === 'EXISTING') {
      setPending(saved.attempt);
      return saved.kind === 'SAVED' ? saved.attempt : undefined;
    }
    setMessage('Не удалось сохранить приказ. Он не отправлен; проверьте доступ к хранилищу.');
    return undefined;
  }

  async function send(attempt: CompanyRosterAttempt | undefined) {
    if (!attempt || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      let rejectionCode: string | undefined;
      const result = await postCompanyRosterAttempt(api, attempt, undefined, (code) => {
        rejectionCode = code;
      });
      if (result === 'UNKNOWN' || result === 'UNAUTHENTICATED') {
        setMessage(
          result === 'UNKNOWN'
            ? 'Ответ неизвестен. Повторите тот же приказ.'
            : 'Войдите снова и повторите тот же приказ.',
        );
        return;
      }
      if (!clearBrowserCompanyRosterAttempt(attempt)) {
        setMessage('Ответ получен. Повторите приказ, чтобы подтвердить сохранённый результат.');
        return;
      }
      setPending(undefined);
      setMessage(
        result === 'ACCEPTED'
          ? 'Назначение сохранено.'
          : rejectionCode === 'INSUFFICIENT_ITEMS'
            ? 'Назначение не изменилось. Нужных запасов нет на месте.'
            : 'Приказ отклонён. Обновите сведения и проверьте доступность бойца.',
      );
      props.onRefresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (props.company.runStatus === 'GAME_OVER' && !pending) return null;
  const saved = pending?.request.type === 'SetAssignment' ? pending.request.payload : undefined;
  const travel = props.objectiveTravel;
  const walletSites = new Set<string>();
  if (travel && !pending && props.company.runStatus === 'ACTIVE') {
    for (const person of props.holdings.people) {
      const { fallen, recovery, conditions, currentHealth, maximumHealth } = person;
      const site = recovery?.requiredWalletSiteId;
      const injured =
        conditions.some(needsHealing) ||
        (currentHealth !== null && maximumHealth !== null && currentHealth < maximumHealth);
      if (
        !fallen &&
        site &&
        site !== props.currentSiteId &&
        travel.sites.has(site) &&
        ((injured && recovery.forecast) || recovery.assignment === 'RECOVERY')
      )
        walletSites.add(site);
    }
  }
  return (
    <section className="company-care company-recovery" aria-label="Восстановление отряда">
      <h3 className="panel-subtitle">Восстановление</h3>
      <p className="state-note">
        На отдыхе боец сохраняет место в отряде. Следите за запасом еды. Когда боец поправится,
        верните его в строй.
        {props.holdings.people.some(
          (person) => !person.fallen && person.conditions.some((id) => !needsHealing(id)),
        ) && ' Увечья остаются навсегда, лечить их не нужно.'}
      </p>
      <button
        type="button"
        className="action"
        disabled={props.refreshBusy}
        onClick={props.onRefresh}
      >
        {props.refreshBusy ? 'Обновляем состояние…' : 'Обновить состояние отряда'}
      </button>
      {props.refreshMessage && (
        <p role="status" className="state-note">
          {props.refreshMessage}
        </p>
      )}
      {props.holdings.people.some((person) => person.recovery && panicRisk(person)) && (
        <p className="person-warning">
          В бою при морали 20 и ниже начинается паника.{' '}
          {!props.holdings.fieldCamp && 'Разбейте лагерь там, где нет врагов. '}В лагере сытый боец
          на отдыхе восстанавливает по 25 единиц морали за день, до 50. Время на заживление ран
          считается отдельно.
        </p>
      )}
      {!props.holdings.people.some((person) => !person.fallen && person.recovery) && (
        <p className="state-note">Сведения о назначениях пока недоступны. Обновите состояние.</p>
      )}
      <ul className="supplies">
        {props.holdings.people
          .filter((person) => !person.fallen && person.recovery)
          .map((person) => {
            const recovery = person.recovery!;
            const risk = panicRisk(person);
            const name =
              props.company.characters.find((entry) => entry.characterId === person.characterId)
                ?.name ?? 'Участник';
            return (
              <li key={person.characterId}>
                <div className="company-recovery-person">
                  <span>
                    {name} ·{' '}
                    {recovery.assignment === 'RECOVERY'
                      ? 'на восстановлении'
                      : recovery.assignment === 'FIELD'
                        ? 'в строю'
                        : 'другое назначение'}
                    {person.currentHealth !== null && person.maximumHealth !== null
                      ? ` · ${person.currentHealth}/${person.maximumHealth}`
                      : ''}
                  </span>
                  {person.currentMorale != null && (
                    <p className={risk ? 'person-warning' : 'state-note'}>
                      {risk ?? `Мораль ${person.currentMorale}`}
                    </p>
                  )}
                  {person.currentStamina !== null &&
                    person.maximumStamina !== null &&
                    person.currentStamina < person.maximumStamina && (
                      <p className="state-note">
                        Выносливость {person.currentStamina}/{person.maximumStamina}
                      </p>
                    )}
                  <p className="state-note">
                    {person.conditions.length
                      ? conditionSummary(person.conditions)
                      : 'Известных ран и болезней нет.'}
                  </p>
                  {recovery.forecast && (
                    <p className="state-note">
                      <strong>
                        {recovery.assignment === 'RECOVERY' ? 'Осталось' : 'Потребуется'} около{' '}
                        {formatTickDuration(recovery.forecast.ticks, props.msPerTick)} отдыха.
                      </strong>
                      {recovery.canReturnToField &&
                        ' Если вернуть бойца в строй сейчас, отдых прервётся.'}
                      {recovery.forecast.food && (
                        <>
                          {' '}
                          Новых пайков потребуется на весь отряд —{' '}
                          {recovery.forecast.food.newRations}.
                          {!recovery.forecast.food.sufficient &&
                            ' Доступной еды на этот срок не хватит.'}
                        </>
                      )}
                    </p>
                  )}
                  {recovery.requiredWalletSiteId && (
                    <p className="state-note">
                      {recovery.assignment === 'RECOVERY'
                        ? 'Вернуть бойца в строй можно там, где хранится кошелёк отряда.'
                        : 'Назначить отдых можно там, где хранится кошелёк отряда.'}{' '}
                      Сейчас это{' '}
                      {lookup(`place.${recovery.requiredWalletSiteId}.name`) ??
                        recovery.requiredWalletSiteId}
                      .
                    </p>
                  )}
                </div>
                {(recovery.canRest || recovery.canReturnToField) && (
                  <button
                    type="button"
                    className="gear-action"
                    aria-label={`${recovery.canReturnToField ? 'Вернуть в строй' : 'Назначить отдых'}: ${name}`}
                    disabled={busy || pending !== undefined || props.company.runStatus !== 'ACTIVE'}
                    onClick={() => {
                      if (!pending && !lock.current)
                        void send(
                          prepare(
                            person.characterId,
                            recovery.canReturnToField ? 'FIELD' : 'RECOVERY',
                          ),
                        );
                    }}
                  >
                    {recovery.canReturnToField ? 'Вернуть в строй' : 'Назначить отдых'}
                  </button>
                )}
              </li>
            );
          })}
      </ul>
      {travel &&
        [...walletSites].map((site) => (
          <button
            key={site}
            type="button"
            className="action"
            disabled={busy || props.refreshBusy}
            onClick={() => travel.start(site)}
          >
            Выступить · {lookup(`place.${site}.name`) ?? site} →
          </button>
        ))}
      {pending && (
        <div role="status">
          {saved && (
            <strong>
              {props.company.characters.find((person) => person.characterId === saved.characterId)
                ?.name ?? 'Боец'}
              {saved.assignment === 'RECOVERY' ? ' · назначить отдых' : ' · вернуть в строй'}
            </strong>
          )}
          <p>
            {busy
              ? 'Отправляем сохранённый приказ…'
              : (message ?? 'Подтверждение не пришло. Повторите сохранённый приказ.')}
          </p>
          <button
            type="button"
            className="action"
            disabled={busy}
            onClick={() => void send(pending)}
          >
            Повторить то же назначение
          </button>
        </div>
      )}
      {message && !pending && (
        <p role="status" className="state-note">
          {message}
        </p>
      )}
    </section>
  );
}
