import { startBattleV2 } from '../combat/runtime-v2.js';
import { startBattleV3 } from '../combat/runtime-v3.js';
import {
  M1_DOMAIN_BRIDGE_V3_RULESET_ID,
  M1_DOMAIN_BRIDGE_V4_RULESET_ID,
  M1_DOMAIN_BRIDGE_V5_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  isBattleSetupV3Ruleset,
  isThreatProfile,
  type BattleSetupV3RulesetId,
  type BattleSetupV2,
} from '../combat/setup-v2.js';
import type { BattleSetupV3, CombatPartySetupV3 } from '../combat/setup-v3.js';
import type {
  BattleId,
  CombatCapabilities,
  CombatMap,
  CombatSideSetup,
  CombatThreatProfile,
  CombatTransition,
  CombatUnitWeapon,
  Hex,
  SideId,
  UnitId,
} from '../combat/types.js';
import {
  projectCharacterCombatWithMorale,
  type CharacterCombatMoraleProjection,
  type CharacterCombatMoraleProjectionV3,
  type CharacterCombatMoraleProjectionV4,
  type CharacterCombatMoraleProjectionV5,
  type CharacterCombatMoraleProjectionV6,
  type CharacterCombatMoraleProjectionV7,
} from './combat-morale.js';
import { canPerform, isStanding, sameLocation, validateLifecycleGraph } from './lifecycle-state.js';
import type { LifecycleContext, StandingLocation } from './lifecycle-types.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import {
  itemDefinition,
  ownPhysical,
  physicalContainer,
  physicalVitals,
  requirePhysical,
  validatePhysicalState,
} from './physical-state.js';
import { isEntityId } from './values.js';
import type { CampaignTick, CanonicalRevision } from './values.js';

export const ENCOUNTER_BINDING_VERSION = 's02-encounter-binding-1' as const;
/** Versioned adapter binding for authentic retained world combatants. */
export const FIRST_HUNT_WORLD_BINDING_VERSION = 's02-encounter-binding-2' as const;
export interface EncounterCompanySource {
  readonly root: MaterializedCompanyState;
  readonly context: LifecycleContext;
}
/** Trusted world placement, never deserialized from a player's encounter command. */
export interface EncounterSetupEvidence {
  readonly schemaVersion: 2 | 3;
  readonly battleId: BattleId;
  readonly rulesetId: BattleSetupV2['rulesetId'] | BattleSetupV3RulesetId;
  readonly seed: number;
  readonly map: CombatMap;
  readonly sides: readonly CombatSideSetup[];
}

interface EncounterPositionEvidenceBase {
  readonly id: string;
  readonly sourceEventId: string;
  readonly bindingId: string;
  readonly worldId: string;
  readonly atTick: CampaignTick;
  readonly location: StandingLocation;
  readonly setup: EncounterSetupEvidence;
  readonly parties: readonly {
    readonly companyId: string;
    readonly partyId: string;
    readonly revision: CanonicalRevision;
    readonly sideId: SideId;
    readonly members: readonly {
      readonly characterId: string;
      readonly unitId: UnitId;
      readonly position: Hex;
    }[];
  }[];
}

/** Authentic non-company combatants, produced from retained world state by the adapter. */
export interface EncounterWorldParticipant {
  readonly entityId: string;
  readonly sourceId: string;
  readonly unitId: UnitId;
  readonly sideId: SideId;
  readonly position: Hex;
  readonly weaponId: BattleSetupV2['units'][number]['weaponId'];
  /** Numbers of the item in hand, bridge-v7 only. Absent when the class numbers apply. */
  readonly weapon?: CombatUnitWeapon;
  readonly attributes: BattleSetupV2['units'][number]['attributes'];
  readonly initialPools: BattleSetupV2['units'][number]['initialPools'];
  readonly moralePolicy?: 'human' | 'beast' | 'steady';
  readonly threatProfile?: CombatThreatProfile;
  /** A person the companies protect, on their feet or on a stretcher, bridge-v7 only. */
  readonly guarded?: 'WALKING' | 'CARRIED';
}

