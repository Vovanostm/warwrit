export type CompanyFieldGuideSpeciesId = 'wolf' | 'mill-beast';

export interface CompanyFieldGuideEntryDto {
  readonly speciesId: CompanyFieldGuideSpeciesId;
  readonly encounterCount: number;
}

export interface CompanyFieldGuideResponseDto {
  readonly companyId: string;
  readonly entries: readonly CompanyFieldGuideEntryDto[];
}
