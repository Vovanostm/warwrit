/** What changes the prices or the hiring of one settlement for some days. */
export const SITUATION_KINDS = ['EVE', 'ROBBED'] as const;
export type SituationKind = (typeof SITUATION_KINDS)[number];

export interface Situation {
  readonly kind: SituationKind;
  readonly siteId: string;
  /** The last campaign day on which it holds. */
  readonly lastDay: number;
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
};

/** The day of the raid and the next one. */
export const ROBBED_DAYS = 2;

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

/** On the eve of a raid people hide at home, and nobody leaves with strangers. */
export const isHiringClosed = (situations: readonly Situation[]) =>
  situations.some(({ kind }) => kind === 'EVE');
