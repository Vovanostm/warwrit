import { createHash, randomUUID } from 'node:crypto';

import {
  COMPANY_CATALOGUE,
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  campaignTick,
  canonicalJson,
  canonicalRevision,
  createCompanyPhysicalState,
  initialSkillProgress,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractTerms,
  parseCompanyCommand,
  preparePartyTravelArrival,
  preparePartyTravelDeparture,
  projectCharacterCombat,
  readCompanyCombatAggregateState,
  SEROE_PORECHYE,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  EconomyContext,
  PracticeContext,
  TrustedTransitSegment,
} from '@warwrit/game-core';
import type { OrdinaryPlayerCompanyCommandV2Dto } from '@warwrit/protocol';
import { createCompanyStateFixture } from '@warwrit/testkit';
import { afterAll, describe, expect, it } from 'vitest';

import { createDatabase } from '../db/database.js';
import { buildApp } from '../app.js';
import { companyCareOptions } from './care.js';
import { loadServerConfig } from '../config.js';
import { readSupplyShop } from './supplies.js';
import { itemTransferAccess, itemTransferOptions, prepareItemRepair } from './item-transfer.js';
import { projectCompanyHoldings } from './holdings.js';
import type { DatabaseSchema } from '../db/database.js';
import {
  executeOrdinaryPlayerCompanyCommand,
  lookupTrustedCompanyCommandReceipt,
  persistPreparedTrustedCompanyCommand,
  prepareTrustedCompanyCommand,
  stableCompanyRequestKey,
} from './executor.js';
import type { CompanyWorldRequestIdentity, TrustedCompanyTravelEffect } from './executor.js';
import type { Transaction } from 'kysely';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);

afterAll(async () => {
  await database?.destroy();
});

describe('trusted company command executor (PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'commits one snapshot, receipt and audit atomically; replays before fresh state and rejects body collisions',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const scenario = createScenario();
      await seedScenario(database, scenario);
      try {
        let resultingRevision: string | undefined;
        let preparedEventIds: readonly string[] = [];
        let movementEventIds: readonly string[] = [];
        const result = await database.transaction().execute(async (transaction) => {
          const prepared = await prepare(transaction, scenario, scenario.ownerAccountId);
          expect(prepared.kind).toBe('PREPARED');
          if (prepared.kind !== 'PREPARED') throw new Error('company command was not prepared');
          if (scenario.travelEffect.kind !== 'ARRIVAL') throw new Error('arrival effect missing');
          const composition = composeExpectedArrival(
            prepared.prepared.nextState,
            scenario.travelEffect,
          );
          const finalState = composition.state;
          preparedEventIds = prepared.prepared.events.map((event) => event.eventId);
          movementEventIds = composition.observationEvents.map((event) => event.id);
          resultingRevision = finalState.economy.lifecycle.revision;
          const response = await persistPreparedTrustedCompanyCommand({
            transaction,
            prepared: prepared.prepared,
            finalState,
            travelEffect: scenario.travelEffect,
            additionalAuditEvents: [
              { eventId: `arrival-${scenario.commandId}`, event: { kind: 'RouteArrival' } },
            ],
          });
          return response;
        });

        const stored = await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'state'])
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        expect(stored.canonical_revision).toBe(resultingRevision);
        expect(
          await database
            .selectFrom('company_receipts')
            .select('receipt_id')
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .execute(),
        ).toHaveLength(1);
        expect(
          await database
            .selectFrom('company_audit_events')
            .select('event_id')
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .orderBy('sequence')
            .execute(),
        ).toEqual(
          [...preparedEventIds, ...movementEventIds, `arrival-${scenario.commandId}`].map(
            (event_id) => ({ event_id }),
          ),
        );

        const arrivedState = readCompanyCombatAggregateState(stored.state);
        const arrivalEffect = scenario.travelEffect;
        if (arrivalEffect.kind !== 'ARRIVAL') throw new Error('arrival effect missing');
        const arrivedParty = arrivedState.economy.lifecycle.parties.find(
          (party) => party.partyId === scenario.transit.partyId,
        );
        if (!arrivedParty) throw new Error('Arrived party missing from persisted state');
        expect(arrivedParty.location).toEqual(arrivalEffect.input.candidate.location);
        const arrivedMembers = arrivedState.economy.lifecycle.characters.filter(
          (character) => character.presence.fieldPartyId === scenario.transit.partyId,
        );
        expect(arrivedMembers.length).toBeGreaterThan(0);
        expect(
          arrivedMembers.every(
            (member) =>
              canonicalJson(member.presence.location) === canonicalJson(arrivedParty.location),
          ),
        ).toBe(true);
        expect(arrivedState.economy.lifecycle.knowledge.eventIds).toEqual(
          expect.arrayContaining([...movementEventIds]),
        );

        const replay = await database.transaction().execute((transaction) =>
          lookupTrustedCompanyCommandReceipt({
            transaction,
            accountId: scenario.ownerAccountId,
            identity: scenario.identity,
          }),
        );
        expect(replay).toEqual({ kind: 'REPLAY', response: result });

        const movedState = readCompanyCombatAggregateState(stored.state);
        const movedRevision = (BigInt(stored.canonical_revision) + 1n).toString();
        const newerState = readCompanyCombatAggregateState({
          ...movedState,
          economy: {
            ...movedState.economy,
            lifecycle: {
              ...movedState.economy.lifecycle,
              revision: canonicalRevision(movedRevision),
            },
          },
        });
        await database
          .updateTable('company_snapshots')
          .set({ canonical_revision: movedRevision, state: newerState })
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .execute();

        const replayAfterMovement = await database.transaction().execute((transaction) =>
          lookupTrustedCompanyCommandReceipt({
            transaction,
            accountId: scenario.ownerAccountId,
            identity: scenario.identity,
          }),
        );
        expect(replayAfterMovement).toEqual({ kind: 'REPLAY', response: result });

        const collision = await database.transaction().execute((transaction) =>
          lookupTrustedCompanyCommandReceipt({
            transaction,
            accountId: scenario.ownerAccountId,
            identity: {
              ...scenario.identity,
              requestKey: canonicalJson({ ...scenario.requestBody, action: { kind: 'DEPART' } }),
            },
          }),
        );
        expect(collision).toMatchObject({
          kind: 'REJECTED',
          response: { code: 'IDEMPOTENCY_CONFLICT', commandId: scenario.commandId },
        });

        const foreign = await database.transaction().execute((transaction) =>
          lookupTrustedCompanyCommandReceipt({
            transaction,
            accountId: scenario.foreignAccountId,
            identity: scenario.identity,
          }),
        );
        expect(foreign).toMatchObject({
          kind: 'REJECTED',
          response: { code: 'NOT_AUTHORIZED', commandId: scenario.commandId },
        });
      } finally {
        await cleanupScenario(database, scenario);
      }
    },
  );

  it.skipIf(database === undefined)(
    'rejects caller-supplied movement audit events before any write',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const scenario = createScenario();
      await seedScenario(database, scenario);
      try {
        await expect(
          database.transaction().execute(async (transaction) => {
            const prepared = await prepare(transaction, scenario, scenario.ownerAccountId);
            if (prepared.kind !== 'PREPARED') throw new Error('company command was not prepared');
            const effect = scenario.travelEffect;
            if (effect.kind !== 'ARRIVAL') throw new Error('arrival effect missing');
            const composition = composeExpectedArrival(prepared.prepared.nextState, effect);
            const movementEvent = composition.observationEvents[0];
            if (!movementEvent) throw new Error('movement observation missing');
            return persistPreparedTrustedCompanyCommand({
              transaction,
              prepared: prepared.prepared,
              finalState: composition.state,
              travelEffect: effect,
              additionalAuditEvents: [{ eventId: movementEvent.id, event: movementEvent }],
            });
          }),
        ).rejects.toThrow('Movement observation audit events are owned by the executor');

        const stored = await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'state'])
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        expect(stored.canonical_revision).toBe(scenario.priorState.economy.lifecycle.revision);
        expect(canonicalJson(stored.state)).toBe(canonicalJson(scenario.priorState));
        expect(
          await database
            .selectFrom('company_receipts')
            .select('receipt_id')
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .execute(),
        ).toHaveLength(0);
        expect(
          await database
            .selectFrom('company_audit_events')
            .select('event_id')
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .execute(),
        ).toHaveLength(0);
      } finally {
        await cleanupScenario(database, scenario);
      }
    },
  );

  it.skipIf(database === undefined)(
    'rejects a canonical transit-start mismatch before writes',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const scenario = createScenario();
      const location = scenario.priorState.economy.lifecycle.parties.find(
        (party) => party.partyId === scenario.transit.partyId,
      )?.location;
      if (location?.kind !== 'TRANSIT') throw new Error('canonical transit location missing');
      const mismatchedScenario = {
        ...scenario,
        priorState: withTransitStartedAt(
          scenario.priorState,
          scenario.transit.segmentId,
          campaignTick((BigInt(location.startedAt) - 1n).toString()),
        ),
      };
      await seedScenario(database, mismatchedScenario);
      try {
        await database.transaction().execute(async (transaction) => {
          const prepared = await prepare(
            transaction,
            mismatchedScenario,
            mismatchedScenario.ownerAccountId,
          );
          expect(prepared).toMatchObject({
            kind: 'REJECTED',
            response: { code: 'UNSUPPORTED_ACTION' },
          });
        });

        const stored = await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'state'])
          .where('world_id', '=', mismatchedScenario.worldId)
          .where('company_id', '=', mismatchedScenario.companyId)
          .executeTakeFirstOrThrow();
        expect(stored.canonical_revision).toBe(
          mismatchedScenario.priorState.economy.lifecycle.revision,
        );
        expect(canonicalJson(stored.state)).toBe(canonicalJson(mismatchedScenario.priorState));
        expect(
          await database
            .selectFrom('company_receipts')
            .select('receipt_id')
            .where('world_id', '=', mismatchedScenario.worldId)
            .where('company_id', '=', mismatchedScenario.companyId)
            .execute(),
        ).toHaveLength(0);
        expect(
          await database
            .selectFrom('company_audit_events')
            .select('event_id')
            .where('world_id', '=', mismatchedScenario.worldId)
            .where('company_id', '=', mismatchedScenario.companyId)
            .execute(),
        ).toHaveLength(0);
        expect(
          await database
            .selectFrom('world_party_routes')
            .select('party_id')
            .where('world_id', '=', mismatchedScenario.worldId)
            .where('company_id', '=', mismatchedScenario.companyId)
            .execute(),
        ).toHaveLength(0);
        expect(
          await database
            .selectFrom('world_route_receipts')
            .select('command_id')
            .where('world_id', '=', mismatchedScenario.worldId)
            .where('company_id', '=', mismatchedScenario.companyId)
            .execute(),
        ).toHaveLength(0);
      } finally {
        await cleanupScenario(database, mismatchedScenario);
      }
    },
  );

  it.skipIf(database === undefined)(
    'commits equal-tick and delayed departures through one atomic company composition',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      for (const targetTick of ['1000', '1010']) {
        const scenario = createDepartureScenario(randomUUID(), targetTick);
        await seedScenario(database, scenario);
        try {
          let departureComposition: ReturnType<typeof composeExpectedDeparture> | undefined;
          let preparedEventIds: readonly string[] = [];
          await database.transaction().execute(async (transaction) => {
            const prepared = await prepare(transaction, scenario, scenario.ownerAccountId);
            expect(prepared.kind, `${targetTick}: ${JSON.stringify(prepared)}`).toBe('PREPARED');
            if (prepared.kind !== 'PREPARED')
              throw new Error('pre-departure company command was not prepared');
            preparedEventIds = prepared.prepared.events.map((event) => event.eventId);
            const effect = scenario.travelEffect;
            if (effect.kind !== 'DEPARTURE') throw new Error('departure effect missing');
            departureComposition = composeExpectedDeparture(prepared.prepared.nextState, effect);
            const finalState = departureComposition.state;
            await persistPreparedTrustedCompanyCommand({
              transaction,
              prepared: prepared.prepared,
              finalState,
              travelEffect: effect,
            });
            expect(BigInt(finalState.economy.lifecycle.revision)).toBeGreaterThan(
              BigInt(scenario.priorState.economy.lifecycle.revision),
            );
          });

          const stored = await database
            .selectFrom('company_snapshots')
            .select(['canonical_revision', 'state'])
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .executeTakeFirstOrThrow();
          const storedState = readCompanyCombatAggregateState(stored.state);
          const composition = departureComposition;
          if (!composition) throw new Error('Departure composition missing');
          expect(stored.canonical_revision).toBe(storedState.economy.lifecycle.revision);
          const departedParty = storedState.economy.lifecycle.parties.find(
            (party) => party.partyId === scenario.transit.partyId,
          );
          if (!departedParty) throw new Error('Departed party missing from persisted state');
          expect(departedParty.location).toEqual(
            composition.state.economy.lifecycle.parties.find(
              (party) => party.partyId === scenario.transit.partyId,
            )?.location,
          );
          const departedMembers = storedState.economy.lifecycle.characters.filter(
            (character) => character.presence.fieldPartyId === scenario.transit.partyId,
          );
          expect(departedMembers.length).toBeGreaterThan(0);
          expect(
            departedMembers.every(
              (member) =>
                canonicalJson(member.presence.location) === canonicalJson(departedParty.location),
            ),
          ).toBe(true);
          expect(storedState.economy.lifecycle.knowledge.eventIds).toEqual(
            expect.arrayContaining(composition.observationEvents.map((event) => event.id)),
          );
          expect(
            await database
              .selectFrom('company_receipts')
              .select('receipt_id')
              .where('world_id', '=', scenario.worldId)
              .where('company_id', '=', scenario.companyId)
              .execute(),
          ).toHaveLength(1);
          expect(
            await database
              .selectFrom('company_audit_events')
              .select('event_id')
              .where('world_id', '=', scenario.worldId)
              .where('company_id', '=', scenario.companyId)
              .orderBy('sequence')
              .execute(),
          ).toEqual(
            [...preparedEventIds, ...composition.observationEvents.map((event) => event.id)].map(
              (event_id) => ({ event_id }),
            ),
          );
        } finally {
          await cleanupScenario(database, scenario);
        }
      }
    },
  );

  it.skipIf(database === undefined)('rolls back the root, receipt and audit together', async () => {
    if (database === undefined) throw new Error('company test database missing');
    const scenario = createScenario();
    await seedScenario(database, scenario);
    try {
      await expect(
        database.transaction().execute(async (transaction) => {
          const prepared = await prepare(transaction, scenario, scenario.ownerAccountId);
          if (prepared.kind !== 'PREPARED') throw new Error('company command was not prepared');
          const effect = scenario.travelEffect;
          if (effect.kind !== 'ARRIVAL') throw new Error('arrival effect missing');
          const composition = composeExpectedArrival(prepared.prepared.nextState, effect);
          await persistPreparedTrustedCompanyCommand({
            transaction,
            prepared: prepared.prepared,
            finalState: composition.state,
            travelEffect: effect,
            additionalAuditEvents: [
              { eventId: `rollback-${scenario.commandId}`, event: { kind: 'RouteArrival' } },
            ],
          });
          throw new Error('test rollback before commit');
        }),
      ).rejects.toThrow('test rollback before commit');

      const snapshot = await database
        .selectFrom('company_snapshots')
        .select('canonical_revision')
        .where('world_id', '=', scenario.worldId)
        .where('company_id', '=', scenario.companyId)
        .executeTakeFirstOrThrow();
      expect(snapshot.canonical_revision).toBe(scenario.priorState.economy.lifecycle.revision);
      expect(
        await database
          .selectFrom('company_receipts')
          .select('receipt_id')
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .execute(),
      ).toHaveLength(0);
      expect(
        await database
          .selectFrom('company_audit_events')
          .select('event_id')
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .execute(),
      ).toHaveLength(0);
    } finally {
      await cleanupScenario(database, scenario);
    }
  });

  it.skipIf(database === undefined)(
    'allows only one same-public-revision competitor to commit',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const scenario = createScenario();
      await seedScenario(database, scenario);
      const competitorIds = [randomUUID(), randomUUID()];
      try {
        const outcomes = await Promise.all(
          competitorIds.map((commandId) => {
            const competitor = createCommandScenario(scenario, commandId);
            return database.transaction().execute(async (transaction) => {
              const prepared = await prepare(transaction, competitor, scenario.ownerAccountId);
              if (prepared.kind !== 'PREPARED') return prepared;
              const effect = competitor.travelEffect;
              if (effect.kind !== 'ARRIVAL') throw new Error('arrival effect missing');
              const composition = composeExpectedArrival(prepared.prepared.nextState, effect);
              await persistPreparedTrustedCompanyCommand({
                transaction,
                prepared: prepared.prepared,
                finalState: composition.state,
                travelEffect: effect,
              });
              return prepared;
            });
          }),
        );

        expect(outcomes.map((outcome) => outcome.kind).toSorted()).toEqual([
          'PREPARED',
          'REJECTED',
        ]);
        expect(outcomes.filter((outcome) => outcome.kind === 'REJECTED')).toMatchObject([
          { kind: 'REJECTED', response: { code: 'STALE_REVISION' } },
        ]);
        expect(
          await database
            .selectFrom('company_receipts')
            .select('receipt_id')
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .execute(),
        ).toHaveLength(1);
      } finally {
        await cleanupScenario(database, scenario);
      }
    },
  );
});

