import type { CompanyGoalsDto } from './goals.js';
import type { CompanyStandingDto } from './standing.js';
import { isRecord } from './value-guards.js';
import type { WorldPointFpDto } from './world-point.js';

export interface FirstHuntLocationDto {
  readonly siteId: string;
  readonly areaId: string;
}

export const FIRST_HUNT_INSTANCE_ID = 'ci.m1.raider-standard.01';
export const WHOSE_WOLVES_INSTANCE_ID = 'ci.m1.whose-wolves.01';

/** Hunt contracts sharing the FIRST HUNT runtime (owner decision 2026-10-02). */
export const HUNT_INSTANCE_IDS = [
  FIRST_HUNT_INSTANCE_ID,
  'ci.m1.wolf-trail.01',
  'ci.m1.not-one-pack.01',
  WHOSE_WOLVES_INSTANCE_ID,
  'ci.m1.mill-beast.01',
  'ci.m1.toll-post.01',
  'ci.m1.river-camp.01',
  'ci.m1.sheepfold.01',
  'ci.m1.raid-camp.01',
  'ci.m1.bounty-severny-dvor.01',
  'ci.m1.bounty-severny-dvor.02',
  'ci.m1.bounty-severny-dvor.03',
  'ci.m1.bounty-bereznyak.01',
  'ci.m1.bounty-bereznyak.02',
  'ci.m1.bounty-bereznyak.03',
  'ci.m1.bounty-tikhaya-gat.01',
  'ci.m1.bounty-tikhaya-gat.02',
  'ci.m1.bounty-tikhaya-gat.03',
  'ci.m1.bounty-kamenny-brod.01',
  'ci.m1.bounty-kamenny-brod.02',
  'ci.m1.bounty-kamenny-brod.03',
] as const;

/** Places where a pack or a camp settles again after every defeat. */
export const LAIR_PLACES = [
  'fold',
  'meadow',
  'landing',
  'gate',
  'ferry',
  'oats',
  'pack',
  'burial',
  'night-fold',
  'hives',
  'stray',
  'mill',
  'bridge',
  'redoubt',
  'ruin',
  'graves',
  'tollhouse',
  'clay-bank',
] as const;
export type LairPlaceId = (typeof LAIR_PLACES)[number];

/** The day it opened and its step of growth. `.2` at the end marks the higher pay for fights. */
export type LairInstanceId = `ci.m1.lair-${LairPlaceId}.${number}.${number}`;

/**
 * Work against strong foes, by the settlement that pays and the group it wants gone, or in a war
 * by the duchy that pays and the settlement to fight for.
 */
export const HEAVY_ORDERS = [
  'kamenny-brod-veterans',
  'kamenny-brod-deserters',
  'kamenny-brod-captain',
  'tikhaya-gat-captain',
  'tikhaya-gat-veterans',
  'tikhaya-gat-deserters',
  'war-zhitnoe-siege-severny-dvor',
  'war-polesye-siege-severny-dvor',
  'war-zhitnoe-siege-tikhaya-gat',
  'war-polesye-siege-tikhaya-gat',
  'war-zhitnoe-siege-kamenny-brod',
  'war-polesye-siege-kamenny-brod',
  'war-zhitnoe-garrison-severny-dvor',
  'war-polesye-garrison-severny-dvor',
  'war-zhitnoe-garrison-tikhaya-gat',
  'war-polesye-garrison-tikhaya-gat',
] as const;
export type HeavyOrderName = (typeof HEAVY_ORDERS)[number];

/** The day on which the payer asked for it, with the same mark of the higher pay. */
export type HeavyOrderInstanceId = `ci.m1.heavy-${HeavyOrderName}.${number}`;
export type HuntInstanceId =
  (typeof HUNT_INSTANCE_IDS)[number] | LairInstanceId | HeavyOrderInstanceId;

const LAIR_INSTANCE_ID = new RegExp(
  `^ci\\.m1\\.lair-(?:${LAIR_PLACES.join('|')})\\.(?:0|[1-9][0-9]{0,6})\\.[1-9](?:\\.2)?$`,
);

const HEAVY_ORDER_INSTANCE_ID = new RegExp(
  `^ci\\.m1\\.heavy-(?:${HEAVY_ORDERS.join('|')})\\.(?:0|[1-9][0-9]{0,6})(?:\\.2)?$`,
);

export function isHuntInstanceId(value: unknown): value is HuntInstanceId {
  return (
    typeof value === 'string' &&
    (LAIR_INSTANCE_ID.test(value) ||
      HEAVY_ORDER_INSTANCE_ID.test(value) ||
      (HUNT_INSTANCE_IDS as readonly string[]).includes(value))
  );
}

const LAIR_FOES = [
  'WOLF',
  'BOAR',
  'GRAVE_BEAST',
  'BEAR',
  'BONES',
  'AXEMAN',
  'HEAVY',
  'ARCHER',
  'VETERAN',
  'DESERTER',
  'DESERTER_ARCHER',
  'CAPTAIN',
] as const;
const LAIR_ADVICE = [
  'TWO',
  'THREE',
  'FOUR',
  'FOUR_ARMORED',
  'TWO_COMPANIES',
  'TWO_COMPANIES_ARMORED',
] as const;

