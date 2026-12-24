import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isHostileLootPickupRequestDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyHoldingsDto,
  type CompanySummaryDto,
  type HostileLootAvailabilityDto,
  type HostileLootPickupRequestDto,
  type HostileLootPickupResponseDto,
} from '@warwrit/protocol';
import { isPart, itemTitle } from './format.js';
import { encounterUnitLabel } from '../encounter/unit-label.js';
import './hostile-loot.css';

const STALE_ANSWERS = 3;
const api = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');

interface PickupAttempt {
  readonly accountId: string;
  readonly companyId: string;
  readonly request: HostileLootPickupRequestDto;
}

interface LootState {
  readonly availability?: HostileLootAvailabilityDto;
  readonly containers?: CompanyContainers;
  readonly busy: boolean;
  readonly message?: string;
}

type CompanyContainers = NonNullable<NonNullable<CompanyHoldingsDto['transfer']>['containers']>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readAvailability(value: unknown): HostileLootAvailabilityDto | undefined {
  if (
    !isRecord(value) ||
    value['schemaVersion'] !== 1 ||
    typeof value['publicRevision'] !== 'string' ||
    !/^(0|[1-9][0-9]*)$/u.test(value['publicRevision']) ||
    !Array.isArray(value['sources']) ||
    !Array.isArray(value['targetContainerIds']) ||
    value['targetContainerIds'].some((id) => typeof id !== 'string') ||
    value['sources'].some((source) => {
      if (
        !isRecord(source) ||
        typeof source['hostileId'] !== 'string' ||
        typeof source['terminalSourceId'] !== 'string' ||
        !Number.isSafeInteger(source['terminalRevision']) ||
        (source['location'] !== null &&
          (!isRecord(source['location']) ||
            typeof source['location']['siteId'] !== 'string' ||
            typeof source['location']['areaId'] !== 'string')) ||
        !Array.isArray(source['items'])
      )
        return true;
      return source['items'].some(
        (item) =>
          !isRecord(item) ||
          typeof item['itemId'] !== 'string' ||
          typeof item['definitionId'] !== 'string' ||
          (item['nameId'] !== undefined && typeof item['nameId'] !== 'string') ||
          !Number.isSafeInteger(item['currentCondition']) ||
          !Number.isSafeInteger(item['maximumCondition']),
      );
    })
  )
    return undefined;
  return value as unknown as HostileLootAvailabilityDto;
}

function readContainers(value: unknown, companyId: string): CompanyContainers | undefined {
  if (
    !isRecord(value) ||
    !isRecord(value['company']) ||
    value['company']['companyId'] !== companyId ||
    !isRecord(value['holdings'])
  )
    return undefined;
  const transfer = value['holdings']['transfer'];
  if (!isRecord(transfer) || !Array.isArray(transfer['containers'])) return undefined;
  const containers = transfer['containers'];
  if (
    containers.some(
      (entry) =>
        !isRecord(entry) ||
        typeof entry['containerId'] !== 'string' ||
        (entry['carrierCharacterId'] !== null && typeof entry['carrierCharacterId'] !== 'string') ||
        typeof entry['kind'] !== 'string',
    )
  )
    return undefined;
  return containers as unknown as CompanyContainers;
}

function readAttempt(
  key: string,
  accountId: string,
  companyId: string,
  instanceId: string,
): PickupAttempt | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return undefined;
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      value['accountId'] !== accountId ||
      value['companyId'] !== companyId ||
      !isHostileLootPickupRequestDto(value['request']) ||
      value['request'].instanceId !== instanceId
    )
      return undefined;
    return value as unknown as PickupAttempt;
  } catch {
    return undefined;
  }
}

function containerLabel(
  containerId: string,
  containers: CompanyContainers | undefined,
  company: CompanySummaryDto,
): string {
  const container = containers?.find((entry) => entry.containerId === containerId);
  if (container?.carrierCharacterId) {
    const character = company.characters.find(
      (entry) => entry.characterId === container.carrierCharacterId,
    );
    return `Сумка: ${character?.name ?? 'участник отряда'}`;
  }
  if (container?.kind === 'PARTY_SUPPLY') return 'Обоз отряда';
  if (container) return 'Местный контейнер';
  return 'Контейнер отряда';
}