// These are real executor/transaction scenarios: no prepared draft or persistence is mocked.
describe('ordinary company command executor (PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'repairs eligible company armour once, replays its receipt and rejects stale or unavailable repairs',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const physical = scenario.priorState.economy.physical!;
        const leaderId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
        const coat = physical.items.find(
          (item) => item.definitionId === 'padded-coat' && item.equipped?.characterId === leaderId,
        )!;
        const weapon = physical.items.find(
          (item) =>
            item.definitionId === 'sword' &&
            item.owner.kind === 'CHARACTER' &&
            item.owner.id === leaderId,
        )!;
        const request = ordinaryRequest(scenario, {
          type: 'RepairItem',
          payload: { itemId: coat.itemId },
        });
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, { type: 'RepairItem', payload: { itemId: weapon.itemId } }),
          'CONTACT_OR_ACCESS_REQUIRED',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          request,
          'NOT_AUTHORIZED',
          scenario.foreignAccountId,
          403,
        );

        const first = await executeOrdinary(scenario, request);
        expect(first, JSON.stringify(first)).toMatchObject({ kind: 'COMMITTED' });
        expect(await executeOrdinary(scenario, request)).toEqual(first);
        const stored = await readOrdinaryPersistence(scenario);
        const combat = projectCharacterCombat(
          { ...stored.state.economy, physical: stored.state.economy.physical! },
          leaderId,
          6,
        );
        expect(combat.armor).toContainEqual(
          expect.objectContaining({ itemId: coat.itemId, currentArmor: 5 }),
        );
        expect(
          stored.state.economy.physical!.items.find((item) => item.itemId === coat.itemId),
        ).toMatchObject({
          itemId: coat.itemId,
          definitionId: 'padded-coat',
          owner: { kind: 'COMPANY', id: scenario.companyId },
          containerId: coat.containerId,
          equipped: coat.equipped,
          currentCondition: 5,
          maximumCondition: coat.maximumCondition,
          tombstone: null,
        });
        expect(
          stored.state.economy.physical!.items.filter((item) => item.itemId === coat.itemId),
        ).toHaveLength(1);
        expect(
          stored.state.economy.physical!.items.filter(
            (item) => item.definitionId === 'repair-unit' && item.tombstone === null,
          ),
        ).toEqual([
          expect.objectContaining({
            owner: { kind: 'COMPANY', id: scenario.companyId },
            quantity: 1,
            containerId: 'fixture-supply',
          }),
        ]);
        expect(stored.state.economy.finance.wallets).toEqual(
          scenario.priorState.economy.finance.wallets,
        );
        expect(
          stored.receipts.filter((receipt) => receipt.command_id === request.commandId),
        ).toHaveLength(1);

        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, { type: 'RepairItem', payload: { itemId: coat.itemId } }),
          'STALE_REVISION',
        );
      }, withRepairableCompanyCoat);

      await withOrdinaryScenario(async (scenario) => {
        const coat = scenario.priorState.economy.physical!.items.find(
          (item) => item.definitionId === 'padded-coat' && item.owner.kind === 'COMPANY',
        )!;
        const order = (kits: number) =>
          ordinaryRequest(scenario, {
            type: 'RepairItem',
            payload: { itemId: coat.itemId, kits },
          });
        await rejectOrdinaryUnchanged(scenario, order(3), 'CONTACT_OR_ACCESS_REQUIRED');
        expect(await executeOrdinary(scenario, order(2))).toMatchObject({ kind: 'COMMITTED' });
        const { items } = (await readOrdinaryPersistence(scenario)).state.economy.physical!;
        expect(items.find((item) => item.itemId === coat.itemId)?.currentCondition).toBe(10);
        expect(
          items.some((item) => item.definitionId === 'repair-unit' && item.tombstone === null),
        ).toBe(false);
      }, withRepairableCompanyCoat);

      await withOrdinaryScenario(
        async (scenario) => {
          const leaderId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
          const coat = scenario.priorState.economy.physical!.items.find(
            (item) =>
              item.definitionId === 'padded-coat' && item.equipped?.characterId === leaderId,
          )!;
          await rejectOrdinaryUnchanged(
            scenario,
            ordinaryRequest(scenario, { type: 'RepairItem', payload: { itemId: coat.itemId } }),
            'CONTACT_OR_ACCESS_REQUIRED',
          );
        },
        (state) => withRepairableCompanyCoat(state, false),
      );
    },
  );

  it.skipIf(database === undefined)(
    'moves existing property once between local containers and rejects inaccessible transfers',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const physical = scenario.priorState.economy.physical!;
        const item = physical.items.find((entry) => entry.itemId === 'a-leader-sword')!;
        const destination = physical.containers.find(
          (entry) => entry.containerId === 'fixture-supply',
        )!;
        const request = ordinaryRequest(scenario, {
          type: 'TransferItem',
          payload: {
            itemId: item.itemId,
            quantity: item.quantity,
            fromContainerId: item.containerId!,
            toContainerId: destination.containerId,
          },
        });
        await rejectOrdinaryUnchanged(
          scenario,
          {
            ...request,
            commandId: randomUUID(),
            payload: { ...request.payload, toContainerId: 'foreign-container' },
          },
          'CONTACT_OR_ACCESS_REQUIRED',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          request,
          'NOT_AUTHORIZED',
          scenario.foreignAccountId,
          403,
        );
        const results = await Promise.all([
          executeOrdinary(scenario, request),
          executeOrdinary(scenario, request),
        ]);
        expect(results[0]).toEqual(results[1]);
        expect(results[0]?.kind).toBe('COMMITTED');
        const stored = await readOrdinaryPersistence(scenario);
        expect(
          stored.state.economy.physical!.items.find((entry) => entry.itemId === item.itemId),
        ).toMatchObject({
          owner: item.owner,
          quantity: item.quantity,
          containerId: destination.containerId,
          equipped: null,
        });
        expect(
          stored.state.economy.physical!.items.filter((entry) => entry.itemId === item.itemId),
        ).toHaveLength(1);
        expect(
          stored.receipts.filter((entry) => entry.command_id === request.commandId),
        ).toHaveLength(1);
        await rejectOrdinaryUnchanged(
          scenario,
          { ...request, payload: { ...request.payload, quantity: item.quantity + 1 } },
          'IDEMPOTENCY_CONFLICT',
        );
        expect(await readOrdinaryPersistence(scenario)).toEqual(stored);
      });
    },
  );
  it.skipIf(database === undefined)(
    'recovers an owned ground item locally with its owner and condition intact',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const before = scenario.priorState.economy.physical!.items.find(
            (entry) => entry.itemId === 'a-leader-sword',
          )!;
          const request = ordinaryRequest(scenario, {
            type: 'TransferItem',
            payload: {
              itemId: before.itemId,
              quantity: before.quantity,
              fromContainerId: 'surrender-ground-bundle',
              toContainerId: 'fixture-supply',
            },
          });
          const first = await executeOrdinary(scenario, request);
          expect(first, JSON.stringify(first)).toMatchObject({ kind: 'COMMITTED' });
          expect(await executeOrdinary(scenario, request)).toEqual(first);
          const stored = await readOrdinaryPersistence(scenario);
          const recovered = stored.state.economy.physical!.items.find(
            (entry) => entry.itemId === before.itemId,
          )!;
          expect(recovered).toMatchObject({
            owner: before.owner,
            quantity: before.quantity,
            currentCondition: before.currentCondition,
            maximumCondition: before.maximumCondition,
            containerId: 'fixture-supply',
            equipped: null,
          });
          expect(
            stored.state.economy.physical!.items.filter((entry) => entry.itemId === before.itemId),
          ).toHaveLength(1);
          expect(
            stored.receipts.filter((entry) => entry.command_id === request.commandId),
          ).toHaveLength(1);
          const party = scenario.priorState.economy.lifecycle.parties[0]!;
          const partyCharacterIds = new Set<string>(
            scenario.priorState.economy.lifecycle.characters
              .filter((character) => character.presence.fieldPartyId === party.partyId)
              .map((character) => character.identity.characterId),
          );
          const carriedWeight = (value: CompanyCombatAggregateState) => {
            const physical = value.economy.physical!;
            const carriedIds = new Set(
              physical.containers
                .filter(
                  (container) =>
                    container.closed === null &&
                    (container.carrier?.kind === 'PARTY'
                      ? container.carrier.id === party.partyId
                      : container.carrier?.kind === 'CHARACTER' &&
                        partyCharacterIds.has(container.carrier.id)),
                )
                .map((container) => container.containerId),
            );
            return physical.items
              .filter(
                (entry) =>
                  entry.tombstone === null &&
                  entry.containerId !== null &&
                  carriedIds.has(entry.containerId),
              )
              .reduce((sum, entry) => {
                const definition = COMPANY_CATALOGUE.items.find(
                  (candidate) => candidate.id === entry.definitionId,
                );
                if (!definition) throw new Error(`Missing item definition ${entry.definitionId}`);
                return sum + definition.weightG * entry.quantity;
              }, 0);
          };
          const swordDefinition = COMPANY_CATALOGUE.items.find(
            (entry) => entry.id === before.definitionId,
          )!;
          expect(carriedWeight(stored.state) - carriedWeight(scenario.priorState)).toBe(
            swordDefinition.weightG * before.quantity,
          );
        },
        (state) => withSurrenderGroundSource(state, undefined, true),
      );
    },
  );
  it.skipIf(database === undefined)(
    'rejects an owned ground source at another location without changing saved state',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const sword = scenario.priorState.economy.physical!.items.find(
            (entry) => entry.itemId === 'a-leader-sword',
          )!;
          await rejectOrdinaryUnchanged(
            scenario,
            ordinaryRequest(scenario, {
              type: 'TransferItem',
              payload: {
                itemId: sword.itemId,
                quantity: sword.quantity,
                fromContainerId: 'surrender-ground-bundle',
                toContainerId: 'fixture-supply',
              },
            }),
            'CONTACT_OR_ACCESS_REQUIRED',
          );
        },
        (state) =>
          withSurrenderGroundSource(state, {
            kind: 'AT',
            siteId: 'remote-site',
            areaId: 'remote-area',
          }),
      );
    },
  );
  it.skipIf(database === undefined)(
    'does not transfer estate property or receive items into a world source',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const sword = scenario.priorState.economy.physical!.items.find(
            (entry) => entry.itemId === 'a-leader-sword',
          )!;
          await rejectOrdinaryUnchanged(
            scenario,
            ordinaryRequest(scenario, {
              type: 'TransferItem',
              payload: {
                itemId: sword.itemId,
                quantity: sword.quantity,
                fromContainerId: 'surrender-ground-bundle',
                toContainerId: 'fixture-supply',
              },
            }),
            'CONTACT_OR_ACCESS_REQUIRED',
          );

          const ownedItem = scenario.priorState.economy.physical!.items.find(
            (entry) =>
              entry.itemId !== sword.itemId &&
              entry.owner.kind === 'COMPANY' &&
              entry.containerId !== null,
          );
          if (!ownedItem) throw new Error('Expected another company item for destination check');
          await rejectOrdinaryUnchanged(
            scenario,
            ordinaryRequest(scenario, {
              type: 'TransferItem',
              payload: {
                itemId: ownedItem.itemId,
                quantity: ownedItem.quantity,
                fromContainerId: ownedItem.containerId!,
                toContainerId: 'surrender-ground-bundle',
              },
            }),
            'CONTACT_OR_ACCESS_REQUIRED',
          );
        },
        (state) => withEstateSurrenderGroundSource(state),
      );
    },
  );
  it.skipIf(database === undefined)(
    'reports a full transfer destination as capacity and leaves saved state unchanged',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const sword = scenario.priorState.economy.physical!.items.find(
            (item) => item.itemId === 'a-leader-sword',
          )!;
          await rejectOrdinaryUnchanged(
            scenario,
            ordinaryRequest(scenario, {
              type: 'TransferItem',
              payload: {
                itemId: sword.itemId,
                quantity: 1,
                fromContainerId: sword.containerId!,
                toContainerId: 'fixture-supply',
              },
            }),
            'CAPACITY',
          );
        },
        (state) => {
          const physical = state.economy.physical!;
          const occupiedG = physical.items
            .filter((item) => item.containerId === 'fixture-supply' && item.tombstone === null)
            .reduce(
              (sum, item) =>
                sum +
                item.quantity *
                  COMPANY_CATALOGUE.items.find((definition) => definition.id === item.definitionId)!
                    .weightG,
              0,
            );
          const containers = physical.containers.map((container) =>
            container.containerId === 'fixture-supply'
              ? { ...container, capacityG: Math.max(1, occupiedG) }
              : container,
          );
          return readCompanyCombatAggregateState({
            ...state,
            economy: {
              ...state.economy,
              physical: {
                ...physical,
                containers,
                knowledge: { ...physical.knowledge, containerSnapshots: containers },
              },
            },
          });
        },
      );
    },
  );
  it.skipIf(database === undefined)(
    'observes saved local wounds through authenticated company reads once, preserves remote knowledge, and enables care',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          if (!database || !connectionString) throw new Error('company test database missing');
          const config = loadServerConfig({
            DATABASE_URL: connectionString,
            OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
            OIDC_CLIENT_ID: 'warwrit-local',
            OIDC_CLIENT_SECRET: 'local-only-secret',
            OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
            PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
            HOST: '127.0.0.1',
            PORT: '3107',
          });
          const app = buildApp({
            identity: { config: config.identity!, database },
            company: { database, worldId: scenario.worldId },
          });
          const sessionToken = randomUUID();
          await database
            .insertInto('identity_sessions')
            .values({
              token_digest: createHash('sha256').update(sessionToken).digest(),
              account_id: scenario.ownerAccountId,
              expires_at: new Date(Date.now() + 60_000),
            })
            .execute();
          await database
            .updateTable('world_campaign_clocks')
            .set({ epoch_ms: String(Date.now() - 21_600) })
            .where('world_id', '=', scenario.worldId)
            .execute();
          try {
            const before = await readOrdinaryPersistence(scenario);
            const anonymous = await app.inject({ method: 'GET', url: '/company' });
            expect(anonymous.statusCode).toBe(401);
            expect(await readOrdinaryPersistence(scenario)).toEqual(before);
            const responses = await Promise.all(
              [0, 1].map(() =>
                app.inject({
                  method: 'GET',
                  url: '/company',
                  headers: { cookie: `warwrit_session=${sessionToken}` },
                }),
              ),
            );
            for (const response of responses) expect(response.statusCode).toBe(200);
            expect(responses[1]!.json()).toEqual(responses[0]!.json());
            const observed = await readOrdinaryPersistence(scenario);
            const physical = observed.state.economy.physical!;
            expect(BigInt(observed.state.economy.lifecycle.campaignTick)).toBeGreaterThan(1000n);
            expect(
              physical.knowledge.conditionSnapshots.map((condition) => condition.conditionId),
            ).toEqual(expect.arrayContaining(['care-instance', 'recovering-wound']));
            expect(physical.conditions).toHaveLength(3);
            expect(
              physical.knowledge.conditionSnapshots.find(
                (condition) => condition.conditionId === 'recovering-wound',
              ),
            ).toMatchObject({ resolvedAt: '1001' });
            expect(observed.receipts.length).toBeGreaterThanOrEqual(2);
            // The save keeps the latest look at its people; the table above keeps them all.
            for (const { applied } of [
              observed.state.economy.finance,
              observed.state.economy.lifecycle,
            ])
              expect(
                applied.filter(({ requestKey }) =>
                  requestKey.includes('local-company-observation'),
                ),
              ).toHaveLength(1);
            const patientMembership = observed.state.economy.lifecycle.memberships.find(
              (member) => member.characterId === physical.conditions[0]!.characterId,
            )!;
            expect(
              observed.state.economy.finance.accounts.find(
                (account) => account.membershipId === patientMembership.membershipId,
              )!.schedule!.notices,
            ).toMatchObject([{ lifetimeLevel: 25, effectiveAt: '2000' }]);
            expect(observed.state.economy.finance.wallets).toEqual(
              before.state.economy.finance.wallets,
            );
            expect(observed.audit.map((entry) => entry.event)).toEqual(
              expect.arrayContaining([expect.objectContaining({ type: 'CompanyObserved' })]),
            );
            const repeated = await app.inject({
              method: 'GET',
              url: '/company',
              headers: { cookie: `warwrit_session=${sessionToken}` },
            });
            expect(repeated.json()).toEqual(responses[0]!.json());
            expect(await readOrdinaryPersistence(scenario)).toEqual(observed);
            const treatment = repeated.json().holdings.care.treatments[0];
            expect(treatment.conditionId).toBe('care-instance');
            expect(repeated.json().holdings.care.readiness).toEqual({
              inBattle: false,
              waiting: [],
              recovering: [],
              restOnly: [],
            });
            const lifecycle = observed.state.economy.lifecycle;
            const withoutKit = companyCareOptions(
              {
                ...observed.state,
                economy: {
                  ...observed.state.economy,
                  physical: {
                    ...physical,
                    items: physical.items.filter((item) => item.itemId !== 'care-medical-unit'),
                  },
                },
              },
              '5000000',
            );
            expect(withoutKit.chapelService).toBeUndefined();
            expect(withoutKit.treatments).toHaveLength(0);
            expect(withoutKit.readiness?.waiting[0]?.needs).toEqual(['KIT']);
            const withoutHelp = companyCareOptions({
              ...observed.state,
              economy: {
                ...observed.state.economy,
                lifecycle: {
                  ...lifecycle,
                  characters: lifecycle.characters.map((person) => ({
                    ...person,
                    skills: { ...person.skills, medicine: initialSkillProgress(0, 'no-care') },
                  })),
                },
                physical: {
                  ...physical,
                  items: physical.items.filter((item) => item.itemId !== 'care-medical-unit'),
                },
              },
            });
            const wound = {
              characterId: treatment.characterId,
              conditionId: 'care-instance',
              definitionId: 'severe-stable-wound',
            };
            expect(withoutHelp).toEqual({
              treatments: [],
              readiness: {
                inBattle: false,
                waiting: [{ ...wound, needs: ['PHYSICIAN', 'KIT'] }],
                recovering: [],
                restOnly: [],
              },
            });
            const request = ordinaryRequest(
              scenario,
              {
                type: 'ApplyCare',
                payload: {
                  characterId: treatment.characterId,
                  conditionId: treatment.conditionId,
                  providerId: scenario.priorState.economy.lifecycle.company!.currentLeaderId!,
                  mode: 'MATERIAL',
                  resourceItemId: 'care-medical-unit',
                },
              },
              observed.state,
            );
            const treated = await executeOrdinary(
              scenario,
              request,
              scenario.ownerAccountId,
              new Date(),
            );
            expect(treated.kind).toBe('COMMITTED');
            const saved = await readOrdinaryPersistence(scenario);
            expect(
              saved.state.economy.physical!.conditions.find(
                (condition) => condition.conditionId === 'care-instance',
              )!.care,
            ).toMatchObject({ channel: 'MATERIAL' });
            expect(
              saved.state.economy.physical!.knowledge.conditionSnapshots.some(
                (condition) => condition.conditionId === 'remote-wound',
              ),
            ).toBe(false);
            expect(
              await executeOrdinary(scenario, request, scenario.ownerAccountId, new Date()),
            ).toEqual(treated);
            expect(await readOrdinaryPersistence(scenario)).toEqual(saved);
            const reloaded = await app.inject({
              method: 'GET',
              url: '/company',
              headers: { cookie: `warwrit_session=${sessionToken}` },
            });
            expect(reloaded.json().holdings.care).toEqual({
              treatments: [],
              readiness: { inBattle: false, waiting: [], recovering: [wound], restOnly: [] },
            });
            expect(reloaded.json().holdings.items).toEqual(
              expect.arrayContaining([
                expect.objectContaining({
                  itemId: 'care-medical-unit',
                  quantity: 1,
                }),
              ]),
            );
          } finally {
            await app.close();
            await database
              .deleteFrom('identity_sessions')
              .where('account_id', '=', scenario.ownerAccountId)
              .execute();
          }
        },
        (state) => {
          const wounded = withCareState(state);
          const root = wounded.economy;
          const localWound = root.physical!.conditions[0]!;
          const providerId = root.lifecycle.company!.currentLeaderId!;
          const recoveringWound = {
            ...localWound,
            conditionId: 'recovering-wound',
            characterId: providerId,
            definitionId: 'minor-field-wound',
            recoveryTicks: '49',
          };
          const remoteId = root.lifecycle.characters.find(
            (person) => person.presence.fieldPartyId === null,
          )!.identity.characterId;
          return readCompanyCombatAggregateState({
            ...wounded,
            economy: {
              ...root,
              lifecycle: {
                ...root.lifecycle,
                knowledge: {
                  ...root.lifecycle.knowledge,
                  characters: root.lifecycle.knowledge.characters.map((person) =>
                    person.identity.characterId === localWound.characterId
                      ? { ...person, skills: { leadership: 0, blades: 0, defense: 0 } }
                      : person.identity.characterId === providerId
                        ? {
                            ...person,
                            presence: { ...person.presence, assignment: 'RECOVERY' },
                            conditionIds: ['minor-field-wound'],
                          }
                        : person,
                  ),
                },
                characters: root.lifecycle.characters.map((person) =>
                  person.identity.characterId === remoteId
                    ? { ...person, conditionIds: ['severe-stable-wound'] }
                    : person.identity.characterId === localWound.characterId
                      ? {
                          ...person,
                          skills: {
                            ...person.skills,
                            blades: initialSkillProgress(25, 'unobserved-combat-practice'),
                          },
                        }
                      : person.identity.characterId === providerId
                        ? {
                            ...person,
                            presence: { ...person.presence, assignment: 'RECOVERY' },
                            conditionIds: ['minor-field-wound'],
                          }
                        : person,
                ),
              },
              physical: {
                ...root.physical!,
                conditions: [
                  ...root.physical!.conditions,
                  recoveringWound,
                  { ...localWound, conditionId: 'remote-wound', characterId: remoteId },
                ],
                knowledge: { ...root.physical!.knowledge, conditionSnapshots: [recoveringWound] },
              },
            },
          });
        },
      );
    },
  );
  it.skipIf(database === undefined)(
    'stabilizes a critical wound once across concurrent retries without an extra treatment charge',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const providerId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
          const patientId = scenario.priorState.economy.physical!.conditions.find(
            (condition) => condition.conditionId === 'care-instance',
          )!.characterId;
          const request = ordinaryRequest(scenario, {
            type: 'ApplyCare',
            payload: {
              characterId: patientId,
              conditionId: 'care-instance',
              providerId,
              mode: 'MATERIAL',
              resourceItemId: 'care-medical-unit',
            },
          });
          const results = await Promise.all([
            executeOrdinary(scenario, request),
            executeOrdinary(scenario, request),
          ]);
          expect(results[0]).toEqual(results[1]);
          expect(results[0]?.kind).toBe('COMMITTED');
          const stored = await readOrdinaryPersistence(scenario);
          const physical = stored.state.economy.physical!;
          expect(
            physical.conditions.find((condition) => condition.conditionId === 'care-instance'),
          ).toMatchObject({ resolvedAt: '1000', care: { providerId, channel: 'MATERIAL' } });
          expect(
            physical.conditions.find(
              (condition) => condition.characterId === patientId && condition.resolvedAt === null,
            ),
          ).toMatchObject({
            definitionId: 'severe-stable-wound',
            care: { providerId, channel: 'INHERITED_STABILIZATION' },
          });
          expect(physical.items.find((item) => item.itemId === 'care-medical-unit')).toMatchObject({
            quantity: 1,
            tombstone: null,
          });
          expect(physical.vitals).toEqual(scenario.priorState.economy.physical!.vitals);
          expect(
            stored.receipts.filter((receipt) => receipt.command_id === request.commandId),
          ).toHaveLength(1);
          expect(await executeOrdinary(scenario, request)).toEqual(results[0]);
          expect(await readOrdinaryPersistence(scenario)).toEqual(stored);
        },
        (state) => withCareState(state, 'CRITICAL'),
      );
    },
  );

  it.skipIf(database === undefined)(
    'applies local material care and medicine practice once, replays exactly, and rejects inaccessible care atomically',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const patientId = scenario.priorState.economy.physical!.conditions.find(
          (condition) => condition.conditionId === 'care-instance',
        )!.characterId;
        const providerId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
        const request = ordinaryRequest(scenario, {
          type: 'ApplyCare',
          payload: {
            characterId: patientId,
            conditionId: 'care-instance',
            providerId,
            mode: 'MATERIAL',
            resourceItemId: 'care-medical-unit',
          },
        });
        await rejectOrdinaryUnchanged(
          scenario,
          {
            ...request,
            commandId: randomUUID(),
            payload: { ...request.payload, providerId: 'remote-doctor' },
          },
          'CONTACT_OR_ACCESS_REQUIRED',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          {
            ...request,
            commandId: randomUUID(),
            payload: { ...request.payload, resourceItemId: 'remote-medical-unit' },
          },
          'CONTACT_OR_ACCESS_REQUIRED',
        );
        for (const resourceItemId of ['private-medical-unit', 'personal-medical-unit']) {
          await rejectOrdinaryUnchanged(
            scenario,
            {
              ...request,
              commandId: randomUUID(),
              payload: { ...request.payload, resourceItemId },
            },
            'CONTACT_OR_ACCESS_REQUIRED',
          );
        }

        const beforeMedicine = canonicalJson(
          scenario.priorState.economy.lifecycle.characters.find(
            (person) => person.identity.characterId === providerId,
          )!.skills['medicine'],
        );
        const response = await executeOrdinary(scenario, request);
        expect(response.kind).toBe('COMMITTED');
        const stored = await readOrdinaryPersistence(scenario);
        const cared = stored.state.economy.physical!.conditions.find(
          (condition) => condition.conditionId === 'care-instance',
        )!;
        expect(cared.care).toMatchObject({ providerId, channel: 'MATERIAL' });
        expect(
          stored.state.economy.physical!.items.find((item) => item.itemId === 'care-medical-unit'),
        ).toMatchObject({ quantity: 1, tombstone: null });
        expect(
          canonicalJson(
            stored.state.economy.lifecycle.characters.find(
              (person) => person.identity.characterId === providerId,
            )!.skills['medicine'],
          ),
        ).not.toBe(beforeMedicine);
        expect(await executeOrdinary(scenario, request)).toEqual(response);
        expect(await readOrdinaryPersistence(scenario)).toEqual(stored);
      }, withCareState);

      await withOrdinaryScenario(
        async (scenario) => {
          const patientId = scenario.priorState.economy.physical!.conditions.find(
            (condition) => condition.conditionId === 'care-instance',
          )!.characterId;
          const request = ordinaryRequest(scenario, {
            type: 'ApplyCare',
            payload: {
              characterId: patientId,
              conditionId: 'care-instance',
              providerId: scenario.priorState.economy.lifecycle.company!.currentLeaderId!,
              mode: 'MATERIAL',
              resourceItemId: 'care-medical-unit',
            },
          });
          await rejectOrdinaryUnchanged(scenario, request, 'CONTACT_OR_ACCESS_REQUIRED');
        },
        (state) => withCareState(state, 'EXPIRED'),
      );
    },
  );

  it.skipIf(database === undefined)(
    'charges chapel care to the right company, credits its shared ledger, replays once and rolls back atomically',
    async () => {
      for (const outcomeBelongsToCompany of [true, false]) {
        await withOrdinaryScenario(async (scenario) => {
          const outcomeCompanyId = outcomeBelongsToCompany ? scenario.companyId : 'another-company';
          await seedFoulWellOutcome(scenario.worldId, outcomeCompanyId, 'foul-well-truth-reported');
          const before = await readOrdinaryPersistence(scenario);
          const pool = before.state.economy.finance.pools.find(
            (entry) => entry.poolId === 'local',
          )!;
          const purse = before.state.economy.finance.wallets.find(
            (entry) => entry.walletId === pool.walletId,
          )!;
          const priceQ = outcomeBelongsToCompany ? '10000000' : '5000000';
          const request = ordinaryRequest(scenario, {
            type: 'ApplyCare',
            payload: {
              characterId: before.state.economy.physical!.conditions.find(
                (entry) => entry.conditionId === 'care-instance',
              )!.characterId,
              conditionId: 'care-instance',
              providerId: before.state.economy.lifecycle.company!.currentLeaderId!,
              mode: 'CHAPEL',
            },
          });

          await expect(
            database!.transaction().execute(async (transaction) => {
              const result = await executeOrdinaryPlayerCompanyCommand({
                transaction,
                accountId: scenario.ownerAccountId,
                expectedCompanyId: scenario.companyId,
                worldId: scenario.worldId,
                request,
                requestKey: canonicalJson(request),
                now: new Date(0),
              });
              expect(result.kind, JSON.stringify(result)).toBe('COMMITTED');
              throw new Error('chapel-rollback-sentinel');
            }),
          ).rejects.toThrow('chapel-rollback-sentinel');
          expect(await readOrdinaryPersistence(scenario)).toEqual(before);
          expect(
            await database!
              .selectFrom('settlement_supplies')
              .selectAll()
              .where('world_id', '=', scenario.worldId)
              .where('site_id', '=', 'kamenny-brod')
              .executeTakeFirst(),
          ).toBeUndefined();

          const committed = await executeOrdinary(scenario, request, scenario.ownerAccountId);
          expect(committed.kind).toBe('COMMITTED');
          const after = await readOrdinaryPersistence(scenario);
          const localCare = companyCareOptions(after.state, priceQ);
          expect(localCare.chapelService?.priceQ).toBe(priceQ);
          expect(localCare.treatments.some((wound) => wound.conditionId === 'care-instance')).toBe(
            false,
          );
          expect(
            after.state.economy.finance.wallets.find((entry) => entry.walletId === purse.walletId)!
              .cashQ,
          ).toBe((BigInt(purse.cashQ) - BigInt(priceQ)).toString());
          expect(after.state.economy.finance.movements).toContainEqual(
            expect.objectContaining({
              from: purse.walletId,
              to: 'wallet.chapel.kamenny-brod.01',
              amountQ: priceQ,
              purpose: 'CARE',
            }),
          );
          expect(
            after.state.economy.physical!.conditions.find(
              (entry) => entry.conditionId === 'care-instance',
            )!.care,
          ).toMatchObject({ channel: 'CHAPEL' });
          expect(
            await database!
              .selectFrom('settlement_supplies')
              .select(['chapel_cash_q', 'revision'])
              .where('world_id', '=', scenario.worldId)
              .where('site_id', '=', 'kamenny-brod')
              .executeTakeFirstOrThrow(),
          ).toMatchObject({ chapel_cash_q: priceQ, revision: '1' });
          expect(await executeOrdinary(scenario, request, scenario.ownerAccountId)).toEqual(
            committed,
          );
          expect(await readOrdinaryPersistence(scenario)).toEqual(after);
          expect(
            await database!
              .selectFrom('settlement_supplies')
              .select('chapel_cash_q')
              .where('world_id', '=', scenario.worldId)
              .where('site_id', '=', 'kamenny-brod')
              .executeTakeFirstOrThrow(),
          ).toEqual({ chapel_cash_q: priceQ });
        }, withCareAtChapel);
      }
    },
  );

  it.skipIf(database === undefined)(
    'lets a company without a healer pay the chapel, and teaches nobody by it',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const before = await readOrdinaryPersistence(scenario);
          const { treatments } = companyCareOptions(before.state, '5000000');
          const wound = treatments.find((entry) => entry.conditionId === 'care-instance')!;
          expect(wound).toMatchObject({ providers: [], chapelBearerId: expect.any(String) });
          // Away from the chapel the same company is told what it lacks.
          expect(companyCareOptions(before.state).treatments).toEqual([]);
          const request = ordinaryRequest(scenario, {
            type: 'ApplyCare',
            payload: {
              characterId: wound.characterId,
              conditionId: wound.conditionId,
              providerId: wound.chapelBearerId!,
              mode: 'CHAPEL',
            },
          });

          const committed = await executeOrdinary(scenario, request, scenario.ownerAccountId);

          expect(committed.kind, JSON.stringify(committed)).toBe('COMMITTED');
          const after = await readOrdinaryPersistence(scenario);
          expect(
            after.state.economy.physical!.conditions.find(
              (entry) => entry.conditionId === 'care-instance',
            )!.care,
          ).toMatchObject({ channel: 'CHAPEL' });
          const skills = (state: CompanyCombatAggregateState) =>
            state.economy.lifecycle.characters.map((person) => person.skills);
          expect(skills(after.state)).toEqual(skills(before.state));
        },
        (state) => withoutHealers(withCareAtChapel(state)),
      );
    },
  );

  it.skipIf(database === undefined)(
    'sells finite herbalist stock, preserves exact retries and removes the remaining stock after exile',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        await seedFoulWellOutcome(
          scenario.worldId,
          scenario.companyId,
          'foul-well-aghafya-accused',
        );
        const before = await readOrdinaryPersistence(scenario);
        const localPool = before.state.economy.finance.pools.find(
          (entry) => entry.poolId === 'local',
        )!;
        const localWallet = before.state.economy.finance.wallets.find(
          (entry) => entry.walletId === localPool.walletId,
        )!;
        const request = ordinaryRequest(scenario, {
          type: 'BuySupplies',
          payload: {
            siteId: 'bereznyak',
            quantity: 2,
            shopRevision: '0',
            goodId: 'MEDICAL_UNIT',
          },
        });

        await expect(
          database!.transaction().execute(async (transaction) => {
            const result = await executeOrdinaryPlayerCompanyCommand({
              transaction,
              accountId: scenario.ownerAccountId,
              expectedCompanyId: scenario.companyId,
              worldId: scenario.worldId,
              request,
              requestKey: canonicalJson(request),
              now: new Date(0),
            });
            expect(result.kind, JSON.stringify(result)).toBe('COMMITTED');
            throw new Error('herbalist-rollback-sentinel');
          }),
        ).rejects.toThrow('herbalist-rollback-sentinel');
        expect(await readOrdinaryPersistence(scenario)).toEqual(before);
        expect(
          await database!
            .selectFrom('settlement_supplies')
            .selectAll()
            .where('world_id', '=', scenario.worldId)
            .where('site_id', '=', 'bereznyak')
            .executeTakeFirst(),
        ).toBeUndefined();

        const committed = await executeOrdinary(scenario, request, scenario.ownerAccountId);
        expect(committed.kind).toBe('COMMITTED');
        const after = await readOrdinaryPersistence(scenario);
        const purchased = after.state.economy.physical!.items.find(
          (entry) => entry.itemId === request.commandId,
        );
        expect(purchased).toMatchObject({
          definitionId: 'medical-unit',
          owner: { kind: 'COMPANY', id: scenario.companyId },
          quantity: 2,
          tombstone: null,
        });
        const purchasedContainer = after.state.economy.physical!.containers.find(
          (entry) => entry.containerId === purchased!.containerId,
        );
        expect(purchasedContainer).toMatchObject({
          kind: 'PARTY_SUPPLY',
          carrier: { kind: 'PARTY', id: after.state.economy.lifecycle.parties[0]!.partyId },
          access: 'COMPANY',
        });
        expect(
          after.state.economy.finance.wallets.find(
            (entry) => entry.walletId === localWallet.walletId,
          )!.cashQ,
        ).toBe((BigInt(localWallet.cashQ) - 10000000n).toString());
        expect(
          after.state.economy
            .physical!.items.filter(
              (entry) => entry.definitionId === 'medical-unit' && !entry.tombstone,
            )
            .reduce((sum, entry) => sum + entry.quantity, 0),
        ).toBe(
          before.state.economy
            .physical!.items.filter(
              (entry) => entry.definitionId === 'medical-unit' && !entry.tombstone,
            )
            .reduce((sum, entry) => sum + entry.quantity, 0) + 2,
        );
        const shop = await database!
          .selectFrom('settlement_supplies')
          .selectAll()
          .where('world_id', '=', scenario.worldId)
          .where('site_id', '=', 'bereznyak')
          .executeTakeFirstOrThrow();
        expect(shop).toMatchObject({
          revision: '1',
          herbalist_medical_units: 10,
          cash_q: '10000000',
        });
        expect(await executeOrdinary(scenario, request, scenario.ownerAccountId)).toEqual(
          committed,
        );
        expect(await readOrdinaryPersistence(scenario)).toEqual(after);
        expect(
          await database!
            .selectFrom('settlement_supplies')
            .selectAll()
            .where('world_id', '=', scenario.worldId)
            .where('site_id', '=', 'bereznyak')
            .executeTakeFirstOrThrow(),
        ).toEqual(shop);

        const shopAfter = async (siteId: string, ticks: bigint) => {
          await database!
            .updateTable('world_campaign_clocks')
            .set({
              starting_tick: (BigInt(shop.stocked_at_tick) + ticks).toString(),
              epoch_ms: String(Date.now()),
            })
            .where('world_id', '=', scenario.worldId)
            .execute();
          return readSupplyShop(
            database!,
            scenario.worldId,
            siteId,
            scenario.companyId,
            scenario.ownerAccountId,
          );
        };
        await database!
          .updateTable('settlement_supplies')
          .set({ rations: 0 })
          .where('world_id', '=', scenario.worldId)
          .where('site_id', '=', 'bereznyak')
          .execute();
        expect(await shopAfter('bereznyak', 1000n)).toMatchObject({
          rations: 60,
          herbalistMedicalUnits: 12,
        });
        // The exile closes her shelf for good. The large market still has dressings, dearer.
        expect(await shopAfter('kamenny-brod', 8000n)).toMatchObject({
          herbalistMedicalUnits: 12,
          medicalUnitPriceQ: '8000000',
        });
        expect((await shopAfter('bereznyak', 8000n))?.herbalistMedicalUnits).toBe(0);
        // The commands of this test run at the start of the epoch.
        await database!
          .updateTable('world_campaign_clocks')
          .set({ epoch_ms: '0' })
          .where('world_id', '=', scenario.worldId)
          .execute();
        const late = ordinaryRequest(
          scenario,
          {
            type: 'BuySupplies',
            payload: {
              siteId: 'bereznyak',
              quantity: 1,
              shopRevision: shop.revision,
              goodId: 'MEDICAL_UNIT',
            },
          },
          after.state,
        );
        await rejectOrdinaryUnchanged(scenario, late, 'OUT_OF_STOCK');
      }, withCompanyAtHerbalist);
    },
  );

  it.skipIf(database === undefined)(
    'persists rename and perk effects with their receipts and audit',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const rename = ordinaryRequest(scenario, {
          type: 'RenameCompany',
          payload: { name: 'Iron Watch', bannerId: 'banner' },
        });
        await commitOrdinary(scenario, rename);
        let stored = await readOrdinaryPersistence(scenario);
        expect(stored.state.economy.lifecycle.company).toMatchObject({
          name: 'Iron Watch',
          bannerId: 'banner',
        });
        const characterId = stored.state.economy.lifecycle.company!.currentLeaderId!;
        const perk = ordinaryRequest(
          scenario,
          {
            type: 'ChoosePerk',
            payload: { characterId, perkId: 'leadership-25-a', milestone: 25 },
          },
          stored.state,
        );
        await commitOrdinary(scenario, perk);
        stored = await readOrdinaryPersistence(scenario);
        expect(
          stored.state.economy.lifecycle.characters.find(
            (person) => person.identity.characterId === characterId,
          )?.perks,
        ).toEqual(['leadership-25-a']);
        expect(stored.receipts.map((receipt) => receipt.command_id).sort()).toEqual(
          [rename.commandId, perk.commandId].sort(),
        );
        expect(stored.audit.map((row) => (row.event as { type: string }).type)).toEqual([
          'CompanyRenamed',
          'PerkChosen',
        ]);
      });
    },
  );

  it.skipIf(database === undefined)(
    'equips carried equipment using server access evidence',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const characterId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
        const request = ordinaryRequest(scenario, {
          type: 'EquipItem',
          payload: { characterId, itemId: 'a-leader-sword', slotId: 'MAIN_HAND' },
        });
        await commitOrdinary(scenario, request);
        const stored = await readOrdinaryPersistence(scenario);
        expect(
          stored.state.economy.physical?.items.find(
            (item) => item.itemId === request.payload.itemId,
          )?.equipped,
        ).toEqual({ characterId, slots: ['MAIN_HAND'] });
        expect(stored.audit.map((row) => row.event)).toEqual([
          { type: 'ItemEquipped', commandId: request.commandId, ...request.payload },
        ]);
      });
    },
  );

  it
    .skipIf(database === undefined)
    .each(
      (['missing', 'other-party', 'carried'] as const).flatMap((proof) =>
        (['recovery', 'chapel'] as const).map((service) => ({ proof, service })),
      ),
    )(
    'authorizes $service after travel only with the current party carried-purse evidence ($proof)',
    async ({ proof, service }) => {
      const openingId = randomUUID();
      const walletId = `${openingId}:company-purse`;
      await withOrdinaryScenario(
        async (scenario) => {
          if (!database) throw new Error('company test database missing');
          const lifecycle = scenario.priorState.economy.lifecycle;
          const party = lifecycle.parties[0]!;
          const characterId = lifecycle.company!.currentLeaderId!;
          try {
            if (service === 'chapel')
              await seedFoulWellOutcome(
                scenario.worldId,
                scenario.companyId,
                'foul-well-truth-reported',
              );
            if (proof !== 'missing')
              await database
                .insertInto('company_opening_options')
                .values({
                  id: openingId,
                  world_id: scenario.worldId,
                  account_id: scenario.ownerAccountId,
                  company_id: scenario.companyId,
                  evidence: {
                    id: openingId,
                    worldId: scenario.worldId,
                    companyId: scenario.companyId,
                    partyId: proof === 'carried' ? party.partyId : 'another-party',
                  },
                  expires_at: new Date(60_000),
                  consumed_at: new Date(0),
                  consumed_command_id: 'test-opening',
                  consumed_request_key: 'test-opening-request',
                })
                .execute();
            const request =
              service === 'chapel'
                ? ordinaryRequest(scenario, {
                    type: 'ApplyCare',
                    payload: {
                      characterId: scenario.priorState.economy.physical!.conditions.find(
                        (entry) => entry.conditionId === 'care-instance',
                      )!.characterId,
                      conditionId: 'care-instance',
                      providerId: characterId,
                      mode: 'CHAPEL',
                    },
                  })
                : ordinaryRequest(scenario, {
                    type: 'SetAssignment',
                    payload: { characterId, assignment: 'RECOVERY' },
                  });
            if (proof !== 'carried') {
              await rejectOrdinaryUnchanged(scenario, request, 'CONTACT_OR_ACCESS_REQUIRED');
              return;
            }
            expect(await executeOrdinary(scenario, request)).toMatchObject({
              kind: 'COMMITTED',
              response: { commandId: request.commandId, ok: true },
            });
            const stored = await readOrdinaryPersistence(scenario);
            if (service === 'recovery')
              expect(
                stored.state.economy.lifecycle.characters.find(
                  (person) => person.identity.characterId === characterId,
                )?.presence.assignment,
              ).toBe('RECOVERY');
            const purse = stored.state.economy.finance.wallets.find(
              (wallet) => wallet.walletId === walletId,
            )!;
            expect(purse.location).toEqual(party.location);
            const beforeQ = scenario.priorState.economy.finance.wallets.find(
              (wallet) => wallet.walletId === walletId,
            )!.cashQ;
            expect(BigInt(purse.cashQ)).toBe(
              BigInt(beforeQ) - (service === 'chapel' ? 10_000_000n : 0n),
            );
            expect(await executeOrdinary(scenario, request)).toMatchObject({
              kind: 'COMMITTED',
              response: { commandId: request.commandId, ok: true },
            });
            expect(await readOrdinaryPersistence(scenario)).toEqual(stored);
          } finally {
            await database
              .deleteFrom('company_opening_options')
              .where('id', '=', openingId)
              .execute();
          }
        },
        (initial) => {
          const state = service === 'chapel' ? withCareAtChapel(initial) : initial;
          const finance = state.economy.finance;
          const pool = finance.pools.find((entry) => entry.poolId === 'local')!;
          return {
            ...state,
            economy: {
              ...state.economy,
              finance: {
                ...finance,
                pools: finance.pools.map((entry) =>
                  entry.poolId === pool.poolId ? { ...entry, walletId } : entry,
                ),
                wallets: finance.wallets.map((wallet) =>
                  wallet.walletId === pool.walletId
                    ? {
                        ...wallet,
                        walletId,
                        location: { ...wallet.location, siteId: 'old-site', areaId: 'old-yard' },
                      }
                    : wallet,
                ),
              },
            },
          };
        },
      );
    },
  );

  it.skipIf(database === undefined)(
    'assigns a local member to fed recovery, observes the assignment and only heals a future interval',
    async () => {
      await withOrdinaryScenario(
        async (scenario) => {
          const patientId = scenario.priorState.economy.lifecycle.characters.find(
            (person) =>
              person.identity.characterId !==
                scenario.priorState.economy.lifecycle.company!.currentLeaderId &&
              person.presence.fieldPartyId ===
                scenario.priorState.economy.lifecycle.parties[0]!.partyId,
          )!.identity.characterId;
          const partyId = scenario.priorState.economy.lifecycle.parties[0]!.partyId;
          const startingHealth = scenario.priorState.economy.physical!.vitals.find(
            (entry) => entry.characterId === patientId,
          )!.currentHealth;
          const rest = ordinaryRequest(scenario, {
            type: 'SetAssignment',
            payload: { characterId: patientId, assignment: 'RECOVERY' },
          });
          expect(await executeOrdinary(scenario, rest)).toMatchObject({
            kind: 'COMMITTED',
            response: { commandId: rest.commandId, ok: true },
          });
          let stored = await readOrdinaryPersistence(scenario);
          expect(
            stored.state.economy.lifecycle.characters.find(
              (person) => person.identity.characterId === patientId,
            )?.presence,
          ).toMatchObject({ assignment: 'RECOVERY', fieldPartyId: partyId });
          expect(
            stored.state.economy.lifecycle.knowledge.characters.find(
              (person) => person.identity.characterId === patientId,
            )?.presence.assignment,
          ).toBe('RECOVERY');
          expect(
            stored.state.economy.physical!.vitals.find((entry) => entry.characterId === patientId)
              ?.currentHealth,
          ).toBe(startingHealth);

          if (!database || !connectionString) throw new Error('company test database missing');
          const config = loadServerConfig({
            DATABASE_URL: connectionString,
            OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
            OIDC_CLIENT_ID: 'warwrit-local',
            OIDC_CLIENT_SECRET: 'local-only-secret',
            OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
            PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
            HOST: '127.0.0.1',
            PORT: '3107',
          });
          const app = buildApp({
            identity: { config: config.identity!, database },
            company: { database, worldId: scenario.worldId },
          });
          const sessionToken = randomUUID();
          await database
            .insertInto('identity_sessions')
            .values({
              token_digest: createHash('sha256').update(sessionToken).digest(),
              account_id: scenario.ownerAccountId,
              expires_at: new Date(Date.now() + 60_000),
            })
            .execute();
          await database
            .updateTable('world_campaign_clocks')
            .set({ epoch_ms: String(Date.now() - 2_160_000) })
            .where('world_id', '=', scenario.worldId)
            .execute();
          try {
            const recovered = await app.inject({
              method: 'GET',
              url: '/company',
              headers: { cookie: `warwrit_session=${sessionToken}` },
            });
            expect(recovered.statusCode).toBe(200);
            const recoveredHealth = recovered
              .json()
              .holdings.people.find(
                (person: { characterId: string }) => person.characterId === patientId,
              ).currentHealth as number;
            expect(recoveredHealth).toBeGreaterThan(startingHealth);
            stored = await readOrdinaryPersistence(scenario);
            expect(
              stored.state.economy.lifecycle.knowledge.characters.find(
                (person) => person.identity.characterId === patientId,
              )?.presence.assignment,
            ).toBe('RECOVERY');
            expect(
              stored.state.economy.physical!.knowledge.vitalSnapshots.find(
                (entry) => entry.characterId === patientId,
              )?.currentHealth,
            ).toBe(recoveredHealth);

            const sameTickRead = await app.inject({
              method: 'GET',
              url: '/company',
              headers: { cookie: `warwrit_session=${sessionToken}` },
            });
            expect(sameTickRead.json()).toEqual(recovered.json());
            expect(await readOrdinaryPersistence(scenario)).toEqual(stored);
            const beforeReturn = stored;

            const field = ordinaryRequest(
              scenario,
              {
                type: 'SetAssignment',
                payload: { characterId: patientId, assignment: 'FIELD' },
              },
              beforeReturn.state,
            );
            expect(
              await executeOrdinary(scenario, field, scenario.ownerAccountId, new Date()),
            ).toMatchObject({
              kind: 'COMMITTED',
              response: { commandId: field.commandId, ok: true },
            });
            stored = await readOrdinaryPersistence(scenario);
            expect(
              stored.state.economy.lifecycle.characters.find(
                (person) => person.identity.characterId === patientId,
              )?.presence,
            ).toMatchObject({ assignment: 'FIELD', fieldPartyId: partyId });
            const beforeRetry = await readOrdinaryPersistence(scenario);
            expect(
              await executeOrdinary(
                scenario,
                field,
                scenario.ownerAccountId,
                new Date(Date.now() + 21_600_000),
              ),
            ).toMatchObject({ kind: 'COMMITTED' });
            expect(await readOrdinaryPersistence(scenario)).toEqual(beforeRetry);
          } finally {
            await app.close();
            await database
              .deleteFrom('identity_sessions')
              .where('token_digest', '=', createHash('sha256').update(sessionToken).digest())
              .execute();
          }
        },
        (state) => {
          const patientId = state.economy.lifecycle.characters.find(
            (person) =>
              person.identity.characterId !== state.economy.lifecycle.company!.currentLeaderId &&
              person.presence.fieldPartyId === state.economy.lifecycle.parties[0]!.partyId,
          )!.identity.characterId;
          const physical = state.economy.physical!;
          const reduce = (vitals: (typeof physical.vitals)[number]) =>
            vitals.characterId === patientId
              ? { ...vitals, currentHealth: Math.max(1, vitals.currentHealth - 1) }
              : vitals;
          return readCompanyCombatAggregateState({
            ...state,
            economy: {
              ...state.economy,
              finance: {
                ...state.economy.finance,
                wallets: state.economy.finance.wallets.map((wallet) =>
                  wallet.walletId ===
                  state.economy.finance.pools.find((pool) => pool.poolId === 'local')!.walletId
                    ? { ...wallet, location: state.economy.lifecycle.parties[0]!.location }
                    : wallet,
                ),
              },
              physical: {
                ...physical,
                vitals: physical.vitals.map(reduce),
                knowledge: {
                  ...physical.knowledge,
                  vitalSnapshots: physical.knowledge.vitalSnapshots.map(reduce),
                },
              },
            },
          });
        },
      );
    },
  );

  it.skipIf(database === undefined)(
    'begins and ends the same field camp and rejects duplicate transitions atomically',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const begin = ordinaryRequest(scenario, { type: 'BeginFieldCamp', payload: {} });
        await commitOrdinary(scenario, begin);
        const begun = await readOrdinaryPersistence(scenario);
        expect(begun.state.economy.finance.maintenance).toMatchObject([
          {
            kind: 'FIELD_CAMP',
            partyId: scenario.priorState.economy.lifecycle.parties[0]!.partyId,
            endedAt: null,
          },
        ]);
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, { type: 'BeginFieldCamp', payload: {} }, begun.state),
          'UNSUPPORTED_ACTION',
        );
        const end = ordinaryRequest(scenario, { type: 'EndFieldCamp', payload: {} }, begun.state);
        await commitOrdinary(scenario, end);
        const ended = await readOrdinaryPersistence(scenario);
        expect(ended.state.economy.finance.maintenance).toMatchObject([
          {
            agreementId: begun.state.economy.finance.maintenance[0]!.agreementId,
            endedAt: '1000',
            knownEndedAt: '1000',
          },
        ]);
        expect(
          JSON.parse(
            ended.state.economy.finance.applied.find(
              (receipt) => receipt.commandId === end.commandId,
            )!.requestKey,
          ),
        ).toMatchObject({
          type: 'EndMaintenance',
          payload: {
            agreementOrCampId: begun.state.economy.finance.maintenance[0]!.agreementId,
            reason: 'LEAVE',
          },
        });
        expect(ended.audit.map((row) => (row.event as { type: string }).type)).toEqual([
          'FieldCampBegun',
          'FieldCampEnded',
        ]);
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, { type: 'EndFieldCamp', payload: {} }, ended.state),
          'UNSUPPORTED_ACTION',
        );
      });
    },
  );

  it.skipIf(database === undefined)(
    'rejects invalid intents, inaccessible equipment and unavailable camps without domain writes',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, {
            type: 'RenameCompany',
            payload: { name: '', bannerId: 'banner' },
          }),
          'INVALID_COMMAND',
        );
        const characterId = scenario.priorState.economy.lifecycle.company!.currentLeaderId!;
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, {
            type: 'EquipItem',
            payload: { characterId, itemId: 'missing-item', slotId: 'MAIN_HAND' },
          }),
          'CONTACT_OR_ACCESS_REQUIRED',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, {
            type: 'EquipItem',
            payload: { characterId, itemId: 'fixture-rations-0', slotId: 'MAIN_HAND' },
          }),
          'UNSUPPORTED_ACTION',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, {
            type: 'EquipItem',
            payload: { characterId, itemId: 'a-leader-sword', slotId: 'HEAD' },
          }),
          'UNSUPPORTED_ACTION',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, { type: 'EndFieldCamp', payload: {} }),
          'UNSUPPORTED_ACTION',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          ordinaryRequest(scenario, {
            type: 'SetAssignment',
            payload: { characterId: 'missing-member', assignment: 'RECOVERY' },
          }),
          'CONTACT_OR_ACCESS_REQUIRED',
        );
      });
    },
  );

  it.skipIf(database === undefined)(
    'returns the original receipt before stale revision and advanced clock; refuses collisions and foreign receipt reads',
    async () => {
      await withOrdinaryScenario(async (scenario) => {
        const request = ordinaryRequest(scenario, {
          type: 'RenameCompany',
          payload: { name: 'Iron Watch', bannerId: 'banner' },
        });
        const accepted = await commitOrdinary(scenario, request);
        const before = await readOrdinaryPersistence(scenario);
        expect(before.receipts[0]?.response).toEqual(accepted.response);
        expect(
          await executeOrdinary(scenario, request, scenario.ownerAccountId, new Date(86400000)),
        ).toEqual(accepted);
        expect(await readOrdinaryPersistence(scenario)).toEqual(before);
        await rejectOrdinaryUnchanged(
          scenario,
          { ...request, payload: { ...request.payload, name: 'Changed body' } },
          'IDEMPOTENCY_CONFLICT',
        );
        await rejectOrdinaryUnchanged(
          scenario,
          request,
          'NOT_AUTHORIZED',
          scenario.foreignAccountId,
          403,
        );
      });
    },
  );
});

