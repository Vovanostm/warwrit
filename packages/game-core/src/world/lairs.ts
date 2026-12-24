import type { Hex } from '../combat/types.js';
import { AMBUSH_PROFILE_ID, ambushHunt, readAmbush } from './ambushes.js';
import { BAND_IDS, bandHunt, bandProfileId, readBand } from './band-hunts.js';
import {
  bandit,
  DOUBLE_PAY,
  foeEntityId,
  foesPriceCrowns,
  type PartyAdvice,
  type UnnamedFoe,
} from './bandits.js';
import { beast, type BeastKind } from './beasts.js';
import type { PointFp } from './continuous-types.js';
import { HEAVY_ORDER_PROFILE_IDS, heavyOrderProfile, readHeavyOrder } from './heavy-orders.js';
import { authoredHunt, HUNT_PROFILES, type HuntProfile } from './hunts.js';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  FIRST_HUNT_HOSTILE_GENESIS,
  FIRST_HUNT_INSTANCE_ID,
} from './population.js';

interface LairPlace {
  /** The authored hunt whose battlefield this place reuses. */
  readonly field: string;
  /** Who joins in which order. Absent when they are the foes of the authored hunt. */
  readonly foes?: readonly UnnamedFoe[];
  /** Positions of survivors for the next company, when there are more foes than in the hunt. */
  readonly repeatHostileSlots?: readonly Hex[];
  /** The authored hunt whose payer asks for this one, when it is not the same person. */
  readonly payer?: string;
  /** What proves the victory, when it is not the trophy of the authored hunt. */
  readonly proof?: string;
  /** Foes on the first day. One more comes each day until the advice runs out. */
  readonly firstFoes: number;
  readonly nightOnly: boolean;
  /** The dead keep to their graves: when their time is over they are gone and nobody is robbed. */
  readonly robsNobody?: true;
  readonly advice: readonly PartyAdvice[];
  /** Bounties fought on this very spot. An unpaid one keeps the place for itself. */
  readonly bounties: readonly string[];
  /** Absent when the place lies at a village or at the mill. */
  readonly wild?: WildPlace;
}

/** An old place far from the villages. Only the painted atlas has it. */
interface WildPlace {
  readonly location: { readonly siteId: string; readonly areaId: string };
  /** Pay for the walk, on top of the price of the foes. */
  readonly roadCrowns: bigint;
  /** The payer draws this road on the map of a company that takes the work: from his village,
   *  turn by turn, to the place. Issued maps keep it, so a released road never changes. */
  readonly road: readonly PointFp[];
}

const atlasSite = (number: string) => ({
  siteId: `porechye-atlas-site-${number}`,
  areaId: `porechye-atlas-area-${number}`,
});

const road = (...points: readonly (readonly [xFp: number, zFp: number])[]): readonly PointFp[] =>
  points.map(([xFp, zFp]) => ({ xFp, zFp }));

const [axeman] = FIRST_HUNT_HOSTILE_GENESIS;
const [riverAxeman, riverHeavy, riverArcher] = authoredHunt('ci.m1.river-camp.01')!.hostiles;
const [campAxeman, otherCampAxeman, campHeavy] = authoredHunt('ci.m1.raid-camp.01')!.hostiles;
const tollArcher = authoredHunt('ci.m1.toll-post.01')!.hostiles[1]!;

const beasts = (
  kind: BeastKind,
  ...positions: readonly (readonly [q: number, r: number])[]
): readonly UnnamedFoe[] => positions.map(([q, r]) => beast(kind, { q, r }));

