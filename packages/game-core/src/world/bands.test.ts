import { describe, expect, it } from 'vitest';

import { hexKey } from '../combat/hex.js';
import { areBattleSpawnsConnected } from '../combat/map-connectivity.js';
import {
  bandAdvice,
  BAND_IDS,
  bandHunt,
  bandInstanceId,
  bandLairPlaces,
  readBand,
  type Band,
  type BandGround,
} from './band-hunts.js';
import {
  advanceBandChase,
  BAND_RULES,
  bandDistanceFp,
  bandEscapeTruceMs,
  bandGroundAt,
  bandNoticeFp,
  bandNotices,
  bandPatrolAt,
  bandReturnAt,
  bandSettlements,
  beginBandChase,
  compileBandPatrol,
  compileBandReturn,
  isBandAbroad,
  isBandSafeGround,
  type BandChase,
  type BandChaseResult,
} from './bands.js';
import {
  buildNavigationField,
  compileMovementPlan,
  findTravelPath,
  positionAt,
  type PointFp,
  type PointMicroFp,
} from './continuous-movement.js';
import { foeKind } from './bandits.js';
import { huntProfile, isHuntProfileId } from './lairs.js';
import { PAINTED_ATLAS_REGION, PAINTED_ATLAS_SITES } from './painted-atlas/region.js';
import { createWorldSightField, type WorldSightConditions } from './world-observation.js';

const navigation = buildNavigationField(PAINTED_ATLAS_REGION);
const country = { navigation, sight: createWorldSightField(navigation) };
const patrol = compileBandPatrol(country, 'south-road');
const day: WorldSightConditions = { time: 'day', weather: 'clear' };

const micro = ({ xFp, zFp }: PointFp): PointMicroFp => ({
  xMicroFp: String(xFp * 65_536),
  zMicroFp: String(zFp * 65_536),
});
/** Points of the southern road from the fork below Kamenny Brod to Tikhaya Gat. */
const fork = { xFp: 1460, zFp: -378 };
const bend = { xFp: 1631, zFp: -707 };
const home = { xFp: 1911, zFp: -917 };
const village = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'tikhaya-gat')!.anchorFp;

function walking(from: PointFp, to: PointFp, startedAtMs: string) {
  const plan = compileMovementPlan({
    field: navigation,
    path: findTravelPath(navigation, from, to)!,
    startedAtMs,
    movementEpoch: '1',
    planId: 'company',
  });
  return (ms: string) => positionAt(plan, ms);
}

/** The point on the road this many units before `to`, coming from `from`. */
function pointAt(from: PointFp, to: PointFp, distance: number): PointFp {
  const at = walking(from, to, '0');
  for (let ms = 0; ; ms += 100)
    if (bandDistanceFp(at(String(ms)), micro(to)) <= distance) {
      const { xMicroFp, zMicroFp } = at(String(ms));
      return {
        xFp: Math.round(Number(xMicroFp) / 65_536),
        zFp: Math.round(Number(zMicroFp) / 65_536),
      };
    }
}

interface Chased {
  readonly from: PointFp;
  readonly companyAt: (ms: string) => PointMicroFp;
  readonly toMs: string;
  readonly start?: Partial<BandChase>;
  readonly conditions?: WorldSightConditions;
}

/** The chase from second 1 on, worked out by a server that wakes up every `tickMs`. */
function chase({ from, companyAt, toMs, start, conditions = day }: Chased, tickMs = 1000) {
  let result: BandChaseResult = {
    kind: 'ONGOING',
    chase: { ...beginBandChase(micro(from), companyAt('1000'), '1000'), ...start },
  };
  for (let ms = Number(result.chase.atMs); result.kind === 'ONGOING' && ms < Number(toMs);) {
    ms = Math.min(ms + tickMs, Number(toMs));
    result = advanceBandChase({
      country,
      patrol,
      chase: result.chase,
      toMs: String(ms),
      companyAt,
      conditionsAt: () => conditions,
    });
  }
  return result;
}

/** Every place where the band stands on its round, 4 seconds apart. */
function roundOf(bandId: Band['bandId']) {
  const round = compileBandPatrol(country, bandId);
  return Array.from(
    { length: Math.ceil(round.shift.periodMs / 4000) },
    (_, step) => bandPatrolAt(round, step * 4000).point,
  );
}

