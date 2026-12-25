/** The CreateCompany payload accepted by the versioned domain command schema. */
export interface CreateCompanyPayloadDto {
  readonly originId: string;
  readonly cultureId: string;
  readonly homelandId: string;
  readonly familyStoryId: string;
  readonly leaderInput: {
    readonly birthName: string;
    readonly sex: string;
    readonly birthCultureId: string;
    readonly birthplaceId: string;
    readonly originId: string;
    readonly speciesId: string;
    readonly bornAt: string;
  };
  /** Issued and validated by the server; an ID alone does not grant opening authority. */
  readonly candidateSetId: string;
  readonly selectedCandidateIds: readonly string[];
  readonly name: string;
  readonly bannerId: string;
}

/** Transport-only boundary. The authenticated server validates unknown payloads in game-core. */
export interface PlayerCompanyCommandDto<Type extends string = string, Payload = unknown> {
  readonly schemaVersion: number;
  readonly commandId: string;
  readonly worldId: string;
  readonly companyId: string;
  readonly actorRef: { readonly kind: 'PLAYER'; readonly id: string };
  /** Observed PUBLIC projection revision, never an internal CAS token. */
  readonly expectedRevision: string;
  readonly campaignTick: string;
  readonly rulesetId: string;
  readonly sourceEventId?: string;
  readonly type: Type;
  readonly payload: Payload;
}
export type CreateCompanyCommandDto = PlayerCompanyCommandDto<
  'CreateCompany',
  CreateCompanyPayloadDto
>;

export interface CompanyOpeningOptionsResponseDto {
  readonly schemaVersion: 1;
  readonly opening: {
    readonly candidateSetId: string;
    readonly companyId: string;
    readonly origin: { readonly id: string; readonly label: string };
    readonly culture: { readonly id: string; readonly label: string };
    readonly homeland: { readonly id: string; readonly label: string };
    readonly familyStory: { readonly id: string; readonly label: string };
    readonly bannerId: string;
    readonly startingAssets?: {
      readonly crowns: number;
      readonly signingCrowns: number;
      readonly rations: number;
      readonly dailyWageMilli?: string;
      readonly leaderGearIds?: readonly string[];
    };
    readonly leaderDefaults: Omit<CreateCompanyPayloadDto['leaderInput'], 'birthName'>;
    readonly candidates: readonly {
      readonly characterId: string;
      readonly name: string;
      readonly sex: string;
      readonly templateId: string;
      readonly appearance?: CompanyFighterAppearanceDto;
      readonly gearIds?: readonly string[];
    }[];
    readonly selection: { readonly minCount: 1; readonly maxCount: 2 };
    readonly availability: { readonly allCanonicalPlayerChoicesOpen: false };
  };
}

/** Only the untrusted request members are sent; all command scope is server-derived. */
export interface CreateCompanyRequestDto {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly type: 'CreateCompany';
  readonly payload: CreateCompanyPayloadDto;
}

/** Levels at the start and end of a fight that credited this skill. */
export interface BattlePracticeSkillDto {
  readonly skillId: string;
  readonly levelBefore: number;
  readonly levelAfter: number;
}

export function isBattlePracticeSkill(value: unknown): value is BattlePracticeSkillDto {
  if (value === null || typeof value !== 'object') return false;
  const { skillId, levelBefore, levelAfter } = value as Partial<BattlePracticeSkillDto>;
  return (
    typeof skillId === 'string' &&
    skillId.length > 0 &&
    typeof levelBefore === 'number' &&
    typeof levelAfter === 'number' &&
    Number.isSafeInteger(levelBefore) &&
    Number.isSafeInteger(levelAfter) &&
    levelBefore >= 0 &&
    levelAfter >= levelBefore
  );
}

export type CompanyFighterAppearanceDto = 'W01S' | 'W04F' | 'W13' | 'W15' | 'W16' | 'W17';

export type PerkMilestone = 3 | 5 | 10 | 15 | 25 | 60;
export interface CompanyPerkDto {
  readonly perkId: string;
  readonly skillId: string;
  readonly milestone: PerkMilestone;
  readonly condition?: 'intact' | 'exposed' | 'tired';
  readonly effect: { readonly attribute: string; readonly value: number };
}