it('caps an armour repair and refuses to draw from a wagon with personal kits', () => {
  const state = withRepairableCompanyCoat(createDepartureScenario(randomUUID(), '1000').priorState);
  const { economy } = state;
  const physical = economy.physical!;
  const coat = physical.items.find(
    (item) => item.definitionId === 'padded-coat' && item.owner.kind === 'COMPANY',
  )!;
  const kit = physical.items.find((item) => item.definitionId === 'repair-unit')!;
  const quote = (condition: number, mixed = false, kits?: number, stock = kit.quantity) => {
    const items = physical.items.map((item) =>
      item === coat
        ? { ...item, currentCondition: condition }
        : item === kit
          ? { ...item, quantity: stock }
          : item,
    );
    if (mixed)
      items.push({
        ...kit,
        itemId: 'private-kit',
        owner: { kind: 'CHARACTER', id: coat.equipped!.characterId },
      });
    return prepareItemRepair(
      { ...state, economy: { ...economy, physical: { ...physical, items } } },
      { itemId: coat.itemId, ...(kits !== undefined && { kits }) },
      '1000',
    );
  };
  expect(quote(39)?.repairTo).toBe(40);
  expect(quote(40)).toBeUndefined();
  expect(quote(39, true)).toBeUndefined();
  // One order may use as many kits as the damage and the wagon allow, never more.
  expect(quote(12, false, 6, 9)).toMatchObject({ kits: 6, repairTo: 40 });
  expect(quote(12, false, 4, 4)).toMatchObject({ kits: 4, repairTo: 32 });
  expect(quote(12, false, 7, 9)).toBeUndefined();
  expect(quote(12, false, 5, 4)).toBeUndefined();
});

