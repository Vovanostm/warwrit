import { describe, expect, it } from 'vitest';

import { authoredHunt } from './hunts.js';
import {
  huntProfile,
  LAIR_PLACE_IDS,
  lairAdvice,
  lairCount,
  lairGrows,
  lairInstanceId,
  lairOnDay,
  lairPlacesDue,
  lairProfileId,
  readLair,
  type Lair,
  type LairPlaceId,
} from './lairs.js';

/** Pay in crowns and advice for every step, from SANDBOX-DEPTH.md section 1. */
const SPEC = {
  fold: { foes: 2, pay: [35, 55], advice: ['TWO', 'THREE'] },
  meadow: { foes: 2, pay: [35], advice: ['TWO'] },
  landing: { foes: 2, pay: [55, 95], advice: ['TWO', 'FOUR'] },
  gate: { foes: 2, pay: [55], advice: ['THREE'] },
  ferry: { foes: 2, pay: [65, 95, 125], advice: ['THREE', 'FOUR', 'TWO_COMPANIES'] },
  pack: { foes: 3, pay: [55, 75, 95, 115], advice: ['THREE', 'THREE', 'FOUR', 'FOUR'] },
  'night-fold': { foes: 3, pay: [55, 75], advice: ['THREE', 'FOUR'] },
  stray: { foes: 2, pay: [35, 55], advice: ['TWO', 'THREE'] },
} as const;

const steps = LAIR_PLACE_IDS.flatMap((place) =>
  SPEC[place].pay.map((_, index): Lair => ({ place, birthDay: 9_999_999, step: index + 1 })),
);

describe('lairs', () => {
  it('lists exactly the places of the specification', () => {
    expect(LAIR_PLACE_IDS).toEqual(Object.keys(SPEC));
  });

  it.each(steps)('rebuilds step $step of $place from its ID alone', (lair) => {
    const id = lairInstanceId(lair);
    const hunt = huntProfile(id)!;
    const spec = SPEC[lair.place];

    expect(readLair(id)).toEqual(lair);
    expect(hunt).toMatchObject({ instanceId: id, profileId: lairProfileId(lair.place) });
    expect(hunt.hostiles).toHaveLength(spec.foes + lair.step - 1);
    expect(hunt.rewardQ).toBe(`${spec.pay[lair.step - 1]}000000`);
    expect(hunt.genesisWalletQ).toBe(hunt.rewardQ);
    expect(lairAdvice(lair)).toBe(spec.advice[lair.step - 1]);
    expect(lairGrows(lair)).toBe(lair.step < spec.pay.length);
    expect(hunt.nightOnly).toBe(lair.place === 'night-fold');

    // A loot ID embeds the foe ID twice and still has to fit in 128 characters.
    const foes = hunt.hostiles.map(({ entityId }) => entityId);
    expect(new Set(foes).size).toBe(foes.length);
    for (const foe of foes) expect(foe.length).toBeLessThanOrEqual(58);

    // Survivors of a lost battle need their own positions for the next company.
    if (hunt.repeatHostileSlots)
      expect(hunt.repeatHostileSlots.length).toBeGreaterThanOrEqual(foes.length);
  });

  it('keeps every foe while the lair grows', () => {
    const young = huntProfile('ci.m1.lair-pack.4.1')!;
    const grown = huntProfile('ci.m1.lair-pack.4.4')!;
    expect(grown.hostiles.slice(0, 3)).toEqual(young.hostiles);
    expect(huntProfile('ci.m1.lair-pack.5.1')!.hostiles[0]!.entityId).not.toBe(
      young.hostiles[0]!.entityId,
    );
  });

  it('grows a step a day until the cap', () => {
    const born: Lair = { place: 'ferry', birthDay: 12, step: 1 };
    expect([12, 13, 14, 15, 90].map((day) => lairOnDay(born, day).step)).toEqual([1, 2, 3, 3, 3]);
    expect(lairOnDay({ place: 'meadow', birthDay: 3, step: 1 }, 40).step).toBe(1);
  });

  it('opens one lair for each active company, from five to eight', () => {
    expect([0, 5, 6, 8, 40].map(lairCount)).toEqual([5, 5, 6, 8, 8]);
  });

  it('names the payer of the specification for each place', () => {
    expect(
      LAIR_PLACE_IDS.map((place) => huntProfile(`ci.m1.lair-${place}.1.1`)!.issuerId.split('.')[1]),
    ).toEqual([
      'northern-grain-hauler',
      'woodland-village-caller',
      'local-warning-keeper',
      'city-watch-contact',
      'local-warning-keeper',
      'local-warning-keeper',
      'northern-grain-hauler',
      'woodland-village-caller',
    ]);
  });

  it.each([
    'ci.m1.lair-ferry.12.4',
    'ci.m1.lair-ferry.12.0',
    'ci.m1.lair-ferry.012.1',
    'ci.m1.lair-ferry.12.1.1',
    'ci.m1.lair-ferry.-1.1',
    'ci.m1.lair-ferry.99999999.1',
    'ci.m1.lair-ferry.12.1\n',
    'ci.m1.lair-toString.1.1',
    'ci.m1.lair-cave.1.1',
    ' ci.m1.lair-ferry.12.1',
    'CI.m1.lair-ferry.12.1',
  ])('refuses the ID %j', (id) => {
    expect(readLair(id)).toBeUndefined();
    expect(huntProfile(id)).toBeUndefined();
  });

  it('still finds the authored hunts', () => {
    expect(huntProfile('ci.m1.sheepfold.01')).toBe(authoredHunt('ci.m1.sheepfold.01'));
  });

  it('gives every place its turn and never closes the two easy ones', () => {
    const board = new Map<LairPlaceId, number | 'STANDING' | undefined>(
      LAIR_PLACE_IDS.map((place) => [place, undefined]),
    );
    const open = (count: number, today: number) => {
      const due = lairPlacesDue(board, count, today);
      for (const place of due) board.set(place, 'STANDING');
      return due;
    };
    expect(open(5, 0)).toEqual(['fold', 'meadow', 'landing', 'gate', 'ferry']);
    board.set('gate', 3);
    board.set('meadow', 3);
    expect(open(5, 3)).toEqual([]);
    expect(open(5, 4)).toEqual(['meadow', 'pack']);
    board.set('landing', 5);
    expect(open(5, 6)).toEqual(['night-fold']);
    board.set('pack', 7);
    expect(open(6, 8)).toEqual(['stray', 'gate']);
    board.set('fold', 9);
    // An easy place opens even when the board is full.
    expect(open(5, 10)).toEqual(['fold']);
    expect(open(8, 10)).toEqual(['landing', 'pack']);
  });
});
