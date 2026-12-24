import { executeOrdinaryPlayerCompanyCommand } from '../company/executor.js';
import { canonicalJson } from '@warwrit/game-core';
import { randomUUID } from 'node:crypto';

import {
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  FIRST_HUNT_INSTANCE_ID,
  CONTINUOUS_WORLD_REGION,
  PAINTED_ATLAS_REGION,
  COMPANY_RULES,
  moneyQ,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  prepareOrdinaryContractCommand,
  readOrdinaryContractState,
  readCompanyCombatAggregateState,
  type CompanyCombatAggregateState,
  type LocationRef,
} from '@warwrit/game-core';
import { createCompanyStateFixture } from '@warwrit/testkit';
import type {
  OrdinaryPlayerCompanyCommandV2Dto,
  WorldFreeMovementV2RequestDto,
} from '@warwrit/protocol';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { ensureFirstHuntGenesisInTransaction } from '../contracts/first-hunt-runtime.js';
import { courseResourceIds, KAMENNY_BROD_GUARD_COURSE } from '../company/courses.js';
import { createDatabase } from '../db/database.js';
import {
  executeContinuousMovement,
  processContinuousMovementCandidate,
} from './continuous-movement.js';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const MAP_EDITION = CONTINUOUS_WORLD_REGION.mapEdition;
const RESCUE_PROFILE_ID = 'ci.m1.stretcher-and-sword.01';
const RESCUE_ROAD = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };

afterAll(async () => {
  await database?.destroy();
});

