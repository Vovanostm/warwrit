import type { Hex } from '../combat/types.js';
import { HUNT_BATTLEFIELD_MAPS_V1 } from './hunt-terrain.js';
import { authoredHunt, type HuntProfile } from './hunts.js';
import { FIRST_HUNT_ALLIED_SLOTS, type FirstHuntHostileDefinition } from './population.js';

/** What lies under a meeting point decides where people fight. */
export type BandGround = 'ROAD' | 'WOOD' | 'BANK';

interface Battlefield {
  readonly combatMap: HuntProfile['combatMap'];
  readonly hostileSlots: readonly Hex[];
}

/**
 * Nobody starts on higher ground here: the band meets a company, it does not wait for one.
 * With these places two fresh people win 83 to 90% of simulated fights on each field.
 */
const BATTLEFIELDS: Readonly<Record<BandGround, Battlefield>> = {
  ROAD: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.tollPost,
    hostileSlots: [
      { q: 1, r: -3 },
      { q: 1, r: 0 },
    ],
  },
  WOOD: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.wolfTrail,
    hostileSlots: [
      { q: 1, r: -3 },
      { q: 1, r: -1 },
    ],
  },
  BANK: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.riverCamp,
    hostileSlots: [
      { q: 1, r: -2 },
      { q: 1, r: 1 },
    ],
  },
};

const axemen = authoredHunt('ci.m1.raid-camp.01')!.hostiles.slice(0, 2);

/** Released bands never change: other foes come as a new band. */
const BANDS = {
  'south-road': { foes: axemen },
} as const satisfies Record<string, { readonly foes: readonly FirstHuntHostileDefinition[] }>;

export type BandId = keyof typeof BANDS;
export const BAND_IDS = Object.freeze(Object.keys(BANDS) as BandId[]);

/** The people who gathered on this campaign day. Fallen ones never come back under the same ID. */
export interface Band {
  readonly bandId: BandId;
  readonly day: number;
}

export const bandProfileId = (bandId: BandId) => `ct.m1.band-${bandId}.v1`;
export const bandInstanceId = ({ bandId, day }: Band) => `ci.m1.band-${bandId}.${day}`;

/** Reads only the one spelling that `bandInstanceId` writes. */
export function readBand(instanceId: string): Band | undefined {
  const match = /^ci\.m1\.band-([a-z-]+)\.(0|[1-9]\d{0,6})$/.exec(instanceId);
  return match && Object.hasOwn(BANDS, match[1]!)
    ? { bandId: match[1] as BandId, day: Number(match[2]) }
    : undefined;
}

/** No company can stand at this place, so nothing that waits for an objective opens there. */
const OPEN_COUNTRY = Object.freeze({ siteId: 'open-country', areaId: 'open-country' });

/**
 * A band fights, bleeds and drops its gear like the foes of a hunt, so it is described as one.
 * It has no payer and no trophy. Everything follows from the ID, except where they meet.
 */
export function bandHunt(band: Band, ground: BandGround = 'ROAD'): HuntProfile {
  const { bandId, day } = band;
  const suffix = `band-${bandId}.${day}`;
  const { hostileSlots, combatMap } = BATTLEFIELDS[ground];
  const openField = authoredHunt('ci.m1.raid-camp.01')!;
  return {
    instanceId: bandInstanceId(band),
    profileId: bandProfileId(bandId),
    issuerId: `npc.nobody.band-${bandId}`,
    issuerLocation: OPEN_COUNTRY,
    objectiveLocation: OPEN_COUNTRY,
    roaming: true,
    walletId: `wallet.${suffix}`,
    genesisWalletQ: '0',
    rewardQ: '0',
    proofId: `proof.${suffix}`,
    proofDefinitionId: openField.proofDefinitionId,
    combatMap,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    hostileSlots,
    retreatHexes: openField.retreatHexes,
    hostiles: BANDS[bandId].foes.map((foe, index) => ({
      ...foe,
      entityId: `world.raider.band-${bandId}.front.${day}.${index + 1}`,
    })),
    nightOnly: false,
    needsMillWorkerClues: false,
  };
}
