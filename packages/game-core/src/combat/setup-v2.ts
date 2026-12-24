import {
  validateUnitIdentity,
  validateUnitPosition,
  validateCombatMap,
  validateCombatTiles,
  createUnitAdmission,
  validateInteger,
} from './setup-validation.js';
import { invariant } from '../primitives.js';
import {
  M0_WEAPON_IDS,
  COMBAT_SKILL_IDS,
  COMBAT_THREAT_PROFILES,
  type BattleId,
  type CombatMap,
  type CombatSideSetup,
  type CombatUnitSetup,
  type CombatUnitWeapon,
  type CombatCapabilities,
} from './types.js';

export const COMBAT_V2_SCHEMA_VERSION = 2 as const;
export const M1_DOMAIN_BRIDGE_RULESET_ID = 'm1-domain-bridge-v1' as const;
export const M1_DOMAIN_BRIDGE_V2_RULESET_ID = 'm1-domain-bridge-v2' as const;
export const M1_DOMAIN_BRIDGE_V3_RULESET_ID = 'm1-domain-bridge-v3' as const;

export const M1_DOMAIN_BRIDGE_V4_RULESET_ID = 'm1-domain-bridge-v4' as const;
export const M1_DOMAIN_BRIDGE_V5_RULESET_ID = 'm1-domain-bridge-v5' as const;
export const M1_DOMAIN_BRIDGE_V6_RULESET_ID = 'm1-domain-bridge-v6' as const;
export const M1_DOMAIN_BRIDGE_V7_RULESET_ID = 'm1-domain-bridge-v7' as const;

export type BattleSetupV3RulesetId =
  typeof M1_DOMAIN_BRIDGE_V6_RULESET_ID | typeof M1_DOMAIN_BRIDGE_V7_RULESET_ID;

/** Both rulesets retain parties, tactical skills and the same setup schema. */
export function isBattleSetupV3Ruleset(value: unknown): value is BattleSetupV3RulesetId {
  return value === M1_DOMAIN_BRIDGE_V6_RULESET_ID || value === M1_DOMAIN_BRIDGE_V7_RULESET_ID;
}

export function validateCombatCapabilities(
  value: CombatCapabilities | undefined,
  rulesetId: string,
): void {
  if (
    rulesetId !== M1_DOMAIN_BRIDGE_V3_RULESET_ID &&
    rulesetId !== M1_DOMAIN_BRIDGE_V4_RULESET_ID &&
    rulesetId !== M1_DOMAIN_BRIDGE_V5_RULESET_ID &&
    !isBattleSetupV3Ruleset(rulesetId)
  ) {
    invariant(value === undefined, 'Capabilities require bridge-v3');
    return;
  }
  invariant(
    value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === 4 &&
      ['move', 'attack', 'defend', 'retreat'].every(
        (key) => typeof value[key as keyof CombatCapabilities] === 'boolean',
      ),
    'Bridge-v3 requires four boolean capabilities',
  );
}

/** Bridge-v7 knows every habit. A battle stored before the later ones simply names none of them,
 *  so it replays as it did. */
export const isThreatProfile = (value: unknown, rulesetId: unknown): boolean =>
  value === undefined ||
  value === 'mill-slam' ||
  (rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID &&
    COMBAT_THREAT_PROFILES.some((known) => known === value));

const UNIT_WEAPON_BOUNDS = {
  actionPointCost: [1, 4],
  staminaCost: [1, 40],
  baseDamage: [1, 60],
  damageVariance: [0, 20],
  armorPenetrationPercent: [0, 100],
  armorDamagePercent: [0, 250],
} as const;

/** One bounded shape for a weapon's own numbers, shared by battles, stored state and items. */
export function isCombatUnitWeapon(value: unknown): value is CombatUnitWeapon {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return false;
  const { ignoresShieldGuard, ...numbers } = value as Record<string, unknown>;
  const bounds = Object.entries(UNIT_WEAPON_BOUNDS);
  return (
    (!Object.hasOwn(value, 'ignoresShieldGuard') || ignoresShieldGuard === true) &&
    Object.keys(numbers).length === bounds.length &&
    bounds.every(([key, [minimum, maximum]]) => {
      const entry = numbers[key];
      return Number.isSafeInteger(entry) && Number(entry) >= minimum && Number(entry) <= maximum;
    }) &&
    Number(numbers['damageVariance']) < Number(numbers['baseDamage'])
  );
}

