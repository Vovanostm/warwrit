import type { CombatMap, Hex, UnitAttributes } from '../combat/types.js';
import { createHexagon } from '../combat/hex.js';
import { HUNT_BATTLEFIELD_MAPS_V1 } from './hunt-terrain.js';
import {
  WHOSE_WOLVES_INSTANCE_ID,
  WHOSE_WOLVES_ISSUER_ID,
  WHOSE_WOLVES_REWARD_Q,
} from '../contracts/whose-wolves.js';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  FIRST_HUNT_ENCOUNTER_LOCATION,
  FIRST_HUNT_GENESIS_WALLET_Q,
  FIRST_HUNT_HOSTILE_GENESIS,
  FIRST_HUNT_INSTANCE_ID,
  FIRST_HUNT_ISSUER_ID,
  FIRST_HUNT_ISSUER_LOCATION,
  FIRST_HUNT_PROFILE_ID,
  FIRST_HUNT_PROOF_DEFINITION_ID,
  FIRST_HUNT_PROOF_ID,
  FIRST_HUNT_RETREAT_HEXES,
  FIRST_HUNT_REWARD_Q,
  FIRST_HUNT_WALLET_ID,
  type FirstHuntHostileDefinition,
} from './population.js';

export const RAID_CAMP_INSTANCE_ID = 'ci.m1.raid-camp.01';

/**
 * One encounter hunt: FIRST HUNT and the hunts of the ordinary contract working profile
 * (owner decision 2026-10-02). Every hunt runs through the same runtime: offer, accept/help,
 * JOIN at the objective, encounter, a unique physical proof, pickup and one presentation.
 */
export interface HuntProfile {
  readonly instanceId: string;
  readonly profileId: string;
  readonly issuerId: string;
  readonly issuerLocation: { readonly siteId: string; readonly areaId: string };
  readonly objectiveLocation: { readonly siteId: string; readonly areaId: string };
  readonly walletId: string;
  readonly genesisWalletQ: string;
  readonly rewardQ: string;
  readonly proofId: string;
  readonly proofDefinitionId: string;
  readonly combatMap: CombatMap;
  readonly alliedSlots: readonly Hex[];
  /** Fill the line from the interception point on subsequent attempts. */
  readonly repeatAlliedSlots?: readonly Hex[];
  /** Subsequent attempts intercept survivors inside the field, away from their exits. */
  readonly repeatHostileSlots?: readonly Hex[];
  /** Set when the foes meet a company in open country instead of waiting at the objective. */
  readonly roaming?: true;
  /** Where roaming foes stand on this ground, in every battle. */
  readonly hostileSlots?: readonly Hex[];
  readonly retreatHexes: { readonly allied: readonly Hex[]; readonly hostile: readonly Hex[] };
  readonly hostiles: readonly FirstHuntHostileDefinition[];
  /** The threat only shows itself at night: JOIN needs the Light night phase. */
  readonly nightOnly: boolean;
  /** Offered only once the mill-worker clues exist in some company's facts. */
  readonly needsMillWorkerClues: boolean;
  /** A watch bounty. New worlds open only the first one. Lairs replaced the rest, and
   *  those that an older world has already opened stay valid. */
  readonly bounty?: {
    /** Zero means the fight waits there from the start of the world. */
    readonly opensAtTick: string;
    readonly previousInstanceId: string | null;
  };
}

const freeze = <T>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
};

const openField = createHexagon(3);
const openRetreat = {
  allied: openField.filter(({ q }) => q === -3),
  hostile: openField.filter(({ q }) => q === 3),
};

const wolfAttributes: UnitAttributes = {
  accuracy: 20,
  defense: 8,
  health: 40,
  stamina: 90,
  armor: 10,
  morale: 80,
  initiative: 55,
};
const wolfPools = { health: 40, stamina: 90, armor: 10, morale: 80 };
const wolf = (entityId: string, position: Hex): FirstHuntHostileDefinition => ({
  entityId,
  weaponItemId: 'wolf-fangs',
  // Bites use the existing one-hex melee profile; no combat rule changes.
  weaponId: 'raider',
  armorItemId: 'thick-hide',
  position,
  attributes: wolfAttributes,
  initialPools: wolfPools,
  armorCondition: 10,
  weaponCondition: 10000,
  doctrine: 'aggressive',
});

