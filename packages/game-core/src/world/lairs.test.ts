import { describe, expect, it } from 'vitest';

import { hexKey } from '../combat/hex.js';
import { areBattleSpawnsConnected } from '../combat/map-connectivity.js';
import { foeGear, foeKind } from './bandits.js';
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
  lairRaidDay,
  lairRobs,
  lairProfileId,
  readLair,
  successfulRaids,
  WILD_LAIR_PLACE_IDS,
  wildLairCount,
  wildLairRoad,
  type Lair,
  type LairPlaceId,
} from './lairs.js';
import { PAINTED_ATLAS_SITES } from './painted-atlas/region.js';

/** First pay in crowns and advice for every step, from SANDBOX-DEPTH.md section 1. */
const SPEC = {
  fold: { foes: 2, pay: [35, 55], advice: ['TWO', 'THREE'] },
  meadow: { foes: 2, pay: [35], advice: ['TWO'] },
  landing: { foes: 2, pay: [55, 95, 135], advice: ['TWO', 'FOUR', 'TWO_COMPANIES'] },
  gate: { foes: 2, pay: [55, 95], advice: ['THREE', 'FOUR'] },
  ferry: { foes: 2, pay: [65, 95, 125], advice: ['THREE', 'FOUR', 'TWO_COMPANIES'] },
  oats: { foes: 2, pay: [55, 85, 115], advice: ['THREE', 'FOUR', 'FOUR_ARMORED'] },
  pack: { foes: 3, pay: [55, 75, 95, 115], advice: ['THREE', 'THREE', 'FOUR', 'FOUR'] },
  burial: { foes: 3, pay: [85, 115, 145], advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES'] },
  'night-fold': { foes: 3, pay: [55, 75], advice: ['THREE', 'FOUR'] },
  hives: { foes: 1, pay: [80], advice: ['FOUR'] },
  stray: { foes: 2, pay: [35, 55], advice: ['TWO', 'THREE'] },
  mill: { foes: 2, pay: [80, 135, 230], advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'] },
  bridge: { foes: 2, pay: [65, 95, 135], advice: ['TWO', 'FOUR', 'FOUR_ARMORED'] },
  redoubt: { foes: 2, pay: [75, 105, 145], advice: ['THREE', 'FOUR', 'TWO_COMPANIES'] },
  ruin: { foes: 3, pay: [100, 130, 170], advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES'] },
  graves: { foes: 4, pay: [90, 110, 130], advice: ['THREE', 'FOUR', 'FOUR'] },
  tollhouse: {
    foes: 2,
    pay: [130, 185, 280],
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'],
  },
  'clay-bank': {
    foes: 3,
    pay: [140, 175, 210],
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'],
  },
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
    const raised = huntProfile(`${id}.2`)!;
    expect(raised).toEqual({
      ...hunt,
      instanceId: `${id}.2`,
      walletId: `${hunt.walletId}.2`,
      proofId: `${hunt.proofId}.2`,
      rewardQ: `${2 * spec.pay[lair.step - 1]!}000000`,
      genesisWalletQ: raised.rewardQ,
    });
    expect(lairAdvice(lair)).toBe(spec.advice[lair.step - 1]);
    expect(lairGrows(lair)).toBe(lair.step < spec.pay.length);
    expect(hunt.nightOnly).toBe(['night-fold', 'graves', 'clay-bank'].includes(lair.place));

    // A loot ID embeds the foe ID twice and the world ID once, in 256 characters. The painted
    // world has a shorter ID than the worlds named by a UUID.
    const foes = hunt.hostiles.map(({ entityId }) => entityId);
    const room = WILD_LAIR_PLACE_IDS.includes(lair.place) ? 57 : 51;
    expect(new Set(foes).size).toBe(foes.length);
    for (const foe of foes) expect(foe.length).toBeLessThanOrEqual(room);
  });

  it.each(steps)('gives everyone at step $step of $place a place to stand', (lair) => {
    const hunt = huntProfile(lairInstanceId(lair))!;
    // Survivors of a lost battle need their own positions for the next company.
    const lines = [
      { allies: hunt.alliedSlots, foes: hunt.hostiles.map(({ position }) => position) },
      { allies: hunt.repeatAlliedSlots ?? hunt.alliedSlots, foes: hunt.repeatHostileSlots ?? [] },
    ];
    for (const { allies, foes } of lines) {
      const taken = [...allies, ...hunt.combatMap.blocked, ...foes].map(hexKey);
      expect(new Set(taken).size).toBe(taken.length);
      expect(areBattleSpawnsConnected(hunt.combatMap, [...allies, ...foes])).toBe(true);
    }
    if (hunt.repeatHostileSlots)
      expect(hunt.repeatHostileSlots.length).toBeGreaterThanOrEqual(hunt.hostiles.length);
  });

  it('brings the better bandits last near the villages, and only to three places', () => {
    const kinds = (id: string) => huntProfile(id)!.hostiles.map(foeKind);
    expect(kinds('ci.m1.lair-gate.1.2')).toEqual(['raider-weapon', 'bow', 'veteran']);
    expect(kinds('ci.m1.lair-landing.1.3')).toEqual([
      'raider-weapon',
      'raider-weapon',
      'great-weapon',
      'veteran',
    ]);
    expect(kinds('ci.m1.lair-mill.1.3')).toEqual([
      'deserter',
      'raider-weapon',
      'deserter-archer',
      'captain',
    ]);
    const others = steps.filter(
      ({ place }) =>
        !['gate', 'landing', 'mill'].includes(place) && !WILD_LAIR_PLACE_IDS.includes(place),
    );
    for (const lair of others)
      expect(huntProfile(lairInstanceId(lair))!.hostiles.some(({ role }) => role)).toBe(false);
  });

  it('holds at the far places the foes of the specification', () => {
    const foes = Object.fromEntries(
      WILD_LAIR_PLACE_IDS.map((place) => [
        place,
        huntProfile(`ci.m1.lair-${place}.1.3`)!.hostiles.map(foeKind).join(' '),
      ]),
    );
    expect(foes).toEqual({
      bridge: 'raider-weapon bow raider-weapon great-weapon',
      redoubt: 'veteran raider-weapon bow veteran',
      ruin: 'raider-weapon raider-weapon raider-weapon bow great-weapon',
      graves: Array(6).fill('wolf-fangs').join(' '),
      tollhouse: 'deserter deserter-archer deserter captain',
      'clay-bank': Array(5).fill('bare-bones').join(' '),
    });
  });

  it.each(WILD_LAIR_PLACE_IDS)('leads the road of %s from its payer to an atlas place', (place) => {
    const { issuerLocation, objectiveLocation } = huntProfile(`ci.m1.lair-${place}.1.1`)!;
    const siteOf = ({ siteId, areaId }: typeof issuerLocation) =>
      PAINTED_ATLAS_SITES.find((site) => site.siteId === siteId && site.areaId === areaId)!;
    const road = wildLairRoad(place)!;
    expect(road[0]).toEqual(siteOf(issuerLocation).anchorFp);
    expect(road.at(-1)).toEqual(siteOf(objectiveLocation).anchorFp);
  });

  it('gives the captain of the tollhouse a named item in every world', () => {
    const named = (place: LairPlaceId) =>
      Array.from({ length: 60 }, (_, day) => {
        const captain = huntProfile(`ci.m1.lair-${place}.${day}.3`)!.hostiles[3]!;
        return foeGear('world.porechye.atlas-v1', captain)!.filter((item) => item.named).length;
      });
    expect(new Set(named('tollhouse'))).toEqual(new Set([1]));
    expect(new Set(named('mill'))).toEqual(new Set([0, 1]));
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

  it('leaves for a raid after two whole days at the last step, except from the easy places', () => {
    const raidDays = new Map(
      LAIR_PLACE_IDS.map((place) => [place, lairRaidDay({ place, birthDay: 10, step: 1 })]),
    );
    expect(raidDays.get('gate')).toBe(13);
    expect(raidDays.get('landing')).toBe(14);
    expect(raidDays.get('pack')).toBe(15);
    expect(raidDays.get('tollhouse')).toBe(14);
    expect([...raidDays].filter(([, day]) => day === undefined).map(([place]) => place)).toEqual([
      'fold',
      'meadow',
    ]);
    for (const [place, day] of raidDays) {
      if (day === undefined) continue;
      const steps = [day - 3, day - 2, day - 1].map((today) =>
        lairGrows(lairOnDay({ place, birthDay: 10, step: 1 }, today)),
      );
      expect(steps).toEqual([true, false, false]);
    }
  });

  it('leaves the living alone when the dead lie down again', () => {
    const robs = (place: LairPlaceId) => lairRobs({ place, birthDay: 10, step: 1 });
    expect(LAIR_PLACE_IDS.filter((place) => !robs(place))).toEqual(['clay-bank']);
    expect(lairRaidDay({ place: 'clay-bank', birthDay: 10, step: 1 })).toBe(14);
  });

  it('lets one raid a day succeed, against the settlement with the longest peace', () => {
    const raid = (siteId: string, day: number) => ({ siteId, day });
    const [gat, brod, late, again] = [
      raid('gat', 4),
      raid('brod', 4),
      raid('gat', 5),
      raid('brod', 5),
    ];
    expect(successfulRaids([late, again, gat, brod], [raid('gat', 1)])).toEqual(
      new Set([brod, late]),
    );
    // Nobody is robbed on a day on which another band has already come home with loot.
    expect(successfulRaids([gat], [raid('brod', 4)])).toEqual(new Set());
    expect(successfulRaids([], [raid('brod', 4)])).toEqual(new Set());
  });

  it('opens one lair for each active company, from six to nine', () => {
    expect([0, 6, 7, 9, 40].map(lairCount)).toEqual([6, 6, 7, 9, 9]);
    expect([0, 5, 6, 40].map(wildLairCount)).toEqual([2, 2, 3, 3]);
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
      'woodland-village-caller',
      'local-warning-keeper',
      'local-warning-keeper',
      'northern-grain-hauler',
      'northern-grain-hauler',
      'woodland-village-caller',
      'city-watch-contact',
      'woodland-village-caller',
      'northern-grain-hauler',
      'woodland-village-caller',
      'local-warning-keeper',
      'city-watch-contact',
      'northern-grain-hauler',
    ]);
  });

  it.each([
    'ci.m1.lair-ferry.12.4',
    'ci.m1.lair-ferry.12.0',
    'ci.m1.lair-ferry.012.1',
    'ci.m1.lair-ferry.12.1.1',
    'ci.m1.lair-ferry.12.1.2.2',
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
      LAIR_PLACE_IDS.filter((place) => !WILD_LAIR_PLACE_IDS.includes(place)).map((place) => [
        place,
        undefined,
      ]),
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
    expect(open(5, 4)).toEqual(['meadow', 'oats']);
    board.set('landing', 5);
    expect(open(5, 6)).toEqual(['pack']);
    board.set('oats', 7);
    expect(open(6, 8)).toEqual(['burial', 'night-fold']);
    board.set('fold', 9);
    // An easy place opens even when the board is full.
    expect(open(5, 10)).toEqual(['fold']);
    expect(open(9, 10)).toEqual(['hives', 'stray', 'mill']);
    expect(open(11, 10)).toEqual(['gate', 'landing']);
  });

  it('lets the far places take turns among themselves', () => {
    const board = new Map<LairPlaceId, number | 'STANDING' | undefined>(
      WILD_LAIR_PLACE_IDS.map((place) => [place, undefined]),
    );
    expect(lairPlacesDue(board, 2, 0)).toEqual(['bridge', 'redoubt']);
    board.set('bridge', 4);
    board.set('redoubt', 'STANDING');
    expect(lairPlacesDue(board, 2, 4)).toEqual([]);
    expect(lairPlacesDue(board, 2, 5)).toEqual(['ruin']);
    board.set('ruin', 6);
    board.set('graves', 'STANDING').set('tollhouse', 5);
    expect(lairPlacesDue(board, 3, 7)).toEqual(['clay-bank']);
    board.set('clay-bank', 'STANDING');
    expect(lairPlacesDue(board, 4, 7)).toEqual(['bridge']);
  });
});
