import {
  authoredContract,
  authoredContractVersion,
  courierSteps,
  type ContractPlace,
  type OrdinaryContractProfile,
} from './ordinary.js';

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

/** Renown raises the pay by a fifth at most, and the purse of an order holds exactly that. */
const TOP_PAY_PERCENT = 120n;

/** A parcel of one settlement for another, ordered on one campaign day. */
export interface RepeatOrder {
  readonly from: OrderSettlementId;
  readonly to: OrderSettlementId;
  readonly day: number;
}

/** A company carries at most this many repeat orders at once. */
export const MAX_REPEAT_ORDERS = 2;

const roadOf = ({ from, to }: Pick<RepeatOrder, 'from' | 'to'>) => `${from}-${to}`;

const ROADS: ReadonlyMap<string, Pick<RepeatOrder, 'from' | 'to'>> = new Map(
  ORDER_SETTLEMENT_IDS.flatMap((from) =>
    ORDER_SETTLEMENT_IDS.filter((to) => to !== from).map((to) => [
      roadOf({ from, to }),
      { from, to },
    ]),
  ),
);

export const repeatOrderId = (order: RepeatOrder) =>
  `ci.m1.order-${roadOf(order)}.${order.day}` as const;

/** Reads only the one spelling that `repeatOrderId` writes. */
export function readRepeatOrder(instanceId: string): RepeatOrder | undefined {
  const match = /^ci\.m1\.order-([a-z-]+)\.(0|[1-9]\d{0,6})$/.exec(instanceId);
  const road = match && ROADS.get(match[1]!);
  return road ? { ...road, day: Number(match[2]) } : undefined;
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

/** Every order of one road tells the same story, so its words are kept without the day. */
export function contractTextId(instanceId: string): string {
  const order = readRepeatOrder(instanceId);
  return order ? `ci.m1.order-${roadOf(order)}` : instanceId;
}

const placeOf = (siteId: OrderSettlementId): ContractPlace => ({
  siteId,
  areaId: SENDERS[siteId].areaId,
});

/** Everything about an order follows from its ID. Who carries it changes nothing. */
function repeatOrderProfile(order: RepeatOrder): OrdinaryContractProfile {
  const { from, to, day } = order;
  const slug = `order-${roadOf(order)}`;
  const crowns = PAY[roadOf(order)] ?? PAY[roadOf({ from: to, to: from })]!;
  const rewardQ = BigInt(crowns) * 1_000_000n;
  return {
    instanceId: repeatOrderId(order),
    definitionId: `ct.m1.${slug}.v1`,
    template: 'INVESTIGATE',
    issuerRoleId: SENDERS[from].issuerRoleId,
    issuerPlace: placeOf(from),
    walletId: `wallet.${slug}.${day}`,
    genesisWalletQ: ((rewardQ * TOP_PAY_PERCENT) / 100n).toString(),
    rewardQ: rewardQ.toString(),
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
