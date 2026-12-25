import {
  M1_DOMAIN_BRIDGE_RULESET_ID,
  M1_DOMAIN_BRIDGE_V3_RULESET_ID,
  M1_DOMAIN_BRIDGE_V4_RULESET_ID,
  M1_DOMAIN_BRIDGE_V5_RULESET_ID,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
} from '../combat/setup-v2.js';
import { COMBAT_SKILLS } from '../combat/skills.js';
import type {
  WeaponId,
  CombatCapabilities,
  CombatSkillRanks,
  CombatUnitWeapon,
} from '../combat/types.js';
import { traitBonus } from './backgrounds.js';
import { COMPANY_CATALOGUE } from './definitions.js';
import { snapshotJson } from './input.js';
import { person, requireLifecycle } from './lifecycle-state.js';
import { itemBurden, itemDefense, itemMaximumArmor, itemWeaponNumbers } from './named-items.js';
import { equippedWeaponContext, evaluatePerkEffects, perkOrder } from './perk-effects.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import {
  activeConditions,
  conditionDefinition,
  itemDefinition,
  physicalItem,
  physicalVitals,
  requirePhysical,
} from './physical-state.js';
import { skillLevel } from './skill-progress.js';

export const COMBAT_PROJECTION_SCHEMA_VERSION = 1 as const;
const BASE_HEALTH = 60;
const BASE_STAMINA = 80;

type ArmorSlot = 'HEAD' | 'BODY';
export interface CombatArmorProjection {
  readonly itemId: string;
  readonly definitionId: string;
  readonly slot: ArmorSlot;
  readonly maximumArmor: number;
  readonly currentArmor: number;
}
export interface CharacterCombatProjection {
  readonly schemaVersion: typeof COMBAT_PROJECTION_SCHEMA_VERSION;
  readonly catalogueVersion: string;
  readonly domainRulesetId: string;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_RULESET_ID;
  readonly characterId: string;
  readonly weapon: {
    readonly itemId: string;
    readonly requiredOffHandItemId: string | null;
    readonly definitionId: string;
    readonly profileId: WeaponId;
    readonly skillId: string;
  };
  readonly armor: readonly CombatArmorProjection[];
  readonly conditionIds: readonly string[];
  readonly contributingPerkIds: readonly string[];
  readonly attributes: {
    readonly accuracy: number;
    readonly armor: number;
    readonly defense: number;
    readonly health: number;
    readonly initiative: number;
    readonly stamina: number;
  };
  readonly current: {
    readonly health: number;
    readonly armor: number;
    readonly stamina: number;
  };
}

export interface CharacterCombatProjectionV3 extends Omit<
  CharacterCombatProjection,
  'schemaVersion' | 'combatRulesetId' | 'weapon'
> {
  readonly schemaVersion: 3;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_V3_RULESET_ID;
  readonly weapon:
    | CharacterCombatProjection['weapon']
    | {
        readonly profileId: 'fists';
        readonly itemId: null;
        readonly definitionId: null;
        readonly requiredOffHandItemId: null;
        readonly skillId: null;
      };
  readonly capabilities: CombatCapabilities;
}

export interface CharacterCombatProjectionV4 extends Omit<
  CharacterCombatProjectionV3,
  'schemaVersion' | 'combatRulesetId'
> {
  readonly schemaVersion: 4;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_V4_RULESET_ID;
  readonly skillRanks: Readonly<Record<string, never>>;
  readonly moralePolicy: 'human';
}

export interface CharacterCombatProjectionV5 extends Omit<
  CharacterCombatProjectionV4,
  'schemaVersion' | 'combatRulesetId'
> {
  readonly schemaVersion: 5;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_V5_RULESET_ID;
}

export interface CharacterCombatProjectionV6 extends Omit<
  CharacterCombatProjectionV5,
  'schemaVersion' | 'combatRulesetId' | 'skillRanks'
> {
  readonly schemaVersion: 6;
  readonly skillRanks: CombatSkillRanks;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_V6_RULESET_ID;
}

export interface CharacterCombatProjectionV7 extends Omit<
  CharacterCombatProjectionV6,
  'schemaVersion' | 'combatRulesetId' | 'weapon'
> {
  readonly schemaVersion: 7;
  readonly combatRulesetId: typeof M1_DOMAIN_BRIDGE_V7_RULESET_ID;
  /** `numbers` is present only for an item that defines its own. */
  readonly weapon: CharacterCombatProjectionV6['weapon'] & { readonly numbers?: CombatUnitWeapon };
}

function owned<T>(value: T): T {
  const copy = snapshotJson(value);
  requirePhysical(copy !== undefined, 'INVALID_STATE');
  return copy as T;
}

function tacticalProjectionVersion(version: 4 | 5) {
  return version === 5
    ? { schemaVersion: 5 as const, combatRulesetId: M1_DOMAIN_BRIDGE_V5_RULESET_ID }
    : { schemaVersion: 4 as const, combatRulesetId: M1_DOMAIN_BRIDGE_V4_RULESET_ID };
}