/** Only bridge-v7 fights know item numbers; every earlier ruleset keeps its class profiles. */
export function validateUnitWeapon(
  unit: Pick<CombatUnitSetup, 'weaponId' | 'weapon'>,
  rulesetId: string,
): void {
  if (unit.weapon === undefined) return;
  invariant(rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID, 'Item weapon numbers require bridge-v7');
  invariant(unit.weaponId !== 'fists', 'Bare hands have no item weapon numbers');
  invariant(isCombatUnitWeapon(unit.weapon), 'Invalid item weapon numbers');
}

const V2_UNIT_LIMITS = {
  minimum: 2,
  maximum: 12,
} as const;

export interface CombatInitialPoolsV2 {
  readonly health: number;
  readonly armor: number;
  readonly stamina: number;
  readonly morale: number;
}

export interface CombatUnitSetupV2 extends CombatUnitSetup {
  readonly initialPools: CombatInitialPoolsV2;
}

export interface BattleSetupV2 {
  readonly schemaVersion: typeof COMBAT_V2_SCHEMA_VERSION;
  readonly battleId: BattleId;
  readonly rulesetId:
    | typeof M1_DOMAIN_BRIDGE_RULESET_ID
    | typeof M1_DOMAIN_BRIDGE_V2_RULESET_ID
    | typeof M1_DOMAIN_BRIDGE_V3_RULESET_ID
    | typeof M1_DOMAIN_BRIDGE_V4_RULESET_ID
    | typeof M1_DOMAIN_BRIDGE_V5_RULESET_ID;
  readonly seed: number;
  readonly map: CombatMap;
  readonly sides: readonly [CombatSideSetup, CombatSideSetup];
  readonly units: readonly CombatUnitSetupV2[];
}

function validateCurrentPool(current: number, maximum: number, name: string, minimum = 0): void {
  validateInteger(current, name, minimum);
  invariant(current <= maximum, `${name} must not exceed its maximum ${maximum}`);
}

function validateUnitPools(unit: CombatUnitSetupV2): void {
  const { attributes } = unit;
  validateInteger(attributes.health, `${unit.id}.attributes.health`, 1);
  validateInteger(attributes.armor, `${unit.id}.attributes.armor`);
  validateInteger(attributes.stamina, `${unit.id}.attributes.stamina`, 1);
  validateInteger(attributes.initiative, `${unit.id}.attributes.initiative`, 1);
  validateInteger(attributes.accuracy, `${unit.id}.attributes.accuracy`);
  validateInteger(attributes.defense, `${unit.id}.attributes.defense`);
  validateInteger(attributes.morale, `${unit.id}.attributes.morale`, 1);
  invariant(attributes.morale <= 100, `${unit.id}.attributes.morale must be <= 100`);

  invariant(unit.initialPools !== undefined, `${unit.id}.initialPools must be provided`);
  validateCurrentPool(
    unit.initialPools.health,
    attributes.health,
    `${unit.id}.initialPools.health`,
    1,
  );
  validateCurrentPool(unit.initialPools.armor, attributes.armor, `${unit.id}.initialPools.armor`);
  validateCurrentPool(
    unit.initialPools.stamina,
    attributes.stamina,
    `${unit.id}.initialPools.stamina`,
  );
  validateCurrentPool(
    unit.initialPools.morale,
    attributes.morale,
    `${unit.id}.initialPools.morale`,
    1,
  );
}

