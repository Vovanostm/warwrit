import { useEffect, useRef, useState } from 'react';

import type {
  CompanySummaryDto,
  LocalRecruitOfferDto,
  LocalRecruitOffersResponseDto,
} from '@warwrit/protocol';
import { CompanyPortrait } from './CompanyPortrait.js';
import { conditionSummary, formatCrowns, formatDailyWage, skillLabel } from './format.js';
import { orderedSkills } from './skills.js';
import { isPersonTraits, PersonTraits } from './PersonTraits.js';
import {
  browserCompanyRosterStorage,
  clearBrowserCompanyRosterAttempt,
  companyRosterAttemptKey,
  persistCompanyRosterAttempt,
  postCompanyRosterAttempt,
  readCompanyRosterAttempt,
  type CompanyRosterAttempt,
} from './company-roster-attempt.js';

/** Everything the player can ask of a stranger. One unanswered request blocks the others. */
const REQUESTS = {
  Recruit: {
    unknown: 'Результат найма неизвестен. Повторите тот же запрос.',
    retry: 'Повторить тот же найм',
    accepted: (name?: string) => (name ? `${name} теперь в компании.` : 'Найм подтверждён.'),
    rejected:
      'Нанять не удалось. Возможно, человека уже наняли или изменилась цена. Список обновлён.',
    unaffordable: 'Найм отклонён: в казне не хватает денег.',
  },
  TryOutRecruit: {
    unknown: 'Результат проверки неизвестен. Повторите тот же запрос.',
    retry: 'Повторить ту же проверку',
    accepted: (name?: string) =>
      name ? `${name}: характер и талант теперь известны.` : 'Проверка прошла.',
    rejected: 'Проверка не состоялась, деньги не потрачены. Список обновлён.',
    unaffordable: 'Проверка не состоялась: в казне не хватает денег.',
  },
} as const;
type RecruitRequest = keyof typeof REQUESTS;
const requestText = (attempt: CompanyRosterAttempt) => REQUESTS[attempt.type as RecruitRequest];