function equippedArmor(
  root: MaterializedCompanyState,
  characterId: string,
): {
  readonly armor: readonly CombatArmorProjection[];
  readonly burden: number;
  readonly defense: number;
} {
  const occupied = new Set<ArmorSlot>();
  let burden = 0;
  let defense = 0;
  const projected: CombatArmorProjection[] = [];
  for (const item of root.physical.items) {
    if (
      item.tombstone !== null ||
      item.equipped?.characterId !== characterId ||
      !item.equipped.slots.some((slot) => slot === 'HEAD' || slot === 'BODY')
    )
      continue;
    const definition = itemDefinition(item);
    const armorSlots = item.equipped.slots.filter(
      (slot): slot is ArmorSlot => slot === 'HEAD' || slot === 'BODY',
    );
    const slot = armorSlots[0];
    const maximumArmor = itemMaximumArmor(item);
    requirePhysical(
      definition.kind === 'armor' &&
        maximumArmor !== undefined &&
        slot !== undefined &&
        armorSlots.length === 1 &&
        item.equipped.slots.length === 1 &&
        definition.slot === slot &&
        !occupied.has(slot) &&
        item.maximumCondition === maximumArmor &&
        item.currentCondition >= 0 &&
        item.currentCondition <= maximumArmor,
      'INVALID_STATE',
    );
    occupied.add(slot);
    burden += itemBurden(item);
    defense += itemDefense(item);
    projected.push({
      itemId: item.itemId,
      definitionId: item.definitionId,
      slot,
      maximumArmor,
      currentArmor: item.currentCondition,
    });
  }
  return {
    armor: projected.sort((a, b) => (a.slot === b.slot ? 0 : a.slot < b.slot ? -1 : 1)),
    burden,
    defense,
  };
}

export function combatHandLoadout(root: MaterializedCompanyState, characterId: string) {
  const weapon = equippedWeaponContext(root, characterId);
  if (weapon) return { kind: 'armed', weapon } as const;
  const occupied = root.physical.items.some(
    (item) =>
      item.tombstone === null &&
      item.equipped?.characterId === characterId &&
      item.equipped.slots.some((slot) => slot === 'MAIN_HAND' || slot === 'OFF_HAND'),
  );
  return { kind: occupied ? 'incomplete' : 'unarmed', weapon: null } as const;
}

/**
 * Orders this fighter can give with the weapon in hand: at most one from Defense 3 and
 * one from the weapon's own discipline. Bridge-v6 fights know only the Defense 3 order.
 */
function knownOrders(
  perkIds: readonly string[],
  weapon: Pick<CharacterCombatProjectionV3['weapon'], 'profileId' | 'skillId'>,
  version: 6 | 7,
) {
  return COMBAT_SKILLS.flatMap(({ skillId, equipment }) => {
    if (!equipment.some((id) => id === weapon.profileId)) return [];
    const perk = COMPANY_CATALOGUE.perks.find(
      (entry) =>
        perkIds.includes(entry.id) &&
        perkOrder(entry.id) === skillId &&
        (entry.skillId === 'defense' || (version === 7 && entry.skillId === weapon.skillId)),
    );
    return perk ? [{ skillId, perkId: perk.id }] : [];
  });
}

/**
 * G03 finite projection only. Morale belongs to G04; placement/binding belongs to G05.
 * Kernel weapon-profile modifiers and kernel wounds are deliberately not materialized here.
 */
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
): CharacterCombatProjection;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version: 3,
): CharacterCombatProjectionV3;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version: 4,
): CharacterCombatProjectionV4;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version: 5,
): CharacterCombatProjectionV5;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version: 6,
): CharacterCombatProjectionV6;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version: 3 | 4 | 5 | 6 | 7,
):
  | CharacterCombatProjectionV3
  | CharacterCombatProjectionV4
  | CharacterCombatProjectionV5
  | CharacterCombatProjectionV6
  | CharacterCombatProjectionV7;
