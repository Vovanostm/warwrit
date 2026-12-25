import type { CombatUnitWeapon } from '../combat/types.js';
import { COMPANY_CATALOGUE } from './definitions.js';
import { sha256Hex } from './digest.js';
import { canonicalJson, plainObject } from './input.js';
import { itemLining } from './linings.js';
import type { ItemInstance, NamedItem, NamedItemBonus } from './physical-types.js';

/** Stored IDs; the player's wording lives in the web client. */
export const NAMED_WEAPON_NAME_IDS = Object.freeze([
  'crooked-nail',
  'empty-sleeve',
  'first-frost',
  'last-word',
  'market-day',
  'old-debt',
  'quiet-neighbour',
  'road-toll',
  'sharp-tongue',
  'spare-key',
  'third-day',
  'widows-share',
] as const);
export const NAMED_ARMOR_NAME_IDS = Object.freeze([
  'dry-road',
  'lucky-dent',
  'oak-door',
  'old-nurse',
  'paid-in-full',
  'river-stone',
  'seven-patches',
  'smiths-daughter',
  'spare-shirt',
  'strangers-hide',
  'stubborn-ox',
  'warm-stove',
] as const);

type BonusRange = readonly [bonus: NamedItemBonus, minimum: number, maximum: number];
const DAMAGE: BonusRange = ['damage', 2, 4];
const ARMOR_DAMAGE: BonusRange = ['armorDamagePercent', 15, 30];
const STAMINA_COST: BonusRange = ['staminaCost', -3, -2];
const ARMOR_POINTS: BonusRange = ['armorPointsPercent', 10, 20];
const BURDEN: BonusRange = ['burdenPercent', -50, -30];

/** Every named item has exactly two bonuses, always one of these pairs. */
const WEAPON_PAIRS = [
  [DAMAGE, ARMOR_DAMAGE],
  [DAMAGE, STAMINA_COST],
  [ARMOR_DAMAGE, STAMINA_COST],
] as const;
const ARMOR_PAIRS = [[ARMOR_POINTS, BURDEN]] as const;

function definitionOf(definitionId: string) {
  return COMPANY_CATALOGUE.items.find((entry) => entry.id === definitionId && entry.enabled);
}

/** Tier 1 gear has no numbers of its own to improve, so only better gear can carry a name. */
function namingOf(definitionId: string) {
  const definition = definitionOf(definitionId);
  if (definition?.tier === undefined) return undefined;
  return definition.kind === 'weapon'
    ? { nameIds: NAMED_WEAPON_NAME_IDS, pairs: WEAPON_PAIRS }
    : { nameIds: NAMED_ARMOR_NAME_IDS, pairs: ARMOR_PAIRS };
}

/** The same world, foe and item always give the same name and bonuses. */
export function rollNamedItem(
  worldId: string,
  foeId: string,
  definitionId: string,
): NamedItem | undefined {
  const naming = namingOf(definitionId);
  if (!naming) return undefined;
  const digest = sha256Hex(canonicalJson(['named-item-v1', worldId, foeId, definitionId]));
  const draw = (index: number, size: number) =>
    Number.parseInt(digest.slice(index * 8, index * 8 + 8), 16) % size;
  const pair = naming.pairs[draw(1, naming.pairs.length)]!;
  return {
    nameId: naming.nameIds[draw(0, naming.nameIds.length)]!,
    bonuses: Object.fromEntries(
      pair.map(([bonus, minimum, maximum], index) => [
        bonus,
        minimum + draw(2 + index, maximum - minimum + 1),
      ]),
    ),
  };
}

/** False for any name or bonus that this foe could not have carried in this world. */
export function isRolledNamedItem(
  worldId: string,
  foeId: string,
  item: Pick<ItemInstance, 'definitionId' | 'named'>,
): boolean {
  const rolled = rollNamedItem(worldId, foeId, item.definitionId);
  return (
    rolled !== undefined &&
    item.named !== undefined &&
    canonicalJson(rolled) === canonicalJson(item.named)
  );
}

/** Strict stored shape: a known name and one allowed pair of bonuses within its ranges. */
export function isNamedItemShape(definitionId: string, value: unknown): value is NamedItem {
  const naming = namingOf(definitionId);
  if (!naming || !plainObject(value) || Object.keys(value).length !== 2) return false;
  const { nameId, bonuses } = value;
  if (!plainObject(bonuses) || !naming.nameIds.some((known) => known === nameId)) return false;
  return naming.pairs.some(
    (pair) =>
      Object.keys(bonuses).length === pair.length &&
      pair.every(([bonus, minimum, maximum]) => {
        const amount = bonuses[bonus];
        return (
          Number.isSafeInteger(amount) && Number(amount) >= minimum && Number(amount) <= maximum
        );
      }),
  );
}

type GearItem = Pick<ItemInstance, 'definitionId' | 'named' | 'lining'>;

function withPercent(value: number, percent: number | undefined): number {
  return Math.floor((value * (100 + (percent ?? 0))) / 100);
}

/** Full armour points of this very item, or nothing when it is not armour. */
export function itemMaximumArmor(item: GearItem): number | undefined {
  const points = definitionOf(item.definitionId)?.maxArmor;
  return points === undefined
    ? undefined
    : withPercent(points, item.named?.bonuses.armorPointsPercent) + (itemLining(item)?.armor ?? 0);
}

/** Stamina the wearer gives up to carry this item in battle. */
export function itemBurden(item: GearItem): number {
  const burden = withPercent(
    definitionOf(item.definitionId)?.burden ?? 0,
    item.named?.bonuses.burdenPercent,
  );
  return Math.max(0, burden + (itemLining(item)?.burden ?? 0));
}

/** Defence that this item adds while somebody wears it. */
export function itemDefense(item: Pick<ItemInstance, 'lining'>): number {
  return itemLining(item)?.defense ?? 0;
}

/** The item's own battle numbers; nothing for gear that fights with its class profile. */
export function itemWeaponNumbers(item: GearItem): CombatUnitWeapon | undefined {
  const numbers = definitionOf(item.definitionId)?.weaponNumbers;
  if (numbers === undefined) return undefined;
  const { damage = 0, armorDamagePercent = 0, staminaCost = 0 } = item.named?.bonuses ?? {};
  return {
    ...numbers,
    baseDamage: numbers.baseDamage + damage,
    armorDamagePercent: numbers.armorDamagePercent + armorDamagePercent,
    staminaCost: numbers.staminaCost + staminaCost,
  };
}
