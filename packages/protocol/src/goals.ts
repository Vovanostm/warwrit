/** Aims a company can choose, from the easy ones to the hard ones. */
export const COMPANY_GOALS = [
  'SURVIVORS',
  'FOUR_SETTLEMENTS',
  'GOOD_NEIGHBOURS',
  'NIGHT_PACK',
  'LEATHER',
  'ROAD_BAND',
  'WILD_LAIR',
  'HEAVY_ORDER',
  'WAR_FIGHT',
  'OLD_MILL',
  'CAPTAIN',
  'NAMED_ITEM',
  'FULL_PURSE',
] as const;
export type CompanyGoalId = (typeof COMPANY_GOALS)[number];

/** The goals of the viewing company. Others see only the nickname that the last one gave. */
export interface CompanyGoalsDto {
  readonly current?: {
    readonly goalId: CompanyGoalId;
    readonly done: number;
    readonly needed: number;
  };
  /** Three to choose from, and one more during a war. The current one is among them. */
  readonly offers: readonly { readonly goalId: CompanyGoalId; readonly points: number }[];
  /** Each goal once, the last reached at the end. */
  readonly reached: readonly CompanyGoalId[];
}

/** Null as `goalId` gives the current goal up. */
export interface ChooseCompanyGoalRequestDto {
  readonly schemaVersion: 1;
  readonly goalId: CompanyGoalId | null;
  /** The goal on the screen. Another tab may have changed it since. */
  readonly insteadOf: CompanyGoalId | null;
}

export interface ChooseCompanyGoalResponseDto {
  readonly schemaVersion: 1;
  readonly ok: boolean;
  readonly goals: CompanyGoalsDto;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const isCompanyGoalId = (value: unknown): value is CompanyGoalId =>
  COMPANY_GOALS.some((goalId) => goalId === value);

const isCount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

export function isCompanyGoals(value: unknown): value is CompanyGoalsDto {
  if (!isObject(value)) return false;
  const { current, offers, reached } = value;
  return (
    (current === undefined ||
      (isObject(current) &&
        isCompanyGoalId(current['goalId']) &&
        isCount(current['done']) &&
        isCount(current['needed']))) &&
    Array.isArray(offers) &&
    offers.every(
      (offer) => isObject(offer) && isCompanyGoalId(offer['goalId']) && isCount(offer['points']),
    ) &&
    Array.isArray(reached) &&
    reached.every(isCompanyGoalId)
  );
}

export function isChooseCompanyGoalRequest(value: unknown): value is ChooseCompanyGoalRequestDto {
  return (
    isObject(value) &&
    Object.keys(value).length === 3 &&
    value['schemaVersion'] === 1 &&
    [value['goalId'], value['insteadOf']].every((goal) => goal === null || isCompanyGoalId(goal))
  );
}

export function isChooseCompanyGoalResponse(value: unknown): value is ChooseCompanyGoalResponseDto {
  return (
    isObject(value) &&
    value['schemaVersion'] === 1 &&
    typeof value['ok'] === 'boolean' &&
    isCompanyGoals(value['goals'])
  );
}