/** The roads and the wood where people or wolves from a lair walk. */
const LAIR_BANDS = ['wood-road', 'mill-road', 'river-road', 'grey-pack'] as const;

/** What the village tells everyone about a danger that lives near it. */
export interface HuntLairDto {
  /** Everyone who came, including those already killed in an earlier battle. */
  readonly foes: readonly { readonly kind: (typeof LAIR_FOES)[number]; readonly count: number }[];
  /** Full campaign days since the first of them came. */
  readonly days: number;
  /** One more foe comes on the next campaign day unless a company takes the work. */
  readonly growing: boolean;
  /** Present once nobody else comes: they leave tomorrow or a day later. All but the dead rob the
   *  paying settlement then. */
  readonly raidsTomorrow?: boolean;
  /** The smallest party that won at least 80% of simulated battles. */
  readonly advice: (typeof LAIR_ADVICE)[number];
  /** Another company took the work from this one. The reward is open to both. */
  readonly takenOver?: true;
  /** Its people also walk here, and they leave when the lair falls. */
  readonly watches?: (typeof LAIR_BANDS)[number];
}

/** Personal work for a known company: nobody can take it over, and it has a deadline. */
export interface HuntHeavyOrderDto {
  readonly foes: HuntLairDto['foes'];
  readonly advice: HuntLairDto['advice'];
  /** The part of the reward that the signing company gets for its renown. */
  readonly renownRaiseQ?: string;
  /** Campaign ticks allowed from acceptance. */
  readonly deadlineTicks: string;
  /** The campaign tick at which a signed order ends unpaid. */
  readonly deadlineAtTick?: string;
  /** Why the payer will not give this offer to the viewing company. */
  readonly refusal?:
    | { readonly kind: 'DISTRUST' | 'OTHER_SIDE' }
    | { readonly kind: 'RENOWN'; readonly points: number; readonly needed: number };
}

export interface FirstHuntTermsDto {
  readonly profileId: string;
  readonly issuerId: string;
  readonly issuerLocation: FirstHuntLocationDto;
  readonly objectiveLocation: FirstHuntLocationDto;
  readonly rewardQ: string;
  readonly claimPolicy: 'UNIQUE_CURRENT_BEARER';
  readonly maximumHelpers: 1;
}

export interface FirstHuntPickupTargetDto {
  readonly containerId: string;
  readonly label: string;
  readonly availableWeightG: string;
}

export interface WhoseWolvesQuestViewDto {
  readonly findings: readonly ('bones-and-fish-guts' | 'efim-feeds-the-pack')[];
  readonly outcome?: 'PACK_KILLED' | 'PACK_SPARED_AND_EXPOSED';
  readonly raidAtTick?: string;
  readonly guideAvailable?: boolean;
  readonly issuerRefusalPending?: boolean;
  readonly deniedOfferInstanceId?: string;
}

export interface FirstHuntContractViewDto {
  readonly instanceId: HuntInstanceId;
  readonly definitionEdition: string;
  readonly termsDigest: string;
  readonly terms: FirstHuntTermsDto;
  readonly yourRole: 'NONE' | 'OWNER' | 'HELPER';
  readonly knownState:
    | 'OFFERED'
    | 'ACTIVE'
    | 'ENCOUNTER_ACTIVE'
    | 'PROOF_AVAILABLE'
    | 'PROOF_HELD'
    | 'SETTLED'
    /** The deadline of a heavy order passed. Nobody will be paid for it. */
    | 'EXPIRED';
  readonly yourJoinIntent: boolean;
  readonly joinConfirmationExpired?: true;
  readonly repeatAvailable?: boolean;
  readonly helperSlot: 'AVAILABLE' | 'OCCUPIED';
  /** Told to the owner while a battle can start. It may start without a helper who is not ready. */
  readonly helper?: { readonly companyName: string; readonly ready: boolean };
  /** The owner began the battle without your company, which was its helper. */
  readonly startedWithoutYou?: true;
  readonly encounterId: string | null;
  /** Private to a company that actually participated, including a former helper. */
  readonly terminal?: {
    readonly effects: 'PENDING' | 'APPLIED';
    readonly hostileRetreated: boolean;
  };
  readonly pickupTargets: readonly FirstHuntPickupTargetDto[];
  /** Issued only to the company credited by the stored redemption. */
  readonly rewardReceived?: true;
  readonly whoseWolves?: WhoseWolvesQuestViewDto;
  readonly issuerRefusedOffer?: boolean;
  readonly lair?: HuntLairDto;
  readonly heavy?: HuntHeavyOrderDto;
  readonly yourProof: null | {
    readonly itemId: string;
    readonly containerId: string;
    readonly redemption: 'UNREDEEMED' | 'REDEEMED';
  };
}

export interface FirstHuntReadResponseDto {
  readonly schemaVersion: 1;
  readonly publicRevision: string;
  readonly contract: FirstHuntContractViewDto | null;
}

