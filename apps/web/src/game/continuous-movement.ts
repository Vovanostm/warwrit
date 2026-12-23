import { useEffect, useRef, useState } from 'react';
import type {
  WorldFreeMovementV2RequestDto,
  WorldFreeMovementV2RejectionDto,
  WorldFreeMovementV2ResponseDto,
} from '@warwrit/protocol';
import type { FreeMovementScope } from '../world-free-movement-attempt.js';
import { worldPartyReadHeaders } from '../world-free-movement-attempt.js';

const api = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
type Action = WorldFreeMovementV2RequestDto['action'];
const decimal = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9]\d{0,18})$/.test(v);
function fractionDigits(t: { numerator: string; denominator: string }): boolean {
  return /^(0|[1-9]\d{0,18})$/.test(t.numerator) && /^[1-9]\d{0,18}$/.test(t.denominator);
}
function validTravelModifiers(input: unknown): boolean {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return false;
  const keys = Object.keys(input);
  const value = input as NonNullable<
    NonNullable<WorldFreeMovementV2ResponseDto['plan']>['travelModifiers']
  >;
  return (
    keys.length > 0 &&
    keys.every((key) =>
      ['custodyModes', 'wolvesGuideSourceEventId', 'additionalFoodPersons'].includes(key),
    ) &&
    (value.custodyModes === undefined ||
      (Array.isArray(value.custodyModes) &&
        value.custodyModes.length >= 1 &&
        value.custodyModes.length <= 8 &&
        value.custodyModes.every((mode) => mode === 'ON_FOOT' || mode === 'STRETCHER'))) &&
    (value.wolvesGuideSourceEventId === undefined ||
      (typeof value.wolvesGuideSourceEventId === 'string' &&
        value.wolvesGuideSourceEventId.length >= 1 &&
        value.wolvesGuideSourceEventId.length <= 128)) &&
    (value.additionalFoodPersons === undefined ||
      (Number.isSafeInteger(value.additionalFoodPersons) &&
        value.additionalFoodPersons >= 1 &&
        value.additionalFoodPersons <= 8))
  );
}

