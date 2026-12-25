import type { HuntLairDto } from './contracts.js';

/** A band as the company sees it. Its aims and its other enemies are never told. */
export interface SeenBandDto {
  readonly bandId: string;
  /** Those who still walk. */
  readonly foes: HuntLairDto['foes'];
  /** The smallest party that is enough for them, while none of them has fallen. */
  readonly advice?: HuntLairDto['advice'];
  readonly point: { readonly xMicroFp: string; readonly zMicroFp: string };
  readonly moving: boolean;
  readonly distanceFp: number;
  /** It is in a fight already, so nobody can attack it now. */
  readonly busy: boolean;
  /** It is after this company. */
  readonly pursuing: boolean;
  /** The company has ordered an attack on it, and the order still holds. */
  readonly attacked: boolean;
}

/** What the company itself sees of the bands on its road, and what stands between them. */
export interface RoadBandDto {
  readonly schemaVersion: 1;
  readonly serverTimeMs: string;
  /** Only those in sight, the nearest first. */
  readonly bands: readonly SeenBandDto[];
  /** A parcel is in the wagon. People notice it from farther away and chase it for longer. */
  readonly carriesParcel: boolean;
  /** People walk with the company. Bands treat them like a parcel. */
  readonly leadsPeople: boolean;
  /** A band is after this company. This stays true while a wood or a hill hides it. */
  readonly pursued: boolean;
  /** Until then no band touches this company, unless the company attacks. */
  readonly truce: {
    /** RETURN is the minute that a player gets when he comes into the game. */
    readonly reason: 'WIN' | 'ESCAPE' | 'RETREAT' | 'REFUSED' | 'RETURN';
    readonly untilMs: string;
  } | null;
  /** The company's own battle with a band, while it lasts. */
  readonly encounterId: string | null;
  /** The last battle with a band, while the company still stands where it took place. */
  readonly lastBattle: {
    readonly instanceId: string;
    readonly won: boolean;
    /** Whose lair the beaten band came from, as long as that lair stands. */
    readonly from?: BandLairPlace;
  } | null;
}

/** A place whose lair sends people out to a road or a wood. */
export type BandLairPlace =
  'gate' | 'bridge' | 'mill' | 'tollhouse' | 'ferry' | 'landing' | 'pack' | 'stray' | 'graves';

export interface RoadBandAttackRequestDto {
  readonly schemaVersion: 1;
  readonly bandId: string;
}

export interface RoadBandAttackRefusalDto {
  readonly code: 'NOT_IN_SIGHT' | 'BUSY' | 'NOT_ON_THE_ROAD';
}