export type FirstHuntCommandDto =
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'ACCEPT' | 'HELP';
      readonly payload: { readonly instanceId: string; readonly termsDigest: string };
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'LEAVE' | 'PRESENT';
      readonly payload: { readonly instanceId: string };
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'JOIN';
      /** The owner does not wait for its helper: whoever is not ready loses the place. */
      readonly payload: { readonly instanceId: string; readonly withoutHelper?: true };
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'OBSERVE';
      readonly payload: {
        readonly instanceId: string;
        readonly findingId: 'bones-and-fish-guts' | 'efim-feeds-the-pack';
      };
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'REPORT_SPARED';
      readonly payload: { readonly instanceId: string };
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly expectedPublicRevision: string;
      readonly type: 'PICKUP';
      readonly payload: { readonly instanceId: string; readonly toContainerId: string };
    };

export interface FirstHuntCommandAcceptedDto {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly ok: true;
  readonly receiptId: string;
  readonly publicRevision: string;
}

export interface FirstHuntCommandRejectedDto {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly ok: false;
  readonly publicRevision: string;
  readonly code:
    | 'INVALID_COMMAND'
    | 'NOT_AUTHORIZED'
    | 'NOT_AVAILABLE'
    | 'STALE_REVISION'
    | 'TERMS_CHANGED'
    | 'INCOMPATIBLE_ACTIVITY'
    | 'INCOMPLETE_LOADOUT'
    | 'JOIN_CONFIRMATION_EXPIRED'
    | 'CAPACITY'
    | 'INSUFFICIENT_FUNDS'
    /**
     * A heavy order: its deadline passed, the company is little known, the payer is angry, or the
     * company serves the other duchy in this siege.
     */
    | 'ORDER_EXPIRED'
    | 'RENOWN_TOO_LOW'
    | 'ISSUER_DISTRUST'
    | 'OTHER_SIDE';
  /** Additional public detail for a known reason behind an otherwise generic activity refusal. */
  readonly reason?: 'INCOMPLETE_WEAPON_PAIR';
}

/** A one-time issuer refusal is a rejected service result with a durable replay receipt. */
export interface FirstHuntIssuerRefusalDto {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly ok: false;
  readonly receiptId: string;
  readonly publicRevision: string;
  readonly result: 'ISSUER_REFUSED_OFFER';
}

export type FirstHuntCommandResponseDto =
  FirstHuntCommandAcceptedDto | FirstHuntCommandRejectedDto | FirstHuntIssuerRefusalDto;

export interface WorldTravelPreviewRequestDto {
  readonly schemaVersion: 1;
  readonly purpose: 'NEW' | 'RETURN';
  readonly edgeIds: readonly string[];
}

export interface WorldTravelPreviewResponseDto {
  readonly schemaVersion: 1;
  readonly publicRevision: string;
  readonly routeEpoch: string;
  readonly atTick: string;
  readonly purpose: 'NEW' | 'RETURN';
  readonly edgeIds: readonly string[];
  readonly knownShortage: boolean;
  readonly assumptions: readonly string[];
  readonly requiredStockUnits: string;
  readonly availableStockUnits: string;
}

const hasExactKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 128;

const isDecimal = (value: unknown): value is string =>
  typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value);

export function isFirstHuntCommand(value: unknown): value is FirstHuntCommandDto {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, [
      'schemaVersion',
      'commandId',
      'expectedPublicRevision',
      'type',
      'payload',
    ]) ||
    value['schemaVersion'] !== 1 ||
    !isText(value['commandId']) ||
    !isDecimal(value['expectedPublicRevision']) ||
    !isRecord(value['payload']) ||
    !isText(value['payload']['instanceId'])
  )
    return false;
  const payload = value['payload'];
  switch (value['type']) {
    case 'ACCEPT':
    case 'HELP':
      return (
        hasExactKeys(value, [
          'schemaVersion',
          'commandId',
          'expectedPublicRevision',
          'type',
          'payload',
        ]) &&
        hasExactKeys(payload, ['instanceId', 'termsDigest']) &&
        isText(payload['termsDigest'])
      );
    case 'JOIN':
      return Object.hasOwn(payload, 'withoutHelper')
        ? hasExactKeys(payload, ['instanceId', 'withoutHelper']) &&
            payload['withoutHelper'] === true
        : hasExactKeys(payload, ['instanceId']);
    case 'LEAVE':
    case 'PRESENT':
    case 'REPORT_SPARED':
      return hasExactKeys(payload, ['instanceId']);
    case 'OBSERVE':
      return (
        hasExactKeys(payload, ['instanceId', 'findingId']) &&
        (payload['findingId'] === 'bones-and-fish-guts' ||
          payload['findingId'] === 'efim-feeds-the-pack')
      );
    case 'PICKUP':
      return (
        hasExactKeys(payload, ['instanceId', 'toContainerId']) && isText(payload['toContainerId'])
      );
    default:
      return false;
  }
}

export function isWorldTravelPreviewRequest(value: unknown): value is WorldTravelPreviewRequestDto {
  return (
    isRecord(value) &&
    hasExactKeys(value, ['schemaVersion', 'purpose', 'edgeIds']) &&
    value['schemaVersion'] === 1 &&
    (value['purpose'] === 'NEW' || value['purpose'] === 'RETURN') &&
    Array.isArray(value['edgeIds']) &&
    value['edgeIds'].length > 0 &&
    value['edgeIds'].length <= 16 &&
    value['edgeIds'].every(isText)
  );
}

