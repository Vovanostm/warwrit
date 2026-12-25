import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import {
  MILL_DESCENT_KIT_INITIAL_STOCK,
  MILL_DESCENT_KIT_PRICE_Q,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractTerms,
  prepareOrdinaryContractCommand,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type { ContractPlace } from '@warwrit/game-core';

import type { buildApp } from '../app.js';
import { ensureFirstHuntGenesis } from './first-hunt-runtime.js';
import { aggregateAt, contractFixture } from './contract.fixture.js';

const { database, createApp, seedCompany, setCompanyLocation } = contractFixture();
const apps: ReturnType<typeof buildApp>[] = [];
const testScopes: { readonly worldId: string; readonly accountIds: string[] }[] = [];
const issuer: ContractPlace = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };

function companyWithRations(worldId: string, companyId: string, place: ContractPlace) {
  const state = aggregateAt(worldId, companyId, place, { cashQ: '50000000' });
  const party = state.economy.lifecycle.parties[0]!;
  const physical = state.economy.physical;
  if (!physical) throw new Error('Fixture physical state is missing');
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      physical: {
        ...physical,
        items: physical.items.map((item) =>
          item.definitionId === 'ration' ? { ...item, quantity: 2 } : item,
        ),
        containers: physical.containers.map((container) => ({
          ...container,
          ...(container.containerId === 'fixture-supply'
            ? {
                kind: 'PARTY_SUPPLY' as const,
                carrier: { kind: 'PARTY' as const, id: party.partyId },
              }
            : {}),
        })),
      },
    },
  });
}

async function step(
  app: ReturnType<typeof buildApp>,
  sessionToken: string,
  commandId: string,
  expectedRevision: string,
  stepId: string,
) {
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: {
      cookie: `warwrit_session=${sessionToken}`,
      origin: 'http://127.0.0.1:3107',
    },
    payload: {
      schemaVersion: 1,
      commandId,
      instanceId: 'ci.m1.voice-under-boards.01',
      expectedRevision,
      type: 'STEP',
      stepId,
    },
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as {
    readonly ok: boolean;
    readonly revision: string;
    readonly rewardQ: string | null;
  };
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  if (database)
    for (const scope of testScopes) {
      await database.transaction().execute(async (transaction) => {
        await transaction
          .deleteFrom('ordinary_contract_receipts')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('ordinary_contracts')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('mill_descent_kit_stock')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('world_hunt_states')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('contract_instances')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('company_audit_events')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('company_receipts')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('company_account_owners')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('company_snapshots')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('world_first_hunt_state')
          .where('world_id', '=', scope.worldId)
          .execute();
        await transaction
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', scope.worldId)
          .execute();
        for (const accountId of scope.accountIds) {
          await transaction
            .deleteFrom('identity_sessions')
            .where('account_id', '=', accountId)
            .execute();
          await transaction.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
        }
      });
    }
  await database?.destroy();
});

