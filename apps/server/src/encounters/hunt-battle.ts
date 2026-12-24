import { createHash, randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  EncounterCompanySource,
  FrozenEncounterBinding,
  HuntProfile,
  StandingLocation,
} from '@warwrit/game-core';
import type { Transaction } from 'kysely';

import { initializeHostileGearForAdmission } from '../contracts/first-hunt-gear.js';
import type { FirstHuntWorldState } from '../contracts/first-hunt-runtime.js';
import { isAvailableHuntHostile, updateHuntWorldRow } from '../contracts/first-hunt-runtime.js';
import { persistFirstHuntBinding } from '../contracts/repository.js';
import type { LedGroup } from '../contracts/escorts.js';
import type { DatabaseSchema } from '../db/database.js';
import type { readHuntAttempt } from './hunt-attempt.js';

const ALLIED_SIDE_ID = combat.sideId('first-hunt-companies');
const HOSTILE_SIDE_ID = combat.sideId('first-hunt-hostiles');
const HUMAN_DEADLINE_MS = 30_000;
const ABSENT_DEADLINE_MS = 1_000;
const HUMAN_DEADLINE_POLICY = 'first-hunt-human-deadline-v1';
/** Turns of a player who has left the game during a battle with a roaming band. */
export const ABSENT_POLICY_VERSION = 'band-absent-player-v1';

/** A company that stands on the battlefield, worked out to the tick at which the battle starts. */
export interface BattleEntrant {
  readonly accountId: string;
  readonly state: CompanyCombatAggregateState;
}

/**
 * Work out a battle between these companies and the living foes of a hunt, and write nothing.
 * Without a result somebody cannot fight here, and nothing has happened.
 */