export function isFirstHuntReadResponse(value: unknown): value is FirstHuntReadResponseDto {
  if (
    !isRecord(value) ||
    !hasExactKeys(value, ['schemaVersion', 'publicRevision', 'contract']) ||
    value['schemaVersion'] !== 1 ||
    !isDecimal(value['publicRevision'])
  )
    return false;
  if (value['contract'] === null) return true;
  const contract = value['contract'];
  if (
    !isRecord(contract) ||
    !hasExactKeys(contract, [
      'instanceId',
      'definitionEdition',
      'termsDigest',
      'terms',
      'yourRole',
      'knownState',
      'yourJoinIntent',
      ...(Object.hasOwn(contract, 'joinConfirmationExpired') ? ['joinConfirmationExpired'] : []),
      'helperSlot',
      ...(Object.hasOwn(contract, 'helper') ? ['helper'] : []),
      ...(Object.hasOwn(contract, 'startedWithoutYou') ? ['startedWithoutYou'] : []),
      'encounterId',
      'pickupTargets',
      'yourProof',
      ...(Object.hasOwn(contract, 'rewardReceived') ? ['rewardReceived'] : []),
      ...(Object.hasOwn(contract, 'repeatAvailable') ? ['repeatAvailable'] : []),
      ...(Object.hasOwn(contract, 'terminal') ? ['terminal'] : []),
      ...(Object.hasOwn(contract, 'whoseWolves') ? ['whoseWolves'] : []),
      ...(Object.hasOwn(contract, 'issuerRefusedOffer') ? ['issuerRefusedOffer'] : []),
      ...(Object.hasOwn(contract, 'lair') ? ['lair'] : []),
      ...(Object.hasOwn(contract, 'heavy') ? ['heavy'] : []),
    ]) ||
    !isHuntInstanceId(contract['instanceId']) ||
    (Object.hasOwn(contract, 'lair') && !isHuntLair(contract['lair'])) ||
    (Object.hasOwn(contract, 'heavy') && !isHeavyOrder(contract['heavy'])) ||
    !isText(contract['definitionEdition']) ||
    !isText(contract['termsDigest']) ||
    !isRecord(contract['terms']) ||
    !hasExactKeys(contract['terms'], [
      'profileId',
      'issuerId',
      'issuerLocation',
      'objectiveLocation',
      'rewardQ',
      'claimPolicy',
      'maximumHelpers',
    ]) ||
    !isText(contract['terms']['profileId']) ||
    !isText(contract['terms']['issuerId']) ||
    !isLocation(contract['terms']['issuerLocation']) ||
    !isLocation(contract['terms']['objectiveLocation']) ||
    !isDecimal(contract['terms']['rewardQ']) ||
    contract['terms']['claimPolicy'] !== 'UNIQUE_CURRENT_BEARER' ||
    contract['terms']['maximumHelpers'] !== 1 ||
    !['NONE', 'OWNER', 'HELPER'].includes(String(contract['yourRole'])) ||
    ![
      'OFFERED',
      'ACTIVE',
      'ENCOUNTER_ACTIVE',
      'PROOF_AVAILABLE',
      'PROOF_HELD',
      'SETTLED',
      'EXPIRED',
    ].includes(String(contract['knownState'])) ||
    typeof contract['yourJoinIntent'] !== 'boolean' ||
    (Object.hasOwn(contract, 'rewardReceived') &&
      (contract['rewardReceived'] !== true || contract['knownState'] !== 'SETTLED')) ||
    (Object.hasOwn(contract, 'joinConfirmationExpired') &&
      (contract['joinConfirmationExpired'] !== true ||
        contract['yourJoinIntent'] ||
        contract['knownState'] !== 'ACTIVE' ||
        contract['yourRole'] === 'NONE')) ||
    (Object.hasOwn(contract, 'repeatAvailable') &&
      typeof contract['repeatAvailable'] !== 'boolean') ||
    !['AVAILABLE', 'OCCUPIED'].includes(String(contract['helperSlot'])) ||
    (Object.hasOwn(contract, 'helper') &&
      (contract['yourRole'] !== 'OWNER' ||
        contract['helperSlot'] !== 'OCCUPIED' ||
        !isRecord(contract['helper']) ||
        !hasExactKeys(contract['helper'], ['companyName', 'ready']) ||
        !isText(contract['helper']['companyName']) ||
        typeof contract['helper']['ready'] !== 'boolean')) ||
    (Object.hasOwn(contract, 'startedWithoutYou') &&
      (contract['startedWithoutYou'] !== true || contract['yourRole'] !== 'NONE')) ||
    (contract['encounterId'] !== null && !isText(contract['encounterId'])) ||
    !Array.isArray(contract['pickupTargets']) ||
    !contract['pickupTargets'].every(
      (target) =>
        isRecord(target) &&
        hasExactKeys(target, ['containerId', 'label', 'availableWeightG']) &&
        isText(target['containerId']) &&
        isText(target['label']) &&
        isDecimal(target['availableWeightG']),
    )
  )
    return false;
  if (Object.hasOwn(contract, 'terminal')) {
    const terminal = contract['terminal'];
    if (
      !isRecord(terminal) ||
      !hasExactKeys(terminal, ['effects', 'hostileRetreated']) ||
      !['PENDING', 'APPLIED'].includes(String(terminal['effects'])) ||
      typeof terminal['hostileRetreated'] !== 'boolean'
    )
      return false;
  }
  if (
    Object.hasOwn(contract, 'issuerRefusedOffer') &&
    typeof contract['issuerRefusedOffer'] !== 'boolean'
  )
    return false;
  if (Object.hasOwn(contract, 'whoseWolves')) {
    const quest = contract['whoseWolves'];
    if (
      !isRecord(quest) ||
      !Object.hasOwn(quest, 'findings') ||
      Object.keys(quest).some(
        (key) =>
          ![
            'findings',
            'outcome',
            'raidAtTick',
            'guideAvailable',
            'issuerRefusalPending',
            'deniedOfferInstanceId',
          ].includes(key),
      ) ||
      !Array.isArray(quest['findings']) ||
      !quest['findings'].every(
        (finding) => finding === 'bones-and-fish-guts' || finding === 'efim-feeds-the-pack',
      ) ||
      (quest['outcome'] !== undefined &&
        quest['outcome'] !== 'PACK_KILLED' &&
        quest['outcome'] !== 'PACK_SPARED_AND_EXPOSED') ||
      (quest['raidAtTick'] !== undefined && !isDecimal(quest['raidAtTick'])) ||
      (quest['guideAvailable'] !== undefined && typeof quest['guideAvailable'] !== 'boolean') ||
      (quest['issuerRefusalPending'] !== undefined &&
        typeof quest['issuerRefusalPending'] !== 'boolean') ||
      (quest['deniedOfferInstanceId'] !== undefined && !isText(quest['deniedOfferInstanceId']))
    )
      return false;
  }
  if (contract['yourProof'] === null) return true;
  return (
    isRecord(contract['yourProof']) &&
    hasExactKeys(contract['yourProof'], ['itemId', 'containerId', 'redemption']) &&
    isText(contract['yourProof']['itemId']) &&
    isText(contract['yourProof']['containerId']) &&
    (contract['yourProof']['redemption'] === 'UNREDEEMED' ||
      contract['yourProof']['redemption'] === 'REDEEMED')
  );
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function isHuntLair(value: unknown): value is HuntLairDto {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      'foes',
      'days',
      'growing',
      'advice',
      ...['takenOver', 'watches', 'raidsTomorrow'].filter((key) => Object.hasOwn(value, key)),
    ]) &&
    isFoeList(value['foes']) &&
    isCount(value['days']) &&
    typeof value['growing'] === 'boolean' &&
    LAIR_ADVICE.some((advice) => advice === value['advice']) &&
    (!Object.hasOwn(value, 'takenOver') || value['takenOver'] === true) &&
    (!Object.hasOwn(value, 'raidsTomorrow') || typeof value['raidsTomorrow'] === 'boolean') &&
    (!Object.hasOwn(value, 'watches') || LAIR_BANDS.some((band) => band === value['watches']))
  );
}