it('does not issue item transfer access during an active battle', () => {
  const state = withSurrenderGroundSource(createCompanyStateFixture());
  const activeBattle = {
    ...state,
    encounter: { ...state.encounter, active: {} },
  } as unknown as CompanyCombatAggregateState;
  expect(
    itemTransferAccess(
      activeBattle,
      {
        itemId: 'a-leader-sword',
        quantity: 1,
        fromContainerId: 'surrender-ground-bundle',
        toContainerId: 'fixture-supply',
      },
      '0',
    ),
  ).toBeUndefined();
});

it('selects a capable operator without hiding the injured owner’s accessible bag', () => {
  const state = withSurrenderGroundSource(createCompanyStateFixture());
  const partyId = state.economy.lifecycle.parties[0]?.partyId;
  const firstLocalPerson = state.economy.lifecycle.characters.find(
    (character) =>
      character.presence.fieldPartyId === partyId &&
      character.presence.availability === 'AVAILABLE',
  );
  if (!firstLocalPerson) throw new Error('Expected an available local person');
  const injured = {
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...state.economy.lifecycle,
        characters: state.economy.lifecycle.characters.map((character) =>
          character.identity.characterId === firstLocalPerson.identity.characterId
            ? { ...character, conditionIds: ['critical-bleed'] }
            : character,
        ),
      },
    },
  };
  const options = itemTransferOptions(injured);
  expect(options?.operatorId).not.toBe(firstLocalPerson.identity.characterId);
  expect(
    options?.items.some(
      (item) =>
        item.owner.kind === 'CHARACTER' && item.owner.id === firstLocalPerson.identity.characterId,
    ),
  ).toBe(true);
});

