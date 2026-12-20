import { createHash, randomUUID } from 'node:crypto';

import {
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  WHOSE_WOLVES_INSTANCE_ID,
  emptyWhoseWolvesQuestState,
  huntProfile,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractTerms,
  readCompanyCombatAggregateState,
  readOrdinaryContractState,
  settleWhoseWolvesKill,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState, ContractPlace, LocationRef } from '@warwrit/game-core';
import { createCompanyCombatAggregateFixture } from '@warwrit/testkit';
import { sql } from 'kysely';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';
import {
  ensureFirstHuntGenesis,
  ensureHuntGenesisInTransaction,
  selectHuntWorldRow,
} from './first-hunt-runtime.js';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const apps: ReturnType<typeof buildApp>[] = [];
const testRuns: { readonly worldId: string; readonly accountIds: readonly string[] }[] = [];

const roadsideInstanceId = 'ci.m1.man-by-road.01';
const foulWellInstanceId = 'ci.m1.foul-well.01';
const issuer: ContractPlace = { siteId: 'bereznyak', areaId: 'bereznyak-green' };
const tickDurationMs = 21_600;

function config() {
  if (connectionString === undefined) throw new Error('company test database missing');
  return loadServerConfig({
    DATABASE_URL: connectionString,
    OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
    OIDC_CLIENT_ID: 'warwrit-local',
    OIDC_CLIENT_SECRET: 'local-only-secret',
    OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
    PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
    HOST: '127.0.0.1',
    PORT: '3107',
  });
}

function atLocation(state: CompanyCombatAggregateState, location: LocationRef) {
  const { lifecycle, finance, physical } = state.economy;
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...lifecycle,
        parties: lifecycle.parties.map((party) => ({ ...party, location })),
        characters: lifecycle.characters.map((character) => ({
          ...character,
          presence: { ...character.presence, location },
        })),
      },
      finance:
        location.kind === 'AT'
          ? { ...finance, wallets: finance.wallets.map((wallet) => ({ ...wallet, location })) }
          : finance,
      physical: physical
        ? {
            ...physical,
            containers: physical.containers.map((container) => ({ ...container, location })),
          }
        : physical,
    },
  });
}

function aggregateAt(worldId: string, companyId: string, prefix: string, location: LocationRef) {
  const fixture = createCompanyCombatAggregateFixture().state;
  const replaced = JSON.parse(
    JSON.stringify(fixture, (_key, value: unknown) => {
      if (value === 'world') return worldId;
      if (value === 'a-company') return companyId;
      if (typeof value === 'string' && value.startsWith('a-')) return `${prefix}-${value.slice(2)}`;
      return value;
    }),
  ) as CompanyCombatAggregateState;
  return atLocation(replaced, location);
}

async function seedCompany(input: {
  readonly worldId: string;
  readonly companyId: string;
  readonly accountId: string;
  readonly sessionToken: string;
  readonly state: CompanyCombatAggregateState;
  readonly issuer: string;
  readonly subject: string;
}) {
  if (!database) throw new Error('company test database missing');
  const lifecycle = input.state.economy.lifecycle;
  await database
    .insertInto('identity_accounts')
    .values({ id: input.accountId, issuer: input.issuer, subject: input.subject })
    .execute();
  await database
    .insertInto('identity_sessions')
    .values({
      token_digest: createHash('sha256').update(input.sessionToken).digest(),
      account_id: input.accountId,
      expires_at: new Date(Date.now() + 60_000),
    })
    .execute();
  await database
    .insertInto('company_snapshots')
    .values({
      world_id: input.worldId,
      company_id: input.companyId,
      schema_version: COMPANY_SCHEMA_VERSION,
      ruleset_id: COMPANY_RULESET_ID,
      catalogue_version: COMPANY_CATALOGUE_VERSION,
      command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
      public_revision: lifecycle.knowledge.revision,
      canonical_revision: lifecycle.revision,
      state: input.state,
    })
    .execute();
  await database
    .insertInto('company_account_owners')
    .values({ world_id: input.worldId, company_id: input.companyId, account_id: input.accountId })
    .execute();
}