export function RecruitmentPanel(props: {
  readonly apiBaseUrl: string;
  readonly accountId: string;
  readonly companyId: string;
  readonly characters: CompanySummaryDto['characters'];
  readonly expectedPublicRevision: string;
  readonly siteId: string;
  readonly atCamp?: boolean;
  readonly onRefresh: () => void;
  readonly onUnauthorized: () => void;
}) {
  const [offers, setOffers] = useState<readonly LocalRecruitOfferDto[]>([]);
  const storageKey = companyRosterAttemptKey(
    { accountId: props.accountId, companyId: props.companyId },
    'Recruit',
  );
  const storage = browserCompanyRosterStorage();
  const currentScopeKey = useRef(storageKey);
  currentScopeKey.current = storageKey;
  const readUnanswered = () => {
    const scope = { accountId: props.accountId, companyId: props.companyId };
    try {
      const attempt =
        storage &&
        (readCompanyRosterAttempt(storage, scope, 'Recruit') ??
          readCompanyRosterAttempt(storage, scope, 'TryOutRecruit'));
      return attempt && { key: storageKey, attempt };
    } catch {
      return undefined;
    }
  };
  const [stored, setStored] = useState(readUnanswered);
  const pending = stored?.key === storageKey ? stored.attempt : undefined;
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const [closed, setClosed] = useState<LocalRecruitOffersResponseDto['closedBy']>();
  const showOffers = (response: LocalRecruitOffersResponseDto) => {
    setOffers(response.offers);
    setClosed(response.closedBy);
  };

  useEffect(() => {
    const unanswered = readUnanswered();
    setStored(unanswered);
    setMessage(unanswered && requestText(unanswered.attempt).unknown);
  }, [storageKey, props.accountId, props.companyId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoaded(false);
    void (async () => {
      try {
        const response = await fetch(
          `${props.apiBaseUrl}/company/recruits/${encodeURIComponent(props.siteId)}`,
          { credentials: 'same-origin', cache: 'no-store', signal: controller.signal },
        );
        if (response.status === 401) {
          props.onUnauthorized();
          return;
        }
        if (!response.ok) throw new Error('offers unavailable');
        const body: unknown = await response.json();
        if (!isRecruitResponse(body)) throw new Error('invalid offers');
        if (!controller.signal.aborted) showOffers(body);
      } catch {
        if (!controller.signal.aborted && !pending)
          setMessage('Не удалось узнать о местных наёмниках.');
      } finally {
        if (!controller.signal.aborted) setLoaded(true);
      }
    })();
    return () => controller.abort();
  }, [props.apiBaseUrl, props.onUnauthorized, props.siteId]);

  type Preparation =
    | { readonly kind: 'ready'; readonly attempt: CompanyRosterAttempt }
    | { readonly kind: 'blocked'; readonly message: string };

  function persistNew(type: RecruitRequest, offer: LocalRecruitOfferDto): Preparation {
    const unavailable = 'Локальное хранилище недоступно; запрос не отправлен.';
    if (!storage) return { kind: 'blocked', message: unavailable };
    const persisted = persistCompanyRosterAttempt(
      storage,
      { accountId: props.accountId, companyId: props.companyId },
      {
        schemaVersion: 2,
        commandId: crypto.randomUUID(),
        expectedPublicRevision: props.expectedPublicRevision,
        type,
        payload: {
          offerId: offer.offerId,
          offerRevision: offer.offerRevision,
          ...(type === 'Recruit' && { signingQ: offer.signingQ }),
        },
      },
    );
    if (persisted.kind === 'SAVED') {
      setStored({ key: storageKey, attempt: persisted.attempt });
      return { kind: 'ready', attempt: persisted.attempt };
    }
    if (persisted.kind === 'EXISTING') setStored({ key: storageKey, attempt: persisted.attempt });
    return {
      kind: 'blocked',
      message:
        persisted.kind === 'UNAVAILABLE'
          ? unavailable
          : 'Есть незавершённый запрос. Сначала проверьте и повторите его.',
    };
  }

  async function settle(
    attempt: CompanyRosterAttempt,
    result: Awaited<ReturnType<typeof postCompanyRosterAttempt>>,
    rejectedCode?: string,
    offerName?: string,
  ) {
    const text = requestText(attempt);
    if (result === 'UNAUTHENTICATED') {
      setMessage('Сеанс истёк. После входа повторите тот же запрос.');
      props.onUnauthorized();
      return;
    }
    if (result === 'UNKNOWN') {
      setMessage(text.unknown);
      return;
    }
    if (!clearBrowserCompanyRosterAttempt(attempt)) {
      setMessage('Ответ получен, но локальная запись не очищена. Повторите тот же запрос.');
      return;
    }
    setStored(undefined);
    setMessage(
      result === 'ACCEPTED'
        ? text.accepted(offerName)
        : rejectedCode === 'INSUFFICIENT_FUNDS'
          ? text.unaffordable
          : text.rejected,
    );
    await refreshRecruitOffers();
    props.onRefresh();
  }

  async function refreshRecruitOffers() {
    const refreshed = await fetch(
      `${props.apiBaseUrl.replace(/\/$/u, '')}/company/recruits/${encodeURIComponent(props.siteId)}`,
      { credentials: 'same-origin', cache: 'no-store' },
    ).catch(() => undefined);
    if (refreshed?.status === 401) props.onUnauthorized();
    if (!refreshed?.ok) return;
    const body: unknown = await refreshed.json().catch(() => undefined);
    if (isRecruitResponse(body)) showOffers(body);
  }

  async function dispatch(attempt: CompanyRosterAttempt, offerName?: string) {
    busyRef.current = true;
    setBusy(true);
    setMessage(undefined);
    let rejectedCode: string | undefined;
    const result = await postCompanyRosterAttempt(props.apiBaseUrl, attempt, fetch, (code) => {
      rejectedCode = code;
    });
    if (currentScopeKey.current === storageKey)
      await settle(attempt, result, rejectedCode, offerName);
    busyRef.current = false;
    setBusy(false);
  }

  async function request(type: RecruitRequest, offer: LocalRecruitOfferDto) {
    if (busyRef.current || pending) return;
    const prepared = persistNew(type, offer);
    if (prepared.kind === 'blocked') setMessage(prepared.message);
    else await dispatch(prepared.attempt, offer.name);
  }

  function retry() {
    if (!busyRef.current && pending) void dispatch(pending);
  }

  const reserves = props.characters.filter(
    (person) =>
      person.canJoinFieldParty &&
      !person.fieldPartyFull &&
      person.inFieldParty === false &&
      person.knownStatus === 'AVAILABLE',
  );
  if (props.atCamp && loaded && offers.length === 0 && !pending && !message && !reserves.length)
    return null;
  return (
    <section className="panel recruitment-panel" aria-label="Местные наёмники">
      <h3>{props.atCamp ? 'Найм у костра' : 'Найм в трактире'}</h3>
      {!pending && reserves.length > 0 && (
        <p className="state-note" role="status">
          В резерве — {reserves.map((person) => person.name).join(', ')}. Откройте «Отряд» и нажмите
          «Присоединить к отряду».
        </p>
      )}
      {closed && (
        <p className="state-note" role="status">
          {closed === 'SIEGE'
            ? 'Здесь идёт осада. Пока она не закончится, никто не уйдёт с вами.'
            : 'Завтра здесь ждут набега. Сегодня никто не оставит свой дом и не пойдёт с вами. Очистите логово или приходите после набега.'}
        </p>
      )}
      {offers.length > 0 && (
        <p className="state-note">Оружие и доспехи выдайте из своих запасов.</p>
      )}
      {offers.some((offer) => offer.tryoutQ !== undefined) && (
        <p className="state-note">
          Проверка в деле покажет характер и талант. Деньги получит сам человек. Цена найма от этого
          не снизится.
        </p>
      )}
      {pending && (
        <div role="status">
          <p className="travel-error">{message ?? requestText(pending).unknown}</p>
          <button type="button" className="action action-quiet" disabled={busy} onClick={retry}>
            {requestText(pending).retry}
          </button>
        </div>
      )}
      {!pending && message && (
        <p className="travel-error" role="status">
          {message}
        </p>
      )}
      {!loaded && <p className="state-note">Спрашиваем о местных…</p>}
      {loaded && offers.length === 0 && (
        <p className="state-note">
          Свободных наёмников здесь нет.
          {!props.atCamp && ' Новые приходят раз в три игровых дня.'}
        </p>
      )}
      {offers.map((offer) => (
        <article className="recruit-offer" key={offer.offerId}>
          <h4>
            <CompanyPortrait member={offer} />
            {offer.name}
            {offer.physician ? ' · лекарь' : ''}
          </h4>
          <PersonTraits person={offer} hidden="stranger" />
          <p>
            {orderedSkills(offer.skills)
              .map((skill) => `${skillLabel(skill.skillId)} ${skill.level}`)
              .join(' · ')}
          </p>
          <p>
            Здоровье {offer.health.current}/{offer.health.maximum} · выносливость{' '}
            {offer.stamina.current}/{offer.stamina.maximum}
          </p>
          <p>
            Состояние: {offer.conditions.length ? conditionSummary(offer.conditions) : 'ран нет'}
          </p>
          <p>
            Найм {formatCrowns(offer.signingQ)} кр. · жалованье{' '}
            {formatDailyWage(offer.dailyWageMilli)} кр./день
          </p>
          {offer.tryoutQ !== undefined && (
            <button
              type="button"
              className="action action-quiet"
              disabled={busy || closed !== undefined || pending !== undefined}
              onClick={() => void request('TryOutRecruit', offer)}
            >
              Проверить в деле · {formatCrowns(offer.tryoutQ)} кр.
            </button>
          )}
          <button
            type="button"
            className="action"
            disabled={busy || closed !== undefined || pending !== undefined}
            onClick={() => void request('Recruit', offer)}
          >
            Нанять →
          </button>
        </article>
      ))}
    </section>
  );
}