it('projects a local world bundle as a source and keeps it out of destination choices', () => {
  const state = withSurrenderGroundSource(createCompanyStateFixture());
  const lifecycle = state.economy.lifecycle;
  const memberIds = lifecycle.memberships
    .filter((membership) => membership.companyId === lifecycle.companyId && !membership.endedAt)
    .map((membership) => membership.characterId);
  const { transfer, items } = projectCompanyHoldings(state, lifecycle.companyId, memberIds);
  expect(items.find((item) => item.itemId === 'a-leader-sword')?.inPartySupply).toBe(false);
  expect(items.find((item) => item.itemId === 'fixture-rations-0')?.inPartySupply).toBe(false);
  expect(transfer?.items).toContainEqual({
    itemId: 'a-leader-sword',
    containerId: 'surrender-ground-bundle',
    quantity: expect.any(Number),
  });
  expect(transfer?.containers).toContainEqual({
    containerId: 'surrender-ground-bundle',
    kind: 'GROUND_BUNDLE',
    carrierCharacterId: null,
    canReceive: false,
  });
  expect(
    transfer?.containers.find((container) => container.containerId === 'fixture-supply'),
  ).toMatchObject({ canReceive: true });
});

type OrdinaryIntent = OrdinaryPlayerCompanyCommandV2Dto extends infer Request
  ? Request extends OrdinaryPlayerCompanyCommandV2Dto
    ? Pick<Request, 'type' | 'payload'>
    : never
  : never;