/**
 * What a world participant can do in battle, or nothing for a guarded person who is no bare-handed
 * human beside a company. The binding and the reader of stored battles both ask here.
 */
export function worldParticipantCapabilities(
  participant: { readonly [Key in keyof EncounterWorldParticipant]?: unknown },
  rulesetId: unknown,
  companySides: ReadonlySet<unknown>,
): CombatCapabilities | undefined {
  const { guarded } = participant;
  if (guarded === undefined) return { move: true, attack: true, defend: true, retreat: true };
  const walks = guarded === 'WALKING';
  return (walks || guarded === 'CARRIED') &&
    rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID &&
    participant.weaponId === 'fists' &&
    participant.weapon === undefined &&
    participant.threatProfile === undefined &&
    participant.moralePolicy === 'human' &&
    companySides.has(participant.sideId)
    ? { move: walks, attack: false, defend: true, retreat: walks }
    : undefined;
}

/** Legacy evidence bytes remain company-only; world bindings require their own version. */
export type EncounterPositionEvidence = EncounterPositionEvidenceBase &
  (
    | { readonly version: typeof ENCOUNTER_BINDING_VERSION; readonly worldParticipants?: never }
    | {
        readonly version: typeof FIRST_HUNT_WORLD_BINDING_VERSION;
        readonly worldParticipants: readonly EncounterWorldParticipant[];
      }
  );

/** Schema 1 writes absolute pools. Schema 2 retains the excess above tactical caps. */
export function supportsBindingSchema(schema: unknown, version: unknown, setupSchema: unknown) {
  return (
    schema === 1 ||
    (schema === 2 && version === FIRST_HUNT_WORLD_BINDING_VERSION && setupSchema === 3)
  );
}

type FrozenBindingBase = {
  readonly bindingId: string;
  readonly worldId: string;
  readonly sourceId: string;
  readonly sourceEventId: string;
  readonly atTick: CampaignTick;
  readonly location: StandingLocation;
  readonly participants: readonly {
    readonly companyId: string;
    readonly partyId: string;
    readonly revision: CanonicalRevision;
    readonly physicalPolicyVersion: string;
    readonly unitId: UnitId;
    readonly sideId: SideId;
    readonly position: Hex;
    readonly projection:
      | CharacterCombatMoraleProjection
      | CharacterCombatMoraleProjectionV3
      | CharacterCombatMoraleProjectionV4
      | CharacterCombatMoraleProjectionV5
      | CharacterCombatMoraleProjectionV6
      | CharacterCombatMoraleProjectionV7;
    readonly vitals: ReturnType<typeof physicalVitals>;
    readonly equipment: readonly ReturnType<
      typeof ownPhysical<MaterializedCompanyState['physical']['items'][number]>
    >[];
  }[];
  readonly setup: BattleSetupV2 | BattleSetupV3;
  readonly initial: CombatTransition;
  readonly lastAppliedRevision: number;
};

export type FrozenEncounterBinding =
  | (FrozenBindingBase & {
      readonly schemaVersion: 1;
      readonly version: typeof ENCOUNTER_BINDING_VERSION;
      readonly worldParticipants?: never;
    })
  | (FrozenBindingBase & {
      readonly schemaVersion: 1 | 2;
      readonly version: typeof FIRST_HUNT_WORLD_BINDING_VERSION;
      readonly worldParticipants: readonly EncounterWorldParticipant[];
    });

function claim(ids: Set<string>, id: string): void {
  requirePhysical(isEntityId(id) && !ids.has(id), 'INVALID_SOURCE');
  ids.add(id);
}

function isTacticalBridgeRuleset(ruleset: string): boolean {
  return (
    ruleset === M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
    ruleset === M1_DOMAIN_BRIDGE_V5_RULESET_ID ||
    isBattleSetupV3Ruleset(ruleset)
  );
}

function playerCombatPartyId(companyId: string, partyId: string): string {
  return `player:${JSON.stringify([companyId, partyId])}`;
}

function npcCombatPartyId(sideId: string): string {
  return `npc:${JSON.stringify(sideId)}`;
}

