import * as combat from '@warwrit/game-core';
import type {
  EncounterActiveDto,
  EncounterControlGrantDto,
  EncounterEventLogDto,
  EncounterPublicProjectionDto,
  EncounterTechniqueDto,
} from '@warwrit/protocol';
import {
  ENCOUNTER_EVENT_LOG_LIMIT,
  ENCOUNTER_EVENT_LOG_TYPES,
  isEncounterId,
} from '@warwrit/protocol';
import { sql, type Kysely, type Transaction } from 'kysely';

import { projectBattleEvent } from '../battle-event.js';
import { projectBattleMotion } from '../battle-motion.js';
import { loadCompanyAggregate } from '../company/repository.js';
import type { DatabaseSchema } from '../db/database.js';
import { readVerifiedEncounterEvents, type EncounterStoredRow } from './executor.js';

interface OwnedCompany {
  readonly worldId: string;
  readonly companyId: string;
}

export class InconsistentActiveEncounterError extends Error {
  constructor() {
    super('Owned active encounter binding is inconsistent');
  }
}

export interface EncounterAccess {
  readonly projection: EncounterPublicProjectionDto;
  readonly controlGrant: EncounterControlGrantDto;
}

interface ParticipantRow {
  readonly account_id: string;
  readonly side_id: string;
  readonly unit_ids: unknown;
  readonly admission_source: 'fixture' | 'company_binding';
  readonly afk?: boolean;
  readonly resume_requested_after_epoch?: number | null;
}

interface BoundParticipant {
  readonly companyId: string;
  readonly sideId: string;
  readonly unitIds: readonly string[];
}

/** Fighters found alive after they fell, by unit, each with the injury they keep if any. */
type FoundAlive = ReadonlyMap<string, string | undefined>;

/**
 * Settlement stores the injury with the battle's own source. Until it runs, the same rule names
 * the injury from the conditions the fighter brought into the battle.
 */
function foundAlive(
  encounter: EncounterStoredRow,
  roots: readonly combat.CompanyCombatAggregateState[],
): FoundAlive {
  const state = encounter.state as combat.BattleState;
  const sourceEventId = `encounter:${encounter.id}:terminal`;
  const found = new Map<string, string | undefined>();
  for (const { economy, encounter: application } of roots) {
    const conditionsOf = (characterId: string) =>
      (economy.physical?.conditions ?? []).filter((entry) => entry.characterId === characterId);
    const binding = application.active?.binding;
    if (binding?.setup.battleId === encounter.id) {
      for (const { companyId, unitId, projection } of binding.participants)
        if (companyId === economy.lifecycle.companyId && combat.survivesFall(state, unitId))
          found.set(
            unitId,
            combat.permanentInjury(
              encounter.id,
              unitId,
              conditionsOf(projection.characterId).map((entry) => entry.definitionId),
            ),
          );
      continue;
    }
    // Battles settled before survival existed keep their dead.
    const settled = application.completed.find(
      (entry) => entry.terminalSourceEventId === sourceEventId,
    );
    for (const { status, unitId, characterId } of settled?.dispositions ?? [])
      if (status === 'PRESENT' && combat.survivesFall(state, unitId))
        found.set(
          unitId,
          conditionsOf(characterId).find((entry) => entry.sourceEventId === sourceEventId)
            ?.definitionId,
        );
  }
  return found;
}