/** Released numbers never change: other foes or gear come as a new place. */
const PLACES = {
  fold: {
    field: 'ci.m1.sheepfold.01',
    firstFoes: 2,
    nightOnly: false,
    advice: ['TWO', 'THREE'],
    bounties: ['ci.m1.bounty-severny-dvor.01'],
  },
  meadow: {
    field: 'ci.m1.wolf-trail.01',
    firstFoes: 2,
    nightOnly: false,
    advice: ['TWO'],
    bounties: [
      'ci.m1.bounty-bereznyak.01',
      'ci.m1.bounty-bereznyak.02',
      'ci.m1.bounty-bereznyak.03',
    ],
  },
  landing: {
    field: 'ci.m1.raid-camp.01',
    foes: [
      ...authoredHunt('ci.m1.raid-camp.01')!.hostiles,
      bandit('veteran', { q: 2, r: -3 }, 'kettle-helmet'),
    ],
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: 0 },
      { q: 1, r: 1 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['TWO', 'FOUR', 'TWO_COMPANIES'],
    bounties: [
      'ci.m1.bounty-tikhaya-gat.01',
      'ci.m1.bounty-tikhaya-gat.02',
      'ci.m1.bounty-tikhaya-gat.03',
    ],
  },
  gate: {
    field: 'ci.m1.toll-post.01',
    foes: [...authoredHunt('ci.m1.toll-post.01')!.hostiles, bandit('veteran', { q: 1, r: -2 })],
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['THREE', 'FOUR'],
    bounties: [
      'ci.m1.bounty-kamenny-brod.01',
      'ci.m1.bounty-kamenny-brod.02',
      'ci.m1.bounty-kamenny-brod.03',
    ],
  },
  ferry: {
    field: 'ci.m1.river-camp.01',
    firstFoes: 2,
    nightOnly: false,
    advice: ['THREE', 'FOUR', 'TWO_COMPANIES'],
    bounties: [],
  },
  oats: {
    field: 'ci.m1.wolf-trail.01',
    proof: 'boar-tusk-trophy',
    foes: beasts('boar', [2, 0], [2, -1], [3, -2], [2, -3]),
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['THREE', 'FOUR', 'FOUR_ARMORED'],
    bounties: [],
  },
  pack: {
    field: 'ci.m1.whose-wolves.01',
    payer: 'ci.m1.river-camp.01',
    firstFoes: 3,
    nightOnly: false,
    advice: ['THREE', 'THREE', 'FOUR', 'FOUR'],
    bounties: [],
  },
  burial: {
    field: 'ci.m1.whose-wolves.01',
    payer: 'ci.m1.river-camp.01',
    proof: 'grave-jaw-trophy',
    foes: beasts('grave-beast', [2, 0], [2, -1], [2, -2], [3, -3], [3, -2]),
    firstFoes: 3,
    nightOnly: false,
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES'],
    bounties: [],
  },
  'night-fold': {
    field: 'ci.m1.sheepfold.01',
    firstFoes: 3,
    nightOnly: true,
    advice: ['THREE', 'FOUR'],
    bounties: ['ci.m1.bounty-severny-dvor.02', 'ci.m1.bounty-severny-dvor.03'],
  },
  hives: {
    field: 'ci.m1.sheepfold.01',
    proof: 'bear-paw-trophy',
    foes: beasts('bear', [2, -1]),
    firstFoes: 1,
    nightOnly: false,
    advice: ['FOUR'],
    bounties: [],
  },
  stray: {
    field: 'ci.m1.not-one-pack.01',
    payer: 'ci.m1.wolf-trail.01',
    firstFoes: 2,
    nightOnly: false,
    advice: ['TWO', 'THREE'],
    bounties: [],
  },
  mill: {
    field: FIRST_HUNT_INSTANCE_ID,
    foes: [
      bandit('deserter', { q: 2, r: -1 }, 'mail-helmet'),
      { ...axeman!, position: { q: 2, r: 0 } },
      bandit('deserter-archer', { q: 2, r: -2 }, 'mail-helmet'),
      bandit('captain', { q: 1, r: -3 }, 'great-helmet'),
    ],
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'],
    bounties: [],
  },
  bridge: {
    field: 'ci.m1.river-camp.01',
    payer: 'ci.m1.wolf-trail.01',
    foes: [
      riverAxeman!,
      riverArcher!,
      { ...axeman!, position: { q: 1, r: 1 } },
      { ...riverHeavy!, position: { q: 2, r: 0 } },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['TWO', 'FOUR', 'FOUR_ARMORED'],
    bounties: [],
    wild: {
      location: atlasSite('06'),
      roadCrowns: 10n,
      road: road([-2005, 1022], [-1603, 707], [-1585, 249]),
    },
  },
  redoubt: {
    field: FIRST_HUNT_INSTANCE_ID,
    payer: 'ci.m1.sheepfold.01',
    foes: [
      bandit('veteran', { q: 2, r: -1 }),
      { ...axeman!, position: { q: 2, r: 0 } },
      { ...tollArcher, position: { q: 2, r: -2 } },
      bandit('veteran', { q: 1, r: -3 }),
    ],
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['THREE', 'FOUR', 'TWO_COMPANIES'],
    bounties: [],
    wild: {
      location: atlasSite('08'),
      roadCrowns: 10n,
      road: road([-238, 1145], [-833, 1075], [-1148, 1372]),
    },
  },
  ruin: {
    field: 'ci.m1.raid-camp.01',
    payer: 'ci.m1.wolf-trail.01',
    foes: [
      campAxeman!,
      otherCampAxeman!,
      { ...axeman!, position: { q: 2, r: -1 } },
      { ...tollArcher, position: { q: 2, r: -3 } },
      { ...campHeavy!, position: { q: 2, r: 0 } },
    ],
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: 0 },
      { q: 1, r: 1 },
      { q: 1, r: -2 },
    ],
    firstFoes: 3,
    nightOnly: false,
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES'],
    bounties: [],
    wild: {
      location: atlasSite('07'),
      roadCrowns: 15n,
      road: road([-2005, 1022], [-1603, 707], [-1585, 382], [-1585, 112], [-1953, 130]),
    },
  },
  graves: {
    field: 'ci.m1.whose-wolves.01',
    payer: 'ci.m1.river-camp.01',
    firstFoes: 4,
    nightOnly: true,
    advice: ['THREE', 'FOUR', 'FOUR'],
    bounties: [],
    wild: {
      location: atlasSite('09'),
      roadCrowns: 15n,
      road: road(
        [2177, -1008],
        [2163, -1036],
        [1736, -836],
        [1631, -707],
        [1460, -378],
        [1358, -84],
        [847, -343],
        [725, -388],
      ),
    },
  },
  tollhouse: {
    field: 'ci.m1.toll-post.01',
    foes: [
      bandit('deserter', { q: 1, r: 1 }),
      bandit('deserter-archer', { q: 2, r: -2 }),
      bandit('deserter', { q: 2, r: 0 }),
      bandit('captain', { q: 3, r: -2 }, 'great-helmet'),
    ],
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
      { q: 2, r: -1 },
    ],
    firstFoes: 2,
    nightOnly: false,
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'],
    bounties: [],
    wild: {
      location: atlasSite('23'),
      roadCrowns: 25n,
      road: road(
        [1250, 515],
        [1316, 534],
        [1355, 550],
        [1701, 546],
        [2226, 469],
        [2331, 431],
        [2429, 312],
        [2576, 266],
        [3913, 567],
        [4088, 917],
      ),
    },
  },
  'clay-bank': {
    field: 'ci.m1.not-one-pack.01',
    payer: 'ci.m1.sheepfold.01',
    proof: 'burial-cloth-trophy',
    foes: beasts('bones', [2, 0], [2, -1], [2, -2], [3, -2], [3, -1]),
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
    ],
    firstFoes: 3,
    nightOnly: true,
    robsNobody: true,
    advice: ['FOUR', 'FOUR_ARMORED', 'TWO_COMPANIES_ARMORED'],
    bounties: [],
    wild: {
      location: atlasSite('10'),
      roadCrowns: 40n,
      road: road([-238, 1145], [-273, 532], [-588, 270], [-903, 287]),
    },
  },
} as const satisfies Record<string, LairPlace>;