describe('continuous movement executor (PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'feeds rescued travellers from moving rations and replays a stopped interval once',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario(randomUUID(), { kind: 'AT', ...RESCUE_ROAD });
      await seedScenario(db, [scenario]);
      try {
        await seedRescuedTravellers(db, scenario);
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            schemaVersion: 2,
            commandId: 'rescued-travellers-start',
            expectedPublicRevision: scenario.state.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: '0',
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'tikhaya-gat' },
            },
          },
        );
        if (!started.plan) throw new Error('Movement plan missing');
        expect(started.plan.travelModifiers?.additionalFoodPersons).toBe(2);
        const startedState = await readSnapshot(db, scenario);
        const startingPhysical = startedState.economy.physical;
        if (!startingPhysical) throw new Error('Physical company state missing at route start');
        const startTick = startingPhysical.processedTick;
        const stoppedAt = new Date(
          Number(started.plan.startedAtMs) +
            Math.floor((Number(started.plan.arrivesAtMs) - Number(started.plan.startedAtMs)) / 2),
        );
        const stopRequest: WorldFreeMovementV2RequestDto = {
          schemaVersion: 2,
          commandId: 'rescued-travellers-stop',
          expectedPublicRevision: started.publicRevision,
          expectedMovementEpoch: started.movementEpoch,
          action: { kind: 'STOP' },
        };
        await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          stopRequest,
          undefined,
          stoppedAt,
        );

        const stoppedState = await readSnapshot(db, scenario);
        const physical = stoppedState.economy.physical;
        if (!physical) throw new Error('Physical company state missing');
        const { parties, characters } = startedState.economy.lifecycle;
        const travellers = characters.filter(
          (character) => character.presence.fieldPartyId === parties[0]!.partyId,
        );
        const food = physical.food.filter(
          (entry) => entry.fromTick === startTick && entry.toTick === physical.processedTick,
        );
        const elapsedTicks = BigInt(physical.processedTick) - BigInt(startTick);
        expect(elapsedTicks).toBeGreaterThan(0n);
        expect(elapsedTicks).toBeLessThan(BigInt(COMPANY_RULES.ticksPerDay));
        expect(food).toHaveLength(travellers.length);
        expect(food.filter((entry) => entry.travelGuestsV1 === 2)).toHaveLength(1);
        expect(food.every((entry) => entry.channel === 'STOCK')).toBe(true);
        const initialCarry = new Map(
          startingPhysical.foodCarry.map((entry) => [entry.membershipId, BigInt(entry.tickUnits)]),
        );
        const currentCarry = new Map(
          physical.foodCarry.map((entry) => [entry.membershipId, BigInt(entry.tickUnits)]),
        );
        const day = BigInt(COMPANY_RULES.ticksPerDay);
        const unusedRationTicks = (carry: bigint) => (carry === 0n ? 0n : day - carry);
        const actualTickUnits = food.reduce(
          (sum, entry) =>
            sum +
            BigInt(entry.unitsConsumed) * day +
            unusedRationTicks(initialCarry.get(entry.membershipId) ?? 0n) -
            unusedRationTicks(currentCarry.get(entry.membershipId) ?? 0n),
          0n,
        );
        const expectedTickUnits =
          elapsedTicks *
          BigInt(travellers.length + 2) *
          BigInt(COMPANY_RULES.economy.foodUnitsPerPersonDay);
        expect(actualTickUnits).toBe(expectedTickUnits);

        await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          stopRequest,
          undefined,
          stoppedAt,
        );
        expect(await readSnapshot(db, scenario)).toEqual(stoppedState);
      } finally {
        await forgetRescuedTravellers(db, scenario);
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'lets a company with rescued people reach a settlement after its food runs out on the road',
    async () => {
      const db = requireDatabase();
      const base = createScenario(randomUUID(), { kind: 'AT', ...RESCUE_ROAD });
      const physical = base.state.economy.physical!;
      const ration = physical.items.find((item) => item.definitionId === 'ration')!;
      // Just enough to set out: one ration for each member opens the meal the guests share.
      const scenario = {
        ...base,
        state: readCompanyCombatAggregateState({
          ...base.state,
          economy: {
            ...base.state.economy,
            physical: {
              ...physical,
              items: physical.items.flatMap((item) =>
                item.itemId === ration.itemId
                  ? [{ ...item, quantity: 3 }]
                  : item.definitionId === 'ration'
                    ? []
                    : [item],
              ),
            },
          },
        }),
      };
      await seedScenario(db, [scenario]);
      try {
        await seedRescuedTravellers(db, scenario);
        const act = (
          action: WorldFreeMovementV2RequestDto['action'],
          commandId: string,
          after: { readonly publicRevision: string; readonly movementEpoch: string },
          now?: Date,
        ) =>
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            {
              schemaVersion: 2,
              commandId,
              expectedPublicRevision: after.publicRevision,
              expectedMovementEpoch: after.movementEpoch,
              action,
            } as WorldFreeMovementV2RequestDto,
            undefined,
            now,
          );
        const goTo = (siteId: string) => ({
          kind: 'MOVE_TO' as const,
          mapEdition: MAP_EDITION,
          target: { kind: 'SITE' as const, siteId },
        });
        const started = await act(goTo('tikhaya-gat'), 'rescued-hungry-start', {
          publicRevision: scenario.state.economy.lifecycle.knowledge.revision,
          movementEpoch: '0',
        });
        const halfway = Math.floor(
          (Number(started.plan!.startedAtMs) + Number(started.plan!.arrivesAtMs)) / 2,
        );
        const stopped = await act(
          { kind: 'STOP' },
          'rescued-hungry-stop',
          started,
          new Date(halfway),
        );
        // The company waits between places until the shared ration holds one more tick for three.
        const eaten = (await readSnapshot(db, scenario)).economy.physical!.foodCarry.reduce(
          (most, entry) => Math.max(most, Number(entry.tickUnits)),
          0,
        );
        const ticksPerDay = Number(COMPANY_RULES.ticksPerDay);
        const campaignTickMs = (6 * 60 * 60 * 1000) / ticksPerDay;
        const later = halfway + (ticksPerDay - eaten - 5) * campaignTickMs;
        const resumed = await act(
          goTo('tikhaya-gat'),
          'rescued-hungry-resume',
          stopped,
          new Date(later),
        );
        expect(resumed.plan!.travelModifiers?.additionalFoodPersons).toBe(2);
        const party = scenario.state.economy.lifecycle.parties[0]!;
        const arrival = Number(resumed.plan!.arrivesAtMs);
        await processContinuousMovementCandidate(
          db,
          scenario.worldId,
          {
            companyId: scenario.companyId,
            partyId: party.partyId,
            acceptedByAccountId: scenario.accountId,
          },
          () => new Date(arrival),
        );
        const arrived = await readSnapshot(db, scenario);
        expect(arrived.economy.lifecycle.parties[0]!.location).toMatchObject({
          kind: 'AT',
          siteId: 'tikhaya-gat',
        });
        // Hunger is shared: the member who feeds the rescued people goes unfed as long as they do.
        const shared = arrived.economy.physical!.food.filter(
          (meal) => meal.travelGuestsV1 === 2 && meal.uncoveredTickUnits !== undefined,
        );
        expect(shared).toHaveLength(1);
        const [meal] = shared;
        expect(meal!.unitsConsumed).toBe('0');
        expect(Number(meal!.uncoveredTickUnits)).toBeGreaterThan(0);
        expect(
          Number(meal!.toTick) - Number(meal!.fromTick) - Number(meal!.uncoveredTickUnits),
        ).toBe(1);
        // From a place they may set out unfed as well, but only towards a shop.
        const route = await db
          .selectFrom('world_party_routes')
          .select('route_epoch')
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        const here = {
          publicRevision: arrived.economy.lifecycle.knowledge.revision,
          movementEpoch: route.route_epoch,
        };
        await expect(
          act(
            {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'TERRAIN', xFp: 0, zFp: 0 },
            },
            'rescued-hungry-wild',
            here,
            new Date(arrival + 1000),
          ),
        ).rejects.toMatchObject({ code: 'KNOWN_SUPPLY_SHORTAGE' });
        const again = await act(
          goTo('kamenny-brod'),
          'rescued-hungry-again',
          here,
          new Date(arrival + 1000),
        );
        expect(again).toMatchObject({
          mode: 'MOVING',
          plan: { travelModifiers: { additionalFoodPersons: 2 } },
        });
      } finally {
        await forgetRescuedTravellers(db, scenario);
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'interrupts a local course before committing movement from Kamenny Brod',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario(randomUUID(), {
        kind: 'AT',
        siteId: 'kamenny-brod',
        areaId: 'kamenny-brod-market',
      });
      await seedScenario(db, [scenario]);
      try {
        const learner = scenario.state.economy.lifecycle.characters.find(
          (character) => character.presence.fieldPartyId !== null,
        );
        if (!learner) throw new Error('Course fixture learner missing');
        const courseIntent = {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: scenario.state.economy.lifecycle.knowledge.revision,
          type: 'StartLearning',
          payload: {
            courseId: KAMENNY_BROD_GUARD_COURSE.id,
            characterId: learner.identity.characterId,
            resourceIds: courseResourceIds(scenario.state),
          },
        } satisfies OrdinaryPlayerCompanyCommandV2Dto;
        const start = await db.transaction().execute((transaction) =>
          executeOrdinaryPlayerCompanyCommand({
            transaction,
            accountId: scenario.accountId,
            expectedCompanyId: scenario.companyId,
            worldId: scenario.worldId,
            request: courseIntent,
            requestKey: canonicalJson(courseIntent),
            now: new Date(),
          }),
        );
        expect(start.kind, JSON.stringify(start)).toBe('COMMITTED');

        const startedState = await readSnapshot(db, scenario);
        const course = startedState.learning.tasks.tasks.find(
          (task) => !task.stop && !task.terminal && task.start.inputs?.kind === 'COURSE',
        );
        expect(course).toBeDefined();
        const moved = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            schemaVersion: 2,
            commandId: randomUUID(),
            expectedPublicRevision: startedState.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: '0',
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'tikhaya-gat' },
            },
          },
        );

        expect(moved.mode).toBe('MOVING');
        const after = await readSnapshot(db, scenario);
        const interrupted = after.learning.tasks.tasks.find(
          (task) => task.start.taskId === course?.start.taskId,
        );
        expect(interrupted?.stop?.payload.reason).toBe('PREREQUISITES');
        expect(interrupted?.processedThroughTick).toBeDefined();
        expect(await routeReceiptCount(db, scenario)).toBe(1);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'starts the new map edition from an exact retained older terrain position',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario(randomUUID(), {
        kind: 'TERRAIN',
        regionVersion: 'seroe-porechye-continuous-v1',
        q: '100663296',
        r: '-174391296',
      });
      await seedScenario(db, [scenario]);
      try {
        const accepted = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          moveRequest(scenario, 'legacy-terrain-resume', { xFp: 1728, zFp: -2600 }),
        );
        expect(accepted.plan!.from).toEqual({ xMicroFp: '100663296', zMicroFp: '-174391296' });
        expect(accepted.plan!.mapEdition).toBe(MAP_EDITION);
        expect(accepted.plan).toMatchObject({ planVersion: 3, navigationVersion: 'polygon-v1' });
        const route = await db
          .selectFrom('world_party_routes')
          .select('accepted_route')
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        expect((route.accepted_route as { execution: { plan: unknown } }).execution.plan).toEqual(
          accepted.plan,
        );
        const stored = await readSnapshot(db, scenario);
        expect(stored.economy.lifecycle.parties[0]!.location).toMatchObject({
          kind: 'MOVING',
          regionVersion: MAP_EDITION,
          fromQ: '100663296',
          fromR: '-174391296',
        });
        expect(await routeReceiptCount(db, scenario)).toBe(1);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'replays exact V2 requests before stale checks and isolates receipts from other accounts',
    async () => {
      const db = requireDatabase();
      const [owner, foreign] = createScenarioPair();
      await seedScenario(db, [owner, foreign]);
      try {
        const request = moveRequest(owner, 'movement-replay', { xFp: 1600, zFp: -2661 });
        const accepted = await executeContinuousMovement(
          db,
          owner.worldId,
          owner.accountId,
          owner.companyId,
          request,
        );
        const replay = await executeContinuousMovement(
          db,
          owner.worldId,
          owner.accountId,
          owner.companyId,
          request,
        );
        expect(replay).toEqual(accepted);

        await expect(
          executeContinuousMovement(db, owner.worldId, owner.accountId, owner.companyId, {
            ...request,
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'TERRAIN', xFp: 1664, zFp: -2661 },
            },
          }),
        ).rejects.toMatchObject({ code: 'COMMAND_ID_CONFLICT' });

        await expect(
          executeContinuousMovement(
            db,
            foreign.worldId,
            foreign.accountId,
            owner.companyId,
            request,
          ),
        ).rejects.toMatchObject({ code: 'NOT_AUTHORIZED' });

        const ownerState = await readSnapshot(db, owner);
        expect(ownerState.economy.lifecycle.revision).not.toBe(
          owner.state.economy.lifecycle.revision,
        );
        expect(await readSnapshot(db, foreign)).toEqual(foreign.state);
        expect(await routeReceiptCount(db, owner)).toBe(1);
        expect(await routeReceiptCount(db, foreign)).toBe(0);
      } finally {
        await cleanupScenario(db, [owner, foreign]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'rejects an ordinary company-receipt ID collision without disclosing its stored response',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      const commandId = 'existing-company-command';
      await seedScenario(db, [scenario]);
      try {
        await db
          .insertInto('company_receipts')
          .values({
            world_id: scenario.worldId,
            company_id: scenario.companyId,
            receipt_id: randomUUID(),
            command_id: commandId,
            source_key: null,
            request_key: '{}',
            response: { private: 'ordinary receipt' },
            resulting_revision: scenario.state.economy.lifecycle.revision,
          })
          .execute();

        await expect(
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            moveRequest(scenario, commandId, { xFp: 1600, zFp: -2661 }),
          ),
        ).rejects.toMatchObject({ code: 'COMMAND_ID_CONFLICT' });

        expect(await readSnapshot(db, scenario)).toEqual(scenario.state);
        expect(await routeReceiptCount(db, scenario)).toBe(0);
        expect(await routeCount(db, scenario)).toBe(0);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'allows one of concurrent STOP and MOVE_TO requests at the same revision and epoch',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      await seedScenario(db, [scenario]);
      try {
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          moveRequest(scenario, 'movement-start-cas', { xFp: 1600, zFp: -2661 }),
        );
        const stop: WorldFreeMovementV2RequestDto = {
          schemaVersion: 2,
          commandId: 'movement-stop-cas',
          expectedPublicRevision: started.publicRevision,
          expectedMovementEpoch: started.movementEpoch,
          action: { kind: 'STOP' },
        };
        const reroute: WorldFreeMovementV2RequestDto = {
          schemaVersion: 2,
          commandId: 'movement-reroute-cas',
          expectedPublicRevision: started.publicRevision,
          expectedMovementEpoch: started.movementEpoch,
          action: {
            kind: 'MOVE_TO',
            mapEdition: MAP_EDITION,
            target: { kind: 'TERRAIN', xFp: 1664, zFp: -2661 },
          },
        };
        const results = await Promise.allSettled([
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            stop,
          ),
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            reroute,
          ),
        ]);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        const rejection = results.find((result) => result.status === 'rejected');
        expect(rejection).toMatchObject({
          status: 'rejected',
          reason: { code: expect.stringMatching(/^STALE_(REVISION|MOVEMENT_EPOCH)$/) },
        });
        expect(await routeReceiptCount(db, scenario)).toBe(2);
        expect(await routeCount(db, scenario)).toBe(1);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'ignores an old arrival candidate after STOP and reroute',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      await seedScenario(db, [scenario]);
      try {
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          moveRequest(scenario, 'stale-arrival-start', { xFp: 128, zFp: -64 }),
        );
        if (!started.plan) throw new Error('Movement plan missing');
        const oldArrivalMs = Number(started.plan.arrivesAtMs);
        const stoppedAt = new Date(
          Number(started.plan.startedAtMs) +
            Math.floor((oldArrivalMs - Number(started.plan.startedAtMs)) / 2),
        );
        const candidate = {
          companyId: scenario.companyId,
          partyId: scenario.state.economy.lifecycle.parties[0]!.partyId,
          acceptedByAccountId: scenario.accountId,
        };
        const stopped = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            schemaVersion: 2,
            commandId: 'stale-arrival-stop',
            expectedPublicRevision: started.publicRevision,
            expectedMovementEpoch: started.movementEpoch,
            action: { kind: 'STOP' },
          },
          undefined,
          stoppedAt,
        );
        expect(stopped.mode).toMatch(/^STATIONARY_/);
        const rerouted = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...moveRequest(scenario, 'stale-arrival-reroute', { xFp: 128, zFp: -64 }),
            expectedPublicRevision: stopped.publicRevision,
            expectedMovementEpoch: stopped.movementEpoch,
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'tikhaya-gat' },
            },
          },
          undefined,
          new Date(stoppedAt.getTime() + 1),
        );
        if (!rerouted.plan) throw new Error('Reroute plan missing');
        expect(Number(rerouted.plan.arrivesAtMs)).toBeGreaterThan(oldArrivalMs);

        const beforeCandidate = await readSnapshot(db, scenario);
        const routeBeforeCandidate = await db
          .selectFrom('world_party_routes')
          .selectAll()
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        const receiptsBeforeCandidate = await routeReceiptCount(db, scenario);
        await processContinuousMovementCandidate(
          db,
          scenario.worldId,
          candidate,
          new Date(oldArrivalMs),
        );

        expect(await readSnapshot(db, scenario)).toEqual(beforeCandidate);
        expect(
          await db
            .selectFrom('world_party_routes')
            .selectAll()
            .where('world_id', '=', scenario.worldId)
            .where('company_id', '=', scenario.companyId)
            .executeTakeFirstOrThrow(),
        ).toEqual(routeBeforeCandidate);
        expect(await routeReceiptCount(db, scenario)).toBe(receiptsBeforeCandidate);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'rejects blocked and dangerous intents without changing the company root or route receipts',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      await seedScenario(db, [scenario]);
      try {
        const before = await readSnapshot(db, scenario);
        const blocked = moveRequest(scenario, 'movement-blocked-target', { xFp: 4608, zFp: 2048 });
        await expect(
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            blocked,
          ),
        ).rejects.toMatchObject({ code: expect.stringMatching(/^(NO_PATH|TARGET_BLOCKED)$/) });

        const dangerous = moveRequest(scenario, 'movement-danger-target', { xFp: 2304, zFp: 1920 });
        await expect(
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            dangerous,
          ),
        ).rejects.toMatchObject({ code: 'ROUTE_FORBIDDEN' });

        expect(await readSnapshot(db, scenario)).toEqual(before);
        expect(await routeReceiptCount(db, scenario)).toBe(0);
        expect(await companyReceiptCount(db, scenario)).toBe(0);
        expect(await routeCount(db, scenario)).toBe(0);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'keeps a contract-authorized mill trip and return scoped to Tikhaya Gat',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario(randomUUID(), {
        kind: 'AT',
        siteId: 'tikhaya-gat',
        areaId: 'tikhaya-gat-bank',
      });
      await seedScenario(db, [scenario]);
      try {
        await db.transaction().execute(async (tx) => {
          await ensureFirstHuntGenesisInTransaction(tx, scenario.worldId);
          await tx
            .updateTable('contract_instances')
            .set({ owner_company_id: scenario.companyId })
            .where('world_id', '=', scenario.worldId)
            .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID)
            .execute();
        });
        const request = {
          ...moveRequest(scenario, 'scoped-mill-trip', { xFp: 0, zFp: 0 }),
          action: {
            kind: 'MOVE_TO' as const,
            mapEdition: MAP_EDITION,
            target: { kind: 'SITE' as const, siteId: 'staraya-melnitsa' },
          },
        };
        const accepted = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          request,
        );
        expect(accepted.plan!.dangerAreaIds).toEqual(['staraya-melnitsa-yard']);
        const partyId = scenario.state.economy.lifecycle.parties[0]!.partyId;
        await processContinuousMovementCandidate(
          db,
          scenario.worldId,
          { companyId: scenario.companyId, partyId, acceptedByAccountId: scenario.accountId },
          new Date(Number(accepted.plan!.arrivesAtMs)),
        );
        const arrived = await readSnapshot(db, scenario);
        expect(arrived.economy.lifecycle.parties[0]!.location).toEqual({
          kind: 'AT',
          siteId: 'staraya-melnitsa',
          areaId: 'staraya-melnitsa-yard',
        });
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(Number(accepted.plan!.arrivesAtMs) + 1));
        await expect(
          executeContinuousMovement(db, scenario.worldId, scenario.accountId, scenario.companyId, {
            ...request,
            commandId: 'unscoped-mill-return',
            expectedPublicRevision: arrived.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: String(BigInt(accepted.movementEpoch) + 1n),
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'kamenny-brod' },
            },
          }),
        ).rejects.toMatchObject({ code: 'ROUTE_FORBIDDEN' });
        expect(await readSnapshot(db, scenario)).toEqual(arrived);
        const returned = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...request,
            commandId: 'scoped-mill-return',
            expectedPublicRevision: arrived.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: String(BigInt(accepted.movementEpoch) + 1n),
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'tikhaya-gat' },
            },
          },
        );
        expect(returned.mode).toBe('MOVING');
      } finally {
        vi.useRealTimers();
        await db
          .deleteFrom('contract_instances')
          .where('world_id', '=', scenario.worldId)
          .execute();
        await db
          .deleteFrom('world_first_hunt_state')
          .where('world_id', '=', scenario.worldId)
          .execute();
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'returns ALREADY_AT_TARGET without advancing a stationary site epoch',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      await seedScenario(db, [scenario]);
      try {
        const result = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            schemaVersion: 2,
            commandId: 'movement-already-at-site',
            expectedPublicRevision: scenario.state.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: '0',
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'severny-dvor' },
            },
          },
        );
        expect(result).toMatchObject({
          result: 'ALREADY_AT_TARGET',
          mode: 'STATIONARY_SITE',
          movementEpoch: '0',
          plan: null,
        });
        expect(await readSnapshot(db, scenario)).toEqual(scenario.state);
        expect(await routeReceiptCount(db, scenario)).toBe(1);
        expect(await routeCount(db, scenario)).toBe(0);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'settles physical arrival after a QA clock jump and starts the next trip on the same simulation clock',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario();
      await seedScenario(db, [scenario]);
      try {
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          moveRequest(scenario, 'qa-clock-depart', { xFp: 1600, zFp: -2661 }),
        );
        await db
          .updateTable('world_campaign_clocks')
          .set({ qa_offset_ms: '2160000' })
          .where('world_id', '=', scenario.worldId)
          .execute();
        const candidate = {
          companyId: scenario.companyId,
          partyId: scenario.state.economy.lifecycle.parties[0]!.partyId,
          acceptedByAccountId: scenario.accountId,
        };
        await processContinuousMovementCandidate(db, scenario.worldId, candidate);
        const arrived = await readSnapshot(db, scenario);
        expect(arrived.economy.lifecycle.parties[0]!.location.kind).toBe('TERRAIN');
        expect(BigInt(arrived.economy.lifecycle.campaignTick)).toBeGreaterThanOrEqual(
          BigInt(scenario.state.economy.lifecycle.campaignTick) + 100n,
        );
        await processContinuousMovementCandidate(db, scenario.worldId, candidate);
        expect(await readSnapshot(db, scenario)).toEqual(arrived);
        const next = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...moveRequest(scenario, 'qa-clock-next', { xFp: 1664, zFp: -2661 }),
            expectedPublicRevision: arrived.economy.lifecycle.knowledge.revision,
            expectedMovementEpoch: (BigInt(started.movementEpoch) + 1n).toString(),
          },
        );
        expect(BigInt(next.plan!.startedAtMs)).toBeGreaterThanOrEqual(
          BigInt(started.plan!.startedAtMs) + 2160000n,
        );
        expect(next.plan).not.toBeNull();
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );

  it.skipIf(database === undefined)(
    'settles a due STOP once and preserves site-anchor presence classification',
    async () => {
      const db = requireDatabase();
      const scenario = createScenario(randomUUID(), {
        kind: 'TERRAIN',
        regionVersion: MAP_EDITION,
        q: String(-64 * 65_536),
        r: '0',
      });
      await seedScenario(db, [scenario]);
      try {
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...moveRequest(scenario, 'movement-due-start', { xFp: 0, zFp: 0 }),
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'kamenny-brod' },
            },
          },
        );
        if (!started.plan) throw new Error('Movement plan missing');
        const delayMs = Math.max(
          0,
          Number(BigInt(started.plan.arrivesAtMs) - BigInt(Date.now())) + 25,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        const stopped = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            schemaVersion: 2,
            commandId: 'movement-due-stop',
            expectedPublicRevision: started.publicRevision,
            expectedMovementEpoch: started.movementEpoch,
            action: { kind: 'STOP' },
          },
        );
        expect(BigInt(stopped.movementEpoch)).toBe(BigInt(started.movementEpoch) + 1n);
        expect(stopped).toMatchObject({ mode: 'STATIONARY_SITE', plan: null });
        const stored = await readSnapshot(db, scenario);
        expect(stored.economy.lifecycle.parties[0]?.location).toMatchObject({
          kind: 'AT',
          siteId: 'kamenny-brod',
        });
        expect(await routeReceiptCount(db, scenario)).toBe(2);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );
  it.skipIf(database === undefined)(
    'settles due terrain arrival with an ordinary command in one CAS, and rejects without partial arrival',
    async () => {
      const db = requireDatabase(),
        scenario = createScenario(randomUUID(), {
          kind: 'TERRAIN',
          regionVersion: MAP_EDITION,
          q: String(64 * 65536),
          r: String(-64 * 65536),
        });
      await seedScenario(db, [scenario]);
      try {
        const started = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          moveRequest(scenario, 'ordinary-due-start', { xFp: 128, zFp: -64 }),
        );
        if (!started.plan) throw new Error('Plan missing');
        const now = new Date(Number(started.plan.arrivesAtMs) + 21600),
          before = await readSnapshot(db, scenario);
        const bad = {
          schemaVersion: 2 as const,
          commandId: 'bad-perk-after-due',
          expectedPublicRevision: started.publicRevision,
          type: 'ChoosePerk' as const,
          payload: {
            characterId: before.economy.lifecycle.characters[0]!.identity.characterId,
            perkId: 'nonexistent-perk',
            milestone: 25 as const,
          },
        };
        const rejected = await db.transaction().execute((transaction) =>
          executeOrdinaryPlayerCompanyCommand({
            transaction,
            accountId: scenario.accountId,
            expectedCompanyId: scenario.companyId,
            worldId: scenario.worldId,
            request: bad,
            requestKey: canonicalJson(bad),
            now,
          }),
        );
        expect(rejected.kind).toBe('REJECTED');
        expect(await readSnapshot(db, scenario)).toEqual(before);
        const rename = {
          schemaVersion: 2 as const,
          commandId: 'rename-after-due',
          expectedPublicRevision: started.publicRevision,
          type: 'RenameCompany' as const,
          payload: {
            name: 'Arrival company',
            bannerId: before.economy.lifecycle.company!.bannerId,
          },
        };
        const accepted = await db.transaction().execute((transaction) =>
          executeOrdinaryPlayerCompanyCommand({
            transaction,
            accountId: scenario.accountId,
            expectedCompanyId: scenario.companyId,
            worldId: scenario.worldId,
            request: rename,
            requestKey: canonicalJson(rename),
            now,
          }),
        );
        expect(accepted.kind).toBe('COMMITTED');
        const after = await readSnapshot(db, scenario);
        expect(after.economy.lifecycle.parties[0]!.location).toEqual({
          kind: 'TERRAIN',
          regionVersion: MAP_EDITION,
          q: String(128 * 65536),
          r: String(-64 * 65536),
        });
        expect(after.economy.lifecycle.company!.name).toBe('Arrival company');
        const route = await db
          .selectFrom('world_party_routes')
          .select(['status', 'route_epoch'])
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        expect(route.status).toBe('ARRIVED');
        expect(BigInt(route.route_epoch)).toBe(BigInt(started.movementEpoch) + 1n);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );
  it.skipIf(database === undefined)(
    'refuses an unfed trip into the wild but lets a hungry, exhausted company reach a settlement',
    async () => {
      const db = requireDatabase(),
        base = createScenario(),
        scenario = {
          ...base,
          state: readCompanyCombatAggregateState({
            ...base.state,
            economy: {
              ...base.state.economy,
              physical: {
                ...base.state.economy.physical!,
                items: base.state.economy.physical!.items.filter(
                  (item) => item.definitionId !== 'ration',
                ),
                vitals: base.state.economy.physical!.vitals.map((row) => ({
                  ...row,
                  currentStamina: 2,
                })),
              },
            },
          }),
        };
      await seedScenario(db, [scenario]);
      try {
        await expect(
          executeContinuousMovement(
            db,
            scenario.worldId,
            scenario.accountId,
            scenario.companyId,
            moveRequest(scenario, 'empty-safe-trip', { xFp: 0, zFp: 0 }),
          ),
        ).rejects.toMatchObject({ code: 'KNOWN_SUPPLY_SHORTAGE' });
        expect(await readSnapshot(db, scenario)).toEqual(scenario.state);
        expect(await routeReceiptCount(db, scenario)).toBe(0);
        expect(await routeCount(db, scenario)).toBe(0);
        await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...moveRequest(scenario, 'hungry-walk', { xFp: 0, zFp: 0 }),
            action: {
              kind: 'MOVE_TO',
              mapEdition: PAINTED_ATLAS_REGION.mapEdition,
              target: { kind: 'SITE', siteId: 'tikhaya-gat' },
            },
          },
          PAINTED_ATLAS_REGION,
        );
        await db
          .updateTable('world_campaign_clocks')
          .set({ qa_offset_ms: '21600000' })
          .where('world_id', '=', scenario.worldId)
          .execute();
        await processContinuousMovementCandidate(
          db,
          scenario.worldId,
          {
            companyId: scenario.companyId,
            partyId: scenario.state.economy.lifecycle.parties[0]!.partyId,
            acceptedByAccountId: scenario.accountId,
          },
          () => new Date(),
          PAINTED_ATLAS_REGION,
        );
        const arrived = await readSnapshot(db, scenario);
        expect(arrived.economy.lifecycle.parties[0]!.location).toMatchObject({
          kind: 'AT',
          siteId: 'tikhaya-gat',
        });
        // Strength runs out on the road, but nobody is left standing between places.
        expect(arrived.economy.physical!.vitals.map((row) => row.currentStamina)).toEqual([
          0, 0, 0,
        ]);
        expect(
          arrived.economy.physical!.food.some(
            (meal) => BigInt(meal.uncoveredTickUnits ?? '0') > 0n,
          ),
        ).toBe(true);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );
  it.skipIf(database === undefined)(
    'a late worker commits arrival once before unfulfillable stationary offline food',
    async () => {
      const db = requireDatabase(),
        scenario = createScenario(randomUUID(), {
          kind: 'TERRAIN',
          regionVersion: MAP_EDITION,
          q: String(-64 * 65536),
          r: '0',
        });
      await seedScenario(db, [scenario]);
      try {
        const start = await executeContinuousMovement(
          db,
          scenario.worldId,
          scenario.accountId,
          scenario.companyId,
          {
            ...moveRequest(scenario, 'late-worker-start', { xFp: 0, zFp: 0 }),
            action: {
              kind: 'MOVE_TO',
              mapEdition: MAP_EDITION,
              target: { kind: 'SITE', siteId: 'kamenny-brod' },
            },
          },
        );
        if (!start.plan) throw new Error('Missing plan');
        const candidate = {
            companyId: scenario.companyId,
            partyId: scenario.state.economy.lifecycle.parties[0]!.partyId,
            acceptedByAccountId: scenario.accountId,
          },
          later = new Date(Number(start.plan.arrivesAtMs) + 100 * 86400000);
        await processContinuousMovementCandidate(db, scenario.worldId, candidate, later);
        const arrived = await readSnapshot(db, scenario);
        expect(arrived.economy.lifecycle.parties[0]!.location).toMatchObject({
          kind: 'AT',
          siteId: 'kamenny-brod',
        });
        const route = await db
          .selectFrom('world_party_routes')
          .select(['route_epoch', 'status'])
          .where('world_id', '=', scenario.worldId)
          .where('company_id', '=', scenario.companyId)
          .executeTakeFirstOrThrow();
        expect(route.status).toBe('ARRIVED');
        expect(BigInt(route.route_epoch)).toBe(BigInt(start.movementEpoch) + 1n);
        await processContinuousMovementCandidate(db, scenario.worldId, candidate, later);
        expect(await readSnapshot(db, scenario)).toEqual(arrived);
        expect(await routeReceiptCount(db, scenario)).toBe(2);
      } finally {
        await cleanupScenario(db, [scenario]);
      }
    },
  );
});

