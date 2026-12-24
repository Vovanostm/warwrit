import { isCombatUnitWeapon } from '../combat/setup-v2.js';
import { COMBAT_SKILL_IDS, type CombatSkillId } from '../combat/types.js';
import {
  array,
  bool,
  choice,
  freezeRegistry,
  id,
  snapshotJson,
  natural,
  object,
  optional,
  unsigned,
} from './input.js';
import type { ValueOf } from './input.js';
import { COMPANY_CATALOGUE_VERSION, COMPANY_RULESET_ID } from './model.js';

export const EQUIPMENT_SLOTS = Object.freeze([
  'HEAD',
  'BODY',
  'MAIN_HAND',
  'OFF_HAND',
  'BELT',
] as const);
const effect = object({
  attribute: choice(
    ...COMBAT_SKILL_IDS,
    'accuracy',
    'initiative',
    'defense',
    'maxStamina',
    'careRecoveryBps',
    'careCostBps',
    'studyDurationBps',
    'trainingCostBps',
    'startingMorale',
    'trainingDurationBps',
  ),
  value: natural(-10000, 20000),
});
const skill = object({ id, enabled: bool });
export const perkMilestones = [3, 5, 10, 15, 25, 60] as const;
const perk = object({
  id,
  skillId: id,
  milestone: choice(...perkMilestones),
  condition: optional(choice('intact', 'exposed', 'tired')),
  option: choice('a', 'b', ...COMBAT_SKILL_IDS, 'accuracy', 'initiative', 'defense'),
  effect,
});
const item = object({
  id,
  kind: choice('weapon', 'shield', 'armor', 'consumable', 'book', 'permission', 'trophy', 'part'),
  weightG: natural(),
  stackMax: natural(1),
  enabled: bool,
  slot: optional(choice(...EQUIPMENT_SLOTS)),
  hands: optional(choice(1, 2)),
  skillId: optional(id),
  weaponProfile: optional(choice('sword-shield', 'spear', 'great-weapon', 'bow', 'raider')),
  requiresOffHand: optional(id),
  maxArmor: optional(natural()),
  /** Better gear only; an item without a tier is ordinary tier 1 equipment. */
  tier: optional(choice(2, 3, 4)),
  /** Maximum stamina the wearer loses in battle; half of it also slows initiative. */
  burden: optional(natural()),
  /** Replaces the class profile numbers. Reach, accuracy and defense stay with the class. */
  weaponNumbers: optional(
    object({
      actionPointCost: natural(1),
      staminaCost: natural(1),
      baseDamage: natural(1),
      damageVariance: natural(),
      armorPenetrationPercent: natural(),
      armorDamagePercent: natural(),
      ignoresShieldGuard: optional(choice(true)),
    }),
  ),
  workId: optional(id),
  foodUnits: optional(natural(1)),
  repairArmorPoints: optional(natural(1)),
  careIds: optional(array(id, 1, 3, true)),
});
const work = object({
  id,
  version: natural(1),
  sectionId: id,
  durationTicks: unsigned,
  skillId: id,
  finiteXp: natural(),
  requiresLevel: natural(0, 100),
  factId: id,
});
const method = object({
  id,
  enabled: bool,
  target: id,
  xp: optional(natural()),
  interval: choice('EVENT', 'CAMPAIGN_DAY', 'FINITE_SECTION'),
});
const care = object({ id, enabled: bool, permitItemId: optional(id) });
const condition = object({
  id,
  category: choice('REST_RECOVERABLE', 'TREATMENT_REQUIRED_STABLE', 'CRITICAL', 'PERMANENT'),
  recoveryTicks: optional(unsigned),
  deadlineTicks: optional(unsigned),
  careId: optional(id),
  initiative: natural(-100, 100),
  accuracy: natural(-100, 100),
  defense: optional(natural(-100, 100)),
  deniedCapabilities: array(
    choice('travel', 'basicWork', 'localDuty', 'lead', 'study'),
    0,
    5,
    true,
  ),
});
const body = object({
  id,
  slots: array(choice(...EQUIPMENT_SLOTS), 1, 5, true),
  beltSlots: natural(1),
  capacityG: natural(1),
});
const species = object({ id, enabled: bool, bodyId: id, adultAtDays: natural(1) });
const origin = object({
  id,
  contactRespect: natural(0, 100),
  contactRivalry: natural(0, 100),
  cashCrowns: natural(),
  skillId: id,
  skillBonus: natural(),
  debtCrowns: natural(),
  hookId: id,
  familyStoryIds: array(id, 1, 3, true),
});
const family = object({ id, relativeCount: natural(0, 2), ageDays: optional(natural()) });
const candidateTemplate = object({
  id,
  skills: array(object({ skillId: id, level: natural(0, 100) }), 1),
  gearIds: array(id, 1, 6, true),
});
const openingProfile = object({
  id,
  leaderBaseLevel: natural(0, 100),
  defaultAptitudeBps: natural(1),
  candidateAgeMinDays: natural(1),
  candidateAgeMaxDays: natural(1),
  variation: natural(),
  signingCrowns: natural(),
  dailyWageMilli: unsigned,
  leaderGearIds: array(id, 1, 6, true),
  sharedItems: array(object({ definitionId: id, quantity: natural(1) })),
});
const catalogueSections = {
  skills: array(skill, 1),
  perks: array(perk),
  items: array(item),
  works: array(work),
  methods: array(method),
  cares: array(care),
  conditions: array(condition),
  bodies: array(body),
  species: array(species),
  origins: array(origin),
  familyStories: array(family),
  candidateTemplates: array(candidateTemplate),
  openingProfiles: array(openingProfile),
};
export const catalogueInput = freezeRegistry(
  object({
    schemaVersion: choice(1),
    version: id,
    rulesetId: id,
    productionBalanceApproved: choice(false),
    ...catalogueSections,
  }),
);
export type CompanyCatalogue = ValueOf<typeof catalogueInput>;
export type CatalogueSection = keyof typeof catalogueSections;
export const CATALOGUE_SECTIONS = Object.freeze(
  Object.keys(catalogueSections) as CatalogueSection[],
);