export type LairPlaceId = keyof typeof PLACES;

/** In opening order: places that never held a lair open in this order. */
export const LAIR_PLACE_IDS = Object.freeze(Object.keys(PLACES) as LairPlaceId[]);

/** One step of a danger that grows a step each campaign day while nobody touches it. */
export interface Lair {
  readonly place: LairPlaceId;
  readonly birthDay: number;
  readonly step: number;
  /** Absent for a lair that opened before the pay for fights rose. */
  readonly paysDouble?: true;
}

const placeOf = (id: LairPlaceId): LairPlace => PLACES[id];

/** Far places keep their own number of lairs and take turns among themselves. */
export const WILD_LAIR_PLACE_IDS: readonly LairPlaceId[] = Object.freeze(
  LAIR_PLACE_IDS.filter((place) => placeOf(place).wild),
);

/** The far place at this site of the atlas, if any. Other sites have authored hunts. */
export const wildLairPlaceAt = (siteId: string): LairPlaceId | undefined =>
  WILD_LAIR_PLACE_IDS.find((place) => placeOf(place).wild?.location.siteId === siteId);

/** The road that the payer of a far place shows, or undefined for a place at a village. */
export const wildLairRoad = (place: LairPlaceId) => placeOf(place).wild?.road;

export const lairProfileId = (place: LairPlaceId) => `ct.m1.lair-${place}.v1`;
export const lairInstanceId = ({ place, birthDay, step, paysDouble }: Lair) =>
  `ci.m1.lair-${place}.${birthDay}.${step}${paysDouble ? DOUBLE_PAY : ''}`;