function raider(
  weapon: 'raider' | 'great-weapon' | 'bow',
  entityId: string,
  position: Hex,
  coatCondition?: number,
): FirstHuntHostileDefinition {
  const template = FIRST_HUNT_HOSTILE_GENESIS.find(({ weaponId }) => weaponId === weapon);
  if (!template) throw new Error('Missing raider equipment: ' + weapon);
  const armorCondition = coatCondition ?? template.armorCondition;
  return {
    ...template,
    entityId,
    position,
    armorCondition,
    initialPools: { ...template.initialPools, armor: armorCondition },
  };
}

const BOUNTY_GENERATIONS = [1, 2, 3] as const;
const BOUNTY_GENERATION_TICKS = 3000;

/** Pay and foes depend only on the site and the generation, never on who comes. */
interface BountyFight {
  readonly rewardQ: string;
  readonly nightOnly: boolean;
  readonly hostiles: readonly FirstHuntHostileDefinition[];
}

/**
 * Three bounties for one site. The first foe of generation 2 is number 201, so
 * a foe belongs to one fight only and its kind stays readable in the ID.
 */
function siteBounties(
  site: {
    readonly slug: string;
    readonly issuerId: string;
    readonly issuerLocation: HuntProfile['issuerLocation'];
    readonly objectiveLocation: HuntProfile['objectiveLocation'];
    readonly proofDefinitionId: string;
    readonly combatMap: CombatMap;
    readonly repeatAlliedSlots?: readonly Hex[];
    readonly repeatHostileSlots: readonly Hex[];
    readonly openFromStart?: true;
  },
  fight: (generation: (typeof BOUNTY_GENERATIONS)[number]) => BountyFight,
): HuntProfile[] {
  const { slug, openFromStart, ...place } = site;
  return BOUNTY_GENERATIONS.map((generation) => {
    const { rewardQ, nightOnly, hostiles } = fight(generation);
    const instanceId = `ci.m1.bounty-${slug}.0${generation}`;
    return {
      ...place,
      instanceId,
      profileId: `ct.m1.bounty-${slug}-${generation}.v1`,
      walletId: `wallet.bounty-${slug}.0${generation}`,
      genesisWalletQ: rewardQ,
      rewardQ,
      proofId: `proof.bounty-${slug}.0${generation}`,
      alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
      retreatHexes: openRetreat,
      hostiles,
      nightOnly,
      needsMillWorkerClues: false,
      bounty: {
        opensAtTick:
          openFromStart && generation === 1 ? '0' : String(generation * BOUNTY_GENERATION_TICKS),
        previousInstanceId: generation === 1 ? null : `ci.m1.bounty-${slug}.0${generation - 1}`,
      },
    };
  });
}

// Return through the middle. At the fence a lone fighter can be pinned before acting.
const sheepfoldRepeatAlliedSlots: readonly Hex[] = [
  { q: -2, r: 0 },
  { q: -1, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: -1, r: 2 },
  { q: -1, r: 3 },
  { q: -2, r: -1 },
  { q: -1, r: -2 },
  { q: -2, r: 1 },
];

