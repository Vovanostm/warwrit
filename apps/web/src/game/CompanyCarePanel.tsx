import { useEffect, useRef, useState } from 'react';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyHoldingsDto,
  type CompanySummaryDto,
} from '@warwrit/protocol';
import { conditionLabel, formatCrowns, itemLabel } from './format.js';
import {
  classifyCompanyCarePost,
  readCompanyCareAttempt,
  type CompanyCareAttempt,
} from './company-care-attempt.js';
import './company-care.css';

const api = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');
const careNeeds = {
  STOP: 'Доберитесь до стоянки или поселения.',
  PHYSICIAN:
    'Рядом с раненым нужен свой лекарь. Без него рану за плату перевяжут в часовне Каменного Брода.',
  KIT: 'Нужен перевязочный набор. Их продают в Березняке, а в Каменном Броде дороже.',
};

function selectedCareOptions(
  treatments: NonNullable<CompanyHoldingsDto['care']>['treatments'],
  treatmentId: string,
  providerId: string,
  resourceItemId: string,
) {
  const treatment = treatments.find((entry) => entry.conditionId === treatmentId) ?? treatments[0];
  const provider =
    treatment?.providers.find((entry) => entry.characterId === providerId) ??
    treatment?.providers[0];
  const material =
    treatment?.materials.find((entry) => entry.itemId === resourceItemId) ??
    treatment?.materials[0];
  return { treatment, provider, material };
}