export function readContinuousMovement(value: unknown): WorldFreeMovementV2ResponseDto | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const v = value as WorldFreeMovementV2ResponseDto;
  const point = (p: WorldFreeMovementV2ResponseDto['point']) =>
    p &&
    typeof p.xMicroFp === 'string' &&
    typeof p.zMicroFp === 'string' &&
    /^-?(0|[1-9]\d{0,12})$/.test(p.xMicroFp) &&
    /^-?(0|[1-9]\d{0,12})$/.test(p.zMicroFp);
  if (
    v.schemaVersion !== 2 ||
    !['ACCEPTED', 'ALREADY_AT_TARGET'].includes(v.result) ||
    !decimal(v.publicRevision) ||
    !decimal(v.movementEpoch) ||
    !decimal(v.serverTimeMs) ||
    !point(v.point) ||
    !['MOVING', 'STATIONARY_SITE', 'STATIONARY_TERRAIN'].includes(v.mode)
  )
    return undefined;
  if ((v.mode === 'MOVING') !== (v.plan !== null)) return undefined;
  if (
    v.haltedJourney !== undefined &&
    (v.mode !== 'STATIONARY_TERRAIN' ||
      typeof v.haltedJourney?.siteId !== 'string' ||
      !v.haltedJourney.siteId ||
      !decimal(v.haltedJourney.remainingMs) ||
      v.haltedJourney.remainingMs === '0')
  )
    return undefined;
  if (v.plan) {
    const p = v.plan;
    const polygon = p.navigationVersion === 'polygon-v1';
    const polygonMap = ['seroe-porechye-continuous-v5', 'porechye-atlas-lab-v1'].includes(
      p.mapEdition,
    );
    if (
      (p.planVersion !== 2 && p.planVersion !== 3 && p.planVersion !== 4) ||
      (p.navigationVersion !== undefined && !polygon) ||
      (p.planVersion === 2 && polygon) ||
      (p.planVersion === 3 && !polygon) ||
      polygon !== polygonMap ||
      (p.planVersion === 4
        ? !validTravelModifiers(p.travelModifiers)
        : p.travelModifiers !== undefined) ||
      ![
        'seroe-porechye-continuous-v1',
        'seroe-porechye-continuous-v2',
        'seroe-porechye-continuous-v3',
        'seroe-porechye-continuous-v4',
        'seroe-porechye-continuous-v5',
        'porechye-atlas-lab-v1',
      ].includes(p.mapEdition) ||
      typeof p.planId !== 'string' ||
      typeof p.speedProfileId !== 'string' ||
      p.movementEpoch !== v.movementEpoch ||
      !decimal(p.startedAtMs) ||
      !decimal(p.arrivesAtMs) ||
      !decimal(p.totalDurationUs) ||
      !point(p.from) ||
      !point(p.goal) ||
      !Array.isArray(p.path) ||
      p.path.length < 2 ||
      p.path.length > 4096 ||
      !p.path.every(point) ||
      !Array.isArray(p.speedSpans) ||
      !p.speedSpans.length ||
      p.speedSpans.length > 4096
    )
      return undefined;
    let end = '0',
      previous = p.from;
    for (const span of p.speedSpans) {
      if (
        !point(span.from) ||
        !point(span.to) ||
        span.from.xMicroFp !== previous.xMicroFp ||
        span.from.zMicroFp !== previous.zMicroFp ||
        typeof span.terrainId !== 'string' ||
        (span.overlayId !== null && typeof span.overlayId !== 'string') ||
        !Number.isSafeInteger(span.speedPermille) ||
        span.speedPermille <= 0 ||
        !decimal(span.startOffsetUs) ||
        !decimal(span.endOffsetUs) ||
        span.startOffsetUs !== end ||
        BigInt(span.endOffsetUs) <= BigInt(end)
      )
        return undefined;
      if (polygon) {
        const g = span.geometry;
        const fraction = (t: { numerator: string; denominator: string } | undefined) => {
          if (!t || !fractionDigits(t)) return false;
          return BigInt(t.numerator) <= BigInt(t.denominator) && BigInt(t.denominator) <= 1n << 61n;
        };
        if (
          !g ||
          !Number.isSafeInteger(g.segmentIndex) ||
          g.segmentIndex < 0 ||
          g.segmentIndex + 1 >= p.path.length ||
          !fraction(g.fromT) ||
          !fraction(g.toT) ||
          BigInt(g.fromT.numerator) * BigInt(g.toT.denominator) >=
            BigInt(g.toT.numerator) * BigInt(g.fromT.denominator)
        )
          return undefined;
      }
      end = span.endOffsetUs;
      previous = span.to;
    }
    if (
      end !== p.totalDurationUs ||
      previous.xMicroFp !== p.goal.xMicroFp ||
      previous.zMicroFp !== p.goal.zMicroFp
    )
      return undefined;
  }

  return v;
}
const messageFor = (code: string) =>
  ({
    TARGET_BLOCKED: 'Сюда нельзя пройти.',
    OUT_OF_BOUNDS: 'Эта точка за пределами карты.',
    NO_PATH: 'Путь к этой точке недоступен.',
    ROUTE_FORBIDDEN: 'Этот путь проходит через опасную область. Используйте разрешённый маршрут.',
    KNOWN_SUPPLY_SHORTAGE:
      'Пайков не хватит на эту дорогу. Купите еду или идите в поселение с лавкой — до него можно дойти и впроголодь.',
    MOVEMENT_NOT_ALLOWED: 'Отряд сейчас не может выступить. Проверьте лагерь, бой и занятия.',
    STALE_REVISION: 'Приказ не принят. Проверьте путь и отдайте приказ снова.',
    STALE_MOVEMENT_EPOCH: 'Путь уже изменился. Обновляем карту.',
    MAP_EDITION_MISMATCH: 'Карта обновилась. Перезагрузите страницу.',
    MAP_INFORMATION_REQUIRED:
      'Часть пути ещё не разведана. Нажмите правой кнопкой по знакомому участку ближе к цели и попробуйте снова после остановки.',
  })[code] ?? 'Не удалось принять приказ.';

type ScoutStop = NonNullable<WorldFreeMovementV2RejectionDto['approach']> & {
  siteId: string;
  mapEdition: string;
};
type Approach = ScoutStop & {
  revision: string;
  epoch: string;
};
type ScoutHint = ScoutStop & { commandId: string; planId?: string };

