import { sha256Hex } from '../company/digest.js';
import {
  readRepeatOrder,
  type OrderSettlementId,
  type RepeatOrder,
} from '../contracts/repeat-orders.js';
import { roadFight, ROAD_FOES, type BandGround } from './band-hunts.js';
import { bandit, type PartyAdvice, type UnnamedFoe } from './bandits.js';
import { bandDistanceFp, bandSettlements, isBandSafeGround, type BandCountry } from './bands.js';
import { MICRO_FP_PER_FP } from './continuous-movement.js';
import type { PointMicroFp } from './continuous-types.js';
import type { HuntProfile } from './hunts.js';

/** People who have heard of one convoy and wait for it. */
export type Ambush = Pick<RepeatOrder, 'from' | 'to' | 'day'>;

export const AMBUSH_PROFILE_ID = 'ct.m1.band-ambush.v1';
const PREFIX = 'ci.m1.band-ambush-';

const nameOf = ({ from, to }: Ambush) => `band-ambush-${from}-${to}`;
export const ambushInstanceId = (ambush: Ambush) => `ci.m1.${nameOf(ambush)}.${ambush.day}`;

/** Who waits for the people of this order. Only convoys are worth the trouble. */
export function ambushFor(orderId: string): Ambush | undefined {
  const order = readRepeatOrder(orderId);
  return order?.escort === 'convoy' ? order : undefined;
}

/** Reads only the one spelling that `ambushInstanceId` writes. */
export const readAmbush = (instanceId: string): Ambush | undefined =>
  instanceId.startsWith(PREFIX)
    ? ambushFor(`ci.m1.order-escort-convoy-${instanceId.slice(PREFIX.length)}`)
    : undefined;

interface AmbushParty {
  readonly foes: readonly UnnamedFoe[];
  /** Measured with the people of the convoy in the battle. */
  readonly advice: PartyAdvice;
}

const { axeman, otherAxeman, archer } = ROAD_FOES;
/** Released parties never change. A long road pays more, so better armed people wait there. */
const PARTIES = {
  SHORT: { foes: [axeman, otherAxeman, archer], advice: 'FOUR' },
  LONG: { foes: [bandit('veteran', { q: 1, r: -3 }), axeman, archer], advice: 'FOUR' },
} as const satisfies Record<string, AmbushParty>;

const LONG_ROADS: ReadonlySet<string> = new Set([
  'bereznyak kamenny-brod',
  'severny-dvor tikhaya-gat',
  'bereznyak tikhaya-gat',
]);
const partyOf = ({ from, to }: Ambush): AmbushParty =>
  PARTIES[LONG_ROADS.has([from, to].toSorted().join(' ')) ? 'LONG' : 'SHORT'];

export const ambushAdvice = (ambush: Ambush): PartyAdvice => partyOf(ambush).advice;

export const ambushHunt = (ambush: Ambush, ground: BandGround = 'ROAD'): HuntProfile =>
  roadFight(
    {
      instanceId: ambushInstanceId(ambush),
      profileId: AMBUSH_PROFILE_ID,
      foes: partyOf(ambush).foes,
      group: nameOf(ambush),
      day: ambush.day,
      nobody: 'band-ambush',
    },
    ground,
  );

/** They wait where 35 to 65 percent of the way is done. The order alone decides it. */
const shareOfWay = (ambush: Ambush) =>
  35 + (Number.parseInt(sha256Hex(ambushInstanceId(ambush)).slice(0, 8), 16) % 31);

/**
 * Has the company come so far from the start that it meets them? Only the distance counts, so no
 * detour avoids the ambush, and no settlement is near.
 */
export function isAtAmbush(country: BandCountry, ambush: Ambush, company: PointMicroFp): boolean {
  if (isBandSafeGround(country, company)) return false;
  const settlements = bandSettlements(country);
  const anchor = (id: OrderSettlementId): PointMicroFp => {
    const { xFp, zFp } = settlements.find(({ siteId }) => siteId === id)!.anchorFp;
    return { xMicroFp: String(xFp * MICRO_FP_PER_FP), zMicroFp: String(zFp * MICRO_FP_PER_FP) };
  };
  const start = anchor(ambush.from);
  return (
    bandDistanceFp(start, company) * 100 >=
    bandDistanceFp(start, anchor(ambush.to)) * shareOfWay(ambush)
  );
}
