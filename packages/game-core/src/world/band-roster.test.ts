import { describe, expect, it } from 'vitest';

import { bandInstanceId, bandSentFrom, type BandId } from './band-hunts.js';
import { bandsFromLairs, hasSent, type BandPast } from './band-roster.js';
import { huntProfile, lairGrows, LAIR_PLACE_IDS, lairOnDay, type Lair } from './lairs.js';

/** An untouched lair as it stands on this day. */
const lair = (place: Lair['place'], birthDay: number, today: number) =>
  lairOnDay({ place, birthDay, step: 1 }, today);

const roster = (lairs: readonly Lair[], past: Partial<Record<BandId, BandPast>> = {}) =>
  bandsFromLairs(lairs, new Map(Object.entries(past) as [BandId, BandPast][])).map((band) =>
    bandInstanceId(band),
  );

describe('bands of the lairs', () => {
  it('gather with the second step of their lair, whoever looks and whenever', () => {
    expect(roster([lair('gate', 10, 10)])).toEqual([]);
    for (const today of [11, 12, 40])
      expect(roster([lair('gate', 10, today)])).toEqual(['ci.m1.band-wood-road.gate.11']);
    // These lairs keep their people at home.
    expect(roster([lair('fold', 10, 40), lair('ruin', 10, 40)])).toEqual([]);
  });

  it('are at most two beside the southern one, from the oldest lairs', () => {
    const lairs = [
      lair('ferry', 12, 14),
      lair('bridge', 12, 14),
      lair('graves', 11, 14),
      lair('gate', 13, 14),
      lair('mill', 13, 14),
    ];
    expect(roster(lairs)).toEqual([
      'ci.m1.band-grey-pack.graves.12',
      'ci.m1.band-river-road.ferry.13',
    ]);
    // Who chases or fights keeps a place until that is over.
    expect(roster(lairs, { 'mill-road': { busy: true } })).toEqual([
      'ci.m1.band-grey-pack.graves.12',
    ]);
  });

  it('come back only when a lair grows after they were beaten', () => {
    // The gate reaches its last step on day 11, the ferry on day 12.
    const beatenOn = (brokenOnDay: number) => ({
      'wood-road': { brokenOnDay },
      'river-road': { brokenOnDay },
    });
    const on = (today: number) => [lair('gate', 10, today), lair('ferry', 10, today)];
    expect(roster(on(11), beatenOn(11))).toEqual([]);
    expect(roster(on(12), beatenOn(11))).toEqual(['ci.m1.band-river-road.ferry.12']);
    expect(roster(on(30), beatenOn(12))).toEqual([]);
    // Beaten at last, the gate opens again and sends others.
    expect(roster([lair('gate', 20, 21)], beatenOn(12))).toEqual(['ci.m1.band-wood-road.gate.21']);
  });

  it('stay the same people while their lair stands', () => {
    const band = { bandId: 'wood-road', place: 'gate', day: 12 } as const;
    const bridge = lair('bridge', 5, 20);
    expect(roster([bridge, lair('gate', 11, 20)], { 'wood-road': { band } })).toEqual([
      bandInstanceId(band),
    ]);
    // Another lair of the gate has nothing to do with them.
    expect(hasSent(lair('gate', 15, 20), band)).toBe(false);
    expect(roster([bridge, lair('gate', 15, 20)], { 'wood-road': { band } })).toEqual([
      'ci.m1.band-wood-road.bridge.6',
    ]);
  });

  it('come only from lairs that can grow, and every such band is a hunt', () => {
    const senders = LAIR_PLACE_IDS.filter((place) => bandSentFrom(place));
    expect(senders).toHaveLength(9);
    for (const place of senders) {
      expect(lairGrows({ place, birthDay: 1, step: 1 })).toBe(true);
      const [instanceId] = roster([lair(place, 1, 2)]);
      expect(huntProfile(instanceId!)?.roaming).toBe(true);
    }
  });
});
