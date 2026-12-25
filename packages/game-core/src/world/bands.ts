import type { BandGround, BandId } from './band-hunts.js';
import {
  compileMovementPlan,
  continuousSurfaceAt,
  findTravelPath,
  MICRO_FP_PER_FP,
  positionAt,
  type ContinuousMovementPlan,
  type NavigationField,
  type PointFp,
  type PointMicroFp,
} from './continuous-movement.js';
import {
  compileRoadShift,
  roadShiftAt,
  roadStation,
  type RoadShift,
} from './painted-atlas/road-watch.js';
import { SEROE_PORECHYE } from './region.js';
import {
  canObserveWorldPoint,
  type WorldSightConditions,
  type WorldSightField,
} from './world-observation.js';

/**
 * Every number of the chase, provisional and shared by all bands. A map unit is about 45
 * centimetres, and a company walks four of them a second on a road.
 */
export const BAND_RULES = Object.freeze({
  /** How near a company comes before the band makes it out. */
  noticeFp: Object.freeze({ day: 420, night: 250 }),
  contactFp: 12,
  /** Neither patrol nor chase comes nearer to a village. */
  settlementFp: 160,
  breakOffFp: 600,
  homeFp: 1200,
  outOfSightMs: 20_000,
  chaseMs: Object.freeze({ people: 120_000, beasts: 60_000 }),
  /** Of the company's own pace on the same ground. */
  pacePermille: 1150,
  /** The chase is worked out in these steps of world time, whatever the server's rhythm. */
  stepMs: 1000,
  /** A longer silence means that the server was down. The band stood still meanwhile. */
  downtimeMs: 10_000,
  truceMs: Object.freeze({
    WIN: 300_000,
    ESCAPE: 300_000,
    RETREAT: 600_000,
    REFUSED: 300_000,
    /** For a player who has just come into the game: time to look around. */
    RETURN: 60_000,
  }),
  /** Nobody gets that minute again sooner than this after the last one. */
  returnPauseMs: 240_000,
  /** People go after a parcel from farther away, for longer, and soon try again. */
  cargo: Object.freeze({
    noticeFp: Object.freeze({ day: 600, night: 350 }),
    breakOffFp: 900,
    chaseMs: 180_000,
    escapeTruceMs: 60_000,
  }),
});

export type BandTruceReason = keyof typeof BAND_RULES.truceMs;

/** A turn of a painted road, or a point of its own. */
type RoundEnd = readonly [shapeId: string, index: 0 | 1] | PointFp;

interface Round {
  readonly home: RoundEnd;
  readonly lookout: RoundEnd;
  /** Beasts lie in their lair by day and do not run after people for long. */
  readonly nocturnal?: true;
}

const ROUNDS: Readonly<Record<BandId, Round>> = {
  // From the bend before Tikhaya Gat up to the fork below Kamenny Brod.
  'south-road': {
    home: ['center-trunk-south-junction-3', 1],
    lookout: ['center-trunk-south-junction-0', 0],
  },
  // The open middle of the road between Bereznyak and Severny Dvor.
  'wood-road': {
    home: ['center-north-villages-2', 0],
    lookout: ['center-north-villages-2', 1],
  },
  // From the last bend before the old mill, past the mass graves, towards the bridge.
  'mill-road': { home: ['center-mill-path-2', 0], lookout: { xFp: 1050, zFp: -240 } },
  // The field road from the southern wood to the southern road, west of Tikhaya Gat.
  'river-road': {
    home: ['center-south-field-link-9', 0],
    lookout: ['center-south-field-link-14', 1],
  },
  // The wood south of the old mill, up to its edge at the trail from the guard bridge.
  'grey-pack': {
    home: { xFp: -150, zFp: -900 },
    lookout: { xFp: -400, zFp: -720 },
    nocturnal: true,
  },
};
const PATROL_PAUSE_MS = 75_000;

/** Wolves do not care what a wagon carries. */
const wantsCargo = (bandId: BandId, loaded: boolean) => loaded && !ROUNDS[bandId].nocturnal;

/** How near this band lets a company come before it goes after it. */
export const bandNoticeFp = (
  bandId: BandId,
  time: WorldSightConditions['time'],
  loaded: boolean,
): number => (wantsCargo(bandId, loaded) ? BAND_RULES.cargo : BAND_RULES).noticeFp[time];

/** How long nobody touches a company that got away from this band. */
export const bandEscapeTruceMs = (bandId: BandId, loaded: boolean): number =>
  wantsCargo(bandId, loaded) ? BAND_RULES.cargo.escapeTruceMs : BAND_RULES.truceMs.ESCAPE;

/** Does this band walk at this time? By day a pack is in its lair, unless it is after somebody. */
export const isBandAbroad = (bandId: BandId, time: WorldSightConditions['time']) =>
  !ROUNDS[bandId].nocturnal || time === 'night';