interface Scenario {
  readonly worldId: string;
  readonly companyId: string;
  readonly accountId: string;
  readonly state: CompanyCombatAggregateState;
}

function requireDatabase() {
  if (!database) throw new Error('WARWRIT_COMPANY_DATABASE_URL is required');
  return database;
}

function createScenario(
  worldId = randomUUID(),
  origin: LocationRef = { kind: 'AT', siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
): Scenario {
  const companyId = randomUUID();
  const accountId = randomUUID();
  const base = createCompanyStateFixture();
  const lifecycle = base.economy.lifecycle;
  const oldPartyId = lifecycle.parties[0]?.partyId;
  if (!oldPartyId) throw new Error('Fixture party missing');
  const characterIds = lifecycle.characters.map((character) => character.identity.characterId);
  const replacements = new Map<string, string>([
    [lifecycle.worldId, worldId],
    [lifecycle.companyId, companyId],
    [oldPartyId, randomUUID()],
    ...characterIds.map((id) => [id, randomUUID()] as const),
  ]);
  const remapped = JSON.parse(
    JSON.stringify(base, (_key, value: unknown) =>
      typeof value === 'string' ? (replacements.get(value) ?? value) : value,
    ),
  ) as CompanyCombatAggregateState;
  const partyId = replacements.get(oldPartyId)!;
  const physical = remapped.economy.physical;
  if (!physical) throw new Error('Fixture physical state missing');
  const rationContainerIds = physical.items
    .filter((item) => item.definitionId === 'ration')
    .map((item) => item.containerId);
  const rationContainerId = rationContainerIds[0];
  if (!rationContainerId || rationContainerIds.some((id) => id !== rationContainerId))
    throw new Error('Fixture ration container missing or inconsistent');
  const ownContainer = (container: (typeof physical.containers)[number]) =>
    container.containerId === rationContainerId
      ? {
          ...container,
          kind: 'PARTY_SUPPLY' as const,
          location: origin,
          carrier: { kind: 'PARTY' as const, id: partyId },
        }
      : { ...container, location: origin };
  const state = readCompanyCombatAggregateState({
    ...remapped,
    economy: {
      ...remapped.economy,
      lifecycle: {
        ...remapped.economy.lifecycle,
        revision: '7',
        parties: remapped.economy.lifecycle.parties.map((party) => ({
          ...party,
          location: origin,
        })),
        characters: remapped.economy.lifecycle.characters.map((character) =>
          character.presence.fieldPartyId === partyId
            ? { ...character, presence: { ...character.presence, location: origin } }
            : character,
        ),
      },
      finance:
        origin.kind === 'AT' && origin.siteId === 'kamenny-brod'
          ? {
              ...remapped.economy.finance,
              wallets: remapped.economy.finance.wallets.map((wallet) => ({
                ...wallet,
                location: origin,
                ...(wallet.walletId === 'purse' ? { cashQ: moneyQ('20000000') } : {}),
              })),
            }
          : remapped.economy.finance,
      physical: {
        ...physical,
        containers: physical.containers.map(ownContainer),
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: physical.knowledge.containerSnapshots.map(ownContainer),
        },
      },
    },
  });
  return { worldId, companyId, accountId, state };
}

