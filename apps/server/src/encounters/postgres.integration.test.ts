import { readFile } from 'node:fs/promises';
import { applyFirstHuntTerminalEffectsInTransaction } from '../contracts/executor.js';
import { createHash, randomUUID } from 'node:crypto';
import type * as nodeCrypto from 'node:crypto';
import { createServer } from 'node:net';

import * as combat from '@warwrit/game-core';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  FIRST_HUNT_COMBAT_MAP,
  FIRST_HUNT_HOSTILE_GENESIS,
  FIRST_HUNT_INSTANCE_ID,
  FIRST_HUNT_PROOF_ID,
  FIRST_HUNT_RETREAT_HEXES,
  M1_DOMAIN_BRIDGE_V2_RULESET_ID,
  battleId,
  sideId,
  startBattleV2,
  unitId,
  type BattleSetupV2,
} from '@warwrit/game-core';
import { ensureFirstHuntGenesis } from '../contracts/first-hunt-runtime.js';
import { contractOwnershipMatches } from '../contracts/routes.js';
import { Client, CloseCode, type SeatReservation } from '@colyseus/sdk';
import type {
  CompanySummaryDto,
  EncounterCommandDto,
  EncounterCommandResponse,
  EncounterControlGrantDto,
  OrdinaryContractBoardDto,
} from '@warwrit/protocol';
import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import { sql } from 'kysely';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { createDatabase, createDatabaseReadinessProbe } from '../db/database.js';
import { buildApp } from '../app.js';
import { lockIdentityAccount } from '../auth/session.js';
import { loadServerConfig } from '../config.js';
import { firstHuntTerminalReceiptIdentity, loadCompanyAggregate } from '../company/repository.js';
import { registerCompanyNicknameRoutes } from '../company/nickname-routes.js';
import {
  createOpeningAggregate,
  issueOpeningOption,
  openingOptionView,
} from '../company/opening.js';
import { createCompanyCombatAggregateFixture } from '@warwrit/testkit';
import {
  createFixtureEncounter,
  executeEncounterCommand,
  executeEncounterAiWake,
  executeEncounterTimeout,
  listDueEncounterAiWakes,
  listDueEncounterTimeouts,
  requestEncounterResume,
  verifyEncounterReplay,
  prepareCompanyTerminalEvidence,
} from './executor.js';
import { readEncounterAccess, readEncounterProjection } from './access.js';
import { firstHuntTimeoutCommandId } from './hunt-battle.js';
import { startEncounterAiWorker } from './ai-worker.js';
import { applyPendingFirstHuntTerminalEffects } from './effects.js';
import { EncounterRoomState } from './room-state.js';

const connectionString = process.env['WARWRIT_ENCOUNTER_DATABASE_URL'];

/** Whether a fallen fighter lives depends on the encounter ID, so a test may ask for a fitting one. */
const encounterIds = vi.hoisted(() => ({ accept: (_id: string): boolean => true }));
vi.mock('node:crypto', async (importOriginal) => {
  const crypto = await importOriginal<typeof nodeCrypto>();
  const randomUUID: typeof crypto.randomUUID = (options) => {
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const id = crypto.randomUUID(options);
      if (encounterIds.accept(id)) return id;
    }
    throw new Error('No encounter ID fits the requested survival');
  };
  return { ...crypto, randomUUID };
});
const foundAliveIn = (encounterId: string, characterId: string) =>
  combat.survivesFall(
    {
      battleId: encounterId,
      status: 'resolved',
      outcome: { winnerSideId: 'ours' },
      units: [
        { id: characterId, sideId: 'ours', health: 0, status: 'dead' },
        { id: 'companion', sideId: 'ours', health: 1, status: 'active' },
      ],
    } as unknown as combat.BattleState,
    characterId,
  );

const databases =
  connectionString === undefined
    ? []
    : [createDatabase(connectionString), createDatabase(connectionString)];
const apps: ReturnType<typeof buildApp>[] = [];

describe('contract ownership reread', () => {
  const owner = { company_id: 'company-owner', account_id: 'account-owner' };
  const helper = { company_id: 'company-helper', account_id: 'account-helper' };
  const observed = [owner, helper];

  it.each([
    { name: 'unchanged pairs in a different order', owners: [helper, owner], accepted: true },
    { name: 'a missing participant', owners: [helper], accepted: false },
    { name: 'an added participant', owners: [owner, helper, owner], accepted: false },
    {
      name: 'a reassigned participant with the same row count',
      owners: [owner, { ...helper, account_id: 'replacement-account' }],
      accepted: false,
    },
    {
      name: 'a substituted company with the same account',
      owners: [owner, { ...helper, company_id: 'replacement-company' }],
      accepted: false,
    },
  ])('$name', ({ owners, accepted }) => {
    expect(contractOwnershipMatches(observed, owners, owner.account_id, owner.company_id)).toBe(
      accepted,
    );
  });

  it('requires the caller to own its company even when every observed pair survives', () => {
    expect(contractOwnershipMatches(observed, observed, helper.account_id, owner.company_id)).toBe(
      false,
    );
    expect(contractOwnershipMatches([], [], owner.account_id, owner.company_id)).toBe(false);
  });
});

interface FirstHuntJoinActor {
  readonly accountId: string;
  readonly companyId: string;
  readonly partyId: string;
  readonly sessionToken: string;
  readonly headers: Record<string, string>;
  readonly initial: ReturnType<typeof combat.readCompanyCombatAggregateState>;
}

function createHumanEncounterSetup(encounterId: string, alliedCount = 1): BattleSetupV2 {
  const allySide = sideId('first-hunt-companies');
  const hostileSide = sideId('first-hunt-hostiles');
  const hostile = FIRST_HUNT_HOSTILE_GENESIS[0];
  if (hostile === undefined) throw new Error('FIRST HUNT hostile profile is unavailable');
  const alliedUnits = FIRST_HUNT_ALLIED_SLOTS.slice(0, alliedCount).map((position, index) => {
    const unit = unitId(`test-company-member-${index + 1}`);
    const initiative = 300 - index;
    return {
      id: unit,
      sideId: allySide,
      position,
      weaponId: 'raider' as const,
      attributes: {
        health: 100,
        armor: 100,
        stamina: 100,
        initiative,
        accuracy: 22,
        defense: 20,
        morale: 100,
      },
      initialPools: { health: 100, armor: 100, stamina: 100, morale: 100 },
    };
  });
  return {
    schemaVersion: combat.COMBAT_V2_SCHEMA_VERSION,
    battleId: battleId(encounterId),
    rulesetId: M1_DOMAIN_BRIDGE_V2_RULESET_ID,
    seed: 17,
    map: FIRST_HUNT_COMBAT_MAP,
    sides: [
      { id: allySide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied },
      { id: hostileSide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.hostile },
    ],
    units: [
      ...alliedUnits,
      {
        id: unitId(hostile.entityId),
        sideId: hostileSide,
        position: hostile.position,
        weaponId: hostile.weaponId as BattleSetupV2['units'][number]['weaponId'],
        attributes: { ...hostile.attributes, initiative: 100 },
        initialPools: hostile.initialPools,
      },
    ],
  };
}

function createWorldHostileSetup(encounterId: string): BattleSetupV2 {
  const allySide = sideId('first-hunt-companies');
  const hostileSide = sideId('first-hunt-hostiles');
  const alliedPosition = FIRST_HUNT_ALLIED_SLOTS[0];
  if (alliedPosition === undefined) throw new Error('FIRST HUNT allied slot is unavailable');
  return {
    schemaVersion: combat.COMBAT_V2_SCHEMA_VERSION,
    battleId: battleId(encounterId),
    rulesetId: M1_DOMAIN_BRIDGE_V2_RULESET_ID,
    seed: 17,
    map: FIRST_HUNT_COMBAT_MAP,
    sides: [
      { id: allySide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied },
      { id: hostileSide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.hostile },
    ],
    units: [
      {
        id: unitId('test-company-member'),
        sideId: allySide,
        position: alliedPosition,
        weaponId: 'raider' as const,
        attributes: {
          health: 100,
          armor: 100,
          stamina: 100,
          initiative: 1,
          accuracy: 22,
          defense: 20,
          morale: 100,
        },
        initialPools: { health: 100, armor: 100, stamina: 100, morale: 100 },
      },
      ...FIRST_HUNT_HOSTILE_GENESIS.map((hostile) => ({
        id: unitId(hostile.entityId),
        sideId: hostileSide,
        position: hostile.position,
        weaponId: hostile.weaponId as BattleSetupV2['units'][number]['weaponId'],
        attributes: hostile.attributes,
        initialPools: hostile.initialPools,
      })),
    ],
  };
}

function makeFirstHuntJoinActor(
  worldId: string,
  mixed = false,
  overloadedPartySupply = false,
  carriedPartyRations?: number,
  createId: () => string = randomUUID,
): FirstHuntJoinActor {
  const accountId = createId();
  const companyId = createId();
  const partyId = createId();
  const sessionToken = createId();
  // The aggregate stress fixture gives leaders 10,000 HP. With the battle
  // health cap even an untouched winner would earn a near-death nickname.
  const base = createCompanyCombatAggregateFixture(false, combat.PHYSICAL_RULES.baseHealth).state;
  const lifecycle = base.economy.lifecycle;
  const basePartyId = lifecycle.parties[0]?.partyId;
  if (basePartyId === undefined) throw new Error('FIRST HUNT join fixture party is missing');
  const members = lifecycle.characters
    .filter((character) => character.presence.fieldPartyId !== null)
    .map((character) => character.identity.characterId);
  const memberIds = members.map(() => createId());
  const replacements = new Map<string, string>([
    [lifecycle.worldId, worldId],
    [lifecycle.companyId, companyId],
    [basePartyId, partyId],
    ...members.map((id, index) => [id, memberIds[index]!] as const),
    // Two companies built from one fixture must not share physical item identities.
    ...(base.economy.physical?.items ?? []).map((item) => [item.itemId, createId()] as const),
  ]);
  const remapped = JSON.parse(
    JSON.stringify(base, (_key, value: unknown) =>
      typeof value === 'string' ? (replacements.get(value) ?? value) : value,
    ),
  ) as typeof base;
  const location = {
    kind: 'AT' as const,
    siteId: 'staraya-melnitsa',
    areaId: 'staraya-melnitsa-yard',
  };
  const physical = remapped.economy.physical;
  if (!physical) throw new Error('FIRST HUNT join fixture physical state is missing');
  const moveContainer = (container: (typeof physical.containers)[number]) => ({
    ...container,
    location,
  });
  let initial = combat.readCompanyCombatAggregateState({
    ...remapped,
    economy: {
      ...remapped.economy,
      lifecycle: {
        ...remapped.economy.lifecycle,
        parties: remapped.economy.lifecycle.parties.map((party) => ({ ...party, location })),
        characters: remapped.economy.lifecycle.characters.map((character) =>
          character.presence.fieldPartyId === null
            ? character
            : { ...character, presence: { ...character.presence, location } },
        ),
      },
      physical: {
        ...physical,
        containers: physical.containers.map(moveContainer),
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: physical.knowledge.containerSnapshots.map(moveContainer),
        },
      },
    },
  });
  if (mixed) {
    const current = initial.economy;
    const memberId = memberIds[0]!;
    const criticalId = memberIds[2]!;
    const lifecycle = {
      ...current.lifecycle,
      characters: current.lifecycle.characters.map((character) => ({
        ...character,
        conditionIds:
          character.identity.characterId === criticalId
            ? ['critical-bleed']
            : character.conditionIds,
      })),
    };
    const loaded = combat.createCompanyPhysicalState(lifecycle, {
      conditionBindings: [
        {
          characterId: criticalId,
          definitionId: 'critical-bleed',
          conditionId: `existing-${criticalId}`,
          sourceEventId: 'existing-critical',
          causeId: 'existing-critical',
          onsetTick: lifecycle.campaignTick,
          deadlineTick: combat.campaignTick(String(BigInt(lifecycle.campaignTick) + 250n)),
        },
      ],
    });
    initial = combat.readCompanyCombatAggregateState({
      ...initial,
      economy: {
        ...current,
        lifecycle,
        physical: {
          ...current.physical!,
          conditions: loaded.conditions,
          items: current.physical!.items.map((item) =>
            item.equipped?.characterId === memberId &&
            item.equipped.slots.some((slot) => slot === 'MAIN_HAND' || slot === 'OFF_HAND')
              ? { ...item, equipped: null }
              : item,
          ),
        },
      },
    });
  }
  if (overloadedPartySupply || carriedPartyRations !== undefined) {
    const current = initial.economy;
    const physical = current.physical;
    if (!physical) throw new Error('FIRST HUNT join fixture physical state is missing');
    const containers = physical.containers.map((container) =>
      container.containerId === 'fixture-supply'
        ? {
            ...container,
            kind: 'PARTY_SUPPLY' as const,
            carrier: { kind: 'PARTY' as const, id: partyId },
          }
        : container,
    );
    const rationItems = physical.items.filter(
      (item) =>
        item.containerId === 'fixture-supply' &&
        item.definitionId === 'ration' &&
        item.tombstone === null,
    );
    const rationQuantities = new Map<string, number>();
    if (carriedPartyRations !== undefined) {
      const availableRations = rationItems.reduce((sum, item) => sum + item.quantity, 0);
      if (
        !Number.isSafeInteger(carriedPartyRations) ||
        carriedPartyRations <= 0 ||
        carriedPartyRations > availableRations
      )
        throw new Error('FIRST HUNT carried ration fixture quantity is invalid');
      let remaining = carriedPartyRations;
      for (const item of rationItems.toSorted((left, right) =>
        left.itemId.localeCompare(right.itemId),
      )) {
        const quantity = Math.min(item.quantity, remaining);
        rationQuantities.set(item.itemId, quantity);
        remaining -= quantity;
      }
    }
    const carryOnlyFixtureRations = (items: typeof physical.items) =>
      items.flatMap((item) => {
        const quantity = rationQuantities.get(item.itemId);
        if (quantity === undefined) return [item];
        return quantity === 0 ? [] : [{ ...item, quantity }];
      });
    initial = combat.readCompanyCombatAggregateState({
      ...initial,
      economy: {
        ...current,
        physical: {
          ...physical,
          containers,
          ...(carriedPartyRations === undefined
            ? {}
            : { items: carryOnlyFixtureRations(physical.items) }),
          knowledge: {
            ...physical.knowledge,
            containerSnapshots: physical.knowledge.containerSnapshots.map((container) =>
              container.containerId === 'fixture-supply'
                ? {
                    ...container,
                    kind: 'PARTY_SUPPLY' as const,
                    carrier: { kind: 'PARTY' as const, id: partyId },
                  }
                : container,
            ),
            ...(carriedPartyRations === undefined
              ? {}
              : { itemSnapshots: carryOnlyFixtureRations(physical.knowledge.itemSnapshots) }),
          },
        },
      },
    });
  }
  return {
    accountId,
    companyId,
    partyId,
    sessionToken,
    initial,
    headers: {
      cookie: `warwrit_session=${sessionToken}`,
      origin: 'http://127.0.0.1:3108',
      [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId,
    },
  };
}

// Generate skill/aptitude profiles through the public opening preparer. The combat
// fixture deliberately models only blades/defense/leadership, so changing its gear
// alone does not make it a valid archery-practice fixture. This is pre-admission
// fixture assembly, not an onboarding/acquisition/travel acceptance claim.
function openingBowSkills(actor: FirstHuntJoinActor) {
  const lifecycle = actor.initial.economy.lifecycle;
  const leaderId = lifecycle.company!.currentLeaderId;
  const issued = issueOpeningOption(new Date(), lifecycle.worldId, lifecycle.campaignTick);
  const evidence = {
    ...issued.evidence,
    seed: 17,
    companyId: lifecycle.companyId,
    leaderId,
    partyId: actor.partyId,
  };
  const initial = createOpeningAggregate(evidence, []).economy.lifecycle;
  const opening = openingOptionView(evidence).opening;
  const request = {
    schemaVersion: combat.COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: evidence.id,
    sourceEventId: evidence.sourceEventId,
    worldId: lifecycle.worldId,
    companyId: lifecycle.companyId,
    actorRef: { kind: 'PLAYER' as const, id: actor.accountId },
    expectedRevision: initial.knowledge.revision,
    campaignTick: initial.campaignTick,
    rulesetId: combat.COMPANY_RULESET_ID,
    type: 'CreateCompany',
    payload: {
      worldId: lifecycle.worldId,
      companyId: lifecycle.companyId,
      candidateSetId: evidence.id,
      originId: evidence.originId,
      cultureId: evidence.cultureId,
      homelandId: evidence.location.siteId,
      familyStoryId: evidence.familyStoryId,
      leaderInput: { ...opening.leaderDefaults, birthName: 'Bow fixture' },
      selectedCandidateIds: evidence.candidates
        .slice(0, 2)
        .map((candidate) => candidate.characterId),
      name: 'Bow fixture',
      bannerId: evidence.originId,
    },
  };
  const result = combat.prepareCompanyLifecycle(initial, request, {
    worldId: initial.worldId,
    companyId: initial.companyId,
    principal: request.actorRef,
    publicRevision: initial.knowledge.revision,
    canonicalRevision: initial.revision,
    atTick: initial.campaignTick,
    completeGraph: true,
    contactIds: initial.characters.map((person) => person.identity.characterId),
    facts: [evidence],
  });
  if (result.kind !== 'PREPARED') throw new Error(`Bow opening rejected: ${result.error}`);
  return lifecycle.characters.map((person) => {
    const generated = result.next.characters.find(
      (entry) => entry.identity.characterId === person.identity.characterId,
    );
    return generated && person.identity.characterId === leaderId
      ? { ...person, skills: generated.skills, aptitudeBySkill: generated.aptitudeBySkill }
      : person;
  });
}

// Lawful pre-admission fixture: retained item owners/IDs, a two-hand bow in place of
// the leader's sword, their shield stowed, and normal supplies at the wolf objective.
function bowHuntActor(
  actor: FirstHuntJoinActor,
  location = { kind: 'AT' as const, siteId: 'bereznyak', areaId: 'bereznyak-green' },
): FirstHuntJoinActor {
  const physical = actor.initial.economy.physical!;
  const loadout = (items: typeof physical.items) =>
    items.map((item) => {
      if (item.equipped?.characterId !== actor.initial.economy.lifecycle.company!.currentLeaderId)
        return item;
      if (item.definitionId === 'shield') return { ...item, equipped: null };
      return item.definitionId === 'sword'
        ? {
            ...item,
            definitionId: 'bow',
            equipped: { ...item.equipped, slots: ['MAIN_HAND', 'OFF_HAND'] as const },
          }
        : item;
    });
  const initial = combat.readCompanyCombatAggregateState({
    ...actor.initial,
    economy: {
      ...actor.initial.economy,
      lifecycle: { ...actor.initial.economy.lifecycle, characters: openingBowSkills(actor) },
      physical: {
        ...physical,
        items: loadout(physical.items),
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: loadout(physical.knowledge.itemSnapshots),
        },
      },
    },
  });
  return {
    ...actor,
    initial: relocateFirstHuntJoinCompany(initial, location),
  };
}

async function seedFirstHuntJoinScenario(
  database: (typeof databases)[number],
  mixed = false,
  worldId: string = randomUUID(),
  encountersEnabled = mixed,
  overloadedOwner = false,
  helperCarriedPartyRations?: number,
  wolfHunt = false,
  createId: () => string = randomUUID,
  bowParties = wolfHunt,
  huntInstanceId = wolfHunt ? 'ci.m1.wolf-trail.01' : 'ci.m1.raider-standard.01',
): Promise<{
  readonly worldId: string;
  readonly owner: FirstHuntJoinActor;
  readonly helper: FirstHuntJoinActor;
  readonly app: ReturnType<typeof buildApp>;
}> {
  const ownerFixture = makeFirstHuntJoinActor(worldId, mixed, overloadedOwner, undefined, createId);
  const helperFixture = makeFirstHuntJoinActor(
    worldId,
    false,
    false,
    helperCarriedPartyRations,
    createId,
  );
  const huntProfile = wolfHunt
    ? combat.HUNT_PROFILES.find((profile) => profile.instanceId === huntInstanceId)
    : undefined;
  if (wolfHunt && !huntProfile) throw new Error('Wolf hunt profile is unavailable');
  const bowLocation = wolfHunt
    ? {
        kind: 'AT' as const,
        ...huntProfile!.objectiveLocation,
      }
    : { kind: 'AT' as const, ...combat.FIRST_HUNT_ENCOUNTER_LOCATION };
  const owner = bowParties ? bowHuntActor(ownerFixture, bowLocation) : ownerFixture;
  const helper = bowParties ? bowHuntActor(helperFixture, bowLocation) : helperFixture;
  for (const [actor, subject] of [
    [owner, 'owner'],
    [helper, 'helper'],
  ] as const) {
    const lifecycle = actor.initial.economy.lifecycle;
    await database
      .insertInto('identity_accounts')
      .values({
        id: actor.accountId,
        issuer: `first-hunt-join-${actor.accountId}`,
        subject,
      })
      .execute();
    await database
      .insertInto('identity_sessions')
      .values({
        token_digest: createHash('sha256').update(actor.sessionToken).digest(),
        account_id: actor.accountId,
        expires_at: new Date(Date.now() + 60 * 60_000),
      })
      .execute();
    await database
      .insertInto('company_snapshots')
      .values({
        world_id: worldId,
        company_id: actor.companyId,
        schema_version: combat.COMPANY_SCHEMA_VERSION,
        ruleset_id: combat.COMPANY_RULESET_ID,
        catalogue_version: combat.COMPANY_CATALOGUE_VERSION,
        command_schema_version: combat.COMPANY_COMMAND_SCHEMA_VERSION,
        public_revision: lifecycle.knowledge.revision,
        canonical_revision: lifecycle.revision,
        state: actor.initial,
      })
      .execute();
    await database
      .insertInto('company_account_owners')
      .values({ world_id: worldId, company_id: actor.companyId, account_id: actor.accountId })
      .execute();
  }
  await database
    .insertInto('world_campaign_clocks')
    .values({
      world_id: worldId,
      epoch_ms: String(Date.now() - 21_600 - 1_000),
      starting_tick: owner.initial.economy.lifecycle.campaignTick,
    })
    .execute();
  await ensureFirstHuntGenesis(database, worldId);
  if (huntInstanceId !== combat.RAID_CAMP_INSTANCE_ID)
    await database
      .updateTable('contract_instances')
      .set({
        owner_company_id: owner.companyId,
        helper_company_id: helper.companyId,
        revision: '1',
      })
      .where('world_id', '=', worldId)
      .where('instance_id', '=', huntInstanceId)
      .executeTakeFirstOrThrow();
  const config = loadServerConfig({
    DATABASE_URL: connectionString,
    OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
    OIDC_CLIENT_ID: 'warwrit-local',
    OIDC_CLIENT_SECRET: 'local-only-secret',
    OIDC_REDIRECT_URI: 'http://127.0.0.1:3108/auth/callback',
    PUBLIC_ORIGIN: 'http://127.0.0.1:3108',
    HOST: '127.0.0.1',
    PORT: '3108',
  });
  const app = buildApp({
    identity: { config: config.identity!, database },
    company: { database, worldId },
    ...(encountersEnabled ? { encounters: { database } } : {}),
  });
  apps.push(app);
  return { worldId, owner, helper, app };
}

async function setFirstHuntWorldTick(
  database: (typeof databases)[number],
  worldId: string,
  tick: number,
  startingTick: string,
): Promise<void> {
  const elapsedTicks = tick - Number(startingTick);
  await database
    .updateTable('world_campaign_clocks')
    .set({ epoch_ms: String(Date.now() - elapsedTicks * 21_600 - 1_000) })
    .where('world_id', '=', worldId)
    .executeTakeFirstOrThrow();
}

function freezeCampaignClock(): () => void {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
  return () => vi.useRealTimers();
}

async function playFirstHuntToVictory(
  database: (typeof databases)[number],
  app: ReturnType<typeof buildApp>,
  encounterId: string,
  actors: readonly [FirstHuntJoinActor, FirstHuntJoinActor],
  letPanickedHostilesEscape = false,
): Promise<void> {
  for (let step = 0; step < 400; step += 1) {
    const row = await database
      .selectFrom('encounters')
      .select(['status', 'state'])
      .where('id', '=', encounterId)
      .executeTakeFirstOrThrow();
    if (row.status === 'resolved') break;
    const state = row.state as combat.BattleState;
    let advancedByAi = false;
    for (const wake of await listDueEncounterAiWakes(database, new Date(Date.now() + 60_000))) {
      if (wake.encounterId !== encounterId) continue;
      await executeEncounterAiWake(database, wake);
      advancedByAi = true;
    }
    if (advancedByAi) continue;

    const activation = state.activation;
    if (activation === null) throw new Error('active FIRST HUNT has no activation');
    let controller: FirstHuntJoinActor | undefined;
    let actorActions:
      | NonNullable<Awaited<ReturnType<typeof readEncounterAccess>>>['controlGrant']['actorActions']
      | undefined;
    for (const actor of actors) {
      const access = await readEncounterAccess(database, actor.accountId, encounterId);
      if (access?.controlGrant.actorActions?.actorId !== activation.unitId) continue;
      controller = actor;
      actorActions = access.controlGrant.actorActions;
      break;
    }
    if (!controller || !actorActions)
      throw new Error('FIRST HUNT activation has no company owner or due hostile AI wake');
    const remainingHostiles = state.units.filter(
      (unit) => unit.sideId === 'first-hunt-hostiles' && unit.status === 'active',
    );
    const proposed = combat.chooseTacticalCombatCommand(state);
    const intent =
      letPanickedHostilesEscape &&
      remainingHostiles.length > 0 &&
      remainingHostiles.every((unit) => combat.isCombatPanicked(state, unit))
        ? { type: 'wait' }
        : proposed.type === 'move'
          ? { type: 'move', to: proposed.to }
          : proposed.type === 'attack'
            ? { type: 'attack', targetId: proposed.targetId }
            : proposed.type === 'use-skill'
              ? { type: proposed.type, skillId: proposed.skillId, targetId: proposed.targetId }
              : { type: proposed.type };
    const response = await app.inject({
      method: 'POST',
      url: '/encounters/commands',
      headers: controller.headers,
      payload: {
        version: combat.isBattleSetupV3Ruleset(state.rulesetId) ? 2 : 1,
        encounterId,
        commandId: randomUUID(),
        expectedRevision: state.revision,
        activationId: actorActions.activationId,
        actorId: actorActions.actorId,
        intent,
      },
    });
    expect(
      response.statusCode,
      JSON.stringify({ actorId: actorActions.actorId, proposed, response: response.body }),
    ).toBe(200);
    expect(response.json()).toMatchObject({ status: 'accepted' });
  }

  const terminal = await database
    .selectFrom('encounters')
    .select(['status', 'state'])
    .where('id', '=', encounterId)
    .executeTakeFirstOrThrow();
  expect(terminal.status).toBe('resolved');
  expect((terminal.state as combat.BattleState).outcome).toMatchObject({
    reason: 'last-side-standing',
    winnerSideId: 'first-hunt-companies',
  });
}

function relocateFirstHuntJoinCompany(
  state: ReturnType<typeof combat.readCompanyCombatAggregateState>,
  location: { readonly kind: 'AT'; readonly siteId: string; readonly areaId: string },
) {
  const physical = state.economy.physical;
  if (!physical) throw new Error('FIRST HUNT join fixture physical state is missing');
  const moveContainer = (container: (typeof physical.containers)[number]) => ({
    ...container,
    location,
  });
  return combat.readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...state.economy.lifecycle,
        parties: state.economy.lifecycle.parties.map((party) => ({ ...party, location })),
        characters: state.economy.lifecycle.characters.map((character) =>
          character.presence.fieldPartyId === null
            ? character
            : { ...character, presence: { ...character.presence, location } },
        ),
      },
      physical: {
        ...physical,
        containers: physical.containers.map(moveContainer),
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: physical.knowledge.containerSnapshots.map(moveContainer),
        },
      },
    },
  });
}

async function cleanupFirstHuntJoinScenario(
  database: (typeof databases)[number],
  worldId: string,
  actors: readonly FirstHuntJoinActor[],
): Promise<void> {
  const admissions = await database
    .selectFrom('encounter_admissions')
    .select('encounter_id')
    .where('world_id', '=', worldId)
    .execute();
  for (const admission of admissions) {
    await database
      .deleteFrom('encounter_leadership_choices')
      .where('encounter_id', '=', admission.encounter_id)
      .execute();
    await removeEncounterFixture(database, admission.encounter_id);
  }
  await database.deleteFrom('world_hunt_states').where('world_id', '=', worldId).execute();
  await database.deleteFrom('ordinary_contract_receipts').where('world_id', '=', worldId).execute();
  await database.deleteFrom('ordinary_contracts').where('world_id', '=', worldId).execute();
  await database.deleteFrom('contract_instances').where('world_id', '=', worldId).execute();
  await database.deleteFrom('world_first_hunt_state').where('world_id', '=', worldId).execute();
  for (const actor of actors) {
    await database
      .deleteFrom('company_account_owners')
      .where('world_id', '=', worldId)
      .where('company_id', '=', actor.companyId)
      .execute();
    await database
      .deleteFrom('company_receipts')
      .where('world_id', '=', worldId)
      .where('company_id', '=', actor.companyId)
      .execute();
    await database
      .deleteFrom('company_audit_events')
      .where('world_id', '=', worldId)
      .where('company_id', '=', actor.companyId)
      .execute();
    await database
      .deleteFrom('company_snapshots')
      .where('world_id', '=', worldId)
      .where('company_id', '=', actor.companyId)
      .execute();
    await database
      .deleteFrom('identity_sessions')
      .where('account_id', '=', actor.accountId)
      .execute();
    await database.deleteFrom('identity_accounts').where('id', '=', actor.accountId).execute();
  }
  await database.deleteFrom('world_campaign_clocks').where('world_id', '=', worldId).execute();
}