/** G05: one detached candidate; no locks, root writes, settlement or public activation. */
export function prepareEncounterBinding(
  sources: readonly EncounterCompanySource[],
  request: { readonly bindingId: string; readonly battleId: BattleId },
  position: EncounterPositionEvidence,
): FrozenEncounterBinding {
  const evidence = ownPhysical(position);
  requirePhysical(
    (evidence.version === ENCOUNTER_BINDING_VERSION ||
      evidence.version === FIRST_HUNT_WORLD_BINDING_VERSION) &&
      isEntityId(evidence.id) &&
      isEntityId(evidence.sourceEventId) &&
      isEntityId(evidence.worldId) &&
      isEntityId(request.bindingId) &&
      evidence.bindingId === request.bindingId &&
      evidence.setup.battleId === request.battleId &&
      ((evidence.setup.schemaVersion === 3 && isBattleSetupV3Ruleset(evidence.setup.rulesetId)) ||
        (evidence.setup.schemaVersion === 2 &&
          !isBattleSetupV3Ruleset(evidence.setup.rulesetId))) &&
      isStanding(evidence.location),
    'INVALID_SOURCE',
  );
  const companies = new Map<string, EncounterCompanySource>();
  for (const source of sources) {
    const { root, context } = source;
    validateLifecycleGraph(root.lifecycle, context);
    validatePhysicalState(root);
    requirePhysical(
      !companies.has(root.lifecycle.companyId) &&
        root.lifecycle.worldId === evidence.worldId &&
        root.lifecycle.company?.runStatus === 'ACTIVE' &&
        context.canonicalRevision === root.lifecycle.revision &&
        context.atTick === evidence.atTick &&
        root.lifecycle.campaignTick === evidence.atTick &&
        root.finance.processedTick === evidence.atTick,
      'INVALID_SOURCE',
    );
    companies.set(root.lifecycle.companyId, source);
  }
  const parties = new Set<string>();
  const characters = new Set<string>();
  const units = new Set<string>();
  const items = new Set<string>();
  const usedCompanies = new Set<string>();
  const participants = evidence.parties.flatMap((entry) => {
    claim(parties, entry.partyId);
    const source = companies.get(entry.companyId);
    requirePhysical(source, 'INVALID_SOURCE');
    const { root } = source;
    usedCompanies.add(entry.companyId);
    const party = root.lifecycle.parties.find((candidate) => candidate.partyId === entry.partyId);
    requirePhysical(
      party &&
        entry.revision === root.lifecycle.revision &&
        sameLocation(party.location, evidence.location),
      'INVALID_SOURCE',
    );
    const members = root.lifecycle.characters.filter(
      (character) => character.presence.fieldPartyId === entry.partyId,
    );
    requirePhysical(
      members.length > 0 && members.length === entry.members.length,
      'INVALID_SOURCE',
    );
    return members.map((character) => {
      const characterId = character.identity.characterId;
      claim(characters, characterId);
      const placements = entry.members.filter((member) => member.characterId === characterId);
      requirePhysical(placements.length === 1, 'INVALID_SOURCE');
      const placement = placements[0]!;
      claim(units, placement.unitId);
      const v4 =
        evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
        evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V5_RULESET_ID ||
        isBattleSetupV3Ruleset(evidence.setup.rulesetId);
      const v3 = evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V3_RULESET_ID || v4;
      requirePhysical(
        v3
          ? character.presence.availability === 'AVAILABLE' &&
              character.presence.encounterBindingId === null &&
              sameLocation(character.presence.location, evidence.location)
          : canPerform(character, 'travel'),
        'INCOMPATIBLE_ACTIVITY',
      );
      const projection = v3
        ? projectCharacterCombatWithMorale(
            root,
            characterId,
            evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID
              ? 7
              : isBattleSetupV3Ruleset(evidence.setup.rulesetId)
                ? 6
                : evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V5_RULESET_ID
                  ? 5
                  : v4
                    ? 4
                    : 3,
          )
        : projectCharacterCombatWithMorale(root, characterId);
      const equipment = root.physical.items.filter(
        (item) => item.tombstone === null && item.equipped?.characterId === characterId,
      );
      for (const item of equipment) {
        claim(items, item.itemId);
        const definition = itemDefinition(item);
        const container = physicalContainer(root.physical, item.containerId!);
        const expected = definition.hands === 2 ? ['MAIN_HAND', 'OFF_HAND'] : [definition.slot];
        const slots = item.equipped!.slots;
        requirePhysical(
          slots.length === expected.length &&
            new Set(slots).size === slots.length &&
            expected.every((slot) => slot !== undefined && slots.some((s) => s === slot)) &&
            sameLocation(container.location, party.location),
          'INVALID_STATE',
        );
      }
      return {
        companyId: entry.companyId,
        partyId: entry.partyId,
        revision: entry.revision,
        physicalPolicyVersion: root.physical.policyVersion,
        unitId: placement.unitId,
        sideId: entry.sideId,
        position: placement.position,
        projection,
        vitals: physicalVitals(root.physical, characterId),
        equipment: Object.freeze(equipment.toSorted((a, b) => (a.itemId < b.itemId ? -1 : 1))),
      } as const;
    });
  });
  requirePhysical(usedCompanies.size === companies.size, 'INVALID_SOURCE');
  participants.sort((a, b) => (a.unitId < b.unitId ? -1 : 1));
  const worldParticipants = (
    evidence.version === FIRST_HUNT_WORLD_BINDING_VERSION ? evidence.worldParticipants : []
  ).map((participant) => {
    claim(characters, participant.entityId);
    claim(units, participant.unitId);
    requirePhysical(
      isEntityId(participant.sourceId) && participant.entityId === participant.unitId,
      'INVALID_SOURCE',
    );
    return ownPhysical(participant);
  });
  const companySides = new Set(evidence.parties.map(({ sideId }) => sideId));
  const capabilitiesOf = (participant: EncounterWorldParticipant) =>
    worldParticipantCapabilities(participant, evidence.setup.rulesetId, companySides);
  requirePhysical(
    worldParticipants.every(
      (participant) =>
        capabilitiesOf(participant) !== undefined &&
        (participant.threatProfile === undefined ||
          (evidence.setup.schemaVersion === 3 &&
            isBattleSetupV3Ruleset(evidence.setup.rulesetId) &&
            isThreatProfile(participant.threatProfile, evidence.setup.rulesetId))) &&
        (participant.weapon === undefined ||
          evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V7_RULESET_ID),
    ),
    'INVALID_SOURCE',
  );
  requirePhysical(
    evidence.version !== FIRST_HUNT_WORLD_BINDING_VERSION || worldParticipants.length > 0,
    'INVALID_SOURCE',
  );
  if (evidence.setup.schemaVersion === 3) {
    requirePhysical(
      participants.every(
        (participant) => participant.projection.combatRulesetId === evidence.setup.rulesetId,
      ) &&
        worldParticipants.every((participant) =>
          ['human', 'beast', 'steady'].includes(participant.moralePolicy ?? ''),
        ),
      'INVALID_SOURCE',
    );
  }
  const companyUnits = participants.map((participant) => ({
    id: participant.unitId,
    sideId: participant.sideId,
    position: participant.position,
    weaponId: participant.projection.weapon.profileId,
    ...(participant.projection.schemaVersion === 7 && participant.projection.weapon.numbers
      ? { weapon: participant.projection.weapon.numbers }
      : {}),
    attributes: participant.projection.attributes,
    initialPools: participant.projection.current,
    ...(participant.projection.schemaVersion === 4 ||
    participant.projection.schemaVersion === 5 ||
    participant.projection.schemaVersion === 6 ||
    participant.projection.schemaVersion === 7
      ? {
          skillRanks: participant.projection.skillRanks,
          moralePolicy: participant.projection.moralePolicy,
        }
      : {}),
    ...(participant.projection.schemaVersion === 3 ||
    participant.projection.schemaVersion === 4 ||
    participant.projection.schemaVersion === 5 ||
    participant.projection.schemaVersion === 6 ||
    participant.projection.schemaVersion === 7
      ? { capabilities: participant.projection.capabilities }
      : {}),
  }));
  const tacticalWorld = isTacticalBridgeRuleset(evidence.setup.rulesetId);
  const worldUnits = worldParticipants.map((participant) => ({
    id: participant.unitId,
    sideId: participant.sideId,
    ...(evidence.setup.schemaVersion === 3
      ? { partyId: npcCombatPartyId(participant.sideId) }
      : {}),
    position: participant.position,
    weaponId: participant.weaponId,
    ...(participant.weapon === undefined ? {} : { weapon: participant.weapon }),
    attributes: participant.attributes,
    initialPools: participant.initialPools,
    ...(evidence.setup.schemaVersion === 3 && participant.threatProfile !== undefined
      ? { threatProfile: participant.threatProfile }
      : {}),
    ...(tacticalWorld ? { skillRanks: {}, moralePolicy: participant.moralePolicy } : {}),
    ...(evidence.setup.rulesetId === M1_DOMAIN_BRIDGE_V3_RULESET_ID || tacticalWorld
      ? { capabilities: capabilitiesOf(participant)! }
      : {}),
  }));
  let setup: BattleSetupV2 | BattleSetupV3;
  let initial: CombatTransition;
  if (isBattleSetupV3Ruleset(evidence.setup.rulesetId)) {
    const parties = new Map<string, CombatPartySetupV3>();
    for (const entry of evidence.parties) {
      const id = playerCombatPartyId(entry.companyId, entry.partyId);
      parties.set(id, {
        id,
        sideId: entry.sideId,
        kind: 'player',
        controllerId: entry.companyId,
      });
    }
    for (const participant of worldParticipants) {
      const id = npcCombatPartyId(participant.sideId);
      parties.set(id, { id, sideId: participant.sideId, kind: 'npc' });
    }
    const units: BattleSetupV3['units'] = [
      ...companyUnits.map((unit, index) => ({
        ...unit,
        partyId: playerCombatPartyId(participants[index]!.companyId, participants[index]!.partyId),
        capabilities: unit.capabilities!,
        skillRanks: unit.skillRanks!,
        moralePolicy: unit.moralePolicy!,
      })),
      ...worldUnits.map((unit) => ({
        ...unit,
        partyId: npcCombatPartyId(unit.sideId),
        capabilities: unit.capabilities!,
        skillRanks: unit.skillRanks!,
        moralePolicy: unit.moralePolicy!,
      })),
    ].toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const v3Setup: BattleSetupV3 = {
      schemaVersion: 3,
      battleId: evidence.setup.battleId,
      rulesetId: evidence.setup.rulesetId,
      seed: evidence.setup.seed,
      map: evidence.setup.map,
      sides: evidence.setup.sides,
      parties: [...parties.values()],
      units,
    };
    setup = v3Setup;
    initial = startBattleV3(v3Setup);
  } else {
    const v2Setup: BattleSetupV2 = {
      ...(evidence.setup as Omit<BattleSetupV2, 'units'>),
      units: [...companyUnits, ...worldUnits].toSorted((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      ),
    };
    setup = v2Setup;
    initial = startBattleV2(v2Setup);
  }
  const fields = {
    bindingId: request.bindingId,
    worldId: evidence.worldId,
    sourceId: evidence.id,
    sourceEventId: evidence.sourceEventId,
    atTick: evidence.atTick,
    location: evidence.location,
    participants: Object.freeze(participants),
    setup,
    initial,
    lastAppliedRevision: initial.state.revision,
  } as const;
  return evidence.version === FIRST_HUNT_WORLD_BINDING_VERSION
    ? ownPhysical({
        schemaVersion: setup.schemaVersion === 3 ? 2 : 1,
        version: FIRST_HUNT_WORLD_BINDING_VERSION,
        ...fields,
        worldParticipants: Object.freeze(worldParticipants),
      })
    : ownPhysical({
        schemaVersion: 1,
        version: ENCOUNTER_BINDING_VERSION,
        ...fields,
      });
}