const skillIds = [
  'blades',
  'polearms',
  'heavy',
  'archery',
  'defense',
  'medicine',
  'scholarship',
  'leadership',
] as const;
const perkEffects = {
  blades: ['accuracy', 'initiative', 3, 5, 3, 5],
  polearms: ['accuracy', 'defense', 3, 5, 3, 5],
  heavy: ['accuracy', 'maxStamina', 3, 5, 5, 7],
  archery: ['accuracy', 'initiative', 3, 5, 3, 5],
  defense: ['defense', 'maxStamina', 3, 5, 5, 7],
  medicine: ['careRecoveryBps', 'careCostBps', 11000, 12000, 9000, 8000],
  scholarship: ['studyDurationBps', 'trainingCostBps', 9000, 8000, 9000, 8000],
  leadership: ['startingMorale', 'trainingDurationBps', 3, 5, 9000, 8000],
} as const;
// Version new persisted perk IDs independently. V1 selections and frozen battle
// and training inputs retain their original meaning and catalogue identity.
type EarlyAttribute = 'accuracy' | 'defense' | 'initiative' | 'maxStamina';
type Bonus = readonly [EarlyAttribute, number];
function combatPair(
  skillId: 'blades' | 'polearms' | 'heavy' | 'archery' | 'defense',
  milestone: 5 | 10 | 15,
  first: Bonus,
  second: Bonus,
): CompanyCatalogue['perks'] {
  return ([first, second] as const).map(([attribute, value], index) => {
    const option = index === 0 ? 'a' : 'b';
    return {
      id: `v2-${skillId}-${milestone}-${option}`,
      skillId,
      milestone,
      option,
      effect: { attribute, value },
      ...(milestone === 10 && {
        condition: index === 0 ? ('intact' as const) : ('exposed' as const),
      }),
      ...(milestone === 15 && index === 1 && { condition: 'tired' as const }),
    };
  });
}
type Lesson = readonly [CombatSkillId | 'accuracy' | 'initiative' | 'defense', number];
/** An order is known or not, so its value is always one. */
const ORDER = 1;
function v4Perks(
  skillId: 'blades' | 'polearms' | 'heavy' | 'archery' | 'defense',
  milestone: 5 | 15,
  ...lessons: readonly Lesson[]
): CompanyCatalogue['perks'] {
  return lessons.map(([attribute, value]) => ({
    id: `v4-${skillId}-${milestone}-${attribute}`,
    skillId,
    milestone,
    option: attribute,
    effect: { attribute, value },
  }));
}
const familyIds = ['no-present-kin', 'adult-sibling-home', 'younger-sibling-home'];