export function toEncounterPublicProjection(
  encounter: EncounterStoredRow,
  events: readonly combat.CombatEvent[] = [],
  survivors: FoundAlive = new Map(),
): EncounterPublicProjectionDto {
  const activation = encounter.state.activation;
  const state = encounter.state as combat.BattleState;
  const tactical =
    state.rulesetId === combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
    state.rulesetId === combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID ||
    combat.isBattleSetupV3Ruleset(state.rulesetId);
  const nextRound = tactical ? combat.previewCombatInitiative(state) : undefined;
  const nextRoundInitiative = nextRound
    ? { round: nextRound.round, unitIds: [...nextRound.unitIds] }
    : undefined;
  const visible = new Set(state.units.map(({ id }) => id));
  const motion = projectBattleMotion(encounter.revision, events, visible);
  return {
    version: 1,
    encounterId: encounter.id,
    ...(encounter.admission_light ? { admissionLight: encounter.admission_light } : {}),
    ...(motion.length ? { motion } : {}),
    ...(events.length ? { eventLog: projectEventLog(events, visible) } : {}),
    revision: encounter.revision,
    status: encounter.status,
    round: encounter.state.round,
    activationId: activation?.id ?? null,
    actorUnitId: activation?.unitId ?? null,
    initiativeOrder: state.initiativeOrder,
    turnIndex: state.turnIndex,
    ...(nextRoundInitiative ? { nextRoundInitiative } : {}),
    deadlineAt: encounter.deadline_at?.toISOString() ?? null,
    ...(state.parties === undefined
      ? {}
      : {
          sides: state.sides.map((side) => ({
            id: side.id,
            retreatHexes: side.retreatHexes.map(({ q, r }) => ({ q, r })),
          })),
          parties: state.parties.map(({ id, sideId, kind }) => ({ id, sideId, kind })),
        }),
    map: {
      hexes: encounter.setup.map.hexes.toSorted(combat.compareHex).map(({ q, r }) => ({ q, r })),
      blocked: encounter.setup.map.blocked
        .toSorted(combat.compareHex)
        .map(({ q, r }) => ({ q, r })),
      ...(encounter.setup.map.tiles === undefined
        ? {}
        : {
            tiles: encounter.setup.map.tiles.toSorted(combat.compareHex).map((tile) => ({
              q: tile.q,
              r: tile.r,
              height: tile.height,
              terrain: tile.terrain,
            })),
          }),
    },
    ...(state.outcome === undefined
      ? { outcome: null }
      : {
          outcome: {
            reason: state.outcome.reason,
            winnerSideId: state.outcome.winnerSideId ?? null,
          },
        }),
    units: encounter.state.units.map((unit) => {
      combat.invariant(
        encounter.state.rulesetId === combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
          encounter.state.rulesetId === combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID ||
          combat.isBattleSetupV3Ruleset(encounter.state.rulesetId) ||
          unit.status !== 'surrendered',
        'Sprite prototype status cannot enter a V1 encounter projection',
      );
      const reach = tactical ? combat.previewCombatWeaponReach(state, unit.id) : undefined;
      const injuryId = survivors.get(unit.id);
      const weaponReach = reach
        ? {
            minimumRange: reach.minimumRange,
            maximumRange: reach.maximumRange,
            cells: reach.cells.map(({ q, r }) => ({ q, r })),
          }
        : undefined;
      return {
        id: unit.id,
        sideId: unit.sideId,
        ...(unit.partyId === undefined ? {} : { partyId: unit.partyId }),
        ...(!combat.canTakeCombatActivation(unit, state.rulesetId) && unit.status === 'active'
          ? { incapacitated: true }
          : {}),
        q: unit.position.q,
        r: unit.position.r,
        health: unit.health,
        maximumHealth: unit.attributes.health,
        weaponId: unit.weaponId,
        armor: unit.armor,
        stamina: unit.stamina,
        morale: unit.morale,
        guarding: unit.guarding,
        ...(tactical
          ? {
              panicking: combat.isCombatPanicked(state, unit),
              threat: unit.threat
                ? {
                    targetId: unit.threat.targetId,
                    damage: unit.threat.damage,
                    responseReceived: unit.threat.responseReceived,
                  }
                : null,
              ...(weaponReach ? { weaponReach } : {}),
            }
          : {}),
        status: unit.status,
        ...(survivors.has(unit.id) ? { survived: true } : {}),
        ...(injuryId === undefined ? {} : { injuryId }),
        ...(unit.feasts && { feasts: unit.feasts }),
        ...(unit.eaten && { eaten: true }),
        ...(unit.exposed && { exposed: true }),
      };
    }),
  };
}

