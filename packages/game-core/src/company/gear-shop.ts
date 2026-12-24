import { COMPANY_CATALOGUE, COMPANY_RULES } from './definitions.js';

const CROWN_Q = 1_000_000n;

/** The one market that trades weapons, armour and repair kits. */
export const GEAR_SHOP_SITE = 'kamenny-brod';

const GEAR_PRICES_CROWNS = {
  sword: 20,
  spear: 20,
  'raider-weapon': 20,
  bow: 20,
  'great-weapon': 40,
  shield: 15,
  'simple-helmet': 20,
  'padded-coat': 25,
  'war-axe': 60,
  'war-spear': 55,
  'leather-coat': 90,
  'kettle-helmet': 45,
} as const;
export type GearGoodId = keyof typeof GEAR_PRICES_CROWNS;
export const GEAR_GOOD_IDS = Object.freeze(Object.keys(GEAR_PRICES_CROWNS) as GearGoodId[]);
export const isGearGoodId = (goodId: unknown): goodId is GearGoodId =>
  typeof goodId === 'string' && Object.hasOwn(GEAR_PRICES_CROWNS, goodId);
export const gearPriceQ = (goodId: GearGoodId) =>
  (BigInt(GEAR_PRICES_CROWNS[goodId]) * CROWN_Q).toString();

const TICKS_PER_DAY = BigInt(COMPANY_RULES.ticksPerDay);
const day = (tick: string) => BigInt(tick) / TICKS_PER_DAY;

/**
 * What is left of one kind of gear for every company together. Three ordinary things and one
 * more a day, or one better thing and another every second day. A full shelf takes no more.
 */
export function gearShelf(
  goodId: GearGoodId,
  /** When each earlier one was sold, oldest first. */
  soldAtTicks: readonly string[],
  worldTick: string,
): { readonly left: number; readonly nextAtTick?: string } {
  const better = COMPANY_CATALOGUE.items.some((item) => item.id === goodId && item.tier);
  const [full, daysApart] = better ? [1, 2n] : [3, 1n];
  const deliveries = (tick: string) => day(tick) / daysApart;
  let left = full;
  let seen = 0n;
  const restock = (tick: string) => {
    left = Math.min(full, left + Number(deliveries(tick) - seen));
    seen = deliveries(tick);
  };
  for (const soldAt of soldAtTicks) {
    restock(soldAt);
    left = Math.max(0, left - 1);
  }
  restock(worldTick);
  return {
    left,
    ...(left < full && { nextAtTick: ((seen + 1n) * daysApart * TICKS_PER_DAY).toString() }),
  };
}

const PURSE_FLOOR_Q = 150n * CROWN_Q;

/**
 * The money the market has for buying loot. Every campaign day opens with at least 150 crowns;
 * after the first trade of a day the stored sum already holds them.
 */
export function marketPurseQ(
  cashQ: string,
  lastTradeTick: string | undefined,
  worldTick: string,
): string {
  const openedToday = lastTradeTick !== undefined && day(lastTradeTick) === day(worldTick);
  return (openedToday || BigInt(cashQ) >= PURSE_FLOOR_Q ? BigInt(cashQ) : PURSE_FLOOR_Q).toString();
}
