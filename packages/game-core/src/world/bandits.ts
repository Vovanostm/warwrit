import type { Hex, UnitAttributes, WeaponId } from '../combat/types.js';
import { COMPANY_CATALOGUE } from '../company/definitions.js';
import { sha256Hex } from '../company/digest.js';
import { wearArmorPieces } from '../company/combat-physical.js';
import { canonicalJson } from '../company/input.js';
import { itemBurden, itemMaximumArmor, rollNamedItem } from '../company/named-items.js';
import type { ItemInstance } from '../company/physical-types.js';
import type { BanditRole, FirstHuntHostileDefinition } from './population.js';

export type FoeItem = Pick<ItemInstance, 'definitionId' | 'named'>;

/** A foe that still needs a name of its own in the world. */
export type UnnamedFoe = Omit<FirstHuntHostileDefinition, 'entityId'>;

/** The smallest party that won at least 80% of simulated battles, in opening gear or in tier 2
 *  armour. */
export type PartyAdvice =
  'TWO' | 'THREE' | 'FOUR' | 'FOUR_ARMORED' | 'TWO_COMPANIES' | 'TWO_COMPANIES_ARMORED';

/** Better gear makes a foe of its own kind; the rest are told apart by their weapon. */
export const foeKind = ({ role, weaponItemId }: Pick<UnnamedFoe, 'role' | 'weaponItemId'>) =>
  role ?? weaponItemId;

const CROWNS: Readonly<Record<string, bigint>> = {
  'wolf-fangs': 15n,
  'boar-tusks': 25n,
  'grave-claws': 25n,
  'bare-bones': 30n,
  'bear-claws': 80n,
  'raider-weapon': 25n,
  bow: 25n,
  'great-weapon': 35n,
  veteran: 35n,
  deserter: 50n,
  'deserter-archer': 50n,
  captain: 90n,
};

/** Pay follows the foes: each has a price, and every one after the first adds five crowns. */
export const foesPriceCrowns = (foes: readonly UnnamedFoe[]): bigint =>
  foes.reduce((sum, foe) => sum + CROWNS[foeKind(foe)]!, 5n * BigInt(foes.length - 1));

/**
 * The first lairs and heavy orders did not cover the losses of a won fight. Those that open now
 * pay twice as much and carry this at the end of their ID. The older ones keep their pay.
 */
export const DOUBLE_PAY = '.2';

const OLD_RAIDERS: Readonly<Record<string, string>> = {
  'raider-weapon': 'front',
  'great-weapon': 'heavy',
};

/** The battle tells a beast by the word of its ID, so a released word stays. It leaves a part. */
const BEASTS: Readonly<Record<string, { readonly name: string; readonly part: string }>> = {
  'wolf-fangs': { name: 'wolf', part: 'wolf-hide' },
  'boar-tusks': { name: 'boar', part: 'boar-hide' },
  'grave-claws': { name: 'gravebeast', part: 'grave-hide' },
  'bear-claws': { name: 'bear', part: 'bear-hide' },
  'bare-bones': { name: 'bones', part: 'old-bone' },
};

/** The name of one foe in the world: which group he belongs to, since which day, and his number. */
export function foeEntityId(foe: UnnamedFoe, group: string, day: number, number: number): string {
  const kind = foeKind(foe);
  const beast = BEASTS[kind]?.name;
  return beast
    ? `world.${beast}.${group}.${day}.${number}`
    : `world.raider.${group}.${OLD_RAIDERS[kind] ?? kind}.${day}.${number}`;
}

interface Bandit {
  readonly weaponId: WeaponId;
  readonly weaponItemId: FirstHuntHostileDefinition['weaponItemId'];
  readonly armorItemId: FirstHuntHostileDefinition['armorItemId'];
  /** The person without gear: armour points come from it, and its burden slows them. */
  readonly person: Omit<UnitAttributes, 'armor'>;
}

/** The authored raider without his coat. */
const RAIDER: Bandit['person'] = {
  accuracy: 22,
  defense: 6,
  health: 60,
  stamina: 80,
  morale: 100,
  initiative: 40,
};

/**
 * Better bandits are the same people in better gear, and the gear alone makes them dangerous.
 * A veteran carries his coat with ease. Those who once ran from a war give up sooner. The
 * numbers are provisional and come from simulated battles, see SANDBOX-DEPTH.md section 3.
 */
const BANDITS: Readonly<Record<BanditRole, Bandit>> = {
  veteran: {
    weaponId: 'raider',
    weaponItemId: 'war-axe',
    armorItemId: 'leather-coat',
    person: { ...RAIDER, stamina: 84, initiative: 42 },
  },
  deserter: {
    weaponId: 'sword-shield',
    weaponItemId: 'knight-sword',
    armorItemId: 'mail-coat',
    person: { ...RAIDER, morale: 65 },
  },
  'deserter-archer': {
    weaponId: 'bow',
    weaponItemId: 'war-bow',
    armorItemId: 'mail-coat',
    person: { ...RAIDER, morale: 65 },
  },
  captain: {
    weaponId: 'great-weapon',
    weaponItemId: 'great-sword',
    armorItemId: 'plate-coat',
    person: { ...RAIDER, morale: 65 },
  },
};

