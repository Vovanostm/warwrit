import type { Hex } from '../combat/types.js';
import {
  companyRenown,
  highestPayQ,
  isRaisedPay,
  raisedPayQ,
  RENOWN,
  settlementMemory,
  type Dealing,
} from '../contracts/standing.js';
import {
  bandit,
  DOUBLE_PAY,
  foeEntityId,
  foesPriceCrowns,
  type PartyAdvice,
  type UnnamedFoe,
} from './bandits.js';
import { authoredHunt, type HuntProfile } from './hunts.js';
import { FIRST_HUNT_ALLIED_SLOTS } from './population.js';

interface HeavyGroup {
  /** The authored hunt whose battlefield this order reuses. */
  readonly field: string;
  readonly foes: readonly UnnamedFoe[];
  /** Positions of survivors after a lost battle, when the field has too few of its own. */
  readonly repeatHostileSlots?: readonly Hex[];
  readonly advice: PartyAdvice;
}

const [axeman, archer] = authoredHunt('ci.m1.toll-post.01')!.hostiles;
const heavy = authoredHunt('ci.m1.raid-camp.01')!.hostiles[2];

const tollPostSurvivors: readonly Hex[] = [
  { q: 0, r: 0 },
  { q: 1, r: -1 },
  { q: 1, r: 0 },
];

/**
 * Both payers ask for their three groups in turn, in this order. The hardest groups come on
 * different days, so four people with good armour always find one they can beat.
 * Released groups never change: other foes come as a new group.
 */
const GROUPS = {
  'kamenny-brod': {
    veterans: {
      field: 'ci.m1.toll-post.01',
      foes: [
        bandit('veteran', { q: 1, r: 0 }),
        bandit('veteran', { q: 1, r: -2 }),
        { ...archer!, position: { q: 2, r: -2 } },
      ],
      repeatHostileSlots: tollPostSurvivors,
      advice: 'FOUR',
    },
    deserters: {
      field: 'ci.m1.wolf-trail.01',
      foes: [
        bandit('deserter', { q: 2, r: 0 }, 'mail-helmet'),
        bandit('deserter', { q: 2, r: -1 }),
        bandit('deserter-archer', { q: 1, r: -2 }),
      ],
      advice: 'TWO_COMPANIES',
    },
    captain: {
      field: 'ci.m1.toll-post.01',
      foes: [
        bandit('captain', { q: 1, r: -1 }, 'great-helmet'),
        { ...axeman!, position: { q: 1, r: 0 } },
        { ...archer!, position: { q: 2, r: -2 } },
      ],
      repeatHostileSlots: tollPostSurvivors,
      advice: 'FOUR_ARMORED',
    },
  },
  'tikhaya-gat': {
    captain: {
      field: 'ci.m1.river-camp.01',
      foes: [
        bandit('captain', { q: 1, r: 1 }, 'great-helmet'),
        bandit('deserter', { q: 1, r: -1 }),
        bandit('deserter-archer', { q: 2, r: -3 }),
      ],
      advice: 'TWO_COMPANIES',
    },
    veterans: {
      field: 'ci.m1.river-camp.01',
      foes: [
        bandit('veteran', { q: 1, r: -1 }),
        { ...heavy!, position: { q: 1, r: 1 } },
        { ...archer!, position: { q: 2, r: -3 } },
      ],
      advice: 'FOUR',
    },
    deserters: {
      field: 'ci.m1.raid-camp.01',
      foes: [
        bandit('deserter', { q: 1, r: -2 }, 'mail-helmet'),
        bandit('deserter', { q: 1, r: 1 }),
        bandit('deserter-archer', { q: 2, r: -3 }),
      ],
      advice: 'FOUR_ARMORED',
    },
  },
} as const satisfies Record<string, Record<string, HeavyGroup>>;

export type HeavyOrderSiteId = keyof typeof GROUPS;
export type HeavyGroupId = keyof (typeof GROUPS)[HeavyOrderSiteId];

/** Who asks, whose hunt names him, and what his foes are called: a loot ID has little room. */
const PAYERS = {
  'kamenny-brod': { hunt: 'ci.m1.toll-post.01', foes: 'heavy-brod' },
  'tikhaya-gat': { hunt: 'ci.m1.river-camp.01', foes: 'heavy-gat' },
} as const satisfies Record<HeavyOrderSiteId, { readonly hunt: string; readonly foes: string }>;

export const HEAVY_ORDER_SITE_IDS = Object.freeze(Object.keys(GROUPS) as HeavyOrderSiteId[]);

/** Work against veterans, deserters or a captain that one settlement gives to one company. */
export interface HeavyOrder {
  readonly siteId: HeavyOrderSiteId;
  readonly group: HeavyGroupId;
  readonly day: number;
  /** Absent for an order given before the pay for fights rose. */
  readonly paysDouble?: true;
}

/** A payer asks anew every second campaign day. */
const DAYS_BETWEEN_ORDERS = 2;
export const HEAVY_ORDER_DEADLINE_TICKS = '4000';

const groupsOf = (siteId: HeavyOrderSiteId): Record<HeavyGroupId, HeavyGroup> => GROUPS[siteId];
const nameOf = ({ siteId, group }: Pick<HeavyOrder, 'siteId' | 'group'>) =>
  `heavy-${siteId}-${group}` as const;

const NAMES: ReadonlyMap<string, Pick<HeavyOrder, 'siteId' | 'group'>> = new Map(
  HEAVY_ORDER_SITE_IDS.flatMap((siteId) =>
    (Object.keys(GROUPS[siteId]) as HeavyGroupId[]).map((group) => [
      nameOf({ siteId, group }),
      { siteId, group },
    ]),
  ),
);