/**
 * What a company has learned about a person's character. A part that is still unknown is absent
 * and says instead how long it may take: enough survived battles or enough days, whichever is first.
 */
export interface PersonTraitsDto {
  readonly traitIds?: readonly string[];
  readonly traitsAfter?: { readonly battles: number; readonly days: number };
  readonly talent?: { readonly skillId: string; readonly stars: 1 | 2 | 3 };
  readonly talentAfter?: { readonly battles: number; readonly days: number };
}

/** Narrow allowlisted view derived from the company's observation projection. */
export interface CompanySummaryDto {
  /** Public descriptions only. Only a member’s perkChoices are actionable. */
  readonly perkCatalogue?: readonly CompanyPerkDto[];
  readonly companyId: string;
  readonly revision: string;
  readonly companyPresentation: { readonly name: string; readonly bannerId: string } | null;
  readonly leaderId: string | null;
  /** Immutable founder identity, when known to the company owner. */
  readonly founderId?: string;
  readonly runStatus: 'ACTIVE' | 'GAME_OVER' | 'UNKNOWN';
  /** Field party limits from the latest observation of the current leader. */
  readonly fieldPartyCapacity?: {
    readonly current: number;
    readonly next?: { readonly leadershipLevel: number; readonly capacity: number };
  };
  /** People who left alive and may still be owed pay. They are not in `characters`. */
  readonly former?: readonly { readonly characterId: string; readonly name: string }[];
  readonly characters: readonly {
    readonly characterId: string;
    readonly name: string;
    readonly sex?: string;
    readonly appearance?: CompanyFighterAppearanceDto;
    readonly nicknameTextKey: string | null;
    /** The past this person had before the company; absent for people from older worlds. */
    readonly backgroundId?: string;
    readonly traits?: PersonTraitsDto;
    readonly perkIds: readonly string[];
    /** Last observed skill levels for this company member. */
    readonly skills?: readonly { readonly skillId: string; readonly level: number }[];
    /** Absent if no report is available. Empty if the fighter earned no practice. */
    readonly lastBattlePractice?: readonly BattlePracticeSkillDto[];
    /** Choice authority derived only from this observer's known level and selected perk IDs. */
    readonly perkChoices?: readonly CompanyPerkDto[];
    /** Catalogue options this fighter can never take: already learned elsewhere or retired. */
    readonly closedPerkIds?: readonly string[];
    readonly knownStatus: 'AVAILABLE' | 'IN_ENCOUNTER' | 'OUT_OF_CONTACT' | 'CAPTIVE' | 'DEAD';
    /** The owner knows whether this character travels with the active field party. */
    readonly inFieldParty?: boolean;
    /** A local, available reserve can join through the explicit roster action. */
    readonly canJoinFieldParty?: boolean;
    readonly fieldPartyFull?: boolean;
  }[];
}
/** Safe, owner-private payroll observation; absent on historical responses means unavailable. */
export interface CompanyPayrollDto {
  readonly atTick: string;
  readonly publicRevision: string;
  /** Exact current daily wage total for known active agreements, when available. */
  readonly agreedDailyWageMilli?: string;
  readonly pools: readonly {
    readonly poolId: string;
    readonly walletId: string;
    readonly location: {
      readonly kind: 'AT' | 'TERRAIN' | 'MOVING' | 'TRANSIT';
      readonly [key: string]: string;
    };
    readonly cashQ: string;
    readonly reservedQ: string;
    readonly spendableQ: string;
  }[];
  readonly services: readonly {
    readonly membershipId: string;
    readonly poolId: string;
    readonly currentAgreedRateMilli: string;
    readonly materialSupportOnly: boolean;
  }[];
  readonly claims: readonly {
    readonly claimId: string;
    readonly membershipId: string;
    readonly poolId: string;
    readonly payee: {
      readonly kind: 'CHARACTER' | 'COMPANY' | 'ESTATE' | 'WORLD';
      readonly id: string;
    };
    readonly dueAt: string;
    readonly estimatedQ: string;
    readonly cashPaidQ: string;
    readonly currentMaintenanceQ: string;
    readonly pendingQ: string;
    readonly unsecuredQ: string;
  }[];
  readonly owedQ: string;
  readonly dueQ: string;
  readonly payableQ: string;
  readonly duePayableQ: string;
}
interface CompanyCareWoundDto {
  readonly characterId: string;
  readonly conditionId: string;
  readonly definitionId: string;
}