function createScenarioPair() {
  const worldId = randomUUID();
  return [createScenario(worldId), createScenario(worldId)] as const;
}

function moveRequest(
  scenario: Scenario,
  commandId: string,
  target: { readonly xFp: number; readonly zFp: number },
): WorldFreeMovementV2RequestDto {
  return {
    schemaVersion: 2,
    commandId,
    expectedPublicRevision: scenario.state.economy.lifecycle.knowledge.revision,
    expectedMovementEpoch: '0',
    action: { kind: 'MOVE_TO', mapEdition: MAP_EDITION, target: { kind: 'TERRAIN', ...target } },
  };
}

/** Two people of the stretcher rescue already travel with the company. */
async function seedRescuedTravellers(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const rescue = ordinaryContractProfile(RESCUE_PROFILE_ID);
  if (!rescue) throw new Error('Stretcher rescue profile missing');
  const gates = {
    DAYLIGHT: true,
    RAIDERS_DEFEATED: false,
    BEAST_DEFEATED: false,
    LIVING_MILL_BEAST_AT_NIGHT: false,
    HERBALIST_PRESENT: true,
    HERBALIST_EXILED: false,
  };
  let rescueState = ordinaryContractGenesis(rescue);
  const rescueCommand = (
    command: { readonly type: 'ACCEPT' } | { readonly type: 'STEP'; readonly stepId: string },
  ) => {
    const prepared = prepareOrdinaryContractCommand(rescue, rescueState, command, {
      companyId: scenario.companyId,
      standingAt: command.type === 'ACCEPT' ? rescue.issuerPlace : RESCUE_ROAD,
      atTick: '10',
      expectedRevision: rescueState.revision,
      sourceEventId: `rescued-travellers-${rescueState.revision}`,
      gates,
    });
    if (prepared.kind !== 'PREPARED')
      throw new Error(`Could not prepare rescue step ${command.type}`);
    rescueState = readOrdinaryContractState(rescue, prepared.next, rescue.definitionId);
  };
  rescueCommand({ type: 'ACCEPT' });
  for (const stepId of ['search-road', 'carry-both', 'pick-up-nastya'])
    rescueCommand({ type: 'STEP', stepId });
  expect(rescueState.custody).toEqual([
    { personId: 'person.luka.01', companyId: scenario.companyId, travelMode: 'STRETCHER' },
    { personId: 'person.nastya.01', companyId: scenario.companyId, travelMode: 'STRETCHER' },
  ]);
  await db
    .insertInto('ordinary_contracts')
    .values({
      world_id: scenario.worldId,
      instance_id: rescue.instanceId,
      profile_id: rescue.definitionId,
      revision: rescueState.revision,
      wallet_id: rescue.walletId,
      wallet_q: rescue.genesisWalletQ,
      state: rescueState,
    })
    .execute();
}