describe('band patrol', () => {
  it('keeps 160 units from every settlement on its whole round', () => {
    expect(bandSettlements(country).map(({ siteId }) => siteId)).toHaveLength(4);
    for (const bandId of BAND_IDS)
      for (const point of roundOf(bandId)) expect(isBandSafeGround(country, point)).toBe(false);
  });

  it('has a road of its own, and no other band notices a company there', () => {
    const rounds = BAND_IDS.map(roundOf);
    for (const [index, round] of rounds.entries())
      for (const other of rounds.slice(index + 1))
        for (const point of round)
          expect(Math.min(...other.map((far) => bandDistanceFp(point, far)))).toBeGreaterThan(
            BAND_RULES.noticeFp.day,
          );
  });

  it('keeps the pack in its wood, and at home by day', () => {
    for (const point of roundOf('grey-pack')) expect(bandGroundAt(country, point)).toBe('WOOD');
    expect(isBandAbroad('grey-pack', 'day')).toBe(false);
    expect(isBandAbroad('grey-pack', 'night')).toBe(true);
    expect(isBandAbroad('river-road', 'day')).toBe(true);
  });

  it('is a matter of world time alone', () => {
    const again = compileBandPatrol(country, 'south-road');
    for (const ms of [0, 100_000, 7 * patrol.shift.periodMs + 123_456])
      expect(bandPatrolAt(again, ms)).toEqual(bandPatrolAt(patrol, ms % patrol.shift.periodMs));
  });
});

describe('notice', () => {
  const seenFrom = (distance: number, conditions = day) =>
    bandNotices(country, micro(home), micro(pointAt(fork, home, distance)), conditions);

  it('comes at 420 units by day and at 250 by night', () => {
    expect(seenFrom(440)).toBe(false);
    expect(seenFrom(400)).toBe(true);
    const night: WorldSightConditions = { time: 'night', weather: 'clear' };
    expect(seenFrom(270, night)).toBe(false);
    expect(seenFrom(235, night)).toBe(true);
  });

  it('comes from farther away for a parcel, but wolves do not want it', () => {
    const { cargo, noticeFp } = BAND_RULES;
    expect(bandNoticeFp('south-road', 'day', true)).toBe(cargo.noticeFp.day);
    expect(bandNoticeFp('south-road', 'night', false)).toBe(noticeFp.night);
    expect(bandNoticeFp('grey-pack', 'night', true)).toBe(noticeFp.night);
    const loaded = micro(pointAt(fork, home, 560));
    expect(bandNotices(country, micro(home), loaded, day)).toBe(false);
    expect(bandNotices(country, micro(home), loaded, day, cargo.noticeFp.day)).toBe(true);
    // A company sees 1,088 units by day, so it still sees the band first.
    expect(cargo.noticeFp.day).toBeLessThan(1088);
  });

  it('never reaches a company at the edge of a village', () => {
    const edge = pointAt(home, village, 150);
    expect(bandDistanceFp(micro(home), micro(edge))).toBeLessThan(BAND_RULES.noticeFp.day);
    expect(bandNotices(country, micro(home), micro(edge), day)).toBe(false);
  });
});