export function useContinuousMovement(
  scope: FreeMovementScope,
  onRefreshWorld: () => void,
  enabled = true,
) {
  const [current, setCurrent] = useState<WorldFreeMovementV2ResponseDto | null>(null);
  const [approach, setApproach] = useState<Approach>();
  const [scouting, setScouting] = useState<ScoutStop>();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const currentRef = useRef(current),
    queued = useRef<Action | null>(null),
    pending = useRef<WorldFreeMovementV2RequestDto | null>(null);
  const controls = useRef<{
    send: (a: Action, stop?: ScoutStop) => void;
    retry: () => void;
  } | null>(null);
  const refreshRef = useRef(onRefreshWorld);
  refreshRef.current = onRefreshWorld;
  const clock = useRef({ serverMs: 0, receivedAt: 0 });
  useEffect(() => {
    setApproach(undefined);
    setScouting(undefined);
    if (!enabled) {
      setCurrent(null);
      currentRef.current = null;
      return;
    }
    let live = true,
      reading = false,
      sending = false;
    const abort = new AbortController(),
      storageKey = `warwrit.continuous.${scope.accountId}.${scope.companyId}`;
    // The order only authorizes travel to terrain. Keep the captain's intended
    // site separate from the saved request and from the company's atlas.
    const hintKey = storageKey + '.scout';
    let hint: ScoutHint | undefined;
    try {
      hint = JSON.parse(sessionStorage.getItem(hintKey) ?? 'null') ?? undefined;
    } catch {
      // Scouting works without tab storage.
    }
    const remember = (next?: ScoutHint) => {
      hint = next;
      try {
        if (next) sessionStorage.setItem(hintKey, JSON.stringify(next));
        else sessionStorage.removeItem(hintKey);
      } catch {
        // Keep the label for this page only.
      }
    };
    setCurrent(null);
    currentRef.current = null;
    clock.current = { serverMs: 0, receivedAt: performance.now() };
    queued.current = null;
    setMessage(undefined);
    setBusy(false);
    setUnknown(false);
    try {
      const raw = localStorage.getItem(storageKey);
      pending.current = raw ? (JSON.parse(raw) as WorldFreeMovementV2RequestDto) : null;
    } catch {
      pending.current = null;
    }
    const apply = (v: WorldFreeMovementV2ResponseDto, sent: number, commandId?: string) => {
      if (!live) return;
      const old = currentRef.current;
      if (
        old &&
        (BigInt(v.movementEpoch) < BigInt(old.movementEpoch) ||
          (v.movementEpoch === old.movementEpoch &&
            BigInt(v.publicRevision) < BigInt(old.publicRevision)))
      )
        return;
      const wasMoving = old?.mode === 'MOVING';
      const receivedAt = performance.now();
      // A receipt replay retains its historical timestamp; it must not rewind rendering.
      clock.current = {
        serverMs: Math.max(
          Number(v.serverTimeMs) + (receivedAt - sent) / 2,
          clock.current.serverMs + receivedAt - clock.current.receivedAt,
        ),
        receivedAt,
      };
      setApproach((offer) =>
        offer &&
        offer.epoch === v.movementEpoch &&
        offer.revision === v.publicRevision &&
        v.mode !== 'MOVING'
          ? offer
          : undefined,
      );
      // An earlier poll may finish while confirmation is still in flight.
      if (hint && !pending.current) {
        const plan = v.plan;
        if (
          plan &&
          (hint.planId === plan.planId || (commandId && hint.commandId === commandId)) &&
          typeof hint.siteId === 'string' &&
          hint.mapEdition === plan.mapEdition &&
          Number.isSafeInteger(hint.xFp) &&
          Number.isSafeInteger(hint.zFp) &&
          String(hint.xFp * 65_536) === plan.goal.xMicroFp &&
          String(hint.zFp * 65_536) === plan.goal.zMicroFp
        ) {
          if (!hint.planId) remember({ ...hint, planId: plan.planId });
          setScouting(hint);
        } else {
          remember();
          setScouting(undefined);
        }
      }
      currentRef.current = v;
      setCurrent(v);
      if (wasMoving && v.mode !== 'MOVING') {
        if (!pending.current) setMessage(undefined);
        refreshRef.current();
      }
    };
    const read = async () => {
      if (!live || reading || sending || pending.current) return;
      reading = true;
      const sent = performance.now();
      try {
        const r = await fetch(`${api}/world/free-movement`, {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: worldPartyReadHeaders(scope),
          signal: abort.signal,
        });
        if (!r.ok) throw new Error('read unavailable');
        const v = readContinuousMovement(await r.json());
        if (!v) throw new Error('invalid state');
        apply(v, sent);
        setMessage((old) => (old === 'Не удалось сверить положение отряда.' ? undefined : old));
      } catch {
        if (live && !abort.signal.aborted) setMessage('Не удалось сверить положение отряда.');
      } finally {
        reading = false;
      }
    };
    const run = async (stop?: ScoutStop) => {
      if (!live || sending) return;
      const state = currentRef.current;
      if (!pending.current) {
        if (!state || !queued.current) return;
        pending.current = {
          schemaVersion: 2,
          commandId: crypto.randomUUID(),
          expectedPublicRevision: state.publicRevision,
          expectedMovementEpoch: state.movementEpoch,
          action: queued.current,
        };
        queued.current = null;
        try {
          localStorage.setItem(storageKey, JSON.stringify(pending.current));
        } catch {
          pending.current = null;
          setMessage('Не удалось сохранить приказ перед отправкой.');
          return;
        }
        if (stop) remember({ ...stop, commandId: pending.current.commandId });
      }

      setApproach(undefined);
      sending = true;
      setBusy(true);
      setMessage(undefined);
      const sent = performance.now();
      try {
        const r = await fetch(`${api}/world/free-movement`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', ...worldPartyReadHeaders(scope) },
          body: JSON.stringify(pending.current),
          signal: abort.signal,
        });
        const body = await r.json();
        if (!live) return;
        const v = readContinuousMovement(body);
        if (body?.commandId !== pending.current?.commandId) throw new Error('unmatched response');
        if (
          !(r.status === 200 && v) &&
          !(
            ((r.status === 409 &&
              [
                'STALE_REVISION',
                'STALE_MOVEMENT_EPOCH',
                'COMMAND_ID_CONFLICT',
                'MAP_EDITION_MISMATCH',
              ].includes(body?.code)) ||
              (r.status === 422 &&
                [
                  'INVALID_COMMAND',
                  'UNSUPPORTED_VERSION',
                  'TARGET_BLOCKED',
                  'OUT_OF_BOUNDS',
                  'NO_PATH',
                  'MAP_INFORMATION_REQUIRED',
                  'ROUTE_TOO_COMPLEX',
                  'MOVEMENT_NOT_ALLOWED',
                  'ROUTE_FORBIDDEN',
                  'KNOWN_SUPPLY_SHORTAGE',
                ].includes(body?.code))) &&
            body?.schemaVersion === 2 &&
            body?.result === 'REJECTED' &&
            typeof body.code === 'string'
          )
        )
          throw new Error('unknown response');
        const request = pending.current;
        localStorage.removeItem(storageKey);
        pending.current = null;
        setUnknown(false);
        if (v) {
          apply(v, sent, request.commandId);
          refreshRef.current();
        } else if (
          body.code === 'MAP_INFORMATION_REQUIRED' &&
          request.action.kind === 'MOVE_TO' &&
          request.action.target.kind === 'SITE' &&
          Number.isSafeInteger(body.approach?.xFp) &&
          Number.isSafeInteger(body.approach?.zFp) &&
          currentRef.current?.publicRevision === request.expectedPublicRevision &&
          currentRef.current.movementEpoch === request.expectedMovementEpoch &&
          currentRef.current.mode !== 'MOVING'
        ) {
          setApproach({
            siteId: request.action.target.siteId,
            mapEdition: request.action.mapEdition,
            revision: request.expectedPublicRevision,
            epoch: request.expectedMovementEpoch,
            xFp: body.approach.xFp,
            zFp: body.approach.zFp,
          });
        } else if (
          currentRef.current?.mode === 'MOVING' &&
          currentRef.current.movementEpoch === request.expectedMovementEpoch &&
          (body.code === 'TARGET_BLOCKED' || body.code === 'MAP_INFORMATION_REQUIRED')
        ) {
          setMessage(
            body.code === 'TARGET_BLOCKED'
              ? 'Там не пройти. Отряд идёт прежним путём.'
              : 'Новая дорога ещё не разведана. Отряд идёт прежним путём. Выберите точку на знакомой земле ближе к цели.',
          );
        } else setMessage(messageFor(body.code));
      } catch {
        if (live && !abort.signal.aborted) {
          setUnknown(true);
          setMessage('Ответ не получен. Повторите сохранённый приказ.');
        }
      } finally {
        sending = false;
        if (live) {
          setBusy(false);
          await read();
          if (!pending.current && queued.current) void run();
        }
      }
    };
    controls.current = {
      send(a, stop) {
        queued.current = a;
        // Resolve an uncertain saved command before sending the latest queued goal.
        void run(stop);
      },
      retry() {
        void run();
      },
    };
    const sync = () => {
      if (document.visibilityState === 'visible') void read();
    };
    const timer = setInterval(() => void read(), 1000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    void read().then(() => {
      if (pending.current) void run();
      else if (queued.current) void run();
    });
    return () => {
      live = false;
      abort.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
      controls.current = null;
    };
  }, [scope.accountId, scope.companyId, enabled]);
  return {
    current,
    approach,
    scouting,
    cancelApproach: () => setApproach(undefined),
    confirmApproach: () => {
      if (
        !approach ||
        busy ||
        unknown ||
        currentRef.current?.publicRevision !== approach.revision ||
        currentRef.current.movementEpoch !== approach.epoch ||
        pending.current
      )
        return;
      controls.current?.send(
        {
          kind: 'MOVE_TO',
          mapEdition: approach.mapEdition,
          target: {
            kind: 'TERRAIN',
            xFp: approach.xFp,
            zFp: approach.zFp,
          },
        },
        approach,
      );
    },
    message,
    busy,
    unknown,
    clock,
    send: (a: Action) => controls.current?.send(a),
    retry: () => controls.current?.retry(),
  };
}
