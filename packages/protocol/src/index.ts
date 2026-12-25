export const PROTOCOL_VERSION = '0.1.0' as const;
export const MAIN_WORLD_ID = 'main' as const;

export interface ApiEnvelope<Data> {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly data: Data;
}

export interface HealthResponse {
  readonly status: 'ok' | 'unavailable';
  readonly service: 'warwrit-server';
  readonly protocolVersion: typeof PROTOCOL_VERSION;
}

export function envelope<Data>(data: Data): ApiEnvelope<Data> {
  return {
    data,
    protocolVersion: PROTOCOL_VERSION,
  };
}

export type { DeceasedWageQuoteDto } from './deceased-wages.js';
export type {
  CompanyFieldGuideEntryDto,
  CompanyFieldGuideResponseDto,
  CompanyFieldGuideSpeciesId,
} from './company-field-guide.js';

export * from './goals.js';
export { isCompanyStanding, RENOWN_NAMES } from './standing.js';
export type { CompanyStandingDto, RenownName, SettlementMemoryDto } from './standing.js';

export type {
  BattlePracticeSkillDto,
  CompanyOpeningOptionsResponseDto,
  CompanyCourseResponseDto,
  CompanyGuardServiceResponseDto,
  LocalRecruitOfferDto,
  PersonTraitsDto,
  LocalRecruitOffersResponseDto,
  CompanyCommandAcceptedDto,
  CompanyCommandRejectionDto,
  CompanyHoldingsDto,
  GearGoodId,
  GearOfferDto,
  LiningId,
  LiningOfferDto,
  SupplyGoodId,
  SupplyShopDto,
  CompanyReadResponseDto,
  CompanyRetrainingResponseDto,
  CompanySummaryDto,
  CompanyPerkDto,
  PerkMilestone,
  CompanyFighterAppearanceDto,
  CreateCompanyCommandDto,
  CreateCompanyPayloadDto,
  CreateCompanyRequestDto,
  OrdinaryPlayerCompanyCommandType,
  OrdinaryPlayerCompanyCommandV2Dto,
  OrdinaryPlayerCompanyPayloads,
  PlayerCompanyCommandDto,
} from './company.js';
export {
  GEAR_GOOD_IDS,
  LINING_IDS,
  isBattlePracticeSkill,
  ORDINARY_PLAYER_COMPANY_COMMAND_TYPES,
} from './company.js';
export type {
  WorldFreeMovementRequestDto,
  WorldFreeMovementRejectionDto,
  WorldFreeMovementResponseDto,
  WorldFreeMovementPreviewRequestDto,
  WorldFreeMovementPreviewResponseDto,
  WorldHexDto,
  WorldAvailableDepartureDto,
  WorldPartyReadResponseDto,
  WorldPartyReadResponseV1Dto,
  WorldPartyReadResponseV2Dto,
  WorldSurroundingsDto,
  WorldTravelActionDto,
  WorldTravelRequestDto,
  WorldTravelResponseDto,
  WorldTravelV2RequestDto,
  WorldTravelV2ResponseDto,
  WorldTravelRejectionDto,
  WorldTravelV1RejectionDto,
  WorldTravelV2RejectionDto,
} from './world.js';
export { WORLD_EXPECTED_COMPANY_ID_HEADER } from './world.js';
export * from './contracts.js';
export * from './story.js';
export * from './encounter.js';
export * from './nicknames.js';
export * from './combat-lab.js';
export type {
  WorldFreeMovementV2RequestDto,
  WorldFreeMovementV2ResponseDto,
  WorldFreeMovementV2RejectionDto,
  WorldFreeMovementTargetDto,
  WorldPointMicroFpDto,
} from './world.js';
export type { WorldContinuousMapDto } from './world.js';

export type {
  WorldLabVisitDto,
  WorldLabPursuitDto,
  WorldLabPursuitRequestDto,
  WorldLabSlot,
  WorldLabGroupKind,
  WorldLabObservedGroupDto,
  WorldLabStateDto,
  WorldLabSessionDto,
  WorldLabRoomTicketDto,
} from './world-lab.js';

export { WORLD_LAB_PURSUIT_ORDER_HEADER, worldLabPursuitToken } from './world-lab.js';

export type {
  WorldLabCartographyDto,
  WorldLabKnownSiteDto,
  WorldLabObservationDateDto,
} from './world-cartography.js';

export { isCompanyEntityId, isRecord, isTransportId } from './value-guards.js';

export * from './playground.js';

export * from './map-editor.js';
export * from './return-report.js';
export type {
  EquipmentMarketDto,
  EquipmentMarketItemDto,
  EquipmentSaleRequestDto,
  EquipmentSaleResponseDto,
} from './equipment-market.js';
export * from './hostile-loot.js';
export type * from './bands.js';
