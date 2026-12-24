import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type RoadBandAttackRequestDto,
  type RoadBandDto,
  type SeenBandDto,
} from '@warwrit/protocol';

const url = `${(import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '')}/world/road-band`;

/** The server warns only a player who asks, so this keeps asking on every page of the game. */
const POLL_MS = { quiet: 5_000, inSight: 2_000, chase: 1_000 } as const;
/** An older answer says nothing about armed people who walk. */
const STALE_MS = 12_000;

type Point = SeenBandDto['point'];

/** Where the marker walks from and to between two answers, in local monotonic time. */
export interface BandTrack {
  readonly from: Point;
  readonly to: Point;
  readonly startsAt: number;
  readonly endsAt: number;
}

export interface RoadBandReading {
  readonly dto: RoadBandDto;
  readonly receivedAt: number;
  /** One for each band in sight, by its ID. */
  readonly tracks: ReadonlyMap<string, BandTrack>;
}

/** The band that matters now: the one after the company, its own target, or the nearest. */
export const mainBand = ({ bands }: RoadBandDto): SeenBandDto | undefined =>
  bands.find(({ pursuing }) => pursuing) ?? bands.find(({ attacked }) => attacked) ?? bands[0];

/** The marker follows what was seen. It never runs ahead of the last answer. */
export function bandPositionAt({ from, to, startsAt, endsAt }: BandTrack, now: number): Point {
  const part =
    endsAt > startsAt ? Math.min(1, Math.max(0, (now - startsAt) / (endsAt - startsAt))) : 1;
  const between = (left: string, right: string) =>
    String(Math.round(Number(left) + (Number(right) - Number(left)) * part));
  return {
    xMicroFp: between(from.xMicroFp, to.xMicroFp),
    zMicroFp: between(from.zMicroFp, to.zMicroFp),
  };
}

export function nextReading(
  previous: RoadBandReading | undefined,
  dto: RoadBandDto,
  receivedAt: number,
): RoadBandReading {
  const follow = ({ bandId, point: to }: SeenBandDto): BandTrack => {
    const known = previous?.tracks.get(bandId);
    return previous && known
      ? {
          from: bandPositionAt(known, receivedAt),
          to,
          startsAt: receivedAt,
          endsAt: receivedAt + (receivedAt - previous.receivedAt),
        }
      : { from: to, to, startsAt: receivedAt, endsAt: receivedAt };
  };
  return { dto, receivedAt, tracks: new Map(dto.bands.map((band) => [band.bandId, follow(band)])) };
}

const isRoadBand = (value: unknown): value is RoadBandDto =>
  typeof value === 'object' &&
  value !== null &&
  'schemaVersion' in value &&
  value.schemaVersion === 1 &&
  'pursued' in value &&
  typeof value.pursued === 'boolean' &&
  'bands' in value &&
  Array.isArray(value.bands) &&
  'truce' in value &&
  'encounterId' in value;

export const ATTACK_REFUSALS: Readonly<Record<string, string>> = {
  NOT_IN_SIGHT: 'Врага уже не видно.',
  BUSY: 'Там уже идёт бой.',
  NOT_ON_THE_ROAD: 'Напасть можно только в дороге.',
};

/** The nearest village that no band bars: turning back must not lead into its arms. */
export function refugeFrom<Place extends { readonly point: Point }>(
  from: Point,
  bands: readonly Point[],
  places: readonly Place[],
): Place | undefined {
  const distance = (left: Point, right: Point) =>
    Math.hypot(
      Number(left.xMicroFp) - Number(right.xMicroFp),
      Number(left.zMicroFp) - Number(right.zMicroFp),
    );
  const nearest = places.toSorted(
    (left, right) => distance(left.point, from) - distance(right.point, from),
  );
  const isOpen = ({ point }: Place) =>
    bands.every((band) => distance(point, from) < distance(point, band));
  return nearest.find(isOpen) ?? nearest[0];
}

/** What stands on the road before this company. Nothing on maps without bands. */
export function useRoadBand(
  companyId: string,
  enabled: boolean,
  onBattle?: (encounterId: string) => void,
) {
  const [reading, setReading] = useState<RoadBandReading>();
  const [message, setMessage] = useState<string>();
  const latest = useRef<RoadBandReading | undefined>(undefined);
  const opened = useRef<string | null>(null);
  const announce = useRef(onBattle);
  announce.current = onBattle;

  const accept = useCallback((dto: RoadBandDto) => {
    latest.current = nextReading(latest.current, dto, performance.now());
    setReading(latest.current);
    if (dto.encounterId && dto.encounterId !== opened.current) announce.current?.(dto.encounterId);
    if (dto.encounterId) opened.current = dto.encounterId;
  }, []);

  useEffect(() => {
    latest.current = undefined;
    setReading(undefined);
    if (!enabled) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      try {
        const response = await fetch(url, {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId },
          signal: controller.signal,
        });
        // This world has no bands.
        if (response.status === 404) return;
        const body: unknown = response.ok ? await response.json() : undefined;
        if (controller.signal.aborted) return;
        if (isRoadBand(body)) accept(body);
      } catch {
        // The next question follows, and an old answer goes stale by itself.
      }
      if (controller.signal.aborted) return;
      const dto = latest.current?.dto;
      const urgent = dto?.pursued || dto?.bands.some(({ attacked }) => attacked);
      const rhythm = urgent ? 'chase' : dto?.bands.length ? 'inSight' : 'quiet';
      timer = setTimeout(() => void ask(), POLL_MS[rhythm]);
    };
    void ask();
    return () => {
      controller.abort();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [accept, companyId, enabled]);

  /** Order an attack. The caller sends the company to the band only after a yes. */
  const attack = useCallback(
    async (bandId: string): Promise<Point | undefined> => {
      setMessage(undefined);
      try {
        const response = await fetch(`${url}/attack`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId,
          },
          body: JSON.stringify({
            schemaVersion: 1,
            bandId,
          } satisfies RoadBandAttackRequestDto),
        });
        const body: unknown = await response.json();
        if (response.ok && isRoadBand(body)) {
          accept(body);
          return body.bands.find((band) => band.bandId === bandId)?.point;
        }
        const code =
          typeof body === 'object' && body !== null && 'code' in body ? String(body.code) : '';
        setMessage(ATTACK_REFUSALS[code] ?? 'Приказ не дошёл. Повторите.');
      } catch {
        setMessage('Приказ не дошёл. Повторите.');
      }
      return undefined;
    },
    [accept, companyId],
  );

  const isFresh = (now: number) => reading !== undefined && now - reading.receivedAt < STALE_MS;
  return { reading, isFresh, attack, message };
}

/** During a battle opened after a reload the game has no map, but its player is here. */
export function StayOnRoad({ companyId }: { readonly companyId: string }) {
  useRoadBand(companyId, true);
  return null;
}
