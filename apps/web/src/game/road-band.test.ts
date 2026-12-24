import { expect, it } from 'vitest';
import type { RoadBandDto } from '@warwrit/protocol';

import { bandPositionAt, nextReading, refugeFrom } from './road-band.js';

const answer = (x: number | null): RoadBandDto => ({
  schemaVersion: 1,
  serverTimeMs: '0',
  band:
    x === null
      ? null
      : {
          bandId: 'south-road',
          kind: 'AXEMEN',
          count: 2,
          point: { xMicroFp: String(x), zMicroFp: '0' },
          moving: true,
          distanceFp: 400,
          busy: false,
        },
  pursued: false,
  attacking: false,
  truce: null,
  encounterId: null,
  lastBattle: null,
});

it('walks the marker between the places where the band was seen and never past the last one', () => {
  const x = (reading: ReturnType<typeof nextReading>, now: number) =>
    Number(bandPositionAt(reading.track!, now).xMicroFp);
  const first = nextReading(undefined, answer(0), 1_000);
  expect(x(first, 9_000)).toBe(0);
  const second = nextReading(first, answer(1_000), 2_000);
  expect([2_000, 2_500, 3_000, 9_000].map((now) => x(second, now))).toEqual([0, 500, 1_000, 1_000]);
  // An answer that comes early starts from where the marker is, so nothing jumps.
  const third = nextReading(second, answer(2_000), 2_500);
  expect(x(third, 2_500)).toBe(500);
  expect(x(third, 3_000)).toBe(2_000);

  const hidden = nextReading(third, answer(null), 3_500);
  expect(hidden.track).toBeNull();
  expect(x(nextReading(hidden, answer(7_000), 4_500), 4_500)).toBe(7_000);
});

it('turns the company away from the band and not towards the village behind it', () => {
  const at = (x: number, z: number) => ({ xMicroFp: String(x), zMicroFp: String(z) });
  const company = at(1580, -610);
  const villages = [
    { siteId: 'tikhaya-gat', point: at(2120, -1090) },
    { siteId: 'kamenny-brod', point: at(1480, 560) },
  ];
  const refuge = (band?: ReturnType<typeof at>) => refugeFrom(company, band, villages)?.siteId;
  expect(refuge()).toBe('tikhaya-gat');
  expect(refuge(at(1900, -912))).toBe('kamenny-brod');
  expect(refuge(at(1500, -100))).toBe('tikhaya-gat');
  expect(refugeFrom(company, undefined, [])).toBeUndefined();
});
