import type {
  CombatLabBattleConfig,
  CombatLabView,
  EncounterEventLogDto,
  EncounterMotionCueDto,
  EncounterTacticalPreviewDto,
} from '@warwrit/protocol';
import type { FighterSkin } from './fighter-catalog.js';

type CombatLabUnit = CombatLabView['units'][number];
type MovementPreview = NonNullable<CombatLabView['movementPreview']>[number];
type ResourcePools = Readonly<
  Partial<
    Record<
      'health' | 'armor' | 'stamina' | 'morale',
      Readonly<{ current: number; maximum?: number }>
    >
  >
>;

/** Finite shared renderer input. Lab identity and private encounter authority stay outside it. */
export type BattlePresentationUnit = Omit<
  CombatLabUnit,
  'weaponId' | 'pools' | 'initiative' | 'wounds' | 'profileId' | 'threat' | 'guarding'
> & {
  readonly profileId?: string;
  readonly packLeader?: boolean;
  readonly fighterSkin?: FighterSkin;
  readonly weaponId?: CombatLabUnit['weaponId'] | 'fists';
  readonly sex?: string;
  readonly visualKind?: 'human' | 'creature' | 'unknown';
  readonly pools: ResourcePools;
  readonly initiative?: number;
  readonly wounds?: CombatLabUnit['wounds'];
  readonly guarding?: boolean;
  /** Fell in a won battle and was found alive, with the injury they keep if any. */
  readonly survived?: boolean;
  readonly injuryId?: string;
  /** What this kind of foe does that others do not, in one or two sentences. */
  readonly habit?: string;
  readonly feasts?: number;
  readonly eaten?: boolean;
  readonly exposed?: boolean;
  readonly threat?: Omit<
    NonNullable<CombatLabUnit['threat']>,
    'range' | 'retargeted' | 'targetHex'
  > & {
    readonly targetHex?: NonNullable<CombatLabUnit['threat']>['targetHex'];
    readonly retargeted?: boolean;
  };
};

export type BattlePresentationView = Omit<
  CombatLabView,
  | 'sessionId'
  | 'battleId'
  | 'scenarioId'
  | 'version'
  | 'battle'
  | 'controlledSideId'
  | 'viewRevision'
  | 'units'
  | 'activation'
  | 'events'
  | 'omittedEventPrefix'
  | 'movementPreview'
  | 'sides'
  | 'initiativeOrder'
  | 'turnIndex'
  | 'outcome'
> & {
  readonly sceneKey: string;
  readonly startsAtNight?: boolean;
  readonly label: string;
  readonly sourceNote?: string;
  readonly outcomeNote?: string;
  readonly huntUnfinished?: true;
  readonly returnToHunt?: boolean;
  /** A roaming band forced this fight on the company: no order, no trophy, no idle turns. */
  readonly roadBattle?: true;
  readonly sceneEnvironment?: 'old-mill' | 'open-field';
  readonly fieldLocation?: NonNullable<CombatLabBattleConfig['map']['recipe']>['location'];
  readonly fieldExits?: NonNullable<CombatLabBattleConfig['map']['exits']>;
  readonly frameAllUnits?: boolean;
  readonly controlledSideId: string;
  readonly viewerSideKnown?: boolean;
  readonly controlledUnitIds: readonly string[];
  readonly skippingTurns?: boolean;
  readonly otherCompanyUnitIds?: readonly string[];
  /** People whom the company protects. They act by themselves and never strike. */
  readonly escortedUnitIds?: readonly string[];
  readonly viewRevision: number;
  readonly motion?: readonly EncounterMotionCueDto[];
  readonly eventLog?: EncounterEventLogDto;
  readonly units: readonly BattlePresentationUnit[];
  readonly initiativeOrder?: CombatLabView['initiativeOrder'];
  readonly turnIndex?: CombatLabView['turnIndex'];
  readonly outcome?: CombatLabView['outcome'];
  readonly events?: CombatLabView['events'];
  readonly omittedEventPrefix?: number;
  readonly ordinaryAttackCost?: EncounterTacticalPreviewDto['ordinaryAttackCost'];
  readonly defendCost?: EncounterTacticalPreviewDto['defendCost'];
  readonly afterBrace?: Readonly<{ actionPoints: number; stamina: number }>;
  readonly movementPreview?: readonly (Omit<MovementPreview, 'reactions'> & {
    readonly attackTargetIdsAfter?: readonly string[];
    readonly reactionCount?: number;
    readonly reactions?: MovementPreview['reactions'];
  })[];
  readonly sides?: readonly {
    readonly id: string;
    readonly retreatHexes?: CombatLabView['sides'][number]['retreatHexes'];
  }[];
  readonly activation: {
    readonly id: string;
    readonly actorId: string;
    readonly deadlineAt?: string;
    readonly actionPoints?: Readonly<{ current: number; maximum?: number }>;
  } | null;
};

export type Unit = BattlePresentationUnit;

/** Only guaranteed hits contribute to the lower bound. Other blows can miss. */
export function lethalRoute(
  move: NonNullable<BattlePresentationView['movementPreview']>[number],
  health: number | undefined,
) {
  if (health === undefined) return false;
  let loss = move.fireDamage ?? 0;
  for (const strike of move.reactions ?? []) {
    if (strike.hitChance === 100) loss += strike.damage.health.minimum;
  }
  return loss >= health;
}

export function isBattlePresentationView(
  view: BattlePresentationView | CombatLabView,
): view is BattlePresentationView {
  return 'sceneKey' in view;
}

export function fromCombatLabView(view: CombatLabView): BattlePresentationView {
  const fieldLocation = view.battle?.map.recipe?.location ?? (view.battle ? 'mill' : undefined);
  const fieldExits = view.battle?.map.exits;
  return {
    ...view,
    sceneKey: `${view.sessionId}:${view.battleId}`,
    label: view.map.name ?? view.battle?.map.name ?? 'Бой',
    sceneEnvironment: fieldLocation ? 'open-field' : 'old-mill',
    ...(fieldLocation && { fieldLocation }),
    ...(fieldExits && { fieldExits }),
    sourceNote: '15 × 11 гексов · без сохранения кампании',
    controlledUnitIds: view.controlledUnitIds
      ? [...view.controlledUnitIds]
      : view.units.filter((unit) => unit.sideId === view.controlledSideId).map((unit) => unit.id),
    ...(view.sides
      ? {
          sides: view.sides.map((side) => ({
            ...side,
            retreatHexes: side.retreatHexes.map((hex) => ({ ...hex })),
          })),
        }
      : {}),
    ...(view.parties ? { parties: view.parties.map((party) => ({ ...party })) } : {}),
    viewerSideKnown: true,
    frameAllUnits: true,
    units: view.units.map((unit) => {
      // Older lab fixtures carried the profile token only in the label or unit ID.
      const profileId =
        unit.profileId ??
        `${unit.name ?? ''} ${unit.id}`.toUpperCase().match(/\b(?:W\d{2}|B\d{3})\b/)?.[0];
      const kindBySide =
        unit.sideId === 'human' ? 'human' : unit.sideId === 'opponent' ? 'creature' : 'unknown';
      return {
        ...unit,
        ...(profileId ? { profileId } : {}),
        ...(unit.profileId === 'W05' && { fighterSkin: 'W05' as const }),
        visualKind: profileId?.startsWith('W')
          ? 'human'
          : profileId?.startsWith('B')
            ? 'creature'
            : kindBySide,
      };
    }),
  };
}