async function seedCompanyEncounter(input: {
  readonly database: (typeof databases)[number];
  readonly accountId: string;
  readonly setup: BattleSetupV2;
  readonly initial: ReturnType<typeof startBattleV2>;
  readonly deadlineAt: Date | null;
  readonly policyMode?: 'HUMAN' | 'AFK';
  readonly aiWakeAt?: Date | null;
}): Promise<string> {
  const { database, accountId, setup, initial, deadlineAt } = input;
  const activation = initial.state.activation;
  if (activation === null) throw new Error('company encounter activation is unavailable');
  const worldId = randomUUID();
  await sql`
    insert into world_campaign_clocks (world_id, epoch_ms, starting_tick)
    values (${worldId}, ${String(Date.now() - 60_000)}, '0')
  `.execute(database);
  await database.transaction().execute(async (transaction) => {
    await sql`
      insert into encounters
        (id, world_id, schema_version, setup, state, revision, status,
         activation_id, activation_epoch, deadline_at, ai_wake_at)
      values
        (${String(setup.battleId)}, ${worldId}, ${setup.schemaVersion},
         ${JSON.stringify(setup)}::json, ${JSON.stringify(initial.state)}::json,
         ${initial.state.revision}, ${initial.state.status}, ${activation.id}, 1,
         ${deadlineAt}, ${input.aiWakeAt ?? null})
    `.execute(transaction);
    const unitIds = setup.units
      .filter((unit) => unit.sideId === setup.sides[0]!.id)
      .map((unit) => String(unit.id));
    await transaction
      .insertInto('encounter_participants')
      .values({
        encounter_id: String(setup.battleId),
        account_id: accountId,
        side_id: setup.sides[0]!.id,
        unit_ids: JSON.stringify(unitIds),
        admission_source: 'company_binding',
      })
      .execute();
    if (input.policyMode === 'AFK') {
      await sql`update encounter_participants set afk = true where encounter_id = ${String(setup.battleId)}
        and account_id = ${accountId}`.execute(transaction);
    }
    const hostileIds = setup.units
      .filter((unit) => unit.sideId === setup.sides[1]!.id)
      .map((unit) => String(unit.id));
    for (const hostileId of hostileIds) {
      await transaction
        .insertInto('encounter_ai_controllers')
        .values({
          encounter_id: String(setup.battleId),
          unit_id: hostileId,
          doctrine: 'aggressive',
          admission_source: 'world_hostile',
        })
        .execute();
    }
    const policyVersion =
      input.policyMode === 'AFK' ? 'first-hunt-afk-v1' : 'first-hunt-human-deadline-v1';
    const timeoutCommandId = firstHuntTimeoutCommandId(
      String(setup.battleId),
      activation.id,
      policyVersion,
    );
    if (unitIds.includes(String(activation.unitId))) {
      if (deadlineAt === null) throw new Error('company activation deadline is unavailable');
      await transaction
        .insertInto('encounter_activation_policies')
        .values({
          encounter_id: String(setup.battleId),
          activation_id: activation.id,
          activation_epoch: 1,
          account_id: accountId,
          unit_id: activation.unitId,
          policy_version: policyVersion,
          mode: input.policyMode ?? 'HUMAN',
          started_at: new Date(deadlineAt.getTime() - 30_000),
          deadline_at: deadlineAt,
          campaign_tick: '0',
          timeout_command_id: timeoutCommandId,
        })
        .execute();
    }
    for (const [ordinal, event] of initial.events.entries()) {
      await transaction
        .insertInto('encounter_events')
        .values({
          encounter_id: String(setup.battleId),
          revision: 0,
          ordinal,
          event_id: `${String(setup.battleId)}:0:${ordinal}`,
          event,
        })
        .execute();
    }
  });
  return worldId;
}

async function removeEncounterFixture(
  database: (typeof databases)[number],
  encounterId: string,
): Promise<void> {
  await database.deleteFrom('world_proof_claims').where('encounter_id', '=', encounterId).execute();
  await database.deleteFrom('encounter_receipts').where('encounter_id', '=', encounterId).execute();
  await database.deleteFrom('encounter_events').where('encounter_id', '=', encounterId).execute();
  await database.deleteFrom('encounter_commands').where('encounter_id', '=', encounterId).execute();
  await database
    .deleteFrom('encounter_activation_policies')
    .where('encounter_id', '=', encounterId)
    .execute();
  await database
    .deleteFrom('encounter_ai_controllers')
    .where('encounter_id', '=', encounterId)
    .execute();
  await database
    .deleteFrom('encounter_participants')
    .where('encounter_id', '=', encounterId)
    .execute();
  await database
    .deleteFrom('encounter_admissions')
    .where('encounter_id', '=', encounterId)
    .execute();
  await database.deleteFrom('encounters').where('id', '=', encounterId).execute();
}

async function reservePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('test listener did not bind a TCP port');
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error === undefined ? resolve() : reject(error)));
  });
  return address.port;
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await Promise.all(databases.map((database) => database.destroy()));
});