/** Owner-private physical and money view; only the owning account receives it. */
export interface CompanyHoldingsDto {
  /** Accessible owner-private containers; absent on older servers. Moving items preserves ownership. */
  readonly transfer?: {
    readonly containers: readonly {
      readonly containerId: string;
      readonly carrierCharacterId: string | null;
      readonly kind: string;
      /** False for a world-custodied source that can be emptied into owned storage. */
      readonly canReceive?: boolean;
    }[];
    readonly items: readonly {
      readonly itemId: string;
      readonly containerId: string;
      readonly quantity: number;
    }[];
  };
  /** Owner-known wound instances and locally available material-care choices. */
  readonly care?: {
    /** Offered only while the company stands at the chapel in Kamenny Brod. */
    readonly chapelService?: {
      readonly priceQ: string;
      readonly availableCashQ: string;
      readonly payee: 'father-nikon';
    };
    /** Observed field-party wounds and local prerequisites, absent on older servers. */
    readonly readiness?: {
      readonly inBattle: boolean;
      readonly waiting: readonly (CompanyCareWoundDto & {
        readonly needs: readonly ('STOP' | 'PHYSICIAN' | 'KIT')[];
      })[];
      readonly recovering: readonly CompanyCareWoundDto[];
      readonly restOnly: readonly CompanyCareWoundDto[];
    };
    readonly treatments: readonly (CompanyCareWoundDto & {
      readonly careDefinitionId: string;
      readonly providers: readonly { readonly characterId: string }[];
      /** Who pays at the chapel when nobody of the company can heal. Send it as the provider. */
      readonly chapelBearerId?: string;
      readonly materials: readonly {
        readonly itemId: string;
        readonly definitionId: string;
        readonly quantity: number;
      }[];
    })[];
  };
  readonly supplies?: {
    readonly rations: number;
    readonly people: number;
    readonly days: number;
    /** Unbroken days without food up to the last settled moment. Absent once someone eats. */
    readonly hungryDays?: number;
  };
  /** Optional for old response compatibility; missing means no payroll snapshot is available. */
  readonly payroll?: CompanyPayrollDto;
  /** Exact company-owned cash in q units (1 crown = 1,000,000 q); members' purses excluded. */
  readonly cashQ: string;
  readonly wallets: readonly {
    readonly walletId: string;
    readonly siteId: string;
    /** Member who owns the purse, or null for a company wallet. */
    readonly ownerCharacterId: string | null;
    readonly cashQ: string;
  }[];
  readonly items: readonly {
    readonly itemId: string;
    readonly definitionId: string;
    /** Present for a trophy with a name of its own. Its bonuses are already in the numbers. */
    readonly nameId?: string;
    /** What a master sewed onto this coat. Its changes are already in the numbers. */
    readonly liningId?: LiningId;
    /** Present for better than ordinary weapons and armour. */
    readonly tier?: 2 | 3 | 4;
    /** Maximum stamina the wearer gives up in battle; half of the worn total slows initiative. */
    readonly burden?: number;
    /** Defence the wearer gains in battle. */
    readonly defense?: number;
    readonly quantity: number;
    readonly currentCondition: number;
    readonly maximumCondition: number;
    /** Protection after one kit from the local party wagon, when available. */
    readonly repairTo?: number;
    /** The fullest single repair the wagon's kits allow, when it takes more than one. */
    readonly repairAll?: { readonly kits: number; readonly repairTo: number };
    /** Character carrying the item, or null for party supply / other containers. */
    readonly carrierCharacterId: string | null;
    /** True only for cargo travelling with the field party. Older servers omit this. */
    readonly inPartySupply?: boolean;
    readonly equippedBy: string | null;
    /** Definition of a companion item required in the other hand. */
    readonly requiresOffHand?: string;
    /** Number of hands required by the item definition, when specified. */
    readonly hands?: 1 | 2;
    /** This item's ordinary attack in the current campaign rules, for comparing owned main-hand weapons. */
    readonly ordinaryAttack?: {
      readonly minimumRange: number;
      readonly maximumRange: number;
      readonly actionPointCost: number;
      readonly staminaCost: number;
      readonly minimumDamage: number;
      readonly maximumDamage: number;
      readonly accuracyModifier: number;
      readonly defenseModifier: number;
      /** A raised shield does not soften this weapon's blows. */
      readonly ignoresShieldGuard?: true;
      readonly actionPointsPerActivation: number;
      readonly againstArmor: {
        readonly armor: number;
        readonly minimumHealthDamage: number;
        readonly maximumHealthDamage: number;
        readonly minimumArmorDamage: number;
        readonly maximumArmorDamage: number;
      };
    };
    /** Body slot the item can occupy, or null for supplies. */
    readonly slot: 'HEAD' | 'BODY' | 'MAIN_HAND' | 'OFF_HAND' | 'BELT' | null;
  }[];
  readonly people: readonly {
    readonly characterId: string;
    /** Died in an encounter this company witnessed. */
    readonly fallen: boolean;
    readonly currentHealth: number | null;
    readonly maximumHealth: number | null;
    readonly currentStamina: number | null;
    readonly maximumStamina: number | null;
    readonly currentMorale?: number | null;
    readonly maximumMorale?: number | null;
    /** Unresolved physical conditions (wounds, illness) by definition id. */
    readonly conditions: readonly string[];
    /** Lawfully observed local duty state and actions currently available to the owner. */
    readonly recovery?: {
      readonly assignment: 'FIELD' | 'RECOVERY' | 'OTHER';
      readonly canRest: boolean;
      readonly canReturnToField: boolean;
      readonly requiredWalletSiteId?: string;
      readonly forecast?: {
        readonly ticks: number;
        readonly food?: {
          readonly newRations: number;
          readonly sufficient: boolean;
        };
      };
    };
  }[];
  /** The company's party is in a field camp that covers its current food. */
  readonly fieldCamp: boolean;
  /** Wages earned and not yet paid, and the part of them already due. */
  readonly wagesOwedQ: string;
  readonly wagesDueQ: string;
}
export interface CompanyReadResponseDto {
  readonly schemaVersion: 1;
  readonly company: CompanySummaryDto | null;
  /** Present whenever company is present. */
  readonly holdings?: CompanyHoldingsDto;
}
export interface CompanyCommandAcceptedDto {
  readonly commandId: string;
  readonly ok: true;
  readonly publicRevision: string;
}
/** Must be rendered from public observations, never a raw domain result/state/error object. */
export interface CompanyCommandRejectionDto {
  readonly commandId: string;
  readonly ok: false;
  readonly publicRevision: string;
  readonly reason?: 'PLACE_UNSAFE';
  readonly code:
    | 'INVALID_COMMAND'
    | 'NOT_AUTHORIZED'
    | 'CONTACT_OR_ACCESS_REQUIRED'
    | 'UNSUPPORTED_ACTION'
    | 'IDEMPOTENCY_CONFLICT'
    | 'STALE_REVISION'
    | 'INSUFFICIENT_ITEMS'
    | 'INSUFFICIENT_STAMINA'
    | 'INSUFFICIENT_FUNDS'
    | 'CAPACITY'
    | 'OUT_OF_STOCK';
}

