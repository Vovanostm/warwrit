import { BAND_IDS, bandLairPlaces, type Band, type BandId } from './band-hunts.js';
import { LAIR_PLACE_IDS, type Lair } from './lairs.js';

/** Bands that walk at once, those without a lair among them. */
const MOST_BANDS = 3;

/** The southern road always has people of its own. */
export const LAIR_BAND_IDS: readonly BandId[] = Object.freeze(
  BAND_IDS.filter((bandId) => bandLairPlaces(bandId).length > 0),
);

/**
 * A lair sends its people out on the day it grows, from its second step on. After `brokenOnDay`,
 * when the last ones were beaten or lost their lair, only a later growth sends new ones. The day
 * follows from the lair alone, so nobody has to watch it grow.
 */
function gatheringDay({ birthDay, step }: Lair, brokenOnDay: number | undefined) {
  const day = Math.max(birthDay, brokenOnDay ?? 0) + 1;
  return day < birthDay + step ? day : undefined;
}

/** Is this the lair that sent the band? A later lair at the same place knows nothing of it. */
export const hasSent = (lair: Lair, band: Band) =>
  lair.place === band.place && lair.birthDay < band.day;

export interface BandPast {
  /** Who walks now. They stay the same people while their lair stands. */
  readonly band?: Band | undefined;
  /** It is after a company or fights one, so it plays that out and keeps its turn. */
  readonly busy?: boolean;
  readonly brokenOnDay?: number | undefined;
}

/**
 * The bands that lairs send out on this campaign day. The oldest lairs come first, and one lair
 * speaks for each band, so nobody walks twice on one road. A busy band stays out of the answer.
 */
export function bandsFromLairs(
  standing: readonly Lair[],
  past: ReadonlyMap<BandId, BandPast>,
): readonly Band[] {
  const oldest = standing.toSorted(
    (left, right) =>
      left.birthDay - right.birthDay ||
      LAIR_PLACE_IDS.indexOf(left.place) - LAIR_PLACE_IDS.indexOf(right.place),
  );
  const nextOf = (bandId: BandId): Band | undefined => {
    const { band, brokenOnDay } = past.get(bandId) ?? {};
    if (band && standing.some((lair) => hasSent(lair, band))) return band;
    for (const lair of oldest) {
      const place = bandLairPlaces(bandId).find((sender) => sender === lair.place);
      const day = gatheringDay(lair, brokenOnDay);
      if (place && day !== undefined) return { bandId, place, day };
    }
    return undefined;
  };
  const age = (band: Band) => oldest.findIndex((lair) => hasSent(lair, band));
  const isBusy = (bandId: BandId) => past.get(bandId)?.busy === true;
  const room =
    MOST_BANDS - (BAND_IDS.length - LAIR_BAND_IDS.length) - LAIR_BAND_IDS.filter(isBusy).length;
  return LAIR_BAND_IDS.flatMap((bandId) => (isBusy(bandId) ? [] : (nextOf(bandId) ?? [])))
    .toSorted((left, right) => age(left) - age(right))
    .slice(0, Math.max(0, room));
}