const eventLogTypes = new Set<string>(ENCOUNTER_EVENT_LOG_TYPES);

function projectEventLog(
  events: readonly combat.CombatEvent[],
  visible: ReadonlySet<string>,
): EncounterEventLogDto {
  const recent: EncounterEventLogDto['events'][number][] = [];
  let count = 0;
  let revision = -1;
  let ordinal = -1;
  for (const event of events) {
    ordinal = event.revision === revision ? ordinal + 1 : 0;
    revision = event.revision;
    if (!eventLogTypes.has(event.type)) continue;
    const entry = projectBattleEvent(event, ordinal);
    if (
      (entry.unitId !== null && !visible.has(entry.unitId)) ||
      (entry.targetId !== null && !visible.has(entry.targetId))
    )
      continue;
    if (recent.length === ENCOUNTER_EVENT_LOG_LIMIT) recent.shift();
    recent.push(entry);
    count++;
  }
  return { events: recent, omittedEventPrefix: count - recent.length };
}

export function toEncounterControlGrant(
  encounter: EncounterStoredRow,
  participant: Pick<ParticipantRow, 'unit_ids' | 'afk' | 'resume_requested_after_epoch'>,
): EncounterControlGrantDto | undefined {
  if (
    !Array.isArray(participant.unit_ids) ||
    participant.unit_ids.length === 0 ||
    !participant.unit_ids.every((unitId) => typeof unitId === 'string') ||
    new Set(participant.unit_ids).size !== participant.unit_ids.length ||
    (participant.afk !== undefined && typeof participant.afk !== 'boolean') ||
    (participant.resume_requested_after_epoch !== undefined &&
      participant.resume_requested_after_epoch !== null &&
      (!Number.isSafeInteger(participant.resume_requested_after_epoch) ||
        participant.resume_requested_after_epoch < 0))
  )
    return undefined;
  return {
    version: 1,
    encounterId: encounter.id,
    revision: encounter.revision,
    controllableUnitIds: [...participant.unit_ids],
    ...actorActions(encounter, participant.unit_ids),
    ...tacticalPreview(encounter, participant.unit_ids),
    ...(typeof participant.afk === 'boolean' ? { selfAfk: participant.afk } : {}),
    ...(participant.resume_requested_after_epoch === null ||
    Number.isSafeInteger(participant.resume_requested_after_epoch)
      ? { resumeRequestedAfterEpoch: participant.resume_requested_after_epoch }
      : {}),
  };
}

function actorActions(
  encounter: EncounterStoredRow,
  ownedIds: readonly string[],
): Pick<EncounterControlGrantDto, 'actorActions'> {
  const state = encounter.state as combat.BattleState;
  const actor = state.units.find((unit) => unit.id === state.activation?.unitId);
  if (
    (state.rulesetId !== combat.M1_DOMAIN_BRIDGE_V3_RULESET_ID &&
      state.rulesetId !== combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID &&
      state.rulesetId !== combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID &&
      !combat.isBattleSetupV3Ruleset(state.rulesetId)) ||
    !state.activation ||
    !actor?.capabilities ||
    !ownedIds.includes(actor.id)
  )
    return {};
  const capabilities = actor.capabilities;
  const { defend } = combat.combatRules(state.rulesetId);
  const canPayDefense =
    state.activation.remainingActionPoints >= defend.actionPointCost &&
    actor.stamina >= defend.staminaCost;
  return {
    actorActions: {
      activationId: state.activation.id,
      actorId: actor.id,
      permittedIntents: [
        ...(['move', 'attack', 'defend', 'wait', 'retreat'] as const).filter(
          (intent) =>
            intent === 'wait' ||
            (capabilities[intent] &&
              (intent !== 'defend' || canPayDefense) &&
              (!combat.isCombatPanicked(state, actor) || intent === 'retreat')),
        ),
        ...(state.rulesetId === combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID ||
        state.rulesetId === combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID ||
        combat.isBattleSetupV3Ruleset(state.rulesetId)
          ? [
              'autoplay' as const,
              ...(combat.getCombatSkills(state).length && !combat.isCombatPanicked(state, actor)
                ? ['use-skill' as const]
                : []),
              ...(combat.isCombatPanicked(state, actor) &&
              combat.combatActionAllowed(state, actor, 'flee')
                ? ['flee' as const]
                : []),
              ...(combat.canCombatSurrender(state, actor) ? ['surrender' as const] : []),
            ]
          : []),
      ],
    },
  };
}