export const ORDINARY_PLAYER_COMPANY_COMMAND_TYPES = [
  'BuySupplies',
  'LineArmor',
  'Recruit',
  'TryOutRecruit',
  'JoinFieldParty',
  'SetAssignment',
  'RequestDeparture',
  'PayClaims',
  'PayDeceasedWages',
  'GrantFarewell',
  'TransferFunds',
  'BeginFieldCamp',
  'EndMaintenance',
  'AcceptSafeService',
  'AmendSafeService',
  'EndSafeService',
  'StartLearning',
  'StartRetraining',
  'StopLearning',
  'ChoosePerk',
  'ResolveNickname',
  'ApplyCare',
  'ReturnToService',
  'DesignateHeir',
  'ResolveLeadership',
  'ChangePresentation',
  'RenameCompany',
  'TransferItem',
  'EquipItem',
  'BeginFieldCamp',
  'EndFieldCamp',
  'RepairItem',
  'ClaimLoot',
] as const;
export type OrdinaryPlayerCompanyCommandType =
  (typeof ORDINARY_PLAYER_COMPANY_COMMAND_TYPES)[number];

/** Payloads whose complete ordinary-command effects and public readback are enabled in V2. */
export interface OrdinaryPlayerCompanyPayloads {
  /** Settle a known deceased member's earned wages to the accepted local external sink. */
  readonly PayDeceasedWages: { readonly characterId: string };
  /** Pay existing due claims from an accessible company pool; core owns selection and allocation. */
  readonly PayClaims: {
    readonly poolId: string;
    readonly amountQ: string;
    readonly claimIds: readonly string[];
    readonly mode: 'DEFAULT' | 'TARGETED';
    readonly payeeId?: string;
  };
  readonly Recruit: {
    readonly offerId: string;
    readonly offerRevision: string;
    /** The price on the screen. The hire is refused when it has changed since. */
    readonly signingQ?: string;
  };
  /** Pay a stranger to show traits and talent to this company before any hire. */
  readonly TryOutRecruit: { readonly offerId: string; readonly offerRevision: string };
  readonly JoinFieldParty: { readonly characterId: string };
  readonly BuySupplies: {
    readonly siteId: string;
    readonly quantity: number;
    readonly shopRevision: string;
    /** Weapons and armour are bought one at a time and always name their price. */
    readonly goodId?: SupplyGoodId | GearGoodId;
    /** The price on the screen. The purchase is refused when it has changed since. */
    readonly unitPriceQ?: string;
  };
  /** Have hides or bones sewn onto one coat of the party. The master names the price. */
  readonly LineArmor: {
    readonly siteId: string;
    readonly itemId: string;
    readonly liningId: LiningId;
    readonly shopRevision: string;
  };
  /** Settle a known deceased member's earned wages to the accepted local external sink. */
  readonly RenameCompany: {
    readonly name: string;
    readonly bannerId: string;
  };
  readonly ChoosePerk: {
    readonly characterId: string;
    readonly perkId: string;
    readonly milestone: PerkMilestone;
  };
  readonly ResolveNickname: { readonly proposalId: string; readonly accept: boolean };
  /** Pitch a field camp where the party stands still; the server attests the site. */
  readonly BeginFieldCamp: Record<string, never>;
  /** Strike the party's field camp. */
  readonly EndFieldCamp: Record<string, never>;
  /** Enter, amend or leave Gordey's currently offered local guard service. */
  readonly AcceptSafeService: {
    readonly offerId: string;
    readonly beneficiaryIds: readonly string[];
    readonly quoteRevision: string;
  };
  readonly AmendSafeService: {
    readonly agreementId: string;
    readonly beneficiaryIds: readonly string[];
    readonly quoteRevision: string;
  };
  readonly EndSafeService: { readonly agreementId: string };
  /** Part with a companion in a settlement: they are paid, their company gear stays. */
  readonly RequestDeparture: { readonly characterId: string };
  /** Put an item the character already carries into a body slot; access is server-attested. */
  readonly EquipItem: {
    readonly characterId: string;
    readonly itemId: string;
    readonly slotId: 'HEAD' | 'BODY' | 'MAIN_HAND' | 'OFF_HAND' | 'BELT';
  };
  /** Spend one local wagon kit. The server selects and verifies the materials. */
  /** `kits` defaults to one. */
  readonly RepairItem: { readonly itemId: string; readonly kits?: number };
  /** Relocate existing property between accessible containers; the server supplies access evidence. */
  readonly TransferItem: {
    readonly itemId: string;
    readonly quantity: number;
    readonly fromContainerId: string;
    readonly toContainerId: string;
  };
  /** Apply one locally performed treatment using an accessible material instance. */
  readonly ApplyCare: {
    readonly characterId: string;
    readonly conditionId: string;
    readonly providerId: string;
  } & (
    | { readonly mode?: 'MATERIAL'; readonly resourceItemId: string }
    | { readonly mode: 'CHAPEL'; readonly resourceItemId?: never }
  );
  /** Rest locally or return to field duty; location, funding and eligibility are server-derived. */
  readonly SetAssignment: {
    readonly characterId: string;
    readonly assignment: 'FIELD' | 'RECOVERY';
  };
  /** Start the one currently offered local course; the server supplies all teaching terms. */
  readonly StartLearning: {
    readonly courseId: string;
    readonly characterId: string;
    readonly resourceIds: readonly string[];
  };
  /** Start the one offered Kamenny Brod milestone-25 blade perk replacement. */
  readonly StartRetraining: {
    readonly courseId: string;
    readonly characterId: string;
    readonly oldPerkId: string;
    readonly newPerkId: string;
  };
  /** Stop the caller's active course; settlement uses server-observed elapsed time. */
  readonly StopLearning: { readonly taskId: string };
}

