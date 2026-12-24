export const COMPANY_RETURN_REPORT_EVENT_TYPES = [
  'CompanyStarted',
  'CompanyEnded',
  'LeadershipResolved',
  'HeirDesignated',
  'HeirNotified',
  'ServiceStarted',
  'JoinedFieldParty',
  'Arrived',
  'AssignmentChanged',
  'ReturnedToService',
  'PerkChosen',
  'NicknameProposed',
  'NicknameAccepted',
  'NicknameRejected',
  'CompanyRenamed',
] as const;

export type CompanyReturnReportEventType = (typeof COMPANY_RETURN_REPORT_EVENT_TYPES)[number];

export interface CompanyReturnReportEventDto {
  readonly type: CompanyReturnReportEventType;
  readonly atTick: string;
  readonly subjectIds: readonly string[];
}

/** A fight on the road that ended while the player was away. */
export interface CompanyRoadBattleReportDto {
  readonly atTick: string;
  readonly wolves: boolean;
  readonly won: boolean;
  /** Things of the beaten that the company took along. */
  readonly taken: number;
  /** Where it went on to. Nothing when it stayed where it fought. */
  readonly walkedTo: string | null;
  /** Those of the escorted people whom the company could not protect. */
  readonly lostPeople?: readonly string[];
}

export function isCompanyRoadBattleReport(value: unknown): value is CompanyRoadBattleReportDto {
  if (typeof value !== 'object' || value === null) return false;
  const { atTick, wolves, won, taken, walkedTo, lostPeople } = value as Record<string, unknown>;
  return (
    typeof atTick === 'string' &&
    /^(0|[1-9][0-9]{0,127})$/.test(atTick) &&
    typeof wolves === 'boolean' &&
    typeof won === 'boolean' &&
    Number.isSafeInteger(taken) &&
    (taken as number) >= 0 &&
    (walkedTo === null || typeof walkedTo === 'string') &&
    (lostPeople === undefined ||
      (Array.isArray(lostPeople) && lostPeople.every((person) => typeof person === 'string')))
  );
}

/** Amounts are exact integer money-Q strings; elapsedDays is a decimal string. */
export interface CompanyReturnReportDto {
  readonly schemaVersion: 1;
  readonly reportId: string;
  readonly fromTick: string;
  readonly toTick: string;
  readonly elapsedCampaignTicks: string;
  readonly elapsedDays: string;
  readonly rationsConsumed: string;
  readonly includesLateFoodSettlement: boolean;
  readonly earliestFoodFromTick?: string;
  readonly wages: {
    readonly accruedQ: string;
    readonly paidQ: string;
    readonly currentOwedQ: string;
  };
  readonly debt: { readonly currentQ: string };
  readonly events: readonly CompanyReturnReportEventDto[];
  readonly roadBattles?: readonly CompanyRoadBattleReportDto[];
  readonly contractOutcomes?: readonly {
    readonly instanceId:
      | 'ci.m1.empty-watch-record.01'
      | 'ci.m1.stretcher-and-sword.01'
      | 'ci.m1.whose-wolves.01'
      | 'ci.m1.foul-well.01';
    readonly outcome:
      | 'PROKOP_HANDED_OVER'
      | 'PROOF_DESTROYED'
      | 'REFUGEE_CAMP_REMOVED'
      | 'OLD_FORD_REVEALED'
      | 'LUKA_RESCUED'
      | 'NASTYA_ONLY'
      | 'LUKA_DEATH_OBSERVED'
      | 'LUKA_RECRUIT_OFFER'
      | 'WOLVES_PACK_KILLED'
      | 'WOLVES_PACK_SPARED'
      | 'WOLVES_RAID'
      | 'FOUL_WELL_TRUTH_REPORTED'
      | 'FOUL_WELL_AGHAFYA_ACCUSED'
      | 'FOUL_WELL_HERBALIST_EXILED';
    readonly atTick: string;
  }[];
}

export interface CompanyReturnReportReadResponseDto {
  readonly report: CompanyReturnReportDto | null;
}

export interface CompanyReturnReportAcknowledgeRequestDto {
  readonly schemaVersion: 1;
  readonly reportId: string;
}

export interface CompanyReturnReportAcknowledgeResponseDto {
  readonly ok: true;
  readonly duplicate: boolean;
}