describe('persistent fixture encounters (PostgreSQL)', () => {
  it.skipIf(connectionString === undefined)(
    'proposes, witnesses, resolves and reloads nicknames from a verified terminal battle',
    async () => {
      const database = databases[0];
      if (database === undefined || connectionString === undefined)
        throw new Error('database missing');
      let fixtureId = 3000;
      const createFixtureId = () =>
        `00000000-0000-4000-8000-${String(fixtureId++).padStart(12, '0')}`;
      const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
        database,
        false,
        'world.test.nickname-terminal',
        true,
        false,
        undefined,
        true,
        createFixtureId,
      );
      const restoreClock = freezeCampaignClock();
      let reopened: ReturnType<typeof createDatabase> | undefined;
      let reloadedApp: ReturnType<typeof buildApp> | undefined;
      try {
        // Two surviving workers enter the verified battle already near death, so
        // the genuine terminal receipt can produce both resolution outcomes.
        const company = owner.initial.economy.lifecycle.company;
        const workers = owner.initial.economy.lifecycle.characters.filter(
          (character) =>
            character.presence.fieldPartyId !== null &&
            character.identity.characterId !== company?.currentLeaderId,
        );
        if (workers.length < 2) throw new Error('nickname fixture needs two bound workers');
        const woundedIds = new Set<string>(
          workers.slice(0, 2).map((entry) => String(entry.identity.characterId)),
        );
        const woundedIdStrings = new Set([...woundedIds].map(String));
        const physical = owner.initial.economy.physical;
        if (!physical) throw new Error('nickname fixture physical state is missing');
        const woundedState = combat.readCompanyCombatAggregateState({
          ...owner.initial,
          economy: {
            ...owner.initial.economy,
            physical: {
              ...physical,
              vitals: physical.vitals.map((vital) =>
                woundedIds.has(String(vital.characterId))
                  ? { ...vital, currentHealth: Math.max(1, Math.floor(vital.maximumHealth / 4)) }
                  : vital,
              ),
            },
          },
        });
        await database
          .updateTable('company_snapshots')
          .set({ state: woundedState })
          .where('world_id', '=', worldId)
          .where('company_id', '=', owner.companyId)
          .executeTakeFirstOrThrow();

        for (const actor of [owner, helper]) {
          const read = await app.inject({
            method: 'GET',
            url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
            headers: actor.headers,
          });
          const joined = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId: randomUUID(),
              expectedPublicRevision: read.json().publicRevision,
              type: 'JOIN',
              payload: { instanceId: 'ci.m1.wolf-trail.01' },
            },
          });
          expect(joined.statusCode, joined.body).toBe(200);
        }

        const { encounter_id: encounterId } = await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
        expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
        // A payout that cannot settle is reported and left pending, not thrown at every battle.
        const contractRow = () =>
          database
            .updateTable('contract_instances')
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.wolf-trail.01');
        const { terms_digest: termsDigest } = await database
          .selectFrom('contract_instances')
          .select('terms_digest')
          .where('world_id', '=', worldId)
          .where('instance_id', '=', 'ci.m1.wolf-trail.01')
          .executeTakeFirstOrThrow();
        await contractRow()
          .set({ terms_digest: Buffer.alloc(32) })
          .execute();
        const failures: string[] = [];
        const onFailure = (failedId: string) => failures.push(failedId);
        expect(
          await applyPendingFirstHuntTerminalEffects(database, 16, { onFailure }),
        ).not.toContain(encounterId);
        expect(failures).toEqual([encounterId]);
        await applyPendingFirstHuntTerminalEffects(database, 16, {
          onFailure,
          skip: [encounterId],
        });
        expect(failures).toEqual([encounterId]);
        await contractRow().set({ terms_digest: termsDigest }).execute();
        expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(encounterId);

        const verifiedTerminal = await database
          .selectFrom('encounters')
          .select(['revision', 'state'])
          .where('id', '=', encounterId)
          .executeTakeFirstOrThrow();
        const terminalState = verifiedTerminal.state as combat.BattleState;
        expect(terminalState.status).toBe('resolved');
        expect(await verifyEncounterReplay(database, encounterId)).toBe(true);

        const pendingRead = await app.inject({
          method: 'GET',
          url: '/company/nicknames',
          headers: owner.headers,
        });
        expect(pendingRead.statusCode, pendingRead.body).toBe(200);
        const initialView = pendingRead.json() as {
          pending: { proposalId: string; characterId: string }[];
          history: unknown[];
        };
        const proposals = initialView.pending.filter((entry) =>
          woundedIdStrings.has(entry.characterId),
        );
        expect(proposals.length).toBeGreaterThanOrEqual(2);
        const foreignView = await app.inject({
          method: 'GET',
          url: '/company/nicknames',
          headers: { ...owner.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: helper.companyId },
        });
        expect(foreignView.statusCode).toBe(403);

        const resolve = async (
          proposalId: string,
          accept: boolean,
          expectedPublicRevision: string,
          commandId: string,
        ) => {
          const request = {
            schemaVersion: 1,
            commandId,
            expectedPublicRevision,
            proposalId,
            accept,
          };
          const response = await app.inject({
            method: 'POST',
            url: '/company/nicknames/resolve',
            headers: owner.headers,
            payload: request,
          });
          return { request, response };
        };
        const first = proposals[0]!;
        const accepted = await resolve(
          first.proposalId,
          true,
          pendingRead.json().publicRevision,
          randomUUID(),
        );
        expect(accepted.response.statusCode, accepted.response.body).toBe(200);
        const exactRetry = await app.inject({
          method: 'POST',
          url: '/company/nicknames/resolve',
          headers: owner.headers,
          payload: accepted.request,
        });
        expect(exactRetry.statusCode, exactRetry.body).toBe(200);
        expect(exactRetry.json()).toEqual(accepted.response.json());
        const changedRetry = await app.inject({
          method: 'POST',
          url: '/company/nicknames/resolve',
          headers: owner.headers,
          payload: { ...accepted.request, accept: false },
        });
        expect(changedRetry.statusCode).toBe(409);

        const afterAccept = await app.inject({
          method: 'GET',
          url: '/company/nicknames',
          headers: owner.headers,
        });
        const second = proposals.find((entry) => entry.proposalId !== first.proposalId)!;
        const refused = await resolve(
          second.proposalId,
          false,
          afterAccept.json().publicRevision,
          randomUUID(),
        );
        expect(refused.response.statusCode, refused.response.body).toBe(200);
        const afterRefusal = await app.inject({
          method: 'GET',
          url: '/company/nicknames',
          headers: owner.headers,
        });
        expect(afterRefusal.json().pending).toHaveLength(initialView.pending.length - 2);
        expect(afterRefusal.json().history).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ proposalId: first.proposalId, resolution: 'ACCEPTED' }),
            expect.objectContaining({ proposalId: second.proposalId, resolution: 'REJECTED' }),
          ]),
        );
        expect(terminalState.revision).toBe(verifiedTerminal.revision);

        reopened = createDatabase(connectionString);
        const config = loadServerConfig({
          DATABASE_URL: connectionString,
          OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
          OIDC_CLIENT_ID: 'warwrit-local',
          OIDC_CLIENT_SECRET: 'local-only-secret',
          OIDC_REDIRECT_URI: 'http://127.0.0.1:3108/auth/callback',
          PUBLIC_ORIGIN: 'http://127.0.0.1:3108',
          HOST: '127.0.0.1',
          PORT: '3108',
        });
        reloadedApp = buildApp({ identity: { config: config.identity!, database: reopened } });
        registerCompanyNicknameRoutes(reloadedApp, { database: reopened, worldId });
        const reloaded = await reloadedApp.inject({
          method: 'GET',
          url: '/company/nicknames',
          headers: owner.headers,
        });
        expect(reloaded.statusCode, reloaded.body).toBe(200);
        expect(reloaded.json()).toEqual(afterRefusal.json());
        const persistedRoot = await reopened
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, owner.companyId));
        expect(persistedRoot?.economy.lifecycle.knowledge.nicknameHistory).toHaveLength(2);
      } finally {
        restoreClock();
        await reloadedApp?.close();
        await reopened?.destroy();
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
    60_000,
  );

  it.skipIf(connectionString === undefined)(
    'applies a lost multi-member two-company FIRST HUNT to both companies',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(database);
      try {
        for (const actor of [owner, helper]) {
          const read = await app.inject({
            method: 'GET',
            url: '/contracts/first-hunt',
            headers: actor.headers,
          });
          const joined = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId: randomUUID(),
              expectedPublicRevision: read.json().publicRevision,
              type: 'JOIN',
              payload: { instanceId: 'ci.m1.raider-standard.01' },
            },
          });
          expect(joined.statusCode, joined.body).toBe(200);
        }
        const { encounter_id: encounterId } = await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const bound = await database
          .selectFrom('encounter_participants')
          .select('unit_ids')
          .where('encounter_id', '=', encounterId)
          .execute();
        // The defects this guards appeared only with several members per company.
        expect(bound.every((row) => (row.unit_ids as string[]).length > 1)).toBe(true);

        // Every human turn times out (one wait each); the world raiders act on their own.
        // Time stays real: a due human deadline is moved to the present instead of
        // running the worker at a future instant that the AI turns would not share.
        for (let step = 0; step < 600; step += 1) {
          const row = await database
            .selectFrom('encounters')
            .select(['status', 'deadline_at', 'activation_id'])
            .where('id', '=', encounterId)
            .executeTakeFirstOrThrow();
          if (row.status === 'resolved') break;
          if (row.deadline_at !== null && row.activation_id !== null) {
            const now = new Date(Date.now() - 1);
            await database
              .updateTable('encounter_activation_policies')
              .set({ deadline_at: now })
              .where('encounter_id', '=', encounterId)
              .where('activation_id', '=', row.activation_id)
              .execute();
            await database
              .updateTable('encounters')
              .set({ deadline_at: now })
              .where('id', '=', encounterId)
              .execute();
          }
          for (const wake of await listDueEncounterAiWakes(database, new Date(Date.now() + 60_000)))
            if (wake.encounterId === encounterId) await executeEncounterAiWake(database, wake);
          for (const timeout of await listDueEncounterTimeouts(database))
            if (timeout.encounterId === encounterId)
              await executeEncounterTimeout(database, timeout);
        }
        expect(
          (
            await database
              .selectFrom('encounters')
              .select('status')
              .where('id', '=', encounterId)
              .executeTakeFirstOrThrow()
          ).status,
        ).toBe('resolved');

        let applied = await applyPendingFirstHuntTerminalEffects(database);
        if (!applied.includes(encounterId)) {
          // A company that can continue waits for its owner to name the successor.
          for (const actor of [owner, helper]) {
            const leadership = await app.inject({
              method: 'GET',
              url: `/encounters/${encounterId}/leadership`,
              headers: actor.headers,
            });
            expect(leadership.statusCode, leadership.body).toBe(200);
            const view = leadership.json();
            if (!view.required) continue;
            expect(view.candidates.length).toBeGreaterThan(0);
            const chosen = await app.inject({
              method: 'POST',
              url: `/encounters/${encounterId}/leadership`,
              headers: actor.headers,
              payload: {
                version: 1,
                candidateId: view.candidates[0].characterId,
                mode: 'PERMANENT',
              },
            });
            expect(chosen.statusCode, chosen.body).toBe(202);
          }
          applied = await applyPendingFirstHuntTerminalEffects(database);
        }
        expect(applied).toContain(encounterId);
        const admission = await database
          .selectFrom('encounter_admissions')
          .select('effects_applied_at')
          .where('encounter_id', '=', encounterId)
          .executeTakeFirstOrThrow();
        expect(admission.effects_applied_at).not.toBeNull();
        for (const actor of [owner, helper]) {
          const state = await database
            .transaction()
            .execute((transaction) => loadCompanyAggregate(transaction, worldId, actor.companyId));
          expect(state?.encounter.active).toBeNull();
        }
      } finally {
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
    120_000,
  );

  it.skipIf(connectionString === undefined)(
    'releases a bound company whose lifecycle revision stays unchanged after a FIRST HUNT victory',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      let identityIndex = 0;
      const createFixtureId = () =>
        `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`;
      const scenario = await seedFirstHuntJoinScenario(
        database,
        false,
        // This deterministic field and seed leave the helper free of wounds
        // and nickname proposals, so release must work without a revision bump.
        'first-hunt-terminal-lifecycle-equality-6',
        true,
        true,
        undefined,
        false,
        createFixtureId,
        true,
      );
      const { owner, helper, worldId, app } = scenario;
      let restoreCampaignClock: (() => void) | undefined;
      try {
        for (const actor of [owner, helper]) {
          const read = await app.inject({
            method: 'GET',
            url: '/contracts/first-hunt',
            headers: actor.headers,
          });
          const joined = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId: randomUUID(),
              expectedPublicRevision: read.json().publicRevision,
              type: 'JOIN',
              payload: { instanceId: 'ci.m1.raider-standard.01' },
            },
          });
          expect(joined.statusCode, joined.body).toBe(200);
        }
        const { encounter_id: encounterId } = await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const [clock, admission] = await Promise.all([
          database
            .selectFrom('world_campaign_clocks')
            .select(['epoch_ms', 'starting_tick'])
            .where('world_id', '=', worldId)
            .executeTakeFirstOrThrow(),
          database
            .selectFrom('encounter_admissions')
            .select('binding')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow(),
        ]);
        const admissionTick = (admission.binding as { readonly atTick?: unknown }).atTick;
        if (typeof admissionTick !== 'string')
          throw new Error('FIRST HUNT admission tick is missing');
        restoreCampaignClock = freezeCampaignClock();
        await setFirstHuntWorldTick(database, worldId, Number(admissionTick), clock.starting_tick);
        const clockAtAdmission = await database
          .selectFrom('world_campaign_clocks')
          .select(['epoch_ms', 'starting_tick'])
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        expect(
          combat.campaignTickAt(
            combat.createCampaignClock(clockAtAdmission.epoch_ms, clockAtAdmission.starting_tick),
            String(Date.now()),
          ),
        ).toBe(admissionTick);
        const revisionsBeforeTerminal = await database
          .transaction()
          .execute(async (transaction) => {
            const ownerState = await loadCompanyAggregate(transaction, worldId, owner.companyId);
            const helperState = await loadCompanyAggregate(transaction, worldId, helper.companyId);
            if (!ownerState || !helperState) throw new Error('FIRST HUNT company state is missing');
            return {
              owner: ownerState.economy.lifecycle.revision,
              helper: helperState.economy.lifecycle.revision,
            };
          });

        await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
        let applied = await applyPendingFirstHuntTerminalEffects(database);
        if (!applied.includes(encounterId)) {
          for (const actor of [owner, helper]) {
            const leadership = await app.inject({
              url: `/encounters/${encounterId}/leadership`,
              headers: actor.headers,
            });
            expect(leadership.statusCode, leadership.body).toBe(200);
            const choice = leadership.json();
            if (!choice.required) continue;
            const selected = await app.inject({
              method: 'POST',
              url: `/encounters/${encounterId}/leadership`,
              headers: actor.headers,
              payload: {
                version: 1,
                candidateId: choice.candidates[0].characterId,
                mode: 'PERMANENT',
              },
            });
            expect(selected.statusCode, selected.body).toBe(202);
          }
          applied = await applyPendingFirstHuntTerminalEffects(database);
        }
        expect(applied).toContain(encounterId);
        expect(await applyPendingFirstHuntTerminalEffects(database)).not.toContain(encounterId);

        const settled = await database.transaction().execute(async (transaction) => {
          const ownerState = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const helperState = await loadCompanyAggregate(transaction, worldId, helper.companyId);
          const admission = await transaction
            .selectFrom('encounter_admissions')
            .select('effects_applied_at')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow();
          const receipts = await transaction
            .selectFrom('company_receipts')
            .select(['company_id', 'response'])
            .where('world_id', '=', worldId)
            .where('company_id', 'in', [owner.companyId, helper.companyId])
            .execute();
          if (!ownerState || !helperState) throw new Error('FIRST HUNT company state is missing');
          return { ownerState, helperState, admission, receipts };
        });
        expect(settled.admission.effects_applied_at).not.toBeNull();
        const unchangedCompany = [
          { before: revisionsBeforeTerminal.owner, state: settled.ownerState },
          { before: revisionsBeforeTerminal.helper, state: settled.helperState },
        ].find(({ before, state }) => before === state.economy.lifecycle.revision);
        expect(unchangedCompany).toBeDefined();
        expect(unchangedCompany?.state.encounter.active).toBeNull();
        expect(unchangedCompany?.state.encounter.completed).toHaveLength(1);
        for (const actor of [owner, helper]) {
          expect(
            settled.receipts.filter(
              (receipt) =>
                receipt.company_id === actor.companyId &&
                (receipt.response as { readonly type?: string }).type === 'FIRST_HUNT_TERMINAL',
            ),
          ).toHaveLength(1);
          expect(await readEncounterAccess(database, actor.accountId, encounterId)).toBeUndefined();
          const outcome = await app.inject({
            method: 'GET',
            url: `/encounters/${encounterId}/projection`,
            headers: actor.headers,
          });
          expect(outcome.statusCode, outcome.body).toBe(200);
          expect(outcome.json()).toMatchObject({
            encounterId,
            status: 'resolved',
            outcome: { winnerSideId: 'first-hunt-companies' },
            eventLog: {
              events: expect.arrayContaining([
                expect.objectContaining({ type: 'battle.resolved' }),
              ]),
            },
          });
        }
        expect(await readEncounterProjection(database, randomUUID(), encounterId)).toBeUndefined();

        await setFirstHuntWorldTick(
          database,
          worldId,
          Number(settled.ownerState.economy.lifecycle.campaignTick),
          owner.initial.economy.lifecycle.campaignTick,
        );
        const ownerRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        const helperRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        expect(ownerRead.statusCode, ownerRead.body).toBe(200);
        expect(helperRead.statusCode, helperRead.body).toBe(200);
        const ownerPickupTargets =
          (ownerRead.json().contract?.pickupTargets as readonly { containerId: string }[]) ?? [];
        const helperPickupTargets =
          (helperRead.json().contract?.pickupTargets as readonly { containerId: string }[]) ?? [];
        expect(ownerPickupTargets.some((target) => target.containerId === 'fixture-supply')).toBe(
          false,
        );
        expect(helperPickupTargets.some((target) => target.containerId === 'fixture-supply')).toBe(
          true,
        );

        const beforeRejectedPickup = await database.transaction().execute(async (transaction) => {
          const company = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const proof = await transaction
            .selectFrom('world_proof_claims')
            .select(['ground_item', 'custodian_company_id'])
            .where('world_id', '=', worldId)
            .where('source_id', '=', `encounter:${encounterId}:terminal`)
            .executeTakeFirstOrThrow();
          if (!company) throw new Error('FIRST HUNT company state is missing');
          return { company, proof };
        });
        const rejectedPickup = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: ownerRead.json().publicRevision,
            type: 'PICKUP',
            payload: {
              instanceId: 'ci.m1.raider-standard.01',
              toContainerId: 'fixture-supply',
            },
          },
        });
        expect(rejectedPickup.statusCode, rejectedPickup.body).toBe(409);
        expect(rejectedPickup.json()).toMatchObject({ ok: false, code: 'CAPACITY' });
        const afterRejectedPickup = await database.transaction().execute(async (transaction) => {
          const company = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const proof = await transaction
            .selectFrom('world_proof_claims')
            .select(['ground_item', 'custodian_company_id'])
            .where('world_id', '=', worldId)
            .where('source_id', '=', `encounter:${encounterId}:terminal`)
            .executeTakeFirstOrThrow();
          if (!company) throw new Error('FIRST HUNT company state is missing');
          return { company, proof };
        });
        expect(afterRejectedPickup.company.economy.lifecycle.revision).toBe(
          beforeRejectedPickup.company.economy.lifecycle.revision,
        );
        expect(afterRejectedPickup.company.economy.physical).toEqual(
          beforeRejectedPickup.company.economy.physical,
        );
        expect(
          afterRejectedPickup.company.economy.physical?.items.some(
            (item) => item.itemId === FIRST_HUNT_PROOF_ID,
          ),
        ).toBe(false);
        expect(afterRejectedPickup.proof).toEqual(beforeRejectedPickup.proof);
      } finally {
        restoreCampaignClock?.();
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
    120_000,
  );

  it.skipIf(connectionString === undefined)(
    'settles carried helper food after an elapsed FIRST HUNT tick and applies terminal effects once',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      let identityIndex = 0;
      const createFixtureId = () =>
        `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`;
      const scenario = await seedFirstHuntJoinScenario(
        database,
        false,
        'first-hunt-terminal-elapsed-food',
        true,
        true,
        30,
        false,
        createFixtureId,
        true,
      );
      const { owner, helper, worldId, app } = scenario;
      let restoreCampaignClock: (() => void) | undefined;
      try {
        for (const actor of [owner, helper]) {
          const read = await app.inject({
            method: 'GET',
            url: '/contracts/first-hunt',
            headers: actor.headers,
          });
          const joined = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId: randomUUID(),
              expectedPublicRevision: read.json().publicRevision,
              type: 'JOIN',
              payload: { instanceId: 'ci.m1.raider-standard.01' },
            },
          });
          expect(joined.statusCode, joined.body).toBe(200);
        }

        const { encounter_id: encounterId } = await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const [clock, admission] = await Promise.all([
          database
            .selectFrom('world_campaign_clocks')
            .select(['epoch_ms', 'starting_tick'])
            .where('world_id', '=', worldId)
            .executeTakeFirstOrThrow(),
          database
            .selectFrom('encounter_admissions')
            .select('binding')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow(),
        ]);
        const admissionTick = (admission.binding as { readonly atTick?: unknown }).atTick;
        if (typeof admissionTick !== 'string')
          throw new Error('FIRST HUNT admission tick is missing');
        restoreCampaignClock = freezeCampaignClock();
        await setFirstHuntWorldTick(
          database,
          worldId,
          Number(admissionTick) + 1,
          clock.starting_tick,
        );
        const elapsedClock = await database
          .selectFrom('world_campaign_clocks')
          .select(['epoch_ms', 'starting_tick'])
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        expect(
          combat.campaignTickAt(
            combat.createCampaignClock(elapsedClock.epoch_ms, elapsedClock.starting_tick),
            String(Date.now()),
          ),
        ).toBe(String(BigInt(admissionTick) + 1n));

        const helperRationsBefore = helper.initial.economy
          .physical!.items.filter(
            (item) =>
              item.containerId === 'fixture-supply' &&
              item.definitionId === 'ration' &&
              item.tombstone === null,
          )
          .reduce((sum, item) => sum + item.quantity, 0);
        expect(helperRationsBefore).toBe(30);
        expect(
          helper.initial.economy.physical?.containers.find(
            (container) => container.containerId === 'fixture-supply',
          ),
        ).toMatchObject({
          kind: 'PARTY_SUPPLY',
          carrier: { kind: 'PARTY', id: helper.partyId },
        });
        const helperBeforeElapsedSettlement = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, helper.companyId));
        if (!helperBeforeElapsedSettlement)
          throw new Error('FIRST HUNT helper company state is missing before elapsed settlement');
        const helperRationsAtAdmission = helperBeforeElapsedSettlement.economy
          .physical!.items.filter(
            (item) =>
              item.containerId === 'fixture-supply' &&
              item.definitionId === 'ration' &&
              item.tombstone === null,
          )
          .reduce((sum, item) => sum + item.quantity, 0);
        const helperFoodCarryAtAdmission =
          helperBeforeElapsedSettlement.economy.physical?.foodCarry ?? [];
        const helperBoundMembershipIds = helper.initial.economy.lifecycle.memberships
          .filter((membership) => {
            const character = helper.initial.economy.lifecycle.characters.find(
              (candidate) => candidate.identity.characterId === membership.characterId,
            );
            return (
              membership.endedAt === null && character?.presence.fieldPartyId === helper.partyId
            );
          })
          .map((membership) => membership.membershipId)
          .toSorted((left, right) => left.localeCompare(right));
        expect(helperBoundMembershipIds).toHaveLength(3);
        expect(helperFoodCarryAtAdmission).toEqual(
          helperBoundMembershipIds.map((membershipId) => ({ membershipId, tickUnits: '1' })),
        );
        expect(helperRationsAtAdmission).toBe(27);
        await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
        const firstSettlementAttempt = await applyPendingFirstHuntTerminalEffects(database);
        if (!firstSettlementAttempt.includes(encounterId)) {
          const admissionAfterFirstAttempt = await database
            .selectFrom('encounter_admissions')
            .select('effects_applied_at')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow();
          if (admissionAfterFirstAttempt.effects_applied_at === null) {
            // A terminal company that can continue waits for its owner to name a successor.
            for (const actor of [owner, helper]) {
              const leadership = await app.inject({
                method: 'GET',
                url: `/encounters/${encounterId}/leadership`,
                headers: actor.headers,
              });
              expect(leadership.statusCode, leadership.body).toBe(200);
              const view = leadership.json();
              if (!view.required) continue;
              expect(view.candidates.length).toBeGreaterThan(0);
              const chosen = await app.inject({
                method: 'POST',
                url: `/encounters/${encounterId}/leadership`,
                headers: actor.headers,
                payload: {
                  version: 1,
                  candidateId: view.candidates[0].characterId,
                  mode: 'PERMANENT',
                },
              });
              expect(chosen.statusCode, chosen.body).toBe(202);
            }
            expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(encounterId);
          }
        }
        const settled = await database.transaction().execute(async (transaction) => {
          const helperState = await loadCompanyAggregate(transaction, worldId, helper.companyId);
          const admission = await transaction
            .selectFrom('encounter_admissions')
            .select('effects_applied_at')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow();
          const receipts = await transaction
            .selectFrom('company_receipts')
            .select('response')
            .where('world_id', '=', worldId)
            .where('company_id', '=', helper.companyId)
            .execute();
          if (!helperState) throw new Error('FIRST HUNT helper company state is missing');
          return { helperState, admission, receipts };
        });
        const settledHelper = settled.helperState;
        expect(settled.admission.effects_applied_at).not.toBeNull();
        expect(settledHelper.encounter.active).toBeNull();
        expect(settledHelper.encounter.completed).toHaveLength(1);
        expect(
          settled.receipts.filter(
            (receipt) =>
              (receipt.response as { readonly type?: string }).type === 'FIRST_HUNT_TERMINAL',
          ),
        ).toHaveLength(1);
        const helperRationsAfter = settledHelper.economy
          .physical!.items.filter(
            (item) =>
              item.containerId === 'fixture-supply' &&
              item.definitionId === 'ration' &&
              item.tombstone === null,
          )
          .reduce((sum, item) => sum + item.quantity, 0);
        expect(settledHelper.economy.physical?.foodCarry).toEqual(
          helperBoundMembershipIds.map((membershipId) => ({ membershipId, tickUnits: '2' })),
        );
        expect(helperRationsAfter).toBe(27);
        expect(settledHelper.economy.lifecycle.campaignTick).toBe(
          String(BigInt(admissionTick) + 1n),
        );
        expect(await applyPendingFirstHuntTerminalEffects(database)).not.toContain(encounterId);
        const helperAfterRetry = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, helper.companyId));
        if (!helperAfterRetry)
          throw new Error('FIRST HUNT helper company state is missing after retry');
        expect(helperAfterRetry.economy.physical).toEqual(settledHelper.economy.physical);
        const [terminalAdmission, terminalReceipts] = await Promise.all([
          database
            .selectFrom('encounter_admissions')
            .select('effects_applied_at')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow(),
          database
            .selectFrom('company_receipts')
            .select('response')
            .where('world_id', '=', worldId)
            .where('company_id', '=', helper.companyId)
            .execute(),
        ]);
        expect(terminalAdmission.effects_applied_at).not.toBeNull();
        expect(
          terminalReceipts.filter(
            (receipt) =>
              (receipt.response as { readonly type?: string }).type === 'FIRST_HUNT_TERMINAL',
          ),
        ).toHaveLength(1);
      } finally {
        restoreCampaignClock?.();
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
    120_000,
  );

  it.skipIf(connectionString === undefined)(
    'refuses an incomplete hand loadout without consuming the completing JOIN',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const scenario = await seedFirstHuntJoinScenario(database);
      const { owner, helper, worldId, app } = scenario;
      try {
        const helperRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        const helperJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: helperRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const helperResponse = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: helperJoin,
        });
        expect(helperResponse.statusCode, helperResponse.body).toBe(200);

        const physical = owner.initial.economy.physical;
        if (!physical) throw new Error('FIRST HUNT owner physical state is missing');
        const sword = physical.items.find(
          (item) => item.definitionId === 'sword' && item.equipped?.slots.includes('MAIN_HAND'),
        );
        const characterId = sword?.equipped?.characterId;
        if (!characterId) throw new Error('FIRST HUNT owner sword bearer is missing');
        const withoutRequiredOffHand = (item: (typeof physical.items)[number]) =>
          item.definitionId === 'shield' && item.equipped?.characterId === characterId;
        const incomplete = combat.readCompanyCombatAggregateState({
          ...owner.initial,
          economy: {
            ...owner.initial.economy,
            physical: {
              ...physical,
              items: physical.items.filter((item) => !withoutRequiredOffHand(item)),
              knowledge: {
                ...physical.knowledge,
                itemSnapshots: physical.knowledge.itemSnapshots.filter(
                  (item) => !withoutRequiredOffHand(item),
                ),
              },
            },
          },
        });
        await database
          .updateTable('company_snapshots')
          .set({ state: incomplete })
          .where('world_id', '=', worldId)
          .where('company_id', '=', owner.companyId)
          .executeTakeFirstOrThrow();

        const ownerRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        const ownerJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: ownerRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const before = await database.transaction().execute(async (transaction) => {
          const contract = await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow();
          const ownerState = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const admission = await transaction
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute();
          const receipt = await transaction
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .where('command_id', '=', ownerJoin.commandId)
            .executeTakeFirst();
          return { contract, ownerState, admission, receipt };
        });
        const rejected = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: ownerJoin,
        });
        expect(rejected.statusCode).toBe(409);
        expect(rejected.json()).toMatchObject({
          ok: false,
          code: 'INCOMPLETE_LOADOUT',
        });
        const afterRejection = await database.transaction().execute(async (transaction) => {
          const contract = await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow();
          const ownerState = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const admission = await transaction
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute();
          const receipt = await transaction
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .where('command_id', '=', ownerJoin.commandId)
            .executeTakeFirst();
          return { contract, ownerState, admission, receipt };
        });
        expect(afterRejection).toEqual(before);
        expect(before.receipt).toBeUndefined();

        const partyMemberIds = new Set(
          owner.initial.economy.lifecycle.characters
            .filter((character) => character.presence.fieldPartyId === owner.partyId)
            .map((character) => String(character.identity.characterId)),
        );
        const isHandItemOnParty = (item: (typeof physical.items)[number]) =>
          item.equipped !== null &&
          partyMemberIds.has(String(item.equipped.characterId)) &&
          item.equipped.slots.some((slot) => slot === 'MAIN_HAND' || slot === 'OFF_HAND');
        const unarmed = combat.readCompanyCombatAggregateState({
          ...owner.initial,
          economy: {
            ...owner.initial.economy,
            physical: {
              ...physical,
              items: physical.items.filter((item) => !isHandItemOnParty(item)),
              knowledge: {
                ...physical.knowledge,
                itemSnapshots: physical.knowledge.itemSnapshots.filter(
                  (item) => !isHandItemOnParty(item),
                ),
              },
            },
          },
        });
        await database
          .updateTable('company_snapshots')
          .set({ state: unarmed })
          .where('world_id', '=', worldId)
          .where('company_id', '=', owner.companyId)
          .executeTakeFirstOrThrow();
        const retried = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: ownerJoin,
        });
        expect(retried.statusCode, retried.body).toBe(200);
        expect(retried.json()).toMatchObject({ ok: true, commandId: ownerJoin.commandId });
        expect(
          await database
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);
      } finally {
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'catches both FIRST HUNT companies up and activates one encounter across separate JOIN ticks',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const scenario = await seedFirstHuntJoinScenario(database);
      const { owner, helper, worldId, app } = scenario;
      const startingTick = owner.initial.economy.lifecycle.campaignTick;
      try {
        const initialHelperState = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, helper.companyId));
        if (!initialHelperState) throw new Error('FIRST HUNT helper state is missing');
        const helperNotArrived = relocateFirstHuntJoinCompany(initialHelperState, {
          kind: 'AT',
          siteId: 'kamenny-brod',
          areaId: 'kamenny-brod-market',
        });
        await database
          .updateTable('company_snapshots')
          .set({ state: helperNotArrived })
          .where('world_id', '=', worldId)
          .where('company_id', '=', helper.companyId)
          .executeTakeFirstOrThrow();

        const notArrivedRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        const notArrivedJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: notArrivedRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const beforeNotArrivedJoin = await database.transaction().execute(async (transaction) => ({
          contract: await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow(),
          helperRoot: await loadCompanyAggregate(transaction, worldId, helper.companyId),
          admissions: await transaction
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute(),
          receipts: await transaction
            .selectFrom('company_receipts')
            .select(['company_id', 'command_id', 'receipt_id'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', helper.companyId)
            .execute(),
        }));
        const refusedBeforeArrival = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: notArrivedJoin,
        });
        expect(refusedBeforeArrival.statusCode).toBe(409);
        expect(refusedBeforeArrival.json()).toMatchObject({ ok: false, code: 'NOT_AVAILABLE' });
        expect(
          await database.transaction().execute(async (transaction) => ({
            contract: await transaction
              .selectFrom('contract_instances')
              .select(['revision', 'owner_join', 'helper_join'])
              .where('world_id', '=', worldId)
              .where('instance_id', '=', 'ci.m1.raider-standard.01')
              .executeTakeFirstOrThrow(),
            helperRoot: await loadCompanyAggregate(transaction, worldId, helper.companyId),
            admissions: await transaction
              .selectFrom('encounter_admissions')
              .select('encounter_id')
              .where('world_id', '=', worldId)
              .execute(),
            receipts: await transaction
              .selectFrom('company_receipts')
              .select(['company_id', 'command_id', 'receipt_id'])
              .where('world_id', '=', worldId)
              .where('company_id', '=', helper.companyId)
              .execute(),
          })),
        ).toEqual(beforeNotArrivedJoin);
        expect(
          await database
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', helper.companyId)
            .where('command_id', '=', notArrivedJoin.commandId)
            .execute(),
        ).toEqual([]);
        const helperAtObjective = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, helper.companyId));
        if (!helperAtObjective) throw new Error('FIRST HUNT helper state is missing');
        await database
          .updateTable('company_snapshots')
          .set({
            state: relocateFirstHuntJoinCompany(helperAtObjective, {
              kind: 'AT',
              ...combat.FIRST_HUNT_ENCOUNTER_LOCATION,
            }),
          })
          .where('world_id', '=', worldId)
          .where('company_id', '=', helper.companyId)
          .executeTakeFirstOrThrow();

        const ownerRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        expect(ownerRead.statusCode).toBe(200);
        const ownerJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: ownerRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const ownerResponse = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: ownerJoin,
        });
        expect(ownerResponse.statusCode).toBe(200);
        expect(ownerResponse.json()).toMatchObject({ ok: true });
        expect(
          await database
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(0);

        await setFirstHuntWorldTick(database, worldId, Number(startingTick) + 2, startingTick);
        const helperRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        expect(helperRead.statusCode).toBe(200);
        const helperJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: helperRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const helperResponse = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: helperJoin,
        });
        expect(helperResponse.statusCode).toBe(200);
        expect(helperResponse.json()).toMatchObject({ ok: true });

        const joinedStates = await database.transaction().execute(async (transaction) => {
          const ownerState = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const helperState = await loadCompanyAggregate(transaction, worldId, helper.companyId);
          return { ownerState, helperState };
        });
        expect(joinedStates.ownerState?.economy.lifecycle.campaignTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.ownerState?.economy.finance.processedTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.ownerState?.economy.physical?.processedTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.helperState?.economy.lifecycle.campaignTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.helperState?.economy.finance.processedTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.helperState?.economy.physical?.processedTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.ownerState?.encounter.active?.binding.participants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ companyId: owner.companyId }),
            expect.objectContaining({ companyId: helper.companyId }),
          ]),
        );
        expect(joinedStates.helperState?.encounter.active?.binding.bindingId).toBe(
          joinedStates.ownerState?.encounter.active?.binding.bindingId,
        );
        expect(
          await database
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);
        expect(
          await database
            .selectFrom('encounters')
            .select('id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);

        const replay = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: helperJoin,
        });
        // JSONB storage may reorder keys; the replayed receipt must be the same value.
        expect(replay.json()).toEqual(helperResponse.json());
        const conflictingReplay = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: {
            ...helperJoin,
            expectedPublicRevision: String(Number(helperJoin.expectedPublicRevision) + 1),
          },
        });
        expect(conflictingReplay.statusCode).toBe(409);
        expect(conflictingReplay.json()).toMatchObject({ ok: false, code: 'INVALID_COMMAND' });
        expect(
          await database
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);
      } finally {
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'rejects activation when an earlier FIRST HUNT JOIN consent company has left the objective',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const scenario = await seedFirstHuntJoinScenario(database);
      const { owner, helper, worldId, app } = scenario;
      const startingTick = owner.initial.economy.lifecycle.campaignTick;
      try {
        const ownerRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        const ownerJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: ownerRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const accepted = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: ownerJoin,
        });
        expect(accepted.statusCode).toBe(200);

        const ownerState = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, owner.companyId));
        if (!ownerState) throw new Error('FIRST HUNT owner state is missing');
        const movedOwnerState = relocateFirstHuntJoinCompany(ownerState, {
          kind: 'AT',
          siteId: 'kamenny-brod',
          areaId: 'kamenny-brod-market',
        });
        await database
          .updateTable('company_snapshots')
          .set({ state: movedOwnerState })
          .where('world_id', '=', worldId)
          .where('company_id', '=', owner.companyId)
          .executeTakeFirstOrThrow();

        await setFirstHuntWorldTick(database, worldId, Number(startingTick) + 2, startingTick);
        const helperRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        const helperJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: helperRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const before = await database.transaction().execute(async (transaction) => {
          const contract = await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow();
          const ownerRoot = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const helperRoot = await loadCompanyAggregate(transaction, worldId, helper.companyId);
          const receipts = await transaction
            .selectFrom('company_receipts')
            .select(['company_id', 'command_id', 'receipt_id'])
            .where('world_id', '=', worldId)
            .where('company_id', 'in', [owner.companyId, helper.companyId])
            .execute();
          return { contract, ownerRoot, helperRoot, receipts };
        });
        const rejected = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: helperJoin,
        });
        expect(rejected.statusCode).toBe(409);
        expect(rejected.json()).toMatchObject({ ok: false, code: 'NOT_AVAILABLE' });
        const after = await database.transaction().execute(async (transaction) => {
          const contract = await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow();
          const ownerRoot = await loadCompanyAggregate(transaction, worldId, owner.companyId);
          const helperRoot = await loadCompanyAggregate(transaction, worldId, helper.companyId);
          const admissions = await transaction
            .selectFrom('encounter_admissions')
            .select('encounter_id')
            .where('world_id', '=', worldId)
            .execute();
          const receipts = await transaction
            .selectFrom('company_receipts')
            .select(['company_id', 'command_id', 'receipt_id'])
            .where('world_id', '=', worldId)
            .where('company_id', 'in', [owner.companyId, helper.companyId])
            .execute();
          return { contract, ownerRoot, helperRoot, admissions, receipts };
        });
        expect(after).toEqual({ ...before, admissions: [] });
      } finally {
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'requires fresh FIRST HUNT JOIN consent after a company revision changes',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const scenario = await seedFirstHuntJoinScenario(database);
      const { owner, helper, worldId, app } = scenario;
      const startingTick = owner.initial.economy.lifecycle.campaignTick;
      try {
        const ownerRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        const ownerJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: ownerRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const ownerAccepted = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: ownerJoin,
        });
        expect(ownerAccepted.statusCode).toBe(200);
        const ready = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        expect(ready.json().contract.yourJoinIntent).toBe(true);

        const ownerCompany = owner.initial.economy.lifecycle.company;
        if (!ownerCompany) throw new Error('FIRST HUNT owner company is missing');
        // Rename is an ordinary command at the company's own tick (no pending catch-up).
        await setFirstHuntWorldTick(database, worldId, Number(startingTick), startingTick);
        const renamed = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 2,
            commandId: randomUUID(),
            expectedPublicRevision: owner.initial.economy.lifecycle.knowledge.revision,
            type: 'RenameCompany',
            payload: {
              name: 'The Revised Company',
              bannerId: ownerCompany.bannerId,
            },
          },
        });
        expect(renamed.statusCode, renamed.body).toBe(200);
        const needsConfirmation = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        expect(needsConfirmation.json().contract.yourJoinIntent).toBe(false);

        await setFirstHuntWorldTick(database, worldId, Number(startingTick) + 2, startingTick);
        const helperRead = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        const helperJoin = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: helperRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        } as const;
        const before = await database.transaction().execute(async (transaction) => ({
          contract: await transaction
            .selectFrom('contract_instances')
            .select(['revision', 'owner_join', 'helper_join'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.raider-standard.01')
            .executeTakeFirstOrThrow(),
          ownerRoot: await loadCompanyAggregate(transaction, worldId, owner.companyId),
          helperRoot: await loadCompanyAggregate(transaction, worldId, helper.companyId),
          receipts: await transaction
            .selectFrom('company_receipts')
            .select(['company_id', 'command_id', 'receipt_id'])
            .where('world_id', '=', worldId)
            .where('company_id', 'in', [owner.companyId, helper.companyId])
            .execute(),
        }));
        const rejected = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: helperJoin,
        });
        expect(rejected.statusCode).toBe(409);
        expect(rejected.json()).toMatchObject({ ok: false, code: 'JOIN_CONFIRMATION_EXPIRED' });
        expect(
          await database.transaction().execute(async (transaction) => ({
            contract: await transaction
              .selectFrom('contract_instances')
              .select(['revision', 'owner_join', 'helper_join'])
              .where('world_id', '=', worldId)
              .where('instance_id', '=', 'ci.m1.raider-standard.01')
              .executeTakeFirstOrThrow(),
            ownerRoot: await loadCompanyAggregate(transaction, worldId, owner.companyId),
            helperRoot: await loadCompanyAggregate(transaction, worldId, helper.companyId),
            receipts: await transaction
              .selectFrom('company_receipts')
              .select(['company_id', 'command_id', 'receipt_id'])
              .where('world_id', '=', worldId)
              .where('company_id', 'in', [owner.companyId, helper.companyId])
              .execute(),
            admissions: await transaction
              .selectFrom('encounter_admissions')
              .select('encounter_id')
              .where('world_id', '=', worldId)
              .execute(),
          })),
        ).toEqual({ ...before, admissions: [] });

        const ownerRefresh = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: owner.headers,
        });
        expect(ownerRefresh.json().contract).toMatchObject({
          yourJoinIntent: false,
          joinConfirmationExpired: true,
        });
        const ownerRejoin = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: ownerRefresh.json().publicRevision,
            type: 'JOIN',
            payload: { instanceId: 'ci.m1.raider-standard.01' },
          },
        });
        expect(ownerRejoin.statusCode, ownerRejoin.body).toBe(200);

        const helperRefresh = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: helper.headers,
        });
        const helperRejoin = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: {
            ...helperJoin,
            commandId: randomUUID(),
            expectedPublicRevision: helperRefresh.json().publicRevision,
          },
        });
        expect(helperRejoin.statusCode, helperRejoin.body).toBe(200);
        const joinedStates = await database.transaction().execute(async (transaction) => ({
          owner: await loadCompanyAggregate(transaction, worldId, owner.companyId),
          helper: await loadCompanyAggregate(transaction, worldId, helper.companyId),
        }));
        expect(joinedStates.owner?.economy.lifecycle.campaignTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.helper?.economy.lifecycle.campaignTick).toBe(
          String(Number(startingTick) + 2),
        );
        expect(joinedStates.owner?.encounter.active?.binding.bindingId).toBe(
          joinedStates.helper?.encounter.active?.binding.bindingId,
        );
      } finally {
        await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'serializes a manual command against its due timeout into one accepted transition',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const issuer = `encounter-command-timeout-race-${accountId}`;
      const encounterId = randomUUID();
      const setup = createHumanEncounterSetup(encounterId);
      const initial = startBattleV2(setup);
      const activation = initial.state.activation;
      if (activation === null) throw new Error('race fixture activation is unavailable');
      const deadlineAt = new Date(Date.now() + 5_000);
      await database
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'timeout-race-owner' })
        .execute();
      const worldId = await seedCompanyEncounter({
        database,
        accountId,
        setup,
        initial,
        deadlineAt,
      });
      try {
        const dueAt = new Date(deadlineAt.getTime() + 1);
        const due = (await listDueEncounterTimeouts(database, dueAt)).find(
          (candidate) => candidate.encounterId === encounterId,
        );
        if (due === undefined) throw new Error('manual-timeout race was not scheduled');
        const manualCommand = {
          version: 1 as const,
          encounterId,
          commandId: 'manual-command-before-timeout',
          expectedRevision: 0,
          activationId: activation.id,
          actorId: activation.unitId,
          intent: { type: 'wait' as const },
        };
        const [manual, timeout] = await Promise.all([
          executeEncounterCommand(database, accountId, manualCommand, true),
          executeEncounterTimeout(database, due, dueAt),
        ]);
        expect(
          [manual, timeout].filter((response) => response?.status === 'accepted'),
        ).toHaveLength(1);
        const stored = await sql<{
          readonly revision: number;
          readonly command_count: number;
          readonly receipt_count: number;
        }>`
          select revision,
            (select count(*)::int from encounter_commands where encounter_id = e.id) command_count,
            (select count(*)::int from encounter_receipts where encounter_id = e.id) receipt_count
          from encounters e where id = ${encounterId}
        `.execute(database);
        expect(stored.rows).toEqual([{ revision: 1, command_count: 1, receipt_count: 1 }]);
        expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      } finally {
        await removeEncounterFixture(database, encounterId);
        await database
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', worldId)
          .execute();
        await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'commits one deterministic V2 timeout, marks AFK and keeps replay valid after reload',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const encounterId = randomUUID();
      const issuer = `encounter-timeout-test-${accountId}`;
      const allySide = sideId('first-hunt-companies');
      const hostileSide = sideId('first-hunt-hostiles');
      const hostile = FIRST_HUNT_HOSTILE_GENESIS[0];
      const alliedPosition = FIRST_HUNT_ALLIED_SLOTS[0];
      if (hostile === undefined || alliedPosition === undefined)
        throw new Error('FIRST HUNT profile units are unavailable');
      const setup: BattleSetupV2 = {
        schemaVersion: combat.COMBAT_V2_SCHEMA_VERSION,
        battleId: battleId(encounterId),
        rulesetId: M1_DOMAIN_BRIDGE_V2_RULESET_ID,
        seed: 17,
        map: FIRST_HUNT_COMBAT_MAP,
        sides: [
          { id: allySide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied },
          { id: hostileSide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.hostile },
        ],
        units: [
          {
            id: unitId('test-company-member'),
            sideId: allySide,
            position: alliedPosition,
            weaponId: 'raider',
            attributes: {
              health: 60,
              armor: 40,
              stamina: 80,
              initiative: 120,
              accuracy: 22,
              defense: 6,
              morale: 100,
            },
            initialPools: { health: 60, armor: 40, stamina: 80, morale: 100 },
          },
          {
            id: unitId(hostile.entityId),
            sideId: hostileSide,
            position: hostile.position,
            weaponId: hostile.weaponId,
            attributes: hostile.attributes,
            initialPools: hostile.initialPools,
          },
        ],
      };
      const initial = startBattleV2(setup);
      const activation = initial.state.activation;
      if (!activation || activation.unitId !== setup.units[0]!.id)
        throw new Error('V2 timeout fixture must begin on its company participant');
      const now = new Date();
      const deadline = new Date(now.getTime() - 1_000);
      const policyVersion = 'first-hunt-human-deadline-v1';
      const timeoutCommandId = firstHuntTimeoutCommandId(encounterId, activation.id, policyVersion);
      await database
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'timeout-owner' })
        .execute();
      await sql`
        insert into world_campaign_clocks (world_id, epoch_ms, starting_tick)
        values ('main', ${String(now.getTime() - 60_000)}, '0')
        on conflict (world_id) do nothing
      `.execute(database);
      try {
        await database.transaction().execute(async (transaction) => {
          await sql`
            insert into encounters
              (id, world_id, schema_version, setup, state, revision, status,
               activation_id, activation_epoch, deadline_at)
            values
              (${encounterId}, 'main', 2, ${JSON.stringify(setup)}::json,
               ${JSON.stringify(initial.state)}::json, 0, 'active',
               ${activation.id}, 1, ${deadline})
          `.execute(transaction);
          await sql`
            insert into encounter_participants
              (encounter_id, account_id, side_id, unit_ids, admission_source)
            values
              (${encounterId}, ${accountId}, ${allySide},
               ${JSON.stringify([activation.unitId])}::jsonb, 'company_binding')
          `.execute(transaction);
          await sql`
            insert into encounter_ai_controllers
              (encounter_id, unit_id, doctrine, admission_source)
            values (${encounterId}, ${hostile.entityId}, 'aggressive', 'world_hostile')
          `.execute(transaction);
          await transaction
            .insertInto('encounter_activation_policies')
            .values({
              encounter_id: encounterId,
              activation_id: activation.id,
              activation_epoch: 1,
              account_id: accountId,
              unit_id: activation.unitId,
              policy_version: policyVersion,
              mode: 'HUMAN',
              started_at: new Date(deadline.getTime() - 30_000),
              deadline_at: deadline,
              campaign_tick: '0',
              timeout_command_id: timeoutCommandId,
            })
            .execute();
          for (const [ordinal, event] of initial.events.entries()) {
            await sql`
              insert into encounter_events (encounter_id, revision, ordinal, event_id, event)
              values (${encounterId}, 0, ${ordinal}, ${`${encounterId}:0:${ordinal}`},
                ${JSON.stringify(event)}::json)
            `.execute(transaction);
          }
        });

        const restartedDatabase = createDatabase(connectionString!);
        try {
          const due = (await listDueEncounterTimeouts(restartedDatabase, now)).find(
            (candidate) => candidate.encounterId === encounterId,
          );
          expect(due).toMatchObject({ encounterId, revision: 0, activationId: activation.id });
          if (due === undefined)
            throw new Error('persisted timeout was not discovered after reload');
          const raced = await Promise.all([
            executeEncounterTimeout(database, due, now),
            executeEncounterTimeout(restartedDatabase, due, now),
          ]);
          const accepted = raced.filter((response) => response?.status === 'accepted');
          expect(accepted).toHaveLength(1);
          expect(accepted[0]).toMatchObject({
            status: 'accepted',
            commandId: timeoutCommandId,
            revision: 1,
          });
          expect(
            (await listDueEncounterTimeouts(restartedDatabase, now)).some(
              (candidate) => candidate.encounterId === encounterId,
            ),
          ).toBe(false);
          const replayAfterRestart = createDatabase(connectionString!);
          try {
            expect(await verifyEncounterReplay(replayAfterRestart, encounterId)).toBe(true);
          } finally {
            await replayAfterRestart.destroy();
          }
          const persisted = await sql<{
            readonly afk: boolean;
            readonly source_kind: string;
            readonly command_id: string;
            readonly activation_policy_id: string | null;
          }>`
            select participant.afk, command.source_kind, command.command_id,
              command.activation_policy_id
            from encounter_participants as participant
            join encounter_commands as command on command.encounter_id = participant.encounter_id
            where participant.encounter_id = ${encounterId}
          `.execute(restartedDatabase);
          expect(persisted.rows).toEqual([
            {
              afk: true,
              source_kind: 'system_timeout',
              command_id: timeoutCommandId,
              activation_policy_id: activation.id,
            },
          ]);
        } finally {
          await restartedDatabase.destroy();
        }
      } finally {
        await removeEncounterFixture(database, encounterId);
        await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );

  for (const scenario of [
    {
      name: 'an AFK controller resumes on request',
      initialPolicy: 'AFK' as const,
      requestResume: true,
      expectedPolicy: 'HUMAN',
      expectedAfk: false,
      nextDeadlineMs: 30_000,
    },
    {
      name: 'a HUMAN timeout keeps the next owned fighter AFK',
      initialPolicy: 'HUMAN' as const,
      requestResume: false,
      expectedPolicy: 'AFK',
      expectedAfk: true,
      nextDeadlineMs: 1_000,
    },
  ]) {
    it.skipIf(connectionString === undefined)(
      `applies the next owned fighter policy after a timeout: ${scenario.name}`,
      async () => {
        const database = databases[0];
        if (database === undefined) throw new Error('database missing');
        const accountId = randomUUID();
        const issuer = `encounter-resume-test-${accountId}`;
        const encounterId = randomUUID();
        const setup = createHumanEncounterSetup(encounterId, 2);
        const initial = startBattleV2(setup);
        const activation = initial.state.activation;
        if (activation === null) throw new Error('resume fixture activation is unavailable');
        const next = combat.applyCombatCommand(initial.state, {
          type: 'wait',
          commandId: combat.commandId('resume-order-check'),
          activationId: activation.id,
          actorId: activation.unitId,
        });
        if (!next.ok || next.state.activation?.unitId !== setup.units[1]?.id)
          throw new Error('resume fixture must activate its second company member next');
        const deadlineAt = new Date(Date.now() + 2_000);
        await database
          .insertInto('identity_accounts')
          .values({ id: accountId, issuer, subject: 'resume-owner' })
          .execute();
        const worldId = await seedCompanyEncounter({
          database,
          accountId,
          setup,
          initial,
          deadlineAt,
          policyMode: scenario.initialPolicy,
        });
        try {
          const before = await database
            .selectFrom('encounter_activation_policies')
            .select(['mode', 'activation_id'])
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow();
          expect(before.mode).toBe(scenario.initialPolicy);
          if (scenario.requestResume) {
            const requested = await requestEncounterResume(database, accountId, encounterId);
            expect(requested).toEqual({ version: 1, encounterId, afterEpoch: 1 });
            const during = await database
              .selectFrom('encounters')
              .select(['activation_id', 'activation_epoch', 'revision'])
              .where('id', '=', encounterId)
              .executeTakeFirstOrThrow();
            const stillCurrent = await database
              .selectFrom('encounter_activation_policies')
              .select('mode')
              .where('encounter_id', '=', encounterId)
              .where('activation_id', '=', activation.id)
              .executeTakeFirstOrThrow();
            expect(during).toEqual({
              activation_id: activation.id,
              activation_epoch: 1,
              revision: 0,
            });
            expect(stillCurrent.mode).toBe('AFK');
          }

          const timeoutDueAt = new Date(deadlineAt.getTime() + 1);
          const timeout = await executeEncounterTimeout(
            database,
            {
              encounterId,
              revision: 0,
              activationId: activation.id,
              activationEpoch: 1,
              dueAt: deadlineAt,
            },
            timeoutDueAt,
          );
          expect(timeout).toMatchObject({ status: 'accepted', revision: 1 });
          const resulting = await sql<{
            readonly activation_id: string;
            readonly activation_epoch: number;
            readonly policy_mode: string;
            readonly afk: boolean;
            readonly resume_requested_after_epoch: number | null;
            readonly policy_started_at: Date;
            readonly policy_deadline_at: Date;
            readonly deadline_at: Date;
          }>`
          select encounter.activation_id, encounter.activation_epoch, policy.mode as policy_mode,
            participant.afk, participant.resume_requested_after_epoch,
            policy.started_at as policy_started_at, policy.deadline_at as policy_deadline_at,
            encounter.deadline_at
          from encounters as encounter
          join encounter_activation_policies as policy
            on policy.encounter_id = encounter.id and policy.activation_id = encounter.activation_id
          join encounter_participants as participant on participant.encounter_id = encounter.id
          where encounter.id = ${encounterId}
        `.execute(database);
          expect(resulting.rows).toHaveLength(1);
          const nextPolicy = resulting.rows[0];
          if (nextPolicy === undefined) throw new Error('next activation policy is unavailable');
          expect(nextPolicy).toMatchObject({
            activation_id: next.state.activation?.id,
            activation_epoch: 2,
            policy_mode: scenario.expectedPolicy,
            afk: scenario.expectedAfk,
            resume_requested_after_epoch: null,
          });
          expect(nextPolicy.deadline_at).toEqual(nextPolicy.policy_deadline_at);
          expect(
            nextPolicy.policy_deadline_at.getTime() - nextPolicy.policy_started_at.getTime(),
          ).toBe(scenario.nextDeadlineMs);
          expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
        } finally {
          await removeEncounterFixture(database, encounterId);
          await database
            .deleteFrom('world_campaign_clocks')
            .where('world_id', '=', worldId)
            .execute();
          await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
        }
      },
    );
  }

  it.skipIf(connectionString === undefined)(
    'executes one scheduled aggressive world-hostile activation and keeps its replay valid',
    async () => {
      const [database, restartedDatabase] = databases;
      if (database === undefined || restartedDatabase === undefined)
        throw new Error('database missing');
      const accountId = randomUUID();
      const issuer = `encounter-hostile-ai-test-${accountId}`;
      const encounterId = randomUUID();
      const setup = createWorldHostileSetup(encounterId);
      const initial = startBattleV2(setup);
      const activation = initial.state.activation;
      if (activation === null || !String(activation.unitId).startsWith('world.raider.'))
        throw new Error('FIRST HUNT fixture must begin on a world-hostile activation');
      const dueAt = new Date(Date.now() - 1_000);
      await database
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'hostile-ai-owner' })
        .execute();
      const worldId = await seedCompanyEncounter({
        database,
        accountId,
        setup,
        initial,
        deadlineAt: null,
        aiWakeAt: dueAt,
      });
      try {
        await ensureFirstHuntGenesis(database, worldId);
        await database
          .insertInto('encounter_admissions')
          .values({
            encounter_id: encounterId,
            world_id: worldId,
            instance_id: 'ci.m1.raider-standard.01',
            binding_version: 2,
            binding: {
              worldId,
              version: 's02-encounter-binding-2',
              participants: [{ companyId: 'admitted-test-company' }],
            },
            terminal_revision: null,
            effects_source_id: null,
            effects_applied_at: null,
          })
          .execute();
        const wake = (await listDueEncounterAiWakes(database, dueAt)).find(
          (candidate) => candidate.encounterId === encounterId,
        );
        expect(wake).toMatchObject({ encounterId, revision: 0, activationId: activation.id });
        if (wake === undefined) throw new Error('scheduled world-hostile wake was not discovered');
        const response = await executeEncounterAiWake(database, wake);
        expect(response).toMatchObject({
          status: 'accepted',
          commandId: expect.any(String),
          revision: 1,
        });
        expect(await executeEncounterAiWake(restartedDatabase, wake)).toBeUndefined();
        const successorWakes = (
          await listDueEncounterAiWakes(restartedDatabase, new Date())
        ).filter((candidate) => candidate.encounterId === encounterId);
        expect(successorWakes).toHaveLength(1);
        expect(successorWakes).not.toContainEqual(wake);
        const successorWake = successorWakes[0];
        expect(successorWake).toMatchObject({
          encounterId,
          revision: 1,
          activationId: wake.activationId,
          activationEpoch: wake.activationEpoch,
        });
        if (successorWake === undefined) throw new Error('successor AI wake was not scheduled');
        expect(successorWake.dueAt.getTime()).toBeGreaterThan(wake.dueAt.getTime());
        const persisted = await sql<{
          readonly source_kind: string;
          readonly doctrine: string;
          readonly count: number;
        }>`
          select command.source_kind, controller.doctrine,
            (select count(*)::int from encounter_commands
             where encounter_id = command.encounter_id and source_kind = 'system_ai') as count
          from encounter_commands as command
          join encounter_ai_controllers as controller
            on controller.encounter_id = command.encounter_id
            and controller.unit_id = command.command #>> '{actorId}'
          where command.encounter_id = ${encounterId} and command.source_kind = 'system_ai'
        `.execute(restartedDatabase);
        expect(persisted.rows).toEqual([
          { source_kind: 'system_ai', doctrine: 'aggressive', count: 1 },
        ]);
        expect(await verifyEncounterReplay(restartedDatabase, encounterId)).toBe(true);
      } finally {
        await removeEncounterFixture(database, encounterId);
        await database.deleteFrom('world_hunt_states').where('world_id', '=', worldId).execute();
        await database
          .deleteFrom('ordinary_contract_receipts')
          .where('world_id', '=', worldId)
          .execute();
        await database.deleteFrom('ordinary_contracts').where('world_id', '=', worldId).execute();
        await database.deleteFrom('contract_instances').where('world_id', '=', worldId).execute();
        await database
          .deleteFrom('world_first_hunt_state')
          .where('world_id', '=', worldId)
          .execute();
        await database
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', worldId)
          .execute();
        await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'replays an accepted command after binding release but rejects fresh actions',
    async () => {
      const database = databases[0];
      if (database === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const issuer = `encounter-binding-release-${accountId}`;
      const encounterId = randomUUID();
      const setup = createHumanEncounterSetup(encounterId);
      const initial = startBattleV2(setup);
      const activation = initial.state.activation;
      if (activation === null) throw new Error('binding fixture activation is unavailable');
      const deadlineAt = new Date(Date.now() + 30_000);
      await database
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'binding-owner' })
        .execute();
      const worldId = await seedCompanyEncounter({
        database,
        accountId,
        setup,
        initial,
        deadlineAt,
      });
      try {
        const acceptedCommand = {
          version: 1 as const,
          encounterId,
          commandId: 'accepted-before-binding-release',
          expectedRevision: 0,
          activationId: activation.id,
          actorId: activation.unitId,
          intent: { type: 'wait' as const },
        };
        const accepted = await executeEncounterCommand(database, accountId, acceptedCommand, true);
        expect(accepted).toMatchObject({ status: 'accepted', revision: 1 });
        expect(await executeEncounterCommand(database, accountId, acceptedCommand, false)).toEqual(
          accepted,
        );
        const fresh = await executeEncounterCommand(
          database,
          accountId,
          {
            ...acceptedCommand,
            commandId: 'new-action-after-binding-release',
            expectedRevision: 1,
          },
          false,
        );
        expect(fresh).toMatchObject({ status: 'rejected', code: 'UNAUTHORIZED' });
        expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      } finally {
        await removeEncounterFixture(database, encounterId);
        await database
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', worldId)
          .execute();
        await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'serializes competing connections, returns historical receipts, rejects atomically and replays after reload',
    async () => {
      const [firstDb, secondDb] = databases;
      if (firstDb === undefined || secondDb === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const foreignAccountId = randomUUID();
      const sessionToken = randomUUID();
      const sessionDigest = createHash('sha256').update(sessionToken).digest();
      const issuer = `encounter-test-${accountId}`;
      const ownedEncounters: string[] = [];
      await firstDb
        .insertInto('identity_accounts')
        .values([
          { id: accountId, issuer, subject: 'owner' },
          { id: foreignAccountId, issuer, subject: 'foreign' },
        ])
        .execute();
      await firstDb
        .insertInto('identity_sessions')
        .values({
          token_digest: sessionDigest,
          account_id: accountId,
          expires_at: new Date(Date.now() + 60_000),
        })
        .execute();
      await createDatabaseReadinessProbe(firstDb, true, true)();
      const config = loadServerConfig({
        DATABASE_URL: connectionString,
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
        OIDC_CLIENT_SECRET: 'local-only-secret',
        OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
        HOST: '127.0.0.1',
        PORT: '3107',
        ENCOUNTER_FIXTURES: '1',
      });
      const app = buildApp({
        logger: false,
        identity: { config: config.identity!, database: firstDb },
        encounters: { database: firstDb, fixtureAdmission: true },
      });
      apps.push(app);
      const cookie = `warwrit_session=${sessionToken}`;
      try {
        const createdResponse = await app.inject({
          method: 'POST',
          url: '/encounters/fixtures',
          headers: { cookie, origin: 'http://127.0.0.1:3107' },
          payload: { version: 1 },
        });
        expect(createdResponse.statusCode).toBe(201);
        expect(Object.keys(createdResponse.json()).sort()).toEqual([
          'encounterId',
          'revision',
          'status',
          'version',
        ]);
        expect(
          (
            await app.inject({
              method: 'GET',
              url: '/encounters/not-a-uuid',
              headers: { cookie },
            })
          ).statusCode,
        ).toBe(400);
        expect(
          (
            await app.inject({
              method: 'POST',
              url: '/encounters/commands',
              headers: { cookie, origin: 'http://127.0.0.1:3107' },
              payload: {
                version: 1,
                encounterId: 'not-a-uuid',
                commandId: 'bad-id',
                expectedRevision: 0,
                activationId: '1:human-shield',
                actorId: 'human-shield',
                intent: { type: 'defend' },
              },
            })
          ).statusCode,
        ).toBe(400);
        const fixture = createdResponse.json() as {
          readonly encounterId: string;
          readonly revision: number;
          readonly status: 'active' | 'resolved';
        };
        ownedEncounters.push(fixture.encounterId);
        const publicRead = await app.inject({
          method: 'GET',
          url: `/encounters/${fixture.encounterId}`,
          headers: { cookie },
        });
        expect(publicRead.statusCode).toBe(200);
        expect(publicRead.json()).toEqual({
          version: 1,
          encounterId: fixture.encounterId,
          revision: 0,
          status: 'active',
        });
        const stateRow = await sql<{
          readonly state: {
            readonly revision: number;
            readonly activation: { readonly id: string; readonly unitId: string };
          };
        }>`select state from encounters where id = ${fixture.encounterId}`.execute(firstDb);
        const initial = stateRow.rows[0]?.state;
        if (initial === undefined) throw new Error('fixture state missing');

        const makeCommand = (commandId: string, type: 'defend' | 'wait') => ({
          version: 1 as const,
          encounterId: fixture.encounterId,
          commandId,
          expectedRevision: 0,
          activationId: initial.activation.id,
          actorId: initial.activation.unitId,
          intent: { type },
        });
        const snapshotRows = async (encounterId: string) => {
          const result = await sql<{ readonly snapshot: unknown }>`
            select json_build_object(
              'encounter', row_to_json(e),
              'commands', coalesce((
                select json_agg(row_to_json(c) order by c.revision)
                from encounter_commands c where c.encounter_id = e.id
              ), '[]'::json),
              'events', coalesce((
                select json_agg(row_to_json(v) order by v.revision, v.ordinal)
                from encounter_events v where v.encounter_id = e.id
              ), '[]'::json),
              'receipts', coalesce((
                select json_agg(row_to_json(r) order by r.command_id)
                from encounter_receipts r where r.encounter_id = e.id
              ), '[]'::json)
            ) as snapshot
            from encounters e where e.id = ${encounterId}
          `.execute(firstDb);
          return result.rows[0]?.snapshot;
        };
        const competing = [makeCommand('race-one', 'defend'), makeCommand('race-two', 'wait')];
        const raced = await Promise.all([
          executeEncounterCommand(firstDb, accountId, competing[0]!),
          executeEncounterCommand(secondDb, accountId, competing[1]!),
        ]);
        expect(raced.filter((result) => result.status === 'accepted')).toHaveLength(1);
        expect(
          raced.filter((result) => result.status === 'rejected' && result.code === 'CONFLICT'),
        ).toHaveLength(1);
        const winnerIndex = raced[0]?.status === 'accepted' ? 0 : 1;
        const winningCommand = competing[winnerIndex]!;
        expect(await executeEncounterCommand(secondDb, accountId, winningCommand)).toEqual(
          raced[winnerIndex],
        );
        expect(
          await executeEncounterCommand(secondDb, accountId, {
            ...winningCommand,
            intent: { type: winningCommand.intent.type === 'defend' ? 'wait' : 'defend' },
          }),
        ).toMatchObject({ status: 'rejected', code: 'CONFLICT' });
        expect(
          await executeEncounterCommand(secondDb, foreignAccountId, winningCommand),
        ).toMatchObject({
          status: 'rejected',
          code: 'NOT_FOUND',
        });
        const reloadDb = createDatabase(connectionString!);
        try {
          expect(await verifyEncounterReplay(reloadDb, fixture.encounterId)).toBe(true);
        } finally {
          await reloadDb.destroy();
        }

        const sameIdFixture = await createFixtureEncounter(firstDb, accountId);
        ownedEncounters.push(sameIdFixture.encounterId);
        const sameIdStateResult = await sql<{
          readonly state: {
            readonly activation: { readonly id: string; readonly unitId: string };
          };
        }>`select state from encounters where id = ${sameIdFixture.encounterId}`.execute(firstDb);
        const sameIdState = sameIdStateResult.rows[0]?.state;
        if (sameIdState === undefined) throw new Error('fixture state missing');
        const sameIdCommand = {
          version: 1 as const,
          encounterId: sameIdFixture.encounterId,
          commandId: 'same-id-race',
          expectedRevision: 0,
          activationId: sameIdState.activation.id,
          actorId: sameIdState.activation.unitId,
          intent: { type: 'defend' as const },
        };
        const sameIdRaced = await Promise.all([
          executeEncounterCommand(firstDb, accountId, sameIdCommand),
          executeEncounterCommand(secondDb, accountId, sameIdCommand),
        ]);
        expect(sameIdRaced[0]).toMatchObject({ status: 'accepted' });
        expect(sameIdRaced[1]).toEqual(sameIdRaced[0]);

        const invalidFixture = await createFixtureEncounter(firstDb, accountId);
        ownedEncounters.push(invalidFixture.encounterId);
        const invalidStateResult = await sql<{
          readonly state: {
            readonly activation: { readonly id: string; readonly unitId: string };
          };
        }>`select state from encounters where id = ${invalidFixture.encounterId}`.execute(secondDb);
        const invalidState = invalidStateResult.rows[0]?.state;
        if (invalidState === undefined) throw new Error('fixture state missing');
        const invalid = {
          version: 1 as const,
          encounterId: invalidFixture.encounterId,
          commandId: 'invalid-target',
          expectedRevision: 0,
          activationId: invalidState.activation.id,
          actorId: invalidState.activation.unitId,
          intent: { type: 'attack' as const, targetId: 'missing-unit' },
        };
        const before = await snapshotRows(invalidFixture.encounterId);
        expect(
          await executeEncounterCommand(firstDb, accountId, {
            ...invalid,
            commandId: 'foreign-unit',
            actorId: 'opponent-raider',
          }),
        ).toMatchObject({ status: 'rejected', code: 'UNAUTHORIZED' });
        expect(await snapshotRows(invalidFixture.encounterId)).toEqual(before);
        expect(await executeEncounterCommand(firstDb, accountId, invalid)).toMatchObject({
          status: 'rejected',
          code: 'INVALID_COMMAND',
        });
        expect(await snapshotRows(invalidFixture.encounterId)).toEqual(before);

        for (const [index, malformedGrant] of [
          [0, `prefix-human-shield-suffix`],
          [1, { unexpected: true }],
        ] as const) {
          const malformedGrantFixture = await createFixtureEncounter(firstDb, accountId);
          ownedEncounters.push(malformedGrantFixture.encounterId);
          const malformedGrantStateResult = await sql<{
            readonly state: {
              readonly activation: { readonly id: string; readonly unitId: string };
            };
          }>`select state from encounters where id = ${malformedGrantFixture.encounterId}`.execute(
            firstDb,
          );
          const malformedGrantState = malformedGrantStateResult.rows[0]?.state;
          if (malformedGrantState === undefined) throw new Error('fixture state missing');
          await sql`
            update encounter_participants set unit_ids = ${JSON.stringify(malformedGrant)}::jsonb
            where encounter_id = ${malformedGrantFixture.encounterId} and account_id = ${accountId}
          `.execute(firstDb);
          const malformedGrantBefore = await snapshotRows(malformedGrantFixture.encounterId);
          expect(
            await executeEncounterCommand(firstDb, accountId, {
              version: 1,
              encounterId: malformedGrantFixture.encounterId,
              commandId: `malformed-grant-${index}`,
              expectedRevision: 0,
              activationId: malformedGrantState.activation.id,
              actorId: malformedGrantState.activation.unitId,
              intent: { type: 'defend' },
            }),
          ).toMatchObject({ status: 'rejected', code: 'UNAUTHORIZED' });
          expect(await verifyEncounterReplay(firstDb, malformedGrantFixture.encounterId)).toBe(
            false,
          );
          expect(await snapshotRows(malformedGrantFixture.encounterId)).toEqual(
            malformedGrantBefore,
          );
        }

        const malformedFixture = await createFixtureEncounter(firstDb, accountId);
        ownedEncounters.push(malformedFixture.encounterId);
        await sql`update encounters set state = 'null'::json where id = ${malformedFixture.encounterId}`.execute(
          firstDb,
        );
        await expect(verifyEncounterReplay(secondDb, malformedFixture.encounterId)).resolves.toBe(
          false,
        );

        const malformedUnitsFixture = await createFixtureEncounter(firstDb, accountId);
        ownedEncounters.push(malformedUnitsFixture.encounterId);
        const malformedUnitsResult = await sql<{ readonly state: combat.BattleState }>`
          select state from encounters where id = ${malformedUnitsFixture.encounterId}
        `.execute(firstDb);
        const validStateBeforeCorruption = malformedUnitsResult.rows[0]?.state;
        if (validStateBeforeCorruption === undefined) throw new Error('fixture state missing');
        await sql`
          update encounters
          set state = jsonb_set(state::jsonb, '{units}', '[null]'::jsonb)::json
          where id = ${malformedUnitsFixture.encounterId}
        `.execute(firstDb);
        const malformedUnitsBefore = await snapshotRows(malformedUnitsFixture.encounterId);
        expect(
          await executeEncounterCommand(firstDb, accountId, {
            version: 1,
            encounterId: malformedUnitsFixture.encounterId,
            commandId: 'malformed-state-units',
            expectedRevision: 0,
            activationId: validStateBeforeCorruption.activation?.id ?? 'invalid-activation',
            actorId: validStateBeforeCorruption.activation?.unitId ?? 'invalid-unit',
            intent: { type: 'defend' },
          }),
        ).toMatchObject({ status: 'rejected', code: 'CONFLICT' });
        expect(await verifyEncounterReplay(secondDb, malformedUnitsFixture.encounterId)).toBe(
          false,
        );
        expect(await snapshotRows(malformedUnitsFixture.encounterId)).toEqual(malformedUnitsBefore);

        const terminalFixture = await createFixtureEncounter(firstDb, accountId);
        ownedEncounters.push(terminalFixture.encounterId);
        const setupResult = await sql<{ readonly setup: combat.BattleSetup }>`
          select setup from encounters where id = ${terminalFixture.encounterId}
        `.execute(firstDb);
        const originalSetup = setupResult.rows[0]?.setup;
        if (originalSetup === undefined) throw new Error('fixture setup missing');
        const terminalSetup: combat.BattleSetup = {
          ...originalSetup,
          units: originalSetup.units
            .filter((unit) => unit.sideId === 'human' || unit.id === 'opponent-raider')
            .map((unit) => ({
              ...unit,
              ...(unit.id === 'human-shield'
                ? { position: combat.hex(0, -1), attributes: { ...unit.attributes, accuracy: 100 } }
                : unit.id === 'opponent-raider'
                  ? {
                      position: combat.hex(1, -1),
                      attributes: { ...unit.attributes, health: 1, armor: 0, defense: 0 },
                    }
                  : {}),
            })),
        };
        const terminalStart = combat.startBattle(terminalSetup);
        await sql`
          update encounters set
            setup = ${JSON.stringify(terminalSetup)}::json,
            state = ${JSON.stringify(terminalStart.state)}::json,
            revision = 0, status = 'active',
            activation_id = ${terminalStart.state.activation?.id ?? null},
            activation_epoch = 1
          where id = ${terminalFixture.encounterId}
        `.execute(firstDb);
        await firstDb
          .deleteFrom('encounter_ai_controllers')
          .where('encounter_id', '=', terminalFixture.encounterId)
          .where(
            'unit_id',
            'not in',
            terminalSetup.units.filter((unit) => unit.sideId !== 'human').map((unit) => unit.id),
          )
          .execute();
        await sql`
          update encounter_participants set unit_ids = ${JSON.stringify(
            terminalSetup.units.filter((unit) => unit.sideId === 'human').map((unit) => unit.id),
          )}::jsonb
          where encounter_id = ${terminalFixture.encounterId} and account_id = ${accountId}
        `.execute(firstDb);
        await firstDb
          .deleteFrom('encounter_events')
          .where('encounter_id', '=', terminalFixture.encounterId)
          .execute();
        for (const [ordinal, event] of terminalStart.events.entries()) {
          await sql`
            insert into encounter_events (encounter_id, revision, ordinal, event_id, event)
            values (
              ${terminalFixture.encounterId}, 0, ${ordinal},
              ${`${terminalFixture.encounterId}:0:${ordinal}`}, ${JSON.stringify(event)}::json
            )
          `.execute(firstDb);
        }
        const terminalActivation = terminalStart.state.activation;
        if (terminalActivation === null) throw new Error('terminal fixture has no activation');
        const terminalResponse = await executeEncounterCommand(firstDb, accountId, {
          version: 1,
          encounterId: terminalFixture.encounterId,
          commandId: 'terminal-attack',
          expectedRevision: 0,
          activationId: terminalActivation.id,
          actorId: terminalActivation.unitId,
          intent: { type: 'attack', targetId: 'opponent-raider' },
        });
        expect(terminalResponse).toMatchObject({ status: 'accepted', revision: 1 });
        const terminalReloadDb = createDatabase(connectionString!);
        try {
          expect(await verifyEncounterReplay(terminalReloadDb, terminalFixture.encounterId)).toBe(
            true,
          );
          const terminalMetadata = await sql<{
            readonly revision: number;
            readonly status: string;
            readonly state: combat.BattleState;
          }>`select revision, status, state from encounters where id = ${terminalFixture.encounterId}`.execute(
            terminalReloadDb,
          );
          expect(terminalMetadata.rows[0]).toMatchObject({
            revision: 1,
            status: 'resolved',
            state: { revision: 1, status: 'resolved', activation: null },
          });
        } finally {
          await terminalReloadDb.destroy();
        }
      } finally {
        await firstDb
          .deleteFrom('identity_sessions')
          .where('token_digest', '=', sessionDigest)
          .execute();
        for (const encounterId of ownedEncounters) {
          await firstDb
            .deleteFrom('encounter_receipts')
            .where('encounter_id', '=', encounterId)
            .execute();
          await firstDb
            .deleteFrom('encounter_events')
            .where('encounter_id', '=', encounterId)
            .execute();
          await firstDb
            .deleteFrom('encounter_commands')
            .where('encounter_id', '=', encounterId)
            .execute();
          await firstDb
            .deleteFrom('encounter_ai_controllers')
            .where('encounter_id', '=', encounterId)
            .execute();
          await firstDb
            .deleteFrom('encounter_participants')
            .where('encounter_id', '=', encounterId)
            .execute();
          await firstDb.deleteFrom('encounters').where('id', '=', encounterId).execute();
        }
        await firstDb
          .deleteFrom('identity_accounts')
          .where('id', 'in', [accountId, foreignAccountId])
          .execute();
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'resumes one persisted AI wake, rejects player control and keeps its receipt replayable',
    async () => {
      const [firstDb, secondDb] = databases;
      if (firstDb === undefined || secondDb === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const issuer = `encounter-ai-test-${accountId}`;
      const encounterIds: string[] = [];
      await firstDb
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'owner' })
        .execute();
      try {
        const hostileEncounterId = randomUUID();
        encounterIds.push(hostileEncounterId);
        const hexes = combat.createHexagon(2);
        const companySide = combat.sideId('company');
        const hostileSide = combat.sideId('hostile');
        const hostileSetup: combat.BattleSetupV2 = {
          schemaVersion: combat.COMBAT_V2_SCHEMA_VERSION,
          battleId: combat.battleId(hostileEncounterId),
          rulesetId: combat.M1_DOMAIN_BRIDGE_RULESET_ID,
          seed: 23,
          map: { hexes, blocked: [] },
          sides: [
            { id: companySide, retreatHexes: hexes.filter(({ q }) => q === -2) },
            { id: hostileSide, retreatHexes: hexes.filter(({ q }) => q === 2) },
          ],
          units: [
            {
              id: combat.unitId('company-member'),
              sideId: companySide,
              position: { q: -1, r: 0 },
              weaponId: 'sword-shield',
              attributes: {
                health: 80,
                armor: 30,
                stamina: 80,
                initiative: 40,
                accuracy: 20,
                defense: 10,
                morale: 70,
              },
              initialPools: { health: 80, armor: 30, stamina: 80, morale: 70 },
            },
            {
              id: combat.unitId('world-hostile'),
              sideId: hostileSide,
              position: { q: 1, r: 0 },
              weaponId: 'raider',
              attributes: {
                health: 90,
                armor: 35,
                stamina: 90,
                initiative: 100,
                accuracy: 18,
                defense: 8,
                morale: 75,
              },
              initialPools: { health: 90, armor: 0, stamina: 90, morale: 75 },
            },
          ],
        };
        const hostileStart = combat.startBattleV2(hostileSetup);
        const hostileActivation = hostileStart.state.activation;
        expect(hostileActivation?.unitId).toBe(combat.unitId('world-hostile'));
        if (hostileActivation === null) throw new Error('world-hostile activation missing');
        const hostileDueAt = new Date(Date.now() - 1_000);
        await sql`
          insert into encounters
            (id, world_id, schema_version, setup, state, revision, status,
             activation_id, activation_epoch, deadline_at, ai_wake_at)
          values
            (${hostileEncounterId}, 'main', ${combat.COMBAT_V2_SCHEMA_VERSION},
             ${JSON.stringify(hostileSetup)}::json, ${JSON.stringify(hostileStart.state)}::json,
             ${hostileStart.state.revision}, ${hostileStart.state.status},
             ${hostileActivation.id}, 1, null, ${hostileDueAt})
        `.execute(firstDb);
        await sql`
          insert into encounter_participants
            (encounter_id, account_id, side_id, unit_ids, admission_source)
          values
            (${hostileEncounterId}, ${accountId}, ${companySide},
             ${JSON.stringify([combat.unitId('company-member')])}::jsonb, 'company_binding')
        `.execute(firstDb);
        await sql`
          insert into encounter_ai_controllers
            (encounter_id, unit_id, doctrine, admission_source)
          values (${hostileEncounterId}, ${hostileActivation.unitId}, 'aggressive', 'world_hostile')
        `.execute(firstDb);
        for (const [ordinal, event] of hostileStart.events.entries()) {
          await sql`
            insert into encounter_events (encounter_id, revision, ordinal, event_id, event)
            values (
              ${hostileEncounterId}, 0, ${ordinal},
              ${`${hostileEncounterId}:0:${ordinal}`}, ${JSON.stringify(event)}::json
            )
          `.execute(firstDb);
        }
        expect(await verifyEncounterReplay(firstDb, hostileEncounterId)).toBe(true);
        const hostileSnapshot = async () => {
          const result = await sql<{ readonly snapshot: unknown }>`
            select json_build_object(
              'encounter', row_to_json(e),
              'commands', coalesce((
                select json_agg(row_to_json(c) order by c.revision)
                from encounter_commands c where c.encounter_id = e.id
              ), '[]'::json),
              'events', coalesce((
                select json_agg(row_to_json(v) order by v.revision, v.ordinal)
                from encounter_events v where v.encounter_id = e.id
              ), '[]'::json),
              'receipts', coalesce((
                select json_agg(row_to_json(r) order by r.command_id)
                from encounter_receipts r where r.encounter_id = e.id
              ), '[]'::json)
            ) as snapshot
            from encounters e where e.id = ${hostileEncounterId}
          `.execute(firstDb);
          return result.rows[0]?.snapshot;
        };
        const hostileBefore = await hostileSnapshot();
        expect(
          (await listDueEncounterAiWakes(firstDb, hostileDueAt)).some(
            ({ encounterId }) => encounterId === hostileEncounterId,
          ),
        ).toBe(false);
        await expect(
          executeEncounterAiWake(firstDb, {
            encounterId: hostileEncounterId,
            revision: hostileStart.state.revision,
            activationId: hostileActivation.id,
            activationEpoch: 1,
            dueAt: hostileDueAt,
          }),
        ).resolves.toBeUndefined();
        expect(await hostileSnapshot()).toEqual(hostileBefore);

        const fixture = await createFixtureEncounter(firstDb, accountId);
        encounterIds.push(fixture.encounterId);
        let stateResult = await sql<{
          readonly state: combat.BattleState;
        }>`select state, revision from encounters where id = ${fixture.encounterId}`.execute(
          firstDb,
        );
        let state = stateResult.rows[0]?.state;
        if (state === undefined) throw new Error('fixture state missing');

        let commandIndex = 0;
        while (state.activation !== null) {
          const activation = state.activation;
          const actor = state.units.find(({ id }) => id === activation.unitId);
          if (actor === undefined) throw new Error('fixture actor missing');
          if (actor.sideId === 'opponent') break;
          const response = await executeEncounterCommand(firstDb, accountId, {
            version: 1,
            encounterId: fixture.encounterId,
            commandId: `advance-to-ai-${commandIndex++}`,
            expectedRevision: state.revision,
            activationId: state.activation.id,
            actorId: actor.id,
            intent: { type: 'wait' },
          });
          expect(response.status).toBe('accepted');
          stateResult = await sql<{ readonly state: combat.BattleState }>`
            select state from encounters where id = ${fixture.encounterId}
          `.execute(firstDb);
          const updated = stateResult.rows[0]?.state;
          if (updated === undefined) throw new Error('updated fixture state missing');
          state = updated;
        }

        expect(state.activation?.unitId).toMatch(/^opponent-/u);
        const aiActivation = state.activation;
        if (aiActivation === null) throw new Error('fixture AI activation missing');
        const dueAt = new Date(Date.now() + 1_000);
        const availableWakes = (await listDueEncounterAiWakes(firstDb, dueAt)).filter(
          ({ encounterId }) => encounterId === fixture.encounterId,
        );
        expect(availableWakes).toHaveLength(1);
        const wake = availableWakes[0];
        if (wake === undefined) throw new Error('AI wake missing');

        const unauthorized = await executeEncounterCommand(firstDb, accountId, {
          version: 1,
          encounterId: fixture.encounterId,
          commandId: 'attempt-ai-control',
          expectedRevision: state.revision,
          activationId: aiActivation.id,
          actorId: aiActivation.unitId,
          intent: { type: 'wait' },
        });
        expect(unauthorized).toMatchObject({ status: 'rejected', code: 'UNAUTHORIZED' });

        const resumedWakes = (await listDueEncounterAiWakes(secondDb, dueAt)).filter(
          ({ encounterId }) => encounterId === fixture.encounterId,
        );
        expect(resumedWakes).toEqual(availableWakes);
        let aiResponse: EncounterCommandResponse | undefined;
        let aiError: unknown;
        const aiWorker = startEncounterAiWorker(secondDb, {
          onCommitted: (_encounterId, response) => {
            aiResponse = response;
          },
          onError: (error) => {
            aiError = error;
          },
        });
        try {
          await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(
              () => reject(new Error(`AI worker did not commit a step: ${String(aiError)}`)),
              1_000,
            );
            const check = setInterval(() => {
              if (aiResponse !== undefined) {
                clearTimeout(timeout);
                clearInterval(check);
                resolve();
              }
            }, 10);
          });
        } finally {
          await aiWorker.stop();
        }
        expect(aiResponse).toMatchObject({ status: 'accepted', revision: state.revision + 1 });
        expect(await executeEncounterAiWake(firstDb, wake)).toBeUndefined();

        const commandRows = await sql<{
          readonly source_kind: string;
          readonly account_id: string | null;
          readonly command_id: string;
          readonly command: combat.CombatCommand;
        }>`select source_kind, account_id, command_id, command from encounter_commands
          where encounter_id = ${fixture.encounterId} order by revision desc limit 1`.execute(
          firstDb,
        );
        expect(commandRows.rows[0]).toMatchObject({
          source_kind: 'system_ai',
          account_id: null,
          command_id: aiResponse?.status === 'accepted' ? aiResponse.commandId : undefined,
        });
        expect(await verifyEncounterReplay(secondDb, fixture.encounterId)).toBe(true);
      } finally {
        await firstDb
          .deleteFrom('encounter_receipts')
          .where('encounter_id', 'in', encounterIds)
          .execute();
        await firstDb
          .deleteFrom('encounter_events')
          .where('encounter_id', 'in', encounterIds)
          .execute();
        await firstDb
          .deleteFrom('encounter_commands')
          .where('encounter_id', 'in', encounterIds)
          .execute();
        await firstDb
          .deleteFrom('encounter_ai_controllers')
          .where('encounter_id', 'in', encounterIds)
          .execute();
        await firstDb
          .deleteFrom('encounter_participants')
          .where('encounter_id', 'in', encounterIds)
          .execute();
        await firstDb.deleteFrom('encounters').where('id', 'in', encounterIds).execute();
        await firstDb.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );

  it.skipIf(connectionString === undefined)(
    'starts and closes the Colyseus listener with the authenticated Fastify room-ticket flow',
    async () => {
      const retainFixture = process.env['WARWRIT_KEEP_HEALTH_CAP_FIXTURE'] === '1';
      const [database] = databases;
      if (database === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const token = randomUUID();
      const tokenDigest = createHash('sha256').update(token).digest();
      const issuer = `encounter-realtime-test-${accountId}`;
      let encounterId: string | undefined;
      let app: ReturnType<typeof buildApp> | undefined;
      const joinedRooms: Array<{ leave(): Promise<unknown> }> = [];
      let restartedDatabase: ReturnType<typeof createDatabase> | undefined;
      await database
        .insertInto('identity_accounts')
        .values({ id: accountId, issuer, subject: 'owner' })
        .execute();
      await database
        .insertInto('identity_sessions')
        .values({
          token_digest: tokenDigest,
          account_id: accountId,
          expires_at: new Date(Date.now() + 60_000),
        })
        .execute();
      try {
        const roomPort = await reservePort();
        const config = loadServerConfig({
          DATABASE_URL: connectionString,
          OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
          OIDC_CLIENT_ID: 'warwrit-local',
          OIDC_CLIENT_SECRET: 'local-only-secret',
          OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
          PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
          HOST: '127.0.0.1',
          PORT: '3107',
          ENCOUNTER_REALTIME_PORT: String(roomPort),
          ENCOUNTER_FIXTURES: '1',
        });
        const openApp = (connection: typeof database) =>
          buildApp({
            logger: false,
            identity: { config: config.identity!, database: connection },
            encounters: { database: connection, fixtureAdmission: true },
            encounterRealtime: { host: config.host, port: roomPort },
          });
        app = openApp(database);
        await app.ready();
        const fixture = await createFixtureEncounter(database, accountId);
        encounterId = fixture.encounterId;
        const cookie = `warwrit_session=${token}`;
        const ticketResponse = await app.inject({
          method: 'POST',
          url: `/encounters/${encounterId}/room-ticket`,
          headers: { cookie, origin: 'http://127.0.0.1:3107' },
          payload: { version: 1 },
        });
        expect(ticketResponse.statusCode, ticketResponse.body).toBe(200);
        const ticket = ticketResponse.json() as SeatReservation;
        expect(ticket).toMatchObject({ name: 'encounter' });
        const roomClient = new Client(`http://127.0.0.1:${roomPort}`, { headers: { cookie } });
        const room = await roomClient.consumeSeatReservation(ticket, EncounterRoomState);
        joinedRooms.push(room);
        await new Promise<void>((resolve) => room.onStateChange.once(() => resolve()));
        expect(room.state.encounterId).toBe(encounterId);
        const joinClient = async () => {
          const response = await app!.inject({
            method: 'POST',
            url: `/encounters/${encounterId}/room-ticket`,
            headers: { cookie, origin: 'http://127.0.0.1:3107' },
            payload: { version: 1 },
          });
          expect(response.statusCode, response.body).toBe(200);
          const client = new Client(`http://127.0.0.1:${roomPort}`, { headers: { cookie } });
          const joined = await client.consumeSeatReservation(
            response.json() as SeatReservation,
            EncounterRoomState,
          );
          joinedRooms.push(joined);
          await new Promise<void>((resolve) => joined.onStateChange.once(() => resolve()));
          return joined;
        };
        const secondRoom = await joinClient();
        const roomProjection = room.state.toJSON() as Record<string, unknown>;
        const allowedPublicRoomFields = [
          'version',
          'encounterId',
          'revision',
          'status',
          'round',
          'activationId',
          'actorUnitId',
          'deadlineAt',
          'initiativeOrder',
          'turnIndex',
          'nextRound',
          'nextRoundUnitIds',
          'outcomeReason',
          'winnerSideId',
          'map',
          'units',
          'motion',
          'eventLog',
          'sides',
          'parties',
          'admissionLight',
        ];
        expect(Object.keys(roomProjection).sort()).toEqual(allowedPublicRoomFields.toSorted());
        expect(room.state.admissionLight).toBe('');
        for (const privateField of [
          'setup',
          'seed',
          'controllableUnitIds',
          'selfAfk',
          'resumeRequestedAfterEpoch',
        ])
          expect(roomProjection).not.toHaveProperty(privateField);
        expect(room.state.sides).toBe('');
        expect(room.state.parties).toBe('');
        const stateResult = await sql<{
          readonly setup: combat.BattleSetupV2;
          readonly state: combat.BattleState;
        }>`
          select setup, state from encounters where id = ${encounterId}
        `.execute(database);
        const initial = stateResult.rows[0]?.state;
        if (initial?.activation === null || initial?.activation === undefined) {
          throw new Error('fixture activation missing');
        }
        const persistedSetup = stateResult.rows[0]?.setup;
        if (persistedSetup === undefined) throw new Error('fixture setup missing');
        expect(room.state.map.hexes.map(({ q, r }) => ({ q, r }))).toEqual(
          persistedSetup.map.hexes.toSorted(combat.compareHex).map(({ q, r }) => ({ q, r })),
        );
        expect(room.state.map.blocked.map(({ q, r }) => ({ q, r }))).toEqual(
          persistedSetup.map.blocked.toSorted(combat.compareHex).map(({ q, r }) => ({ q, r })),
        );
        expect(room.state.revision).toBe(0);
        expect(room.state.units.get('human-shield')).toMatchObject({ q: -2, r: 0 });
        const reconnectRoom = async () => {
          const reconnected = new Promise<void>((resolve) => room.onReconnect.once(resolve));
          room.reconnection.minUptime = 0;
          room.connection.close(CloseCode.MAY_TRY_RECONNECT);
          await reconnected;
        };
        await reconnectRoom();
        const recovered = await room.request<{ version: 1 }, EncounterControlGrantDto>(
          'get-control-grant',
          { version: 1 },
        );
        const actorId = room.state.actorUnitId;
        const activationId = room.state.activationId;
        expect(recovered).toMatchObject({ encounterId, revision: room.state.revision });
        expect(activationId).toBe(initial.activation.id);
        expect(recovered.controllableUnitIds).toContain(actorId);
        expect(actorId).toBe(initial.activation.unitId);
        const move = {
          version: 1,
          encounterId,
          commandId: randomUUID(),
          expectedRevision: recovered.revision,
          activationId,
          actorId,
          intent: { type: 'move', to: { q: -1, r: 0 } },
        };
        let receipt: EncounterCommandResponse | undefined;
        const unbind = room.onMessage('command-result', (value: EncounterCommandResponse) => {
          if (value.commandId === move.commandId) receipt = value;
        });
        try {
          room.send('command', move);
          await expect
            .poll(() => receipt)
            .toMatchObject({
              commandId: move.commandId,
              status: 'accepted',
              revision: 1,
            });
        } finally {
          unbind();
        }
        await expect.poll(() => room.state.revision).toBe(1);
        await expect.poll(() => secondRoom.state.revision).toBe(1);
        const replayed = await app.inject({
          method: 'POST',
          url: '/encounters/commands',
          headers: { cookie, origin: 'http://127.0.0.1:3107' },
          payload: move,
        });
        expect(replayed.statusCode, replayed.body).toBe(200);
        expect(replayed.json()).toEqual(receipt);
        expect(room.state.revision).toBe(1);
        expect(room.state.units.get('human-shield')).toMatchObject({ q: -1, r: 0 });
        const journal = JSON.parse(room.state.eventLog);
        expect(journal.events).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ type: 'battle.started', revision: 0 }),
            expect.objectContaining({ type: 'unit.moved', unitId: 'human-shield', revision: 1 }),
          ]),
        );
        const rejected = await app.inject({
          method: 'POST',
          url: '/encounters/commands',
          headers: { cookie, origin: 'http://127.0.0.1:3107' },
          payload: {
            version: 1,
            encounterId,
            commandId: randomUUID(),
            expectedRevision: 0,
            activationId: initial.activation.id,
            actorId: initial.activation.unitId,
            intent: { type: 'defend' },
          },
        });
        expect(rejected.statusCode, rejected.body).toBe(409);
        const readback = await app.inject({
          method: 'GET',
          url: `/encounters/${encounterId}/projection`,
          headers: { cookie },
        });
        expect(readback.statusCode, readback.body).toBe(200);
        expect(readback.json().eventLog).toEqual(journal);
        expect(JSON.parse(room.state.motion)).toEqual([
          {
            kind: 'move',
            unitId: 'human-shield',
            path: [
              { q: -2, r: 0 },
              { q: -1, r: 0 },
            ],
          },
        ]);
        const unbroadcast = await executeEncounterCommand(
          database,
          accountId,
          {
            version: 1,
            encounterId,
            commandId: randomUUID(),
            expectedRevision: 1,
            activationId: initial.activation.id,
            actorId: initial.activation.unitId,
            intent: { type: 'defend' },
          },
          true,
        );
        expect(unbroadcast.status).toBe('accepted');
        expect(room.state.revision).toBe(1);
        const grant = await room.request<{ version: 1 }, EncounterControlGrantDto>(
          'get-control-grant',
          {
            version: 1,
          },
        );
        expect(grant.revision).toBe(2);
        await vi.waitFor(() => expect(room.state.revision).toBe(grant.revision));
        expect(JSON.stringify(room.state.toJSON())).not.toContain('controllableUnitIds');
        // Use only accepted commands on the freshly created fixture to reach damaged HP.
        let damaged: combat.BattleState | undefined;
        let damagedDeadline = 0;
        for (let step = 0; step < 80; step += 1) {
          const saved = await sql<{
            state: combat.BattleState;
            deadline_at: Date | null;
            ai_wake_at: Date | null;
          }>`select state, deadline_at, ai_wake_at from encounters where id = ${encounterId}`.execute(
            database,
          );
          const current = saved.rows[0]!;
          const state = current.state;
          const actor = state.units.find((unit) => unit.id === state.activation?.unitId);
          if (!actor || !state.activation) throw new Error('Fixture ended before damage');
          if (actor.sideId === 'human') {
            expect(current.ai_wake_at).toBeNull();
            if (current.deadline_at === null) throw new Error('Human deadline missing');
            expect(Date.now()).toBeLessThan(current.deadline_at.getTime());
            if (
              state.units.some((unit) => unit.health > 0 && unit.health < unit.attributes.health)
            ) {
              damaged = state;
              damagedDeadline = current.deadline_at.getTime();
              break;
            }
            const command = combat.chooseAiCommand(state);
            const intent =
              command.type === 'move'
                ? { type: 'move' as const, to: command.to }
                : command.type === 'attack'
                  ? { type: 'attack' as const, targetId: command.targetId }
                  : { type: command.type };
            const response = await app.inject({
              method: 'POST',
              url: '/encounters/commands',
              headers: { cookie, origin: 'http://127.0.0.1:3107' },
              payload: {
                version: 1,
                encounterId,
                commandId: randomUUID(),
                expectedRevision: state.revision,
                activationId: state.activation.id,
                actorId: actor.id,
                intent,
              },
            });
            expect(response.json()).toMatchObject({ status: 'accepted' });
          } else {
            // The app's real worker owns AI execution; it may already have advanced.
            await expect
              .poll(
                () =>
                  database
                    .selectFrom('encounters')
                    .select(['revision', 'activation_id'])
                    .where('id', '=', encounterId!)
                    .executeTakeFirstOrThrow(),
                { timeout: 5_000 },
              )
              .not.toEqual({ revision: state.revision, activation_id: state.activation.id });
          }
        }
        if (!damaged) throw new Error('Legal fixture commands did not reach damaged HP');
        const expectedUnits = damaged.units.map((unit) => ({
          id: unit.id,
          sideId: unit.sideId,
          q: unit.position.q,
          r: unit.position.r,
          health: unit.health,
          maximumHealth: unit.attributes.health,
          armor: unit.armor,
          stamina: unit.stamina,
          morale: unit.morale,
          guarding: unit.guarding,
          weaponId: unit.weaponId,
          status: unit.status,
        }));
        const expectedRoomUnits = expectedUnits.map((unit) => ({
          ...unit,
          partyId: '',
          incapacitated: false,
          survived: false,
          injuryId: '',
          feasts: 0,
          eaten: false,
          exposed: false,
          panicking: false,
          threatTargetId: '',
          threatDamageMinimum: 0,
          threatDamageMaximum: 0,
          threatResponseReceived: false,
          weaponReachMinimum: 0,
          weaponReachMaximum: 0,
          weaponReachCells: [],
        }));
        expect(expectedUnits.every((unit) => unit.maximumHealth === 70)).toBe(true);
        const assertSnapshot = async (joined: typeof room) => {
          expect(Date.now()).toBeLessThan(damagedDeadline);
          await expect.poll(() => joined.state.revision).toBe(damaged!.revision);
          expect([...joined.state.units.values()].map((unit) => unit.toJSON())).toEqual(
            expectedRoomUnits,
          );
          const response = await app!.inject({
            method: 'GET',
            url: `/encounters/${encounterId}/projection`,
            headers: { cookie },
          });
          expect(response.statusCode, response.body).toBe(200);
          expect(response.json().revision).toBe(damaged!.revision);
          expect(response.json().units).toEqual(expectedUnits);
          expect(Date.now()).toBeLessThan(damagedDeadline);
        };
        await assertSnapshot(room);
        await assertSnapshot(secondRoom);
        await reconnectRoom();
        await assertSnapshot(room);
        // A fresh client and a reopened application/DB connection must keep that denominator.
        await assertSnapshot(await joinClient());
        for (const joined of joinedRooms.splice(0)) await joined.leave();
        await app.close();
        restartedDatabase = createDatabase(connectionString!);
        app = openApp(restartedDatabase);
        await app.ready();
        await assertSnapshot(await joinClient());
        expect(await verifyEncounterReplay(restartedDatabase, encounterId)).toBe(true);
        expect(Date.now()).toBeLessThan(damagedDeadline);
        process.stdout.write(
          'health-cap transport checkpoint ' +
            JSON.stringify({
              encounterId,
              revision: damaged.revision,
              activationId: damaged.activation?.id,
              deadlineAt: new Date(damagedDeadline).toISOString(),
              units: expectedUnits,
              twoClients: true,
              reconnect: true,
              ownedMoveAfterReconnect: true,
              appReopen: true,
              replay: true,
              retained: retainFixture,
            }) +
            '\n',
        );
      } finally {
        for (const joined of joinedRooms) await joined.leave();
        await app?.close();
        await restartedDatabase?.destroy();
        if (!retainFixture) {
          if (encounterId !== undefined) {
            await database
              .deleteFrom('encounter_receipts')
              .where('encounter_id', '=', encounterId)
              .execute();
            await database
              .deleteFrom('encounter_events')
              .where('encounter_id', '=', encounterId)
              .execute();
            await database
              .deleteFrom('encounter_commands')
              .where('encounter_id', '=', encounterId)
              .execute();
            await database
              .deleteFrom('encounter_ai_controllers')
              .where('encounter_id', '=', encounterId)
              .execute();
            await database
              .deleteFrom('encounter_participants')
              .where('encounter_id', '=', encounterId)
              .execute();
            await database.deleteFrom('encounters').where('id', '=', encounterId).execute();
          }
          await database
            .deleteFrom('identity_sessions')
            .where('token_digest', '=', tokenDigest)
            .execute();
          await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
        }
      }
    },
    30_000,
  );

  it.skipIf(connectionString === undefined)(
    'returns the committed receipt when the post-commit projection notification fails',
    async () => {
      const [database] = databases;
      if (database === undefined) throw new Error('database missing');
      const accountId = randomUUID();
      const token = randomUUID();
      const tokenDigest = createHash('sha256').update(token).digest();
      const issuer = `encounter-notify-test-${accountId}`;
      let encounterId: string | undefined;
      let app: ReturnType<typeof buildApp> | undefined;
      let notificationObservedRevision: number | undefined;
      try {
        await database
          .insertInto('identity_accounts')
          .values({ id: accountId, issuer, subject: 'owner' })
          .execute();
        await database
          .insertInto('identity_sessions')
          .values({
            token_digest: tokenDigest,
            account_id: accountId,
            expires_at: new Date(Date.now() + 60_000),
          })
          .execute();
        const config = loadServerConfig({
          DATABASE_URL: connectionString,
          OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
          OIDC_CLIENT_ID: 'warwrit-local',
          OIDC_CLIENT_SECRET: 'local-only-secret',
          OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
          PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
          HOST: '127.0.0.1',
          PORT: '3107',
          ENCOUNTER_FIXTURES: '1',
        });
        app = buildApp({
          logger: false,
          identity: { config: config.identity!, database },
          encounters: {
            database,
            fixtureAdmission: true,
            onCommandCommitted: async (committedEncounterId) => {
              const committed = await sql<{ readonly revision: number }>`
                select revision from encounters where id = ${committedEncounterId}
              `.execute(database);
              notificationObservedRevision = committed.rows[0]?.revision;
              throw new Error('test projection notification failure');
            },
          },
        });
        await app.ready();
        const fixture = await createFixtureEncounter(database, accountId);
        encounterId = fixture.encounterId;
        const stateResult = await sql<{ readonly state: combat.BattleState }>`
          select state from encounters where id = ${encounterId}
        `.execute(database);
        const initial = stateResult.rows[0]?.state;
        if (initial?.activation === null || initial?.activation === undefined) {
          throw new Error('fixture activation missing');
        }
        const response = await app.inject({
          method: 'POST',
          url: '/encounters/commands',
          headers: { cookie: `warwrit_session=${token}`, origin: 'http://127.0.0.1:3107' },
          payload: {
            version: 1,
            encounterId,
            commandId: randomUUID(),
            expectedRevision: 0,
            activationId: initial.activation.id,
            actorId: initial.activation.unitId,
            intent: { type: 'move', to: { q: -1, r: 0 } },
          },
        });
        expect(response.statusCode, response.body).toBe(200);
        const receipt = response.json() as EncounterCommandResponse;
        expect(receipt).toMatchObject({ status: 'accepted', revision: 1 });
        expect(notificationObservedRevision).toBe(1);
        const stored = await sql<{
          readonly resulting_revision: number;
          readonly response: EncounterCommandResponse;
        }>`
          select resulting_revision, response from encounter_receipts
          where encounter_id = ${encounterId}
        `.execute(database);
        expect(stored.rows).toEqual([{ resulting_revision: 1, response: receipt }]);
      } finally {
        await app?.close();
        if (encounterId !== undefined) {
          await database
            .deleteFrom('encounter_receipts')
            .where('encounter_id', '=', encounterId)
            .execute();
          await database
            .deleteFrom('encounter_events')
            .where('encounter_id', '=', encounterId)
            .execute();
          await database
            .deleteFrom('encounter_commands')
            .where('encounter_id', '=', encounterId)
            .execute();
          await database
            .deleteFrom('encounter_ai_controllers')
            .where('encounter_id', '=', encounterId)
            .execute();
          await database
            .deleteFrom('encounter_participants')
            .where('encounter_id', '=', encounterId)
            .execute();
          await database.deleteFrom('encounters').where('id', '=', encounterId).execute();
        }
        await database
          .deleteFrom('identity_sessions')
          .where('token_digest', '=', tokenDigest)
          .execute();
        await database.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      }
    },
  );
});