export interface CompanyRetrainingResponseDto {
  readonly publicRevision: string;
  readonly retraining: {
    readonly courseId: string;
    readonly providerId: string;
    readonly skillId: string;
    readonly durationTicks: string;
    readonly costQPerDay: string;
    readonly status:
      'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETE' | 'STOPPED' | 'INTERRUPTED' | 'UNAVAILABLE';
    readonly unavailableReason?: 'NOT_LOCAL' | 'OTHER_LEARNING' | 'NO_ELIGIBLE_LEARNER';
    readonly learners: readonly {
      readonly characterId: string;
      readonly masteredPerkId: string;
      readonly replacementPerkId: string;
    }[];
    readonly progress?: {
      readonly taskId: string;
      readonly learnerId: string;
      readonly oldPerkId: string;
      readonly newPerkId: string;
      readonly acceptedTicks: string;
      readonly remainingTicks: string;
      readonly chargedQ: string;
    };
  };
}

export interface LocalRecruitOfferDto {
  readonly offerId: string;
  readonly offerRevision: string;
  readonly characterId: string;
  readonly name: string;
  readonly sex?: string;
  readonly appearance?: CompanyFighterAppearanceDto;
  readonly backgroundId?: string;
  readonly traits?: PersonTraitsDto;
  /** Price of a tryout; absent when there is nothing left to learn this way. */
  readonly tryoutQ?: string;
  readonly skills: readonly { readonly skillId: string; readonly level: number }[];
  /** Always empty: hidden talents stay on the server. */
  readonly aptitudes: readonly { readonly skillId: string; readonly valueBps: number }[];
  readonly health: { readonly current: number; readonly maximum: number };
  readonly stamina: { readonly current: number; readonly maximum: number };
  readonly conditions: readonly string[];
  readonly signingQ: string;
  readonly dailyWageMilli: string;
  readonly physician: boolean;
}

