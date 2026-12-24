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
  isWarOn,
  siegeErrand,
  siegeOfDay,
  SIEGES,
  WAR_SIDES,
  type BesiegedSiteId,
  type WarSide,
} from '../contracts/war.js';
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

type HeavyOrderSiteId = keyof typeof GROUPS;

/** Who asks, whose hunt names him, and what his foes are called: a loot ID has little room. */
const PAYERS = {
  'kamenny-brod': { hunt: 'ci.m1.toll-post.01', foes: 'heavy-brod' },
  'tikhaya-gat': { hunt: 'ci.m1.river-camp.01', foes: 'heavy-gat' },
} as const satisfies Record<HeavyOrderSiteId, { readonly hunt: string; readonly foes: string }>;

const HEAVY_ORDER_SITE_IDS = Object.freeze(Object.keys(GROUPS) as HeavyOrderSiteId[]);

/** What a duchy pays for: to beat foragers during a siege, or those who hold a taken settlement. */
interface WarTask {
  readonly kind: 'siege' | 'garrison';
  /** Who pays. The foes serve the other duchy. */
  readonly side: WarSide;
  readonly siteId: BesiegedSiteId;
}

const foldSurvivors: readonly Hex[] = [
  { q: 0, r: -1 },
  { q: 0, r: 0 },
  { q: 1, r: 0 },
];

/** Soldiers near each settlement. The city is taken last, so nobody has to free it. */
const WAR_GROUPS: Readonly<
  Record<WarTask['kind'], Readonly<Partial<Record<BesiegedSiteId, HeavyGroup>>>>
> = {
  siege: {
    'severny-dvor': {
      field: 'ci.m1.sheepfold.01',
      foes: [
        bandit('deserter', { q: 1, r: 0 }),
        bandit('veteran', { q: 2, r: -1 }),
        { ...archer!, position: { q: 2, r: -3 } },
      ],
      repeatHostileSlots: foldSurvivors,
      advice: 'FOUR',
    },
    'tikhaya-gat': {
      field: 'ci.m1.river-camp.01',
      foes: [
        bandit('deserter', { q: 1, r: -1 }),
        bandit('veteran', { q: 1, r: 1 }),
        { ...archer!, position: { q: 2, r: -3 } },
      ],
      advice: 'FOUR',
    },
    'kamenny-brod': {
      field: 'ci.m1.toll-post.01',
      foes: [
        bandit('deserter', { q: 1, r: 0 }),
        bandit('veteran', { q: 1, r: -2 }),
        bandit('deserter-archer', { q: 2, r: -2 }),
      ],
      repeatHostileSlots: tollPostSurvivors,
      advice: 'FOUR_ARMORED',
    },
  },
  garrison: {
    'severny-dvor': {
      field: 'ci.m1.sheepfold.01',
      foes: [
        bandit('captain', { q: 2, r: -1 }, 'great-helmet'),
        bandit('deserter', { q: 1, r: 0 }),
        bandit('deserter-archer', { q: 2, r: -3 }),
      ],
      repeatHostileSlots: foldSurvivors,
      advice: 'TWO_COMPANIES',
    },
    'tikhaya-gat': {
      field: 'ci.m1.river-camp.01',
      foes: GROUPS['tikhaya-gat'].captain.foes,
      advice: 'TWO_COMPANIES',
    },
  },
};

const WAR_TASKS: readonly WarTask[] = (['siege', 'garrison'] as const).flatMap((kind) =>
  SIEGES.filter(({ siteId }) => WAR_GROUPS[kind][siteId]).flatMap(({ siteId }) =>
    WAR_SIDES.map((side) => ({ kind, side, siteId })),
  ),
);

/** The hunt that names who speaks for a settlement. Both duchies pay through local people. */
const WAR_PAYERS: Readonly<Record<string, string>> = {
  'kamenny-brod': PAYERS['kamenny-brod'].hunt,
  'tikhaya-gat': PAYERS['tikhaya-gat'].hunt,
  'severny-dvor': 'ci.m1.sheepfold.01',
  bereznyak: 'ci.m1.wolf-trail.01',
};
/** What the soldiers of a task are called: a loot ID has little room. */
const SOLDIERS: Readonly<Record<BesiegedSiteId, string>> = {
  'severny-dvor': 'dvor',
  'tikhaya-gat': 'gat',
  'kamenny-brod': 'brod',
};

interface NamedOrder {
  /** Where the payer lives. */
  readonly siteId: string;
  readonly group: string;
  readonly war?: WarTask;
}

/** Work against strong foes that one settlement gives to one company. */
export interface HeavyOrder extends NamedOrder {
  readonly day: number;
  /** Absent for an order given before the pay for fights rose. */
  readonly paysDouble?: true;
}