function createApp(worldId: string) {
  if (!database) throw new Error('company test database missing');
  return buildApp({
    identity: { config: config().identity!, database },
    company: { database, worldId },
  });
}

async function setCompanyLocation(worldId: string, companyId: string, location: LocationRef) {
  if (!database) throw new Error('company test database missing');
  const previous = await database
    .selectFrom('company_snapshots')
    .select(['state'])
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
  const state = atLocation(readCompanyCombatAggregateState(previous.state), location);
  await database
    .updateTable('company_snapshots')
    .set({ state })
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
}

async function getBoard(app: ReturnType<typeof buildApp>, sessionToken: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: { cookie: `warwrit_session=${sessionToken}` },
  });
  expect(response.statusCode).toBe(200);
  return response.json() as {
    readonly contracts: readonly {
      readonly instanceId: string;
      readonly revision: string;
      readonly state: 'OFFERED' | 'ACTIVE' | 'COMPLETED';
      readonly canAccept: boolean;
      readonly terminalPayout?: 'PAID' | 'NO_PAYOUT';
      readonly yourCustody: readonly string[];
      readonly steps: readonly {
        readonly stepId: string;
        readonly doneByYou: boolean;
        readonly blocker: string | null;
        readonly findingTextKey?: string;
        readonly venue?: 'OUTDOORS';
        readonly restDurationTicks?: string;
        readonly restUntilTick?: string;
      }[];
    }[];
  };
}

async function contractCommand(
  app: ReturnType<typeof buildApp>,
  sessionToken: string,
  input: {
    readonly commandId: string;
    readonly expectedRevision: string;
    readonly type: 'ACCEPT' | 'STEP' | 'WITHDRAW';
    readonly stepId: string | null;
    readonly expectedStatus?: number;
  },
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
      commandId: input.commandId,
      instanceId: roadsideInstanceId,
      expectedRevision: input.expectedRevision,
      type: input.type,
      stepId: input.stepId,
    },
  });
  const result = response.json() as {
    readonly ok: boolean;
    readonly code?: string;
    readonly commandId: string;
    readonly revision?: string;
    readonly rewardQ: string | null;
  };
  expect(response.statusCode, JSON.stringify(result)).toBe(input.expectedStatus ?? 200);
  return result;
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  if (database) {
    for (const { worldId, accountIds } of testRuns) {
      await database
        .deleteFrom('ordinary_contract_receipts')
        .where('world_id', '=', worldId)
        .execute();
      await database.deleteFrom('ordinary_contracts').where('world_id', '=', worldId).execute();
      await database.deleteFrom('world_hunt_states').where('world_id', '=', worldId).execute();
      await database.deleteFrom('contract_instances').where('world_id', '=', worldId).execute();
      await database.deleteFrom('world_first_hunt_state').where('world_id', '=', worldId).execute();
      await database.deleteFrom('world_campaign_clocks').where('world_id', '=', worldId).execute();
      await database.deleteFrom('company_account_owners').where('world_id', '=', worldId).execute();
      await database.deleteFrom('company_snapshots').where('world_id', '=', worldId).execute();
      await database
        .deleteFrom('identity_sessions')
        .where('account_id', 'in', accountIds)
        .execute();
      await database.deleteFrom('identity_accounts').where('id', 'in', accountIds).execute();
    }
    await database.destroy();
  }
});