export interface LocalRecruitOffersResponseDto {
  /** Nobody signs on or shows their skill: people wait for a raid tomorrow, or are besieged. */
  readonly closedBy?: 'EVE' | 'SIEGE';
  readonly offers: readonly LocalRecruitOfferDto[];
}

export interface CompanyCourseResponseDto {
  readonly course: {
    readonly publicRevision?: string;
    readonly courseId: string;
    readonly providerId: string;
    readonly skillId: string;
    readonly durationTicks: string;
    readonly costQPerDay: string;
    /** Cash currently available to spend from the local course purse. */
    readonly availableCashQ?: string;
    readonly status: 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETE' | 'UNAVAILABLE';
    readonly unavailableReason?:
      'NOT_LOCAL' | 'NO_RESOURCE' | 'NO_ELIGIBLE_LEARNER' | 'OTHER_LEARNING';
    readonly learners: readonly {
      readonly characterId: string;
      readonly currentLevel: number;
      readonly resourceIds: readonly string[];
      readonly tuition?: { readonly ticks: string; readonly maximumChargeQ: string };
    }[];
    readonly progress?: {
      readonly taskId: string;
      readonly learnerId: string;
      readonly outcome?: 'ACTIVE' | 'COMPLETE' | 'BUDGET_LIMIT' | 'STOPPED' | 'INTERRUPTED';
      readonly acceptedTicks: string;
      readonly plannedTicks?: string;
      readonly remainingTicks: string;
      readonly chargedQ: string;
      /** Levels at admission and after the latest accepted course time. */
      readonly skillLevels?: { readonly before: number; readonly after: number };
    };
  };
}

