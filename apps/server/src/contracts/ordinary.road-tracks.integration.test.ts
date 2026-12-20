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
const instanceId = 'ci.m1.road-tracks.01';
const issuer: ContractPlace = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const bank: ContractPlace = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
const otherPlace: ContractPlace = { siteId: 'bereznyak', areaId: 'bereznyak-green' };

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
      readonly canAccept: boolean;
    }[];
  };
}

async function command(
  app: ReturnType<typeof buildApp>,
  sessionToken: string,
  input: {
    readonly commandId: string;
    readonly expectedRevision: string;
    readonly instanceId?: string;
    readonly type: 'ACCEPT' | 'STEP';
    readonly stepId: string | null;
  },
) {
  return app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: {
      cookie: `warwrit_session=${sessionToken}`,
      origin: 'http://127.0.0.1:3107',
    },
    payload: {
      schemaVersion: 1,
      commandId: input.commandId,
      instanceId: input.instanceId ?? instanceId,
      expectedRevision: input.expectedRevision,
      type: input.type,
      stepId: input.stepId,
    },
  });
}

async function contractSnapshot(worldId: string) {
  if (!database) throw new Error('company test database missing');
  const profile = ordinaryContractProfile(instanceId);
  if (!profile) throw new Error('Road-tracks profile is missing');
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
  return {
    row,
    state: readOrdinaryContractState(profile, row.state, row.profile_id),
    receipts,
  };
}

async function companySnapshot(worldId: string, companyId: string) {
  if (!database) throw new Error('company test database missing');
  return database
    .selectFrom('company_snapshots')
    .select(['canonical_revision', 'public_revision', 'state'])
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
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

describe('road tracks ordinary contract (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'rejects remote, premature and client-forged observations without contract effects',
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

      const board = await getBoard(app, sessionToken);
      const initial = board.contracts.find((contract) => contract.instanceId === instanceId)!;
      expect(initial).toMatchObject({ state: 'OFFERED', canAccept: true, revision: '0' });
      const accepted = await command(app, sessionToken, {
        commandId: randomUUID(),
        expectedRevision: initial.revision,
        type: 'ACCEPT',
        stepId: null,
      });
      expect(accepted.statusCode, accepted.body).toBe(200);
      expect(accepted.json()).toMatchObject({ ok: true, revision: '1', rewardQ: null });

      await setCompanyLocation(worldId, companyId, otherPlace);
      const beforeWrongLocation = await companySnapshot(worldId, companyId);
      const wrongLocationId = randomUUID();
      const wrongLocation = await command(app, sessionToken, {
        commandId: wrongLocationId,
        expectedRevision: '1',
        type: 'STEP',
        stepId: 'inspect-bank',
      });
      expect(wrongLocation.statusCode, wrongLocation.body).toBe(409);
      expect(wrongLocation.json()).toMatchObject({ ok: false, code: 'WRONG_PLACE' });
      expect(await companySnapshot(worldId, companyId)).toEqual(beforeWrongLocation);

      await setCompanyLocation(worldId, companyId, issuer);
      const beforeRefusals = await contractSnapshot(worldId);
      const beforePrematureReportCompany = await companySnapshot(worldId, companyId);
      const prematureReportId = randomUUID();
      const prematureReport = await command(app, sessionToken, {
        commandId: prematureReportId,
        expectedRevision: '1',
        type: 'STEP',
        stepId: 'report',
      });
      expect(prematureReport.statusCode, prematureReport.body).toBe(409);
      expect(prematureReport.json()).toMatchObject({ ok: false, code: 'MISSING_EVIDENCE' });
      expect(await companySnapshot(worldId, companyId)).toEqual(beforePrematureReportCompany);

      const forgedObservationId = randomUUID();
      const forgedObservation = await app.inject({
        method: 'POST',
        url: '/contracts/ordinary/commands',
        headers: {
          cookie: `warwrit_session=${sessionToken}`,
          origin: 'http://127.0.0.1:3107',
        },
        payload: {
          schemaVersion: 1,
          commandId: forgedObservationId,
          instanceId,
          expectedRevision: '1',
          type: 'STEP',
          stepId: 'report',
          observation: { slotId: 'road-tracks-observation', place: bank },
        },
      });
      expect(forgedObservation.statusCode, forgedObservation.body).toBe(400);
      expect(await companySnapshot(worldId, companyId)).toEqual(beforePrematureReportCompany);

      const afterRefusals = await contractSnapshot(worldId);
      expect(afterRefusals.state).toEqual(beforeRefusals.state);
      expect(afterRefusals.row.wallet_q).toBe('80000000');
      expect(afterRefusals.row.wallet_q).toBe(beforeRefusals.row.wallet_q);
      expect(afterRefusals.receipts).toEqual(beforeRefusals.receipts);
      expect(afterRefusals.state.facts.map((fact) => fact.slotId)).toEqual([]);
      const refusedCommandIds = new Set<string>([
        wrongLocationId,
        prematureReportId,
        forgedObservationId,
      ]);
      expect(
        afterRefusals.receipts.some((receipt) => refusedCommandIds.has(receipt.command_id)),
      ).toBe(false);
    },
  );
});

