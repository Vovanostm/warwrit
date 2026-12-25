import { expect, it } from 'vitest';
import type { RoadBandDto, SeenBandDto } from '@warwrit/protocol';

import { bandPositionAt, mainBand, nextReading, refugeFrom } from './road-band.js';

const seen = (bandId: string, x: number, change: Partial<SeenBandDto> = {}): SeenBandDto => ({
  bandId,
  foes: [{ kind: 'AXEMAN', count: 2 }],
  point: { xMicroFp: String(x), zMicroFp: '0' },
  moving: true,
  distanceFp: 400,
  busy: false,
  pursuing: false,
  attacked: false,
  ...change,
});
const answer = (...bands: readonly SeenBandDto[]): RoadBandDto => ({
  carriesParcel: false,
  leadsPeople: false,
  schemaVersion: 1,
  serverTimeMs: '0',
  bands,
  pursued: false,
  truce: null,
  encounterId: null,
  lastBattle: null,
});

it('walks each marker between the places where its band was seen and never past the last one', () => {
  const at = (reading: ReturnType<typeof nextReading>, bandId: string, now: number) =>
    Number(bandPositionAt(reading.tracks.get(bandId)!, now).xMicroFp);
  const x = (reading: ReturnType<typeof nextReading>, now: number) =>
    at(reading, 'south-road', now);
  const south = (place: number) => answer(seen('south-road', place));
  const first = nextReading(undefined, south(0), 1_000);
  expect(x(first, 9_000)).toBe(0);
  const second = nextReading(first, south(1_000), 2_000);
  expect([2_000, 2_500, 3_000, 9_000].map((now) => x(second, now))).toEqual([0, 500, 1_000, 1_000]);
  // An answer that comes early starts from where the marker is, so nothing jumps.
  const third = nextReading(second, south(2_000), 2_500);
  expect(x(third, 2_500)).toBe(500);
  expect(x(third, 3_000)).toBe(2_000);

  const hidden = nextReading(third, answer(seen('grey-pack', 40)), 3_500);
  expect([...hidden.tracks.keys()]).toEqual(['grey-pack']);
  const both = nextReading(hidden, answer(seen('south-road', 7_000), seen('grey-pack', 80)), 4_500);
  expect(x(both, 4_500)).toBe(7_000);
  expect([4_500, 5_500].map((now) => at(both, 'grey-pack', now))).toEqual([40, 80]);
});

it('speaks first of the band that is after the company, then of its target, then of the nearest', () => {
  const near = seen('wood-road', 1);
  const target = seen('south-road', 2, { attacked: true });
  const hunter = seen('grey-pack', 3, { pursuing: true });
  expect(mainBand(answer(near, target, hunter))).toBe(hunter);
  expect(mainBand(answer(near, target))).toBe(target);
  expect(mainBand(answer(near))).toBe(near);
  expect(mainBand(answer())).toBeUndefined();
});

it('turns the company away from the band and not towards the village behind it', () => {
  const at = (x: number, z: number) => ({ xMicroFp: String(x), zMicroFp: String(z) });
  const company = at(1580, -610);
  const villages = [
    { siteId: 'tikhaya-gat', point: at(2120, -1090) },
    { siteId: 'kamenny-brod', point: at(1480, 560) },
  ];
  const refuge = (...bands: ReturnType<typeof at>[]) =>
    refugeFrom(company, bands, villages)?.siteId;
  expect(refuge()).toBe('tikhaya-gat');
  expect(refuge(at(1900, -912))).toBe('kamenny-brod');
  expect(refuge(at(1500, -100))).toBe('tikhaya-gat');
  expect(refugeFrom(company, [], [])).toBeUndefined();
});
