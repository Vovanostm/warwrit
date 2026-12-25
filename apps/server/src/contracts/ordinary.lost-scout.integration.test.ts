import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import {
  ordinaryContractProfile,
  readCompanyCombatAggregateState,
  readOrdinaryContractState,
} from '@warwrit/game-core';
import type { ContractPlace } from '@warwrit/game-core';

import type { buildApp } from '../app.js';
import { aggregateAt, contractFixture } from './contract.fixture.js';

const { database, createApp, seedCompany, setCompanyLocation } = contractFixture();
const apps: ReturnType<typeof buildApp>[] = [];
const testRuns: { readonly worldId: string; readonly accountId: string }[] = [];
const instanceId = 'ci.m1.lost-scout.01';
const issuer: ContractPlace = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const searchPlace: ContractPlace = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };

async function getBoard(app: ReturnType<typeof buildApp>, sessionToken: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: { cookie: `warwrit_session=${sessionToken}` },
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as {
    readonly contracts: readonly {
      readonly instanceId: string;
      readonly revision: string;
      readonly state: string;
      readonly terminalPayout?: string;
    }[];
  };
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
      instanceId,
      expectedRevision,
      type: stepId === 'accept' ? 'ACCEPT' : 'STEP',
      stepId: stepId === 'accept' ? null : stepId,
    },
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as {
    readonly ok: boolean;
    readonly revision: string;
    readonly rewardQ: string | null;
  };
}

async function savedContract(worldId: string) {
  if (!database) throw new Error('company test database missing');
  const profile = ordinaryContractProfile(instanceId);
  if (!profile) throw new Error('Lost-scout profile is missing');
  const row = await database
    .selectFrom('ordinary_contracts')
    .select(['profile_id', 'wallet_q', 'state'])
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .executeTakeFirstOrThrow();
  const receipts = await database
    .selectFrom('ordinary_contract_receipts')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .execute();
  return { row, state: readOrdinaryContractState(profile, row.state, row.profile_id), receipts };
}

async function companyState(worldId: string, companyId: string) {
  if (!database) throw new Error('company test database missing');
  const row = await database
    .selectFrom('company_snapshots')
    .select('state')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
  return readCompanyCombatAggregateState(row.state);
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  if (database)
    for (const { worldId, accountId } of testRuns) {
      await database.transaction().execute(async (transaction) => {
        await transaction
          .deleteFrom('ordinary_contract_receipts')
          .where('world_id', '=', worldId)
          .execute();
        await transaction
          .deleteFrom('ordinary_contracts')
          .where('world_id', '=', worldId)
          .execute();
        await transaction.deleteFrom('world_hunt_states').where('world_id', '=', worldId).execute();
        await transaction
          .deleteFrom('contract_instances')
          .where('world_id', '=', worldId)
          .execute();
        await transaction
          .deleteFrom('company_audit_events')
          .where('world_id', '=', worldId)
          .execute();
        await transaction.deleteFrom('company_receipts').where('world_id', '=', worldId).execute();
        await transaction
          .deleteFrom('company_account_owners')
          .where('world_id', '=', worldId)
          .execute();
        await transaction.deleteFrom('company_snapshots').where('world_id', '=', worldId).execute();
        await transaction
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', worldId)
          .execute();
        await transaction
          .deleteFrom('identity_sessions')
          .where('account_id', '=', accountId)
          .execute();
        await transaction.deleteFrom('identity_accounts').where('id', '=', accountId).execute();
      });
    }
  await database?.destroy();
});