/** Also fits a stored foe, whose names have already been checked against the profile. */
interface Dressed {
  readonly role?: string;
  readonly weaponItemId: string;
  readonly armorItemId: string;
  readonly helmetItemId?: string;
}

/** Old raiders have no role; everybody who wears their coat is a person too. */
export const isHumanFoe = ({ role, armorItemId }: Dressed): boolean =>
  role !== undefined || armorItemId === 'padded-coat';

/** The captain of the farthest lair always has one, so the long road is worth the walk. */
const ALWAYS_NAMED = 'world.raider.lair-tollhouse.captain.';

/** Elsewhere one captain in three carries one, and only his body or his hands show it. */
function namedDefinitionId(worldId: string, foeId: string, foe: Dressed): string | undefined {
  if (foe.role !== 'captain') return undefined;
  const digest = sha256Hex(canonicalJson(['named-foe-v1', worldId, foeId]));
  const draw = (index: number, size: number) =>
    Number.parseInt(digest.slice(index * 8, index * 8 + 8), 16) % size;
  if (!foeId.startsWith(ALWAYS_NAMED) && draw(0, 3) !== 0) return undefined;
  return draw(1, 2) === 0 ? foe.weaponItemId : foe.armorItemId;
}

/**
 * What lies on the ground afterwards: weapon, body armour, then helmet and shield if any. A beast
 * leaves its hide or a bone.
 */
export function foeGear(
  worldId: string,
  foe: Dressed & { readonly entityId: string },
): readonly FoeItem[] | undefined {
  const part = BEASTS[foe.weaponItemId]?.part;
  if (part) return [{ definitionId: part }];
  if (!isHumanFoe(foe)) return undefined;
  const shield = COMPANY_CATALOGUE.items.find(({ id }) => id === foe.weaponItemId)?.requiresOffHand;
  const namedId = namedDefinitionId(worldId, foe.entityId, foe);
  return [foe.weaponItemId, foe.armorItemId, foe.helmetItemId, shield].flatMap((definitionId) => {
    if (definitionId === undefined) return [];
    const named =
      definitionId === namedId ? rollNamedItem(worldId, foe.entityId, definitionId) : undefined;
    return [{ definitionId, ...(named && { named }) }];
  });
}

/** The condition of each item of `foeGear` when so many of the foe's armour points are left. */
export function foeGearConditions(
  gear: readonly FoeItem[],
  foe: { readonly weaponCondition: number },
  armorPoints: number,
): readonly number[] {
  const armor = gear.flatMap((item) => itemMaximumArmor(item) ?? []);
  // A beast is no coat: its hide lies whole, however thick it was in the fight.
  if (armor.length === 0) return gear.map(() => foe.weaponCondition);
  const loss = armor.reduce((sum, points) => sum + points, 0) - armorPoints;
  const worn = wearArmorPieces(armor, loss).values();
  return gear.map((item) =>
    itemMaximumArmor(item) === undefined ? foe.weaponCondition : worn.next().value!,
  );
}

/** Armour and its burden count for a foe exactly as they do for people of a company. */
function wearing(person: Bandit['person'], gear: readonly FoeItem[]) {
  const armor = gear.reduce((sum, item) => sum + (itemMaximumArmor(item) ?? 0), 0);
  const burden = gear.reduce((sum, item) => sum + itemBurden(item), 0);
  const attributes: UnitAttributes = {
    ...person,
    armor,
    stamina: person.stamina - burden,
    initiative: person.initiative - Math.floor(burden / 2),
  };
  const { health, stamina, morale } = attributes;
  return {
    attributes,
    initialPools: { health, stamina, armor, morale },
    armorCondition: armor,
  };
}

export function bandit(
  role: BanditRole,
  position: Hex,
  helmetItemId?: FirstHuntHostileDefinition['helmetItemId'],
): UnnamedFoe {
  const { person, ...gear } = BANDITS[role];
  const worn = [gear.armorItemId, ...(helmetItemId ? [helmetItemId] : [])];
  return {
    role,
    ...gear,
    ...(helmetItemId && { helmetItemId }),
    position,
    ...wearing(
      person,
      worn.map((definitionId) => ({ definitionId })),
    ),
    weaponCondition: 10000,
    doctrine: 'aggressive',
  };
}

/**
 * The foes of a hunt as they stand in this world. Only a captain with a named item differs from
 * the public profile, so nothing that is built from the profile can give him away.
 */
export function huntHostiles(
  worldId: string,
  hostiles: readonly FirstHuntHostileDefinition[],
): readonly FirstHuntHostileDefinition[] {
  return hostiles.map((foe) => {
    const gear = foe.role && foeGear(worldId, foe);
    return gear?.some(({ named }) => named)
      ? { ...foe, ...wearing(BANDITS[foe.role!].person, gear) }
      : foe;
  });
}