/** Immutable map data that every step of a chase needs. */
export interface BandCountry {
  readonly navigation: NavigationField;
  readonly sight: WorldSightField;
}

export interface BandPatrol {
  readonly bandId: BandId;
  readonly home: PointFp;
  readonly shift: RoadShift;
}

export function compileBandPatrol({ navigation }: BandCountry, bandId: BandId): BandPatrol {
  const point = (end: RoundEnd) => ('xFp' in end ? end : roadStation(navigation, ...end));
  const home = point(ROUNDS[bandId].home);
  const lookout = point(ROUNDS[bandId].lookout);
  return {
    bandId,
    home,
    shift: compileRoadShift(navigation, `band-${bandId}-v1`, home, lookout, PATROL_PAUSE_MS),
  };
}

export const bandPatrolAt = ({ shift }: BandPatrol, elapsedMs: number) =>
  roadShiftAt(shift, elapsedMs);

const toFp = (point: PointMicroFp): PointFp => ({
  xFp: Number(point.xMicroFp) / MICRO_FP_PER_FP,
  zFp: Number(point.zMicroFp) / MICRO_FP_PER_FP,
});
const distanceFp = (left: PointFp, right: PointFp) =>
  Math.hypot(left.xFp - right.xFp, left.zFp - right.zFp);

export const bandDistanceFp = (left: PointMicroFp, right: PointMicroFp): number =>
  distanceFp(toFp(left), toFp(right));

const SETTLEMENT_IDS = new Set(
  SEROE_PORECHYE.sites.filter(({ kind }) => kind !== 'LANDMARK').map(({ siteId }) => siteId),
);

/**
 * The villages and the town, which a band does not even come near. Bands do pass the mill and
 * the ruins, but there too a company that has stopped is inside the place and out of reach.
 */
export const bandSettlements = ({ navigation }: BandCountry) =>
  navigation.region.sites.filter(({ siteId }) => SETTLEMENT_IDS.has(siteId));

/** The road at a village is safe as well as the village itself. */
export const isBandSafeGround = (country: BandCountry, point: PointMicroFp): boolean =>
  bandSettlements(country).some(
    ({ anchorFp }) => distanceFp(anchorFp, toFp(point)) <= BAND_RULES.settlementFp,
  );

/** The band makes out a company that is near enough and stands in its line of sight. */
export function bandNotices(
  country: BandCountry,
  band: PointMicroFp,
  company: PointMicroFp,
  conditions: WorldSightConditions,
  noticeFp: number = BAND_RULES.noticeFp[conditions.time],
): boolean {
  return (
    bandDistanceFp(band, company) <= noticeFp &&
    !isBandSafeGround(country, company) &&
    canObserveWorldPoint(country.sight, toFp(band), toFp(company), conditions)
  );
}

export interface BandChase {
  readonly startedAtMs: string;
  /** World time this chase has been worked out to. */
  readonly atMs: string;
  readonly point: PointMicroFp;
  /** When and where the band last saw the company. Out of sight, it runs to that place. */
  readonly seenAtMs: string;
  readonly seenPoint: PointMicroFp;
}

export const beginBandChase = (
  point: PointMicroFp,
  company: PointMicroFp,
  atMs: string,
): BandChase => ({ startedAtMs: atMs, atMs, point, seenAtMs: atMs, seenPoint: company });

export type BandChaseEnd = 'SETTLEMENT' | 'TOO_FAR' | 'OUT_OF_SIGHT' | 'TIRED' | 'FAR_FROM_HOME';

export type BandChaseResult =
  | { readonly kind: 'ONGOING'; readonly chase: BandChase }
  | {
      readonly kind: 'CONTACT';
      readonly atMs: string;
      readonly point: PointMicroFp;
      readonly companyPoint: PointMicroFp;
    }
  | {
      readonly kind: 'ENDED';
      readonly reason: BandChaseEnd;
      readonly atMs: string;
      readonly point: PointMicroFp;
    };

/** The way to walk, or nothing when both points touch or no way leads there. */
function walk(
  navigation: NavigationField,
  from: PointMicroFp,
  to: PointFp,
  startedAtMs: string,
  planId: string,
): ContinuousMovementPlan | undefined {
  const path = findTravelPath(navigation, toFp(from), to);
  if (!path || path.length < 2) return undefined;
  return compileMovementPlan({
    field: navigation,
    path,
    startedAtMs,
    movementEpoch: '1',
    planId,
  });
}

/** One step costs the band what a slightly longer step would cost the company. */
function stepTowards(navigation: NavigationField, from: PointMicroFp, to: PointMicroFp) {
  const goal = { xFp: Math.round(toFp(to).xFp), zFp: Math.round(toFp(to).zFp) };
  const plan = walk(navigation, from, goal, '0', 'band-chase');
  const paceMs = (BAND_RULES.stepMs * BAND_RULES.pacePermille) / 1000;
  return plan ? positionAt(plan, String(paceMs)) : from;
}

