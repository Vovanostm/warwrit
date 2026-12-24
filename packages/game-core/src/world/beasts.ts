import type {
  CombatThreatProfile,
  CombatUnitWeapon,
  Hex,
  UnitAttributes,
} from '../combat/types.js';
import type { FirstHuntHostileDefinition } from './population.js';

export type BeastKind = 'boar' | 'grave-beast' | 'bear' | 'bones';

interface Beast {
  readonly weaponItemId: FirstHuntHostileDefinition['weaponItemId'];
  readonly armorItemId: FirstHuntHostileDefinition['armorItemId'];
  readonly weapon: CombatUnitWeapon;
  readonly attributes: UnitAttributes;
  readonly habit: CombatThreatProfile;
  /** Beasts may lose heart; a lone bear and dry bones never do. */
  readonly moralePolicy: 'beast' | 'steady';
}

/**
 * One habit each, see combat/habits.ts. Released numbers never change: a stronger beast comes as
 * a new kind. They are provisional and come from simulated battles, see SANDBOX-DEPTH.md.
 */
const BEASTS: Readonly<Record<BeastKind, Beast>> = {
  boar: {
    weaponItemId: 'boar-tusks',
    armorItemId: 'thick-hide',
    habit: 'charge',
    moralePolicy: 'beast',
    weapon: {
      actionPointCost: 1,
      staminaCost: 14,
      baseDamage: 18,
      damageVariance: 4,
      armorPenetrationPercent: 20,
      armorDamagePercent: 100,
    },
    attributes: {
      accuracy: 20,
      defense: 4,
      health: 60,
      stamina: 100,
      armor: 15,
      morale: 90,
      initiative: 50,
    },
  },
  'grave-beast': {
    weaponItemId: 'grave-claws',
    armorItemId: 'thick-hide',
    habit: 'scavenge',
    moralePolicy: 'beast',
    weapon: {
      actionPointCost: 3,
      staminaCost: 12,
      baseDamage: 19,
      damageVariance: 4,
      armorPenetrationPercent: 20,
      armorDamagePercent: 70,
    },
    attributes: {
      accuracy: 22,
      defense: 10,
      health: 50,
      stamina: 90,
      armor: 5,
      morale: 90,
      initiative: 46,
    },
  },
  bear: {
    weaponItemId: 'bear-claws',
    armorItemId: 'thick-hide',
    habit: 'maul',
    moralePolicy: 'steady',
    weapon: {
      actionPointCost: 3,
      staminaCost: 14,
      baseDamage: 26,
      damageVariance: 5,
      armorPenetrationPercent: 30,
      armorDamagePercent: 130,
    },
    attributes: {
      accuracy: 28,
      defense: 2,
      health: 170,
      stamina: 120,
      armor: 30,
      morale: 100,
      initiative: 36,
    },
  },
  bones: {
    weaponItemId: 'bare-bones',
    armorItemId: 'dry-bones',
    habit: 'bones',
    moralePolicy: 'steady',
    weapon: {
      actionPointCost: 3,
      staminaCost: 10,
      baseDamage: 22,
      damageVariance: 4,
      armorPenetrationPercent: 20,
      armorDamagePercent: 90,
    },
    attributes: {
      accuracy: 22,
      defense: 6,
      health: 45,
      stamina: 100,
      armor: 25,
      morale: 100,
      initiative: 30,
    },
  },
};

const beastOf = (weaponItemId: string): Beast | undefined =>
  Object.values(BEASTS).find((entry) => entry.weaponItemId === weaponItemId);

export function beast(
  kind: BeastKind,
  position: Hex,
): Omit<FirstHuntHostileDefinition, 'entityId'> {
  const { weaponItemId, armorItemId, attributes } = BEASTS[kind];
  const { health, stamina, armor, morale } = attributes;
  return {
    weaponItemId,
    weaponId: 'raider',
    armorItemId,
    position,
    attributes,
    initialPools: { health, stamina, armor, morale },
    armorCondition: armor,
    weaponCondition: 10000,
    doctrine: 'aggressive',
  };
}

/** How this foe fights, when it is one of these beasts. */
export function beastInBattle(weaponItemId: string) {
  const known = beastOf(weaponItemId);
  return (
    known && {
      weapon: known.weapon,
      moralePolicy: known.moralePolicy,
      threatProfile: known.habit,
    }
  );
}