function ordinaryRequest<Intent extends OrdinaryIntent>(
  scenario: Scenario,
  intent: Intent,
  state = scenario.priorState,
) {
  return {
    schemaVersion: 2 as const,
    commandId: randomUUID(),
    expectedPublicRevision: state.economy.lifecycle.knowledge.revision,
    ...intent,
  };
}

async function withOrdinaryScenario(
  run: (scenario: Scenario) => Promise<void>,
  prepareState: (state: CompanyCombatAggregateState) => CompanyCombatAggregateState = (state) =>
    state,
) {
  if (!database) throw new Error('company test database missing');
  const base = createDepartureScenario(randomUUID(), '1000');
  const economy = base.priorState.economy;
  const characterId = economy.lifecycle.company!.currentLeaderId!;
  const ordinaryState = readCompanyCombatAggregateState({
    ...base.priorState,
    economy: {
      ...economy,
      lifecycle: {
        ...economy.lifecycle,
        characters: economy.lifecycle.characters.map((person) =>
          person.identity.characterId === characterId
            ? {
                ...person,
                skills: { ...person.skills, leadership: initialSkillProgress(25, 'ordinary-perk') },
              }
            : person,
        ),
      },
      physical: {
        ...economy.physical!,
        items: economy.physical!.items.map((item) =>
          item.itemId === 'a-leader-sword' ? { ...item, equipped: null } : item,
        ),
      },
    },
  });
  const priorState = prepareState(ordinaryState);
  const scenario = { ...base, priorState };
  await seedScenario(database, scenario);
  try {
    await database
      .insertInto('world_campaign_clocks')
      .values({ world_id: scenario.worldId, epoch_ms: '0', starting_tick: '1000' })
      .execute();
    await run(scenario);
  } finally {
    await database
      .deleteFrom('world_campaign_clocks')
      .where('world_id', '=', scenario.worldId)
      .execute();
    await cleanupScenario(database, scenario);
  }
}

function withRepairableCompanyCoat(
  state: CompanyCombatAggregateState,
  includeRepairUnit = true,
): CompanyCombatAggregateState {
  const physical = state.economy.physical!;
  const companyId = state.economy.lifecycle.companyId;
  const leaderId = state.economy.lifecycle.company!.currentLeaderId!;
  const coat = physical.items.find(
    (item) => item.definitionId === 'padded-coat' && item.equipped?.characterId === leaderId,
  );
  const partyId = state.economy.lifecycle.parties[0]!.partyId;
  const wagon = physical.containers.find(
    (container) =>
      container.kind === 'PARTY_SUPPLY' &&
      container.carrier?.kind === 'PARTY' &&
      container.carrier.id === partyId &&
      container.custodian.kind === 'COMPANY' &&
      container.custodian.id === companyId &&
      container.access === 'COMPANY' &&
      container.closed === null,
  );
  if (!coat || !wagon) throw new Error('Repair fixture coat or company wagon is missing');
  const companyCoat = {
    ...coat,
    owner: { kind: 'COMPANY' as const, id: companyId },
    currentCondition: 0,
    contentRevision: '2',
  };
  const repairUnit = {
    itemId: 'company-repair-units',
    definitionId: 'repair-unit',
    owner: { kind: 'COMPANY' as const, id: companyId },
    containerId: wagon.containerId,
    quantity: 2,
    currentCondition: 10000,
    maximumCondition: 10000,
    contentRevision: '1',
    provenance: { sourceId: 'company-repair-units-source', parentItemId: null, ordinal: 0 },
    equipped: null,
    tombstone: null,
  };
  const loadout = (source: typeof physical.items) => {
    const items = source
      .filter((item) => item.definitionId !== 'repair-unit')
      .map((item) => {
        if (item.itemId === coat.itemId) return companyCoat;
        if (item.itemId === 'a-leader-sword')
          return { ...item, equipped: { characterId: leaderId, slots: ['MAIN_HAND'] as const } };
        return item;
      });
    if (includeRepairUnit) items.push(repairUnit);
    return items;
  };
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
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
}