async function startCompanyAtMarket() {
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
  await database!
    .insertInto('world_campaign_clocks')
    .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '1000' })
    .execute();
  return { worldId, companyId, sessionToken, app };
}

it.skipIf(database === undefined)(
  'exposes and accepts each independent paid hunt from its own settlement',
  async () => {
    const { worldId, companyId, sessionToken, app } = await startCompanyAtMarket();
    const headers = { cookie: `warwrit_session=${sessionToken}`, origin: 'http://127.0.0.1:3107' };
    for (const [job, place, rewardQ] of [
      ['ci.m1.toll-post.01', issuer, '70000000'],
      ['ci.m1.river-camp.01', bank, '130000000'],
      ['ci.m1.sheepfold.01', { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' }, '65000000'],
    ] as const) {
      await setCompanyLocation(worldId, companyId, place);
      const response = await app.inject({ method: 'GET', url: '/contracts/hunts', headers });
      expect(response.statusCode, response.body).toBe(200);
      const offer = response
        .json()
        .hunts.find(
          (entry: { contract: { instanceId: string } }) => entry.contract.instanceId === job,
        );
      expect(offer.contract).toMatchObject({
        knownState: 'OFFERED',
        terms: { issuerLocation: place, rewardQ },
      });
      const accepted = await app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers,
        payload: {
          schemaVersion: 1,
          commandId: randomUUID(),
          expectedPublicRevision: offer.publicRevision,
          type: 'ACCEPT',
          payload: { instanceId: job, termsDigest: offer.contract.termsDigest },
        },
      });
      expect(accepted.statusCode, accepted.body).toBe(200);
      const resumed = await app.inject({
        method: 'GET',
        url: `/contracts/first-hunt?instanceId=${job}`,
        headers,
      });
      expect(resumed.json().contract).toMatchObject({
        knownState: 'ACTIVE',
        yourRole: 'OWNER',
        terms: { rewardQ },
      });
    }
  },
);

it.skipIf(database === undefined)(
  'pays each direction of the courier run once, even after reconnect and retry',
  async () => {
    const company = await startCompanyAtMarket();
    const { worldId, companyId, sessionToken } = company;
    let app = company.app;
    for (const [job, destination, rewardQ, balance] of [
      ['ci.m1.ferry-nails.01', bank, '30000000', '80000000'],
      ['ci.m1.watch-letter.01', issuer, '35000000', '115000000'],
    ] as const) {
      const offer = (await getBoard(app, sessionToken)).contracts.find(
        (entry) => entry.instanceId === job,
      );
      expect(offer).toMatchObject({ canAccept: true, state: 'OFFERED', revision: '0' });
      const send = (expectedRevision: string, stepId: string | null, commandId = randomUUID()) =>
        command(app, sessionToken, {
          commandId,
          instanceId: job,
          expectedRevision,
          type: stepId ? 'STEP' : 'ACCEPT',
          stepId,
        });
      expect((await send('0', null)).json()).toMatchObject({ ok: true, revision: '1' });
      expect((await send('1', 'collect-parcel')).json()).toMatchObject({ ok: true, revision: '2' });
      expect((await send('2', 'deliver-parcel')).json()).toMatchObject({
        ok: false,
        code: 'WRONG_PLACE',
      });
      await setCompanyLocation(worldId, companyId, destination);
      app = createApp(worldId);
      apps.push(app);
      const delivery = randomUUID();
      const paid = await send('2', 'deliver-parcel', delivery);
      expect(paid.json()).toMatchObject({ ok: true, revision: '3', rewardQ });
      const snapshot = await companySnapshot(worldId, companyId);
      const wallets = readCompanyCombatAggregateState(snapshot.state).economy.finance.wallets;
      expect(wallets.find((wallet) => wallet.owner.kind === 'COMPANY')?.cashQ).toBe(balance);
      expect((await send('2', 'deliver-parcel', delivery)).json()).toEqual(paid.json());
      expect(await companySnapshot(worldId, companyId)).toEqual(snapshot);
    }
  },
);