describe('ordinary rescue battle gates (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined).each(['active', 'surrendered', 'dead'] as const)(
    'uses the retained %s raider outcome for the cellar release gate',
    async (outcome) => {
      if (!database) throw new Error('company test database missing');
      const worldId = randomUUID();
      const companyId = randomUUID();
      const accountId = randomUUID();
      const sessionToken = randomUUID();
      const profile = ordinaryContractProfile('ci.m1.cellar-rescue.01')!;
      const app = createApp(worldId);
      apps.push(app);
      const testScope = { worldId, accountIds: [accountId] };
      testScopes.push(testScope);
      await seedCompany({
        worldId,
        companyId,
        accountId,
        sessionToken,
        state: companyWithRations(worldId, companyId, issuer),
      });
      await database
        .insertInto('world_campaign_clocks')
        .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '1000' })
        .execute();
      const headers = { cookie: `warwrit_session=${sessionToken}` };
      const initial = await app.inject({ method: 'GET', url: '/contracts/board', headers });
      expect(initial.statusCode, initial.body).toBe(200);
      const accepted = prepareOrdinaryContractCommand(
        profile,
        ordinaryContractGenesis(profile),
        { type: 'ACCEPT' },
        {
          companyId,
          standingAt: issuer,
          atTick: '1000',
          expectedRevision: '0',
          sourceEventId: 'fixture-cellar-accept',
          gates: {
            DAYLIGHT: true,
            RAIDERS_DEFEATED: false,
            BEAST_DEFEATED: false,
            LIVING_MILL_BEAST_AT_NIGHT: false,
            HERBALIST_PRESENT: true,
            HERBALIST_EXILED: false,
          },
        },
      );
      if (accepted.kind !== 'PREPARED') throw new Error('Cellar fixture acceptance failed');
      await database
        .updateTable('ordinary_contracts')
        .set({ revision: accepted.next.revision, state: accepted.next })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      // The board reads existing hunts without creating them.
      await ensureFirstHuntGenesis(database, worldId);
      const initialRaiders = await database
        .selectFrom('world_first_hunt_state')
        .select('hostiles')
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const hostiles = (initialRaiders.hostiles as readonly Record<string, unknown>[]).map(
        (hostile) => ({
          ...hostile,
          ...(outcome === 'surrendered' ? { disposition: 'surrendered' } : {}),
          ...(outcome === 'dead'
            ? { currentPools: { ...(hostile['currentPools'] as object), health: 0 } }
            : {}),
        }),
      );
      await database
        .updateTable('world_first_hunt_state')
        .set({ hostiles: JSON.stringify(hostiles) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      await setCompanyLocation(worldId, companyId, {
        siteId: 'staraya-melnitsa',
        areaId: 'staraya-melnitsa-yard',
      });
      const board = await app.inject({ method: 'GET', url: '/contracts/board', headers });
      expect(board.statusCode, board.body).toBe(200);
      const contract = board
        .json()
        .contracts.find((entry: { instanceId: string }) => entry.instanceId === profile.instanceId);
      const release = contract.steps.find(
        (entry: { stepId: string }) => entry.stepId === 'release',
      );
      expect(release.blocker).toBe(outcome === 'active' ? 'CONDITION_NOT_MET' : null);
      const commandId = randomUUID();
      const response = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: { ...headers, origin: 'http://127.0.0.1:3107' },
        payload: {
          schemaVersion: 1,
          commandId,
          instanceId: profile.instanceId,
          expectedRevision: accepted.next.revision,
          type: 'STEP',
          stepId: 'release',
        },
      });
      expect(response.json().ok, response.body).toBe(outcome !== 'active');
      const saved = await database
        .selectFrom('ordinary_contracts')
        .select('state')
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      if (outcome === 'active') {
        expect(saved.state).toEqual(accepted.next);
      } else {
        expect(saved.state).toMatchObject({
          custody: expect.arrayContaining([
            expect.objectContaining({ personId: 'person.cellar-captive.01', companyId }),
          ]),
        });
      }
      const retainedRaiders = await database
        .selectFrom('world_first_hunt_state')
        .select('hostiles')
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      expect(retainedRaiders.hostiles).toEqual(hostiles);

      if (outcome !== 'surrendered') return;

      const strangerCompanyId = randomUUID();
      const strangerAccountId = randomUUID();
      const strangerSessionToken = randomUUID();
      await seedCompany({
        worldId,
        companyId: strangerCompanyId,
        accountId: strangerAccountId,
        sessionToken: strangerSessionToken,
        state: companyWithRations(worldId, strangerCompanyId, issuer),
      });
      testScope.accountIds.push(strangerAccountId);

      const releaseRow = await database
        .selectFrom('ordinary_contracts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      const companyBeforeRefusal = await database
        .selectFrom('company_snapshots')
        .select(['canonical_revision', 'public_revision', 'state'])
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirstOrThrow();
      const strangerBeforeRefusal = await database
        .selectFrom('company_snapshots')
        .select(['canonical_revision', 'public_revision', 'state'])
        .where('world_id', '=', worldId)
        .where('company_id', '=', strangerCompanyId)
        .executeTakeFirstOrThrow();
      const ordinaryReceiptsBeforeRefusal = await database
        .selectFrom('ordinary_contract_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .execute();
      const companyReceiptsBeforeRefusal = await database
        .selectFrom('company_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', 'in', [companyId, strangerCompanyId])
        .execute();
      const strangerDeliveryCommandId = randomUUID();
      const refusedDelivery = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: {
          cookie: `warwrit_session=${strangerSessionToken}`,
          origin: 'http://127.0.0.1:3107',
        },
        payload: {
          schemaVersion: 1,
          commandId: strangerDeliveryCommandId,
          instanceId: profile.instanceId,
          expectedRevision: releaseRow.revision,
          type: 'STEP',
          stepId: 'deliver',
        },
      });
      expect(refusedDelivery.statusCode, refusedDelivery.body).toBe(409);
      expect(refusedDelivery.json()).toMatchObject({ ok: false, code: 'NOT_A_PARTICIPANT' });
      expect(
        await database
          .selectFrom('ordinary_contracts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .executeTakeFirstOrThrow(),
      ).toEqual(releaseRow);
      expect(
        await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'public_revision', 'state'])
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .executeTakeFirstOrThrow(),
      ).toEqual(companyBeforeRefusal);
      expect(
        await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'public_revision', 'state'])
          .where('world_id', '=', worldId)
          .where('company_id', '=', strangerCompanyId)
          .executeTakeFirstOrThrow(),
      ).toEqual(strangerBeforeRefusal);
      expect(
        await database
          .selectFrom('ordinary_contract_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .execute(),
      ).toEqual(ordinaryReceiptsBeforeRefusal);
      expect(
        await database
          .selectFrom('company_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('company_id', 'in', [companyId, strangerCompanyId])
          .execute(),
      ).toEqual(companyReceiptsBeforeRefusal);
      expect(
        await database
          .selectFrom('ordinary_contract_receipts')
          .select('command_id')
          .where('world_id', '=', worldId)
          .where('company_id', '=', strangerCompanyId)
          .where('command_id', '=', strangerDeliveryCommandId)
          .execute(),
      ).toEqual([]);

      const helpCommandId = randomUUID();
      const help = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: {
          cookie: `warwrit_session=${strangerSessionToken}`,
          origin: 'http://127.0.0.1:3107',
        },
        payload: {
          schemaVersion: 1,
          commandId: helpCommandId,
          instanceId: profile.instanceId,
          expectedRevision: releaseRow.revision,
          type: 'HELP',
          stepId: null,
        },
      });
      expect(help.statusCode, help.body).toBe(200);
      expect(help.json()).toMatchObject({
        ok: true,
        revision: (BigInt(releaseRow.revision) + 1n).toString(),
        rewardQ: null,
      });
      const helpedContract = await database
        .selectFrom('ordinary_contracts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      expect(helpedContract.state).toMatchObject({
        ownerCompanyId: companyId,
        helperCompanyId: strangerCompanyId,
        custody: [{ personId: 'person.cellar-captive.01', companyId }],
      });
      const companyAfterHelp = await database
        .selectFrom('company_snapshots')
        .select(['canonical_revision', 'public_revision', 'state'])
        .where('world_id', '=', worldId)
        .where('company_id', 'in', [companyId, strangerCompanyId])
        .orderBy('company_id')
        .execute();
      const ordinaryReceiptsAfterHelp = await database
        .selectFrom('ordinary_contract_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .execute();
      const companyReceiptsAfterHelp = await database
        .selectFrom('company_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', 'in', [companyId, strangerCompanyId])
        .execute();
      const helperDeliveryCommandId = randomUUID();
      const refusedAsHelper = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: {
          cookie: `warwrit_session=${strangerSessionToken}`,
          origin: 'http://127.0.0.1:3107',
        },
        payload: {
          schemaVersion: 1,
          commandId: helperDeliveryCommandId,
          instanceId: profile.instanceId,
          expectedRevision: helpedContract.revision,
          type: 'STEP',
          stepId: 'deliver',
        },
      });
      expect(refusedAsHelper.statusCode, refusedAsHelper.body).toBe(409);
      expect(refusedAsHelper.json()).toMatchObject({ ok: false, code: 'MISSING_EVIDENCE' });
      expect(
        await database
          .selectFrom('ordinary_contracts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .executeTakeFirstOrThrow(),
      ).toEqual(helpedContract);
      expect(
        await database
          .selectFrom('company_snapshots')
          .select(['canonical_revision', 'public_revision', 'state'])
          .where('world_id', '=', worldId)
          .where('company_id', 'in', [companyId, strangerCompanyId])
          .orderBy('company_id')
          .execute(),
      ).toEqual(companyAfterHelp);
      expect(
        await database
          .selectFrom('ordinary_contract_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .execute(),
      ).toEqual(ordinaryReceiptsAfterHelp);
      expect(
        await database
          .selectFrom('company_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('company_id', 'in', [companyId, strangerCompanyId])
          .execute(),
      ).toEqual(companyReceiptsAfterHelp);

      await setCompanyLocation(worldId, companyId, issuer);
      const companyAtIssuer = await database
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirstOrThrow();
      const companyBeforeDelivery = readCompanyCombatAggregateState(companyAtIssuer.state);
      const localPurseId = companyBeforeDelivery.economy.finance.pools.find(
        (pool) => pool.poolId === 'local',
      )?.walletId;
      const purseBefore = companyBeforeDelivery.economy.finance.wallets.find(
        (wallet) => wallet.walletId === localPurseId,
      );
      if (!purseBefore) throw new Error('Company local purse is missing');
      const deliveryCommandId = randomUUID();
      const delivery = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: { ...headers, origin: 'http://127.0.0.1:3107' },
        payload: {
          schemaVersion: 1,
          commandId: deliveryCommandId,
          instanceId: profile.instanceId,
          expectedRevision: helpedContract.revision,
          type: 'STEP',
          stepId: 'deliver',
        },
      });
      expect(delivery.statusCode, delivery.body).toBe(200);
      expect(delivery.json()).toMatchObject({
        ok: true,
        revision: (BigInt(helpedContract.revision) + 1n).toString(),
        rewardQ: profile.rewardQ,
      });

      const deliveredContract = await database
        .selectFrom('ordinary_contracts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      expect(deliveredContract.wallet_q).toBe(
        (BigInt(releaseRow.wallet_q) - BigInt(profile.rewardQ)).toString(),
      );
      expect(deliveredContract.state).toMatchObject({
        custody: [],
        outcome: { kind: 'SUCCESS', companyId },
      });
      const companyAfterDelivery = await database
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirstOrThrow();
      const paidCompany = readCompanyCombatAggregateState(companyAfterDelivery.state);
      const purseAfter = paidCompany.economy.finance.wallets.find(
        (wallet) => wallet.walletId === localPurseId,
      );
      expect(purseAfter).toBeDefined();
      expect(BigInt(purseAfter!.cashQ) - BigInt(purseBefore.cashQ)).toBe(BigInt(profile.rewardQ));
      expect(paidCompany.economy.finance.movements).toContainEqual(
        expect.objectContaining({ amountQ: profile.rewardQ }),
      );
      const ordinaryDeliveryReceipt = await database
        .selectFrom('ordinary_contract_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .where('command_id', '=', deliveryCommandId)
        .executeTakeFirstOrThrow();
      expect(ordinaryDeliveryReceipt.response).toEqual(delivery.json());
      const companyDeliveryReceipt = await database
        .selectFrom('company_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .where('command_id', '=', deliveryCommandId)
        .executeTakeFirstOrThrow();
      expect(companyDeliveryReceipt.response).toEqual(delivery.json());

      const replay = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: { ...headers, origin: 'http://127.0.0.1:3107' },
        payload: {
          schemaVersion: 1,
          commandId: deliveryCommandId,
          instanceId: profile.instanceId,
          expectedRevision: helpedContract.revision,
          type: 'STEP',
          stepId: 'deliver',
        },
      });
      expect(replay.statusCode, replay.body).toBe(200);
      expect(replay.json()).toEqual(delivery.json());

      await app.close();
      const reopenedApp = createApp(worldId);
      apps.push(reopenedApp);
      const reopenedBoard = await reopenedApp.inject({
        method: 'GET',
        url: '/contracts/board',
        headers,
      });
      expect(reopenedBoard.statusCode, reopenedBoard.body).toBe(200);
      expect(
        reopenedBoard
          .json()
          .contracts.find(
            (entry: { instanceId: string }) => entry.instanceId === profile.instanceId,
          ),
      ).toMatchObject({ state: 'COMPLETED', terminalPayout: 'PAID', completedByYou: true });
      expect(
        await database
          .selectFrom('ordinary_contracts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .executeTakeFirstOrThrow(),
      ).toEqual(deliveredContract);
      expect(
        await database
          .selectFrom('company_snapshots')
          .select('state')
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .executeTakeFirstOrThrow(),
      ).toEqual(companyAfterDelivery);
      expect(
        await database
          .selectFrom('ordinary_contract_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('instance_id', '=', profile.instanceId)
          .execute(),
      ).toHaveLength(3);
      expect(
        await database
          .selectFrom('company_receipts')
          .select('command_id')
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .where('command_id', '=', deliveryCommandId)
          .execute(),
      ).toHaveLength(1);
    },
  );
});

