import type { Hex } from '../combat/types.js';
import { bandit, type UnnamedFoe } from './bandits.js';
import { authoredHunt, HUNT_PROFILES, type HuntProfile } from './hunts.js';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  FIRST_HUNT_HOSTILE_GENESIS,
  FIRST_HUNT_INSTANCE_ID,
} from './population.js';

/** The smallest party that won at least 80% of simulated battles, in opening gear or in tier 2
 *  armour. */
export type LairPartyAdvice =
  'TWO' | 'THREE' | 'FOUR' | 'FOUR_ARMORED' | 'TWO_COMPANIES' | 'TWO_COMPANIES_ARMORED';

interface LairPlace {
  /** The authored hunt whose battlefield this place reuses. */
  readonly field: string;
  /** Who joins in which order. Absent when they are the foes of the authored hunt. */
  readonly foes?: readonly UnnamedFoe[];
  /** Positions of survivors for the next company, when there are more foes than in the hunt. */
  readonly repeatHostileSlots?: readonly Hex[];
  /** The authored hunt whose payer asks for this one, when it is not the same person. */
  readonly payer?: string;
  /** Foes on the first day. One more comes each day until the advice runs out. */
  readonly firstFoes: number;
  readonly nightOnly: boolean;
  readonly advice: readonly LairPartyAdvice[];
  /** Bounties fought on this very spot. An unpaid one keeps the place for itself. */
  readonly bounties: readonly string[];
}

const [axeman] = FIRST_HUNT_HOSTILE_GENESIS;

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
  pack: {
    field: 'ci.m1.whose-wolves.01',
    payer: 'ci.m1.river-camp.01',
    firstFoes: 3,
    nightOnly: false,
    advice: ['THREE', 'THREE', 'FOUR', 'FOUR'],
    bounties: [],
  },
  'night-fold': {
    field: 'ci.m1.sheepfold.01',
    firstFoes: 3,
    nightOnly: true,
    advice: ['THREE', 'FOUR'],
    bounties: ['ci.m1.bounty-severny-dvor.02', 'ci.m1.bounty-severny-dvor.03'],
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
} as const satisfies Record<string, LairPlace>;

export type LairPlaceId = keyof typeof PLACES;

/** In opening order: places that never held a lair open in this order. */
export const LAIR_PLACE_IDS = Object.freeze(Object.keys(PLACES) as LairPlaceId[]);

/** One step of a danger that grows a step each campaign day while nobody touches it. */
export interface Lair {
  readonly place: LairPlaceId;
  readonly birthDay: number;
  readonly step: number;
}

const placeOf = (id: LairPlaceId): LairPlace => PLACES[id];

export const lairProfileId = (place: LairPlaceId) => `ct.m1.lair-${place}.v1`;
export const lairInstanceId = ({ place, birthDay, step }: Lair) =>
  `ci.m1.lair-${place}.${birthDay}.${step}`;

/** 1,000 ticks are one campaign day. */
export const campaignDay = (tick: string) => Number(BigInt(tick) / 1000n);

/** One lair for each active company, so the board neither dries up nor floods. */
export const lairCount = (activeCompanies: number) => Math.min(8, Math.max(5, activeCompanies));

/** A company of two can win here, so these places never wait for their turn. */
const EASY_PLACES: ReadonlySet<LairPlaceId> = new Set(['fold', 'meadow']);

/**
 * The places that open today, so that over time every place gets its turn. `free` holds each
 * place without an unpaid bounty: 'STANDING' while its lair lives, else the day that lair was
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

/** The step an untouched lair has reached by this day. */
export const lairOnDay = (lair: Lair, day: number): Lair => ({
  ...lair,
  step: Math.min(placeOf(lair.place).advice.length, 1 + day - lair.birthDay),
});

/** Reads only the one spelling that `lairInstanceId` writes. */
export function readLair(instanceId: string): Lair | undefined {
  const match = /^ci\.m1\.lair-([a-z-]+)\.(0|[1-9]\d{0,6})\.([1-9])$/.exec(instanceId);
  if (!match || !Object.hasOwn(PLACES, match[1]!)) return undefined;
  const lair = {
    place: match[1] as LairPlaceId,
    birthDay: Number(match[2]),
    step: Number(match[3]),
  };
  return lair.step <= placeOf(lair.place).advice.length ? lair : undefined;
}

/** Better gear makes a foe of its own kind; the rest are told apart by their weapon. */
export const foeKind = ({ role, weaponItemId }: Pick<UnnamedFoe, 'role' | 'weaponItemId'>) =>
  role ?? weaponItemId;

const CROWNS: Readonly<Record<string, bigint>> = {
  'wolf-fangs': 15n,
  'raider-weapon': 25n,
  bow: 25n,
  'great-weapon': 35n,
  veteran: 35n,
  deserter: 50n,
  'deserter-archer': 50n,
  captain: 90n,
};

/** Pay follows the foes: each has a price, and every one after the first adds five crowns. */
function lairPayQ(foes: readonly UnnamedFoe[]): string {
  const crowns = foes.reduce(
    (sum, foe) => sum + CROWNS[foeKind(foe)]!,
    5n * BigInt(foes.length - 1),
  );
  return (crowns * 1_000_000n).toString();
}

const OLD_RAIDERS: Readonly<Record<string, string>> = {
  'raider-weapon': 'front',
  'great-weapon': 'heavy',
};

/** The number stays with a foe while the lair grows, so the ID leaves out the step. */
function lairFoeId({ place, birthDay }: Lair, foe: UnnamedFoe, number: number): string {
  const kind = foeKind(foe);
  return kind === 'wolf-fangs'
    ? `world.wolf.lair-${place}.${birthDay}.${number}`
    : `world.raider.lair-${place}.${OLD_RAIDERS[kind] ?? kind}.${birthDay}.${number}`;
}

/** Everything about a lair follows from its ID. Who comes to fight it changes nothing. */
function lairProfile(lair: Lair): HuntProfile {
  const { place, birthDay, step } = lair;
  const { field: fieldId, payer, firstFoes, nightOnly, ...own } = placeOf(place);
  const field = authoredHunt(fieldId)!;
  const repeatHostileSlots = own.repeatHostileSlots ?? field.repeatHostileSlots;
  const { issuerId, issuerLocation } = payer ? authoredHunt(payer)! : field;
  const hostiles = (own.foes ?? field.hostiles)
    .slice(0, firstFoes + step - 1)
    .map((foe, index) => ({ ...foe, entityId: lairFoeId(lair, foe, index + 1) }));
  const rewardQ = lairPayQ(hostiles);
  const suffix = `lair-${place}.${birthDay}.${step}`;
  return {
    instanceId: lairInstanceId(lair),
    profileId: lairProfileId(place),
    issuerId,
    issuerLocation,
    objectiveLocation: field.objectiveLocation,
    walletId: `wallet.${suffix}`,
    genesisWalletQ: rewardQ,
    rewardQ,
    proofId: `proof.${suffix}`,
    proofDefinitionId: field.proofDefinitionId,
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

/** An authored hunt, or the lair that this ID describes. */
export function huntProfile(instanceId: string): HuntProfile | undefined {
  const authored = authoredHunt(instanceId);
  if (authored) return authored;
  const lair = readLair(instanceId);
  return lair && lairProfile(lair);
}

export const isHuntProfileId = (profileId: string): boolean =>
  HUNT_PROFILES.some((hunt) => hunt.profileId === profileId) ||
  LAIR_PLACE_IDS.some((place) => lairProfileId(place) === profileId);