/**
 * Work the chase out to this moment in whole steps of world time. The result depends on the
 * steps alone, so two servers, or one after a restart, reach the same point.
 */
export function advanceBandChase(input: {
  readonly country: BandCountry;
  readonly patrol: BandPatrol;
  readonly chase: BandChase;
  readonly toMs: string;
  readonly companyAt: (ms: string) => PointMicroFp;
  readonly conditionsAt: (ms: string) => WorldSightConditions;
  /** The company carries a parcel. */
  readonly loaded?: boolean;
}): BandChaseResult {
  const { country, patrol, companyAt, conditionsAt } = input;
  const toMs = BigInt(input.toMs);
  const { breakOffFp, chaseMs } = wantsCargo(patrol.bandId, input.loaded === true)
    ? BAND_RULES.cargo
    : {
        breakOffFp: BAND_RULES.breakOffFp,
        chaseMs: BAND_RULES.chaseMs[ROUNDS[patrol.bandId].nocturnal ? 'beasts' : 'people'],
      };
  let chase = input.chase;
  // Nobody is caught for the time a server was down: the company walked on, the band did not.
  if (toMs - BigInt(chase.atMs) > BigInt(BAND_RULES.downtimeMs)) {
    const down = toMs - BigInt(chase.atMs);
    chase = {
      ...chase,
      atMs: input.toMs,
      seenAtMs: String(BigInt(chase.seenAtMs) + down),
    };
  }
  for (;;) {
    const at = BigInt(chase.atMs) + BigInt(BAND_RULES.stepMs);
    if (at > toMs) return { kind: 'ONGOING', chase };
    const atMs = String(at);
    const companyPoint = companyAt(atMs);
    const ended = (reason: BandChaseEnd, point: PointMicroFp): BandChaseResult => ({
      kind: 'ENDED',
      reason,
      atMs,
      point,
    });
    if (isBandSafeGround(country, companyPoint)) return ended('SETTLEMENT', chase.point);
    const conditions = conditionsAt(atMs);
    const sees = (from: PointMicroFp) =>
      canObserveWorldPoint(country.sight, toFp(from), toFp(companyPoint), conditions);
    const seen = sees(chase.point);
    const seenPoint = seen ? companyPoint : chase.seenPoint;
    const point = stepTowards(country.navigation, chase.point, seenPoint);
    const distance = bandDistanceFp(point, companyPoint);
    if (distance <= BAND_RULES.contactFp) return { kind: 'CONTACT', atMs, point, companyPoint };
    const seenAtMs = seen ? atMs : chase.seenAtMs;
    if (distance > breakOffFp) return ended('TOO_FAR', point);
    if (at - BigInt(seenAtMs) >= BigInt(BAND_RULES.outOfSightMs))
      return ended('OUT_OF_SIGHT', point);
    if (at - BigInt(chase.startedAtMs) >= BigInt(chaseMs)) return ended('TIRED', point);
    if (distanceFp(toFp(point), patrol.home) > BAND_RULES.homeFp)
      return ended('FAR_FROM_HOME', point);
    chase = { ...chase, atMs, point, seenAtMs, seenPoint };
  }
}

export interface BandReturn {
  readonly plan: ContinuousMovementPlan | undefined;
  readonly point: PointMicroFp;
  /** The band waits at home for its next round, so that the round stays a matter of time alone. */
  readonly resumesAtMs: string;
}

/** The way home after a chase or a battle. */
export function compileBandReturn(
  { navigation }: BandCountry,
  patrol: BandPatrol,
  from: PointMicroFp,
  sinceMs: string,
  epochMs: string,
): BandReturn {
  const plan = walk(navigation, from, patrol.home, sinceMs, `band-${patrol.bandId}.home`);
  const homeAt = BigInt(plan?.arrivesAtMs ?? sinceMs) - BigInt(epochMs);
  const period = BigInt(patrol.shift.periodMs);
  const rounds = (homeAt + period - 1n) / period;
  return { plan, point: from, resumesAtMs: String(BigInt(epochMs) + rounds * period) };
}

export function bandReturnAt({ plan, point }: BandReturn, atMs: string) {
  if (!plan) return { point, state: 'IDLE' as const };
  return {
    point: positionAt(plan, atMs),
    state: BigInt(atMs) < BigInt(plan.arrivesAtMs) ? ('MOVING' as const) : ('IDLE' as const),
  };
}

/** A road through a wood is still a road. Water and mud count as the bank. */
export function bandGroundAt({ navigation }: BandCountry, point: PointMicroFp): BandGround {
  const { terrainId, overlayId } = continuousSurfaceAt(navigation, toFp(point));
  if (overlayId === 'ford' || overlayId === 'bridge') return 'BANK';
  if (overlayId !== null) return 'ROAD';
  if (terrainId === 'forest') return 'WOOD';
  return terrainId === 'riverbank' || terrainId === 'marsh' ? 'BANK' : 'ROAD';
}