it.skipIf(connectionString === undefined)(
  'admits a mixed unarmed company through real JOIN and reloads the durable replay',
  async () => {
    const database = databases[0]!;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(database, true);
    const restoreClock = freezeCampaignClock();
    const setElapsed = (ms: number) =>
      database
        .updateTable('world_campaign_clocks')
        .set({ epoch_ms: String(Date.now() - ms) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
    try {
      let lastCommand: Record<string, unknown> | undefined;
      for (const actor of [owner, helper]) {
        // Both readiness orders fall in the same campaign tick, on opposite sides of sunset.
        await setElapsed(actor === owner ? 599_999 : 600_000);
        const read = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt',
          headers: actor.headers,
        });
        const command = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: read.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        };
        const joined = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: actor.headers,
          payload: command,
        });
        expect(joined.statusCode, joined.body).toBe(200);
        lastCommand = command;
      }
      const admission = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const encounter = await database
        .selectFrom('encounters')
        .selectAll()
        .where('id', '=', admission.encounter_id)
        .executeTakeFirstOrThrow();
      const setup = encounter.setup as unknown as combat.BattleSetupV3;
      expect(encounter.admission_light).toBe('NIGHT');
      expect(setup.rulesetId).toBe(combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID);
      expect(setup.units).toHaveLength(9);
      expect(setup.units.filter((unit) => unit.weaponId === 'fists')).toHaveLength(1);
      expect(setup.units.filter((unit) => unit.capabilities?.move === false)).toHaveLength(1);
      expect(await verifyEncounterReplay(database, admission.encounter_id)).toBe(true);
      const privateAccess = await readEncounterAccess(
        database,
        owner.accountId,
        admission.encounter_id,
      );
      expect(privateAccess).toBeDefined();
      for (const unit of privateAccess!.projection.units) {
        expect(Object.keys(unit).sort()).toEqual([
          'armor',
          'guarding',
          'health',
          'id',
          'maximumHealth',
          'morale',
          'panicking',
          'partyId',
          'q',
          'r',
          'sideId',
          'stamina',
          'status',
          'threat',
          'weaponId',
          ...(unit.weaponReach === undefined ? [] : ['weaponReach']),
        ]);
      }
      const unarmedSetupUnit = setup.units.find((unit) => unit.weaponId === 'fists');
      if (unarmedSetupUnit === undefined) throw new Error('unarmed fixture unit is missing');
      const publicUnarmedUnit = privateAccess!.projection.units.find(
        (unit) => unit.id === unarmedSetupUnit.id,
      );
      expect(publicUnarmedUnit).toMatchObject({
        armor: unarmedSetupUnit.initialPools.armor,
        guarding: false,
        morale: unarmedSetupUnit.initialPools.morale,
        stamina: unarmedSetupUnit.initialPools.stamina,
        weaponId: 'fists',
      });
      expect(JSON.stringify(privateAccess!.projection)).not.toContain('capabilities');
      expect(
        await readEncounterAccess(database, randomUUID(), admission.encounter_id),
      ).toBeUndefined();
      if (privateAccess!.controlGrant.actorActions) {
        expect(privateAccess!.controlGrant.controllableUnitIds).toContain(
          privateAccess!.controlGrant.actorActions.actorId,
        );
        expect(privateAccess!.controlGrant.actorActions.permittedIntents).toContain('wait');
      }

      const saved = await database
        .transaction()
        .execute((transaction) => loadCompanyAggregate(transaction, worldId, owner.companyId));
      expect(saved?.encounter.active?.binding.participants).toHaveLength(6);
      expect(saved?.encounter.active?.binding.setup.rulesetId).toBe(
        combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID,
      );
      for (const { projection } of saved!.encounter.active!.binding.participants)
        expect(projection).toMatchObject({ schemaVersion: 7, combatRulesetId: setup.rulesetId });
      const active = await app.inject({
        method: 'GET',
        url: '/encounters/active',
        headers: owner.headers,
      });
      expect(active.statusCode, active.body).toBe(200);
      expect(active.json().encounterId).toBe(admission.encounter_id);
      // A new application instance proves the stored contract receipt survives adapter reconstruction.
      const config = loadServerConfig({
        DATABASE_URL: connectionString,
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
        OIDC_CLIENT_SECRET: 'local-only-secret',
        OIDC_REDIRECT_URI: 'http://127.0.0.1:3108/auth/callback',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3108',
        HOST: '127.0.0.1',
        PORT: '3108',
      });
      const restarted = buildApp({
        identity: { config: config.identity!, database },
        company: { database, worldId },
        encounters: { database },
      });
      apps.push(restarted);
      await setElapsed(900_000);
      if (lastCommand === undefined) throw new Error('JOIN receipt command is missing');
      const replay = await restarted.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: helper.headers,
        payload: lastCommand,
      });
      expect(replay.statusCode, replay.body).toBe(200);
      for (const actor of [owner, helper]) {
        const snapshot = await restarted.inject({
          method: 'GET',
          url: `/encounters/${admission.encounter_id}/projection`,
          headers: actor.headers,
        });
        expect(snapshot.statusCode, snapshot.body).toBe(200);
        expect(snapshot.json().admissionLight).toBe('NIGHT');
      }
      const after = await database
        .selectFrom('encounters')
        .select(['revision', 'state', 'setup'])
        .where('id', '=', admission.encounter_id)
        .executeTakeFirstOrThrow();
      expect(after).toEqual({
        revision: encounter.revision,
        state: encounter.state,
        setup: encounter.setup,
      });
    } finally {
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);