export function projectCharacterCombat(
  root: MaterializedCompanyState,
  characterId: string,
  version?: 3 | 4 | 5 | 6 | 7,
):
  | CharacterCombatProjection
  | CharacterCombatProjectionV3
  | CharacterCombatProjectionV4
  | CharacterCombatProjectionV5
  | CharacterCombatProjectionV6
  | CharacterCombatProjectionV7 {
  const character = person(root.lifecycle, characterId);
  const { kind, weapon } = combatHandLoadout(root, characterId);
  const unarmed = version !== undefined && kind === 'unarmed';
  requirePhysical(weapon || unarmed, 'INVALID_STATE');
  const vitals = physicalVitals(root.physical, characterId);
  const perk = evaluatePerkEffects(root, { kind: 'CHARACTER', characterId, task: 'NONE' });
  const { armor, burden, defense: armorDefense } = equippedArmor(root, characterId);
  const conditions = activeConditions(root.physical, characterId)
    .map((instance) => ({ instance, definition: conditionDefinition(instance) }))
    .sort((a, b) => (a.instance.conditionId < b.instance.conditionId ? -1 : 1));
  const level = (skillId: string) => skillLevel(character.skills[skillId] ?? 0);
  const accuracyCondition = conditions.reduce((sum, entry) => sum + entry.definition.accuracy, 0);
  const initiativeCondition = conditions.reduce(
    (sum, entry) => sum + entry.definition.initiative,
    0,
  );
  const defenseCondition = conditions.reduce(
    (sum, entry) => sum + (entry.definition.defense ?? 0),
    0,
  );
  const maximumHealth = Math.max(1, BASE_HEALTH + traitBonus(character.traitIds, 'health'));
  const maximumStamina = Math.max(1, BASE_STAMINA + perk.additive.maxStamina - burden);
  const maximumArmor = armor.reduce((sum, entry) => sum + entry.maximumArmor, 0);
  const currentArmor = armor.reduce((sum, entry) => sum + entry.currentArmor, 0);
  const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === weapon?.definitionId);
  requireLifecycle(
    unarmed ||
      (weapon &&
        definition?.enabled &&
        definition.kind === 'weapon' &&
        definition.weaponProfile === weapon.profileId &&
        definition.skillId === weapon.skillId),
    'INVALID_STATE',
  );

  const equipped = weapon
    ? {
        itemId: weapon.itemId,
        requiredOffHandItemId: weapon.requiredOffHandItemId,
        definitionId: weapon.definitionId,
        profileId: weapon.profileId,
        skillId: weapon.skillId,
      }
    : null;
  const base = {
    schemaVersion: COMBAT_PROJECTION_SCHEMA_VERSION,
    catalogueVersion: COMPANY_CATALOGUE.version,
    domainRulesetId: COMPANY_CATALOGUE.rulesetId,
    combatRulesetId: M1_DOMAIN_BRIDGE_RULESET_ID,
    characterId,
    weapon: equipped,
    armor,
    conditionIds: conditions.map(({ instance }) => instance.conditionId),
    contributingPerkIds: perk.contributingPerkIds,
    attributes: {
      accuracy: Math.max(
        0,
        20 +
          (weapon ? Math.floor(level(weapon.skillId) / 2) : 0) +
          perk.additive.accuracy +
          accuracyCondition +
          traitBonus(character.traitIds, 'accuracy'),
      ),
      armor: maximumArmor,
      defense: Math.max(
        0,
        5 +
          Math.floor(level('defense') / 4) +
          perk.additive.defense +
          defenseCondition +
          armorDefense +
          traitBonus(character.traitIds, 'defense'),
      ),
      health: maximumHealth,
      initiative: Math.max(
        1,
        40 +
          perk.additive.initiative +
          initiativeCondition +
          traitBonus(character.traitIds, 'initiative') -
          Math.floor(burden / 2),
      ),
      stamina: maximumStamina,
    },
    current: {
      health: Math.min(vitals.currentHealth, maximumHealth),
      armor: Math.min(currentArmor, maximumArmor),
      stamina: Math.min(vitals.currentStamina, maximumStamina),
    },
  };
  if (version === 3 || version === 4 || version === 5 || version === 6 || version === 7) {
    const immobile = conditions.some(({ definition }) => definition.id === 'critical-bleed');
    const projected: CharacterCombatProjectionV3 = {
      ...base,
      schemaVersion: 3,
      combatRulesetId: M1_DOMAIN_BRIDGE_V3_RULESET_ID,
      weapon: equipped ?? {
        profileId: 'fists',
        itemId: null,
        definitionId: null,
        requiredOffHandItemId: null,
        skillId: null,
      },
      capabilities: { move: !immobile, attack: true, defend: true, retreat: !immobile },
    };
    if (version === 6 || version === 7) {
      const orders = knownOrders(character.perks, projected.weapon, version);
      const numbers =
        version === 7 && weapon
          ? itemWeaponNumbers(physicalItem(root.physical, weapon.itemId))
          : undefined;
      return owned({
        ...projected,
        ...(numbers ? { weapon: { ...projected.weapon, numbers } } : {}),
        ...(version === 7
          ? {
              schemaVersion: 7 as const,
              combatRulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
            }
          : {
              schemaVersion: 6 as const,
              combatRulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
            }),
        contributingPerkIds: [
          ...perk.contributingPerkIds,
          ...orders.map(({ perkId }) => perkId),
        ].sort(),
        skillRanks: Object.fromEntries(orders.map(({ skillId }) => [skillId, 1 as const])),
        moralePolicy: 'human' as const,
      });
    }
    return version === 4 || version === 5
      ? owned({
          ...projected,
          ...tacticalProjectionVersion(version),
          skillRanks: {},
          moralePolicy: 'human',
        })
      : owned(projected);
  }
  requirePhysical(weapon, 'INVALID_STATE');
  return owned({ ...base, weapon: equipped! });
}