function withSurrenderGroundSource(
  state: CompanyCombatAggregateState,
  location?: { readonly kind: 'AT'; readonly siteId: string; readonly areaId: string },
  makeCarryingRoom = false,
): CompanyCombatAggregateState {
  const physical = state.economy.physical!;
  const party = state.economy.lifecycle.parties[0];
  if (!party || party.location.kind !== 'AT') throw new Error('Expected a local test party');
  const source = {
    containerId: 'surrender-ground-bundle',
    kind: 'GROUND_BUNDLE' as const,
    location: location ?? party.location,
    custodian: { kind: 'WORLD' as const, id: state.economy.lifecycle.worldId },
    carrier: null,
    capacityG: 100_000,
    access: 'CUSTODIAN' as const,
    closed: null,
  };
  const store = {
    containerId: 'local-supply-store',
    kind: 'STATIC' as const,
    location: party.location,
    custodian: { kind: 'COMPANY' as const, id: state.economy.lifecycle.companyId },
    carrier: null,
    capacityG: 200_000,
    access: 'COMPANY' as const,
    closed: null,
  };
  const rationCarrierIds = new Set(
    physical.containers
      .filter((container) => container.carrier !== null)
      .map((container) => container.containerId),
  );
  const sword = physical.items.find((entry) => entry.itemId === 'a-leader-sword');
  if (!sword) throw new Error('Expected the leader sword in the test fixture');
  const changedItems = physical.items.map((entry) => {
    if (entry.itemId === sword.itemId)
      return { ...entry, containerId: source.containerId, equipped: null };
    if (
      makeCarryingRoom &&
      entry.definitionId === 'ration' &&
      entry.containerId !== null &&
      rationCarrierIds.has(entry.containerId)
    )
      return { ...entry, containerId: store.containerId };
    return entry;
  });
  const changedItemIds = new Set(
    changedItems
      .filter((entry, index) => entry !== physical.items[index])
      .map((entry) => entry.itemId),
  );
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      physical: {
        ...physical,
        containers: [...physical.containers, source, ...(makeCarryingRoom ? [store] : [])],
        items: changedItems,
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: [
            ...physical.knowledge.containerSnapshots.filter(
              (entry) => entry.containerId !== source.containerId,
            ),
            source,
            ...(makeCarryingRoom ? [store] : []),
          ],
          itemSnapshots: [
            ...physical.knowledge.itemSnapshots.filter(
              (entry) => !changedItemIds.has(entry.itemId),
            ),
            ...changedItems.filter((entry) => changedItemIds.has(entry.itemId)),
          ],
        },
      },
    },
  });
}

function withEstateSurrenderGroundSource(state: CompanyCombatAggregateState) {
  const grounded = withSurrenderGroundSource(state);
  const physical = grounded.economy.physical!;
  const characterId = grounded.economy.lifecycle.company!.currentLeaderId!;
  const item = physical.items.find((entry) => entry.itemId === 'a-leader-sword')!;
  const estateItem = { ...item, owner: { kind: 'ESTATE' as const, id: characterId } };
  return readCompanyCombatAggregateState({
    ...grounded,
    economy: {
      ...grounded.economy,
      physical: {
        ...physical,
        items: physical.items.map((entry) => (entry.itemId === item.itemId ? estateItem : entry)),
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: physical.knowledge.itemSnapshots.map((entry) =>
            entry.itemId === item.itemId ? estateItem : entry,
          ),
        },
      },
    },
  });
}

function withCareState(
  state: CompanyCombatAggregateState,
  conditionKind: 'STABLE' | 'CRITICAL' | 'EXPIRED' = 'STABLE',
): CompanyCombatAggregateState {
  const root = state.economy;
  const providerId = root.lifecycle.company!.currentLeaderId!;
  const patientId = root.lifecycle.characters.find(
    (person) =>
      person.identity.characterId !== providerId &&
      person.presence.fieldPartyId === root.lifecycle.parties[0]!.partyId,
  )!.identity.characterId;
  const conditionAge = { STABLE: 0n, CRITICAL: 250n, EXPIRED: 251n }[conditionKind];
  const onsetTick = campaignTick((BigInt(root.lifecycle.campaignTick) - conditionAge).toString());
  const binding = {
    characterId: patientId,
    definitionId: conditionKind === 'STABLE' ? 'severe-stable-wound' : 'critical-bleed',
    conditionId: 'care-instance',
    sourceEventId: 'care-condition-source',
    causeId: 'care-condition-cause',
    onsetTick,
    ...(conditionKind !== 'STABLE'
      ? { deadlineTick: campaignTick((BigInt(onsetTick) + 250n).toString()) }
      : {}),
  };
  const actualCharacters = root.lifecycle.characters.map((character) => ({
    ...character,
    ...(character.identity.characterId === patientId
      ? { conditionIds: [...character.conditionIds, binding.definitionId] }
      : {}),
    ...(character.identity.characterId === providerId
      ? {
          skills: { ...character.skills, medicine: initialSkillProgress(5, 'care-doctor') },
          aptitudeBySkill: { ...character.aptitudeBySkill, medicine: 10000 },
        }
      : {}),
  }));
  const knownCharacters = root.lifecycle.knowledge.characters.map((character) => ({
    ...character,
    ...(character.identity.characterId === patientId
      ? { conditionIds: [...character.conditionIds, binding.definitionId] }
      : {}),
    ...(character.identity.characterId === providerId
      ? {
          skills: { ...character.skills, medicine: 5 },
          aptitudeBySkill: { ...character.aptitudeBySkill, medicine: 10000 },
        }
      : {}),
  }));
  const lifecycle = {
    ...root.lifecycle,
    characters: actualCharacters,
    knowledge: { ...root.lifecycle.knowledge, characters: knownCharacters },
  };
  const loaded = createCompanyPhysicalState(lifecycle, {
    conditionBindings: [binding],
    knownConditionBindings: [binding],
  });
  const medical = {
    itemId: 'care-medical-unit',
    definitionId: 'medical-unit',
    owner: { kind: 'COMPANY' as const, id: root.lifecycle.companyId },
    containerId: root.physical!.containers.find(
      (container) =>
        container.carrier?.kind === 'PARTY' &&
        container.carrier.id === root.lifecycle.parties[0]!.partyId,
    )!.containerId,
    quantity: 2,
    currentCondition: 10000,
    maximumCondition: 10000,
    contentRevision: '1',
    provenance: { sourceId: 'care-test-item', parentItemId: null, ordinal: 0 },
    equipped: null,
    tombstone: null,
  };
  const thirdMember = root.lifecycle.characters.find(
    (person) =>
      person.identity.characterId !== providerId &&
      person.identity.characterId !== patientId &&
      root.lifecycle.memberships.some(
        (member) => member.characterId === person.identity.characterId && member.endedAt === null,
      ),
  )!;
  const privatePack = {
    ...root.physical!.containers.find(
      (container) => container.containerId === medical.containerId,
    )!,
    containerId: 'care-private-pack',
    kind: 'CARRIED' as const,
    custodian: { kind: 'CHARACTER' as const, id: thirdMember.identity.characterId },
    carrier: { kind: 'CHARACTER' as const, id: thirdMember.identity.characterId },
    location: thirdMember.presence.location,
    access: 'OWNER' as const,
  };
  const additionalMaterials = [
    { ...medical, itemId: 'private-medical-unit', containerId: privatePack.containerId },
    {
      ...medical,
      itemId: 'personal-medical-unit',
      owner: { kind: 'CHARACTER' as const, id: thirdMember.identity.characterId },
    },
  ];
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...root,
      lifecycle,
      physical: {
        ...root.physical!,
        conditions: loaded.conditions,
        containers: [...root.physical!.containers, privatePack],
        items: [...root.physical!.items, medical, ...additionalMaterials],
        knowledge: {
          ...root.physical!.knowledge,
          conditionSnapshots: loaded.knowledge.conditionSnapshots,
          containerSnapshots: [...root.physical!.knowledge.containerSnapshots, privatePack],
          itemSnapshots: [
            ...root.physical!.knowledge.itemSnapshots,
            medical,
            ...additionalMaterials,
          ],
        },
      },
    },
  });
}

function withCareAtChapel(state: CompanyCombatAggregateState): CompanyCombatAggregateState {
  return withCompanyAtPlace(withCareState(state), 'kamenny-brod', 'kamenny-brod-market');
}

function withoutHealers(state: CompanyCombatAggregateState): CompanyCombatAggregateState {
  const forget = <T extends { readonly skills: Readonly<Record<string, unknown>> }>(person: T) => {
    const { medicine: _medicine, ...skills } = person.skills;
    return { ...person, skills };
  };
  const { lifecycle } = state.economy;
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...lifecycle,
        characters: lifecycle.characters.map(forget),
        knowledge: {
          ...lifecycle.knowledge,
          characters: lifecycle.knowledge.characters.map(forget),
        },
      },
    },
  });
}

function withCompanyAtHerbalist(state: CompanyCombatAggregateState): CompanyCombatAggregateState {
  const root = state.economy;
  const physical = root.physical!;
  const reducedRations = physical.items.map((entry) =>
    entry.definitionId === 'ration' ? { ...entry, quantity: Math.min(entry.quantity, 10) } : entry,
  );
  const byId = new Map(reducedRations.map((entry) => [entry.itemId, entry]));
  const lighter = readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...root,
      physical: {
        ...physical,
        items: reducedRations,
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: physical.knowledge.itemSnapshots.map(
            (entry) => byId.get(entry.itemId) ?? entry,
          ),
        },
      },
    },
  });
  return withCompanyAtPlace(lighter, 'bereznyak', 'bereznyak-green');
}

function withCompanyAtPlace(
  cared: CompanyCombatAggregateState,
  siteId: string,
  areaId: string,
): CompanyCombatAggregateState {
  const root = cared.economy;
  const party = root.lifecycle.parties[0]!;
  const location = { kind: 'AT' as const, siteId, areaId };
  const localPool = root.finance.pools.find((entry) => entry.poolId === 'local')!;
  const physical = root.physical!;
  const containerIds = new Set(
    physical.containers
      .filter((entry) => entry.carrier?.kind === 'PARTY' && entry.carrier.id === party.partyId)
      .map((entry) => entry.containerId),
  );
  return readCompanyCombatAggregateState({
    ...cared,
    economy: {
      ...root,
      lifecycle: {
        ...root.lifecycle,
        parties: root.lifecycle.parties.map((entry) =>
          entry.partyId === party.partyId ? { ...entry, location } : entry,
        ),
        characters: root.lifecycle.characters.map((entry) =>
          entry.presence.fieldPartyId === party.partyId
            ? { ...entry, presence: { ...entry.presence, location } }
            : entry,
        ),
      },
      finance: {
        ...root.finance,
        wallets: root.finance.wallets.map((entry) =>
          entry.walletId === localPool.walletId
            ? { ...entry, location, cashQ: '100000000' }
            : entry,
        ),
      },
      physical: {
        ...physical,
        containers: physical.containers.map((entry) =>
          containerIds.has(entry.containerId) ? { ...entry, location } : entry,
        ),
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: physical.knowledge.containerSnapshots.map((entry) =>
            containerIds.has(entry.containerId) ? { ...entry, location } : entry,
          ),
        },
      },
    },
  });
}

async function seedFoulWellOutcome(
  worldId: string,
  companyId: string,
  slotId: 'foul-well-truth-reported' | 'foul-well-aghafya-accused',
) {
  if (!database) throw new Error('company test database missing');
  const profile = ordinaryContractProfile('ci.m1.foul-well.01');
  if (!profile) throw new Error('foul-well profile missing');
  const sourceEventId = randomUUID();
  const atTick = '1000';
  const fact = { slotId, companyId, sourceEventId, atTick };
  await database
    .insertInto('ordinary_contracts')
    .values({
      world_id: worldId,
      instance_id: profile.instanceId,
      profile_id: profile.definitionId,
      revision: '1',
      wallet_id: profile.walletId,
      wallet_q: profile.genesisWalletQ,
      state: {
        ...ordinaryContractGenesis(profile),
        revision: '1',
        ownerCompanyId: companyId,
        acceptedTerms: ordinaryContractTerms(profile),
        facts: [fact],
        outcome: { kind: 'SUCCESS', companyId, sourceEventId, atTick },
      },
    })
    .execute();
}

async function executeOrdinary(
  scenario: Scenario,
  request: Exclude<OrdinaryPlayerCompanyCommandV2Dto, { type: 'PayDeceasedWages' }>,
  accountId = scenario.ownerAccountId,
  now = new Date(0),
) {
  if (!database) throw new Error('company test database missing');
  return database.transaction().execute((transaction) =>
    executeOrdinaryPlayerCompanyCommand({
      transaction,
      accountId,
      expectedCompanyId: scenario.companyId,
      worldId: scenario.worldId,
      request,
      requestKey: canonicalJson(request),
      now,
    }),
  );
}

async function readOrdinaryPersistence(scenario: Scenario) {
  if (!database) throw new Error('company test database missing');
  const snapshot = await database
    .selectFrom('company_snapshots')
    .selectAll()
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .executeTakeFirstOrThrow();
  const receipts = await database
    .selectFrom('company_receipts')
    .selectAll()
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .orderBy('command_id')
    .execute();
  const audit = await database
    .selectFrom('company_audit_events')
    .selectAll()
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .orderBy('sequence')
    .execute();
  return { snapshot, state: readCompanyCombatAggregateState(snapshot.state), receipts, audit };
}

async function commitOrdinary(
  scenario: Scenario,
  request: Exclude<OrdinaryPlayerCompanyCommandV2Dto, { type: 'PayDeceasedWages' }>,
) {
  const result = await executeOrdinary(scenario, request);
  const stored = await readOrdinaryPersistence(scenario);
  expect(result).toEqual({
    kind: 'COMMITTED',
    response: {
      commandId: request.commandId,
      ok: true,
      publicRevision: stored.state.economy.lifecycle.knowledge.revision,
    },
  });
  expect(BigInt(stored.state.economy.lifecycle.knowledge.revision)).toBeGreaterThan(
    BigInt(request.expectedPublicRevision),
  );
  expect(stored.receipts.find((receipt) => receipt.command_id === request.commandId)).toMatchObject(
    { response: result.response, resulting_revision: stored.snapshot.canonical_revision },
  );
  return result;
}

async function rejectOrdinaryUnchanged(
  scenario: Scenario,
  request: Exclude<OrdinaryPlayerCompanyCommandV2Dto, { type: 'PayDeceasedWages' }>,
  code: string,
  accountId = scenario.ownerAccountId,
  statusCode = 409,
) {
  const before = await readOrdinaryPersistence(scenario);
  expect(await executeOrdinary(scenario, request, accountId)).toMatchObject({
    kind: 'REJECTED',
    statusCode,
    response: { code },
  });
  expect(await readOrdinaryPersistence(scenario)).toEqual(before);
}