it.skipIf(database === undefined)(
  'reads the ordinary board while the hunt and viewer company rows are locked',
  async () => {
    if (!database) throw new Error('company test database missing');
    const worldId = randomUUID();
    const accountId = randomUUID();
    const companyId = randomUUID();
    const sessionToken = randomUUID();
    testRuns.push({ worldId, accountIds: [accountId] });
    const app = createApp(worldId);
    apps.push(app);
    await seedCompany({
      worldId,
      companyId,
      accountId,
      sessionToken,
      state: aggregateAt(worldId, companyId, 'board-reader', { kind: 'AT', ...issuer }),
      issuer: `board-reader-${worldId}`,
      subject: 'owner',
    });

    const millBeast = huntProfile('ci.m1.mill-beast.01')!;
    await database
      .transaction()
      .execute((tx) => ensureHuntGenesisInTransaction(tx, worldId, millBeast));
    await getBoard(app, sessionToken);

    await database.transaction().execute(async (tx) => {
      await selectHuntWorldRow(tx, worldId, millBeast);
      await tx
        .selectFrom('company_snapshots')
        .select('company_id')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .forUpdate()
        .executeTakeFirstOrThrow();

      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const visible = await Promise.race([
          getBoard(app, sessionToken),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error('Board waited for locked rows')), 2_000);
          }),
        ]);
        expect(visible.contracts.some(({ instanceId }) => instanceId === roadsideInstanceId)).toBe(
          true,
        );
        expect(visible.contracts.some(({ instanceId }) => instanceId === foulWellInstanceId)).toBe(
          false,
        );
      } finally {
        clearTimeout(timer);
      }
    });
  },
);

