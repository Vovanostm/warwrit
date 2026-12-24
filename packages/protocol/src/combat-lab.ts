export const COMBAT_LAB_VERSION = 1 as const;
export const MULTISIDE_COMBAT_LAB_VERSION = 2 as const;
export const COMBAT_LAB_SCENARIO = 'm0-3v3-v1' as const;
export const SPRITE_COMBAT_LAB_SCENARIO = 'sprite-6v6-v1' as const;
export const COMBAT_LAB_EVENT_LIMIT = 128;

export const COMBAT_LAB_SKILL_IDS = [
  'shield-brace',
  'armor-pressure',
  'reach-thrust',
  'aimed-shot',
  'rally',
] as const;
export type CombatLabSkillId = (typeof COMBAT_LAB_SKILL_IDS)[number];
export type CombatLabSkillRanks = Readonly<Partial<Record<CombatLabSkillId, 1 | 2 | 3>>>;
export interface CombatLabSkill {
  readonly skillId: CombatLabSkillId;
  readonly name: string;
  readonly rank: 1 | 2 | 3;
  readonly target: 'self' | 'enemy' | 'ally';
  readonly minimumRange: number;
  readonly maximumRange: number;
  readonly actionPointCost: number;
  readonly staminaCost: number;
  readonly duration: 'instant' | 'until-next-activation';
  readonly description: string;
  readonly equipmentAvailable: boolean;
}
export interface CombatLabSkillPreview extends CombatLabSkill {
  readonly rulesetId: NonNullable<CombatLabView['rulesetId']>;
  readonly revision: number;
  readonly activationId: string | null;
  readonly actorId: string;
  readonly targetId: string;
  readonly legal: boolean;
  readonly reason?: string;
  readonly hitChance?: number;
  readonly damage?: {
    readonly health: { readonly minimum: number; readonly maximum: number };
    readonly armor: { readonly minimum: number; readonly maximum: number };
  };
  readonly moraleGain?: number;
  readonly damageReductionPercent?: number;
}

export const COMBAT_LAB_OBSTACLES = [
  'cart',
  'millstone',
  'timber',
  'boulder',
  'birch',
  'fence',
  'stump',
  'skiff',
  'sacks',
  'hurdle',
  'shelter',
  'spruce',
  'oak',
  'thorn',
  'windfall',
  'alder',
  'roots',
  'slate',
  'split-rock',
  'rockfall',
  'ledge',
  'briar',
  'juniper',
  'logjam',
  'willow',
  'reeds',
  'piles',
  'crown',
  'clay',
  'river-rocks',
  'revetment',
  'snag',
  'footing',
  'foundation',
  'chimney',
  'truss',
  'axle',
  'wall',
  'pier',
  'breach',
  'hedge',
  'cairn',
  'manger',
  'pen',
  'rick',
  'oven',
  'hearth',
] as const;
export type CombatLabObstacle = (typeof COMBAT_LAB_OBSTACLES)[number];

export function isCombatLabObstacle(value: unknown): value is CombatLabObstacle {
  return COMBAT_LAB_OBSTACLES.some((object) => object === value);
}

export const COMBAT_LAB_LOCATIONS = [
  'mill',
  'wood',
  'ford',
  'field',
  'gat',
  'chapel',
  'bridge',
  'willows',
  'spring',
  'granary',
  'fold',
  'camp',
] as const;
export const COMBAT_LAB_RELIEFS = ['ridge', 'hollow', 'knolls'] as const;
export interface CombatLabFieldRecipe {
  readonly location: (typeof COMBAT_LAB_LOCATIONS)[number];
  readonly relief: (typeof COMBAT_LAB_RELIEFS)[number];
  readonly seed: number;
}

export function isCombatLabFieldRecipe(value: unknown): value is CombatLabFieldRecipe {
  if (value === null || typeof value !== 'object') return false;
  const recipe = value as Partial<CombatLabFieldRecipe>;
  return (
    Object.keys(value).length === 3 &&
    COMBAT_LAB_LOCATIONS.some((id) => recipe.location === id) &&
    COMBAT_LAB_RELIEFS.some((id) => recipe.relief === id) &&
    typeof recipe.seed === 'number' &&
    Number.isInteger(recipe.seed) &&
    recipe.seed >= 0 &&
    recipe.seed <= 0xffff_ffff
  );
}

export interface CombatLabTile extends CombatLabHex {
  readonly height: 0 | 1 | 2;
  readonly terrain: 'plain' | 'mud' | 'fire';
  readonly blocked: boolean;
  readonly object?: CombatLabObstacle;
}
export interface CombatLabCustomUnit {
  readonly id: string;
  readonly profileId: string;
  readonly sideId: 'human' | 'opponent';
  readonly position: CombatLabHex;
  readonly skillRanks?: CombatLabSkillRanks;
}
export const COMBAT_LAB_EXIT_EDGES = { human: 0, opponent: 14 } as const;
export type CombatLabExits = Readonly<
  Record<
    keyof typeof COMBAT_LAB_EXIT_EDGES,
    {
      readonly name: string;
      readonly hexes: readonly CombatLabHex[];
    }
  >