/** Each known order quotes its own cost and targets, or its own reason to be refused. */
function techniquePreviews(
  state: combat.BattleState,
  actor: combat.CombatUnitState,
  activation: NonNullable<combat.BattleState['activation']>,
): readonly EncounterTechniqueDto[] {
  const previews = combat.previewCombatSkills(state);
  return combat.getCombatSkills(state).map(({ skillId, actionPointCost, staminaCost }) => {
    const rows = previews.filter((row) => row.skillId === skillId);
    const targets = rows
      .filter((row) => row.legal)
      .map(({ targetId, hitChance, moraleGain }) => ({
        targetId,
        ...(hitChance !== undefined && { hitChance }),
        ...(moraleGain !== undefined && { moraleGain }),
      }));
    const refusal = targets.length
      ? undefined
      : actor.shieldBraceRank !== undefined && skillId === 'shield-brace'
        ? 'ALREADY_ACTIVE'
        : actionPointCost > activation.remainingActionPoints
          ? 'ACTION_POINTS'
          : staminaCost > actor.stamina
            ? 'STAMINA'
            : rows.some((row) => row.reason === 'BLOCKED_LINE_OF_SIGHT')
              ? 'BLOCKED_LINE'
              : 'NO_TARGET';
    return { skillId, actionPointCost, staminaCost, ...(refusal && { refusal }), targets };
  });
}

function tacticalPreview(
  encounter: EncounterStoredRow,
  ownedIds: readonly string[],
): Pick<EncounterControlGrantDto, 'tactical'> {
  const state = encounter.state;
  const activation = state.activation;
  const actor = state.units.find((unit) => unit.id === activation?.unitId);
  if (
    (state.rulesetId !== combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID &&
      state.rulesetId !== combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID &&
      !combat.isBattleSetupV3Ruleset(state.rulesetId)) ||
    !activation ||
    !actor ||
    !ownedIds.includes(actor.id)
  )
    return {};
  // Escape uses pathfinding internally. Those steps are not selectable orders.
  const panicking = combat.isCombatPanicked(state, actor);
  const fleeBlocked =
    panicking &&
    combat.combatActionAllowed(state, actor, 'flee') &&
    combat.findCombatEscapePlan(state, actor, false) === undefined;
  const techniques = panicking ? [] : techniquePreviews(state, actor, activation);
  const rules = combat.combatRules(state.rulesetId);
  const weapon = combat.ordinaryCombatAttackFailure(state, actor)
    ? undefined
    : combat.unitWeapon(rules, actor);
  return {
    tactical: {
      ...(!panicking &&
        combat.combatActionAllowed(state, actor, 'defend') && {
          defendCost: {
            actionPointCost: rules.defend.actionPointCost,
            staminaCost: rules.defend.staminaCost,
          },
        }),
      ...(weapon && {
        ordinaryAttackCost: {
          actionPointCost: weapon.actionPointCost,
          staminaCost: weapon.staminaCost,
        },
      }),
      ...(fleeBlocked ? { fleeBlocked: true as const } : {}),
      ...(techniques.length > 0 && { techniques }),
      activationId: activation.id,
      actorId: actor.id,
      actionPoints: activation.remainingActionPoints,
      stamina: actor.stamina,
      retreatHexes: (state.sides.find((side) => side.id === actor.sideId)?.retreatHexes ?? [])
        .toSorted(combat.compareHex)
        .map(({ q, r }) => ({ q, r })),
      moves: (panicking ? [] : combat.previewCombatMovementAttacks(state)).map((move) => ({
        to: move.to,
        path: move.path,
        actionPointCost: move.actionPointCost,
        staminaCost: move.staminaCost,
        attackAffordableAfter: move.attackAffordableAfter,
        ...(move.attackTargetIdsAfter && { attackTargetIdsAfter: move.attackTargetIdsAfter }),
        fireDamage: move.fireDamage,
        reactionCount: move.reactions?.length ?? 0,
        ...(move.reactions?.length && { reactions: move.reactions }),
      })),
      attacks: panicking ? [] : combat.previewCombatAttacks(state),
    },
  };
}