const isFoeList = (value: unknown) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (foe) =>
      isRecord(foe) &&
      hasExactKeys(foe, ['kind', 'count']) &&
      LAIR_FOES.some((kind) => kind === foe['kind']) &&
      isCount(foe['count']),
  );

function isHeavyOrder(value: unknown): value is HuntHeavyOrderDto {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      'foes',
      'advice',
      'deadlineTicks',
      ...['renownRaiseQ', 'deadlineAtTick', 'refusal'].filter((key) => Object.hasOwn(value, key)),
    ]) &&
    isFoeList(value['foes']) &&
    LAIR_ADVICE.some((advice) => advice === value['advice']) &&
    isDecimal(value['deadlineTicks']) &&
    (!Object.hasOwn(value, 'renownRaiseQ') || isDecimal(value['renownRaiseQ'])) &&
    (!Object.hasOwn(value, 'deadlineAtTick') || isDecimal(value['deadlineAtTick'])) &&
    (!Object.hasOwn(value, 'refusal') || isRefusal(value['refusal']))
  );
}

const isRefusal = (value: unknown) =>
  isRecord(value) &&
  (value['kind'] === 'DISTRUST' || value['kind'] === 'OTHER_SIDE'
    ? hasExactKeys(value, ['kind'])
    : value['kind'] === 'RENOWN' &&
      hasExactKeys(value, ['kind', 'points', 'needed']) &&
      isCount(value['points']) &&
      isCount(value['needed']));

function isLocation(value: unknown): value is FirstHuntLocationDto {
  return (
    isRecord(value) &&
    hasExactKeys(value, ['siteId', 'areaId']) &&
    isText(value['siteId']) &&
    isText(value['areaId'])
  );
}