/** Finite data reconstructed from reci8qK8KmIhPzasI, with recuq6OOuKnmc1yJL D09. */
export const COMPANY_CATALOGUE: CompanyCatalogue = freezeRegistry({
  schemaVersion: 1,
  version: COMPANY_CATALOGUE_VERSION,
  rulesetId: COMPANY_RULESET_ID,
  productionBalanceApproved: false,
  skills: [
    ...skillIds.map((id) => ({ id, enabled: true })),
    { id: 'alchemy-test', enabled: false },
  ],
  perks: [
    ...skillIds.flatMap((skillId) =>
      ([25, 60] as const).flatMap((milestone) => {
        const [a, b, a25, a60, b25, b60] = perkEffects[skillId];
        return (
          [
            { option: 'a', attribute: a, value: milestone === 25 ? a25 : a60 },
            { option: 'b', attribute: b, value: milestone === 25 ? b25 : b60 },
          ] as const
        ).map(({ option, attribute, value }) => ({
          id: `${skillId}-${milestone}-${option}`,
          skillId,
          milestone,
          option,
          effect: { attribute, value },
        }));
      }),
    ),
    ...COMBAT_SKILL_IDS.map((skill) => ({
      id: `v3-technique-${skill}`,
      skillId: 'defense',
      milestone: 3 as const,
      option: skill,
      effect: { attribute: skill, value: 1 },
    })),
    // Level 5 opens the weapon's own order or a standing bonus. Level 15 repeats both
    // lessons, so a fighter can take the one passed over (see fighterPerkTree).
    ...v4Perks('blades', 5, ['armor-pressure', ORDER]),
    ...v4Perks('blades', 15, ['armor-pressure', ORDER], ['initiative', 3]),
    ...v4Perks('polearms', 5, ['reach-thrust', ORDER], ['accuracy', 5]),
    ...v4Perks('polearms', 15, ['reach-thrust', ORDER], ['accuracy', 5]),
    ...v4Perks('archery', 5, ['aimed-shot', ORDER], ['accuracy', 5]),
    ...v4Perks('archery', 15, ['aimed-shot', ORDER], ['accuracy', 5]),
    ...v4Perks('heavy', 15, ['initiative', 3], ['defense', 2]),
    ...v4Perks('defense', 5, ['initiative', 3]),
    ...v4Perks('defense', 15, ['initiative', 3], ['defense', 2]),
    ...combatPair('blades', 5, ['defense', 2], ['initiative', 3]),
    ...combatPair('blades', 10, ['accuracy', 2], ['defense', 5]),
    ...combatPair('blades', 15, ['maxStamina', 4], ['accuracy', 6]),
    ...combatPair('polearms', 5, ['accuracy', 2], ['initiative', 3]),
    ...combatPair('polearms', 10, ['defense', 2], ['initiative', 6]),
    ...combatPair('polearms', 15, ['maxStamina', 4], ['defense', 6]),
    ...combatPair('heavy', 5, ['initiative', 3], ['defense', 2]),
    ...combatPair('heavy', 10, ['maxStamina', 4], ['accuracy', 5]),
    ...combatPair('heavy', 15, ['accuracy', 2], ['initiative', 7]),
    ...combatPair('archery', 5, ['accuracy', 2], ['maxStamina', 4]),
    ...combatPair('archery', 10, ['defense', 2], ['initiative', 6]),
    ...combatPair('archery', 15, ['initiative', 3], ['accuracy', 6]),
    ...combatPair('defense', 5, ['maxStamina', 4], ['defense', 2]),
    ...combatPair('defense', 10, ['defense', 2], ['initiative', 6]),
    ...combatPair('defense', 15, ['initiative', 3], ['defense', 6]),
  ],
  items: (
    [
      {
        id: 'sword',
        kind: 'weapon',
        weightG: 1600,
        slot: 'MAIN_HAND',
        hands: 1,
        skillId: 'blades',
        weaponProfile: 'sword-shield',
        requiresOffHand: 'shield',
      },
      { id: 'shield', kind: 'shield', weightG: 3500, slot: 'OFF_HAND' },
      {
        id: 'spear',
        kind: 'weapon',
        weightG: 2600,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'polearms',
        weaponProfile: 'spear',
      },
      {
        id: 'great-weapon',
        kind: 'weapon',
        weightG: 3800,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'heavy',
        weaponProfile: 'great-weapon',
      },
      {
        id: 'bow',
        kind: 'weapon',
        weightG: 1500,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'archery',
        weaponProfile: 'bow',
      },
      {
        id: 'raider-weapon',
        kind: 'weapon',
        weightG: 1500,
        slot: 'MAIN_HAND',
        hands: 1,
        skillId: 'blades',
        weaponProfile: 'raider',
      },
      {
        id: 'simple-helmet',
        kind: 'armor',
        weightG: 2000,
        slot: 'HEAD',
        maxArmor: 20,
      },
      {
        id: 'padded-coat',
        kind: 'armor',
        weightG: 5000,
        slot: 'BODY',
        maxArmor: 40,
      },
      // Provisional numbers of SANDBOX-DEPTH section 3. The table gives no weapon weights,
      // so each weapon weighs as much as the ordinary one of its class.
      {
        id: 'war-axe',
        kind: 'weapon',
        weightG: 1500,
        slot: 'MAIN_HAND',
        hands: 1,
        skillId: 'blades',
        weaponProfile: 'raider',
        tier: 2,
        weaponNumbers: {
          actionPointCost: 3,
          staminaCost: 14,
          baseDamage: 24,
          damageVariance: 4,
          armorPenetrationPercent: 20,
          armorDamagePercent: 110,
          ignoresShieldGuard: true,
        },
      },
      {
        id: 'war-spear',
        kind: 'weapon',
        weightG: 2600,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'polearms',
        weaponProfile: 'spear',
        tier: 2,
        weaponNumbers: {
          actionPointCost: 3,
          staminaCost: 15,
          baseDamage: 23,
          damageVariance: 3,
          armorPenetrationPercent: 20,
          armorDamagePercent: 95,
        },
      },
      {
        id: 'knight-sword',
        kind: 'weapon',
        weightG: 1600,
        slot: 'MAIN_HAND',
        hands: 1,
        skillId: 'blades',
        weaponProfile: 'sword-shield',
        requiresOffHand: 'shield',
        tier: 3,
        weaponNumbers: {
          actionPointCost: 3,
          staminaCost: 12,
          baseDamage: 26,
          damageVariance: 4,
          armorPenetrationPercent: 25,
          armorDamagePercent: 85,
        },
      },
      {
        id: 'great-sword',
        kind: 'weapon',
        weightG: 3800,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'heavy',
        weaponProfile: 'great-weapon',
        tier: 3,
        weaponNumbers: {
          actionPointCost: 4,
          staminaCost: 20,
          baseDamage: 36,
          damageVariance: 5,
          armorPenetrationPercent: 40,
          armorDamagePercent: 140,
        },
      },
      {
        id: 'war-bow',
        kind: 'weapon',
        weightG: 1500,
        slot: 'MAIN_HAND',
        hands: 2,
        skillId: 'archery',
        weaponProfile: 'bow',
        tier: 3,
        weaponNumbers: {
          actionPointCost: 4,
          staminaCost: 18,
          baseDamage: 22,
          damageVariance: 4,
          armorPenetrationPercent: 30,
          armorDamagePercent: 80,
        },
      },
      {
        id: 'leather-coat',
        kind: 'armor',
        weightG: 7000,
        slot: 'BODY',
        maxArmor: 60,
        tier: 2,
        burden: 4,
      },
      {
        id: 'kettle-helmet',
        kind: 'armor',
        weightG: 2200,
        slot: 'HEAD',
        maxArmor: 30,
        tier: 2,
        burden: 1,
      },
      {
        id: 'mail-coat',
        kind: 'armor',
        weightG: 11000,
        slot: 'BODY',
        maxArmor: 85,
        tier: 3,
        burden: 10,
      },
      {
        id: 'mail-helmet',
        kind: 'armor',
        weightG: 3000,
        slot: 'HEAD',
        maxArmor: 45,
        tier: 3,
        burden: 3,
      },
      {
        id: 'plate-coat',
        kind: 'armor',
        weightG: 15000,
        slot: 'BODY',
        maxArmor: 115,
        tier: 4,
        burden: 18,
      },
      {
        id: 'great-helmet',
        kind: 'armor',
        weightG: 4000,
        slot: 'HEAD',
        maxArmor: 60,
        tier: 4,
        burden: 6,
      },
      { id: 'ration', kind: 'consumable', weightG: 500, stackMax: 100, foodUnits: 1 },
      {
        id: 'medical-unit',
        kind: 'consumable',
        weightG: 200,
        stackMax: 100,
        careIds: ['stabilize', 'wound-care'],
      },
      {
        id: 'repair-unit',
        kind: 'consumable',
        weightG: 250,
        stackMax: 100,
        repairArmorPoints: 5,
      },
      { id: 'mill-descent-kit', kind: 'consumable', weightG: 1000, stackMax: 1 },
      {
        id: 'study-book-medicine',
        kind: 'book',
        weightG: 800,
        workId: 'wound-care-basics',
      },
      {
        id: 'study-book-command',
        kind: 'book',
        weightG: 800,
        workId: 'small-unit-service',
      },
      {
        id: 'study-book-knowledge',
        kind: 'book',
        weightG: 800,
        workId: 'local-knowledge',
      },
      { id: 'rare-treatment-token', kind: 'permission', weightG: 0, enabled: false },
      { id: 'raider-standard-trophy', kind: 'trophy', weightG: 1000 },
      { id: 'wolf-pelt-trophy', kind: 'trophy', weightG: 1500 },
      { id: 'beast-claw-trophy', kind: 'trophy', weightG: 400 },
      { id: 'boar-tusk-trophy', kind: 'trophy', weightG: 400 },
      { id: 'grave-jaw-trophy', kind: 'trophy', weightG: 500 },
      { id: 'bear-paw-trophy', kind: 'trophy', weightG: 1500 },
      { id: 'burial-cloth-trophy', kind: 'trophy', weightG: 300 },
      // What a killed beast leaves: the master in town sews it onto armour.
      { id: 'wolf-hide', kind: 'part', weightG: 1500 },
      { id: 'boar-hide', kind: 'part', weightG: 2500 },
      { id: 'grave-hide', kind: 'part', weightG: 1500 },
      { id: 'bear-hide', kind: 'part', weightG: 7000 },
      { id: 'old-bone', kind: 'part', weightG: 500 },
    ] as const
  ).map((item) => ({ stackMax: 1, enabled: true, ...item })),
  works: (
    [
      {
        id: 'wound-care-basics',
        sectionId: 'wound-care-basics-1',
        skillId: 'medicine',
        factId: 'care-method-known',
      },
      {
        id: 'small-unit-service',
        sectionId: 'small-unit-service-1',
        skillId: 'leadership',
        factId: 'watch-organization-known',
      },
      {
        id: 'local-knowledge',
        sectionId: 'local-knowledge-1',
        skillId: 'scholarship',
        factId: 'local-geography-known',
      },
    ] as const
  ).map((work) => ({
    version: 1,
    durationTicks: '1000',
    finiteXp: 100,
    requiresLevel: 0,
    ...work,
  })),
  methods: [
    { id: 'weapon-attack', enabled: true, target: 'mapped-weapon', xp: 40, interval: 'EVENT' },
    { id: 'guard-interaction', enabled: true, target: 'defense', xp: 20, interval: 'EVENT' },
    { id: 'care-provided', enabled: true, target: 'medicine', xp: 40, interval: 'EVENT' },
    { id: 'command-cycle', enabled: true, target: 'leadership', xp: 20, interval: 'EVENT' },
    {
      id: 'funded-practice',
      enabled: true,
      target: 'task-skill',
      xp: 100,
      interval: 'CAMPAIGN_DAY',
    },
    { id: 'book-study', enabled: true, target: 'work-section', interval: 'FINITE_SECTION' },
    { id: 'brew-test-only', enabled: false, target: 'alchemy-test', xp: 30, interval: 'EVENT' },
  ],
  cares: [
    { id: 'wound-care', enabled: true },
    { id: 'stabilize', enabled: true },
    { id: 'exceptional-care', enabled: false, permitItemId: 'rare-treatment-token' },
  ],
  conditions: [
    {
      id: 'minor-field-wound',
      category: 'REST_RECOVERABLE',
      recoveryTicks: '50',
      initiative: -2,
      accuracy: 0,
      deniedCapabilities: [],
    },
    {
      id: 'severe-stable-wound',
      category: 'TREATMENT_REQUIRED_STABLE',
      recoveryTicks: '250',
      careId: 'wound-care',
      initiative: -4,
      accuracy: -4,
      deniedCapabilities: ['localDuty'],
    },
    {
      id: 'critical-bleed',
      category: 'CRITICAL',
      deadlineTicks: '250',
      careId: 'stabilize',
      initiative: 0,
      accuracy: 0,
      deniedCapabilities: ['travel', 'basicWork', 'localDuty', 'lead', 'study'],
    },
    {
      id: 'old-impairment',
      category: 'PERMANENT',
      careId: 'exceptional-care',
      initiative: -3,
      accuracy: 0,
      deniedCapabilities: [],
    },
    // What a fallen fighter who survived keeps for life. Nothing treats these.
    ...(
      [
        { id: 'injury-lost-eye', accuracy: -10 },
        { id: 'injury-broken-hand', accuracy: -5 },
        { id: 'injury-limp', initiative: -12 },
        { id: 'injury-deaf-ear', initiative: -5 },
        { id: 'injury-stiff-shoulder', defense: -5 },
        { id: 'injury-bad-ribs', defense: -3 },
        { id: 'injury-head', deniedCapabilities: ['study'] },
      ] as const
    ).map((injury) => ({
      category: 'PERMANENT' as const,
      initiative: 0,
      accuracy: 0,
      deniedCapabilities: [],
      ...injury,
    })),
  ],
  bodies: [{ id: 'humanoid', slots: [...EQUIPMENT_SLOTS], beltSlots: 2, capacityG: 30000 }],
  species: [
    { id: 'human', enabled: true, bodyId: 'humanoid', adultAtDays: 6570 },
    { id: 'fixture-other-species', enabled: false, bodyId: 'humanoid', adultAtDays: 7300 },
  ],
  origins: [
    {
      id: 'broken-company',
      contactRespect: 5,
      contactRivalry: 0,
      cashCrowns: 900,
      skillId: 'blades',
      skillBonus: 2,
      debtCrowns: 0,
      hookId: 'lost-standard',
      familyStoryIds: familyIds,
    },
    {
      id: 'disgraced-banner',
      contactRespect: 0,
      contactRivalry: 10,
      cashCrowns: 1000,
      skillId: 'leadership',
      skillBonus: 2,
      debtCrowns: 0,
      hookId: 'restore-name',
      familyStoryIds: familyIds,
    },
    {
      id: 'community-debt',
      contactRespect: 5,
      contactRivalry: 0,
      cashCrowns: 1200,
      skillId: 'defense',
      skillBonus: 2,
      debtCrowns: 200,
      hookId: 'community-obligation',
      familyStoryIds: familyIds,
    },
    {
      id: 'escaped-captive',
      contactRespect: 5,
      contactRivalry: 0,
      cashCrowns: 700,
      skillId: 'defense',
      skillBonus: 3,
      debtCrowns: 0,
      hookId: 'trace-of-captors',
      familyStoryIds: familyIds,
    },
    {
      id: 'hunter-apprentice',
      contactRespect: 5,
      contactRivalry: 0,
      cashCrowns: 900,
      skillId: 'archery',
      skillBonus: 3,
      debtCrowns: 0,
      hookId: 'first-tracking-job',
      familyStoryIds: familyIds,
    },
    {
      id: 'ruined-caravan',
      contactRespect: 5,
      contactRivalry: 0,
      cashCrowns: 1100,
      skillId: 'scholarship',
      skillBonus: 2,
      debtCrowns: 100,
      hookId: 'recover-cargo',
      familyStoryIds: familyIds,
    },
  ],
  candidateTemplates: [
    {
      id: 'front',
      skills: [
        { skillId: 'blades', level: 5 },
        { skillId: 'defense', level: 5 },
      ],
      gearIds: ['sword', 'shield', 'padded-coat'],
    },
    {
      id: 'reach',
      skills: [
        { skillId: 'polearms', level: 5 },
        { skillId: 'defense', level: 3 },
      ],
      gearIds: ['spear', 'padded-coat'],
    },
    {
      id: 'support',
      skills: [
        { skillId: 'medicine', level: 5 },
        { skillId: 'blades', level: 3 },
      ],
      gearIds: ['raider-weapon', 'padded-coat'],
    },
  ],
  openingProfiles: [
    {
      id: 'm1-company-start',
      leaderBaseLevel: 3,
      defaultAptitudeBps: 10000,
      candidateAgeMinDays: 6570,
      candidateAgeMaxDays: 16425,
      variation: 2,
      signingCrowns: 50,
      dailyWageMilli: '10000',
      leaderGearIds: ['sword', 'shield', 'simple-helmet', 'padded-coat'],
      sharedItems: [
        { definitionId: 'ration', quantity: 6 },
        { definitionId: 'medical-unit', quantity: 2 },
        { definitionId: 'repair-unit', quantity: 2 },
      ],
    },
    {
      id: 'm1-company-start-ten-days',
      leaderBaseLevel: 3,
      defaultAptitudeBps: 10000,
      candidateAgeMinDays: 6570,
      candidateAgeMaxDays: 16425,
      variation: 2,
      signingCrowns: 50,
      dailyWageMilli: '10000',
      leaderGearIds: ['sword', 'shield', 'simple-helmet', 'padded-coat'],
      sharedItems: [
        { definitionId: 'ration', quantity: 30 },
        { definitionId: 'medical-unit', quantity: 2 },
        { definitionId: 'repair-unit', quantity: 2 },
      ],
    },
  ],
  familyStories: [
    { id: 'no-present-kin', relativeCount: 0 },
    { id: 'adult-sibling-home', relativeCount: 1, ageDays: 8030 },
    { id: 'younger-sibling-home', relativeCount: 1, ageDays: 5475 },
  ],
});
/**
 * Choices nobody can take any more. They stay in the catalogue because saves and
 * frozen battle inputs still hold them, and they keep working for their holders.
 */