export interface CompanyGuardServiceResponseDto {
  readonly publicRevision: string;
  readonly local: boolean;
  readonly providerName: 'Гордей Лапа';
  readonly unavailableReason?: 'PLACE_UNSAFE' | 'UNPAID_OBLIGATIONS';
  readonly unpaidWageMemberIds?: readonly string[];
  readonly offer?: {
    readonly offerId: string;
    readonly quoteRevision: string;
    readonly beneficiaryIds: readonly string[];
  };
  readonly agreement?: {
    readonly agreementId: string;
    readonly beneficiaryIds: readonly string[];
  };
}

export type EnabledOrdinaryPlayerCompanyCommandType = keyof OrdinaryPlayerCompanyPayloads;
export type OrdinaryPayloadForType<Type extends EnabledOrdinaryPlayerCompanyCommandType> =
  OrdinaryPlayerCompanyPayloads[Type];

/** Strict V2 player intent. Authority, company, time and canonical revision are server supplied. */
export type OrdinaryPlayerCompanyCommandV2Dto = {
  [Type in EnabledOrdinaryPlayerCompanyCommandType]: {
    readonly schemaVersion: 2;
    readonly commandId: string;
    readonly expectedPublicRevision: string;
    readonly type: Type;
    readonly payload: OrdinaryPayloadForType<Type>;
  };
}[EnabledOrdinaryPlayerCompanyCommandType];

/** Rations are sold in every settlement, the other goods in one each. */
export type SupplyGoodId = 'RATION' | 'MEDICAL_UNIT' | 'REPAIR_UNIT';

/** New weapons and armour, sold only at the market of Каменный Брод. */
export const GEAR_GOOD_IDS = [
  'sword',
  'spear',
  'raider-weapon',
  'bow',
  'great-weapon',
  'shield',
  'simple-helmet',
  'padded-coat',
  'war-axe',
  'war-spear',
  'leather-coat',
  'kettle-helmet',
] as const;
export type GearGoodId = (typeof GEAR_GOOD_IDS)[number];

/** One kind of new gear on a shelf that every company shares. */
export interface GearOfferDto {
  readonly goodId: GearGoodId;
  readonly priceQ: string;
  readonly left: number;
  /** Campaign tick when the next one is brought. Absent while the shelf is full. */
  readonly nextAtTick?: string;
  readonly weightG: number;
  /** False when the party cannot carry one more of these. */
  readonly fitsWagon: boolean;
  /** The thing itself, described like one the company already owns. */
  readonly item: CompanyHoldingsDto['items'][number];
}

/** What the master at the market of Каменный Брод sews onto body armour. */
export const LINING_IDS = [
  'wolf-fur',
  'boar-leather',
  'grave-leather',
  'bear-fur',
  'bone-charm',
] as const;
export type LiningId = (typeof LINING_IDS)[number];

/** One lining, and what it would do to each coat that the party has with it. */
export interface LiningOfferDto {
  readonly liningId: LiningId;
  readonly priceQ: string;
  readonly part: {
    readonly definitionId: string;
    readonly needed: number;
    readonly held: number;
  };
  readonly coats: readonly ({ readonly itemId: string } & (
    | {
        readonly after: Pick<
          CompanyHoldingsDto['items'][number],
          'currentCondition' | 'maximumCondition' | 'burden' | 'defense'
        >;
      }
    | { readonly refusal: 'SAME_LINING' | 'NO_BURDEN' }
  ))[];
}

export interface SupplyShopDto {
  readonly siteId: string;
  readonly revision: string;
  readonly rationPriceQ: string;
  /** Owner-private cash accessible at this shop, after current reservations. */
  readonly availableCashQ?: string;
  readonly rations: number;
  readonly herbalistMedicalUnits: number;
  readonly medicalUnitPriceQ: string;
  readonly repairUnits: number;
  readonly repairUnitPriceQ: string;
  /** Present only where weapons and armour are sold. */
  readonly gear?: readonly GearOfferDto[];
  /** Present only where a master sews hides and bones onto armour. */
  readonly linings?: readonly LiningOfferDto[];
}