interface Scenario extends ScenarioBase {
  readonly commandId: string;
  readonly command: unknown;
  readonly context: EconomyContext & Pick<PracticeContext, 'practiceFacts'>;
  readonly identity: CompanyWorldRequestIdentity;
  readonly requestBody: Readonly<Record<string, unknown>>;
  readonly travelEffect: TrustedCompanyTravelEffect;
}

interface ScenarioBase {
  readonly worldId: string;
  readonly companyId: string;
  readonly ownerAccountId: string;
  readonly foreignAccountId: string;
  readonly priorState: CompanyCombatAggregateState;
  readonly atState: CompanyCombatAggregateState;
  readonly transit: TrustedTransitSegment;
  readonly transitSegments: readonly TrustedTransitSegment[];
  readonly travelEffect: TrustedCompanyTravelEffect;
}

function createScenario(): Scenario {
  return createCommandScenario(createTransitState(), randomUUID());
}

function createDepartureScenario(commandId: string, targetTick: string): Scenario {
  const base = createTransitState();
  const departureEffect: TrustedCompanyTravelEffect = {
    kind: 'DEPARTURE',
    input: {
      region: SEROE_PORECHYE,
      partyId: base.transit.partyId,
      intent: { kind: 'ROUTE', purpose: 'NEW', edgeIds: ['kamenny-brod-severny-dvor'] },
      atTick: campaignTick(targetTick),
      expectedRouteEpoch: '0',
      currentRouteEpoch: '0',
      segmentId: randomUUID(),
    },
  };
  return createCommandScenario(
    { ...base, priorState: base.atState, transitSegments: [], travelEffect: departureEffect },
    commandId,
    campaignTick(targetTick),
  );
}

function createTransitState(): ScenarioBase {
  const worldId = randomUUID();
  const companyId = randomUUID();
  const ownerAccountId = randomUUID();
  const foreignAccountId = randomUUID();
  const base = createCompanyStateFixture();
  const lifecycle = base.economy.lifecycle;
  const partyId = lifecycle.parties[0]?.partyId;
  if (!partyId) throw new Error('Company fixture party missing');
  const memberIds = lifecycle.characters
    .filter((character) => character.presence.fieldPartyId !== null)
    .map((character) => character.identity.characterId);
  const replacements = new Map<string, string>([
    [lifecycle.worldId, worldId],
    [lifecycle.companyId, companyId],
    [partyId, randomUUID()],
    ...memberIds.map((id) => [id, randomUUID()] as const),
  ]);
  const remapped = JSON.parse(
    JSON.stringify(base, (_key, value: unknown) =>
      typeof value === 'string' ? (replacements.get(value) ?? value) : value,
    ),
  ) as CompanyCombatAggregateState;
  const economy = remapped.economy;
  const physical = economy.physical;
  if (!physical) throw new Error('Company fixture physical state missing');
  const remappedPartyId = replacements.get(partyId)!;
  const origin = { kind: 'AT' as const, siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
  const rationContainers = physical.items
    .filter((item) => item.definitionId === 'ration')
    .map((item) => item.containerId);
  const rationContainerId = rationContainers[0];
  if (
    rationContainerId === undefined ||
    rationContainerId === null ||
    rationContainers.some((containerId) => containerId !== rationContainerId)
  )
    throw new Error('Company fixture ration container missing or inconsistent');
  const moveContainer = (container: (typeof physical.containers)[number]) =>
    container.containerId === rationContainerId
      ? {
          ...container,
          kind: 'PARTY_SUPPLY' as const,
          location: origin,
          carrier: { kind: 'PARTY' as const, id: remappedPartyId },
        }
      : { ...container, location: origin };
  const initial = readCompanyCombatAggregateState({
    ...remapped,
    economy: {
      ...economy,
      lifecycle: {
        ...economy.lifecycle,
        revision: canonicalRevision('7'),
        parties: economy.lifecycle.parties.map((party) => ({ ...party, location: origin })),
        characters: economy.lifecycle.characters.map((character) =>
          character.presence.fieldPartyId === null
            ? character
            : { ...character, presence: { ...character.presence, location: origin } },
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
  const departure = preparePartyTravelDeparture({
    root: {
      lifecycle: initial.economy.lifecycle,
      finance: initial.economy.finance,
      physical: initial.economy.physical!,
    },
    region: SEROE_PORECHYE,
    partyId: remappedPartyId,
    intent: { kind: 'ROUTE', purpose: 'NEW', edgeIds: ['kamenny-brod-severny-dvor'] },
    atTick: initial.economy.lifecycle.campaignTick,
    expectedRouteEpoch: '0',
    currentRouteEpoch: '0',
    segmentId: randomUUID(),
  });
  const priorState = readCompanyCombatAggregateState({
    ...initial,
    economy: {
      ...initial.economy,
      lifecycle: departure.root.lifecycle,
      physical: departure.root.physical,
    },
  });
  const transit = departure.transitSegment;
  const destination = SEROE_PORECHYE.sites.find(
    (site) => site.siteId === departure.route.segment.toSiteId,
  );
  const area = destination?.areas[0];
  if (!area) throw new Error('Travel fixture destination area missing');
  const travelEffect = {
    kind: 'ARRIVAL' as const,
    input: {
      region: SEROE_PORECHYE,
      candidate: {
        worldId: departure.route.worldId,
        partyId: departure.route.partyId,
        segmentId: departure.route.segment.segmentId,
        regionVersion: departure.route.regionVersion,
        routeEpoch: departure.route.routeEpoch,
        cause: 'ROUTE_ARRIVAL' as const,
        location: { kind: 'AT' as const, siteId: destination!.siteId, areaId: area.areaId },
        notBefore: departure.route.segment.arrivalNotBefore,
      },
      acceptedRoute: departure.route,
      currentRouteEpoch: departure.route.routeEpoch,
      trustedNow: departure.route.segment.arrivalNotBefore,
    },
  };
  return {
    worldId,
    companyId,
    ownerAccountId,
    foreignAccountId,
    priorState,
    atState: initial,
    transit,
    transitSegments: [transit],
    travelEffect,
  };
}

function createCommandScenario(
  base: ScenarioBase,
  commandId: string,
  targetTick: TrustedTransitSegment['dueTick'] = base.transit.dueTick,
): Scenario {
  const priorState = base.priorState;
  const lifecycle = priorState.economy.lifecycle;
  const transit = base.transit;
  const sourceEventId = `world-travel-advance-${commandId}`;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId,
    sourceEventId,
    worldId: lifecycle.worldId,
    companyId: lifecycle.companyId,
    actorRef: { kind: 'SYSTEM', id: 'world-travel' },
    expectedRevision: lifecycle.revision,
    campaignTick: targetTick,
    rulesetId: COMPANY_RULESET_ID,
    type: 'AdvanceCampaign',
    payload: { toTick: targetTick, authoritativeInputs: [] },
  });
  if (!parsed.ok) throw new Error('Company travel command did not parse');
  const command = parsed.command;
  const context: EconomyContext & Pick<PracticeContext, 'practiceFacts'> = {
    worldId: lifecycle.worldId,
    companyId: lifecycle.companyId,
    principal: { kind: 'SYSTEM', id: 'world-travel' },
    publicRevision: lifecycle.knowledge.revision,
    canonicalRevision: lifecycle.revision,
    atTick: targetTick as typeof transit.dueTick,
    completeGraph: true,
    contactIds: [],
    facts: [],
    financeFacts: [],
    physicalFacts: [],
    practiceFacts: [],
    trustedTransitSegments: base.transitSegments,
    internalGrant: {
      commandId,
      sourceEventId,
      canonicalRequest: canonicalJson(command),
    },
  };
  const requestBody = {
    schemaVersion: 1,
    commandId,
    expectedPublicRevision: lifecycle.knowledge.revision,
    expectedRouteEpoch: base.transitSegments.length === 0 ? '0' : transit.routeEpoch,
    action:
      base.transitSegments.length === 0
        ? { kind: 'DEPART', edgeIds: ['kamenny-brod-severny-dvor'] }
        : { kind: 'ARRIVE' },
  } as const;
  const identity = {
    kind: 'WORLD_REQUEST',
    worldId: lifecycle.worldId,
    companyId: lifecycle.companyId,
    commandId,
    requestKey: canonicalJson(requestBody),
  } as const;
  return {
    ...base,
    commandId,
    command,
    context,
    identity,
    requestBody,
  };
}

function composeExpectedArrival(
  nextState: CompanyCombatAggregateState,
  effect: Extract<Scenario['travelEffect'], { readonly kind: 'ARRIVAL' }>,
): {
  readonly state: CompanyCombatAggregateState;
  readonly observationEvents: ReturnType<typeof preparePartyTravelArrival>['observationEvents'];
} {
  const physical = nextState.economy.physical;
  if (!physical) throw new Error('Company travel requires physical state');
  const result = preparePartyTravelArrival({
    root: {
      lifecycle: nextState.economy.lifecycle,
      finance: nextState.economy.finance,
      physical,
    },
    ...effect.input,
  });
  return {
    state: readCompanyCombatAggregateState({
      ...nextState,
      economy: { ...nextState.economy, ...result.root },
    }),
    observationEvents: result.observationEvents,
  };
}

function composeExpectedDeparture(
  nextState: CompanyCombatAggregateState,
  effect: Extract<Scenario['travelEffect'], { readonly kind: 'DEPARTURE' }>,
): {
  readonly state: CompanyCombatAggregateState;
  readonly observationEvents: ReturnType<typeof preparePartyTravelDeparture>['observationEvents'];
} {
  const physical = nextState.economy.physical;
  if (!physical) throw new Error('Company travel requires physical state');
  const result = preparePartyTravelDeparture({
    root: {
      lifecycle: nextState.economy.lifecycle,
      finance: nextState.economy.finance,
      physical,
    },
    ...effect.input,
  });
  return {
    state: readCompanyCombatAggregateState({
      ...nextState,
      economy: { ...nextState.economy, ...result.root },
    }),
    observationEvents: result.observationEvents,
  };
}

function withTransitStartedAt(
  state: CompanyCombatAggregateState,
  segmentId: string,
  startedAt: TrustedTransitSegment['startedAt'],
): CompanyCombatAggregateState {
  const changed = JSON.parse(JSON.stringify(state)) as CompanyCombatAggregateState;
  const location = (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const record = value as Record<string, unknown>;
    if (record['kind'] === 'TRANSIT' && record['segmentId'] === segmentId)
      record['startedAt'] = startedAt;
  };
  for (const party of changed.economy.lifecycle.parties) location(party.location);
  for (const character of changed.economy.lifecycle.characters)
    location(character.presence.location);
  for (const container of changed.economy.physical!.containers) location(container.location);
  return readCompanyCombatAggregateState(changed);
}

async function seedScenario(database: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const lifecycle = scenario.priorState.economy.lifecycle;
  await database.transaction().execute(async (transaction) => {
    await transaction
      .insertInto('identity_accounts')
      .values([
        {
          id: scenario.ownerAccountId,
          issuer: `executor-${scenario.ownerAccountId}`,
          subject: 'owner',
        },
        {
          id: scenario.foreignAccountId,
          issuer: `executor-${scenario.ownerAccountId}`,
          subject: 'foreign',
        },
      ])
      .execute();
    await transaction
      .insertInto('company_snapshots')
      .values({
        world_id: scenario.worldId,
        company_id: scenario.companyId,
        schema_version: COMPANY_SCHEMA_VERSION,
        ruleset_id: COMPANY_RULESET_ID,
        catalogue_version: COMPANY_CATALOGUE_VERSION,
        command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
        public_revision: lifecycle.knowledge.revision,
        canonical_revision: lifecycle.revision,
        state: scenario.priorState,
      })
      .execute();
    await transaction
      .insertInto('company_account_owners')
      .values({
        world_id: scenario.worldId,
        company_id: scenario.companyId,
        account_id: scenario.ownerAccountId,
      })
      .execute();
  });
}

async function cleanupScenario(database: ReturnType<typeof createDatabase>, scenario: Scenario) {
  await database.transaction().execute(async (transaction) => {
    await transaction
      .deleteFrom('company_account_owners')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute();
    await transaction
      .deleteFrom('company_receipts')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute();
    await transaction
      .deleteFrom('company_audit_events')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute();
    await transaction
      .deleteFrom('company_snapshots')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute();
    await transaction
      .deleteFrom('identity_accounts')
      .where('id', 'in', [scenario.ownerAccountId, scenario.foreignAccountId])
      .execute();
  });
  const [snapshots, owners, receipts, auditEvents, accounts] = await Promise.all([
    database
      .selectFrom('company_snapshots')
      .select('company_id')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute(),
    database
      .selectFrom('company_account_owners')
      .select('company_id')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute(),
    database
      .selectFrom('company_receipts')
      .select('receipt_id')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute(),
    database
      .selectFrom('company_audit_events')
      .select('event_id')
      .where('world_id', '=', scenario.worldId)
      .where('company_id', '=', scenario.companyId)
      .execute(),
    database
      .selectFrom('identity_accounts')
      .select('id')
      .where('id', 'in', [scenario.ownerAccountId, scenario.foreignAccountId])
      .execute(),
  ]);
  expect(snapshots).toHaveLength(0);
  expect(owners).toHaveLength(0);
  expect(receipts).toHaveLength(0);
  expect(auditEvents).toHaveLength(0);
  expect(accounts).toHaveLength(0);
}

async function prepare(
  transaction: Transaction<DatabaseSchema>,
  scenario: Scenario,
  accountId: string,
) {
  return prepareTrustedCompanyCommand({
    transaction,
    accountId,
    lockedPriorState: scenario.priorState,
    command: scenario.command,
    stableRequestKey: stableCompanyRequestKey(scenario.identity),
    expectedPublicRevision: scenario.priorState.economy.lifecycle.knowledge.revision,
    context: scenario.context,
  });
}
