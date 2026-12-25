import { bandsFromLairs, LAIR_BAND_IDS, type Band, type BandId } from '@warwrit/game-core';
import type { Kysely, Transaction } from 'kysely';

import { openDueLairs, readStandingLairs } from '../contracts/lairs.js';
import type { DatabaseSchema } from '../db/database.js';
import {
  createWorldBand,
  isBandBusy,
  readBandPeople,
  readWorldBands,
  saveWorldBand,
  type WorldBand,
} from './band-store.js';
import { readWorldClock, type WorldClockReading } from './clock.js';

/** Once a campaign day the lairs say who walks. A world that has never been asked is due too. */
export const isMusterDue = (bands: readonly WorldBand[], today: number): boolean => {
  const askedOnDay = (bandId: BandId) =>
    bands.find(({ band }) => band.bandId === bandId)?.askedOnDay ?? -1;
  return (
    !bands.some(({ band }) => band.bandId === 'south-road') ||
    LAIR_BAND_IDS.some((bandId) => askedOnDay(bandId) < today)
  );
};

const isSameBand = (left: Band, right: Band) =>
  left.place === right.place && left.day === right.day;

/** New people come out. Under an ID whose people have all fallen already nobody comes. */
async function gather(
  transaction: Transaction<DatabaseSchema>,
  live: WorldBand,
  band: Band,
  { nowMs }: WorldClockReading,
): Promise<WorldBand> {
  const { length } = await readBandPeople(transaction, live.worldId, band);
  if (length) return { ...live, band, activity: { state: 'PATROL', sinceMs: nowMs } };
  const activity = { state: 'AWAY', sinceMs: nowMs } as const;
  return { ...live, band, activity, brokenOnDay: band.day };
}

/**
 * Ask the lairs who walks on this campaign day. The answer follows from the lairs and from the
 * rows of the bands, and the clock lock lets one server write it, so every server and every day
 * that nobody watched gives the same bands.
 */
export async function musterBands(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  now: () => Date,
): Promise<void> {
  // Lairs open and grow when somebody looks at them, and today nobody may have looked yet.
  const today = await openDueLairs(database, worldId, now());
  await database.transaction().execute(async (transaction) => {
    const clock = await readWorldClock(transaction, worldId, now(), true);
    const bands = await readWorldBands(transaction, worldId, true);
    if (!isMusterDue(bands, today)) return;
    const known = new Map(bands.map((live) => [live.band.bandId, live]));
    const away = { state: 'AWAY', sinceMs: clock.nowMs } as const;

    if (!known.has('south-road')) {
      const band = { bandId: 'south-road', day: today } as const;
      // Today's people may have fallen already, before this row was lost to a rollback.
      const people = await readBandPeople(transaction, worldId, band);
      await createWorldBand(transaction, {
        worldId,
        band,
        activity: people.length
          ? { state: 'PATROL', sinceMs: clock.nowMs }
          : { state: 'BEATEN', sinceMs: clock.nowMs, backOnDay: today + 1 },
      });
    }

    const walking = bandsFromLairs(
      await readStandingLairs(transaction, worldId),
      new Map(
        bands.map((live) => [
          live.band.bandId,
          {
            band: live.band.place && live.band,
            busy: isBandBusy(live),
            brokenOnDay: live.brokenOnDay,
          },
        ]),
      ),
    );
    for (const bandId of LAIR_BAND_IDS) {
      const live = known.get(bandId);
      const band = walking.find((next) => next.bandId === bandId);
      let next = live ?? { worldId, band: { bandId, day: today }, activity: away };
      if (!isBandBusy(next)) {
        if (!band) next = { ...next, activity: away };
        else if (next.activity.state === 'AWAY' || !isSameBand(next.band, band))
          next = await gather(transaction, next, band, clock);
      }
      await (live ? saveWorldBand : createWorldBand)(transaction, { ...next, askedOnDay: today });
    }
  });
}