export const RETIRED_PERK_IDS: ReadonlySet<string> = new Set([
  // Weapon orders moved from Defense 3 to level 5 of their own weapon.
  'v3-technique-armor-pressure',
  'v3-technique-reach-thrust',
  'v3-technique-aimed-shot',
  // Superseded at level 5 and 15 by the v4 pairs. Extra maximum stamina never changed a fight.
  'v2-blades-5-a',
  'v2-blades-15-a',
  'v2-blades-15-b',
  'v2-polearms-5-a',
  'v2-polearms-5-b',
  'v2-polearms-15-a',
  'v2-polearms-15-b',
  'v2-heavy-15-a',
  'v2-heavy-15-b',
  'v2-archery-5-a',
  'v2-archery-5-b',
  'v2-archery-15-a',
  'v2-archery-15-b',
  'v2-defense-5-a',
  'v2-defense-15-a',
  'v2-defense-15-b',
  // "Intact coat" bonuses switch off after about one fight and were smaller than their siblings.
  'v2-blades-10-a',
  'v2-polearms-10-a',
  'v2-heavy-10-a',
  'v2-archery-10-a',
  'v2-defense-10-a',
]);
export const COMPANY_RULES = freezeRegistry({
  id: COMPANY_RULESET_ID,
  productionBalanceApproved: false,
  ticksPerDay: '1000',
  daysPerYear: 365,
  moneyQPerCrown: '1000000',
  maxSkillLevel: 100,
  perkMilestones,
  partyHardMax: 6,
  leadershipBands: [
    { level: 0, capacity: 3 },
    { level: 5, capacity: 4 },
    { level: 50, capacity: 5 },
    { level: 75, capacity: 6 },
  ],
  overflowPenalty: { perExcess: 5, maximum: 15 },
  successionStandingRetentionBps: 8000,
  maxF1Groups: 1,
  restHealthTicks: '100',
  restStaminaTicks: '10',
  restMoralePerDay: 25,
  victoryMorale: 10,
  farewellMaxDays: 7,
  economy: {
    version: 's02-economy-parameters-1',
    baseDailyWageMilli: '10000',
    qualificationBands: [
      { level: 0, multiplierBps: 10000 },
      { level: 25, multiplierBps: 12500 },
      { level: 50, multiplierBps: 15000 },
      { level: 75, multiplierBps: 20000 },
    ],
    warningAfterTicks: '2000',
    warningBaseWindowTicks: '2000',
    warningMinimumWindowTicks: '1000',
    warningMaximumWindowTicks: '3000',
    warningRelationThreshold: 40,
    warningRelationAdjustmentTicks: '1000',
    significantServiceTicks: '30000',
    significantFriendship: 40,
    farewellServiceDaysPerExtraDay: 30,
    foodUnitsPerPersonDay: 1,
  },
  socialMemoryDecayTicks: '30000',
  wageDelayRespectDelta: -4,
  heirBypass: { respectDelta: -6, rivalryDelta: 8, respectAtMost: 20, rivalryAtLeast: 60 },
});