>;

/** A named gate occupies one or more distinct cells on its company's flank. */
export function isCombatLabExits(value: unknown): value is CombatLabExits {
  if (value === null || typeof value !== 'object' || Object.keys(value).length !== 2) return false;
  return (['human', 'opponent'] as const).every((side) => {
    const exit = (value as Partial<CombatLabExits>)[side];
    if (
      !exit ||
      typeof exit !== 'object' ||
      Object.keys(exit).length !== 2 ||
      typeof exit.name !== 'string' ||
      !exit.name.trim() ||
      exit.name.length > 48 ||
      !Array.isArray(exit.hexes) ||
      !exit.hexes.length ||
      exit.hexes.length > 11
    )
      return false;
    const rows = new Set<number>();
    return exit.hexes.every((cell: CombatLabHex) => {
      if (
        !cell ||
        typeof cell !== 'object' ||
        Object.keys(cell).length !== 2 ||
        cell.q !== COMBAT_LAB_EXIT_EDGES[side] ||
        !Number.isInteger(cell.r) ||
        cell.r < 0 ||
        cell.r > 10 ||
        rows.has(cell.r)
      )
        return false;
      rows.add(cell.r);
      return true;
    });
  });
}

export interface CombatLabBattleConfig {
  readonly version: 1;
  readonly name: string;
  readonly seed: number;
  readonly map: {
    readonly name: string;
    readonly tiles: readonly CombatLabTile[];
    readonly recipe?: CombatLabFieldRecipe;
    readonly exits?: CombatLabExits;
  };
  readonly units: readonly CombatLabCustomUnit[];
}
export interface CombatLabBattleConfigV2 {
  readonly version: 2;
  readonly name: string;
  readonly seed: number;
  readonly map: CombatLabBattleConfig['map'];
  readonly sides: readonly {
    readonly id: string;
    readonly retreatHexes: readonly CombatLabHex[];
  }[];
  readonly parties: readonly {
    readonly id: string;
    readonly sideId: string;
    readonly kind: 'player' | 'npc';
    readonly controllerId?: string;
  }[];
  readonly units: readonly {
    readonly id: string;
    readonly profileId: string;
    readonly sideId: string;
    readonly partyId: string;
    readonly position: CombatLabHex;
    readonly skillRanks?: CombatLabSkillRanks;
  }[];
}
export type VersionedCombatLabBattleConfig = CombatLabBattleConfig | CombatLabBattleConfigV2;
/** Optional lab-only export metadata; canonical replay schemas remain unchanged. */
export interface CombatLabReplayPresentation {
  readonly version: 1 | 2;
  readonly controlledSideId: string;
  readonly battle?: VersionedCombatLabBattleConfig;
  readonly units: readonly {
    readonly id: string;
    readonly name: string;
    readonly profileId?: string;
  }[];
}
export type CombatLabSkillDefinition = Omit<CombatLabSkill, 'rank' | 'equipmentAvailable'> & {
  readonly equipment: readonly CombatLabView['units'][number]['weaponId'][];
};

export interface CombatLabCatalog {
  readonly presets?: readonly { readonly id: string; readonly battle: CombatLabBattleConfig }[];
  readonly skills?: readonly CombatLabSkillDefinition[];
  readonly profiles: readonly {
    readonly maximumPools?: {
      readonly health: number;
      readonly armor: number;
      readonly stamina: number;
      readonly morale: number;
    };
    readonly id: string;
    readonly name: string;
    readonly defaultSkillRanks?: CombatLabSkillRanks;
    readonly kind: 'human' | 'creature';
    readonly weaponId: 'bow' | 'great-weapon' | 'raider' | 'spear' | 'sword-shield';
  }[];
  readonly defaultBattle: CombatLabBattleConfig;
}