describe('voice-under-boards kit purchase (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'buys and consumes the finite kit, releases Ostap quietly and completes the rescue',
    async () => {
      if (!database) throw new Error('company test database missing');
      const worldId = randomUUID();
      const companyId = randomUUID();
      const accountId = randomUUID();
      const sessionToken = randomUUID();
      const commandId = randomUUID();
      const profile = ordinaryContractProfile('ci.m1.voice-under-boards.01');
      if (!profile) throw new Error('Voice-under-boards profile is missing');
      const app = createApp(worldId);
      apps.push(app);
      testScopes.push({ worldId, accountIds: [accountId] });
      await seedCompany({
        worldId,
        companyId,
        accountId,
        sessionToken,
        state: companyWithRations(worldId, companyId, issuer),
      });
      await database
        .insertInto('world_campaign_clocks')
        .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '1000' })
        .execute();
      const boardResponse = await app.inject({
        method: 'GET',
        url: '/contracts/board',
        headers: { cookie: `warwrit_session=${sessionToken}` },
      });
      expect(boardResponse.statusCode).toBe(200);
      expect(boardResponse.json().contracts).toBeDefined();
      const initialStock = await database
        .selectFrom('mill_descent_kit_stock')
        .select(['quantity', 'price_q'])
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      expect(initialStock).toEqual({
        quantity: MILL_DESCENT_KIT_INITIAL_STOCK,
        price_q: MILL_DESCENT_KIT_PRICE_Q,
      });

      const accepted = prepareOrdinaryContractCommand(
        profile,
        ordinaryContractGenesis(profile),
        { type: 'ACCEPT' },
        {
          companyId,
          standingAt: issuer,
          atTick: '0',
          expectedRevision: '0',
          sourceEventId: 'test-accept',
          gates: {
            DAYLIGHT: true,
            RAIDERS_DEFEATED: true,
            BEAST_DEFEATED: false,
            LIVING_MILL_BEAST_AT_NIGHT: false,
            HERBALIST_PRESENT: true,
            HERBALIST_EXILED: false,
          },
        },
      );
      if (accepted.kind !== 'PREPARED')
        throw new Error('Could not prepare accepted contract state');
      await database
        .updateTable('ordinary_contracts')
        .set({ revision: accepted.next.revision, state: accepted.next })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();

      const bought = await step(
        app,
        sessionToken,
        commandId,
        accepted.next.revision,
        'buy-descent-kit',
      );
      expect(bought).toMatchObject({ ok: true, rewardQ: null });

      const stock = await database
        .selectFrom('mill_descent_kit_stock')
        .select(['revision', 'quantity', 'cash_q'])
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      expect(stock).toEqual({ revision: '1', quantity: 1, cash_q: MILL_DESCENT_KIT_PRICE_Q });
      const saved = await database
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirstOrThrow();
      const company = readCompanyCombatAggregateState(saved.state);
      expect(
        company.economy.physical?.items.find((item) => item.itemId === commandId),
      ).toMatchObject({ definitionId: 'mill-descent-kit', quantity: 1, tombstone: null });
      expect(
        company.economy.finance.movements.some(
          (movement) =>
            movement.movementId === commandId && movement.amountQ === MILL_DESCENT_KIT_PRICE_Q,
        ),
      ).toBe(true);

      const firstHunt = await database
        .selectFrom('world_first_hunt_state')
        .select('hostiles')
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const defeatedHostiles = (firstHunt.hostiles as readonly Record<string, unknown>[]).map(
        (hostile) => ({
          ...hostile,
          currentPools: {
            ...(hostile['currentPools'] as Readonly<Record<string, unknown>>),
            health: 0,
          },
        }),
      );
      await database
        .updateTable('world_first_hunt_state')
        .set({ hostiles: JSON.stringify(defeatedHostiles) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const mill = { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' };
      await setCompanyLocation(worldId, companyId, mill);
      const cellar = await step(app, sessionToken, randomUUID(), bought.revision, 'inspect-cellar');
      const tracks = await step(app, sessionToken, randomUUID(), cellar.revision, 'inspect-tracks');
      const releaseCommandId = randomUUID();
      const released = await step(
        app,
        sessionToken,
        releaseCommandId,
        tracks.revision,
        'release-ostap-quiet',
      );
      expect(released).toMatchObject({ ok: true, rewardQ: null });
      const afterReleaseRow = await database
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .executeTakeFirstOrThrow();
      const afterRelease = readCompanyCombatAggregateState(afterReleaseRow.state);
      expect(
        afterRelease.economy.physical?.items.find((item) => item.itemId === commandId)?.tombstone,
      ).toMatchObject({
        sourceId: releaseCommandId,
        causeId: 'QUIET_MILL_RESCUE',
      });

      await setCompanyLocation(worldId, companyId, issuer);
      const delivered = await step(
        app,
        sessionToken,
        randomUUID(),
        released.revision,
        'deliver-ostap',
      );
      expect(delivered).toMatchObject({ ok: true, rewardQ: profile.rewardQ });
      const recorded = await database
        .selectFrom('ordinary_contracts')
        .select('state')
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      expect(JSON.stringify(recorded.state)).toContain('voice-under-boards-kit-purchased');
      expect(
        ordinaryContractTerms(profile).steps.some((step) => step.stepId === 'release-ostap-quiet'),
      ).toBe(true);
    },
  );
});