const BOUNTIES: readonly HuntProfile[] = [
  ...siteBounties(
    {
      slug: 'severny-dvor',
      issuerId: 'npc.northern-grain-hauler.severny-dvor.01',
      issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      objectiveLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      proofDefinitionId: 'wolf-pelt-trophy',
      combatMap: HUNT_BATTLEFIELD_MAPS_V1.sheepfold,
      repeatAlliedSlots: sheepfoldRepeatAlliedSlots,
      repeatHostileSlots: [
        { q: 0, r: -1 },
        { q: 1, r: 0 },
        { q: 1, r: 1 },
      ],
      openFromStart: true,
    },
    // The first is the opening fight of a new company: by day, beside its first yard.
    (generation) => ({
      rewardQ: generation === 1 ? '35000000' : '45000000',
      nightOnly: generation !== 1,
      hostiles: [
        wolf(`world.wolf.sheepfold.${generation}01`, { q: 1, r: 0 }),
        wolf(`world.wolf.sheepfold.${generation}02`, { q: 2, r: -3 }),
        ...(generation === 1
          ? []
          : [wolf(`world.wolf.sheepfold.${generation}03`, { q: 2, r: -1 })]),
      ],
    }),
  ),
  ...siteBounties(
    {
      slug: 'bereznyak',
      issuerId: 'npc.woodland-village-caller.bereznyak.01',
      issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
      objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
      proofDefinitionId: 'wolf-pelt-trophy',
      combatMap: HUNT_BATTLEFIELD_MAPS_V1.wolfTrail,
      repeatHostileSlots: [
        { q: 0, r: 0 },
        { q: 0, r: -1 },
      ],
    },
    (generation) => ({
      rewardQ: '35000000',
      nightOnly: false,
      hostiles: [
        wolf(`world.wolf.bereznyak.${generation}01`, { q: 2, r: 0 }),
        wolf(`world.wolf.bereznyak.${generation}02`, { q: 2, r: -1 }),
      ],
    }),
  ),
  ...siteBounties(
    {
      slug: 'tikhaya-gat',
      issuerId: 'npc.local-warning-keeper.tikhaya-gat.01',
      issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      proofDefinitionId: 'raider-standard-trophy',
      combatMap: HUNT_BATTLEFIELD_MAPS_V1.raidCamp,
      repeatHostileSlots: [
        { q: 0, r: -1 },
        { q: 0, r: 1 },
      ],
    },
    (generation) => ({
      rewardQ: '55000000',
      nightOnly: false,
      hostiles: [
        raider('raider', `world.raider.raid-camp.front.${generation}01`, { q: 1, r: -2 }),
        raider('raider', `world.raider.raid-camp.front.${generation}02`, { q: 1, r: 1 }),
      ],
    }),
  ),
  ...siteBounties(
    {
      slug: 'kamenny-brod',
      issuerId: 'npc.city-watch-contact.kamenny-brod.01',
      issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
      objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
      proofDefinitionId: 'raider-standard-trophy',
      combatMap: HUNT_BATTLEFIELD_MAPS_V1.tollPost,
      repeatHostileSlots: [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
      ],
    },
    (generation) => ({
      rewardQ: '55000000',
      nightOnly: false,
      hostiles: [
        raider('raider', `world.raider.toll-post.front.${generation}01`, { q: 1, r: 0 }),
        raider('bow', `world.raider.toll-post.bow.${generation}02`, { q: 2, r: -2 }),
      ],
    }),
  ),
];