/** One ordinary contract (investigation or rescue) as the viewing company knows it. */
export interface OrdinaryContractDto {
  readonly instanceId: string;
  readonly template: 'INVESTIGATE' | 'RESCUE';
  readonly issuerRoleId: string;
  readonly issuerLocation: { readonly siteId: string; readonly areaId: string };
  readonly rewardQ: string;
  /** The part of `rewardQ` that this company gets for its renown. */
  readonly renownRaiseQ?: string;
  readonly materialOffer?: {
    readonly itemId: 'mill-descent-kit';
    readonly contents: 'lantern-rope-support-boards';
    readonly priceQ: string;
    readonly stock: number;
    readonly revision: string;
  };
  readonly revision: string;
  readonly yourRole: 'OWNER' | 'HELPER' | 'NONE';
  readonly helperSlot: 'AVAILABLE' | 'OCCUPIED';
  readonly state: 'OFFERED' | 'ACTIVE' | 'COMPLETED' | 'EXPIRED';
  /** Campaign ticks allowed from acceptance, if the accepted profile has a deadline. */
  readonly deadlineTicks?: string;
  /** Accepted absolute expiry tick, visible only to an active participant. */
  readonly deadlineAtTick?: string;
  /** True when the viewer's company received a reward for completing this contract. */
  readonly completedByYou: boolean;
  /** Saved completion tick, visible only to the company that settled successfully. */
  readonly yourCompletionTick?: string;
  /** The people whom this job brings to another settlement alive. */
  readonly escort?: {
    readonly people: readonly { readonly personId: string; readonly lost: boolean }[];
    /** They eat what they carry themselves. */
    readonly ownFood: boolean;
    /** What the job pays for those who are still alive. */
    readonly paysNowQ: string;
    /** Somebody waits for them on the way: the smallest party that is likely to win there. */
    readonly ambushAdvice?: HuntLairDto['advice'];
  };
  /** Rescued people whose food this company will pay while travelling. */
  readonly yourTravelFoodPersons?: number;
  /** Actual payout policy for the recorded terminal step. */
  readonly terminalPayout?: 'PAID' | 'NO_PAYOUT';
  /** Local result for terminal steps hidden from the ordinary participant step list. */
  readonly terminalFindingTextKey?: string;
  /** Public only after a terminal choice has been recorded in the shared world contract. */
  readonly publicConsequences?:
    | {
        readonly kind: 'EMPTY_WATCH_RECORD';
        readonly refugeeCamp: 'PRESENT' | 'REMOVED';
        readonly watchman: 'ON_DUTY' | 'IN_CUSTODY';
      }
    | {
        readonly kind: 'FOUL_WELL';
        readonly herbalist: 'IN_VILLAGE' | 'EXILED';
        /** Present only to the company whose chapel care price changed. */
        readonly chapelCarePriceMultiplier?: 1 | 2;
        readonly herbsAtTrader: 'AVAILABLE' | 'REMOVED';
      }
    | {
        readonly kind: 'DRAGGED_SACK';
        readonly northernDvorGrain: 'FULL_SACK' | 'SHORT_SACK';
        readonly yourCompanyKnowsYeremaSlept: boolean;
      };
  /** True only for the company whose next offer from this issuer was refused. */
  readonly issuerRefusedOffer?: true;
  /** True on an open repeat order while the company already carries as many as it may. */
  readonly orderLimitReached?: true;
  /** True on an open order of one duchy while the company serves the other in this siege. */
  readonly servesOtherSide?: true;
  readonly canAccept: boolean;
  readonly canHelp: boolean;
  readonly canWithdraw: boolean;
  /** The former holder may return withdrawn contract cargo at its issuer without a reward. */
  readonly canReturnCargo: boolean;
  readonly steps: readonly {
    readonly stepId: string;
    readonly action:
      'INSPECT' | 'ASK' | 'SEARCH' | 'RELEASE' | 'REPORT' | 'DELIVER' | 'BUY' | 'REST';
    readonly location: { readonly siteId: string; readonly areaId: string };
    /** Run through the outdoor journal at the step location. */
    readonly venue?: 'OUTDOORS';
    readonly terrainTarget?: {
      readonly mapEdition: string;
      readonly xFp: number;
      readonly zFp: number;
      readonly radiusFp: number;
    };
    /** Campaign ticks from the accepted rest terms and the viewer's own recorded stop. */
    readonly restDurationTicks?: string;
    readonly restUntilTick?: string;
    readonly doneByYou: boolean;
    /** Localized clue/outcome key, present only after this company records the result. */
    readonly findingTextKey?: string;
    /** Null when the step can be taken now; otherwise why not. */
    readonly blocker:
      | null
      | 'NOT_AVAILABLE'
      | 'NOT_A_PARTICIPANT'
      | 'WRONG_PLACE'
      | 'ALREADY_DONE'
      | 'MISSING_EVIDENCE'
      | 'ALTERNATIVE_CHOSEN'
      | 'CONDITION_NOT_MET';
    readonly completes: boolean;
  }[];
  /** People travelling with the viewer's company for this contract. */
  readonly yourCustody: readonly string[];
  /** Contract-owned cargo travelling with the viewer's company until its delivery step. */
  readonly yourCargo: readonly string[];
}

export const SETTLEMENT_SITUATIONS = [
  'EVE',
  'ROBBED',
  'PLAGUE',
  'RECRUITERS',
  'FAIR',
  'WAR_COMES',
  'SIEGE',
  'OCCUPIED',
  'LEAVING',
] as const;

