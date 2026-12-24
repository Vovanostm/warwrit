import {
  authoredContract,
  authoredContractVersion,
  courierSteps,
  type ContractPlace,
  type OrdinaryContractProfile,
} from './ordinary.js';
import { highestPayQ } from './standing.js';
import { siegeErrand, SIEGES, WAR_SIDES, type WarSide } from './war.js';

/** The four settlements that send parcels to each other, in the order of a full round trip. */
const SENDERS = {
  'severny-dvor': { areaId: 'severny-dvor-yard', issuerRoleId: 'northern-grain-hauler' },
  'kamenny-brod': { areaId: 'kamenny-brod-market', issuerRoleId: 'city-granary-clerk' },
  'tikhaya-gat': { areaId: 'tikhaya-gat-bank', issuerRoleId: 'local-warning-keeper' },
  bereznyak: { areaId: 'bereznyak-green', issuerRoleId: 'woodland-village-caller' },
} as const satisfies Record<string, { readonly areaId: string; readonly issuerRoleId: string }>;

export type OrderSettlementId = keyof typeof SENDERS;
export const ORDER_SETTLEMENT_IDS = Object.freeze(Object.keys(SENDERS) as OrderSettlementId[]);

/**
 * Crowns for each road, the same in both directions. The atlas route gives 20 to the shortest,
 * 35 to the longest and a share between them to the rest.
 */
const PAY: Readonly<Record<string, number>> = {
  'severny-dvor-bereznyak': 20,
  'severny-dvor-kamenny-brod': 21,
  'kamenny-brod-tikhaya-gat': 21,
  'kamenny-brod-bereznyak': 28,
  'severny-dvor-tikhaya-gat': 28,
  'tikhaya-gat-bereznyak': 35,
};

/** Events of a settlement that a delivery helps, each with the other settlement it needs. */
const RELIEF_PARTNERS = {
  ROBBED: {
    'severny-dvor': 'bereznyak',
    'kamenny-brod': 'tikhaya-gat',
    'tikhaya-gat': 'kamenny-brod',
    bereznyak: 'severny-dvor',
  },
  // The healer of the forest village cooks the remedy and has none left for her own herd.
  PLAGUE: {
    'severny-dvor': 'bereznyak',
    'kamenny-brod': 'bereznyak',
    'tikhaya-gat': 'bereznyak',
    bereznyak: 'kamenny-brod',
  },
  // The city can send recruiters away. Its own ones only wait for a boat.
  RECRUITERS: {
    'severny-dvor': 'kamenny-brod',
    'kamenny-brod': 'tikhaya-gat',
    'tikhaya-gat': 'kamenny-brod',
    bereznyak: 'kamenny-brod',
  },
  FAIR: {
    'severny-dvor': 'tikhaya-gat',
    'kamenny-brod': 'severny-dvor',
    'tikhaya-gat': 'bereznyak',
    bereznyak: 'kamenny-brod',
  },
  // The order to withdraw reaches the city first. The river brings it to the city itself.
  LEAVING: {
    'severny-dvor': 'kamenny-brod',
    'kamenny-brod': 'tikhaya-gat',
    'tikhaya-gat': 'kamenny-brod',
  },
} as const satisfies Record<string, Partial<Record<OrderSettlementId, OrderSettlementId>>>;

export type ReliefKind = keyof typeof RELIEF_PARTNERS;

/** A parcel of one settlement for another, ordered on one campaign day. */
export interface RepeatOrder {
  readonly from: OrderSettlementId;
  readonly to: OrderSettlementId;
  /** For relief, the first day of the event it helps with. */
  readonly day: number;
  readonly relief?: ReliefKind;
  /** The duchy whose regiment waits for this parcel at a besieged settlement. */
  readonly side?: WarSide;
}

/** A company carries at most this many repeat orders at once. */
export const MAX_REPEAT_ORDERS = 2;

type Errand = Omit<RepeatOrder, 'day'>;

const roadOf = ({ from, to }: Pick<Errand, 'from' | 'to'>) => `${from}-${to}`;

/** Only a complaint about recruiters leaves the settlement in trouble. Other help comes to it. */
const reliefFor = (relief: ReliefKind, siteId: OrderSettlementId): Errand => {
  const partners: Partial<Record<OrderSettlementId, OrderSettlementId>> = RELIEF_PARTNERS[relief];
  const other = partners[siteId]!;
  return relief === 'RECRUITERS'
    ? { from: siteId, to: other, relief }
    : { from: other, to: siteId, relief };
};

export const isReliefKind = (kind: string): kind is ReliefKind =>
  Object.hasOwn(RELIEF_PARTNERS, kind);