describe('lost scout ordinary contract (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'delivers the discovered living scout once and replays the accepted delivery after app recreation',
    async () => {
      if (!database) throw new Error('company test database missing');
      const worldId = randomUUID();
      const companyId = randomUUID();
      const accountId = randomUUID();
      const sessionToken = randomUUID();
      testRuns.push({ worldId, accountId });
      const app = createApp(worldId);
      apps.push(app);
      await seedCompany({
        worldId,
        companyId,
        accountId,
        sessionToken,
        state: aggregateAt(worldId, companyId, issuer, { cashQ: '50000000' }),
      });
      await database
        .insertInto('world_campaign_clocks')
        .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '1000' })
        .execute();

      const initialBoard = await getBoard(app, sessionToken);
      const initial = initialBoard.contracts.find(
        (contract) => contract.instanceId === instanceId,
      )!;
      expect(initial).toMatchObject({ state: 'OFFERED', revision: '0' });
      const accepted = await step(app, sessionToken, randomUUID(), initial.revision, 'accept');
      expect(accepted).toMatchObject({ ok: true, revision: '1', rewardQ: null });

      await setCompanyLocation(worldId, companyId, searchPlace);
      const search = await step(app, sessionToken, randomUUID(), accepted.revision, 'search');
      expect(search).toMatchObject({ ok: true, revision: '2', rewardQ: null });
      const recovered = await savedContract(worldId);
      expect(recovered.state.facts.map((fact) => fact.slotId).sort()).toEqual([
        'lost-scout-lawful-discovery',
        'lost-scout-living-recovery',
        'lost-scout-source',
      ]);
      expect(recovered.state.custody).toEqual([{ personId: 'person.lost-scout.01', companyId }]);

      await setCompanyLocation(worldId, companyId, issuer);
      const companyBeforeDelivery = await companyState(worldId, companyId);
      const companyWalletBalanceBeforeQ = companyBeforeDelivery.economy.finance.wallets
        .filter((wallet) => wallet.owner.kind === 'COMPANY' && wallet.owner.id === companyId)
        .reduce((total, wallet) => total + BigInt(wallet.cashQ), 0n);
      const deliveryCommandId = randomUUID();
      const delivery = await step(app, sessionToken, deliveryCommandId, search.revision, 'deliver');
      expect(delivery).toMatchObject({ ok: true, revision: '3', rewardQ: '80000000' });
      const paidContract = await savedContract(worldId);
      expect(paidContract.row.wallet_q).toBe('80000000');
      expect(paidContract.state).toMatchObject({
        outcome: { kind: 'SUCCESS', companyId },
        custody: [],
      });
      expect(paidContract.state.facts.map((fact) => fact.slotId).sort()).toEqual([
        'lost-scout-delivery',
        'lost-scout-lawful-discovery',
        'lost-scout-living-recovery',
        'lost-scout-source',
      ]);
      expect(
        paidContract.receipts.filter((receipt) => receipt.command_id === deliveryCommandId),
      ).toHaveLength(1);
      const paidCompany = await companyState(worldId, companyId);
      const companyWalletBalanceAfterQ = paidCompany.economy.finance.wallets
        .filter((wallet) => wallet.owner.kind === 'COMPANY' && wallet.owner.id === companyId)
        .reduce((total, wallet) => total + BigInt(wallet.cashQ), 0n);
      expect(companyWalletBalanceAfterQ - companyWalletBalanceBeforeQ).toBe(80_000_000n);
      expect(
        paidCompany.economy.finance.movements.filter(
          (movement) =>
            movement.movementId.startsWith('contract-reward:') && movement.amountQ === '80000000',
        ),
      ).toHaveLength(1);
      const paidCompanyReceipts = await database
        .selectFrom('company_receipts')
        .selectAll()
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .execute();

      await app.close();
      apps.splice(apps.indexOf(app), 1);
      const reloadedApp = createApp(worldId);
      apps.push(reloadedApp);
      const reloadedBoard = await getBoard(reloadedApp, sessionToken);
      expect(
        reloadedBoard.contracts.find((contract) => contract.instanceId === instanceId),
      ).toMatchObject({ state: 'COMPLETED', terminalPayout: 'PAID' });
      const replay = await step(
        reloadedApp,
        sessionToken,
        deliveryCommandId,
        search.revision,
        'deliver',
      );
      expect(replay).toEqual(delivery);
      expect(await savedContract(worldId)).toEqual(paidContract);
      expect(await companyState(worldId, companyId)).toEqual(paidCompany);
      expect(
        await database
          .selectFrom('company_receipts')
          .selectAll()
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .execute(),
      ).toEqual(paidCompanyReceipts);
    },
  );
});