export function CompanyCarePanel(props: {
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto;
  readonly onRefresh: () => void;
}) {
  const storageKey = `warwrit:company-care:${props.accountId}:${props.company.companyId}`;
  const lock = useRef(false);
  const [stored, setStored] = useState<{
    readonly key: string;
    readonly request: CompanyCareAttempt;
  }>();
  const pending = stored?.key === storageKey ? stored.request : undefined;
  const [treatmentId, setTreatmentId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [resourceItemId, setResourceItemId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const treatments = props.holdings.care?.treatments ?? [];
  const readiness = props.holdings.care?.readiness;
  const { treatment, provider, material } = selectedCareOptions(
    treatments,
    treatmentId,
    providerId,
    resourceItemId,
  );

  useEffect(() => {
    try {
      const request = readCompanyCareAttempt(
        sessionStorage.getItem(storageKey),
        props.accountId,
        props.company.companyId,
      );
      setStored(request ? { key: storageKey, request } : undefined);
    } catch {
      setStored(undefined);
    }
  }, [storageKey, props.accountId, props.company.companyId]);

  async function applyCare(retry = false, payment: 'MATERIAL' | 'CHAPEL' = 'MATERIAL') {
    if (lock.current || (!pending && props.company.runStatus !== 'ACTIVE')) return;
    let request = pending;
    const attendantId =
      provider?.characterId ?? (payment === 'CHAPEL' ? treatment?.chapelBearerId : undefined);
    if (!request && !retry && treatment && attendantId && (material || payment === 'CHAPEL')) {
      request = {
        schemaVersion: 2,
        commandId: crypto.randomUUID(),
        expectedPublicRevision: props.company.revision,
        type: 'ApplyCare',
        payload: {
          characterId: treatment.characterId,
          conditionId: treatment.conditionId,
          providerId: attendantId,
          ...(payment === 'CHAPEL'
            ? { mode: payment }
            : { mode: payment, resourceItemId: material!.itemId }),
        },
      };
    }
    if (!request) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      if (!pending) {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            accountId: props.accountId,
            companyId: props.company.companyId,
            request,
          }),
        );
        setStored({ key: storageKey, request });
      }
      const response = await fetch(`${api}/company/commands`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          [WORLD_EXPECTED_COMPANY_ID_HEADER]: props.company.companyId,
        },
        body: JSON.stringify(request),
      });
      const result = classifyCompanyCarePost(
        response.status,
        await response.json().catch(() => undefined),
        request.commandId,
      );
      if (result === 'UNKNOWN') {
        setMessage('Ответ о лечении неизвестен. Повторите тот же приказ.');
        return;
      }
      if (result === 'UNAUTHENTICATED') {
        setMessage('Войдите снова и повторите тот же приказ о лечении.');
        return;
      }
      sessionStorage.removeItem(storageKey);
      setStored(undefined);
      setMessage(
        result === 'ACCEPTED'
          ? request.payload.mode === 'CHAPEL'
            ? 'Перевязка в часовне оплачена.'
            : 'Перевязка проведена. Потрачен один перевязочный набор.'
          : 'Перевязка не выполнена. Сведения об отряде обновятся.',
      );
      props.onRefresh();
    } catch {
      setMessage('Ответ о лечении неизвестен. Повторите тот же приказ.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function characterName(characterId: string) {
    return (
      props.company.characters.find((entry) => entry.characterId === characterId)?.name ??
      'участник'
    );
  }

  if (props.company.runStatus === 'GAME_OVER' && !pending)
    return message ? (
      <p className="state-note" role="status">
        {message}
      </p>
    ) : null;
  let controls = (
    <p className="state-note">
      {readiness?.inBattle
        ? 'Перевязка доступна после выхода из боя.'
        : readiness
          ? 'Здесь нет ран, которые нужно перевязать.'
          : 'Список ран для перевязки пока недоступен.'}
    </p>
  );
  if (pending) {
    controls = (
      <div role="status">
        <p>Приказ о лечении ещё не подтверждён. Повторите его без изменений.</p>
        <button className="action" disabled={busy} onClick={() => void applyCare(true)}>
          Повторить тот же приказ
        </button>
      </div>
    );
  } else if (treatment && (provider || treatment.chapelBearerId)) {
    controls = (
      <div className="company-care-fields">
        <label className="company-field">
          <span>Раненый</span>
          <select
            aria-label="Раненый"
            value={treatment.conditionId}
            onChange={(event) => {
              setTreatmentId(event.target.value);
              setProviderId('');
              setResourceItemId('');
            }}
          >
            {treatments.map((entry) => (
              <option key={entry.conditionId} value={entry.conditionId}>
                {characterName(entry.characterId)} · {conditionLabel(entry.definitionId)}
              </option>
            ))}
          </select>
        </label>
        {provider ? (
          <label className="company-field">
            <span>Врач отряда</span>
            <select
              aria-label="Врач отряда"
              value={provider.characterId}
              onChange={(event) => setProviderId(event.target.value)}
            >
              {treatment.providers.map((entry) => (
                <option key={entry.characterId} value={entry.characterId}>
                  {characterName(entry.characterId)}
                  {entry.characterId === treatment.characterId && ' · перевяжет себя'}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>Своего лекаря здесь нет. Рану перевяжет отец Никон.</p>
        )}
        {material && (
          <>
            <label className="company-field">
              <span>Материал</span>
              <select
                aria-label="Медицинский набор"
                value={material.itemId}
                onChange={(event) => setResourceItemId(event.target.value)}
              >
                {treatment.materials.map((entry) => (
                  <option key={entry.itemId} value={entry.itemId}>
                    {itemLabel(entry.definitionId)} · {entry.quantity} шт.
                  </option>
                ))}
              </select>
            </label>
            <button
              className="action"
              disabled={busy || props.company.runStatus !== 'ACTIVE'}
              onClick={() => void applyCare()}
            >
              Перевязать
            </button>
          </>
        )}
        {props.holdings.care?.chapelService && (
          <>
            <p>
              Часовня: {formatCrowns(props.holdings.care.chapelService.priceQ)} кр. за перевязку. В
              кассе отряда свободно {formatCrowns(props.holdings.care.chapelService.availableCashQ)}{' '}
              кр.
            </p>
            <button
              className="action"
              disabled={
                busy ||
                props.company.runStatus !== 'ACTIVE' ||
                BigInt(props.holdings.care.chapelService.availableCashQ) <
                  BigInt(props.holdings.care.chapelService.priceQ)
              }
              onClick={() => void applyCare(false, 'CHAPEL')}
            >
              Заплатить часовне и перевязать
            </button>
          </>
        )}
      </div>
    );
  }

  const wounds = readiness
    ? [
        ...readiness.waiting.map((wound) => ({
          ...wound,
          advice: wound.needs.map((need) => careNeeds[need]).join(' '),
        })),
        ...readiness.recovering.map((wound) => ({
          ...wound,
          advice: props.holdings.people.some(
            (person) =>
              person.characterId === wound.characterId &&
              person.recovery?.assignment === 'RECOVERY',
          )
            ? 'Рана перевязана. Боец отдыхает.'
            : 'Рана перевязана. Назначьте отдых в разделе «Восстановление» и проверьте запас еды.',
        })),
        ...readiness.restOnly.map((wound) => ({
          ...wound,
          advice: 'Для заживления достаточно отдыха и еды. Перевязочный набор не нужен.',
        })),
      ]
    : [];
  const notices: ((typeof wounds)[number] & { count: number })[] = [];
  for (const wound of wounds) {
    const same = notices.find(
      (notice) =>
        notice.characterId === wound.characterId &&
        notice.definitionId === wound.definitionId &&
        notice.advice === wound.advice,
    );
    if (same) same.count++;
    else notices.push({ ...wound, count: 1 });
  }
  return (
    <section className="company-care" aria-label="Уход за ранами">
      <h3 className="panel-subtitle">Уход за ранами</h3>
      {(treatment || pending || Boolean(readiness?.waiting.length)) && (
        <p className="state-note">
          {!props.holdings.care?.chapelService
            ? 'На перевязку нужен один набор.'
            : !treatment || provider
              ? 'Можно потратить один набор или заплатить часовне.'
              : 'За перевязку можно заплатить часовне.'}{' '}
          После перевязки рана заживает во время отдыха.
        </p>
      )}
      {(pending || treatment || wounds.length === 0) && controls}
      {wounds.length > 0 && (
        <ul className="supplies">
          {notices.map((wound) => (
            <li key={wound.conditionId}>
              <div>
                <strong>
                  {characterName(wound.characterId)} · {conditionLabel(wound.definitionId)}
                  {wound.count > 1 && ` × ${wound.count}`}
                </strong>
                <p className="state-note">{wound.advice}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p role="status" className="state-note">
          {message}
        </p>
      )}
    </section>
  );
}