/** What a settlement asks for from the first day of this event on. */
export const reliefOrder = (
  relief: ReliefKind,
  siteId: OrderSettlementId,
  day: number,
): RepeatOrder => ({ ...reliefFor(relief, siteId), day });

/** The part of an ID between `order-` and the day: a road, or the event and its settlement. */
function nameOf(errand: Errand): string {
  if (errand.side) return `siege-${errand.side}-${errand.to}`;
  return errand.relief
    ? `${errand.relief.toLowerCase()}-${errand.relief === 'RECRUITERS' ? errand.from : errand.to}`
    : roadOf(errand);
}

const ERRANDS: ReadonlyMap<string, Errand> = new Map(
  [
    ...ORDER_SETTLEMENT_IDS.flatMap((from) =>
      ORDER_SETTLEMENT_IDS.filter((to) => to !== from).map((to): Errand => ({ from, to })),
    ),
    ...(Object.keys(RELIEF_PARTNERS) as ReliefKind[]).flatMap((relief) =>
      (Object.keys(RELIEF_PARTNERS[relief]) as OrderSettlementId[]).map((siteId) =>
        reliefFor(relief, siteId),
      ),
    ),
    ...SIEGES.flatMap(({ siteId }) => WAR_SIDES.map((side) => siegeErrand(side, siteId))),
  ].map((errand) => [nameOf(errand), errand]),
);

export const repeatOrderId = (order: RepeatOrder) =>
  `ci.m1.order-${nameOf(order)}.${order.day}` as const;

/** Reads only the one spelling that `repeatOrderId` writes. */
export function readRepeatOrder(instanceId: string): RepeatOrder | undefined {
  const match = /^ci\.m1\.order-([a-z-]+)\.(0|[1-9]\d{0,6})$/.exec(instanceId);
  const errand = match && ERRANDS.get(match[1]!);
  return errand ? { ...errand, day: Number(match[2]) } : undefined;
}

/**
 * The orders of one campaign day. Each settlement sends to the other three in turn: a circle
 * through all four, then across it, then the same circle the other way.
 */
export function repeatOrdersOfDay(day: number): readonly RepeatOrder[] {
  const count = ORDER_SETTLEMENT_IDS.length;
  return ORDER_SETTLEMENT_IDS.map((from, index) => ({
    from,
    to: ORDER_SETTLEMENT_IDS[(index + 1 + (day % (count - 1))) % count]!,
    day,
  }));
}

/** Every order of one name tells the same story, so its words are kept without the day. */
export function contractTextId(instanceId: string): string {
  const order = readRepeatOrder(instanceId);
  return order ? `ci.m1.order-${nameOf(order)}` : instanceId;
}

const placeOf = (siteId: OrderSettlementId): ContractPlace => ({
  siteId,
  areaId: SENDERS[siteId].areaId,
});

/** Everything about an order follows from its ID. Who carries it changes nothing. */
function repeatOrderProfile(order: RepeatOrder): OrdinaryContractProfile {
  const { from, to, day, relief, side } = order;
  const slug = `order-${nameOf(order)}`;
  const crowns = PAY[roadOf(order)] ?? PAY[roadOf({ from: to, to: from })]!;
  // A settlement in need and a regiment pay half as much again, in whole crowns.
  const rewardQ = (
    BigInt(relief || side ? Math.ceil(crowns * 1.5) : crowns) * 1_000_000n
  ).toString();
  return {
    instanceId: repeatOrderId(order),
    definitionId: `ct.m1.${slug}.v1`,
    template: 'INVESTIGATE',
    issuerRoleId: SENDERS[from].issuerRoleId,
    issuerPlace: placeOf(from),
    walletId: `wallet.${slug}.${day}`,
    genesisWalletQ: highestPayQ(rewardQ),
    rewardQ,
    paysForRenown: true,
    deadlineTicks: '4000',
    allowHelper: false,
    steps: courierSteps(slug, placeOf(from), placeOf(to)),
  };
}

/** An authored contract, or the repeat order that this ID describes. */
export function ordinaryContractProfile(instanceId: string): OrdinaryContractProfile | undefined {
  const order = readRepeatOrder(instanceId);
  return order ? repeatOrderProfile(order) : authoredContract(instanceId);
}

export function ordinaryContractProfileVersion(
  instanceId: string,
  definitionId: string,
): OrdinaryContractProfile | undefined {
  const order = readRepeatOrder(instanceId);
  if (!order) return authoredContractVersion(instanceId, definitionId);
  const profile = repeatOrderProfile(order);
  return profile.definitionId === definitionId ? profile : undefined;
}
