import {
  authoredContract,
  authoredContractVersion,
  courierSteps,
  type ContractPlace,
  type EscortedGroup,
  type OrdinaryContractProfile,
  type OrdinaryStepDefinition,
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

interface EscortDefinition {
  /** What each person is. The part of an ID that says it. */
  readonly people: readonly string[];
  readonly travelMode: NonNullable<OrdinaryStepDefinition['custodyTravelMode']>;
  /** Of what a parcel on the same road pays. */
  readonly payPercent: number;
  readonly ownFood: boolean;
  /** Where people will tell what became of the group. Usually those who sent it do. */
  readonly rememberedBy?: 'RECEIVER';
}

/** People who walk with a company from one settlement to another. Released groups never change. */
const ESCORTS = {
  merchant: {
    people: ['merchant', 'driver'],
    travelMode: 'ON_FOOT',
    payPercent: 200,
    ownFood: true,
  },
  refugees: {
    people: ['refugee', 'refugee', 'refugee'],
    travelMode: 'ON_FOOT',
    payPercent: 50,
    ownFood: false,
    rememberedBy: 'RECEIVER',
  },
  wounded: {
    people: ['wounded', 'wounded'],
    travelMode: 'STRETCHER',
    payPercent: 150,
    ownFood: false,
  },
  // So much money goes with them that somebody waits for them on the way: see ambushes.ts.
  convoy: {
    people: ['merchant', 'driver', 'driver'],
    travelMode: 'ON_FOOT',
    payPercent: 500,
    ownFood: true,
  },
} as const satisfies Record<string, EscortDefinition>;

export type EscortKind = keyof typeof ESCORTS;
const ESCORT_KINDS = Object.keys(ESCORTS) as EscortKind[];

/** A parcel or a group of people of one settlement for another, ordered on one campaign day. */
export interface RepeatOrder {
  readonly from: OrderSettlementId;
  readonly to: OrderSettlementId;
  /** For relief, the first day of the event it helps with. */
  readonly day: number;
  readonly relief?: ReliefKind;
  /** The duchy whose regiment waits for this parcel at a besieged settlement. */
  readonly side?: WarSide;
  /** Who has to be brought there alive. */
  readonly escort?: EscortKind;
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
  if (errand.escort) return `escort-${errand.escort}-${roadOf(errand)}`;
  return errand.relief
    ? `${errand.relief.toLowerCase()}-${errand.relief === 'RECRUITERS' ? errand.from : errand.to}`
    : roadOf(errand);
}

const ROADS = ORDER_SETTLEMENT_IDS.flatMap((from) =>
  ORDER_SETTLEMENT_IDS.filter((to) => to !== from).map((to): Errand => ({ from, to })),
);

const ERRANDS: ReadonlyMap<string, Errand> = new Map(
  [
    ...ROADS,
    ...ESCORT_KINDS.flatMap((escort) => ROADS.map((road): Errand => ({ ...road, escort }))),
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

/**
 * Two merchants look for an escort every campaign day, in opposite settlements of the circle.
 * Each settlement has one every second day and sends them to the other three in turn.
 */
export function merchantsOfDay(day: number): readonly RepeatOrder[] {
  const count = ORDER_SETTLEMENT_IDS.length;
  const turn = 1 + (Math.floor(day / 2) % (count - 1));
  return [day % count, (day + count / 2) % count].map((sender) => ({
    from: ORDER_SETTLEMENT_IDS[sender]!,
    to: ORDER_SETTLEMENT_IDS[(sender + turn) % count]!,
    day,
    escort: 'merchant',
  }));
}

/**
 * One rich convoy looks for an escort every second campaign day. It passes every road in both
 * directions within 24 days, and never sets out where a merchant of that day goes.
 */
export function convoysOfDay(day: number): readonly RepeatOrder[] {
  if (day % 2 !== 0) return [];
  const count = ORDER_SETTLEMENT_IDS.length;
  const sender = (day / 2) % count;
  const turn = 1 + ((day / 2 + 1) % (count - 1));
  return [
    {
      from: ORDER_SETTLEMENT_IDS[sender]!,
      to: ORDER_SETTLEMENT_IDS[(sender + turn) % count]!,
      day,
      escort: 'convoy',
    },
  ];
}

/** The healer lives in the forest village. Her own neighbours have to go to the city. */
const HEALERS = {
  'severny-dvor': 'bereznyak',
  'kamenny-brod': 'bereznyak',
  'tikhaya-gat': 'bereznyak',
  bereznyak: 'kamenny-brod',
} as const satisfies Record<OrderSettlementId, OrderSettlementId>;

/** Who has to leave a settlement in trouble, from the first day of its trouble on. */
export const fleeingOrders = (from: OrderSettlementId, day: number): readonly RepeatOrder[] => [
  { from, to: RELIEF_PARTNERS.ROBBED[from], day, escort: 'refugees' },
  { from, to: HEALERS[from], day, escort: 'wounded' },
];

/** Every order of one name tells the same story, so its words are kept without the day. */
export function contractTextId(instanceId: string): string {
  const order = readRepeatOrder(instanceId);
  return order ? `ci.m1.order-${nameOf(order)}` : instanceId;
}

const placeOf = (siteId: OrderSettlementId): ContractPlace => ({
  siteId,
  areaId: SENDERS[siteId].areaId,
});

function escortOf({ escort, from, to, day }: RepeatOrder): EscortedGroup | undefined {
  if (!escort) return undefined;
  const name = `${escort}-${roadOf({ from, to })}.${day}`;
  const { people, ownFood }: EscortDefinition = ESCORTS[escort];
  return {
    groupId: `escort.${name}`,
    // The ID says what the person is, so a battle can name them without another list.
    people: people.map((role, index) => `escort.${role}.${name}.${index + 1}`),
    ownFood,
    shelterSiteIds: ORDER_SETTLEMENT_IDS,
  };
}

const escortSteps = (
  slug: string,
  { groupId }: EscortedGroup,
  { from, to, escort }: RepeatOrder,
): readonly OrdinaryStepDefinition[] => [
  {
    stepId: 'gather-people',
    action: 'ASK',
    place: placeOf(from),
    requires: [],
    gates: [],
    produces: [`${slug}-gathered`],
    takesCustodyOf: groupId,
    custodyTravelMode: ESCORTS[escort!].travelMode,
    resultTextKey: `${slug}.gathered`,
  },
  {
    stepId: 'bring-people',
    action: 'DELIVER',
    place: placeOf(to),
    requires: [`${slug}-gathered`],
    gates: [],
    produces: [`${slug}-brought`],
    needsCustodyOf: groupId,
    resultTextKey: `${slug}.brought`,
    completes: true,
  },
];

/** What a parcel, or half as much again for those in need and the regiments, pays on a road. */
function crownsFor({ relief, side, escort, ...road }: RepeatOrder): number {
  const crowns = PAY[roadOf(road)] ?? PAY[roadOf({ from: road.to, to: road.from })]!;
  const percent = escort ? ESCORTS[escort].payPercent : relief || side ? 150 : 100;
  return Math.ceil((crowns * percent) / 100);
}

/** Everything about an order follows from its ID. Who carries it changes nothing. */
function repeatOrderProfile(order: RepeatOrder): OrdinaryContractProfile {
  const { from, to, day } = order;
  const slug = `order-${nameOf(order)}`;
  const rewardQ = (BigInt(crownsFor(order)) * 1_000_000n).toString();
  const escort = escortOf(order);
  const { rememberedBy }: Partial<EscortDefinition> = order.escort ? ESCORTS[order.escort] : {};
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
    ...(escort && { escort }),
    ...(rememberedBy && { rememberedAtSiteId: to }),
    steps: escort
      ? escortSteps(slug, escort, order)
      : courierSteps(slug, placeOf(from), placeOf(to)),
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