function bindingParticipants(
  binding: combat.FrozenEncounterBinding,
): readonly BoundParticipant[] | undefined {
  const byCompany = new Map<string, { sideId: string; unitIds: string[] }>();
  const seenUnits = new Set<string>();
  for (const participant of binding.participants) {
    if (seenUnits.has(participant.unitId)) return undefined;
    seenUnits.add(participant.unitId);
    const existing = byCompany.get(participant.companyId);
    if (existing !== undefined && existing.sideId !== participant.sideId) return undefined;
    const group = existing ?? { sideId: participant.sideId, unitIds: [] };
    group.unitIds.push(participant.unitId);
    byCompany.set(participant.companyId, group);
  }
  return [...byCompany.entries()].map(([companyId, group]) => ({
    companyId,
    sideId: group.sideId,
    unitIds: group.unitIds,
  }));
}

function sameBinding(
  state: combat.CompanyCombatAggregateState,
  binding: combat.FrozenEncounterBinding,
): boolean {
  const active = state.encounter.active;
  return (
    active !== null &&
    active.bindingDigest === combat.canonicalJson(binding) &&
    combat.canonicalJson(active.binding) === combat.canonicalJson(binding)
  );
}

async function encounterRow(
  transaction: Transaction<DatabaseSchema>,
  encounterId: string,
): Promise<EncounterStoredRow | undefined> {
  const result = await sql<EncounterStoredRow>`
    select id, admission_light, schema_version, setup, state, revision, status,
      activation_id, activation_epoch, deadline_at, ai_wake_at
    from encounters where id = ${encounterId}
  `.execute(transaction);
  return result.rows[0];
}

async function ownedCompany(
  transaction: Transaction<DatabaseSchema>,
  accountId: string,
): Promise<OwnedCompany | undefined> {
  const rows = await transaction
    .selectFrom('company_account_owners')
    .select(['world_id', 'company_id'])
    .where('account_id', '=', accountId)
    .execute();
  if (rows.length > 1) throw new InconsistentActiveEncounterError();
  const row = rows[0];
  return row === undefined ? undefined : { worldId: row.world_id, companyId: row.company_id };
}

async function fixtureAccess(
  transaction: Transaction<DatabaseSchema>,
  encounter: EncounterStoredRow,
  participant: ParticipantRow,
): Promise<EncounterAccess | undefined> {
  if (
    participant.admission_source !== 'fixture' ||
    typeof participant.side_id !== 'string' ||
    !Array.isArray(participant.unit_ids) ||
    participant.unit_ids.length === 0 ||
    !participant.unit_ids.every(
      (unitId) =>
        typeof unitId === 'string' &&
        encounter.setup.units.some(
          (unit) => unit.id === unitId && unit.sideId === participant.side_id,
        ),
    ) ||
    new Set(participant.unit_ids).size !== participant.unit_ids.length
  )
    return undefined;
  const events = await readVerifiedEncounterEvents(transaction, encounter);
  if (events === false) return undefined;
  const grant = toEncounterControlGrant(encounter, participant);
  return grant === undefined
    ? undefined
    : { projection: toEncounterPublicProjection(encounter, events), controlGrant: grant };
}