it.skipIf(database === undefined)(
  'refreshes both hunt endpoints while Sidor acceptance holds the clock and first hunt',
  async () => {
    if (!database) throw new Error('company test database missing');
    const worldId = randomUUID();
    const accountId = randomUUID();
    const companyId = randomUUID();
    const sessionToken = randomUUID();
    testRuns.push({ worldId, accountIds: [accountId] });
    const app = createApp(worldId);
    apps.push(app);
    await seedCompany({
      worldId,
      companyId,
      accountId,
      sessionToken,
      state: aggregateAt(worldId, companyId, 'hunt-reader', { kind: 'AT', ...issuer }),
      issuer: `hunt-reader-${worldId}`,
      subject: 'owner',
    });

    await ensureFirstHuntGenesis(database, worldId);
    const killedPack = settleWhoseWolvesKill(emptyWhoseWolvesQuestState(), {
      companyId,
      sourceEventId: 'due-raid-fixture',
      atTick: '1000',
    })!;
    await database
      .updateTable('world_hunt_states')
      .set({ quest_state: killedPack })
      .where('world_id', '=', worldId)
      .where('instance_id', '=', WHOSE_WOLVES_INSTANCE_ID)
      .executeTakeFirstOrThrow();
    await database
      .insertInto('world_campaign_clocks')
      .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '8000' })
      .execute();
    const board = await getBoard(app, sessionToken);
    const offer = board.contracts.find(({ instanceId }) => instanceId === roadsideInstanceId);
    expect(offer).toMatchObject({ state: 'OFFERED', canAccept: true });
    const command = {
      commandId: randomUUID(),
      expectedRevision: offer!.revision,
      type: 'ACCEPT',
      stepId: null,
    } as const;
    const getHunt = async (url: string) =>
      app.inject({
        method: 'GET',
        url,
        headers: { cookie: `warwrit_session=${sessionToken}` },
      });
    const waitForBlockedQuery = async (blockerPid: number, relation: string) => {
      const observer = database;
      return vi.waitFor(
        async () => {
          const { rows } = await sql<{ pid: number }>`
            select pid
            from pg_stat_activity
            where datname = current_database()
              and pid <> pg_backend_pid()
              and query like ${`%"${relation}"%`}
              and ${blockerPid} = any(pg_blocking_pids(pid))
          `.execute(observer);
          expect(rows, `Expected a waiter querying ${relation}`).toHaveLength(1);
          return rows[0]!.pid;
        },
        { timeout: 2_000, interval: 10 },
      );
    };

    let acceptRequest: ReturnType<typeof contractCommand> | undefined;
    let firstHuntRequest: ReturnType<typeof getHunt> | undefined;
    let huntsRequest: ReturnType<typeof getHunt> | undefined;
    try {
      await database.transaction().execute(async (tx) => {
        const millBeast = huntProfile('ci.m1.mill-beast.01')!;
        await selectHuntWorldRow(tx, worldId, millBeast);
        const { rows } = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(tx);
        acceptRequest = contractCommand(app, sessionToken, command);
        void acceptRequest.catch(() => undefined);
        // The ordinary command reaches this gate after locking the clock and first hunt.
        const commandPid = await waitForBlockedQuery(rows[0]!.pid, 'world_hunt_states');
        firstHuntRequest = getHunt('/contracts/first-hunt');
        huntsRequest = getHunt('/contracts/hunts');
        // The list's lazy raid write waits for the clock before taking a hunt row.
        await waitForBlockedQuery(commandPid, 'world_campaign_clocks');
        await sql`
          select instance_id from world_hunt_states
          where world_id = ${worldId} and instance_id = 'ci.m1.wolf-trail.01'
          for update nowait
        `.execute(tx);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const firstHunt = await Promise.race([
            firstHuntRequest,
            new Promise<never>((_resolve, reject) => {
              timer = setTimeout(
                () => reject(new Error('First Hunt read waited for Sidor')),
                2_000,
              );
            }),
          ]);
          expect(firstHunt.statusCode).toBe(200);
          expect(firstHunt.json()).toMatchObject({
            contract: { knownState: 'OFFERED', yourRole: 'NONE' },
          });
        } finally {
          clearTimeout(timer);
        }
      });
    } finally {
      await Promise.allSettled([acceptRequest, firstHuntRequest, huntsRequest]);
    }

    const accepted = await acceptRequest;
    expect(accepted).toMatchObject({ ok: true, revision: '1', rewardQ: null });
    expect(await contractCommand(app, sessionToken, command)).toEqual(accepted);
    const hunts = (await huntsRequest)!;
    expect(hunts.statusCode).toBe(200);
    expect(hunts.json().hunts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          contract: expect.objectContaining({
            instanceId: 'ci.m1.wolf-trail.01',
            knownState: 'OFFERED',
          }),
        }),
      ]),
    );
    const raid = expect.objectContaining({
      publicRevision: '1',
      contract: expect.objectContaining({
        instanceId: WHOSE_WOLVES_INSTANCE_ID,
        whoseWolves: expect.objectContaining({ outcome: 'PACK_KILLED', raidAtTick: '8000' }),
      }),
    });
    expect(hunts.json().hunts).toContainEqual(raid);
    const refreshedRaid = await getHunt(
      `/contracts/first-hunt?instanceId=${WHOSE_WOLVES_INSTANCE_ID}`,
    );
    expect(refreshedRaid.statusCode).toBe(200);
    expect(refreshedRaid.json()).toEqual(raid);

    const savedBoard = await getBoard(app, sessionToken);
    expect(
      savedBoard.contracts.find(({ instanceId }) => instanceId === roadsideInstanceId),
    ).toMatchObject({ state: 'ACTIVE', revision: '1' });
  },
);