async function forgetRescuedTravellers(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  await db.deleteFrom('ordinary_contracts').where('world_id', '=', scenario.worldId).execute();
}

async function seedScenario(db: ReturnType<typeof createDatabase>, scenarios: readonly Scenario[]) {
  const now = String(Date.now());
  await db.transaction().execute(async (tx) => {
    await tx
      .insertInto('identity_accounts')
      .values(
        scenarios.map((scenario) => ({
          id: scenario.accountId,
          issuer: `movement-${scenario.accountId}`,
          subject: 'owner',
        })),
      )
      .execute();
    await tx
      .insertInto('company_snapshots')
      .values(
        scenarios.map((scenario) => ({
          world_id: scenario.worldId,
          company_id: scenario.companyId,
          schema_version: COMPANY_SCHEMA_VERSION,
          ruleset_id: COMPANY_RULESET_ID,
          catalogue_version: COMPANY_CATALOGUE_VERSION,
          command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
          public_revision: scenario.state.economy.lifecycle.knowledge.revision,
          canonical_revision: scenario.state.economy.lifecycle.revision,
          state: scenario.state,
        })),
      )
      .execute();
    await tx
      .insertInto('company_account_owners')
      .values(
        scenarios.map((scenario) => ({
          world_id: scenario.worldId,
          company_id: scenario.companyId,
          account_id: scenario.accountId,
        })),
      )
      .execute();
    await tx
      .insertInto('world_campaign_clocks')
      .values({
        world_id: scenarios[0]!.worldId,
        epoch_ms: now,
        starting_tick: scenarios[0]!.state.economy.lifecycle.campaignTick,
      })
      .execute();
  });
}