export function prepareHuntBattle(input: {
  readonly worldId: string;
  readonly profile: HuntProfile;
  readonly world: FirstHuntWorldState;
  readonly attempt: Awaited<ReturnType<typeof readHuntAttempt>>;
  readonly location: StandingLocation;
  /** In the order of company IDs. */
  readonly entrants: readonly BattleEntrant[];
  /** People whom the companies protect. They stand behind the fighters. */
  readonly led?: LedGroup;
  readonly atTick: string;
}) {
  const { worldId, profile, world, attempt, location, entrants, led, atTick } = input;
  const attemptNo = attempt.joinAttemptNo;
  const survivors = world.hostiles.filter(isAvailableHuntHostile);
  if (!attemptNo || survivors.length === 0) return undefined;

  const sourceEntries: EncounterCompanySource[] = [];
  for (const { state } of entrants) {
    const { lifecycle, finance, physical } = state.economy;
    const party = lifecycle.parties[0];
    if (
      !physical ||
      !party ||
      lifecycle.campaignTick !== atTick ||
      finance.processedTick !== atTick ||
      physical.processedTick !== atTick ||
      !combat.sameLocation(party.location, location) ||
      state.encounter.active !== null
    )
      return undefined;
    sourceEntries.push({
      root: { lifecycle, finance, physical },
      context: {
        worldId,
        companyId: lifecycle.companyId,
        principal: { kind: 'SYSTEM', id: 'first-hunt-runtime' },
        publicRevision: lifecycle.knowledge.revision,
        canonicalRevision: lifecycle.revision,
        atTick: combat.campaignTick(atTick),
        completeGraph: true,
        contactIds: lifecycle.characters.map((character) => character.identity.characterId),
        facts: [],
      },
    });
  }

  const totalMembers = sourceEntries.reduce((sum, { root }) => {
    const { partyId } = root.lifecycle.parties[0]!;
    return (
      sum +
      root.lifecycle.characters.filter(({ presence }) => presence.fieldPartyId === partyId).length
    );
  }, 0);
  const alliedSlots =
    attemptNo > 1 && profile.repeatAlliedSlots ? profile.repeatAlliedSlots : profile.alliedSlots;
  const hostileSlots =
    profile.hostileSlots ?? (attemptNo > 1 ? profile.repeatHostileSlots : undefined);
  if (
    totalMembers + (led?.people.length ?? 0) > alliedSlots.length ||
    (hostileSlots && survivors.length > hostileSlots.length) ||
    totalMembers > 12 ||
    survivors.length > 12 ||
    totalMembers + survivors.length > 36
  )
    return undefined;

  const encounterId = randomUUID();
  const bindingId = `first-hunt-binding-${encounterId}`;
  let slotIndex = 0;
  const parties = entrants.map(({ state }) => {
    const { lifecycle } = state.economy;
    const party = lifecycle.parties[0]!;
    const members = lifecycle.characters
      .filter((character) => character.presence.fieldPartyId === party.partyId)
      .toSorted((a, b) => compareCodeUnits(a.identity.characterId, b.identity.characterId));
    return {
      companyId: lifecycle.companyId,
      partyId: party.partyId,
      revision: lifecycle.revision,
      sideId: ALLIED_SIDE_ID,
      members: members.map((character) => ({
        characterId: character.identity.characterId,
        unitId: combat.unitId(character.identity.characterId),
        position: alliedSlots[slotIndex++]!,
      })),
    };
  });
  const hostiles = survivors.map((hostile, index) => {
    const beast = combat.beastInBattle(hostile.weaponItemId);
    const [weaponItem] = combat.foeGear(worldId, hostile) ?? [];
    const weapon = beast?.weapon ?? (weaponItem && combat.itemWeaponNumbers(weaponItem));
    return {
      entityId: hostile.entityId,
      sourceId: `first-hunt:${worldId}:${hostile.entityId}:genesis`,
      unitId: combat.unitId(hostile.entityId),
      sideId: HOSTILE_SIDE_ID,
      position: hostileSlots?.[index] ?? hostile.position,
      weaponId: firstHuntWeaponId(hostile.weaponId),
      ...(weapon && { weapon }),
      attributes: {
        accuracy: hostile.attributes['accuracy']!,
        armor: hostile.attributes['armor']!,
        defense: hostile.attributes['defense']!,
        health: hostile.attributes['health']!,
        initiative: hostile.attributes['initiative']!,
        morale: hostile.attributes['morale']!,
        stamina: hostile.attributes['stamina']!,
      },
      moralePolicy: combat.isHumanFoe(hostile)
        ? ('human' as const)
        : hostile.weaponItemId === 'wolf-fangs'
          ? ('beast' as const)
          : (beast?.moralePolicy ?? ('steady' as const)),
      ...(profile.instanceId === 'ci.m1.mill-beast.01'
        ? { threatProfile: 'mill-slam' as const }
        : beast && { threatProfile: beast.threatProfile }),
      initialPools: {
        health: hostile.currentPools['health']!,
        armor: hostile.currentPools['armor']!,
        stamina: hostile.currentPools['stamina']!,
        morale: hostile.currentPools['morale']!,
      },
    };
  });
  const guarded = (led?.people ?? []).map((personId, index) => ({
    entityId: personId,
    sourceId: led!.instanceId,
    unitId: combat.unitId(personId),
    sideId: ALLIED_SIDE_ID,
    position: alliedSlots.at(-1 - index)!,
    ...combat.escortedInBattle(led!.travelMode),
  }));
  const evidence = {
    id: `first-hunt:${worldId}:${encounterId}`,
    sourceEventId: `first-hunt:${worldId}:${profile.instanceId}:${encounterId}:activation`,
    version: combat.FIRST_HUNT_WORLD_BINDING_VERSION,
    bindingId,
    worldId,
    atTick: combat.campaignTick(atTick),
    location,
    setup: {
      schemaVersion: combat.COMBAT_V3_SCHEMA_VERSION,
      battleId: combat.battleId(encounterId),
      rulesetId: combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID,
      seed: world.seed,
      map: profile.combatMap,
      sides: [
        { id: ALLIED_SIDE_ID, retreatHexes: profile.retreatHexes.allied },
        { id: HOSTILE_SIDE_ID, retreatHexes: profile.retreatHexes.hostile },
      ] as const,
    },
    parties,
    worldParticipants: [...hostiles, ...guarded],
  };

  const begun = new Map<string, CompanyCombatAggregateState>();
  let binding: FrozenEncounterBinding | undefined;
  for (const { state } of entrants) {
    const result = combat.prepareBeginCombatAggregate(
      state,
      sourceEntries,
      { bindingId, battleId: combat.battleId(encounterId) },
      evidence,
    );
    if (result.kind !== 'PREPARED') return undefined;
    // Every company has to be bound to the very same battle.
    if (binding && combat.canonicalJson(result.binding) !== combat.canonicalJson(binding))
      return undefined;
    binding = result.binding;
    begun.set(state.economy.lifecycle.companyId, result.next);
  }
  if (!binding?.initial.state.activation) return undefined;
  return { ...input, attemptNo, encounterId, bindingId, binding, begun, survivors };
}

export type PreparedHuntBattle = NonNullable<ReturnType<typeof prepareHuntBattle>>;