async function companyBindingAccess(
  transaction: Transaction<DatabaseSchema>,
  encounter: EncounterStoredRow,
  accountId: string,
  companyId: string,
  binding: combat.FrozenEncounterBinding,
): Promise<EncounterAccess | undefined> {
  if (
    encounter.schema_version !== binding.setup.schemaVersion ||
    encounter.setup.schemaVersion !== binding.setup.schemaVersion ||
    encounter.id !== binding.setup.battleId ||
    combat.canonicalJson(encounter.setup) !== combat.canonicalJson(binding.setup)
  )
    return undefined;

  const expectedParticipants = bindingParticipants(binding);
  if (
    expectedParticipants === undefined ||
    !expectedParticipants.some((entry) => entry.companyId === companyId)
  )
    return undefined;

  const events = await readVerifiedEncounterEvents(transaction, encounter);
  if (events === false) return undefined;

  const storedResult = await sql<ParticipantRow>`
    select account_id, side_id, unit_ids, admission_source, afk,
      resume_requested_after_epoch
    from encounter_participants where encounter_id = ${encounter.id}
    order by account_id asc
  `.execute(transaction);
  const storedByAccount = new Map(storedResult.rows.map((row) => [row.account_id, row]));
  const owners = await transaction
    .selectFrom('company_account_owners')
    .select(['account_id', 'company_id'])
    .where('world_id', '=', binding.worldId)
    .where(
      'company_id',
      'in',
      expectedParticipants.map((entry) => entry.companyId),
    )
    .execute();
  if (
    owners.length !== expectedParticipants.length ||
    storedResult.rows.length !== expectedParticipants.length
  )
    return undefined;

  let requestedGrant: EncounterControlGrantDto | undefined;
  const roots: combat.CompanyCombatAggregateState[] = [];
  const participantAccounts = new Set<string>();
  for (const expected of expectedParticipants) {
    const owner = owners.find((entry) => entry.company_id === expected.companyId);
    if (owner === undefined || participantAccounts.has(owner.account_id)) return undefined;
    participantAccounts.add(owner.account_id);
    const stored = storedByAccount.get(owner.account_id);
    if (
      stored === undefined ||
      stored.admission_source !== 'company_binding' ||
      stored.side_id !== expected.sideId ||
      combat.canonicalJson(stored.unit_ids) !== combat.canonicalJson(expected.unitIds)
    )
      return undefined;

    let root: combat.CompanyCombatAggregateState | undefined;
    try {
      root = await loadCompanyAggregate(transaction, binding.worldId, expected.companyId);
    } catch {
      return undefined;
    }
    if (root === undefined || !sameBinding(root, binding)) return undefined;
    roots.push(root);

    if (owner.account_id === accountId && expected.companyId === companyId) {
      requestedGrant = toEncounterControlGrant(encounter, stored);
    }
  }
  if (requestedGrant === undefined) return undefined;
  return {
    projection: toEncounterPublicProjection(encounter, events, foundAlive(encounter, roots)),
    controlGrant: requestedGrant,
  };
}

async function accessInTransaction(
  transaction: Transaction<DatabaseSchema>,
  accountId: string,
  encounterId: string,
  fixtureAdmission: boolean,
): Promise<EncounterAccess | undefined> {
  const encounter = await encounterRow(transaction, encounterId);
  if (encounter === undefined) return undefined;
  const participantResult = await sql<ParticipantRow>`
    select account_id, side_id, unit_ids, admission_source, afk,
      resume_requested_after_epoch
    from encounter_participants
    where encounter_id = ${encounterId} and account_id = ${accountId}
  `.execute(transaction);
  const participant = participantResult.rows[0];
  if (participant === undefined) return undefined;
  if (participant.admission_source === 'fixture') {
    return fixtureAdmission ? fixtureAccess(transaction, encounter, participant) : undefined;
  }

  let owner: OwnedCompany | undefined;
  try {
    owner = await ownedCompany(transaction, accountId);
  } catch {
    return undefined;
  }
  if (owner === undefined) return undefined;
  let root: combat.CompanyCombatAggregateState | undefined;
  try {
    root = await loadCompanyAggregate(transaction, owner.worldId, owner.companyId);
  } catch {
    return undefined;
  }
  const active = root?.encounter.active;
  if (
    root === undefined ||
    active == null ||
    active.binding.worldId !== owner.worldId ||
    active.binding.setup.battleId !== encounterId
  )
    return undefined;
  try {
    return await companyBindingAccess(
      transaction,
      encounter,
      accountId,
      owner.companyId,
      active.binding,
    );
  } catch {
    return undefined;
  }
}