function isRecruitResponse(value: unknown): value is LocalRecruitOffersResponseDto {
  return isRecord(value) && Array.isArray(value['offers']) && value['offers'].every(isRecruitOffer);
}

function isRecruitOffer(value: unknown): value is LocalRecruitOfferDto {
  return (
    isRecord(value) &&
    hasRecruitOfferIdentity(value) &&
    hasRecruitOfferVitals(value) &&
    hasRecruitOfferDetails(value)
  );
}

function hasRecruitOfferIdentity(value: Record<string, unknown>): boolean {
  return (
    hasRecruitOfferStrings(value) &&
    typeof value['physician'] === 'boolean' &&
    (value['sex'] === undefined || typeof value['sex'] === 'string')
  );
}

function hasRecruitOfferStrings(value: Record<string, unknown>): boolean {
  return (
    ['offerId', 'offerRevision', 'characterId', 'name'].every(
      (key) => typeof value[key] === 'string',
    ) && ['signingQ', 'dailyWageMilli'].every((key) => isAmount(value[key]))
  );
}

function isAmount(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9]+$/u.test(value);
}

function hasRecruitOfferVitals(value: Record<string, unknown>): boolean {
  return isVitals(value['health']) && isVitals(value['stamina']);
}

function hasRecruitOfferDetails(value: Record<string, unknown>): boolean {
  return (
    isRecruitSkillList(value['skills']) &&
    (value['backgroundId'] === undefined || typeof value['backgroundId'] === 'string') &&
    (value['traits'] === undefined || isPersonTraits(value['traits'])) &&
    (value['tryoutQ'] === undefined || isAmount(value['tryoutQ'])) &&
    isStringList(value['conditions'])
  );
}

function isRecruitSkillList(value: unknown): value is LocalRecruitOfferDto['skills'] {
  return Array.isArray(value) && value.every(isRecruitSkill);
}

function isRecruitSkill(value: unknown): boolean {
  return (
    isRecord(value) && typeof value['skillId'] === 'string' && Number.isInteger(value['level'])
  );
}

function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isVitals(value: unknown): value is { readonly current: number; readonly maximum: number } {
  return (
    isRecord(value) && Number.isInteger(value['current']) && Number.isInteger(value['maximum'])
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
