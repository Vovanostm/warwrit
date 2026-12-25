import { COMPANY_CATALOGUE } from './definitions.js';

/** What a master sewed onto body armour. Its numbers follow from the ID. */
export type LiningId = 'wolf-fur' | 'boar-leather' | 'grave-leather' | 'bear-fur' | 'bone-charm';

interface Lining {
  /** What a killed beast leaves, and how many of them one coat takes. */
  readonly partId: string;
  readonly parts: number;
  readonly crowns: number;
  readonly armor: number;
  readonly burden: number;
  readonly defense: number;
}

/**
 * What the master at Каменный Брод sews onto body armour. A coat stores only the ID, so these
 * numbers never change once released: a better lining gets an ID of its own.
 */
export const LININGS: Readonly<Record<LiningId, Lining>> = Object.freeze({
  'wolf-fur': { partId: 'wolf-hide', parts: 3, crowns: 15, armor: 0, burden: -3, defense: 0 },
  'boar-leather': { partId: 'boar-hide', parts: 3, crowns: 25, armor: 10, burden: 0, defense: 0 },
  'grave-leather': { partId: 'grave-hide', parts: 3, crowns: 30, armor: 5, burden: -2, defense: 0 },
  'bear-fur': { partId: 'bear-hide', parts: 1, crowns: 40, armor: 20, burden: 2, defense: 0 },
  'bone-charm': { partId: 'old-bone', parts: 3, crowns: 40, armor: 0, burden: 0, defense: 3 },
});
export const LINING_IDS = Object.freeze(Object.keys(LININGS) as LiningId[]);

/** What the lining of this very item changes, or nothing when it has none. */
export const itemLining = ({ lining }: { readonly lining?: LiningId }): Lining | undefined =>
  lining && LININGS[lining];

/** The master works on body armour only. */
export const isBodyArmor = (definitionId: string): boolean =>
  COMPANY_CATALOGUE.items.some(
    ({ id, kind, slot, enabled }) =>
      id === definitionId && enabled && kind === 'armor' && slot === 'BODY',
  );

/** Strict stored shape: a known lining, and only on body armour. */
export const isLiningShape = (definitionId: string, value: unknown): value is LiningId =>
  LINING_IDS.some((known) => known === value) && isBodyArmor(definitionId);