export const WAR_SIDES = ['zhitnoe', 'polesye'] as const;
export type WarSideDto = (typeof WAR_SIDES)[number];

/**
 * Deliveries that help a settlement, by the event and the settlement in their ID:
 * `ci.m1.order-plague-bereznyak.12`, where 12 is the first day of the event.
 */
export const RELIEF_ORDERS = {
  'robbed-severny-dvor': { from: 'bereznyak', to: 'severny-dvor' },
  'robbed-kamenny-brod': { from: 'tikhaya-gat', to: 'kamenny-brod' },
  'robbed-tikhaya-gat': { from: 'kamenny-brod', to: 'tikhaya-gat' },
  'robbed-bereznyak': { from: 'severny-dvor', to: 'bereznyak' },
  'plague-severny-dvor': { from: 'bereznyak', to: 'severny-dvor' },
  'plague-kamenny-brod': { from: 'bereznyak', to: 'kamenny-brod' },
  'plague-tikhaya-gat': { from: 'bereznyak', to: 'tikhaya-gat' },
  'plague-bereznyak': { from: 'kamenny-brod', to: 'bereznyak' },
  'recruiters-severny-dvor': { from: 'severny-dvor', to: 'kamenny-brod' },
  'recruiters-kamenny-brod': { from: 'kamenny-brod', to: 'tikhaya-gat' },
  'recruiters-tikhaya-gat': { from: 'tikhaya-gat', to: 'kamenny-brod' },
  'recruiters-bereznyak': { from: 'bereznyak', to: 'kamenny-brod' },
  'fair-severny-dvor': { from: 'tikhaya-gat', to: 'severny-dvor' },
  'fair-kamenny-brod': { from: 'severny-dvor', to: 'kamenny-brod' },
  'fair-tikhaya-gat': { from: 'bereznyak', to: 'tikhaya-gat' },
  'fair-bereznyak': { from: 'kamenny-brod', to: 'bereznyak' },
  'leaving-severny-dvor': { from: 'kamenny-brod', to: 'severny-dvor' },
  'leaving-kamenny-brod': { from: 'tikhaya-gat', to: 'kamenny-brod' },
  'leaving-tikhaya-gat': { from: 'kamenny-brod', to: 'tikhaya-gat' },
} as const;
export type ReliefOrderName = keyof typeof RELIEF_ORDERS;

/** Parcels for the regiments at a besieged settlement: `ci.m1.order-siege-polesye-severny-dvor.21`. */
export const SIEGE_ORDERS = {
  'siege-zhitnoe-severny-dvor': { from: 'kamenny-brod', to: 'severny-dvor' },
  'siege-polesye-severny-dvor': { from: 'bereznyak', to: 'severny-dvor' },
  'siege-zhitnoe-tikhaya-gat': { from: 'kamenny-brod', to: 'tikhaya-gat' },
  'siege-polesye-tikhaya-gat': { from: 'severny-dvor', to: 'tikhaya-gat' },
  'siege-zhitnoe-kamenny-brod': { from: 'tikhaya-gat', to: 'kamenny-brod' },
  'siege-polesye-kamenny-brod': { from: 'severny-dvor', to: 'kamenny-brod' },
} as const;
export type SiegeOrderName = keyof typeof SIEGE_ORDERS;

export interface SettlementSituationDto {
  readonly kind: (typeof SETTLEMENT_SITUATIONS)[number];
  readonly siteId: string;
  /** Campaign days that it still lasts, today included. */
  readonly daysLeft: number;
  /** Where a paid delivery that helps still waits for a carrier. */
  readonly helpFrom?: string;
  /** Whose regiment holds the settlement. */
  readonly side?: WarSideDto;
}

/** The scales of the siege that goes on now. Every company sees the same deeds. */
export interface SiegeDto {
  readonly siteId: string;
  readonly deeds: Readonly<Record<WarSideDto, number>>;
  /** Whose regiment came first, which counts as one more deed. */
  readonly ahead?: WarSideDto;
  /** Who takes the settlement if nothing changes. Absent when it would stand. */
  readonly winner?: WarSideDto;
  /** Whom the viewing company serves until the siege is over. */
  readonly yourSide?: WarSideDto;
  /** Where each side still has a parcel for a carrier. */
  readonly parcelsFrom: Readonly<Partial<Record<WarSideDto, string>>>;
  /** Where each side still hires for a fight. */
  readonly fightsFrom: Readonly<Partial<Record<WarSideDto, string>>>;
  /** Where the tents of each regiment stand on the map. */
  readonly camps: Readonly<Record<WarSideDto, WorldPointFpDto>>;
}

const isMapPoint = (value: unknown) =>
  isRecord(value) && Number.isFinite(value['xFp']) && Number.isFinite(value['zFp']);

const isWarSide = (value: unknown): value is WarSideDto => WAR_SIDES.some((side) => side === value);

export function isSiege(value: unknown): value is SiegeDto {
  if (!isRecord(value)) return false;
  const { siteId, deeds, ahead, winner, yourSide, parcelsFrom, fightsFrom, camps } = value;
  return (
    typeof siteId === 'string' &&
    isRecord(deeds) &&
    WAR_SIDES.every((side) => isCount(deeds[side])) &&
    isRecord(camps) &&
    WAR_SIDES.every((side) => isMapPoint(camps[side])) &&
    [ahead, winner, yourSide].every((side) => side === undefined || isWarSide(side)) &&
    [parcelsFrom, fightsFrom].every(
      (from) =>
        isRecord(from) &&
        WAR_SIDES.every((side) => from[side] === undefined || typeof from[side] === 'string'),
    )
  );
}