describe('roadside rescue after Agafya exile (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined).each([false, true])(
    'retains roadside custody through exile, rest, outdoor return and replay (withdrawn: %s)',
    async (withdrawn) => {
      if (!database) throw new Error('company test database missing');
      const worldId = randomUUID();
      const ownerId = randomUUID();
      const ownerCompanyId = randomUUID();
      const ownerSession = randomUUID();
      const otherId = randomUUID();
      const otherCompanyId = randomUUID();
      const otherSession = randomUUID();
      testRuns.push({ worldId, accountIds: [ownerId, otherId] });

      const roadside = ordinaryContractProfile(roadsideInstanceId);
      const foulWell = ordinaryContractProfile(foulWellInstanceId);
      if (!roadside || !foulWell) throw new Error('rescue or foul-well profile missing');
      const roadsideTarget = roadside.steps.find(
        (step) => step.stepId === 'find-sidor',
      )?.terrainTarget;
      if (!roadsideTarget) throw new Error('roadside terrain target missing');
      const issuerLocation: LocationRef = { kind: 'AT', ...issuer };
      const targetLocation: LocationRef = {
        kind: 'TERRAIN',
        regionVersion: roadsideTarget.mapEdition,
        q: String(roadsideTarget.xFp * 65_536),
        r: String(roadsideTarget.zFp * 65_536),
      };
      const app = createApp(worldId);
      apps.push(app);

      await seedCompany({
        worldId,
        companyId: ownerCompanyId,
        accountId: ownerId,
        sessionToken: ownerSession,
        state: aggregateAt(worldId, ownerCompanyId, 'sidor-owner', issuerLocation),
        issuer: `man-by-road-${worldId}`,
        subject: 'owner',
      });
      await seedCompany({
        worldId,
        companyId: otherCompanyId,
        accountId: otherId,
        sessionToken: otherSession,
        state: aggregateAt(worldId, otherCompanyId, 'sidor-other', issuerLocation),
        issuer: `man-by-road-${worldId}`,
        subject: 'other',
      });
      await database
        .insertInto('world_campaign_clocks')
        .values({
          world_id: worldId,
          epoch_ms: String(Date.now()),
          starting_tick: '1000',
          qa_offset_ms: '0',
        })
        .execute();

      const initialBoard = await getBoard(app, ownerSession);
      const initialOffer = initialBoard.contracts.find(
        (contract) => contract.instanceId === roadsideInstanceId,
      );
      expect(initialOffer).toMatchObject({ state: 'OFFERED', canAccept: true });
      const accepted = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: initialOffer!.revision,
        type: 'ACCEPT',
        stepId: null,
      });
      expect(accepted).toMatchObject({ ok: true, revision: '1', rewardQ: null });

      await setCompanyLocation(worldId, ownerCompanyId, targetLocation);
      const found = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: '1',
        type: 'STEP',
        stepId: 'find-sidor',
      });
      expect(found).toMatchObject({ ok: true, revision: '2', rewardQ: null });
      const walking = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: '2',
        type: 'STEP',
        stepId: 'walk-with-stops',
      });
      expect(walking).toMatchObject({ ok: true, revision: '3', rewardQ: null });
      if (withdrawn) {
        expect(
          await contractCommand(app, ownerSession, {
            commandId: randomUUID(),
            expectedRevision: '3',
            type: 'WITHDRAW',
            stepId: null,
          }),
        ).toMatchObject({ ok: true, revision: '4', rewardQ: null });
      }
      const preRest = (await getBoard(app, ownerSession)).contracts
        .find((contract) => contract.instanceId === roadsideInstanceId)
        ?.steps.find((step) => step.stepId === 'continue-after-rest');
      expect(preRest?.restDurationTicks).toBe('300');
      expect(preRest).not.toHaveProperty('restUntilTick');
      const rev = (value: number) => String(withdrawn ? value + 1 : value);

      const held = await database
        .selectFrom('ordinary_contracts')
        .select(['state'])
        .where('world_id', '=', worldId)
        .where('instance_id', '=', roadsideInstanceId)
        .executeTakeFirstOrThrow();
      const holdingState = readOrdinaryContractState(roadside, held.state, roadside.definitionId);
      expect(holdingState.custody).toEqual([
        { personId: 'person.sidor', companyId: ownerCompanyId, travelMode: 'ON_FOOT' },
      ]);
      const located = await database
        .selectFrom('company_snapshots')
        .select(['state'])
        .where('world_id', '=', worldId)
        .where('company_id', '=', ownerCompanyId)
        .executeTakeFirstOrThrow();
      expect(
        readCompanyCombatAggregateState(located.state).economy.lifecycle.parties[0]?.location,
      ).toEqual(targetLocation);

      const restStarted = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: rev(3),
        type: 'STEP',
        stepId: 'rest-with-sidor',
      });
      expect(restStarted).toMatchObject({ ok: true, revision: rev(4), rewardQ: null });
      const restingBoard = await getBoard(app, ownerSession);
      const continueAfterRest = restingBoard.contracts
        .find((contract) => contract.instanceId === roadsideInstanceId)
        ?.steps.find((step) => step.stepId === 'continue-after-rest');
      expect(continueAfterRest).toMatchObject({ restDurationTicks: '300', restUntilTick: '1300' });
      const otherRest = (await getBoard(app, otherSession)).contracts
        .find((contract) => contract.instanceId === roadsideInstanceId)
        ?.steps.find((step) => step.stepId === 'continue-after-rest');
      expect(otherRest?.restDurationTicks).toBeUndefined();
      expect(otherRest?.restUntilTick).toBeUndefined();
      expect(
        await contractCommand(app, ownerSession, {
          commandId: randomUUID(),
          expectedRevision: rev(4),
          type: 'STEP',
          stepId: 'continue-after-rest',
          expectedStatus: 409,
        }),
      ).toMatchObject({ ok: false, code: 'CONDITION_NOT_MET' });
      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(300 * tickDurationMs) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const restComplete = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: rev(4),
        type: 'STEP',
        stepId: 'continue-after-rest',
      });
      expect(restComplete).toMatchObject({ ok: true, revision: rev(5), rewardQ: null });

      const exileAtTick = '1300';
      const foulWellSourceId = 'sidor-integration-foul-well-accusation';
      const foulWellState = readOrdinaryContractState(foulWell, {
        ...ordinaryContractGenesis(foulWell),
        revision: '1',
        ownerCompanyId,
        acceptedTerms: ordinaryContractTerms(foulWell),
        facts: [
          {
            slotId: 'foul-well-aghafya-accused',
            companyId: ownerCompanyId,
            sourceEventId: foulWellSourceId,
            atTick: exileAtTick,
          },
        ],
        outcome: {
          kind: 'SUCCESS',
          companyId: ownerCompanyId,
          sourceEventId: foulWellSourceId,
          atTick: exileAtTick,
        },
      });
      await database
        .updateTable('ordinary_contracts')
        .set({ revision: foulWellState.revision, state: foulWellState })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', foulWellInstanceId)
        .executeTakeFirstOrThrow();
      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(7_300 * tickDurationMs) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();

      const awayBoard = await getBoard(app, ownerSession);
      const awayRescue = awayBoard.contracts.find(
        (contract) => contract.instanceId === roadsideInstanceId,
      )!;
      expect(awayRescue.steps.find((step) => step.stepId === 'fetch-stretcher')?.venue).toBe(
        'OUTDOORS',
      );
      expect(awayRescue.steps.find((step) => step.stepId === 'arrive-on-foot')?.blocker).toBe(
        'WRONG_PLACE',
      );
      expect(
        awayRescue.steps.find((step) => step.stepId === 'deliver-on-foot-after-exile')?.blocker,
      ).toBe('WRONG_PLACE');
      expect(
        (await getBoard(app, otherSession)).contracts.some(
          (contract) => contract.instanceId === roadsideInstanceId,
        ),
      ).toBe(false);

      await setCompanyLocation(worldId, ownerCompanyId, issuerLocation);
      const exiledBoard = await getBoard(app, ownerSession);
      const activeRescue = exiledBoard.contracts.find(
        (contract) => contract.instanceId === roadsideInstanceId,
      )!;
      expect(activeRescue).toMatchObject({ state: 'ACTIVE', canAccept: false });
      expect(activeRescue.yourCustody).toEqual(['person.sidor']);
      expect(activeRescue.steps.find((step) => step.stepId === 'fetch-stretcher')?.venue).toBe(
        'OUTDOORS',
      );
      expect(activeRescue.steps.find((step) => step.stepId === 'arrive-on-foot')?.blocker).toBe(
        'CONDITION_NOT_MET',
      );
      expect(
        activeRescue.steps.find((step) => step.stepId === 'deliver-on-foot-after-exile')?.blocker,
      ).toBeNull();

      const deniedNormalDelivery = await contractCommand(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: rev(5),
        type: 'STEP',
        stepId: 'arrive-on-foot',
        expectedStatus: 409,
      });
      expect(deniedNormalDelivery).toMatchObject({ ok: false, code: 'CONDITION_NOT_MET' });

      const deliveryCommandId = randomUUID();
      const delivery = await contractCommand(app, ownerSession, {
        commandId: deliveryCommandId,
        expectedRevision: rev(5),
        type: 'STEP',
        stepId: 'deliver-on-foot-after-exile',
      });
      expect(delivery).toMatchObject({ ok: true, revision: rev(6), rewardQ: null });
      const paidRescue = await database
        .selectFrom('ordinary_contracts')
        .select(['wallet_q', 'state'])
        .where('world_id', '=', worldId)
        .where('instance_id', '=', roadsideInstanceId)
        .executeTakeFirstOrThrow();
      expect(paidRescue.wallet_q).toBe('25000000');
      const completed = readOrdinaryContractState(
        roadside,
        paidRescue.state,
        roadside.definitionId,
      );
      expect(completed.outcome).toMatchObject({ kind: 'SUCCESS', companyId: ownerCompanyId });
      expect(completed.custody).toEqual([]);
      expect(completed.facts.some((fact) => fact.slotId === 'man-by-road-exile-delivery')).toBe(
        true,
      );

      await app.close();
      apps.splice(apps.indexOf(app), 1);
      const reloadedApp = createApp(worldId);
      apps.push(reloadedApp);
      const ownerAfterReload = await getBoard(reloadedApp, ownerSession);
      expect(
        ownerAfterReload.contracts.find((contract) => contract.instanceId === roadsideInstanceId),
      ).toMatchObject({ state: 'COMPLETED', terminalPayout: 'NO_PAYOUT', yourCustody: [] });
      expect(
        ownerAfterReload.contracts
          .find((contract) => contract.instanceId === roadsideInstanceId)
          ?.steps.find((step) => step.stepId === 'deliver-on-foot-after-exile'),
      ).toMatchObject({
        doneByYou: true,
        findingTextKey: 'contract.ci.m1.man-by-road.01.result.man-by-road.exile-delivery',
      });
      const replay = await contractCommand(reloadedApp, ownerSession, {
        commandId: deliveryCommandId,
        expectedRevision: rev(5),
        type: 'STEP',
        stepId: 'deliver-on-foot-after-exile',
      });
      expect(replay).toEqual(delivery);
      const replayedRescue = await database
        .selectFrom('ordinary_contracts')
        .select(['wallet_q', 'state'])
        .where('world_id', '=', worldId)
        .where('instance_id', '=', roadsideInstanceId)
        .executeTakeFirstOrThrow();
      expect(replayedRescue.wallet_q).toBe(paidRescue.wallet_q);
      expect(
        readOrdinaryContractState(roadside, replayedRescue.state, roadside.definitionId).revision,
      ).toBe(rev(6));

      const foreignRescue = (await getBoard(reloadedApp, otherSession)).contracts.find(
        (contract) => contract.instanceId === roadsideInstanceId,
      )!;
      expect(foreignRescue.state).toBe('COMPLETED');
      expect(foreignRescue.yourCustody).toEqual([]);
      expect(foreignRescue.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
    },
  );
});
