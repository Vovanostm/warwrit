import {
  fleeingOrders,
  isReliefKind,
  ORDER_SETTLEMENT_IDS,
  reliefOrder,
  type OrderSettlementId,
  type RepeatOrder,
} from './repeat-orders.js';
import { isWarOn, type WarSide } from './war.js';

/** What changes the prices or the hiring of one settlement for some days. */
export const SITUATION_KINDS = [
  'EVE',
  'ROBBED',
  'PLAGUE',
  'RECRUITERS',
  'FAIR',
  'WAR_COMES',
  'SIEGE',
  'OCCUPIED',
  'LEAVING',
] as const;
export type SituationKind = (typeof SITUATION_KINDS)[number];

export interface Situation {
  readonly kind: SituationKind;
  readonly siteId: OrderSettlementId;
  readonly firstDay: number;
  /** The last campaign day on which it holds, unless a delivery ends it. */
  readonly lastDay: number;
  /** Whose regiment holds the settlement. */
  readonly side?: WarSide;
}

/** Percent on top of the usual prices of one settlement. */
export interface LocalPrices {
  readonly rations: number;
  /** Dressings, repair kits, weapons and armour. */
  readonly goods: number;
  readonly signing: number;
}

const EFFECTS: Readonly<Record<SituationKind, Partial<LocalPrices>>> = {
  EVE: { rations: 25 },
  ROBBED: { rations: 25, goods: 25 },
  PLAGUE: { rations: 50 },
  RECRUITERS: { signing: 50 },
  FAIR: { rations: -20, goods: -20 },
  // People would rather leave with a company than meet the recruiters of a duchy.
  WAR_COMES: { rations: 25, signing: -25 },
  SIEGE: { rations: 50, goods: 25 },
  OCCUPIED: { rations: 25, signing: 50 },
  // The regiment sells the spoils that it cannot carry home.
  LEAVING: { rations: 25, goods: -10 },
};

/** The day of the raid and the next one. */
export const ROBBED_DAYS = 2;

const TURNS = ['FAIR', 'PLAGUE', 'RECRUITERS'] as const;
const DAYS_BETWEEN_TURNS = 4;
const TURN_DAYS = 3;

/**
 * Every fourth day, from day 4 on, something happens in one settlement for three days. Kinds
 * and settlements take turns, so all pairs come up in 48 days. The day alone decides. A war
 * leaves no room for them.
 */
export function situationByTurn(today: number): Situation | undefined {
  const turn = Math.floor(today / DAYS_BETWEEN_TURNS) - 1;
  const firstDay = (turn + 1) * DAYS_BETWEEN_TURNS;
  const lastDay = firstDay + TURN_DAYS - 1;
  if (turn < 0 || today > lastDay || isWarOn(today)) return undefined;
  return {
    kind: TURNS[turn % TURNS.length]!,
    siteId: ORDER_SETTLEMENT_IDS[turn % ORDER_SETTLEMENT_IDS.length]!,
    firstDay,
    lastDay,
  };
}

/** The delivery that people ask for while this lasts. Nothing helps against a raid or a siege. */
export const situationOrder = ({ kind, siteId, firstDay }: Situation): RepeatOrder | undefined =>
  isReliefKind(kind) ? reliefOrder(kind, siteId, firstDay) : undefined;

/** Those who ask for company on their way out of a robbed or besieged settlement. */
export const situationEscorts = ({ kind, siteId, firstDay }: Situation): readonly RepeatOrder[] =>
  kind === 'ROBBED' || kind === 'SIEGE' ? fleeingOrders(siteId, firstDay) : [];

/** Help ends a misfortune at once. A fair goes on with one more cart. */
export const endsWithDelivery = ({ kind }: Situation) => isReliefKind(kind) && kind !== 'FAIR';

/**
 * What one company pays here now. Misfortunes do not add up: the dearest one counts. A discount
 * and what the settlement remembers of the company still move the price on top of it.
 */
export function localPrices(memoryPercent: number, situations: readonly Situation[]): LocalPrices {
  const change = (good: keyof LocalPrices) => {
    const percents = situations.map(({ kind }) => EFFECTS[kind][good] ?? 0);
    return memoryPercent + Math.max(0, ...percents) + Math.min(0, ...percents);
  };
  return { rations: change('rations'), goods: change('goods'), signing: change('signing') };
}

/** Why nobody leaves with strangers today: people hide from a raid, or a siege keeps them in. */
export function hiringClosedBy(situations: readonly Situation[]): 'SIEGE' | 'EVE' | undefined {
  return (['SIEGE', 'EVE'] as const).find((closing) =>
    situations.some(({ kind }) => kind === closing),
  );
}