it.skipIf(connectionString === undefined)(
  'admits JOIN while another participant holds its account before locking its company',
  async () => {
    const database = databases[0]!;
    const competingDatabase = databases[1]!;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(database, true);
    let signalAccountLocked!: (pid: number) => void;
    let rejectAccountLock!: (error: unknown) => void;
    const accountLocked = new Promise<number>((resolve, reject) => {
      signalAccountLocked = resolve;
      rejectAccountLock = reject;
    });
    let requestCompanyLock!: () => void;
    const companyLockRequested = new Promise<void>((resolve) => {
      requestCompanyLock = resolve;
    });
    let competing: Promise<unknown> | undefined;
    let joining: Promise<{ statusCode: number; body: string; json: () => unknown }> | undefined;
    try {
      const ownerRead = await app.inject({
        method: 'GET',
        url: '/contracts/first-hunt',
        headers: owner.headers,
      });
      const accepted = await app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: owner.headers,
        payload: {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: ownerRead.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: 'ci.m1.raider-standard.01' },
        },
      });
      expect(accepted.statusCode, accepted.body).toBe(200);
      const command = {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: accepted.json().publicRevision,
        type: 'JOIN',
        payload: { instanceId: 'ci.m1.raider-standard.01' },
      };
      // Real account -> company locking, matching ordinary account-scoped operations.
      // The competitor is a native SQL transaction, not a simulated HTTP response.
      competing = competingDatabase.transaction().execute(async (transaction) => {
        await transaction
          .selectFrom('identity_accounts')
          .select('id')
          .where('id', '=', owner.accountId)
          .forUpdate()
          .executeTakeFirstOrThrow();
        const process = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(
          transaction,
        );
        signalAccountLocked(process.rows[0]!.pid);
        await companyLockRequested;
        await transaction
          .selectFrom('company_snapshots')
          .select('company_id')
          .where('world_id', '=', worldId)
          .where('company_id', '=', owner.companyId)
          .forUpdate()
          .executeTakeFirstOrThrow();
      });
      // Attach a rejection handler immediately; failures still appear in the settled result below.
      void competing.catch(rejectAccountLock);
      const ownerPid = await accountLocked;
      joining = app
        .inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: command,
        })
        .then((response) => response);
      await vi.waitFor(
        async () => {
          const blocked = await sql<{ pid: number }>`
          select pid from pg_stat_activity
          where ${ownerPid} = any(pg_blocking_pids(pid))
        `.execute(database);
          expect(blocked.rows).toHaveLength(1);
        },
        { timeout: 5000, interval: 10 },
      );
      // Old JOIN already holds the company here and waits on the owner's FK account lock.
      // Fixed JOIN waits on the account before touching either company.
      requestCompanyLock();
      const [competitor, join] = await Promise.allSettled([competing, joining]);
      expect(competitor).toMatchObject({ status: 'fulfilled' });
      expect(join.status).toBe('fulfilled');
      if (join.status !== 'fulfilled') throw join.reason;
      expect(join.value.statusCode, join.value.body).toBe(200);
      const admission = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('world_id', '=', worldId)
        .execute();
      expect(admission).toHaveLength(1);
      const encounterId = admission[0]!.encounter_id;
      const participants = await database
        .selectFrom('encounter_participants')
        .select('account_id')
        .where('encounter_id', '=', encounterId)
        .execute();
      expect(participants.map((participant) => participant.account_id).sort()).toEqual(
        [owner.accountId, helper.accountId].sort(),
      );
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      const roots = await database
        .selectFrom('company_snapshots')
        .selectAll()
        .where('world_id', '=', worldId)
        .orderBy('company_id')
        .execute();
      const contract = await database
        .selectFrom('contract_instances')
        .selectAll()
        .where('world_id', '=', worldId)
        .orderBy('instance_id')
        .execute();
      const retry = await app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: helper.headers,
        payload: command,
      });
      expect(retry.statusCode).toBe(200);
      expect(retry.json()).toEqual(join.value.json());
      const conflicting = await app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: helper.headers,
        payload: { ...command, expectedPublicRevision: '999' },
      });
      expect(conflicting.statusCode).toBe(409);
      expect(conflicting.json()).toMatchObject({ ok: false, code: 'INVALID_COMMAND' });
      expect(
        await database
          .selectFrom('company_receipts')
          .select('receipt_id')
          .where('world_id', '=', worldId)
          .where('company_id', '=', helper.companyId)
          .where('command_id', '=', command.commandId)
          .execute(),
      ).toHaveLength(1);
      expect(
        await database
          .selectFrom('encounter_admissions')
          .selectAll()
          .where('world_id', '=', worldId)
          .execute(),
      ).toEqual(admission);
      expect(
        await database
          .selectFrom('company_snapshots')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('company_id')
          .execute(),
      ).toEqual(roots);
      expect(
        await database
          .selectFrom('contract_instances')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('instance_id')
          .execute(),
      ).toEqual(contract);
    } finally {
      requestCompanyLock();
      await Promise.allSettled([competing, joining]);
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  15000,
);