async function cleanupScenario(
  db: ReturnType<typeof createDatabase>,
  scenarios: readonly Scenario[],
) {
  await db.transaction().execute(async (tx) => {
    for (const table of [
      'world_route_receipts',
      'world_party_routes',
      'company_receipts',
      'company_audit_events',
      'company_account_owners',
      'company_snapshots',
    ] as const)
      await tx
        .deleteFrom(table)
        .where('world_id', '=', scenarios[0]!.worldId)
        .where(
          'company_id',
          'in',
          scenarios.map((scenario) => scenario.companyId),
        )
        .execute();
    await tx
      .deleteFrom('world_campaign_clocks')
      .where('world_id', '=', scenarios[0]!.worldId)
      .execute();
    await tx
      .deleteFrom('identity_accounts')
      .where(
        'id',
        'in',
        scenarios.map((scenario) => scenario.accountId),
      )
      .execute();
  });
}

async function readSnapshot(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const row = await db
    .selectFrom('company_snapshots')
    .select('state')
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .executeTakeFirstOrThrow();
  return readCompanyCombatAggregateState(row.state);
}

async function routeReceiptCount(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const rows = await db
    .selectFrom('world_route_receipts')
    .select('command_id')
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .execute();
  return rows.length;
}

async function routeCount(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const rows = await db
    .selectFrom('world_party_routes')
    .select('party_id')
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .execute();
  return rows.length;
}

async function companyReceiptCount(db: ReturnType<typeof createDatabase>, scenario: Scenario) {
  const rows = await db
    .selectFrom('company_receipts')
    .select('receipt_id')
    .where('world_id', '=', scenario.worldId)
    .where('company_id', '=', scenario.companyId)
    .execute();
  return rows.length;
}