export interface CombatLabCreate {
  readonly version: typeof COMBAT_LAB_VERSION;
  readonly requestId: string;
  readonly scenarioId: typeof COMBAT_LAB_SCENARIO | typeof SPRITE_COMBAT_LAB_SCENARIO;
  readonly battle?: CombatLabBattleConfig;
}
export interface CombatLabViewRequest {
  readonly version: typeof COMBAT_LAB_VERSION | typeof MULTISIDE_COMBAT_LAB_VERSION;
  readonly sessionId: string;
  readonly battleId: string;
}
export type CombatLabHex = Readonly<{ q: number; r: number }>;
export type CombatLabPool = Readonly<{ current: number; maximum: number }>;
export interface CombatLabAction extends CombatLabViewRequest {
  readonly version: typeof COMBAT_LAB_VERSION;
  readonly requestId: string;
  readonly expectedViewRevision: number;
  readonly activationId: string;
  readonly actorId: string;
  readonly intent:
    | { readonly type: 'move'; readonly to: CombatLabHex }
    | { readonly type: 'attack'; readonly targetId: string }
    | { readonly type: 'use-skill'; readonly skillId: CombatLabSkillId; readonly targetId?: string }
    | { readonly type: 'autoplay' }
    | { readonly type: 'defend' | 'wait' | 'retreat' | 'flee' | 'surrender' | 'execute-threat' }
    | { readonly type: 'prepare-threat' | 'retarget-threat'; readonly targetId: string };
}
export type CombatLabAcknowledgement =
  | (CombatLabViewRequest & {
      readonly requestId: string;
      readonly status: 'accepted';
      readonly viewRevision: number;
    })
  | {
      readonly version: typeof COMBAT_LAB_VERSION;
      readonly requestId: string;
      readonly status: 'rejected';
      readonly code:
        | 'INVALID_REQUEST'
        | 'UNAUTHORIZED'
        | 'NOT_FOUND'
        | 'STALE_VIEW'
        | 'INVALID_ACTION'
        | 'REQUEST_CONFLICT'
        | 'LIMIT_REACHED';
    };
export interface CombatLabEvent {
  readonly id: string;
  readonly revision: number;
  readonly ordinal: number;
  readonly type:
    | 'battle.started'
    | 'round.started'
    | 'activation.started'
    | 'activation.ended'
    | 'unit.moved'
    | 'attack.resolved'
    | 'unit.damaged'
    | 'unit.fire-damaged'
    | 'unit.wounded'
    | 'unit.died'
    | 'unit.defended'
    | 'skill.used'
    | 'unit.retreated'
    | 'unit.surrendered'
    | 'unit.pushed'
    | 'unit.fed'
    | 'threat.prepared'
    | 'threat.retargeted'
    | 'threat.cancelled'
    | 'threat.executed'
    | 'unit.morale-changed'
    | 'battle.resolved';
  readonly unitId: string | null;
  readonly targetId: string | null;
  readonly hit: boolean | null;
  readonly healthDamage: number | null;
  readonly armorDamage: number | null;
  readonly actionPointCost?: number;
  readonly staminaCost?: number;
  readonly skillId?: CombatLabSkillId;
  readonly rank?: 1 | 2 | 3;
  readonly moraleGain?: number;
}
export interface CombatLabAttackRefusal {
  readonly targetId: string;
  readonly code:
    | 'out-of-range'
    | 'too-close'
    | 'no-line-of-sight'
    | 'insufficient-action-points'
    | 'insufficient-stamina'
    | 'not-actor-turn'
    | 'panicking'
    | 'battle-resolved'
    | 'threat-not-available';
  readonly distance?: number;
  readonly minimumRange?: number;
  readonly maximumRange?: number;
  readonly required?: { readonly actionPoints: number; readonly stamina: number };
  readonly available?: { readonly actionPoints: number; readonly stamina: number };
}
/** Small, public playback cues from the projection's committed revision. */
export type EncounterMotionCueDto =
  | {
      readonly kind: 'move';
      readonly unitId: string;
      readonly path: readonly Readonly<{ q: number; r: number }>[];
    }
  | {
      readonly kind: 'attack';
      readonly unitId: string;
      readonly targetId: string;
      readonly hit: boolean;
      readonly skillId?: CombatLabSkillId;
    }
  | {
      readonly kind: 'gesture';
      readonly unitId: string;
      readonly targetId: string;
      readonly action: 'defend' | 'shield-brace' | 'rally';
    }
  | { readonly kind: 'leave'; readonly unitId: string; readonly action: 'retreat' | 'surrender' }
  | { readonly kind: 'fall'; readonly unitId: string };