describe('chase', () => {
  it('meets a company that walks on, and gives the same point whatever the rhythm of ticks', () => {
    const companyAt = walking(fork, home, '1000');
    const whole = chase({ from: bend, companyAt, toMs: '61000' });
    expect(whole).toMatchObject({ kind: 'CONTACT' });
    if (whole.kind !== 'CONTACT') return;
    expect(whole.companyPoint).toEqual(companyAt(whole.atMs));
    expect(bandDistanceFp(whole.point, whole.companyPoint)).toBeLessThanOrEqual(
      BAND_RULES.contactFp,
    );
    // Two servers may wake up every 700 ms and every 3 s. Both have to find the same meeting.
    for (const tickMs of [700, 3000])
      expect(chase({ from: bend, companyAt, toMs: '61000' }, tickMs)).toEqual(whole);
  });

  it('closes 15% of the pace on a company that runs down the same road', () => {
    const companyAt = walking(pointAt(home, fork, 500), fork, '1000');
    const from = pointAt(home, fork, 560);
    const before = bandDistanceFp(micro(from), companyAt('1000'));
    const result = chase({ from, companyAt, toMs: '31000' });
    if (result.kind !== 'ONGOING') throw new Error(result.kind);
    const gained = before - bandDistanceFp(result.chase.point, companyAt('31000'));
    // 30 seconds at four units a second.
    expect(gained).toBeGreaterThan(0.13 * 30 * 4);
    expect(gained).toBeLessThan(0.17 * 30 * 4);
  });

  const standing = (point: PointFp) => () => micro(point);
  it('ends beyond 600 units, at a village, and far from home', () => {
    expect(
      chase({ from: home, companyAt: standing(pointAt(fork, home, 620)), toMs: '2000' }),
    ).toMatchObject({ kind: 'ENDED', reason: 'TOO_FAR' });
    expect(
      chase({ from: home, companyAt: standing(pointAt(fork, home, 580)), toMs: '2000' }).kind,
    ).toBe('ONGOING');
    expect(
      chase({ from: home, companyAt: standing(pointAt(home, village, 155)), toMs: '2000' }),
    ).toMatchObject({ kind: 'ENDED', reason: 'SETTLEMENT' });
    const north = { xFp: 1337, zFp: 1285 };
    expect(
      chase({ from: north, companyAt: standing({ xFp: 1232, zFp: 1000 }), toMs: '2000' }),
    ).toMatchObject({ kind: 'ENDED', reason: 'FAR_FROM_HOME' });
  });

  it('ends after two minutes and after 20 seconds without sight', () => {
    const companyAt = standing(pointAt(fork, home, 500));
    expect(
      chase({
        from: home,
        companyAt,
        toMs: '122000',
        start: { atMs: '120000', seenAtMs: '120000' },
      }),
    ).toMatchObject({ kind: 'ENDED', reason: 'TIRED', atMs: '121000' });
    // In night fog nobody sees 500 units.
    const conditions: WorldSightConditions = { time: 'night', weather: 'fog' };
    const start = { seenPoint: micro(home) };
    expect(chase({ from: home, companyAt, toMs: '20000', conditions, start }).kind).toBe('ONGOING');
    expect(chase({ from: home, companyAt, toMs: '21000', conditions, start })).toMatchObject({
      kind: 'ENDED',
      reason: 'OUT_OF_SIGHT',
      atMs: '21000',
    });
  });

  it('for a parcel ends after three minutes and beyond 900 units', () => {
    const after = (distance: number, atMs: string, loaded: boolean) =>
      advanceBandChase({
        country,
        patrol,
        chase: {
          ...beginBandChase(micro(home), micro(home), '1000'),
          atMs,
          seenAtMs: atMs,
        },
        toMs: String(Number(atMs) + 1000),
        companyAt: standing(pointAt(fork, home, distance)),
        conditionsAt: () => day,
        loaded,
      });
    expect(after(580, '150000', false)).toMatchObject({ kind: 'ENDED', reason: 'TIRED' });
    expect(after(580, '150000', true).kind).toBe('ONGOING');
    expect(after(580, '180000', true)).toMatchObject({ kind: 'ENDED', reason: 'TIRED' });
    expect(after(700, '2000', false)).toMatchObject({ kind: 'ENDED', reason: 'TOO_FAR' });
    expect(after(700, '2000', true).kind).toBe('ONGOING');
    expect(bandEscapeTruceMs('south-road', true)).toBe(BAND_RULES.cargo.escapeTruceMs);
    expect(bandEscapeTruceMs('grey-pack', true)).toBe(BAND_RULES.truceMs.ESCAPE);
  });

  it('of a pack ends after one minute', () => {
    const pack = compileBandPatrol(country, 'grey-pack');
    const chasing = (atMs: string) =>
      advanceBandChase({
        country,
        patrol: pack,
        chase: {
          ...beginBandChase(micro(pack.home), micro(pack.home), '1000'),
          atMs,
          seenAtMs: atMs,
        },
        toMs: String(Number(atMs) + 1000),
        companyAt: standing({ xFp: pack.home.xFp + 100, zFp: pack.home.zFp }),
        conditionsAt: () => day,
      });
    expect(chasing('59000').kind).toBe('ONGOING');
    expect(chasing('60000')).toMatchObject({ kind: 'ENDED', reason: 'TIRED' });
  });

  it('catches nobody for the time a server was down', () => {
    const companyAt = standing(pointAt(fork, home, 200));
    expect(chase({ from: home, companyAt, toMs: '61000' }).kind).toBe('CONTACT');
    expect(chase({ from: home, companyAt, toMs: '61000' }, 60_000)).toMatchObject({
      kind: 'ONGOING',
      chase: { atMs: '61000', point: micro(home), startedAtMs: '1000', seenAtMs: '61000' },
    });
  });
});

describe('return', () => {
  it('walks home and waits there for the next round', () => {
    const epochMs = '5000';
    const back = compileBandReturn(country, patrol, micro(fork), '400000', epochMs);
    expect(bandReturnAt(back, '400000')).toEqual({ point: micro(fork), state: 'MOVING' });
    const arrival = back.plan!.arrivesAtMs;
    expect(bandReturnAt(back, arrival)).toEqual({ point: micro(home), state: 'IDLE' });
    expect(Number(back.resumesAtMs)).toBeGreaterThanOrEqual(Number(arrival));
    expect(bandPatrolAt(patrol, Number(back.resumesAtMs) - Number(epochMs))).toEqual({
      point: micro(home),
      state: 'MOVING',
    });
  });
});