/** 1,000 ticks are one campaign day. */
export const campaignDay = (tick: string) => Number(BigInt(tick) / 1000n);

/** One lair for each active company, so the board neither dries up nor floods. */
export const lairCount = (activeCompanies: number) => Math.min(9, Math.max(6, activeCompanies));

/** Far places stand beside that number, so a beginner's board stays as it is. */
export const wildLairCount = (activeCompanies: number) => (activeCompanies > 5 ? 3 : 2);

/** A company of two can win here, so these places never wait for their turn. */
const EASY_PLACES: ReadonlySet<LairPlaceId> = new Set(['fold', 'meadow']);

/**
 * The places that open today, so that over time every place gets its turn. `free` holds each
 * place of the group without an unpaid bounty: 'STANDING' while its lair lives, else the day that lair was
 * cleared, or undefined when it never had one. A cleared lair keeps its turn until tomorrow.
 */
export function lairPlacesDue(
  free: ReadonlyMap<LairPlaceId, number | 'STANDING' | undefined>,
  count: number,
  today: number,
): readonly LairPlaceId[] {
  const lastDay = (place: LairPlaceId) => {
    const state = free.get(place);
    return state === 'STANDING' ? today : (state ?? -1);
  };
  const closed = LAIR_PLACE_IDS.filter((place) => free.has(place) && lastDay(place) < today);
  const easy = closed.filter((place) => EASY_PLACES.has(place));
  const waiting = closed
    .filter((place) => !EASY_PLACES.has(place))
    .toSorted((left, right) => lastDay(left) - lastDay(right));
  const taken = free.size - closed.length + easy.length;
  return [...easy, ...waiting.slice(0, Math.max(0, count - taken))];
}

/** The bounties that keep this place closed until somebody is paid for them. */
export const lairBounties = (place: LairPlaceId) => placeOf(place).bounties;

export const lairAdvice = ({ place, step }: Lair) => placeOf(place).advice[step - 1]!;

export const lairGrows = ({ place, step }: Lair) => step < placeOf(place).advice.length;

/**
 * The day on which an untouched lair robs the settlement that pays for it and leaves its place
 * empty: after two whole days at the last step. The wolves of the easy places only take sheep.
 */
export const lairRaidDay = ({ place, birthDay }: Lair): number | undefined =>
  EASY_PLACES.has(place) ? undefined : birthDay + placeOf(place).advice.length + 1;

/** Whether anyone suffers when this lair empties on its raid day. */
export const lairRobs = ({ place }: Lair): boolean => !placeOf(place).robsNobody;

/** People who left their lair on this day to rob this settlement. */
export interface Raid {
  readonly siteId: string;
  readonly day: number;
}

/**
 * One raid a day succeeds, so the stores of some settlement are always whole. It hits the one that
 * nobody has robbed for the longest time. The others who left on that day bring nothing home.
 */
export function successfulRaids<T extends Raid>(
  raids: readonly T[],
  past: readonly Raid[],
): ReadonlySet<T> {
  const robbedOn = new Map(past.map(({ siteId, day }) => [siteId, day]));
  const peaceSince = ({ siteId }: Raid) => robbedOn.get(siteId) ?? -1;
  const successful = new Set<T>();
  for (const today of new Set(
    raids.map(({ day }) => day).toSorted((left, right) => left - right),
  )) {
    if ([...robbedOn.values()].includes(today)) continue;
    const [raid] = raids
      .filter(({ day }) => day === today)
      .toSorted((left, right) => peaceSince(left) - peaceSince(right));
    robbedOn.set(raid!.siteId, today);
    successful.add(raid!);
  }
  return successful;
}