export function validateBattleSetupV2(setup: BattleSetupV2): BattleSetupV2 {
  invariant(
    setup.schemaVersion === COMBAT_V2_SCHEMA_VERSION,
    `V2 battle setup schemaVersion must be ${COMBAT_V2_SCHEMA_VERSION}`,
  );
  invariant(
    setup.rulesetId === M1_DOMAIN_BRIDGE_RULESET_ID ||
      setup.rulesetId === M1_DOMAIN_BRIDGE_V2_RULESET_ID ||
      setup.rulesetId === M1_DOMAIN_BRIDGE_V3_RULESET_ID ||
      setup.rulesetId === M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
      setup.rulesetId === M1_DOMAIN_BRIDGE_V5_RULESET_ID,
    `V2 battle setup ruleset must be ${M1_DOMAIN_BRIDGE_RULESET_ID} or ${M1_DOMAIN_BRIDGE_V2_RULESET_ID}`,
  );
  invariant(setup.battleId.length > 0, 'Battle id must not be empty');
  invariant(Number.isSafeInteger(setup.seed), 'Battle seed must be a safe integer');
  invariant(setup.sides.length === 2, 'V2 battle requires exactly two sides');
  invariant(
    setup.units.length >= V2_UNIT_LIMITS.minimum && setup.units.length <= V2_UNIT_LIMITS.maximum,
    `V2 battle must contain ${V2_UNIT_LIMITS.minimum}-${V2_UNIT_LIMITS.maximum} real units`,
  );

  const tactical =
    setup.rulesetId === M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
    setup.rulesetId === M1_DOMAIN_BRIDGE_V5_RULESET_ID;
  if (tactical) validateCombatTiles(setup.map);
  const { mapKeys, blockedKeys } = validateCombatMap(setup.map);
  const { sideIds, unitIds, occupied, unitsPerSide } = createUnitAdmission(
    setup.sides,
    mapKeys,
    blockedKeys,
  );
  for (const unit of setup.units) {
    validateUnitIdentity(unit, unitIds, sideIds);
    if (tactical) {
      validatePersistentTacticalInputs(unit, setup.rulesetId);
    } else {
      invariant(
        unit.trainedMelee === undefined && unit.incorporeal === undefined,
        'Prototype combat traits require sprite-prototype-v1',
      );
    }
    unitsPerSide.set(unit.sideId, (unitsPerSide.get(unit.sideId) ?? 0) + 1);

    validateUnitPosition(unit, mapKeys, blockedKeys, occupied);

    invariant(
      (M0_WEAPON_IDS as readonly string[]).includes(unit.weaponId) ||
        ((setup.rulesetId === M1_DOMAIN_BRIDGE_V3_RULESET_ID || tactical) &&
          unit.weaponId === 'fists'),
      `Unsupported V2 weapon profile: ${unit.weaponId}`,
    );
    validateUnitWeapon(unit, setup.rulesetId);
    validateCombatCapabilities(unit.capabilities, setup.rulesetId);
    validateUnitPools(unit);
  }

  for (const side of setup.sides) {
    invariant((unitsPerSide.get(side.id) ?? 0) > 0, `Side ${side.id} must have at least one unit`);
  }

  return setup;
}

/**
 * Learned rank-one orders a player fighter may bring into battle. Bridge-v7 admits one from
 * Defense and one from the weapon. The kernel already resolves any number of known orders,
 * so the wider admission changes no stored v7 battle or replay.
 */
export function campaignOrderLimit(rulesetId: unknown): 0 | 1 | 2 {
  if (rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID) return 2;
  return rulesetId === M1_DOMAIN_BRIDGE_V6_RULESET_ID ? 1 : 0;
}

export function validCampaignRanks(ranks: unknown, orderLimit: number): boolean {
  if (
    !ranks ||
    typeof ranks !== 'object' ||
    Array.isArray(ranks) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(ranks))
  )
    return false;
  const entries = Object.entries(ranks);
  return (
    entries.length <= orderLimit &&
    entries.every(([id, rank]) => rank === 1 && COMBAT_SKILL_IDS.some((known) => known === id))
  );
}

export function validatePersistentTacticalInputs(
  unit: CombatUnitSetup,
  rulesetId: string,
  party?: 'player' | 'npc',
): void {
  invariant(
    validCampaignRanks(unit.skillRanks, party === 'player' ? campaignOrderLimit(rulesetId) : 0),
    'Unmapped campaign skills are unavailable',
  );
  invariant(
    unit.trainedMelee === undefined &&
      unit.incorporeal === undefined &&
      (party === 'npc'
        ? isThreatProfile(unit.threatProfile, rulesetId)
        : unit.threatProfile === undefined),
    'Unmapped campaign traits are unavailable',
  );
  invariant(
    ['human', 'beast', 'steady'].includes(unit.moralePolicy ?? ''),
    'Tactical bridge requires a morale policy',
  );
}