/** A siege that is over, as everybody remembers it, and what the viewing company did there. */
export interface PastSiegeDto {
  readonly siteId: string;
  /** Who took the settlement. Absent when nobody did. */
  readonly winner?: WarSideDto;
  /** Who beat the garrison out of it: the viewing company or another one. */
  readonly freedBy?: 'YOU' | 'OTHERS';
  readonly yourSide?: WarSideDto;
  /** How far the viewing company moved the scales for its side. */
  readonly yourSteps?: number;
}

/** What is left of the war. Present once a siege is over in a world whose companies took part. */
export interface WarMemoryDto {
  readonly pastSieges: readonly PastSiegeDto[];
  /** The war is over and everybody still speaks of it. */
  readonly isFreshNews: boolean;
}

const isPastSiege = (value: unknown): value is PastSiegeDto =>
  isRecord(value) &&
  typeof value['siteId'] === 'string' &&
  [value['winner'], value['yourSide']].every((side) => side === undefined || isWarSide(side)) &&
  [undefined, 'YOU', 'OTHERS'].some((who) => who === value['freedBy']) &&
  (value['yourSteps'] === undefined || isCount(value['yourSteps']));

export const isWarMemory = (value: unknown): value is WarMemoryDto =>
  isRecord(value) &&
  Array.isArray(value['pastSieges']) &&
  value['pastSieges'].every(isPastSiege) &&
  typeof value['isFreshNews'] === 'boolean';

export function isSettlementSituation(value: unknown): value is SettlementSituationDto {
  return (
    isRecord(value) &&
    SETTLEMENT_SITUATIONS.some((kind) => kind === value['kind']) &&
    typeof value['siteId'] === 'string' &&
    isCount(value['daysLeft']) &&
    (value['helpFrom'] === undefined || typeof value['helpFrom'] === 'string') &&
    (value['side'] === undefined || isWarSide(value['side']))
  );
}

export interface OrdinaryContractBoardDto {
  readonly schemaVersion: 1;
  readonly contracts: readonly OrdinaryContractDto[];
  /** What people think of the viewing company. Absent when the account has none. */
  readonly standing?: CompanyStandingDto;
  /** What the viewing company works for. Absent without a company or after its end. */
  readonly goals?: CompanyGoalsDto;
  /** What troubles the settlements now. Every company hears the same news. */
  readonly situations?: readonly SettlementSituationDto[];
  /** Present while a siege goes on. */
  readonly siege?: SiegeDto;
  readonly warMemory?: WarMemoryDto;
}

export interface OrdinaryContractCommandDto {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly instanceId: string;
  readonly expectedRevision: string;
  readonly type: 'ACCEPT' | 'HELP' | 'WITHDRAW' | 'STEP';
  readonly stepId: string | null;
  /** The pay on the screen, sent with ACCEPT. A job is not signed for any other. */
  readonly rewardQ?: string;
}

export type OrdinaryContractCommandResponseDto =
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly ok: true;
      readonly revision: string;
      readonly rewardQ: string | null;
    }
  | {
      readonly schemaVersion: 1;
      readonly commandId: string;
      readonly ok: false;
      readonly code:
        | 'NOT_AUTHORIZED'
        | 'INVALID_COMMAND'
        | 'STALE_REVISION'
        | 'NOT_AVAILABLE'
        | 'NOT_A_PARTICIPANT'
        | 'WRONG_PLACE'
        | 'ALREADY_DONE'
        | 'MISSING_EVIDENCE'
        | 'ALTERNATIVE_CHOSEN'
        | 'CONDITION_NOT_MET'
        | 'INSUFFICIENT_FUNDS'
        | 'INSUFFICIENT_PURCHASE_FUNDS'
        | 'OUT_OF_STOCK'
        | 'CAPACITY'
        | 'ORDER_LIMIT'
        | 'OTHER_SIDE';
    };

export function isOrdinaryContractCommand(value: unknown): value is OrdinaryContractCommandDto {
  return (
    isRecord(value) &&
    hasExactKeys(value, [
      'schemaVersion',
      'commandId',
      'instanceId',
      'expectedRevision',
      'type',
      'stepId',
      ...(Object.hasOwn(value, 'rewardQ') ? ['rewardQ'] : []),
    ]) &&
    (value['rewardQ'] === undefined ||
      (value['type'] === 'ACCEPT' && isDecimal(value['rewardQ']))) &&
    value['schemaVersion'] === 1 &&
    typeof value['commandId'] === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(value['commandId']) &&
    isText(value['instanceId']) &&
    isDecimal(value['expectedRevision']) &&
    (((value['type'] === 'ACCEPT' || value['type'] === 'HELP' || value['type'] === 'WITHDRAW') &&
      value['stepId'] === null) ||
      (value['type'] === 'STEP' && isText(value['stepId'])))
  );
}