function pickupMessage(code: HostileLootPickupResponseDto['code'] | 'UNKNOWN'): string {
  switch (code) {
    case 'CAPACITY':
      return 'В контейнере не хватает места. Обновите список и выберите другой.';
    case 'STALE_REVISION':
      return 'Состояние компании изменилось. Сверяем доступную добычу.';
    case 'NOT_AVAILABLE':
      return 'Эта вещь больше недоступна. Сверяем добычу.';
    case 'NOT_AUTHORIZED':
      return 'Компания или доступ к добыче изменились.';
    case 'INVALID_COMMAND':
      return 'Сервер отклонил приказ. Обновите список добычи.';
    case 'IDEMPOTENCY_CONFLICT':
      return 'Приказ с тем же номером уже использован. Обновите список добычи.';
    default:
      return 'Ответ неизвестен. Повторите тот же приказ.';
  }
}

/** Owner-visible spoils are read from the canonical hunt route before any pickup is offered. */
export function HostileLootPanel(props: {
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly instanceId: string;
  readonly refreshKey: number;
  /** What the player should know before he leaves the things behind. */
  readonly note?: string;
  readonly onRefresh: () => void;
  readonly onUnauthorized: () => void;
}) {
  const companyId = props.company.companyId;
  const key = `warwrit:hostile-loot:${props.accountId}:${companyId}:${props.instanceId}`;
  const [pending, setPending] = useState<PickupAttempt | undefined>(() =>
    readAttempt(key, props.accountId, companyId, props.instanceId),
  );
  const [destinations, setDestinations] = useState<Readonly<Record<string, string>>>({});
  const [state, setState] = useState<LootState>({ busy: false });
  /** What the player asked for and has not got yet. The orders go out one by one. */
  const [wanted, setWanted] = useState<readonly string[]>([]);
  const staleAnswers = useRef(0);
  const requestLock = useRef(false);
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setState((previous) => {
      const { message: _message, ...rest } = previous;
      return { ...rest, busy: true };
    });
    try {
      const sessionResponse = await fetch(`${api}/auth/session`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (current !== generation.current) return;
      const session: unknown = await sessionResponse.json().catch(() => undefined);
      if (!sessionResponse.ok || !isRecord(session) || session['accountId'] !== props.accountId) {
        props.onUnauthorized();
        setState({ busy: false, message: 'Войдите снова, чтобы проверить добычу.' });
        return;
      }
      const [availabilityResponse, companyResponse] = await Promise.all([
        fetch(`${api}/company/hostile-loot/${encodeURIComponent(props.instanceId)}`, {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { [WORLD_EXPECTED_COMPANY_ID_HEADER]: props.company.companyId },
        }),
        fetch(`${api}/company`, { credentials: 'same-origin', cache: 'no-store' }),
      ]);
      if (current !== generation.current) return;
      if (availabilityResponse.status === 401 || companyResponse.status === 401) {
        props.onUnauthorized();
        setState({ busy: false, message: 'Войдите снова, чтобы проверить добычу.' });
        return;
      }
      if (!availabilityResponse.ok || !companyResponse.ok)
        throw new Error('Не удалось обновить список добычи.');
      const [availabilityValue, companyValue]: [unknown, unknown] = await Promise.all([
        availabilityResponse.json(),
        companyResponse.json(),
      ]);
      const availability = readAvailability(availabilityValue);
      if (!availability) throw new Error('Сервер вернул неполный список добычи.');
      const containers = readContainers(companyValue, companyId);
      if (current === generation.current)
        setState((previous) => ({
          ...previous,
          availability,
          ...(containers ? { containers } : {}),
          busy: false,
        }));
    } catch (error) {
      if (current === generation.current)
        setState((previous) => ({
          ...previous,
          busy: false,
          message: error instanceof Error ? error.message : 'Добыча пока недоступна.',
        }));
    }
  }, [props.accountId, props.instanceId, props.onUnauthorized, companyId]);

  useEffect(() => {
    void refresh();
    return () => {
      generation.current++;
    };
  }, [refresh, props.refreshKey, props.accountId, companyId, props.company.revision]);

  async function pickup(hostileId: string, itemId: string, toContainerId: string) {
    const availability = state.availability;
    if (requestLock.current || (!availability && !pending)) return;
    if (!pending && !availability?.targetContainerIds.includes(toContainerId)) return;
    requestLock.current = true;
    setState((previous) => {
      const { message: _message, ...rest } = previous;
      return { ...rest, busy: true };
    });
    let attempt = pending;
    if (!attempt) {
      if (!availability) return;
      const request: HostileLootPickupRequestDto = {
        schemaVersion: 1,
        commandId: crypto.randomUUID(),
        expectedPublicRevision: availability.publicRevision,
        instanceId: props.instanceId,
        hostileId,
        itemId,
        toContainerId,
      };
      attempt = { accountId: props.accountId, companyId, request };
      try {
        sessionStorage.setItem(key, JSON.stringify(attempt));
      } catch {
        setState((previous) => ({
          ...previous,
          busy: false,
          message: 'Не удалось сохранить приказ. Добычу не отправляли.',
        }));
        requestLock.current = false;
        return;
      }
      setPending(attempt);
    }
    try {
      const response = await fetch(
        `${api}/company/hostile-loot/${encodeURIComponent(props.instanceId)}/pickup`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId,
          },
          body: JSON.stringify(attempt.request),
        },
      );
      const value: unknown = await response.json().catch(() => undefined);
      if (
        isRecord(value) &&
        value['schemaVersion'] === 1 &&
        value['commandId'] === attempt.request.commandId &&
        typeof value['ok'] === 'boolean' &&
        typeof value['publicRevision'] === 'string'
      ) {
        const result = value as unknown as HostileLootPickupResponseDto;
        if (result.ok) {
          sessionStorage.removeItem(key);
          setPending(undefined);
          staleAnswers.current = 0;
          setWanted((all) => all.filter((itemId) => itemId !== attempt.request.itemId));
          props.onRefresh();
          await refresh();
          // The new company revision may have started another reading, which ends the wait itself.
          setState((previous) => ({ ...previous, message: 'Вещь забрана.' }));
        } else {
          // Food and wages of the passing time change the company too. Nothing was taken then, so
          // the same wish goes out again.
          const again = result.code === 'STALE_REVISION' && staleAnswers.current < STALE_ANSWERS;
          staleAnswers.current = again ? staleAnswers.current + 1 : 0;
          if (!again) setWanted([]);
          sessionStorage.removeItem(key);
          setPending(undefined);
          await refresh();
          if (!again)
            setState((previous) => ({
              ...previous,
              message: pickupMessage(result.code ?? 'UNKNOWN'),
            }));
        }
      } else {
        setWanted([]);
        setState((previous) => ({
          ...previous,
          busy: false,
          message: pickupMessage('UNKNOWN'),
        }));
      }
    } catch {
      setWanted([]);
      setState((previous) => ({
        ...previous,
        busy: false,
        message: pickupMessage('UNKNOWN'),
      }));
    } finally {
      requestLock.current = false;
      // Wake the effect below: the list may have come while this order still held the lock.
      setState((previous) => ({ ...previous }));
    }
  }

  const targets = state.availability?.targetContainerIds ?? [];
  const wagonId = state.containers?.find(({ kind }) => kind === 'PARTY_SUPPLY')?.containerId;
  /** Loot goes to the wagon unless the player says otherwise. */
  const usual = targets.find((id) => id === wagonId) ?? (targets.length === 1 ? targets[0]! : '');
  const destinationOf = (itemId: string) => destinations[itemId] ?? usual;
  const free = (state.availability?.sources ?? []).flatMap(({ hostileId, items }) =>
    items.map(({ itemId }) => ({ hostileId, itemId })),
  );

  useEffect(() => {
    if (!wanted.length || pending || state.busy || requestLock.current) return;
    const next = free.find(({ itemId }) => wanted.includes(itemId));
    if (next && targets.includes(destinationOf(next.itemId)))
      void pickup(next.hostileId, next.itemId, destinationOf(next.itemId));
    else setWanted([]);
  }, [wanted, state, pending]);

  if (props.company.runStatus === 'GAME_OVER' && !pending)
    return state.message ? (
      <p className="state-note" role="status">
        {state.message}
      </p>
    ) : null;
  const sources = state.availability?.sources ?? [];
  if (sources.length === 0 && !state.busy && !state.message && !pending) return null;
  if (sources.length === 0 && state.message && !pending)
    return (
      <section className="hostile-loot" aria-label="Добыча после боя">
        <h3 className="panel-subtitle">Добыча после боя</h3>
        <p role="status" className="state-note">
          {state.message}
        </p>
        <button
          className="quiet-action"
          type="button"
          disabled={state.busy}
          onClick={() => void refresh()}
        >
          {state.busy ? 'Обновляем…' : 'Обновить добычу'}
        </button>
      </section>
    );
  if (sources.length === 0 && !pending && state.busy) return null;

  /** The company has no bag or wagon beside the things. */
  const away = state.availability !== undefined && targets.length === 0;
  const pendingRequest = pending?.request;
  const pendingItem = sources
    .flatMap((source) => source.items)
    .find((item) => item.itemId === pendingRequest?.itemId);
  return (
    <section className="hostile-loot" aria-label="Добыча после боя">
      <h3 className="panel-subtitle">Добыча после боя</h3>
      {props.note && sources.length > 0 && <p>{props.note}</p>}
      {away && <p>Вещи лежат на месте боя. Вернитесь туда, чтобы их забрать.</p>}
      {free.length > 1 && !pending && targets.includes(usual) && (
        <button
          className="action"
          type="button"
          disabled={state.busy || wanted.length > 0}
          onClick={() => setWanted(free.map(({ itemId }) => itemId))}
        >
          {wanted.length > 1 ? `Забираем. Осталось: ${free.length}` : 'Забрать всё'}
        </button>
      )}
      {pendingRequest && state.busy ? (
        <p role="status" className="state-note">
          Забираем: {pendingItem ? itemTitle(pendingItem) : 'предмет'}.
          {wanted.length > 1 && ` Осталось: ${free.length}.`}
        </p>
      ) : pendingRequest ? (
        <div className="hostile-loot-pending" role="status">
          <p>
            Приказ забрать {pendingItem ? itemTitle(pendingItem) : 'предмет'} ещё не подтверждён.
            Сначала повторите его без изменений.
          </p>
          <button
            className="action"
            type="button"
            disabled={state.busy}
            onClick={() => {
              setWanted([pendingRequest.itemId]);
              void pickup(
                pendingRequest.hostileId,
                pendingRequest.itemId,
                pendingRequest.toContainerId,
              );
            }}
          >
            Повторить тот же приказ
          </button>
        </div>
      ) : (
        sources.map((source) => (
          <div className="hostile-loot-source" key={source.hostileId}>
            <h4>
              {encounterUnitLabel(
                { id: source.hostileId, sideId: 'opponent' },
                Object.fromEntries(
                  props.company.characters.map((character) => [
                    character.characterId,
                    character.name,
                  ]),
                ),
              ) || 'предмет'}{' '}
            </h4>
            <ul>
              {source.items.map((item) => (
                <li key={item.itemId}>
                  <div>
                    <strong>{itemTitle(item)}</strong>
                    {!isPart(item.definitionId) && (
                      <span className="state-note">
                        {' '}
                        · Состояние{' '}
                        {Math.round((item.currentCondition / item.maximumCondition) * 100)}%
                      </span>
                    )}
                  </div>
                  {targets.length > 1 && (
                    <label className="company-field">
                      <span>Куда забрать</span>
                      <select
                        aria-label={`Куда забрать: ${itemTitle(item)}`}
                        disabled={state.busy}
                        value={destinationOf(item.itemId)}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          setDestinations((current) => ({ ...current, [item.itemId]: value }));
                        }}
                      >
                        <option value="">Выберите контейнер</option>
                        {targets.map((id) => (
                          <option key={id} value={id}>
                            {containerLabel(id, state.containers, props.company)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {!away && (
                    <button
                      type="button"
                      className="gear-action"
                      disabled={state.busy || !targets.includes(destinationOf(item.itemId))}
                      onClick={() => setWanted([item.itemId])}
                    >
                      {state.busy ? 'Забираем…' : 'Забрать'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {state.message && (
        <p role="status" className="state-note">
          {state.message}
        </p>
      )}
      {sources.length > 0 && !state.busy && !pending && (
        <button className="quiet-action" type="button" onClick={() => void refresh()}>
          Обновить добычу
        </button>
      )}
    </section>
  );
}