const profileId = (name: string) => `ct.m1.${name}.v1`;
export const HEAVY_ORDER_PROFILE_IDS: readonly string[] = [...NAMES.keys()].map(profileId);

export const heavyOrderId = (order: HeavyOrder) =>
  `ci.m1.${nameOf(order)}.${order.day}${order.paysDouble ? DOUBLE_PAY : ''}` as const;

/** Reads only the one spelling that `heavyOrderId` writes. */
export function readHeavyOrder(instanceId: string): HeavyOrder | undefined {
  const match = /^ci\.m1\.(heavy-[a-z-]+)\.(0|[1-9]\d{0,6})(\.2)?$/.exec(instanceId);
  const named = match && NAMES.get(match[1]!);
  const day = Number(match?.[2]);
  if (!match || !named || day % DAYS_BETWEEN_ORDERS !== 0) return undefined;
  return { ...named, day, ...(match[3] && { paysDouble: true as const }) };
}

/** What each payer asks for on this campaign day. The day alone decides. */
export function heavyOrdersOnDay(today: number): readonly HeavyOrder[] {
  const turn = Math.floor(today / DAYS_BETWEEN_ORDERS);
  return HEAVY_ORDER_SITE_IDS.map((siteId) => {
    const groups = Object.keys(GROUPS[siteId]) as HeavyGroupId[];
    return {
      siteId,
      group: groups[turn % groups.length]!,
      day: turn * DAYS_BETWEEN_ORDERS,
      paysDouble: true,
    };
  });
}

export const heavyOrderAdvice = ({ siteId, group }: HeavyOrder) => groupsOf(siteId)[group].advice;

/** The name that opens heavy work, and the memory that closes it again. */
export const HEAVY_ORDER_RENOWN = RENOWN.find(({ name }) => name === 'KNOWN')!.points;
const DISTRUST_PRICE_PERCENT = 5;

/** Why this payer will not give heavy work to a company with these dealings. */
export function heavyOrderRefusal(
  dealings: readonly Dealing[],
  siteId: string,
): 'DISTRUST' | 'RENOWN' | undefined {
  // Prices rise by a percent for each point of bad memory, so five percent are five points.
  if (settlementMemory(dealings, siteId).priceChangePercent >= DISTRUST_PRICE_PERCENT)
    return 'DISTRUST';
  return companyRenown(dealings).points < HEAVY_ORDER_RENOWN ? 'RENOWN' : undefined;
}

const CROWN_Q = 1_000_000n;
const wholeCrownsQ = (amountQ: string) => ((BigInt(amountQ) / CROWN_Q) * CROWN_Q).toString();

/** The price of the foes and a quarter more. */
const exactPayQ = ({ siteId, group, paysDouble }: HeavyOrder) =>
  (foesPriceCrowns(groupsOf(siteId)[group].foes) * 1_250_000n * (paysDouble ? 2n : 1n)).toString();

/** What a company with this raise is paid. Nobody counts out parts of a crown. */
export const heavyOrderPayQ = ({ rewardQ }: HuntProfile, payRaisePercent: number) =>
  wholeCrownsQ(raisedPayQ(rewardQ, payRaisePercent));

/** Whether a hunt can cost its payer this much. Renown raises the pay of a heavy order alone. */
export function isHuntPay(profile: HuntProfile, paidQ: string): boolean {
  const order = readHeavyOrder(profile.instanceId);
  if (!order) return paidQ === profile.rewardQ;
  return (
    RENOWN.some(({ payRaisePercent }) => heavyOrderPayQ(profile, payRaisePercent) === paidQ) ||
    // The first orders were signed for exact quarters, and they are paid as they were signed.
    isRaisedPay(exactPayQ(order), paidQ)
  );
}

/** Everything about a heavy order follows from its ID, except the raise for renown. */
export function heavyOrderProfile(order: HeavyOrder): HuntProfile {
  const { siteId, group, day } = order;
  const suffix = heavyOrderId(order).replace('ci.m1.', '');
  const { field: fieldId, foes, repeatHostileSlots: ownSlots } = groupsOf(siteId)[group];
  const field = authoredHunt(fieldId)!;
  const payer = authoredHunt(PAYERS[siteId].hunt)!;
  const repeatHostileSlots = ownSlots ?? field.repeatHostileSlots;
  const name = nameOf(order);
  const rewardQ = wholeCrownsQ(exactPayQ(order));
  return {
    instanceId: heavyOrderId(order),
    profileId: profileId(name),
    issuerId: payer.issuerId,
    issuerLocation: payer.issuerLocation,
    objectiveLocation: field.objectiveLocation,
    walletId: `wallet.${suffix}`,
    genesisWalletQ: wholeCrownsQ(highestPayQ(rewardQ)),
    rewardQ,
    proofId: `proof.${suffix}`,
    proofDefinitionId: payer.proofDefinitionId,
    combatMap: field.combatMap,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    ...(field.repeatAlliedSlots && { repeatAlliedSlots: field.repeatAlliedSlots }),
    ...(repeatHostileSlots && { repeatHostileSlots }),
    retreatHexes: field.retreatHexes,
    hostiles: foes.map((foe, index) => ({
      ...foe,
      entityId: foeEntityId(foe, PAYERS[siteId].foes, day, index + 1),
    })),
    nightOnly: false,
    needsMillWorkerClues: false,
  };
}
