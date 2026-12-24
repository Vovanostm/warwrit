/** What the company itself sees of a band on the road, and what stands between them. */
export interface RoadBandDto {
  readonly schemaVersion: 1;
  readonly serverTimeMs: string;
  /** Only while the company sees it. Its aims and its other enemies are never told. */
  readonly band: {
    readonly bandId: string;
    readonly kind: 'AXEMEN';
    readonly count: number;
    readonly point: { readonly xMicroFp: string; readonly zMicroFp: string };
    readonly moving: boolean;
    readonly distanceFp: number;
    /** It is in a fight already, so nobody can attack it now. */
    readonly busy: boolean;
  } | null;
  /** A band is after this company. This stays true while a wood or a hill hides it. */
  readonly pursued: boolean;
  /** The company has ordered an attack, and the order still holds. */
  readonly attacking: boolean;
  /** Until then no band touches this company, unless the company attacks. */
  readonly truce: {
    /** RETURN is the minute that a player gets when he comes into the game. */
    readonly reason: 'WIN' | 'ESCAPE' | 'RETREAT' | 'REFUSED' | 'RETURN';
    readonly untilMs: string;
  } | null;
  /** The company's own battle with a band, while it lasts. */
  readonly encounterId: string | null;
  /** The last battle with a band, while the company still stands where it took place. */
  readonly lastBattle: { readonly instanceId: string; readonly won: boolean } | null;
}

export interface RoadBandAttackRequestDto {
  readonly schemaVersion: 1;
  readonly bandId: string;
}

export interface RoadBandAttackRefusalDto {
  readonly code: 'NOT_IN_SIGHT' | 'BUSY' | 'NOT_ON_THE_ROAD';
}
