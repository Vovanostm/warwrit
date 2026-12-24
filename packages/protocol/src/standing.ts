/** What people call a company, from the least known to the best known. */
export const RENOWN_NAMES = ['UNKNOWN', 'HEARD_OF', 'KNOWN', 'RESPECTED', 'FAMOUS'] as const;
export type RenownName = (typeof RENOWN_NAMES)[number];

/** What one settlement remembers of the last ten dealings with the viewing company. */
export interface SettlementMemoryDto {
  readonly siteId: string;
  readonly paid: number;
  readonly abandoned: number;
  readonly expired: number;
  /** Change of supply and signing prices there for this company, from -10 to 10. */
  readonly priceChangePercent: number;
}

/** Renown and memory of the viewing company. Others see its name alone. */
export interface CompanyStandingDto {
  readonly schemaVersion: 1;
  readonly points: number;
  readonly name: RenownName;
  readonly payRaisePercent: number;
  readonly next?: {
    readonly name: RenownName;
    readonly points: number;
    readonly payRaisePercent: number;
  };
  readonly settlements: readonly SettlementMemoryDto[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function isRenown(value: unknown): boolean {
  return (
    isObject(value) &&
    RENOWN_NAMES.some((name) => name === value['name']) &&
    ['points', 'payRaisePercent'].every(
      (key) => Number.isSafeInteger(value[key]) && Number(value[key]) >= 0,
    )
  );
}

export function isCompanyStanding(value: unknown): value is CompanyStandingDto {
  return (
    isObject(value) &&
    value['schemaVersion'] === 1 &&
    isRenown(value) &&
    (value['next'] === undefined || isRenown(value['next'])) &&
    Array.isArray(value['settlements']) &&
    value['settlements'].every(
      (entry) =>
        isObject(entry) &&
        typeof entry['siteId'] === 'string' &&
        ['paid', 'abandoned', 'expired', 'priceChangePercent'].every((key) =>
          Number.isSafeInteger(entry[key]),
        ),
    )
  );
}
