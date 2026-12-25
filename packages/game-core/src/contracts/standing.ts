/** One finished piece of business with a settlement. A list of them runs from old to new. */
export interface Dealing {
  readonly kind: 'PAID' | 'ABANDONED' | 'EXPIRED' | 'GOAL';
  /** Where the payer lives. Null when the job is no longer known to this version. */
  readonly siteId: string | null;
  readonly rewardQ?: string;
  /** Escorted people who did not arrive. Such work is paid, but earns no thanks. */
  readonly peopleLost?: number;
  /** What a reached goal brings. */
  readonly points?: number;
}

/** What people call a company, and how much more they pay it for a personal order. */
export const RENOWN = Object.freeze([
  { name: 'UNKNOWN', points: 0, payRaisePercent: 0 },
  { name: 'HEARD_OF', points: 8, payRaisePercent: 5 },
  { name: 'KNOWN', points: 25, payRaisePercent: 10 },
  { name: 'RESPECTED', points: 60, payRaisePercent: 15 },
  { name: 'FAMOUS', points: 120, payRaisePercent: 20 },
] as const);

export type Renown = (typeof RENOWN)[number];

const POINT_Q = 20_000_000n;
/** The same price of a broken word in renown and in memory. */
const BROKEN = { ABANDONED: -2, EXPIRED: -3 } as const;
const REMEMBERED_DEALINGS = 10;
const MAX_PRICE_CHANGE = 10;

function renownPoints({ kind, rewardQ, peopleLost, points = 0 }: Dealing): number {
  if (kind === 'GOAL') return points;
  if (kind !== 'PAID') return BROKEN[kind];
  if (peopleLost) return 0;
  return Math.max(1, Number(BigInt(rewardQ ?? '0') / POINT_Q));
}

/** Points never fall below zero, so an early failure is not a debt to work off. */
export function companyRenown(dealings: readonly Dealing[]): {
  readonly points: number;
  readonly current: Renown;
  readonly next?: Renown;
} {
  const points = dealings.reduce((sum, dealing) => Math.max(0, sum + renownPoints(dealing)), 0);
  const current = RENOWN.findLast((row) => row.points <= points)!;
  const next = RENOWN.find((row) => row.points > points);
  return { points, current, ...(next && { next }) };
}

export interface SettlementMemory {
  readonly paid: number;
  readonly abandoned: number;
  readonly expired: number;
  /** What supplies and hiring cost here compared with the usual price, in percent. */
  readonly priceChangePercent: number;
}

/** People remember the last ten dealings and forget the older ones. */
export function settlementMemory(dealings: readonly Dealing[], siteId: string): SettlementMemory {
  const remembered = dealings
    .filter((dealing) => dealing.siteId === siteId && !dealing.peopleLost)
    .slice(-REMEMBERED_DEALINGS);
  const count = (kind: Dealing['kind']) =>
    remembered.filter((dealing) => dealing.kind === kind).length;
  const [paid, abandoned, expired] = [count('PAID'), count('ABANDONED'), count('EXPIRED')];
  const points = paid + abandoned * BROKEN.ABANDONED + expired * BROKEN.EXPIRED;
  return {
    paid,
    abandoned,
    expired,
    priceChangePercent: Math.min(MAX_PRICE_CHANGE, Math.max(-MAX_PRICE_CHANGE, 0 - points)),
  };
}

/** The price one company pays in one settlement. Rounding up keeps it above zero. */
export function localPriceQ(priceQ: string, priceChangePercent: number): string {
  return ((BigInt(priceQ) * BigInt(100 + priceChangePercent) + 99n) / 100n).toString();
}

export function raisedPayQ(rewardQ: string, payRaisePercent: number): string {
  return ((BigInt(rewardQ) * BigInt(100 + payRaisePercent)) / 100n).toString();
}

/** The most that an order with this pay can cost its payer. */
export const highestPayQ = (rewardQ: string) => raisedPayQ(rewardQ, RENOWN.at(-1)!.payRaisePercent);

/** Whether a signed pay is one that some renown gives. */
export const isRaisedPay = (rewardQ: string, signedQ: string) =>
  RENOWN.some(({ payRaisePercent }) => raisedPayQ(rewardQ, payRaisePercent) === signedQ);