/** A payer asks anew every second campaign day. */
const DAYS_BETWEEN_ORDERS = 2;
export const HEAVY_ORDER_DEADLINE_TICKS = '4000';

const groupsOf = (siteId: string): Readonly<Record<string, HeavyGroup>> =>
  GROUPS[siteId as HeavyOrderSiteId];
const groupOf = ({ siteId, group, war }: NamedOrder): HeavyGroup =>
  war ? WAR_GROUPS[war.kind][war.siteId]! : groupsOf(siteId)[group]!;

const nameOf = ({ siteId, group, war }: NamedOrder) =>
  war ? (`heavy-war-${war.side}-${group}` as const) : (`heavy-${siteId}-${group}` as const);

const warOrder = (war: WarTask): NamedOrder => ({
  siteId: siegeErrand(war.side, war.siteId).from,
  group: `${war.kind}-${war.siteId}`,
  war,
});

const NAMES: ReadonlyMap<string, NamedOrder> = new Map(
  [
    ...HEAVY_ORDER_SITE_IDS.flatMap((siteId) =>
      Object.keys(GROUPS[siteId]).map((group): NamedOrder => ({ siteId, group })),
    ),
    ...WAR_TASKS.map(warOrder),
  ].map((order) => [nameOf(order), order]),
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

/** A settlement and the duchy whose regiment holds it. */
interface HeldSite {
  readonly siteId: BesiegedSiteId;
  readonly side?: WarSide;
}

/**
 * What each payer asks for on this campaign day. In peace the day alone decides. In a war the
 * duchies also pay for fights at the besieged settlement and at those that the other one holds.
 */
export function heavyOrdersOnDay(
  today: number,
  held: readonly HeldSite[] = [],
): readonly HeavyOrder[] {
  const turn = Math.floor(today / DAYS_BETWEEN_ORDERS);
  const day = turn * DAYS_BETWEEN_ORDERS;
  const siege = siegeOfDay(day);
  const besieged = siege === undefined ? undefined : SIEGES[siege]!.siteId;
  return [
    ...HEAVY_ORDER_SITE_IDS.map((siteId): NamedOrder => {
      const groups = Object.keys(GROUPS[siteId]);
      return { siteId, group: groups[turn % groups.length]! };
    }),
    ...WAR_TASKS.filter(({ kind, side, siteId }) =>
      kind === 'siege'
        ? siteId === besieged
        : held.some((taken) => taken.siteId === siteId && taken.side !== side),
    ).map(warOrder),
  ].map((order) => ({ ...order, day, paysDouble: true }));
}

/** Every fight that a duchy may have paid for since the war began. Peace forgets them. */
export function warFightsUntil(today: number): readonly HeavyOrder[] {
  if (!isWarOn(today)) return [];
  const everywhere = SIEGES.flatMap(({ siteId }) => WAR_SIDES.map((side) => ({ siteId, side })));
  return Array.from({ length: today + 1 }, (_, day) => day)
    .filter((day) => day % DAYS_BETWEEN_ORDERS === 0 && siegeOfDay(day) !== undefined)
    .flatMap((day) => heavyOrdersOnDay(day, everywhere).filter(({ war }) => war));
}

export const heavyOrderAdvice = (order: HeavyOrder) => groupOf(order).advice;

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
const exactPayQ = (order: HeavyOrder) =>
  (foesPriceCrowns(groupOf(order).foes) * 1_250_000n * (order.paysDouble ? 2n : 1n)).toString();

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
  const { siteId, day, war } = order;
  const suffix = heavyOrderId(order).replace('ci.m1.', '');
  const { field: fieldId, foes, repeatHostileSlots: ownSlots } = groupOf(order);
  const field = authoredHunt(fieldId)!;
  const peace = PAYERS[siteId as HeavyOrderSiteId];
  const payer = authoredHunt(war ? WAR_PAYERS[siteId]! : peace.hunt)!;
  const foesOf = war ? `war-${war.side.charAt(0)}-${SOLDIERS[war.siteId]}` : peace.foes;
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
    // Soldiers have a banner to bring, also when their payer usually asks for wolves.
    proofDefinitionId: authoredHunt(PAYERS['kamenny-brod'].hunt)!.proofDefinitionId,
    combatMap: field.combatMap,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    ...(field.repeatAlliedSlots && { repeatAlliedSlots: field.repeatAlliedSlots }),
    ...(repeatHostileSlots && { repeatHostileSlots }),
    retreatHexes: field.retreatHexes,
    hostiles: foes.map((foe, index) => ({
      ...foe,
      entityId: foeEntityId(foe, foesOf, day, index + 1),
    })),
    nightOnly: false,
    needsMillWorkerClues: false,
  };
}