/** Save a prepared battle. The caller has saved the entrants exactly as they were prepared. */
export async function storeHuntBattle(
  transaction: Transaction<DatabaseSchema>,
  battle: PreparedHuntBattle,
  at: {
    readonly admissionLight: 'DAY' | 'NIGHT';
    readonly now: Date;
    /** The player has already left, so the rules play his very first turn. */
    readonly absent?: boolean;
  },
): Promise<string> {
  const { worldId, world, profile, attempt, entrants, led, atTick, location } = battle;
  const { attemptNo, encounterId, bindingId, binding, begun, survivors } = battle;
  const { now } = at;
  const initial = binding.initial;
  const activation = initial.state.activation!;
  const actorCompanyId = binding.participants.find(
    ({ unitId }) => unitId === activation.unitId,
  )?.companyId;
  // Foes and people under protection act by the rules.
  const actsByRules = actorCompanyId === undefined;
  const accountId = entrants.find(
    ({ state }) => state.economy.lifecycle.companyId === actorCompanyId,
  )?.accountId;
  const policyVersion = at.absent ? ABSENT_POLICY_VERSION : HUMAN_DEADLINE_POLICY;
  const deadlineAt = actsByRules
    ? null
    : new Date(now.getTime() + (at.absent ? ABSENT_DEADLINE_MS : HUMAN_DEADLINE_MS));
  const aiWakeAt = actsByRules ? now : null;

  const hostilesWithGear = initializeHostileGearForAdmission({
    world,
    encounterId,
    rulesetId: binding.setup.rulesetId,
    location,
  });
  if (combat.canonicalJson(hostilesWithGear) !== combat.canonicalJson(world.hostiles))
    await updateHuntWorldRow(transaction, world, {
      revision: (BigInt(world.revision) + 1n).toString(),
      hostiles: hostilesWithGear,
    });

  await transaction
    .insertInto('encounters')
    .values({
      id: encounterId,
      world_id: worldId,
      admission_light: at.admissionLight,
      schema_version: binding.setup.schemaVersion,
      setup: binding.setup,
      state: initial.state,
      revision: initial.state.revision,
      status: initial.state.status,
      activation_id: activation.id,
      activation_epoch: 1,
      deadline_at: deadlineAt,
      ai_wake_at: aiWakeAt,
    })
    .execute();
  for (const entrant of entrants) {
    const { companyId } = entrant.state.economy.lifecycle;
    const participant = binding.participants.filter((entry) => entry.companyId === companyId);
    await transaction
      .insertInto('encounter_participants')
      .values({
        encounter_id: encounterId,
        account_id: entrant.accountId,
        side_id: ALLIED_SIDE_ID,
        unit_ids: JSON.stringify(participant.map((entry) => entry.unitId)),
        admission_source: 'company_binding',
      })
      .execute();
  }
  const controlled = [
    ...survivors.map(({ entityId, doctrine }) => ({ entityId, doctrine })),
    ...(led?.people ?? []).map((entityId) => ({ entityId, doctrine: 'survivor' as const })),
  ];
  for (const { entityId, doctrine } of controlled) {
    await transaction
      .insertInto('encounter_ai_controllers')
      .values({
        encounter_id: encounterId,
        unit_id: entityId,
        doctrine,
        admission_source: 'world_hostile',
      })
      .execute();
  }
  for (const [ordinal, event] of initial.events.entries()) {
    await transaction
      .insertInto('encounter_events')
      .values({
        encounter_id: encounterId,
        revision: 0,
        ordinal,
        event_id: `${encounterId}:0:${ordinal}`,
        event,
      })
      .execute();
  }
  if (attempt.admission)
    await transaction
      .updateTable('encounter_admissions')
      .set({ is_current: false })
      .where('encounter_id', '=', attempt.admission.encounter_id)
      .execute();
  await transaction
    .insertInto('encounter_admissions')
    .values({
      encounter_id: encounterId,
      world_id: worldId,
      instance_id: profile.instanceId,
      attempt_no: attemptNo,
      is_current: true,
      binding_version: 2,
      binding,
      terminal_revision: null,
      effects_source_id: null,
      effects_applied_at: null,
    })
    .execute();
  if (!actsByRules) {
    if (!accountId) throw new TypeError('FIRST HUNT opening activation is not participant-owned');
    const timeoutCommandId = firstHuntTimeoutCommandId(encounterId, activation.id, policyVersion);
    await transaction
      .insertInto('encounter_activation_policies')
      .values({
        encounter_id: encounterId,
        activation_id: activation.id,
        activation_epoch: 1,
        account_id: accountId,
        unit_id: activation.unitId,
        policy_version: policyVersion,
        mode: at.absent ? 'AFK' : 'HUMAN',
        started_at: now,
        deadline_at: deadlineAt!,
        campaign_tick: atTick,
        timeout_command_id: timeoutCommandId,
      })
      .execute();
  }

  for (const { state } of entrants)
    await persistFirstHuntBinding(transaction, {
      previous: state,
      next: begun.get(state.economy.lifecycle.companyId)!,
      encounterId,
      bindingId,
    });
  return encounterId;
}

export function firstHuntTimeoutCommandId(
  encounterId: string,
  activationId: string,
  policyVersion: string,
): string {
  return `timeout-${createHash('sha256')
    .update(
      JSON.stringify([
        'warwrit:first-hunt:timeout-command:v1',
        encounterId,
        activationId,
        policyVersion,
      ]),
      'utf8',
    )
    .digest('hex')}`;
}

function firstHuntWeaponId(value: string): combat.BattleSetupV2['units'][number]['weaponId'] {
  switch (value) {
    case 'bow':
    case 'great-weapon':
    case 'raider':
    case 'sword-shield':
      return value;
    default:
      throw new TypeError('FIRST HUNT hostile weapon is outside the V2 combat profile');
  }
}

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
