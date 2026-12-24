import type { Hex } from '../combat/types.js';
import { bandit, foeEntityId, type PartyAdvice, type UnnamedFoe } from './bandits.js';
import { HUNT_BATTLEFIELD_MAPS_V1 } from './hunt-terrain.js';
import { authoredHunt, type HuntProfile } from './hunts.js';
import { FIRST_HUNT_ALLIED_SLOTS } from './population.js';

/** What lies under a meeting point decides where people fight. */
export type BandGround = 'ROAD' | 'WOOD' | 'BANK';

interface Battlefield {
  readonly combatMap: HuntProfile['combatMap'];
  /** Two places in front. */
  readonly hostileSlots: readonly [Hex, Hex];
  /** For a bow, or for the third one. */
  readonly behind: Hex;
}

/**
 * Nobody starts on higher ground here: the band meets a company, it does not wait for one.
 * How hard each band is on each field stands in SANDBOX-DEPTH.md, section 6.
 */
const BATTLEFIELDS: Readonly<Record<BandGround, Battlefield>> = {
  ROAD: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.tollPost,
    hostileSlots: [
      { q: 1, r: -3 },
      { q: 1, r: 0 },
    ],
    behind: { q: 2, r: -1 },
  },
  WOOD: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.wolfTrail,
    hostileSlots: [
      { q: 1, r: -3 },
      { q: 1, r: -1 },
    ],
    behind: { q: 2, r: -2 },
  },
  BANK: {
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.riverCamp,
    hostileSlots: [
      { q: 1, r: -2 },
      { q: 1, r: 1 },
    ],
    behind: { q: 2, r: -1 },
  },
};

const [axeman, otherAxeman] = authoredHunt('ci.m1.raid-camp.01')!.hostiles;
const archer = authoredHunt('ci.m1.toll-post.01')!.hostiles[1]!;
/** People of the road without a name or better gear. */
export const ROAD_FOES = { axeman: axeman!, otherAxeman: otherAxeman!, archer } as const;
const wolves = authoredHunt('ci.m1.whose-wolves.01')!.hostiles.slice(0, 3);

interface BandDefinition {
  readonly foes: readonly UnnamedFoe[];
  /** Places whose lairs send this band out. Without them new people come every day. */
  readonly sentFrom: readonly string[];
  /** Measured on the ground of its own round. */
  readonly advice: PartyAdvice;
}

/** Released bands never change: other foes come as a new band. */
const BANDS = {
  'south-road': { foes: [axeman!, otherAxeman!], sentFrom: [], advice: 'TWO' },
  'wood-road': { foes: [axeman!, archer], sentFrom: ['gate', 'bridge'], advice: 'TWO' },
  'mill-road': {
    foes: [bandit('deserter', { q: 1, r: 0 }), axeman!],
    sentFrom: ['mill', 'tollhouse'],
    advice: 'THREE',
  },
  'river-road': {
    foes: [axeman!, otherAxeman!, archer],
    sentFrom: ['ferry', 'landing'],
    advice: 'FOUR',
  },
  'grey-pack': { foes: wolves, sentFrom: ['pack', 'stray', 'graves'], advice: 'THREE' },
} as const satisfies Record<string, BandDefinition>;

export type BandId = keyof typeof BANDS;
export const BAND_IDS = Object.freeze(Object.keys(BANDS) as BandId[]);

/** A place whose lair sends people out to a road or a wood. */
export type BandLairPlaceId = (typeof BANDS)[BandId]['sentFrom'][number];

const definitionOf = (bandId: BandId): BandDefinition => BANDS[bandId];

export const bandLairPlaces = (bandId: BandId) =>
  definitionOf(bandId).sentFrom as readonly BandLairPlaceId[];

/** The band of this lair, if it sends one. */
export const bandSentFrom = (place: string): BandId | undefined =>
  BAND_IDS.find((bandId) => definitionOf(bandId).sentFrom.includes(place));

export const bandAdvice = (bandId: BandId): PartyAdvice => definitionOf(bandId).advice;

/** The people who gathered on this campaign day. Fallen ones never come back under the same ID. */
export interface Band {
  readonly bandId: BandId;
  /** The lair that sent them. The southern road has people of its own. */
  readonly place?: BandLairPlaceId;
  readonly day: number;
}

export const bandProfileId = (bandId: BandId) => `ct.m1.band-${bandId}.v1`;
export const bandInstanceId = ({ bandId, place, day }: Band) =>
  `ci.m1.band-${bandId}.${place ? `${place}.` : ''}${day}`;

/** Reads only the one spelling that `bandInstanceId` writes. */
export function readBand(instanceId: string): Band | undefined {
  const match = /^ci\.m1\.band-([a-z-]+)(?:\.([a-z-]+))?\.(0|[1-9]\d{0,6})$/.exec(instanceId);
  if (!match || !Object.hasOwn(BANDS, match[1]!)) return undefined;
  const bandId = match[1] as BandId;
  const place = bandLairPlaces(bandId).find((sender) => sender === match[2]);
  if (match[2] === undefined ? bandLairPlaces(bandId).length > 0 : !place) return undefined;
  return { bandId, ...(place && { place }), day: Number(match[3]) };
}

/** No company can stand at this place, so nothing that waits for an objective opens there. */
const OPEN_COUNTRY = Object.freeze({ siteId: 'open-country', areaId: 'open-country' });

/**
 * Foes met on the road fight, bleed and drop their gear like those of a hunt, so they are
 * described as one. They have no payer and no trophy.
 */
export function roadFight(
  fight: Pick<HuntProfile, 'instanceId' | 'profileId'> & {
    readonly foes: readonly UnnamedFoe[];
    /** Part of the name of everybody in it, with the day. */
    readonly group: string;
    readonly day: number;
    readonly nobody: string;
  },
  ground: BandGround,
): HuntProfile {
  const { instanceId, profileId, foes, group, day, nobody } = fight;
  const suffix = instanceId.slice('ci.m1.'.length);
  const { hostileSlots, behind, combatMap } = BATTLEFIELDS[ground];
  const openField = authoredHunt('ci.m1.raid-camp.01')!;
  return {
    instanceId,
    profileId,
    issuerId: `npc.nobody.${nobody}`,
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
    hostileSlots: foes.map(({ weaponId }, index) =>
      weaponId === 'bow' ? behind : (hostileSlots[index] ?? behind),
    ),
    retreatHexes: openField.retreatHexes,
    hostiles: foes.map((foe, index) => ({
      ...foe,
      entityId: foeEntityId(foe, group, day, index + 1),
    })),
    nightOnly: false,
    needsMillWorkerClues: false,
  };
}

/** Everything about a band follows from its ID, except where it meets a company. */
export const bandHunt = (band: Band, ground: BandGround = 'ROAD'): HuntProfile => {
  const { bandId, place, day } = band;
  return roadFight(
    {
      instanceId: bandInstanceId(band),
      profileId: bandProfileId(bandId),
      foes: definitionOf(bandId).foes,
      group: `band-${bandId}${place ? `-${place}` : ''}`,
      day,
      nobody: `band-${bandId}`,
    },
    ground,
  );
};