it.skipIf(connectionString === undefined)(
  'refuses an incomplete hand loadout without committing JOIN, then admits the equipped company',
  async () => {
    const database = databases[0]!;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
      database,
      false,
      randomUUID(),
      true,
    );
    const restoreClock = freezeCampaignClock();
    try {
      const contract = database
        .selectFrom('contract_instances')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID);
      await database
        .updateTable('contract_instances')
        .set({ helper_company_id: null })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID)
        .executeTakeFirstOrThrow();
      const root = owner.initial.economy;
      const leaderId = root.lifecycle.company!.currentLeaderId!;
      const physical = root.physical!;
      const shield = physical.items.find(
        (item) => item.definitionId === 'shield' && item.equipped?.characterId === leaderId,
      )!;
      const stowShield = (items: typeof physical.items) =>
        items.map((item) => (item.itemId === shield.itemId ? { ...item, equipped: null } : item));
      const incomplete = combat.readCompanyCombatAggregateState({
        ...owner.initial,
        economy: {
          ...root,
          physical: {
            ...physical,
            items: stowShield(physical.items),
            knowledge: {
              ...physical.knowledge,
              itemSnapshots: stowShield(physical.knowledge.itemSnapshots),
            },
          },
        },
      });
      const ownerSnapshot = database
        .selectFrom('company_snapshots')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', '=', owner.companyId);
      await database
        .updateTable('company_snapshots')
        .set({ state: incomplete })
        .where('world_id', '=', worldId)
        .where('company_id', '=', owner.companyId)
        .executeTakeFirstOrThrow();
      const before = await ownerSnapshot.executeTakeFirstOrThrow();
      const acceptedContract = await contract.executeTakeFirstOrThrow();
      const join = () =>
        app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: acceptedContract.revision,
            type: 'JOIN',
            payload: { instanceId: FIRST_HUNT_INSTANCE_ID },
          },
        });
      const refused = await join();
      expect(refused.statusCode, refused.body).toBe(409);
      expect(refused.json()).toMatchObject({ ok: false, code: 'INCOMPLETE_LOADOUT' });
      expect(await ownerSnapshot.executeTakeFirstOrThrow()).toEqual(before);
      expect(await contract.executeTakeFirstOrThrow()).toEqual(acceptedContract);

      const equipped = await app.inject({
        method: 'POST',
        url: '/company/commands',
        headers: owner.headers,
        payload: {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: before.public_revision,
          type: 'EquipItem',
          payload: { characterId: leaderId, itemId: shield.itemId, slotId: 'OFF_HAND' },
        },
      });
      expect(equipped.statusCode, equipped.body).toBe(200);
      const retry = await join();
      expect(retry.statusCode, retry.body).toBe(200);
      expect(retry.json()).toMatchObject({ ok: true });
      expect(
        await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .execute(),
      ).toHaveLength(1);
    } finally {
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
);

/** Rearm a party leader and set the learned level and choices on both truth and observation. */
function trainLeader(
  actor: FirstHuntJoinActor,
  weapon: 'spear' | 'bow',
  levels: Readonly<Record<string, number>>,
  perks: readonly string[],
): combat.CompanyCombatAggregateState {
  const { economy } = actor.initial;
  const leaderId = economy.lifecycle.company!.currentLeaderId;
  const physical = economy.physical!;
  const rearm = (items: typeof physical.items) =>
    items.map((item) =>
      item.equipped?.characterId === leaderId && item.definitionId === 'bow'
        ? { ...item, definitionId: weapon }
        : item,
    );
  const known = economy.lifecycle.knowledge;
  return combat.readCompanyCombatAggregateState({
    ...actor.initial,
    economy: {
      ...economy,
      lifecycle: {
        ...economy.lifecycle,
        characters: economy.lifecycle.characters.map((person) =>
          person.identity.characterId === leaderId
            ? {
                ...person,
                perks: [...perks],
                skills: {
                  ...person.skills,
                  ...Object.fromEntries(
                    Object.entries(levels).map(([id, level]) => [
                      id,
                      combat.initialSkillProgress(level, `training-${id}`),
                    ]),
                  ),
                },
              }
            : person,
        ),
        knowledge: {
          ...known,
          characters: known.characters.map((person) =>
            person.identity.characterId === leaderId
              ? { ...person, perks: [...perks], skills: { ...person.skills, ...levels } }
              : person,
          ),
        },
      },
      physical: {
        ...physical,
        items: rearm(physical.items),
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: rearm(physical.knowledge.itemSnapshots),
        },
      },
    },
  });
}

it.skipIf(connectionString === undefined)(
  'lets a spearman learn two orders and use each across a reload beside an old save',
  async () => {
    const database = databases[0]!;
    let identityIndex = 0;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
      database,
      false,
      'world.test.two-orders',
      true,
      false,
      undefined,
      true,
      () => `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`,
    );
    const restoreClock = freezeCampaignClock();
    try {
      const retired = ['v3-technique-aimed-shot', 'v2-archery-5-b'];
      for (const [actor, state] of [
        [owner, trainLeader(owner, 'spear', { polearms: 5, defense: 3 }, [])],
        [helper, trainLeader(helper, 'bow', { archery: 5, defense: 3 }, retired)],
      ] as const)
        await database
          .updateTable('company_snapshots')
          .set({ state })
          .where('world_id', '=', worldId)
          .where('company_id', '=', actor.companyId)
          .executeTakeFirstOrThrow();
      const readCompany = async (actor: FirstHuntJoinActor) => {
        const read = await app.inject({ method: 'GET', url: '/company', headers: actor.headers });
        expect(read.statusCode, read.body).toBe(200);
        const company = read.json().company as CompanySummaryDto;
        return {
          company,
          leader: company.characters.find((entry) => entry.characterId === company.leaderId)!,
        };
      };
      const choose = async (perkId: string, milestone: number) => {
        const { company } = await readCompany(owner);
        return app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 2,
            commandId: randomUUID(),
            expectedPublicRevision: company.revision,
            type: 'ChoosePerk',
            payload: { characterId: company.leaderId, perkId, milestone },
          },
        });
      };
      const offered = (await readCompany(owner)).leader.perkChoices!.map(({ perkId }) => perkId);
      expect(offered).toEqual(
        expect.arrayContaining([
          'v3-technique-shield-brace',
          'v3-technique-rally',
          'v4-polearms-5-reach-thrust',
          'v4-polearms-5-accuracy',
        ]),
      );
      expect(offered.some((id) => combat.RETIRED_PERK_IDS.has(id))).toBe(false);
      for (const [perkId, milestone, status] of [
        ['v3-technique-reach-thrust', 3, 409],
        ['v3-technique-rally', 3, 200],
        ['v4-polearms-5-reach-thrust', 5, 200],
        ['v4-polearms-5-accuracy', 5, 409],
      ] as const) {
        const response = await choose(perkId, milestone);
        expect(response.statusCode, `${perkId}: ${response.body}`).toBe(status);
      }
      const spearman = (await readCompany(owner)).leader;
      expect(spearman.perkIds).toEqual(['v3-technique-rally', 'v4-polearms-5-reach-thrust']);
      const veteran = await readCompany(helper);
      expect(veteran.leader.perkIds).toEqual(retired);
      expect(veteran.company.perkCatalogue!.map(({ perkId }) => perkId)).toEqual(
        expect.arrayContaining(retired),
      );
      expect(veteran.leader.closedPerkIds).toEqual(
        expect.arrayContaining(['v3-technique-rally', 'v4-archery-5-aimed-shot']),
      );

      for (const actor of [owner, helper]) {
        const board = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
          headers: actor.headers,
        });
        const joined = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: actor.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: board.json().publicRevision,
            type: 'JOIN',
            payload: { instanceId: 'ci.m1.wolf-trail.01' },
          },
        });
        expect(joined.statusCode, joined.body).toBe(200);
      }
      const { encounter_id: encounterId, binding } = await database
        .selectFrom('encounter_admissions')
        .select(['encounter_id', 'binding'])
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const participants = (binding as combat.FrozenEncounterBinding).participants;
      const unitOf = (characterId: string) =>
        participants.find(({ projection }) => projection.characterId === characterId)!;
      expect(unitOf(spearman.characterId).projection).toMatchObject({
        skillRanks: { rally: 1, 'reach-thrust': 1 },
      });
      expect(unitOf(veteran.leader.characterId).projection).toMatchObject({
        skillRanks: { 'aimed-shot': 1 },
        attributes: { stamina: 84 },
      });

      const used: string[] = [];
      for (let step = 0; step < 120 && used.length < 2; step += 1) {
        // Every step reads through a new connection, as a restarted server would.
        const reopened = createDatabase(connectionString!);
        try {
          const { state: saved } = await reopened
            .selectFrom('encounters')
            .select('state')
            .where('id', '=', encounterId)
            .executeTakeFirstOrThrow();
          const state = saved as combat.BattleState;
          const wakes = (
            await listDueEncounterAiWakes(reopened, new Date(Date.now() + 60_000))
          ).filter((wake) => wake.encounterId === encounterId);
          if (wakes.length) {
            for (const wake of wakes) await executeEncounterAiWake(reopened, wake);
            continue;
          }
          const activation = state.activation!;
          const actor = [owner, helper].find(({ companyId }) =>
            participants.some(
              (entry) => entry.unitId === activation.unitId && entry.companyId === companyId,
            ),
          )!;
          const tactical = (await readEncounterAccess(reopened, actor.accountId, encounterId))!
            .controlGrant.tactical!;
          let intent: EncounterCommandDto['intent'] = { type: 'wait' };
          if (
            tactical.actorId === unitOf(spearman.characterId).unitId &&
            !combat.isCombatPanicked(
              state,
              state.units.find(({ id }) => id === tactical.actorId)!,
            )
          ) {
            const [thrust, rally] = tactical.techniques!;
            expect(thrust).toMatchObject({
              skillId: 'reach-thrust',
              actionPointCost: 4,
              staminaCost: 20,
            });
            expect(rally).toMatchObject({ skillId: 'rally', actionPointCost: 2, staminaCost: 14 });
            const actorSide = state.units.find(({ id }) => id === tactical.actorId)!.sideId;
            const side = (id: string) => state.units.find((unit) => unit.id === id)!.sideId;
            expect(thrust!.targets.every(({ targetId }) => side(targetId) !== actorSide)).toBe(
              true,
            );
            expect(rally!.targets.every(({ targetId }) => side(targetId) === actorSide)).toBe(true);
            if (tactical.actionPoints < 4) expect(thrust!.refusal).toBe('ACTION_POINTS');
            const next = used.includes('rally') ? thrust! : rally!;
            if (next.targets[0]) {
              intent = {
                type: 'use-skill',
                skillId: next.skillId,
                targetId: next.targets[0].targetId,
              };
              used.push(next.skillId);
            }
          }
          const response = await app.inject({
            method: 'POST',
            url: '/encounters/commands',
            headers: actor.headers,
            payload: {
              version: 2,
              encounterId,
              commandId: randomUUID(),
              expectedRevision: state.revision,
              activationId: activation.id,
              actorId: activation.unitId,
              intent,
            },
          });
          expect(response.json(), response.body).toMatchObject({ status: 'accepted' });
          if (intent.type === 'use-skill')
            expect(await verifyEncounterReplay(reopened, encounterId)).toBe(true);
        } finally {
          await reopened.destroy();
        }
      }
      expect(used).toEqual(['rally', 'reach-thrust']);

      await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
      expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(encounterId);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      for (const [actor, perks] of [
        [owner, spearman.perkIds],
        [helper, retired],
      ] as const) {
        const root = await database
          .transaction()
          .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
        expect(root?.encounter.active).toBeNull();
        expect(root?.encounter.completed).toHaveLength(1);
        expect((await readCompany(actor)).leader.perkIds).toEqual(perks);
      }
    } finally {
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);