export function readEncounterAccess(
  database: Kysely<DatabaseSchema>,
  accountId: string,
  encounterId: string,
  fixtureAdmission = false,
): Promise<EncounterAccess | undefined> {
  return database
    .transaction()
    .setIsolationLevel('repeatable read')
    .execute((transaction) =>
      accessInTransaction(transaction, accountId, encounterId, fixtureAdmission),
    );
}

/** A settled participant can still receive the public outcome after its live binding is released. */
export function readEncounterProjection(
  database: Kysely<DatabaseSchema>,
  accountId: string,
  encounterId: string,
  fixtureAdmission = false,
): Promise<EncounterPublicProjectionDto | undefined> {
  return database
    .transaction()
    .setIsolationLevel('repeatable read')
    .execute(async (transaction) => {
      const access = await accessInTransaction(
        transaction,
        accountId,
        encounterId,
        fixtureAdmission,
      );
      if (access) return access.projection;

      const encounter = await encounterRow(transaction, encounterId);
      if (encounter?.status !== 'resolved') return undefined;
      const participants = await transaction
        .selectFrom('encounter_participants')
        .select('account_id')
        .where('encounter_id', '=', encounterId)
        .where('admission_source', '=', 'company_binding')
        .orderBy('account_id')
        .execute();
      if (!participants.some((entry) => entry.account_id === accountId)) return undefined;

      // Every client of the room must receive the same outcome, so each company is read.
      const roots = new Map<string, combat.CompanyCombatAggregateState>();
      for (const { account_id: participantId } of participants)
        try {
          const owner = await ownedCompany(transaction, participantId);
          const root =
            owner && (await loadCompanyAggregate(transaction, owner.worldId, owner.companyId));
          if (root) roots.set(participantId, root);
        } catch {
          // An unreadable partner must not hide the caller's own result.
        }
      const completed = roots
        .get(accountId)
        ?.encounter.completed.some(
          (entry) =>
            entry.terminalRevision === encounter.revision &&
            entry.terminalSourceEventId === `encounter:${encounterId}:terminal`,
        );
      if (!completed) return undefined;
      const events = await readVerifiedEncounterEvents(transaction, encounter);
      return events === false
        ? undefined
        : toEncounterPublicProjection(
            encounter,
            events,
            foundAlive(encounter, [...roots.values()]),
          );
    });
}

export function readActiveEncounter(
  database: Kysely<DatabaseSchema>,
  accountId: string,
): Promise<EncounterActiveDto> {
  return database
    .transaction()
    .setIsolationLevel('repeatable read')
    .execute(async (transaction) => {
      let owner: OwnedCompany | undefined;
      try {
        owner = await ownedCompany(transaction, accountId);
      } catch {
        throw new InconsistentActiveEncounterError();
      }
      if (owner === undefined) return { version: 1, encounterId: null };

      let root: combat.CompanyCombatAggregateState | undefined;
      try {
        root = await loadCompanyAggregate(transaction, owner.worldId, owner.companyId);
      } catch {
        throw new InconsistentActiveEncounterError();
      }
      if (root === undefined) throw new InconsistentActiveEncounterError();
      const active = root.encounter.active;
      if (active === null) return { version: 1, encounterId: null };
      const encounterId = active.binding.setup.battleId;
      if (!isEncounterId(encounterId)) throw new InconsistentActiveEncounterError();
      const encounter = await encounterRow(transaction, encounterId);
      let access: EncounterAccess | undefined;
      try {
        access =
          encounter === undefined
            ? undefined
            : await companyBindingAccess(
                transaction,
                encounter,
                accountId,
                owner.companyId,
                active.binding,
              );
      } catch {
        access = undefined;
      }
      if (access === undefined) throw new InconsistentActiveEncounterError();
      return { version: 1, encounterId };
    });
}