/** The step an untouched lair has reached by this day. */
export const lairOnDay = (lair: Lair, day: number): Lair => ({
  ...lair,
  step: Math.min(placeOf(lair.place).advice.length, 1 + day - lair.birthDay),
});

/** Reads only the one spelling that `lairInstanceId` writes. */
export function readLair(instanceId: string): Lair | undefined {
  const match = /^ci\.m1\.lair-([a-z-]+)\.(0|[1-9]\d{0,6})\.([1-9])(\.2)?$/.exec(instanceId);
  if (!match || !Object.hasOwn(PLACES, match[1]!)) return undefined;
  const lair = {
    place: match[1] as LairPlaceId,
    birthDay: Number(match[2]),
    step: Number(match[3]),
    ...(match[4] && { paysDouble: true as const }),
  };
  return lair.step <= placeOf(lair.place).advice.length ? lair : undefined;
}

/** Everything about a lair follows from its ID. Who comes to fight it changes nothing. */
function lairProfile(lair: Lair): HuntProfile {
  const { place, birthDay, step } = lair;
  const { field: fieldId, payer, proof, firstFoes, nightOnly, wild, ...own } = placeOf(place);
  const field = authoredHunt(fieldId)!;
  const repeatHostileSlots = own.repeatHostileSlots ?? field.repeatHostileSlots;
  const { issuerId, issuerLocation } = payer ? authoredHunt(payer)! : field;
  const hostiles = (own.foes ?? field.hostiles)
    .slice(0, firstFoes + step - 1)
    // The number stays with a foe while the lair grows, so the ID leaves out the step.
    .map((foe, index) => ({
      ...foe,
      entityId: foeEntityId(foe, `lair-${place}`, birthDay, index + 1),
    }));
  const firstCrowns = foesPriceCrowns(hostiles) + (wild?.roadCrowns ?? 0n);
  const crowns = lair.paysDouble ? 2n * firstCrowns : firstCrowns;
  const rewardQ = (crowns * 1_000_000n).toString();
  const suffix = lairInstanceId(lair).replace('ci.m1.', '');
  return {
    instanceId: lairInstanceId(lair),
    profileId: lairProfileId(place),
    issuerId,
    issuerLocation,
    objectiveLocation: wild?.location ?? field.objectiveLocation,
    walletId: `wallet.${suffix}`,
    genesisWalletQ: rewardQ,
    rewardQ,
    proofId: `proof.${suffix}`,
    proofDefinitionId: proof ?? field.proofDefinitionId,
    combatMap: field.combatMap,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    ...(field.repeatAlliedSlots && { repeatAlliedSlots: field.repeatAlliedSlots }),
    ...(repeatHostileSlots && { repeatHostileSlots }),
    retreatHexes: field.retreatHexes,
    hostiles,
    nightOnly,
    needsMillWorkerClues: false,
  };
}

/** An authored hunt, or the lair, heavy order, roaming band or ambush that this ID describes. */
export function huntProfile(instanceId: string): HuntProfile | undefined {
  const authored = authoredHunt(instanceId);
  if (authored) return authored;
  const lair = readLair(instanceId);
  if (lair) return lairProfile(lair);
  const order = readHeavyOrder(instanceId);
  if (order) return heavyOrderProfile(order);
  const band = readBand(instanceId);
  if (band) return bandHunt(band);
  const ambush = readAmbush(instanceId);
  return ambush && ambushHunt(ambush);
}

/** Nobody chose this fight: a band caught the company, or somebody waited for it. */
export const isRoadFight = (instanceId: string): boolean =>
  huntProfile(instanceId)?.roaming === true;

export const isHuntProfileId = (profileId: string): boolean =>
  HUNT_PROFILES.some((hunt) => hunt.profileId === profileId) ||
  LAIR_PLACE_IDS.some((place) => lairProfileId(place) === profileId) ||
  HEAVY_ORDER_PROFILE_IDS.includes(profileId) ||
  BAND_IDS.some((bandId) => bandProfileId(bandId) === profileId) ||
  profileId === AMBUSH_PROFILE_ID;