it.skipIf(connectionString === undefined).each([
  { huntName: 'Wolf Trail', huntInstanceId: 'ci.m1.wolf-trail.01', qaOffsetMs: 0 },
  {
    huntName: 'Wolf Trail with aimed shot',
    huntInstanceId: 'ci.m1.wolf-trail.01',
    qaOffsetMs: 0,
    aimed: true,
  },
  { huntName: 'Wolf Trail', huntInstanceId: 'ci.m1.wolf-trail.01', qaOffsetMs: 2160000 },
  { huntName: 'Wolf Trail', huntInstanceId: 'ci.m1.wolf-trail.01', qaOffsetMs: 650000 },
  { huntName: 'Whose Wolves', huntInstanceId: combat.WHOSE_WOLVES_INSTANCE_ID, qaOffsetMs: 0 },
  { huntName: 'Savva', huntInstanceId: 'ci.m1.not-one-pack.01', qaOffsetMs: 0 },
  {
    huntName: 'Toll Post',
    huntInstanceId: 'ci.m1.toll-post.01',
    courierId: 'ci.m1.toll-notice.01',
    qaOffsetMs: 0,
  },
  {
    huntName: 'River Camp',
    courierId: 'ci.m1.river-arrows.01',
    huntInstanceId: 'ci.m1.river-camp.01',
    qaOffsetMs: 0,
    aimed: true,
    fixtureWorld: 'world.test.river-camp-4',
  },
  { huntName: 'Bank raid', huntInstanceId: combat.RAID_CAMP_INSTANCE_ID, qaOffsetMs: 0 },
  {
    huntName: 'Sheepfold',
    huntInstanceId: 'ci.m1.sheepfold.01',
    courierId: 'ci.m1.fold-bells.01',
    qaOffsetMs: 650000,
  },
])(
  'records admitted hunts and round-trips the V7 profile map through real JOIN and terminal proof for $huntName (QA offset $qaOffsetMs)',
  async ({ huntInstanceId, qaOffsetMs, aimed = false, fixtureWorld, courierId }) => {
    const database = databases[0]!;
    const huntProfile = combat.HUNT_PROFILES.find(
      (profile) => profile.instanceId === huntInstanceId,
    )!;
    const whoseWolvesCase = huntInstanceId === combat.WHOSE_WOLVES_INSTANCE_ID;
    // The world selects battle RNG, and participant IDs break tactical ties.
    // This settlement scenario needs a reproducible supported terminal outcome.
    let identityIndex = 0;
    const createFixtureId = () =>
      `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
      database,
      false,
      fixtureWorld ?? 'world.test.wolf-bridge-v5-terminal',
      true,
      false,
      undefined,
      true,
      createFixtureId,
      true,
      huntInstanceId,
    );
    const restoreClock = freezeCampaignClock();
    try {
      if (huntInstanceId === combat.RAID_CAMP_INSTANCE_ID) {
        // A retained world with the raid already recorded but no corresponding fight.
        const killed = combat.settleWhoseWolvesKill(combat.emptyWhoseWolvesQuestState(), {
          companyId: owner.companyId,
          sourceEventId: 'earlier-kill',
          atTick: '0',
        })!;
        await database
          .updateTable('world_hunt_states')
          .set({ quest_state: combat.matureWhoseWolvesRaid(killed, '7000')! })
          .where('world_id', '=', worldId)
          .where('instance_id', '=', combat.WHOSE_WOLVES_INSTANCE_ID)
          .execute();
        await setFirstHuntWorldTick(
          database,
          worldId,
          7000,
          owner.initial.economy.lifecycle.campaignTick,
        );
        for (const actor of [owner, helper]) {
          const board = await app.inject({
            method: 'GET',
            url: '/contracts/hunts',
            headers: actor.headers,
          });
          const offer = board
            .json()
            .hunts.find(
              (entry: { contract: { instanceId: string } }) =>
                entry.contract.instanceId === huntInstanceId,
            );
          const accepted = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId: randomUUID(),
              expectedPublicRevision: offer.publicRevision,
              type: actor === owner ? 'ACCEPT' : 'HELP',
              payload: { instanceId: huntInstanceId, termsDigest: offer.contract.termsDigest },
            },
          });
          expect(accepted.json(), accepted.body).toMatchObject({ ok: true });
        }
      }
      if (huntProfile.nightOnly) {
        const daylight = await app.inject({
          method: 'GET',
          url: `/contracts/first-hunt?instanceId=${huntInstanceId}`,
          headers: owner.headers,
        });
        const refused = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: daylight.json().publicRevision,
            type: 'JOIN',
            payload: { instanceId: huntInstanceId },
          },
        });
        expect(refused.json()).toMatchObject({ ok: false, code: 'NOT_AVAILABLE' });
        expect(
          await database
            .selectFrom('encounters')
            .select('id')
            .where('world_id', '=', worldId)
            .execute(),
        ).toEqual([]);
      }
      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(qaOffsetMs) })
        .where('world_id', '=', worldId)
        .execute();
      const anonymous = await app.inject({ method: 'GET', url: '/company/field-guide' });
      expect(anonymous.statusCode).toBe(401);
      const emptyGuide = await app.inject({
        method: 'GET',
        url: '/company/field-guide',
        headers: helper.headers,
      });
      expect(emptyGuide.statusCode, emptyGuide.body).toBe(200);
      expect(emptyGuide.headers['cache-control']).toBe('private, no-store');
      expect(emptyGuide.json()).toEqual({ companyId: helper.companyId, entries: [] });
      const joinHunt = async (actor: FirstHuntJoinActor) => {
        const read = await app.inject({
          method: 'GET',
          url: `/contracts/first-hunt?instanceId=${huntInstanceId}`,
          headers: actor.headers,
        });
        expect(read.statusCode, read.body).toBe(200);
        const payload = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: read.json().publicRevision,
          type: 'JOIN',
          payload: { instanceId: huntInstanceId },
        };
        const submit = () =>
          app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload,
          });
        const response = await submit();
        expect(response.statusCode, response.body).toBe(200);
        return { submit, response };
      };
      for (const actor of [owner, helper]) {
        if (aimed) {
          await database
            .updateTable('company_snapshots')
            .set({ state: trainLeader(actor, 'bow', { archery: 5 }, []) })
            .where('world_id', '=', worldId)
            .where('company_id', '=', actor.companyId)
            .executeTakeFirstOrThrow();
          const readCompany = async () =>
            (await app.inject({ method: 'GET', url: '/company', headers: actor.headers })).json()
              .company;
          const before = await readCompany();
          const learned = await app.inject({
            method: 'POST',
            url: '/company/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 2,
              commandId: randomUUID(),
              expectedPublicRevision: before.revision,
              type: 'ChoosePerk',
              payload: {
                characterId: before.leaderId,
                perkId: 'v4-archery-5-aimed-shot',
                milestone: 5,
              },
            },
          });
          expect(learned.statusCode, learned.body).toBe(200);
          expect((await readCompany()).characters).toContainEqual(
            expect.objectContaining({
              characterId: before.leaderId,
              perkIds: expect.arrayContaining(['v4-archery-5-aimed-shot']),
            }),
          );
        }
        await joinHunt(actor);
      }
      const admission = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      let encounterId = admission.encounter_id;
      const saved = await database
        .selectFrom('encounters')
        .selectAll()
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const savedSetup = saved.setup as combat.BattleSetupV3;
      const savedBinding = admission.binding as combat.FrozenEncounterBinding;
      const expectedLight = qaOffsetMs === 650_000 ? 'NIGHT' : 'DAY';
      expect(saved.admission_light).toBe(expectedLight);
      expect(saved.schema_version).toBe(3);
      expect(savedSetup.schemaVersion).toBe(3);
      expect(savedSetup.rulesetId).toBe(combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID);
      expect(savedSetup.map).toEqual(huntProfile.combatMap);
      expect(savedBinding.setup.map).toEqual(huntProfile.combatMap);
      expect((saved.state as combat.BattleState).map).toEqual(huntProfile.combatMap);
      expect(savedSetup.parties.filter((party) => party.kind === 'player')).toHaveLength(2);
      expect(savedSetup.parties.filter((party) => party.kind === 'npc')).toHaveLength(1);
      for (const actor of [owner, helper]) {
        expect(savedSetup.parties).toContainEqual({
          id: `player:${JSON.stringify([actor.companyId, actor.partyId])}`,
          sideId: 'first-hunt-companies',
          kind: 'player',
          controllerId: actor.companyId,
        });
      }
      expect((saved.state as combat.BattleState).rulesetId).toBe(savedSetup.rulesetId);
      expect(savedBinding.setup.rulesetId).toBe(savedSetup.rulesetId);
      for (const actor of [owner, helper]) {
        const guide = await app.inject({
          method: 'GET',
          url: '/company/field-guide',
          headers: actor.headers,
        });
        expect(guide.statusCode, guide.body).toBe(200);
        expect(guide.json()).toEqual({
          companyId: actor.companyId,
          entries:
            huntProfile.proofDefinitionId === 'wolf-pelt-trophy'
              ? [{ speciesId: 'wolf', encounterCount: 1 }]
              : [],
        });
      }
      for (const actor of [owner, helper]) {
        const root = await database
          .transaction()
          .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
        expect(root?.encounter.active?.binding).toEqual(admission.binding);
        expect(
          root?.encounter.active?.binding.participants.every(
            ({ projection }) =>
              projection.schemaVersion === 7 && projection.combatRulesetId === savedSetup.rulesetId,
          ),
        ).toBe(true);
        const access = await readEncounterAccess(database, actor.accountId, encounterId);
        expect(access?.projection.admissionLight).toBe(expectedLight);
        expect(access?.projection.map).toEqual(huntProfile.combatMap);
        expect(access?.projection.sides).toEqual(savedSetup.sides);
        expect(access?.projection.parties).toEqual(
          savedSetup.parties.map(({ id, sideId, kind }) => ({ id, sideId, kind })),
        );
        expect(access?.projection.units.map(({ id, partyId }) => ({ id, partyId }))).toEqual(
          (saved.state as combat.BattleState).units.map(({ id, partyId }) => ({ id, partyId })),
        );
        expect(access?.controlGrant.controllableUnitIds.toSorted()).toEqual(
          savedBinding.participants
            .filter((participant) => participant.companyId === actor.companyId)
            .map((participant) => participant.unitId)
            .toSorted(),
        );
      }
      let shotReceipt: EncounterCommandResponse | undefined;
      let shotRequest: Parameters<typeof executeEncounterCommand>[2] | undefined;
      let controller: FirstHuntJoinActor | undefined;
      // Advance actual hostile AI wakes; never replace setup, state, policies or journals.
      for (let step = 0; step < 40 && !shotReceipt; step += 1) {
        const row = await database
          .selectFrom('encounters')
          .selectAll()
          .where('id', '=', encounterId)
          .executeTakeFirstOrThrow();
        const state = row.state as combat.BattleState;
        for (const actor of [owner, helper]) {
          const access = await readEncounterAccess(database, actor.accountId, encounterId);
          const tactical = access?.controlGrant.tactical;
          if (
            !tactical ||
            tactical.actionPoints !== 4 ||
            state.units.find((unit) => unit.id === tactical.actorId)?.weaponId !== 'bow'
          )
            continue;
          if (aimed) {
            expect(tactical.techniques).toMatchObject([
              { skillId: 'aimed-shot', actionPointCost: 4, staminaCost: 24 },
            ]);
            const shot = tactical.techniques![0]!.targets[0];
            if (!shot) continue;
            expect(shot.hitChance).toBeGreaterThan(0);
            controller = actor;
            shotRequest = {
              version: 2,
              encounterId,
              commandId: randomUUID(),
              expectedRevision: state.revision,
              activationId: tactical.activationId,
              actorId: tactical.actorId,
              intent: { type: 'use-skill', skillId: 'aimed-shot', targetId: shot.targetId },
            };
            const response = await app.inject({
              method: 'POST',
              url: '/encounters/commands',
              headers: actor.headers,
              payload: shotRequest,
            });
            expect(response.statusCode, response.body).toBe(200);
            shotReceipt = response.json<EncounterCommandResponse>();
            expect(shotReceipt.status).toBe('accepted');
            break;
          }
          const move = tactical.moves.find((option) => {
            if (option.actionPointCost !== 1) return false;
            const trial = combat.applyCombatCommand(state, {
              commandId: combat.commandId('choose-supplied-step'),
              activationId: tactical.activationId,
              actorId: combat.unitId(tactical.actorId),
              type: 'move',
              to: option.to,
            });
            return trial.ok && combat.previewCombatAttacks(trial.state).length > 0;
          });
          if (!move) continue;
          expect(move.attackAffordableAfter).toBe(true);
          controller = actor;
          const moved = await app.inject({
            method: 'POST',
            url: '/encounters/commands',
            headers: actor.headers,
            payload: {
              version: 1,
              encounterId,
              commandId: randomUUID(),
              expectedRevision: state.revision,
              activationId: tactical.activationId,
              actorId: tactical.actorId,
              intent: { type: 'move', to: move.to },
            },
          });
          expect(moved.statusCode, moved.body).toBe(200);
          expect(moved.json().status).toBe('accepted');
          const afterMove = await readEncounterAccess(database, actor.accountId, encounterId);
          const grant = afterMove!.controlGrant.tactical!;
          expect(grant).toMatchObject({
            actionPoints: 3,
            activationId: tactical.activationId,
            actorId: tactical.actorId,
          });
          const shot = grant.attacks[0]!;
          expect(shot).toMatchObject({ actionPointCost: 3, staminaCost: 16 });
          expect(grant.moves.every((option) => option.attackAffordableAfter === false)).toBe(true);
          shotRequest = {
            version: 1,
            encounterId,
            commandId: randomUUID(),
            expectedRevision: moved.json().revision,
            activationId: grant.activationId,
            actorId: grant.actorId,
            intent: { type: 'attack', targetId: shot.targetId },
          };
          const attacked = await app.inject({
            method: 'POST',
            url: '/encounters/commands',
            headers: actor.headers,
            payload: shotRequest,
          });
          expect(attacked.statusCode, attacked.body).toBe(200);
          shotReceipt = attacked.json<EncounterCommandResponse>();
          expect(shotReceipt.status).toBe('accepted');
          const shotState = await database
            .selectFrom('encounters')
            .select('state')
            .where('id', '=', encounterId)
            .executeTakeFirstOrThrow();
          expect(
            (shotState.state as combat.BattleState).units.find((unit) => unit.id === grant.actorId)!
              .stamina,
          ).toBe(grant.stamina - 16);
          break;
        }
        if (shotReceipt) break;
        // Other owned fighters retain their original swords. Advance their turns
        // with native waits until the opening-generated bow leader can act.
        const waiting = [owner, helper].find((actor) =>
          savedBinding.participants.some(
            (participant) =>
              participant.companyId === actor.companyId &&
              participant.unitId === state.activation?.unitId,
          ),
        );
        if (waiting) {
          const waited = await app.inject({
            method: 'POST',
            url: '/encounters/commands',
            headers: waiting.headers,
            payload: {
              version: 1,
              encounterId,
              commandId: randomUUID(),
              expectedRevision: state.revision,
              activationId: state.activation!.id,
              actorId: state.activation!.unitId,
              intent: { type: 'wait' },
            },
          });
          expect(waited.statusCode, waited.body).toBe(200);
          expect(waited.json().status).toBe('accepted');
          continue;
        }
        const wakes = (
          await listDueEncounterAiWakes(database, new Date(Date.now() + 60_000))
        ).filter((wake) => wake.encounterId === encounterId);
        expect(
          wakes.length,
          'fixture must reach an owned bow activation via real AI',
        ).toBeGreaterThan(0);
        for (const wake of wakes) await executeEncounterAiWake(database, wake);
      }
      expect(shotRequest).toBeDefined();
      expect(controller).toBeDefined();
      const reopened = createDatabase(connectionString!);
      try {
        expect(await verifyEncounterReplay(reopened, encounterId)).toBe(true);
        expect(
          await executeEncounterCommand(reopened, controller!.accountId, shotRequest!),
        ).toEqual(shotReceipt);
        const receipts = await reopened
          .selectFrom('encounter_receipts')
          .selectAll()
          .where('encounter_id', '=', encounterId)
          .where('command_id', '=', shotRequest!.commandId)
          .execute();
        expect(receipts).toHaveLength(1);
        const active = await app.inject({
          method: 'GET',
          url: '/encounters/active',
          headers: controller!.headers,
        });
        expect(active.statusCode, active.body).toBe(200);
        expect(active.json().encounterId).toBe(encounterId);
        const reloaded = await reopened
          .selectFrom('encounters')
          .select(['setup', 'state'])
          .where('id', '=', encounterId)
          .executeTakeFirstOrThrow();
        expect(reloaded.setup).toEqual(saved.setup);
        expect((reloaded.state as combat.BattleState).rulesetId).toBe(savedSetup.rulesetId);
      } finally {
        await reopened.destroy();
      }
      await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
      const terminalBattle = await database
        .selectFrom('encounters')
        .select('state')
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const terminalUnits = (terminalBattle.state as combat.BattleState).units;
      if (whoseWolvesCase) {
        const livingRetreats = terminalUnits.filter(
          (unit) => unit.sideId !== 'first-hunt-companies' && unit.status === 'retreated',
        );
        expect(livingRetreats.map((unit) => unit.id).toSorted()).toEqual(
          ['world.wolf.tikhaya-gat.03', 'world.wolf.tikhaya-gat.04'].toSorted(),
        );
        expect(livingRetreats.find((unit) => unit.id === 'world.wolf.tikhaya-gat.04')?.morale).toBe(
          0,
        );
      } else {
        expect(
          terminalUnits
            .filter((unit) => unit.sideId !== 'first-hunt-companies')
            .every((unit) => unit.status === 'dead'),
          JSON.stringify({ worldId, seed: savedSetup.seed, terminalUnits }),
        ).toBe(true);
      }
      const applyVictoryEffects = async (targetEncounterId: string) => {
        const applied = await applyPendingFirstHuntTerminalEffects(database);
        if (applied.includes(targetEncounterId)) return;
        // Victory can still require the real owner to choose a fallen leader's successor.
        for (const actor of [owner, helper]) {
          const leadership = await app.inject({
            method: 'GET',
            url: `/encounters/${targetEncounterId}/leadership`,
            headers: actor.headers,
          });
          expect(leadership.statusCode, leadership.body).toBe(200);
          const view = leadership.json();
          if (!view.required) continue;
          expect(view.candidates.length).toBeGreaterThan(0);
          const chosen = await app.inject({
            method: 'POST',
            url: `/encounters/${targetEncounterId}/leadership`,
            headers: actor.headers,
            payload: {
              version: 1,
              candidateId: view.candidates[0].characterId,
              mode: 'PERMANENT',
            },
          });
          expect(chosen.statusCode, chosen.body).toBe(202);
        }
        expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(targetEncounterId);
      };
      await applyVictoryEffects(encounterId);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      let attempts = 1;
      let settlementTerminalBattle = terminalBattle;
      if (whoseWolvesCase) {
        const readSavedSurvivors = async () => {
          const world = await database
            .selectFrom('world_hunt_states')
            .select('hostiles')
            .where('world_id', '=', worldId)
            .where('instance_id', '=', huntInstanceId)
            .executeTakeFirstOrThrow();
          const hostiles = world.hostiles as {
            entityId: string;
            currentPools: combat.CombatInitialPoolsV2;
          }[];
          return hostiles
            .filter(({ currentPools }) => currentPools.health > 0)
            .map(({ entityId, currentPools }) => ({ entityId, currentPools }));
        };
        let savedSurvivors = await readSavedSurvivors();
        expect(savedSurvivors.map(({ entityId }) => entityId)).toEqual([
          'world.wolf.tikhaya-gat.03',
          'world.wolf.tikhaya-gat.04',
        ]);
        // It fled at zero. Before the rematch it finds its nerve again.
        expect(savedSurvivors[1]!.currentPools.morale).toBeGreaterThan(20);
        while (savedSurvivors.length > 0 && attempts < 4) {
          expect(
            await database
              .selectFrom('world_proof_claims')
              .select('item_id')
              .where('encounter_id', '=', encounterId)
              .execute(),
          ).toEqual([]);
          const ownerRematch = await joinHunt(owner);
          const helperRematch = await joinHunt(helper);
          for (const { submit, response } of [ownerRematch, helperRematch]) {
            const replay = await submit();
            expect(replay.statusCode, replay.body).toBe(200);
            expect(replay.json()).toEqual(response.json());
          }
          const rematch = await database
            .selectFrom('encounter_admissions')
            .selectAll()
            .where('world_id', '=', worldId)
            .where('is_current', '=', true)
            .executeTakeFirstOrThrow();
          attempts += 1;
          expect(rematch.attempt_no).toBe(attempts);
          expect(rematch.encounter_id).not.toBe(encounterId);
          encounterId = rematch.encounter_id;
          const setup = (
            await database
              .selectFrom('encounters')
              .select('setup')
              .where('id', '=', encounterId)
              .executeTakeFirstOrThrow()
          ).setup as combat.BattleSetupV3;
          const hostileSetup = setup.units.filter((unit) => unit.sideId === 'first-hunt-hostiles');
          const allies = setup.units.filter((unit) => unit.sideId === 'first-hunt-companies');
          expect(allies.map((unit) => unit.position)).toEqual(
            huntProfile.repeatAlliedSlots!.slice(0, allies.length),
          );
          expect(hostileSetup.map((unit) => unit.position)).toEqual(
            huntProfile.repeatHostileSlots!.slice(0, savedSurvivors.length),
          );
          expect(
            hostileSetup.map((unit) => ({ entityId: unit.id, currentPools: unit.initialPools })),
          ).toEqual(savedSurvivors);
          await playFirstHuntToVictory(database, app, encounterId, [owner, helper]);
          await applyVictoryEffects(encounterId);
          expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
          settlementTerminalBattle = await database
            .selectFrom('encounters')
            .select('state')
            .where('id', '=', encounterId)
            .executeTakeFirstOrThrow();
          const terminalHostiles = (
            settlementTerminalBattle.state as combat.BattleState
          ).units.filter((unit) => unit.sideId === 'first-hunt-hostiles');
          savedSurvivors = await readSavedSurvivors();
          expect(savedSurvivors.map(({ entityId }) => entityId)).toEqual(
            terminalHostiles
              .filter((unit) => unit.status !== 'dead' && unit.health > 0)
              .map((unit) => unit.id),
          );
        }
        // One rematch ends it. Foes left without nerve used to flee again each time.
        expect(savedSurvivors).toEqual([]);
        expect(attempts).toBe(2);
      }
      const terminal = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('encounter_id', '=', encounterId)
        .executeTakeFirstOrThrow();
      expect(terminal.effects_applied_at).not.toBeNull();
      expect(
        (await readEncounterProjection(database, owner.accountId, encounterId))?.admissionLight,
      ).toBe(expectedLight);
      expect((terminal.binding as combat.FrozenEncounterBinding).setup.rulesetId).toBe(
        combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID,
      );
      expect((terminal.binding as combat.FrozenEncounterBinding).setup.map).toEqual(
        huntProfile.combatMap,
      );
      const terminalRows = async () => ({
        proofs: await database
          .selectFrom('world_proof_claims')
          .selectAll()
          .where('encounter_id', '=', encounterId)
          .execute(),
        receipts: await database
          .selectFrom('company_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('company_id')
          .orderBy('command_id')
          .execute(),
        roots: await database
          .selectFrom('company_snapshots')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('company_id')
          .execute(),
      });
      const settled = await terminalRows();
      expect(settled.proofs).toHaveLength(1);
      expect(settled.proofs[0]).toMatchObject({
        item_id: huntProfile.proofId,
        source_id: `encounter:${encounterId}:terminal`,
        encounter_id: encounterId,
        terminal_revision: (settlementTerminalBattle.state as combat.BattleState).revision,
      });
      for (const actor of [owner, helper]) {
        const root = await database
          .transaction()
          .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
        expect(root?.encounter.active).toBeNull();
        expect(root?.encounter.completed).toHaveLength(attempts);
        expect(
          settled.receipts.filter(
            (receipt) =>
              receipt.company_id === actor.companyId &&
              (receipt.response as { type?: string }).type === 'FIRST_HUNT_TERMINAL',
          ),
        ).toHaveLength(attempts);
      }
      expect(await applyPendingFirstHuntTerminalEffects(database)).not.toContain(encounterId);
      expect(await executeEncounterCommand(database, controller!.accountId, shotRequest!)).toEqual(
        shotReceipt,
      );
      expect(await terminalRows()).toEqual(settled);
      for (const actor of [owner, helper]) {
        const guide = await app.inject({
          method: 'GET',
          url: '/company/field-guide',
          headers: actor.headers,
        });
        expect(guide.statusCode, guide.body).toBe(200);
        expect(guide.json()).toEqual({
          companyId: actor.companyId,
          entries:
            huntProfile.proofDefinitionId === 'wolf-pelt-trophy'
              ? [
                  {
                    speciesId: 'wolf',
                    encounterCount: attempts,
                  },
                ]
              : [],
        });
      }

      const reportedSkills = [];
      for (const actor of [owner, helper]) {
        const read = () => app.inject({ method: 'GET', url: '/company', headers: actor.headers });
        const company = await read();
        expect(company.statusCode, company.body).toBe(200);
        const readback = (await read()).json().company;
        const current = company.json().company;
        expect(current.companyId).toBe(actor.companyId);
        const reports = (characters: readonly Record<string, unknown>[]) =>
          characters.flatMap(({ characterId, lastBattlePractice }) =>
            lastBattlePractice === undefined ? [] : [{ characterId, skills: lastBattlePractice }],
          );
        const terminalReceiptIdentity = firstHuntTerminalReceiptIdentity({
          worldId,
          companyId: actor.companyId,
          encounterId,
          terminalRevision: Number(terminal.terminal_revision),
        });
        const terminalReceipt = settled.receipts.find(
          (receipt) =>
            receipt.company_id === actor.companyId &&
            receipt.command_id === terminalReceiptIdentity.commandId,
        );
        if (!terminalReceipt) throw new Error('Current encounter terminal receipt is missing');
        const terminalPractice = (
          terminalReceipt.response as {
            battlePractice: { readonly characterId: string; readonly skills: readonly unknown[] }[];
          }
        ).battlePractice;
        const visible = reports(current.characters);
        if (!whoseWolvesCase) expect(visible.length).toBeGreaterThan(0);
        expect(visible).toHaveLength(terminalPractice.length);
        expect(visible).toEqual(expect.arrayContaining(terminalPractice));
        expect(reports(readback.characters)).toEqual(visible);
        expect(company.body).not.toMatch(/milliXp|carryDenominator|sourceEventId/u);
        reportedSkills.push(...visible.flatMap(({ skills }) => skills as unknown[]));
      }
      if (whoseWolvesCase) {
        const firstShotReceiptId = firstHuntTerminalReceiptIdentity({
          worldId,
          companyId: controller!.companyId,
          encounterId: admission.encounter_id,
          terminalRevision: (terminalBattle.state as combat.BattleState).revision,
        }).commandId;
        const firstShotReceipt = settled.receipts.find(
          (receipt) =>
            receipt.company_id === controller!.companyId &&
            receipt.command_id === firstShotReceiptId,
        );
        if (!firstShotReceipt) throw new Error('First bow shot terminal receipt is missing');
        expect(
          (
            firstShotReceipt.response as {
              battlePractice: { readonly skills: readonly unknown[] }[];
            }
          ).battlePractice.flatMap(({ skills }) => skills),
        ).toContainEqual(expect.objectContaining({ skillId: 'archery' }));
      } else {
        expect(reportedSkills).toContainEqual(expect.objectContaining({ skillId: 'archery' }));
      }
      if (
        courierId ||
        huntInstanceId === combat.RAID_CAMP_INSTANCE_ID ||
        huntInstanceId === combat.WHOSE_WOLVES_INSTANCE_ID ||
        huntInstanceId === 'ci.m1.not-one-pack.01'
      ) {
        const courierBoard = async (viewer = owner) => {
          const response = await app.inject({
            method: 'GET',
            url: '/contracts/board',
            headers: viewer.headers,
          });
          expect(response.statusCode, response.body).toBe(200);
          return response
            .json<OrdinaryContractBoardDto>()
            .contracts.filter(
              (entry) => combat.ordinaryContractProfile(entry.instanceId)?.requiresRedeemedHunt,
            );
        };
        const send = (
          expectedRevision: string,
          stepId: string | null,
          commandId = randomUUID(),
          instanceId = courierId,
        ) =>
          app.inject({
            method: 'POST',
            url: '/contracts/ordinary/commands',
            headers: owner.headers,
            payload: {
              schemaVersion: 1,
              commandId,
              instanceId,
              expectedRevision,
              type: stepId ? 'STEP' : 'ACCEPT',
              stepId,
            },
          });
        const relocate = async (place: combat.ContractPlace) => {
          const current = await database
            .transaction()
            .execute((tx) => loadCompanyAggregate(tx, worldId, owner.companyId));
          const state = relocateFirstHuntJoinCompany(current!, { kind: 'AT', ...place });
          await database
            .updateTable('company_snapshots')
            .set({ state })
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .executeTakeFirstOrThrow();
        };
        expect(await courierBoard()).toEqual([]);
        const read = async () =>
          (
            await app.inject({
              method: 'GET',
              url: `/contracts/first-hunt?instanceId=${huntInstanceId}`,
              headers: owner.headers,
            })
          ).json();
        const proof = await read();
        expect(proof.contract.knownState).toBe('PROOF_AVAILABLE');
        const pickup = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: proof.publicRevision,
            type: 'PICKUP',
            payload: {
              instanceId: huntInstanceId,
              toContainerId: proof.contract.pickupTargets[0].containerId,
            },
          },
        });
        expect(pickup.statusCode, pickup.body).toBe(200);
        const held = await read();
        expect(held.contract.yourProof.itemId).toBe(huntProfile.proofId);
        if (huntProfile.issuerLocation.siteId !== huntProfile.objectiveLocation.siteId)
          await relocate(huntProfile.issuerLocation);
        expect(await courierBoard()).toEqual([]);
        if (courierId)
          expect((await send('0', null)).json()).toMatchObject({
            ok: false,
            code: 'NOT_AVAILABLE',
          });
        const request = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: held.publicRevision,
          type: 'PRESENT',
          payload: { instanceId: huntInstanceId },
        };
        const readSettlement = async () => {
          const issuer = await database
            .selectFrom('world_hunt_states')
            .select(['revision', 'wallet_q', 'quest_state'])
            .where('world_id', '=', worldId)
            .where('instance_id', '=', huntInstanceId)
            .executeTakeFirstOrThrow();
          const current = await database
            .transaction()
            .execute((tx) => loadCompanyAggregate(tx, worldId, owner.companyId));
          const finance = current!.economy.finance;
          const local = finance.pools.find((pool) => pool.poolId === 'local')!;
          const purse = finance.wallets.find((wallet) => wallet.walletId === local.walletId)!;
          return { issuer, cashQ: BigInt(purse.cashQ) };
        };
        const present = () =>
          app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: owner.headers,
            payload: request,
          });
        const before = whoseWolvesCase ? await readSettlement() : undefined;
        if (before) {
          const setIssuerFunds = (wallet_q: string) =>
            database
              .updateTable('world_hunt_states')
              .set({ wallet_q })
              .where('world_id', '=', worldId)
              .where('instance_id', '=', huntInstanceId)
              .execute();
          await setIssuerFunds('0');
          const heldRows = await terminalRows();
          expect((await present()).json()).toMatchObject({ ok: false, code: 'INSUFFICIENT_FUNDS' });
          expect(await terminalRows()).toEqual(heldRows);
          expect(await readSettlement()).toEqual({
            ...before,
            issuer: { ...before.issuer, wallet_q: '0' },
          });
          await setIssuerFunds(before.issuer.wallet_q);
        }
        const paid = await present();
        expect(paid.statusCode, paid.body).toBe(200);
        const after = before ? await readSettlement() : undefined;
        expect((await present()).json()).toEqual(paid.json());
        if (before && after) {
          const reward = BigInt(huntProfile.rewardQ);
          expect(BigInt(after.issuer.revision)).toBe(BigInt(before.issuer.revision) + 1n);
          expect(BigInt(after.issuer.wallet_q)).toBe(BigInt(before.issuer.wallet_q) - reward);
          expect(after.cashQ).toBe(before.cashQ + reward);
          const { outcome } = combat.readWhoseWolvesQuestState(after.issuer.quest_state);
          expect(outcome).toMatchObject({
            kind: 'PACK_KILLED',
            companyId: owner.companyId,
            sourceEventId: settled.proofs[0]!.source_id,
          });
          if (outcome?.kind !== 'PACK_KILLED') throw new Error('Missing wolf hunt outcome');
          expect(BigInt(outcome.raidDueTick!) - BigInt(outcome.atTick)).toBe(7000n);
          expect(await readSettlement()).toEqual(after);
          expect(
            (await terminalRows()).receipts.filter(
              (row) => row.company_id === owner.companyId && row.command_id === request.commandId,
            ),
          ).toHaveLength(1);
        }
        expect((await read()).contract).toMatchObject({
          knownState: 'SETTLED',
          rewardReceived: true,
        });
        if (courierId) {
          const followUp = combat.ordinaryContractProfile(courierId)!;
          expect(await courierBoard()).toMatchObject([
            { instanceId: courierId, canAccept: true, state: 'OFFERED' },
          ]);
          expect(await courierBoard(helper)).toMatchObject([
            { instanceId: courierId, state: 'OFFERED' },
          ]);
          expect((await send('0', null)).json()).toMatchObject({ ok: true, revision: '1' });
          expect((await send('1', 'collect-parcel')).json()).toMatchObject({
            ok: true,
            revision: '2',
          });
          expect((await send('2', 'deliver-parcel')).json()).toMatchObject({
            ok: false,
            code: 'WRONG_PLACE',
          });
          // Both consignments can travel together to the city watch.
          const letter = (revision: string, stepId: string | null) =>
            send(revision, stepId, randomUUID(), 'ci.m1.watch-letter.01');
          if (courierId === 'ci.m1.river-arrows.01') {
            expect((await letter('0', null)).json()).toMatchObject({ ok: true });
            expect((await letter('1', 'collect-parcel')).json()).toMatchObject({ ok: true });
          }
          await relocate(followUp.steps[1]!.place);
          if (courierId === 'ci.m1.river-arrows.01')
            expect((await letter('2', 'deliver-parcel')).json()).toMatchObject({
              ok: true,
              rewardQ: '35000000',
            });
          const deliveryId = randomUUID();
          const deliver = () => send('2', 'deliver-parcel', deliveryId);
          const payment = await deliver();
          expect(payment.json(), payment.body).toMatchObject({
            ok: true,
            revision: '3',
            rewardQ: followUp.rewardQ,
          });
          expect((await deliver()).json()).toEqual(payment.json());
          expect(await courierBoard()).toMatchObject([
            { instanceId: followUp.instanceId, state: 'COMPLETED' },
          ]);
          const wallet = await database
            .selectFrom('ordinary_contracts')
            .select('wallet_q')
            .where('world_id', '=', worldId)
            .where('instance_id', '=', followUp.instanceId)
            .executeTakeFirstOrThrow();
          expect(wallet.wallet_q).toBe('0');
        } else expect(await courierBoard()).toEqual([]);
      }
    } finally {
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);

it.skipIf(connectionString === undefined)(
  'settles player-owned withdrawal at the Wolf Trail exits without proof',
  async () => {
    const database = databases[0]!;
    const instanceId = 'ci.m1.wolf-trail.01';
    let identityIndex = 2000;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
      database,
      false,
      'world.test.wolf-retreat-57',
      true,
      false,
      undefined,
      true,
      () => `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`,
    );
    const actors = [owner, helper] as const;
    const restoreClock = freezeCampaignClock();
    const contractUrl = `/contracts/first-hunt?instanceId=${instanceId}`;
    try {
      for (const { headers } of actors) {
        const read = await app.inject({ method: 'GET', url: contractUrl, headers });
        expect(read.statusCode, read.body).toBe(200);
        const joined = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: read.json().publicRevision,
            type: 'JOIN',
            payload: { instanceId },
          },
        });
        expect(joined.statusCode, joined.body).toBe(200);
      }
      const admission = await database
        .selectFrom('encounter_admissions')
        .select(['encounter_id', 'binding', 'binding_version'])
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const encounterId = admission.encounter_id;
      const binding = admission.binding as combat.FrozenEncounterBinding;
      expect(admission.binding_version).toBe(2);
      expect(binding).toMatchObject({
        schemaVersion: 2,
        version: combat.FIRST_HUNT_WORLD_BINDING_VERSION,
        setup: {
          schemaVersion: 3,
          rulesetId: combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID,
        },
      });
      const retreats = new Set<string>();
      for (let step = 0; step < 40; step += 1) {
        const wakes = await listDueEncounterAiWakes(database, new Date(Date.now() + 60_000));
        const wake = wakes.find((entry) => entry.encounterId === encounterId);
        if (wake) {
          await executeEncounterAiWake(database, wake);
          continue;
        }
        const access = await Promise.all(
          actors.map(async (actor) => ({
            actor,
            view: await readEncounterAccess(database, actor.accountId, encounterId),
          })),
        );
        if (access[0]?.view?.projection.status === 'resolved') break;
        const turn = access.find(({ view }) => view?.controlGrant.tactical);
        if (!turn?.view?.controlGrant.tactical)
          throw new Error('No owned turn or due hostile wake');
        const { projection, controlGrant } = turn.view;
        const quote = controlGrant.tactical!;
        expect(controlGrant.revision).toBe(projection.revision);
        expect(quote.actorId).toBe(projection.actorUnitId);
        expect(quote.activationId).toBe(projection.activationId);
        const fighter = projection.units.find(({ id }) => id === quote.actorId)!;
        const exits = projection.sides?.find(({ id }) => id === fighter.sideId)?.retreatHexes;
        expect(quote.retreatHexes).toEqual(exits);
        expect(exits?.length).toBeGreaterThan(0);
        expect(exits?.every(({ q }) => q === -3)).toBe(true);
        const toEdge = (position: { q: number; r: number }) =>
          Math.min(...exits!.map((hex) => combat.hexDistance(position, hex)));
        const distance = toEdge(fighter);
        const move = quote.moves
          .filter(({ to }) => toEdge(to) < distance)
          .toSorted(
            (a, b) => toEdge(a.to) - toEdge(b.to) || a.actionPointCost - b.actionPointCost,
          )[0];
        const intent =
          distance === 0
            ? { type: 'retreat' }
            : move
              ? { type: 'move', to: move.to }
              : { type: 'wait' };
        expect(controlGrant.actorActions?.permittedIntents).toContain(intent.type);
        const payload = {
          version: 2,
          encounterId,
          commandId: randomUUID(),
          expectedRevision: controlGrant.revision,
          activationId: quote.activationId,
          actorId: quote.actorId,
          intent,
        };
        const request = {
          method: 'POST' as const,
          url: '/encounters/commands',
          headers: turn.actor.headers,
          payload,
        };
        const response = await app.inject(request);
        expect(response.statusCode, response.body).toBe(200);
        expect(response.json()).toMatchObject({
          status: 'accepted',
          revision: projection.revision + 1,
        });
        if (intent.type === 'retreat') {
          retreats.add(quote.actorId);
          const retry = await app.inject(request);
          expect(retry.statusCode, retry.body).toBe(200);
          expect(retry.json()).toEqual(response.json());
        }
      }
      const { state } = await database
        .selectFrom('encounters')
        .select('state')
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const terminal = state as combat.BattleState;
      expect(terminal.rulesetId).toBe(combat.M1_DOMAIN_BRIDGE_V7_RULESET_ID);
      expect(terminal.outcome?.winnerSideId).toBe('first-hunt-hostiles');
      const company = terminal.units.filter(({ sideId }) => sideId === 'first-hunt-companies');
      expect(company).toHaveLength(6);
      expect(retreats).toEqual(new Set(company.map(({ id }) => id)));
      for (const unit of company)
        expect(unit).toMatchObject({
          status: 'retreated',
          position: { q: -3 },
          health: expect.any(Number),
        });
      expect(company.every(({ health }) => health > 0)).toBe(true);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(encounterId);
      const readSurvivors = () =>
        Promise.all(
          actors.map(({ companyId }) =>
            database.transaction().execute((tx) => loadCompanyAggregate(tx, worldId, companyId)),
          ),
        );
      const saved = await readSurvivors();
      let untouched = 0;
      for (const unit of company) {
        const participant = binding.participants.find(({ unitId }) => unitId === unit.id)!;
        const { projection, vitals, companyId } = participant;
        const ownerIndex = actors.findIndex((actor) => actor.companyId === companyId);
        const survivor = saved[ownerIndex]?.economy.physical?.vitals.find(
          (entry) => entry.characterId === projection.characterId,
        );
        const damage = projection.current.health - unit.health;
        if (damage === 0) untouched++;
        expect(survivor).toMatchObject({
          currentHealth: vitals.currentHealth - damage,
          currentStamina: vitals.currentStamina - (projection.current.stamina - unit.stamina),
        });
      }
      expect(untouched).toBeGreaterThan(0);
      expect(untouched).toBeLessThan(company.length);
      expect(await applyPendingFirstHuntTerminalEffects(database)).not.toContain(encounterId);
      expect(await readSurvivors()).toEqual(saved);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      for (const { headers } of actors) {
        const active = await app.inject({ method: 'GET', url: '/encounters/active', headers });
        expect(active.statusCode, active.body).toBe(200);
        expect(active.json().encounterId).toBeNull();
      }
      const settled = await app.inject({ method: 'GET', url: contractUrl, headers: owner.headers });
      expect(settled.statusCode, settled.body).toBe(200);
      expect(settled.json().contract).toMatchObject({
        terminal: { effects: 'APPLIED' },
        knownState: 'ACTIVE',
        pickupTargets: [],
      });
      expect(
        await database
          .selectFrom('world_proof_claims')
          .select('world_id')
          .where('world_id', '=', worldId)
          .execute(),
      ).toEqual([]);
    } finally {
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, actors);
    }
  },
  60_000,
);

it.skipIf(connectionString === undefined)(
  'races completing JOINs and preserves failed admission and proof receipts',
  async () => {
    const database = databases[0]!;
    const huntProfile = combat.HUNT_PROFILES.find(
      (profile) => profile.instanceId === 'ci.m1.wolf-trail.01',
    );
    if (!huntProfile) throw new Error('Wolf Trail hunt profile is unavailable');
    let identityIndex = 1000;
    const { owner, helper, worldId, app } = await seedFirstHuntJoinScenario(
      database,
      false,
      'world.test.wolf-retreat-57',
      true,
      false,
      undefined,
      true,
      () => `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`,
    );
    const restoreClock = freezeCampaignClock();
    const firstJoins: {
      actor: FirstHuntJoinActor;
      payload: Record<string, unknown>;
      body: string;
    }[] = [];
    try {
      const ownerRead = await app.inject({
        method: 'GET',
        url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
        headers: owner.headers,
      });
      const ownerPayload = {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: ownerRead.json().publicRevision,
        type: 'JOIN',
        payload: { instanceId: 'ci.m1.wolf-trail.01' },
      };
      const ownerJoined = await app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: owner.headers,
        payload: ownerPayload,
      });
      expect(ownerJoined.statusCode, ownerJoined.body).toBe(200);
      firstJoins.push({ actor: owner, payload: ownerPayload, body: ownerJoined.body });

      const helperRead = await app.inject({
        method: 'GET',
        url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
        headers: helper.headers,
      });
      const helperPayloads = [randomUUID(), randomUUID()].map((commandId) => ({
        schemaVersion: 1,
        commandId,
        expectedPublicRevision: helperRead.json().publicRevision,
        type: 'JOIN',
        payload: { instanceId: 'ci.m1.wolf-trail.01' },
      }));
      const helperRace = await Promise.all(
        helperPayloads.map(async (payload) => ({
          payload,
          response: await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: helper.headers,
            payload,
          }),
        })),
      );
      const acceptedHelperJoins = helperRace.filter(
        (attempt) => attempt.response.statusCode === 200,
      );
      const rejectedHelperJoins = helperRace.filter(
        (attempt) => attempt.response.statusCode === 409,
      );
      expect(acceptedHelperJoins).toHaveLength(1);
      expect(rejectedHelperJoins).toHaveLength(1);
      firstJoins.push({
        actor: helper,
        payload: acceptedHelperJoins[0]!.payload,
        body: acceptedHelperJoins[0]!.response.body,
      });
      expect(
        await database
          .selectFrom('company_receipts')
          .select('command_id')
          .where('world_id', '=', worldId)
          .where('company_id', '=', helper.companyId)
          .where('command_id', '=', rejectedHelperJoins[0]!.payload.commandId)
          .execute(),
      ).toEqual([]);
      const admission = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const encounterId = admission.encounter_id;
      await playFirstHuntToVictory(database, app, encounterId, [owner, helper], true);
      const encounter = await database
        .selectFrom('encounters')
        .selectAll()
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const terminal = encounter.state as combat.BattleState;
      const hostiles = terminal.units.filter((unit) => unit.sideId === 'first-hunt-hostiles');
      expect(
        hostiles.some((unit) => unit.status === 'retreated' && unit.health > 0),
        JSON.stringify(hostiles),
      ).toBe(true);
      expect(hostiles.some((unit) => unit.status === 'dead')).toBe(true);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      const pending = await app.inject({
        method: 'GET',
        url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
        headers: owner.headers,
      });
      expect(pending.json().contract.terminal).toEqual({
        effects: 'PENDING',
        hostileRetreated: true,
      });
      const before = await database
        .selectFrom('company_snapshots')
        .selectAll()
        .where('world_id', '=', worldId)
        .orderBy('company_id')
        .execute();
      // Fail after both company transitions have been prepared and persisted in
      // the transaction. The world write must roll back every company/receipt.
      await sql`create function reject_retreat_world_update() returns trigger language plpgsql as $$ begin raise exception 'retreat rollback probe'; end $$`.execute(
        database,
      );
      await sql`create trigger reject_retreat_world_update before update on world_hunt_states for each row execute function reject_retreat_world_update()`.execute(
        database,
      );
      try {
        await expect(applyPendingFirstHuntTerminalEffects(database)).rejects.toThrow(
          'retreat rollback probe',
        );
        expect(
          await database
            .selectFrom('company_snapshots')
            .selectAll()
            .where('world_id', '=', worldId)
            .orderBy('company_id')
            .execute(),
        ).toEqual(before);
      } finally {
        await sql`drop trigger reject_retreat_world_update on world_hunt_states`.execute(database);
        await sql`drop function reject_retreat_world_update()`.execute(database);
      }
      const reopened = createDatabase(connectionString!);
      try {
        expect(await applyPendingFirstHuntTerminalEffects(reopened)).toContain(encounterId);
        expect(
          await reopened
            .selectFrom('world_proof_claims')
            .selectAll()
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(0);
        const savedWorld = await reopened
          .selectFrom('world_hunt_states')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', 'ci.m1.wolf-trail.01')
          .executeTakeFirstOrThrow();
        const savedHostiles = savedWorld.hostiles as {
          entityId: string;
          currentPools: Record<string, number>;
          initialPools: Record<string, number>;
        }[];
        for (const hostile of hostiles) {
          const saved = savedHostiles.find((unit) => unit.entityId === hostile.id)!;
          const fled = hostile.status === 'retreated' && hostile.health > 0;
          expect(saved.currentPools).toEqual({
            health: hostile.health,
            armor: hostile.armor,
            stamina: hostile.stamina,
            morale: fled ? saved.initialPools['morale'] : hostile.morale,
          });
        }
        for (const actor of [owner, helper]) {
          const root = await reopened
            .transaction()
            .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
          expect(root?.encounter.active).toBeNull();
          expect(root?.encounter.completed).toHaveLength(1);
          const active = await app.inject({
            method: 'GET',
            url: '/encounters/active',
            headers: actor.headers,
          });
          expect(active.json().encounterId).toBeNull();
          const contract = await app.inject({
            method: 'GET',
            url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
            headers: actor.headers,
          });
          expect(contract.json().contract.terminal).toEqual({
            effects: 'APPLIED',
            hostileRetreated: true,
          });
          expect(contract.json().contract.knownState).toBe('ACTIVE');
          expect(contract.json().contract.pickupTargets).toEqual([]);
        }
        const readContract = async (
          actor: FirstHuntJoinActor,
          instanceId = 'ci.m1.wolf-trail.01',
        ) => {
          const response = await app.inject({
            method: 'GET',
            url: `/contracts/first-hunt?instanceId=${instanceId}`,
            headers: actor.headers,
          });
          expect(response.statusCode, response.body).toBe(200);
          return response.json();
        };
        const join = async (
          actor: FirstHuntJoinActor,
          revision: string,
          commandId = randomUUID(),
        ) =>
          app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: actor.headers,
            payload: {
              schemaVersion: 1,
              commandId,
              expectedPublicRevision: revision,
              type: 'JOIN',
              payload: { instanceId: 'ci.m1.wolf-trail.01' },
            },
          });
        expect((await readContract(owner)).contract).toMatchObject({
          repeatAvailable: true,
          yourJoinIntent: false,
        });
        // A saved first attempt can roll back, then migrate with its old consent and binding intact.
        const down = await readFile(
          new URL('../../migrations/0020_hunt_attempts.down.sql', import.meta.url),
          'utf8',
        );
        const up = await readFile(
          new URL('../../migrations/0020_hunt_attempts.up.sql', import.meta.url),
          'utf8',
        );
        await reopened.transaction().execute(async (tx) => {
          await sql.raw(down).execute(tx);
          await sql.raw(up).execute(tx);
        });
        expect(
          await reopened
            .selectFrom('encounter_admissions')
            .selectAll()
            .where('encounter_id', '=', encounterId)
            .executeTakeFirst(),
        ).toMatchObject({
          ...admission,
          effects_applied_at: expect.any(Date),
          terminal_revision: encounter.revision,
          effects_source_id: `first-hunt-terminal:${encounterId}:${encounter.revision}`,
          attempt_no: 1,
          is_current: true,
        });
        const ownerJoin = await join(owner, (await readContract(owner)).publicRevision);
        expect(ownerJoin.statusCode, ownerJoin.body).toBe(200);
        expect((await readContract(owner)).contract.yourJoinIntent).toBe(true);
        expect((await readContract(helper)).contract.yourJoinIntent).toBe(false);
        expect(
          await reopened
            .selectFrom('encounter_admissions')
            .selectAll()
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);
        // The second company's failure after current switches rolls back every binding and row.
        const failedHelperRevision = (await readContract(helper)).publicRevision;
        const failedHelperCommandId = randomUUID();
        const readAdmissionState = () =>
          reopened!.transaction().execute(async (transaction) => ({
            contract: await transaction
              .selectFrom('contract_instances')
              .select([
                'revision',
                'owner_join',
                'helper_join',
                'owner_join_attempt_no',
                'helper_join_attempt_no',
              ])
              .where('world_id', '=', worldId)
              .where('instance_id', '=', 'ci.m1.wolf-trail.01')
              .executeTakeFirstOrThrow(),
            roots: await transaction
              .selectFrom('company_snapshots')
              .select(['company_id', 'canonical_revision', 'public_revision', 'state'])
              .where('world_id', '=', worldId)
              .where('company_id', 'in', [owner.companyId, helper.companyId])
              .orderBy('company_id')
              .execute(),
            admissions: await transaction
              .selectFrom('encounter_admissions')
              .select(['encounter_id', 'attempt_no', 'is_current'])
              .where('world_id', '=', worldId)
              .execute(),
            receipts: await transaction
              .selectFrom('company_receipts')
              .select(['company_id', 'command_id', 'receipt_id', 'resulting_revision'])
              .where('world_id', '=', worldId)
              .where('company_id', 'in', [owner.companyId, helper.companyId])
              .orderBy('company_id')
              .orderBy('command_id')
              .execute(),
          }));
        const beforeFailedAdmission = await readAdmissionState();
        await sql`create function reject_repeat_admission() returns trigger language plpgsql as $$ begin if NEW.attempt_no > 1 then raise exception 'repeat rollback probe'; end if; return NEW; end $$`.execute(
          reopened,
        );
        await sql`create trigger reject_repeat_admission before insert on encounter_admissions for each row execute function reject_repeat_admission()`.execute(
          reopened,
        );
        try {
          expect((await join(helper, failedHelperRevision, failedHelperCommandId)).statusCode).toBe(
            500,
          );
          expect(await readAdmissionState()).toEqual(beforeFailedAdmission);
          expect((await readContract(owner)).contract.encounterId).toBe(encounterId);
          expect(
            (
              await reopened
                .transaction()
                .execute((tx) => loadCompanyAggregate(tx, worldId, owner.companyId))
            )?.encounter.active,
          ).toBeNull();
        } finally {
          await sql`drop trigger reject_repeat_admission on encounter_admissions`.execute(reopened);
          await sql`drop function reject_repeat_admission()`.execute(reopened);
        }
        const retriedJoin = await join(helper, failedHelperRevision, failedHelperCommandId);
        expect(retriedJoin.statusCode, retriedJoin.body).toBe(200);
        const replayedJoin = await join(helper, failedHelperRevision, failedHelperCommandId);
        expect(replayedJoin.statusCode, replayedJoin.body).toBe(200);
        expect(replayedJoin.json()).toEqual(retriedJoin.json());
        const second = await reopened
          .selectFrom('encounter_admissions')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('is_current', '=', true)
          .executeTakeFirstOrThrow();
        expect(second.attempt_no).toBe(2);
        expect(second.encounter_id).not.toBe(encounterId);
        const secondSetup = (
          await reopened
            .selectFrom('encounters')
            .select('setup')
            .where('id', '=', second.encounter_id)
            .executeTakeFirstOrThrow()
        ).setup as combat.BattleSetupV2;
        expect(
          secondSetup.units
            .filter((unit) => unit.sideId === 'first-hunt-hostiles')
            .map((unit) => ({ entityId: unit.id, currentPools: unit.initialPools })),
        ).toEqual(
          savedHostiles
            .filter((unit) => unit.currentPools['health']! > 0)
            .map((unit) => ({ entityId: unit.entityId, currentPools: unit.currentPools })),
        );
        expect(await verifyEncounterReplay(reopened, encounterId)).toBe(true);
        for (const previous of firstJoins) {
          const replay = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: previous.actor.headers,
            payload: previous.payload,
          });
          expect(replay.json()).toEqual(JSON.parse(previous.body));
        }
        await expect(
          reopened.transaction().execute((tx) => sql.raw(down).execute(tx)),
        ).rejects.toThrow('Repeated hunt participation exists');
        const beforeOldWorker = await reopened
          .selectFrom('company_snapshots')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('company_id')
          .execute();
        await reopened.transaction().execute((tx) =>
          applyFirstHuntTerminalEffectsInTransaction(tx, {
            worldId,
            encounterId,
            terminalRevision: encounter.revision,
            prepareCompanyTerminalEvidence,
          }),
        );
        expect(
          await reopened
            .selectFrom('company_snapshots')
            .selectAll()
            .where('world_id', '=', worldId)
            .orderBy('company_id')
            .execute(),
        ).toEqual(beforeOldWorker);
        expect((await readContract(owner)).contract.encounterId).toBe(second.encounter_id);
        await playFirstHuntToVictory(reopened, app, second.encounter_id, [owner, helper]);
        expect(await applyPendingFirstHuntTerminalEffects(reopened)).toContain(second.encounter_id);
        expect(await verifyEncounterReplay(reopened, second.encounter_id)).toBe(true);
        const secondTerminal = (
          await reopened
            .selectFrom('encounters')
            .select('state')
            .where('id', '=', second.encounter_id)
            .executeTakeFirstOrThrow()
        ).state as combat.BattleState;
        const allDead = secondTerminal.units
          .filter((unit) => unit.sideId === 'first-hunt-hostiles')
          .every((unit) => unit.health === 0);
        expect(
          await reopened
            .selectFrom('world_proof_claims')
            .selectAll()
            .where('world_id', '=', worldId)
            .execute(),
        ).toHaveLength(1);
        expect(allDead).toBe(true);
        const proofView = await readContract(owner);
        expect(proofView.contract.knownState).toBe('PROOF_AVAILABLE');
        const pickup = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: proofView.publicRevision,
            type: 'PICKUP',
            payload: {
              instanceId: 'ci.m1.wolf-trail.01',
              toContainerId: proofView.contract.pickupTargets[0].containerId,
            },
          },
        });
        expect(pickup.statusCode, pickup.body).toBe(200);
        const savvaId = 'ci.m1.not-one-pack.01';
        const offer = await readContract(owner, savvaId);
        const accepted = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: offer.publicRevision,
            type: 'ACCEPT',
            payload: { instanceId: savvaId, termsDigest: offer.contract.termsDigest },
          },
        });
        expect(accepted.json(), accepted.body).toMatchObject({ ok: true });
        const held = await readContract(owner);
        const heldCompanyState = await reopened
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, owner.companyId));
        const heldPhysical = heldCompanyState?.economy.physical;
        if (!heldCompanyState || !heldPhysical)
          throw new Error('Wolf Trail bearer state is missing after proof pickup');
        const heldProof = heldPhysical.items.find(
          (item) => item.itemId === huntProfile.proofId && item.tombstone === null,
        );
        if (!heldProof) throw new Error('Wolf Trail bearer proof is missing after pickup');
        const bearerLocalPool = heldCompanyState.economy.finance.pools.find(
          (pool) => pool.poolId === 'local',
        );
        const bearerWalletBefore = bearerLocalPool
          ? heldCompanyState.economy.finance.wallets.find(
              (wallet) => wallet.walletId === bearerLocalPool.walletId,
            )
          : undefined;
        if (!bearerWalletBefore) throw new Error('Wolf Trail bearer local wallet is missing');
        const replaceBearerState = async (state: NonNullable<typeof heldCompanyState>) => {
          await reopened
            .updateTable('company_snapshots')
            .set({ state })
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .executeTakeFirstOrThrow();
        };
        const proofConservationState = async () =>
          reopened.transaction().execute(async (transaction) => ({
            company: await transaction
              .selectFrom('company_snapshots')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('company_id', '=', owner.companyId)
              .executeTakeFirstOrThrow(),
            hunt: await transaction
              .selectFrom('world_hunt_states')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('instance_id', '=', 'ci.m1.wolf-trail.01')
              .executeTakeFirstOrThrow(),
            proof: await transaction
              .selectFrom('world_proof_claims')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('source_id', '=', `encounter:${second.encounter_id}:terminal`)
              .executeTakeFirstOrThrow(),
            contract: await transaction
              .selectFrom('contract_instances')
              .select(['revision', 'owner_company_id', 'helper_company_id'])
              .where('world_id', '=', worldId)
              .where('instance_id', '=', 'ci.m1.wolf-trail.01')
              .executeTakeFirstOrThrow(),
          }));
        const rejectUnusableProof = async (label: string, instanceId = 'ci.m1.wolf-trail.01') => {
          const view = await readContract(owner, instanceId);
          const before = await proofConservationState();
          const request = {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: view.publicRevision,
            type: 'PRESENT',
            payload: { instanceId },
          } as const;
          const response = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: owner.headers,
            payload: request,
          });
          expect(response.statusCode, label).toBe(409);
          expect(response.json(), label).toMatchObject({ ok: false, code: 'NOT_AVAILABLE' });
          expect(await proofConservationState(), label).toEqual(before);
          expect(
            await reopened
              .selectFrom('company_receipts')
              .select('command_id')
              .where('world_id', '=', worldId)
              .where('company_id', '=', owner.companyId)
              .where('command_id', '=', request.commandId)
              .execute(),
            label,
          ).toEqual([]);
        };

        const savva = await readContract(owner, savvaId);
        expect(savva.contract).toMatchObject({
          knownState: 'ACTIVE',
          yourRole: 'OWNER',
          yourProof: null,
        });
        await rejectUnusableProof('Savva must refuse the Wolf Trail hide', savvaId);
        expect(await readContract(owner, savvaId)).toEqual(savva);

        const wrongProof = combat.readCompanyCombatAggregateState({
          ...heldCompanyState,
          economy: {
            ...heldCompanyState.economy,
            physical: {
              ...heldPhysical,
              items: heldPhysical.items.map((item) =>
                item.itemId === huntProfile.proofId
                  ? { ...item, provenance: { ...item.provenance, sourceId: 'encounter:wrong' } }
                  : item,
              ),
              knowledge: {
                ...heldPhysical.knowledge,
                itemSnapshots: heldPhysical.knowledge.itemSnapshots.map((item) =>
                  item.itemId === huntProfile.proofId
                    ? { ...item, provenance: { ...item.provenance, sourceId: 'encounter:wrong' } }
                    : item,
                ),
              },
            },
          },
        });
        await replaceBearerState(wrongProof);
        await rejectUnusableProof('wrong-source proof must not be presented');

        const missingProof = combat.readCompanyCombatAggregateState({
          ...heldCompanyState,
          economy: {
            ...heldCompanyState.economy,
            physical: {
              ...heldPhysical,
              items: heldPhysical.items.filter((item) => item.itemId !== huntProfile.proofId),
              knowledge: {
                ...heldPhysical.knowledge,
                itemSnapshots: heldPhysical.knowledge.itemSnapshots.filter(
                  (item) => item.itemId !== huntProfile.proofId,
                ),
              },
            },
          },
        });
        await replaceBearerState(missingProof);
        await rejectUnusableProof('lost proof must not be presented');
        await replaceBearerState(heldCompanyState);

        const presentPayload = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: held.publicRevision,
          type: 'PRESENT',
          payload: { instanceId: 'ci.m1.wolf-trail.01' },
        };
        const competingPresentPayload = { ...presentPayload, commandId: randomUUID() };
        const presentationRace = await Promise.all(
          [presentPayload, competingPresentPayload].map(async (payload) => ({
            payload,
            response: await app.inject({
              method: 'POST',
              url: '/contracts/commands',
              headers: owner.headers,
              payload,
            }),
          })),
        );
        const acceptedPresentations = presentationRace.filter(
          (attempt) => attempt.response.statusCode === 200,
        );
        const refusedPresentations = presentationRace.filter(
          (attempt) => attempt.response.statusCode === 409,
        );
        expect(acceptedPresentations).toHaveLength(1);
        expect(refusedPresentations).toHaveLength(1);
        const paid = acceptedPresentations[0]!.response;
        const paidPayload = acceptedPresentations[0]!.payload;
        expect(paid.json()).toMatchObject({ ok: true, commandId: paidPayload.commandId });
        const paidBearerState = await reopened
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, owner.companyId));
        const paidBearerWallet = paidBearerState?.economy.finance.wallets.find(
          (wallet) => wallet.walletId === bearerWalletBefore.walletId,
        );
        expect(paidBearerWallet?.cashQ).toBe(
          (BigInt(bearerWalletBefore.cashQ) + BigInt(huntProfile.rewardQ)).toString(),
        );
        const unreceiptedPayload = refusedPresentations[0]!.payload;
        expect(
          await reopened
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .where('command_id', '=', unreceiptedPayload.commandId)
            .execute(),
        ).toEqual([]);
        const paidAgain = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: paidPayload,
        });
        expect(paidAgain.json()).toEqual(paid.json());
        expect((await readContract(owner)).contract.knownState).toBe('SETTLED');
        const settledView = await readContract(owner);
        const alreadyPresented = {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: settledView.publicRevision,
          type: 'PRESENT',
          payload: { instanceId: 'ci.m1.wolf-trail.01' },
        } as const;
        const beforeAlreadyPresented = await proofConservationState();
        const refusedAlreadyPresented = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: alreadyPresented,
        });
        expect((await readContract(owner)).contract).toMatchObject({
          knownState: 'SETTLED',
          rewardReceived: true,
        });
        expect(refusedAlreadyPresented.statusCode).toBe(409);
        expect(refusedAlreadyPresented.json()).toMatchObject({
          ok: false,
          code: 'NOT_AVAILABLE',
        });
        expect(await proofConservationState()).toEqual(beforeAlreadyPresented);
        expect(
          await reopened
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', owner.companyId)
            .where('command_id', '=', alreadyPresented.commandId)
            .execute(),
        ).toEqual([]);
        const outsiderAccountId = randomUUID();
        const outsiderToken = randomUUID();
        const outsiderTokenDigest = createHash('sha256').update(outsiderToken).digest();
        await database
          .insertInto('identity_accounts')
          .values({
            id: outsiderAccountId,
            issuer: `first-hunt-proof-outsider-${outsiderAccountId}`,
            subject: 'outsider',
          })
          .execute();
        await database
          .insertInto('identity_sessions')
          .values({
            token_digest: outsiderTokenDigest,
            account_id: outsiderAccountId,
            expires_at: new Date(Date.now() + 60_000),
          })
          .execute();
        try {
          const foreignReceiptLookup = await app.inject({
            method: 'POST',
            url: '/contracts/commands',
            headers: {
              cookie: `warwrit_session=${outsiderToken}`,
              origin: 'http://127.0.0.1:3108',
            },
            payload: paidPayload,
          });
          expect(foreignReceiptLookup.statusCode).toBe(403);
          expect(foreignReceiptLookup.json()).toMatchObject({
            ok: false,
            code: 'NOT_AUTHORIZED',
          });
          expect(foreignReceiptLookup.json()).not.toHaveProperty('receiptId');
        } finally {
          await database
            .deleteFrom('identity_sessions')
            .where('token_digest', '=', outsiderTokenDigest)
            .execute();
          await database
            .deleteFrom('identity_accounts')
            .where('id', '=', outsiderAccountId)
            .execute();
        }
        const walletAfterPay = await reopened
          .selectFrom('world_hunt_states')
          .select('wallet_q')
          .where('world_id', '=', worldId)
          .where('instance_id', '=', 'ci.m1.wolf-trail.01')
          .executeTakeFirstOrThrow();
        expect(walletAfterPay.wallet_q).toBe(
          (BigInt(savedWorld.wallet_q) - 80_000_000n).toString(),
        );
        const helperView = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
          headers: helper.headers,
        });
        expect(helperView.statusCode, helperView.body).toBe(200);
        expect(helperView.json().contract).not.toHaveProperty('rewardReceived');
        const left = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: helper.headers,
          payload: {
            schemaVersion: 1,
            commandId: randomUUID(),
            expectedPublicRevision: helperView.json().publicRevision,
            type: 'LEAVE',
            payload: { instanceId: 'ci.m1.wolf-trail.01' },
          },
        });
        expect(left.statusCode, left.body).toBe(200);
        const formerHelper = await app.inject({
          method: 'GET',
          url: '/contracts/first-hunt?instanceId=ci.m1.wolf-trail.01',
          headers: helper.headers,
        });
        expect(formerHelper.json().contract.yourRole).toBe('NONE');
        expect(formerHelper.json().contract.terminal).toEqual({
          effects: 'APPLIED',
          hostileRetreated: !allDead,
        });
        const paidAfterLaterChange = await app.inject({
          method: 'POST',
          url: '/contracts/commands',
          headers: owner.headers,
          payload: paidPayload,
        });
        expect(paidAfterLaterChange.statusCode, paidAfterLaterChange.body).toBe(200);
        expect(paidAfterLaterChange.json()).toEqual(paid.json());
        expect(
          await reopened
            .selectFrom('world_hunt_states')
            .select('wallet_q')
            .where('world_id', '=', worldId)
            .where('instance_id', '=', 'ci.m1.wolf-trail.01')
            .executeTakeFirstOrThrow(),
        ).toEqual(walletAfterPay);
        const after = await reopened
          .selectFrom('company_snapshots')
          .selectAll()
          .where('world_id', '=', worldId)
          .orderBy('company_id')
          .execute();
        expect(await applyPendingFirstHuntTerminalEffects(reopened)).not.toContain(encounterId);
        expect(
          await reopened
            .selectFrom('company_snapshots')
            .selectAll()
            .where('world_id', '=', worldId)
            .orderBy('company_id')
            .execute(),
        ).toEqual(after);
      } finally {
        await reopened.destroy();
      }
    } finally {
      await app.close();
      apps.splice(apps.indexOf(app), 1);
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);

/** A two-company wolf hunt that brings the owner's captain down and leaves companions standing. */
async function seedFallingLeaderHunt(
  database: (typeof databases)[number],
  world = 'world.test.wolf-leadership-3',
) {
  let identityIndex = 2000;
  // On the raised wolf trail this seed kills the injured leader and
  // leaves a living successor. Keep the world separate from retreat tests.
  const scenario = await seedFirstHuntJoinScenario(
    database,
    false,
    world,
    true,
    false,
    undefined,
    true,
    () => `00000000-0000-4000-8000-${String(++identityIndex).padStart(12, '0')}`,
  );
  const leaderId = scenario.owner.initial.economy.lifecycle.company!.currentLeaderId;
  const physical = scenario.owner.initial.economy.physical;
  if (!physical) throw new Error('FIRST HUNT leader health fixture has no physical state');
  const setHealth = (vitals: typeof physical.vitals) =>
    vitals.map((entry) =>
      entry.characterId === leaderId ? { ...entry, currentHealth: 1 } : entry,
    );
  const owner = {
    ...scenario.owner,
    initial: combat.readCompanyCombatAggregateState({
      ...scenario.owner.initial,
      economy: {
        ...scenario.owner.initial.economy,
        physical: {
          ...physical,
          vitals: setHealth(physical.vitals),
          knowledge: {
            ...physical.knowledge,
            vitalSnapshots: setHealth(physical.knowledge.vitalSnapshots),
          },
        },
      },
    }),
  };
  await database
    .updateTable('company_snapshots')
    .set({ state: owner.initial })
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', owner.companyId)
    .executeTakeFirstOrThrow();
  return { ...scenario, owner, leaderId };
}

async function joinHunt(
  app: ReturnType<typeof buildApp>,
  actors: readonly FirstHuntJoinActor[],
  instanceId = 'ci.m1.wolf-trail.01',
) {
  for (const actor of actors) {
    const read = await app.inject({
      method: 'GET',
      url: `/contracts/first-hunt?instanceId=${instanceId}`,
      headers: actor.headers,
    });
    const joined = await app.inject({
      method: 'POST',
      url: '/contracts/commands',
      headers: actor.headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: read.json().publicRevision,
        type: 'JOIN',
        payload: { instanceId },
      },
    });
    expect(joined.statusCode, joined.body).toBe(200);
  }
}

it.skipIf(connectionString === undefined)(
  'recovers a terminal encounter after a durable leadership choice',
  async () => {
    const database = databases[0]!;
    const { owner, helper, worldId, app, leaderId } = await seedFallingLeaderHunt(database);
    let activeApp: ReturnType<typeof buildApp> | undefined = app;
    let reopened: (typeof databases)[number] | undefined;
    encounterIds.accept = (id) => !foundAliveIn(id, leaderId);
    const restoreClock = freezeCampaignClock();
    try {
      await joinHunt(app, [owner, helper]);
      const admission = await database
        .selectFrom('encounter_admissions')
        .selectAll()
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const encounterId = admission.encounter_id;
      await playFirstHuntToVictory(database, app, encounterId, [owner, helper], true);
      const battle = (
        await database
          .selectFrom('encounters')
          .select('state')
          .where('id', '=', encounterId)
          .executeTakeFirstOrThrow()
      ).state as combat.BattleState;
      const binding = admission.binding as combat.FrozenEncounterBinding;
      const leader = binding.participants.find(
        (participant) =>
          participant.companyId === owner.companyId &&
          participant.projection.characterId === leaderId,
      );
      expect(leader).toBeDefined();
      expect(battle.units.find((unit) => unit.id === leader?.unitId)?.health).toBe(0);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      expect(
        await database
          .selectFrom('encounter_admissions')
          .select(['terminal_revision', 'effects_applied_at', 'effects_source_id'])
          .where('encounter_id', '=', encounterId)
          .executeTakeFirstOrThrow(),
      ).toMatchObject({
        terminal_revision: battle.revision,
        effects_applied_at: null,
        effects_source_id: null,
      });
      const before = await database
        .selectFrom('company_snapshots')
        .selectAll()
        .where('world_id', '=', worldId)
        .orderBy('company_id')
        .execute();

      await app.close();
      apps.splice(apps.indexOf(app), 1);
      activeApp = undefined;
      reopened = createDatabase(connectionString!);
      try {
        const config = loadServerConfig({
          DATABASE_URL: connectionString,
          OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
          OIDC_CLIENT_ID: 'warwrit-local',
          OIDC_CLIENT_SECRET: 'local-only-secret',
          OIDC_REDIRECT_URI: 'http://127.0.0.1:3108/auth/callback',
          PUBLIC_ORIGIN: 'http://127.0.0.1:3108',
          HOST: '127.0.0.1',
          PORT: '3108',
        });
        const restarted = buildApp({
          identity: { config: config.identity!, database: reopened },
          company: { database: reopened, worldId },
          encounters: { database: reopened },
        });
        apps.push(restarted);
        activeApp = restarted;
        let appliedBeforeChoice = false;
        const waitingWorker = startEncounterAiWorker(reopened, {
          onTerminalEffects: (id) => {
            if (id === encounterId) appliedBeforeChoice = true;
          },
        });
        await new Promise((resolve) => setTimeout(resolve, 750));
        await waitingWorker.stop();
        expect(appliedBeforeChoice).toBe(false);
        expect(
          await reopened
            .selectFrom('company_snapshots')
            .selectAll()
            .where('world_id', '=', worldId)
            .orderBy('company_id')
            .execute(),
        ).toEqual(before);
        for (const actor of [owner, helper]) {
          const held = await reopened
            .transaction()
            .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
          expect(held?.encounter.active?.binding.bindingId).toBe(binding.bindingId);
        }

        const leadership = await restarted.inject({
          method: 'GET',
          url: `/encounters/${encounterId}/leadership`,
          headers: owner.headers,
        });
        expect(leadership.statusCode, leadership.body).toBe(200);
        const view = leadership.json();
        expect(view.required).toBe(true);
        expect(view.candidates.length).toBeGreaterThan(0);
        const successorId = view.candidates[0].characterId;
        // Settlement locks the account before the battle. The choice waits behind it, no deadlock.
        const { choice } = await reopened.transaction().execute(async (settling) => {
          const { rows } = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(
            settling,
          );
          await lockIdentityAccount(settling, owner.accountId);
          const choice = restarted
            .inject({
              method: 'POST',
              url: `/encounters/${encounterId}/leadership`,
              headers: owner.headers,
              payload: { version: 1, candidateId: successorId, mode: 'PERMANENT' },
            })
            .then((response) => response);
          await vi.waitFor(async () => {
            const waiting = await sql`select 1 from pg_stat_activity
              where ${rows[0]!.pid} = any(pg_blocking_pids(pid))`.execute(database);
            expect(waiting.rows).toHaveLength(1);
          });
          await settling
            .selectFrom('encounters')
            .select('id')
            .where('id', '=', encounterId)
            .forUpdate()
            .execute();
          return { choice };
        });
        const chosen = await choice;
        expect(chosen.statusCode, chosen.body).toBe(202);
        expect(
          await reopened
            .selectFrom('encounter_leadership_choices')
            .select(['candidate_id', 'mode'])
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow(),
        ).toEqual({ candidate_id: successorId, mode: 'PERMANENT' });

        await sql`create function reject_leadership_recovery_world_update() returns trigger language plpgsql as $$ begin raise exception 'leadership recovery rollback probe'; end $$`.execute(
          reopened,
        );
        await sql`create trigger reject_leadership_recovery_world_update before update on world_hunt_states for each row execute function reject_leadership_recovery_world_update()`.execute(
          reopened,
        );
        try {
          await expect(applyPendingFirstHuntTerminalEffects(reopened)).rejects.toThrow(
            'leadership recovery rollback probe',
          );
          expect(
            await reopened
              .selectFrom('company_snapshots')
              .selectAll()
              .where('world_id', '=', worldId)
              .orderBy('company_id')
              .execute(),
          ).toEqual(before);
          expect(
            await reopened
              .selectFrom('encounter_admissions')
              .select('effects_applied_at')
              .where('encounter_id', '=', encounterId)
              .executeTakeFirstOrThrow(),
          ).toMatchObject({ effects_applied_at: null });
        } finally {
          await sql`drop trigger reject_leadership_recovery_world_update on world_hunt_states`.execute(
            reopened,
          );
          await sql`drop function reject_leadership_recovery_world_update()`.execute(reopened);
        }

        await restarted.close();
        apps.splice(apps.indexOf(restarted), 1);
        activeApp = undefined;
        const recoveryApp = buildApp({
          identity: { config: config.identity!, database: reopened },
          company: { database: reopened, worldId },
          encounters: { database: reopened },
        });
        apps.push(recoveryApp);
        activeApp = recoveryApp;
        let resolveApplied!: (id: string) => void;
        const applied = new Promise<string>((resolve) => {
          resolveApplied = resolve;
        });
        const recoveryWorker = startEncounterAiWorker(reopened, {
          onTerminalEffects: resolveApplied,
        });
        try {
          // A slow machine replays the whole battle for longer than a few seconds.
          await Promise.race([
            applied,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('terminal effects did not recover')), 30_000),
            ),
          ]);
        } finally {
          await recoveryWorker.stop();
        }
        expect(
          await reopened
            .selectFrom('encounter_admissions')
            .select('effects_applied_at')
            .where('encounter_id', '=', encounterId)
            .executeTakeFirstOrThrow(),
        ).toMatchObject({ effects_applied_at: expect.any(Date) });
        for (const actor of [owner, helper]) {
          const completed = await reopened
            .transaction()
            .execute((tx) => loadCompanyAggregate(tx, worldId, actor.companyId));
          expect(completed?.encounter.active).toBeNull();
          expect(completed?.encounter.completed).toHaveLength(1);
          const receipts = await reopened
            .selectFrom('company_receipts')
            .select('response')
            .where('world_id', '=', worldId)
            .where('company_id', '=', actor.companyId)
            .execute();
          expect(
            receipts.filter(
              (receipt) =>
                (receipt.response as { readonly type?: string }).type === 'FIRST_HUNT_TERMINAL',
            ),
          ).toHaveLength(1);
          if (actor.companyId === owner.companyId) {
            expect(completed?.economy.lifecycle.company?.currentLeaderId).toBe(successorId);
            expect(
              completed?.economy.lifecycle.characters.find(
                (person) => person.identity.characterId === leaderId,
              )?.presence.availability,
            ).toBe('DEAD');
          }
        }
        expect(await applyPendingFirstHuntTerminalEffects(reopened)).not.toContain(encounterId);
        expect(await verifyEncounterReplay(reopened, encounterId)).toBe(true);
      } finally {
        if (activeApp !== undefined) {
          await activeApp.close();
          apps.splice(apps.indexOf(activeApp), 1);
          activeApp = undefined;
        }
        await reopened.destroy();
      }
    } finally {
      if (activeApp !== undefined) {
        await activeApp.close();
        apps.splice(apps.indexOf(activeApp), 1);
      }
      encounterIds.accept = () => true;
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);

it.skipIf(connectionString === undefined)(
  'brings a fallen captain home with a lasting injury and lets the company fight again',
  async () => {
    const database = databases[0]!;
    const { owner, helper, worldId, app, leaderId } = await seedFallingLeaderHunt(database);
    encounterIds.accept = (id) => foundAliveIn(id, leaderId);
    const restoreClock = freezeCampaignClock();
    const read = async (actor: FirstHuntJoinActor, url: string) => {
      const response = await app.inject({ method: 'GET', url, headers: actor.headers });
      expect(response.statusCode, response.body).toBe(200);
      return response.json();
    };
    const encounterOf = async (instanceId: string) =>
      (
        await database
          .selectFrom('encounter_admissions')
          .select('encounter_id')
          .where('world_id', '=', worldId)
          .where('instance_id', '=', instanceId)
          .executeTakeFirstOrThrow()
      ).encounter_id;
    try {
      await joinHunt(app, [owner, helper]);
      const encounterId = await encounterOf('ci.m1.wolf-trail.01');
      await playFirstHuntToVictory(database, app, encounterId, [owner, helper], true);
      const outcomeFor = async (actor: FirstHuntJoinActor) =>
        (await readEncounterProjection(database, actor.accountId, encounterId))?.units.find(
          (unit) => unit.id === leaderId,
        );
      const fallen = await outcomeFor(owner);
      expect(fallen).toMatchObject({
        health: 0,
        status: 'dead',
        survived: true,
        injuryId: expect.stringMatching(/^injury-/u),
      });
      expect((await read(owner, `/encounters/${encounterId}/leadership`)).required).toBe(false);

      expect(await applyPendingFirstHuntTerminalEffects(database)).toContain(encounterId);
      expect(await applyPendingFirstHuntTerminalEffects(database)).not.toContain(encounterId);
      expect(await verifyEncounterReplay(database, encounterId)).toBe(true);
      // The settled result reads the stored injury, and both companies see the same one.
      for (const actor of [owner, helper]) expect(await outcomeFor(actor)).toEqual(fallen);

      const roster = await read(owner, '/company');
      expect(roster.company.leaderId).toBe(leaderId);
      const person = roster.holdings.people.find(
        (entry: { characterId: string }) => entry.characterId === leaderId,
      );
      expect(person).toMatchObject({ fallen: false, currentHealth: 1 });
      expect(person.conditions).toEqual(
        expect.arrayContaining(['severe-stable-wound', fallen!.injuryId]),
      );

      // The next contract stands on the same ground, so the wounded captain can lead at once.
      const nextHunt = 'ci.m1.toll-post.01';
      await database
        .updateTable('contract_instances')
        .set({ owner_company_id: owner.companyId, helper_company_id: helper.companyId })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', nextHunt)
        .executeTakeFirstOrThrow();
      await joinHunt(app, [owner, helper], nextHunt);
      const secondId = await encounterOf(nextHunt);
      const next = await readEncounterAccess(database, owner.accountId, secondId);
      expect(next?.projection.status).toBe('active');
      expect(next?.controlGrant.controllableUnitIds).toContain(leaderId);
      const captain = next?.projection.units.find((unit) => unit.id === leaderId);
      expect(captain).toMatchObject({ status: 'active' });
      expect(captain).not.toHaveProperty('survived');
    } finally {
      encounterIds.accept = () => true;
      await app.close();
      apps.splice(apps.indexOf(app), 1);
      restoreClock();
      await cleanupFirstHuntJoinScenario(database, worldId, [owner, helper]);
    }
  },
  60_000,
);