export function catalogueHas(
  catalogue: CompanyCatalogue,
  section: CatalogueSection,
  key: string,
  enabledOnly = true,
): boolean {
  return catalogue[section].some(
    (entry) => entry.id === key && (!enabledOnly || !('enabled' in entry) || entry.enabled),
  );
}
/** Validates structural references, not playability, world facts, or learned prerequisites. */
export function validateCompanyCatalogue(input: unknown): readonly string[] {
  const value = snapshotJson(input);
  if (!catalogueInput.read(value)) return ['INVALID_CATALOGUE_SHAPE'];
  const errors: string[] = [];
  if (value.version !== COMPANY_CATALOGUE_VERSION || value.rulesetId !== COMPANY_RULESET_ID)
    errors.push('UNSUPPORTED_CATALOGUE_VERSION');
  for (const section of CATALOGUE_SECTIONS) {
    if (new Set(value[section].map((entry) => entry.id)).size !== value[section].length)
      errors.push(`DUPLICATE_ID:${section}`);
  }
  const ref = (section: CatalogueSection, key: string, owner: string, enabled = false): void => {
    if (!catalogueHas(value, section, key, enabled))
      errors.push(`BROKEN_REFERENCE:${owner}:${section}:${key}`);
  };
  for (const entry of value.perks) ref('skills', entry.skillId, entry.id, true);
  const choices = new Set<string>();
  for (const entry of value.perks) {
    const slot = `${entry.skillId}:${entry.milestone}:${entry.option}`;
    if (choices.has(slot)) errors.push(`DUPLICATE_PERK_CHOICE:${slot}`);
    choices.add(slot);
  }
  for (const entry of value.items) {
    if (entry.skillId) ref('skills', entry.skillId, entry.id, entry.enabled);
    if (entry.workId) ref('works', entry.workId, entry.id);
    if (entry.requiresOffHand) ref('items', entry.requiresOffHand, entry.id, entry.enabled);
    for (const careId of entry.careIds ?? []) ref('cares', careId, entry.id);
    if (entry.kind !== 'consumable' && entry.stackMax !== 1)
      errors.push(`NONSTACKABLE:${entry.id}`);
    if (entry.kind === 'book' && !entry.workId) errors.push(`BOOK_WITHOUT_WORK:${entry.id}`);
    if (
      entry.kind === 'weapon' &&
      (!entry.weaponProfile || !entry.skillId || !entry.hands || entry.slot !== 'MAIN_HAND')
    )
      errors.push(`INVALID_WEAPON:${entry.id}`);
    if (entry.kind === 'shield' && entry.slot !== 'OFF_HAND')
      errors.push(`INVALID_SHIELD:${entry.id}`);
    if (
      entry.kind === 'armor' &&
      (entry.maxArmor === undefined || (entry.slot !== 'HEAD' && entry.slot !== 'BODY'))
    )
      errors.push(`INVALID_ARMOR:${entry.id}`);
    if (
      (entry.burden !== undefined && entry.kind !== 'armor') ||
      (entry.tier !== undefined && entry.kind !== 'armor' && entry.kind !== 'weapon') ||
      (entry.weaponNumbers !== undefined &&
        (entry.kind !== 'weapon' || !isCombatUnitWeapon(entry.weaponNumbers)))
    )
      errors.push(`INVALID_GEAR_TIER:${entry.id}`);
  }
  for (const entry of value.works) {
    ref('skills', entry.skillId, entry.id, true);
    if (BigInt(entry.durationTicks) === 0n) errors.push(`ZERO_STUDY_DURATION:${entry.id}`);
  }
  for (const entry of value.familyStories) {
    if (entry.relativeCount > 0 !== (entry.ageDays !== undefined))
      errors.push(`INVALID_FAMILY_AGE:${entry.id}`);
  }
  for (const entry of value.species) ref('bodies', entry.bodyId, entry.id);
  for (const entry of value.conditions) {
    if (entry.careId) ref('cares', entry.careId, entry.id);
    if ((entry.category === 'CRITICAL') !== (entry.deadlineTicks !== undefined))
      errors.push(`INVALID_DEADLINE:${entry.id}`);
    if (['CRITICAL', 'TREATMENT_REQUIRED_STABLE'].includes(entry.category) && !entry.careId)
      errors.push(`MISSING_CARE:${entry.id}`);
    if (
      ['REST_RECOVERABLE', 'TREATMENT_REQUIRED_STABLE'].includes(entry.category) &&
      (!entry.recoveryTicks || BigInt(entry.recoveryTicks) === 0n)
    )
      errors.push(`MISSING_RECOVERY:${entry.id}`);
    if (entry.category === 'PERMANENT' && entry.recoveryTicks !== undefined)
      errors.push(`PERMANENT_RECOVERY:${entry.id}`);
  }
  for (const entry of value.cares)
    if (entry.permitItemId) ref('items', entry.permitItemId, entry.id);
  for (const entry of value.methods)
    if (!['mapped-weapon', 'task-skill', 'work-section'].includes(entry.target))
      ref('skills', entry.target, entry.id, entry.enabled);
  for (const entry of value.origins) {
    ref('skills', entry.skillId, entry.id, true);
    for (const familyId of entry.familyStoryIds) ref('familyStories', familyId, entry.id);
  }
  for (const entry of value.candidateTemplates) {
    for (const grant of entry.skills) ref('skills', grant.skillId, entry.id, true);
    for (const itemId of entry.gearIds) ref('items', itemId, entry.id, true);
    if (new Set(entry.skills.map((s) => s.skillId)).size !== entry.skills.length)
      errors.push(`DUPLICATE_SKILL:${entry.id}`);
  }
  for (const entry of value.openingProfiles) {
    for (const itemId of entry.leaderGearIds) ref('items', itemId, entry.id, true);
    for (const item of entry.sharedItems) ref('items', item.definitionId, entry.id, true);
    if (entry.candidateAgeMaxDays < entry.candidateAgeMinDays)
      errors.push(`INVALID_AGE_RANGE:${entry.id}`);
  }
  return errors;
}