export const HUNT_PROFILES: readonly HuntProfile[] = freeze([
  {
    instanceId: FIRST_HUNT_INSTANCE_ID,
    profileId: FIRST_HUNT_PROFILE_ID,
    issuerId: FIRST_HUNT_ISSUER_ID,
    issuerLocation: FIRST_HUNT_ISSUER_LOCATION,
    objectiveLocation: FIRST_HUNT_ENCOUNTER_LOCATION,
    walletId: FIRST_HUNT_WALLET_ID,
    genesisWalletQ: FIRST_HUNT_GENESIS_WALLET_Q,
    rewardQ: FIRST_HUNT_REWARD_Q,
    proofId: FIRST_HUNT_PROOF_ID,
    proofDefinitionId: FIRST_HUNT_PROOF_DEFINITION_ID,
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.raiderStandard,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: FIRST_HUNT_RETREAT_HEXES,
    hostiles: FIRST_HUNT_HOSTILE_GENESIS,
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: 'ci.m1.wolf-trail.01',
    profileId: 'ct.m1.wolf-trail.v1',
    issuerId: 'npc.woodland-village-caller.bereznyak.01',
    issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    walletId: 'wallet.woodland-caller.bereznyak.01',
    genesisWalletQ: '160000000',
    rewardQ: '80000000',
    proofId: 'proof.wolf-trail.pack-leader.01',
    proofDefinitionId: 'wolf-pelt-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.wolfTrail,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: openRetreat,
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
    ],
    hostiles: [
      wolf('world.wolf.bereznyak.leader.01', { q: 2, r: 0 }),
      wolf('world.wolf.bereznyak.02', { q: 2, r: -1 }),
      wolf('world.wolf.bereznyak.03', { q: 3, r: -2 }),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: 'ci.m1.not-one-pack.01',
    profileId: 'ct.m1.not-one-pack.v1',
    issuerId: 'npc.woodland-village-caller.savva-krivonos.01',
    issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    walletId: 'wallet.savva-krivonos.bereznyak.01',
    genesisWalletQ: '60000000',
    rewardQ: '60000000',
    proofId: 'proof.not-one-pack.pack-leader.01',
    proofDefinitionId: 'wolf-pelt-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.notOnePack,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: openRetreat,
    hostiles: [
      wolf('world.wolf.krivonos.leader.01', { q: 2, r: 0 }),
      wolf('world.wolf.krivonos.02', { q: 2, r: -1 }),
      wolf('world.wolf.krivonos.03', { q: 3, r: -2 }),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: WHOSE_WOLVES_INSTANCE_ID,
    profileId: 'ct.m1.whose-wolves.v1',
    issuerId: WHOSE_WOLVES_ISSUER_ID,
    issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    walletId: 'wallet.kondrat-ovsyanik.severny-dvor.01',
    genesisWalletQ: WHOSE_WOLVES_REWARD_Q,
    rewardQ: WHOSE_WOLVES_REWARD_Q,
    proofId: 'proof.whose-wolves.pack.01',
    proofDefinitionId: 'wolf-pelt-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.whoseWolves,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    // Cover the middle of the bank as the pack breaks from the flank.
    repeatAlliedSlots: [
      { q: -1, r: 0 },
      { q: -1, r: -1 },
      { q: -1, r: 1 },
      { q: -1, r: -2 },
      { q: -2, r: -1 },
      { q: -2, r: 0 },
      { q: -2, r: 1 },
      { q: -1, r: 2 },
      { q: -1, r: 3 },
    ],
    repeatHostileSlots: [
      { q: -2, r: 2 },
      { q: -2, r: 3 },
      { q: 0, r: 0 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
    ],
    retreatHexes: openRetreat,
    hostiles: [
      wolf('world.wolf.tikhaya-gat.leader.01', { q: 2, r: 0 }),
      wolf('world.wolf.tikhaya-gat.02', { q: 2, r: -1 }),
      wolf('world.wolf.tikhaya-gat.03', { q: 2, r: -2 }),
      wolf('world.wolf.tikhaya-gat.04', { q: 3, r: -3 }),
      wolf('world.wolf.tikhaya-gat.05', { q: 3, r: -2 }),
      wolf('world.wolf.tikhaya-gat.06', { q: 3, r: -1 }),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: 'ci.m1.mill-beast.01',
    profileId: 'ct.m1.mill-beast.v1',
    issuerId: 'npc.local-warning-keeper.tikhaya-gat.01',
    issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    objectiveLocation: FIRST_HUNT_ENCOUNTER_LOCATION,
    walletId: 'wallet.warning-keeper.tikhaya-gat.01',
    genesisWalletQ: '180000000',
    rewardQ: '90000000',
    proofId: 'proof.mill-beast.claw.01',
    proofDefinitionId: 'beast-claw-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.millBeast,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: FIRST_HUNT_RETREAT_HEXES,
    hostiles: [
      {
        entityId: 'world.beast.old-mill.01',
        weaponItemId: 'beast-claws',
        // Claws use the existing heavy melee profile; no combat rule changes.
        weaponId: 'great-weapon',
        armorItemId: 'thick-hide',
        position: { q: 2, r: -1 },
        attributes: {
          accuracy: 26,
          defense: 6,
          health: 150,
          stamina: 120,
          armor: 30,
          morale: 100,
          initiative: 30,
        },
        initialPools: { health: 150, stamina: 120, armor: 30, morale: 100 },
        armorCondition: 30,
        weaponCondition: 10000,
        doctrine: 'aggressive',
      },
    ],
    nightOnly: true,
    needsMillWorkerClues: true,
  },
  {
    instanceId: 'ci.m1.toll-post.01',
    profileId: 'ct.m1.toll-post.v1',
    issuerId: 'npc.city-watch-contact.kamenny-brod.01',
    issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
    objectiveLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    walletId: 'wallet.toll-post.01',
    genesisWalletQ: '70000000',
    rewardQ: '70000000',
    proofId: 'proof.toll-post.banner.01',
    proofDefinitionId: 'raider-standard-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.tollPost,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: openRetreat,
    repeatHostileSlots: [
      { q: 0, r: 0 },
      { q: 1, r: -1 },
    ],
    hostiles: [
      raider('raider', 'world.raider.toll-post.front.01', { q: 1, r: 0 }),
      raider('bow', 'world.raider.toll-post.bow.01', { q: 2, r: -2 }),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: 'ci.m1.river-camp.01',
    profileId: 'ct.m1.river-camp.v1',
    issuerId: 'npc.local-warning-keeper.tikhaya-gat.01',
    issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    walletId: 'wallet.river-camp.01',
    genesisWalletQ: '130000000',
    rewardQ: '130000000',
    proofId: 'proof.river-camp.banner.01',
    proofDefinitionId: 'raider-standard-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.riverCamp,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: openRetreat,
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -2 },
      { q: 1, r: 0 },
    ],
    hostiles: [
      raider('raider', 'world.raider.river-camp.front.01', { q: 1, r: -1 }),
      raider('great-weapon', 'world.raider.river-camp.heavy.01', { q: 1, r: 1 }),
      raider('bow', 'world.raider.river-camp.bow.01', { q: 2, r: -3 }, 20),
      raider('bow', 'world.raider.river-camp.bow.02', { q: 2, r: 0 }, 20),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: RAID_CAMP_INSTANCE_ID,
    profileId: 'ct.m1.raid-camp.v1',
    issuerId: 'npc.local-warning-keeper.tikhaya-gat.01',
    issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    walletId: 'wallet.raid-camp.01',
    genesisWalletQ: '95000000',
    rewardQ: '95000000',
    proofId: 'proof.raid-camp.banner.01',
    proofDefinitionId: 'raider-standard-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.raidCamp,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    retreatHexes: openRetreat,
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: 0 },
    ],
    hostiles: [
      raider('raider', 'world.raider.raid-camp.front.01', { q: 1, r: -2 }),
      raider('raider', 'world.raider.raid-camp.front.02', { q: 1, r: 1 }),
      raider('great-weapon', 'world.raider.raid-camp.heavy.01', { q: 2, r: -1 }),
    ],
    nightOnly: false,
    needsMillWorkerClues: false,
  },
  {
    instanceId: 'ci.m1.sheepfold.01',
    profileId: 'ct.m1.sheepfold.v1',
    issuerId: 'npc.northern-grain-hauler.severny-dvor.01',
    issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
    objectiveLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
    walletId: 'wallet.sheepfold.01',
    genesisWalletQ: '65000000',
    rewardQ: '65000000',
    proofId: 'proof.sheepfold.pack-leader.01',
    proofDefinitionId: 'wolf-pelt-trophy',
    combatMap: HUNT_BATTLEFIELD_MAPS_V1.sheepfold,
    alliedSlots: FIRST_HUNT_ALLIED_SLOTS,
    repeatAlliedSlots: sheepfoldRepeatAlliedSlots,
    retreatHexes: openRetreat,
    repeatHostileSlots: [
      { q: 0, r: -1 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 1, r: 1 },
    ],
    hostiles: [
      wolf('world.wolf.sheepfold.leader.01', { q: 1, r: 0 }),
      wolf('world.wolf.sheepfold.02', { q: 2, r: -3 }),
      wolf('world.wolf.sheepfold.03', { q: 2, r: -1 }),
      wolf('world.wolf.sheepfold.04', { q: 1, r: 2 }),
    ],
    nightOnly: true,
    needsMillWorkerClues: false,
  },
  ...BOUNTIES,
]);

export function authoredHunt(instanceId: string): HuntProfile | undefined {
  return HUNT_PROFILES.find((profile) => profile.instanceId === instanceId);
}