const DAY = 9_999_999;
const band = { bandId: 'south-road', day: DAY } as const;
const ALL_BANDS: readonly Band[] = BAND_IDS.flatMap((bandId): Band[] =>
  bandLairPlaces(bandId).length
    ? bandLairPlaces(bandId).map((place) => ({ bandId, place, day: DAY }))
    : [{ bandId, day: DAY }],
);

describe('band as a hunt', () => {
  it('is rebuilt from its ID, pays nothing and has nobody waiting at a place', () => {
    const id = bandInstanceId(band);
    expect(readBand(id)).toEqual(band);
    expect(readBand(`${id}.1`)).toBeUndefined();
    expect(readBand('ci.m1.band-constructor.1')).toBeUndefined();
    const hunt = huntProfile(id)!;
    expect(hunt).toEqual(bandHunt(band));
    expect(isHuntProfileId(hunt.profileId)).toBe(true);
    expect(hunt).toMatchObject({ roaming: true, rewardQ: '0', genesisWalletQ: '0' });
    expect(hunt.hostiles.map(({ weaponItemId }) => weaponItemId)).toEqual([
      'raider-weapon',
      'raider-weapon',
    ]);
  });

  // From the table in SANDBOX-DEPTH.md, section 6.
  it.each([
    ['south-road', 'TWO', ['raider-weapon', 'raider-weapon']],
    ['wood-road', 'TWO', ['raider-weapon', 'bow']],
    ['mill-road', 'THREE', ['deserter', 'raider-weapon']],
    ['river-road', 'FOUR', ['raider-weapon', 'raider-weapon', 'bow']],
    ['grey-pack', 'THREE', ['wolf-fangs', 'wolf-fangs', 'wolf-fangs']],
  ] as const)('sends the same foes to %s as those measured for the advice', (id, advice, foes) => {
    const each = ALL_BANDS.find(({ bandId }) => bandId === id)!;
    expect(bandAdvice(id)).toBe(advice);
    expect(huntProfile(bandInstanceId(each))!.hostiles.map(foeKind)).toEqual(foes);
  });

  it('names the lair that sent it, and only a lair that can', () => {
    for (const each of ALL_BANDS) {
      const id = bandInstanceId(each);
      expect(readBand(id)).toEqual(each);
      const { hostiles } = huntProfile(id)!;
      expect(new Set(hostiles.map(({ entityId }) => entityId)).size).toBe(hostiles.length);
      // The world keeps names of up to 57 characters for the gear of a foe.
      for (const { entityId } of hostiles) expect(entityId.length).toBeLessThanOrEqual(57);
    }
    for (const id of ['wood-road.1', 'wood-road.mill.1', 'south-road.gate.1', 'wood-road..1'])
      expect(readBand(`ci.m1.band-${id}`)).toBeUndefined();
  });

  it.each<BandGround>(['ROAD', 'WOOD', 'BANK'])('gives everyone a level start on %s', (ground) => {
    for (const each of ALL_BANDS) {
      const { alliedSlots, combatMap, hostiles, hostileSlots } = bandHunt(each, ground);
      expect(hostileSlots).toHaveLength(hostiles.length);
      const taken = [...alliedSlots, ...combatMap.blocked, ...hostileSlots!].map(hexKey);
      expect(new Set(taken).size).toBe(taken.length);
      expect(areBattleSpawnsConnected(combatMap, [...alliedSlots, ...hostileSlots!])).toBe(true);
      for (const slot of hostileSlots!)
        expect(combatMap.tiles!.find((tile) => hexKey(tile) === hexKey(slot))).toMatchObject({
          height: 0,
          terrain: 'plain',
        });
    }
  });

  it('takes the field from the ground under the meeting point', () => {
    expect(bandGroundAt(country, micro(bend))).toBe('ROAD');
    const grounds = new Set<BandGround>();
    for (let x = -8; x <= 8; x += 1)
      for (let z = -8; z <= 8; z += 1)
        grounds.add(
          bandGroundAt(country, micro({ xFp: bend.xFp + x * 100, zFp: bend.zFp + z * 100 })),
        );
    expect([...grounds].toSorted()).toEqual(['BANK', 'ROAD', 'WOOD']);
  });
});