export interface CombatLabView extends CombatLabViewRequest {
  readonly motion?: readonly EncounterMotionCueDto[];
  readonly ruleHints?: {
    readonly hit: {
      readonly shakenMoraleThreshold: number;
      readonly shakenPenalty: number;
      readonly lowStaminaThresholdPercent: number;
      readonly lowStaminaPenalty: number;
    };
    readonly weapons: readonly {
      readonly id: string;
      readonly actionPointCost: number;
      readonly staminaCost: number;
    }[];
    readonly defend: {
      readonly actionPointCost: number;
      readonly staminaCost: number;
      readonly damageReductionPercent?: number;
    };
    readonly recovery: { readonly staminaPerActivation: number };
  };
  readonly scenarioId: typeof COMBAT_LAB_SCENARIO | typeof SPRITE_COMBAT_LAB_SCENARIO;
  readonly battle?: VersionedCombatLabBattleConfig;
  readonly controlledSideId: string;
  readonly viewRevision: number;
  readonly parties?: CombatLabBattleConfigV2['parties'];
  readonly controlledUnitIds?: readonly string[];
  readonly rulesetId?:
    | 'm0-prototype-v1'
    | 'sprite-prototype-v1'
    | 'sprite-prototype-v2'
    | 'sprite-prototype-v3'
    | 'sprite-prototype-v4'
    | 'm1-domain-bridge-v5'
    | 'm1-domain-bridge-v6'
    | 'm1-domain-bridge-v7';
  readonly status: 'active' | 'resolved';
  readonly round: number;
  readonly nextRoundInitiative?: { readonly round: number; readonly unitIds: readonly string[] };
  readonly map: Readonly<Record<'hexes' | 'blocked', readonly CombatLabHex[]>> & {
    readonly name?: string;
    readonly tiles?: readonly CombatLabTile[];
  };
  readonly movementPreview?: readonly {
    readonly to: CombatLabHex;
    readonly path: readonly CombatLabHex[];
    readonly actionPointCost: number;
    readonly staminaCost: number;
    readonly attackAffordableAfter?: boolean;
    readonly fireDamage?: number;
    readonly reactions?: readonly {
      readonly attackerId: string;
      readonly hitChance: number;
      readonly damage: {
        readonly health: { readonly minimum: number; readonly maximum: number };
        readonly armor: { readonly minimum: number; readonly maximum: number };
      };
    }[];
  }[];
  readonly attackPreview?: readonly {
    readonly targetId: string;
    readonly hitChance: number;
    readonly actionPointCost: number;
    readonly staminaCost: number;
    /** Conditional on a hit; excludes RNG outcome and caps loss at current pools. */
    readonly damage?: {
      readonly health: { readonly minimum: number; readonly maximum: number };
      readonly armor: { readonly minimum: number; readonly maximum: number };
    };
  }[];
  readonly attackRefusals?: readonly CombatLabAttackRefusal[];
  readonly rangedAttackArea?: readonly CombatLabHex[];
  readonly availableActions?: readonly ('defend' | 'wait' | 'retreat')[];
  readonly skills?: readonly CombatLabSkill[];
  readonly skillPreview?: readonly CombatLabSkillPreview[];
  /** Passive geometry for all learned skills of the controlled current activation. */
  readonly skillReach?: readonly {
    readonly actorId: string;
    readonly activationId: string;
    readonly revision: number;
    readonly skillId: CombatLabSkillId;
    readonly minimumRange: number;
    readonly maximumRange: number;
    readonly cells: readonly CombatLabHex[];
  }[];
  readonly sides: readonly {
    readonly id: string;
    readonly retreatHexes: readonly CombatLabHex[];
  }[];
  readonly units: readonly {
    readonly id: string;
    readonly profileId?: string;
    readonly name?: string;
    readonly sideId: string;
    readonly partyId?: string;
    readonly weaponId: 'bow' | 'great-weapon' | 'raider' | 'spear' | 'sword-shield';
    readonly position: CombatLabHex;
    readonly status: 'active' | 'dead' | 'retreated' | 'surrendered';
    readonly incapacitated?: boolean;
    /** Inspection reach ignores turn/AP/stamina; attackPreview alone admits a current target. */
    readonly weaponReach?: {
      readonly minimumRange: number;
      readonly maximumRange: number;
      readonly cells: readonly CombatLabHex[];
    };
    readonly panicking?: boolean;
    readonly escapePlan?: {
      readonly exit: CombatLabHex;
      readonly path: readonly CombatLabHex[];
      readonly safe: boolean;
    };
    readonly threat?: {
      readonly targetId: string;
      readonly targetHex: CombatLabHex;
      readonly range: 2;
      readonly damage: { readonly minimum: number; readonly maximum: number };
      readonly retargeted: boolean;
      readonly responseReceived: boolean;
    };
    readonly guarding: boolean;
    readonly skillRanks?: CombatLabSkillRanks;
    readonly shieldBraceRank?: 1 | 2 | 3;
    readonly guardDamageReductionPercent?: number;
    readonly initiative: number;
    readonly pools: Readonly<Record<'health' | 'armor' | 'stamina' | 'morale', CombatLabPool>>;
    readonly wounds: readonly ('minor' | 'severe')[];
  }[];
  readonly initiativeOrder: readonly string[];
  readonly turnIndex: number;
  readonly activation: {
    readonly id: string;
    readonly actorId: string;
    readonly actionPoints: CombatLabPool;
  } | null;
  readonly events: readonly CombatLabEvent[];
  readonly omittedEventPrefix: number;
  readonly outcome: {
    readonly reason: 'last-side-standing' | 'round-limit';
    readonly winnerSideId: string | null;
  } | null;
}
