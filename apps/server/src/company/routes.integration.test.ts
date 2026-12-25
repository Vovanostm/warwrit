import { createHash, randomUUID } from 'node:crypto';

import {
  COMPANY_CATALOGUE,
  COMPANY_CATALOGUE_VERSION,
  RETIRED_PERK_IDS,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  FIRST_HUNT_INSTANCE_ID,
  FIRST_HUNT_ISSUER_LOCATION,
  FIRST_HUNT_PROOF_DEFINITION_ID,
  FIRST_HUNT_PROOF_ID,
  FIRST_HUNT_REWARD_Q,
  initialSkillProgress,
  campaignTick,
  moneyQ,
  projectCompanyEconomy,
  projectCompanyLifecycle,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState, OpeningEvidence } from '@warwrit/game-core';
import type {
  CompanyOpeningOptionsResponseDto,
  CompanySummaryDto,
  CreateCompanyPayloadDto,
  CreateCompanyRequestDto,
} from '@warwrit/protocol';
import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import { afterAll, describe, expect, it } from 'vitest';

import { createCompanyCombatAggregateFixture, createCompanyStateFixture } from '@warwrit/testkit';
import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { aggregateAt, contractFixture } from '../contracts/contract.fixture.js';
import { ensureFirstHuntGenesisInTransaction } from '../contracts/first-hunt-runtime.js';
import { createDatabase } from '../db/database.js';
import { createOpeningAggregate } from './opening.js';
import { loadCompanyAggregate } from './repository.js';
import { projectPayroll } from './payroll-view.js';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const apps: ReturnType<typeof buildApp>[] = [];
const seeds = contractFixture();

function ended(state: CompanyCombatAggregateState): CompanyCombatAggregateState {
  const { lifecycle } = state.economy;
  return readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      lifecycle: { ...lifecycle, company: { ...lifecycle.company!, runStatus: 'GAME_OVER' } },
    },
  });
}

/** One signed-in account per company, using only the routes a player reaches. */
function player(app: ReturnType<typeof buildApp>, accountId = randomUUID()) {
  const sessionToken = randomUUID();
  const headers = {
    cookie: `warwrit_session=${sessionToken}`,
    origin: 'http://127.0.0.1:3107',
  };
  const post = (url: string, payload: object) =>
    app.inject({ method: 'POST', url, headers, payload });
  return {
    accountId,
    sessionToken,
    post,
    company: async () => (await app.inject({ method: 'GET', url: '/company', headers })).json(),
    options: () => post('/company/opening-options', {}),
  };
}

function createRequest(
  { opening }: CompanyOpeningOptionsResponseDto,
  name: string,
): CreateCompanyRequestDto {
  return {
    schemaVersion: 1,
    commandId: randomUUID(),
    type: 'CreateCompany',
    payload: {
      originId: opening.origin.id,
      cultureId: opening.culture.id,
      homelandId: opening.homeland.id,
      familyStoryId: opening.familyStory.id,
      leaderInput: { birthName: 'Alda', ...opening.leaderDefaults },
      candidateSetId: opening.candidateSetId,
      selectedCandidateIds: [opening.candidates[0]!.characterId],
      name,
      bannerId: opening.bannerId,
    },
  };
}

async function setPayrollWorldTick(worldId: string, companyId: string) {
  if (!database) throw new Error('company test database missing');
  const previous = await database
    .transaction()
    .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId));
  if (!previous) throw new Error('company snapshot missing before payroll advance');
  await database
    .updateTable('world_campaign_clocks')
    .set({ epoch_ms: String(Date.now()), starting_tick: '2000' })
    .where('world_id', '=', worldId)
    .executeTakeFirstOrThrow();
  return previous;
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await seeds.database?.destroy();
  await database?.destroy();
});

describe('authenticated company read (PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'returns only the authenticated account company projection and an empty view otherwise',
    async () => {
      if (database === undefined || connectionString === undefined)
        throw new Error('company test database missing');

      const accountId = randomUUID();
      const foreignAccountId = randomUUID();
      const sessionToken = randomUUID();
      const foreignSessionToken = randomUUID();
      const worldId = randomUUID();
      const companyId = randomUUID();
      const fixture = createCompanyStateFixture();
      const state = {
        ...fixture,
        economy: {
          ...fixture.economy,
          finance: {
            ...fixture.economy.finance,
            claims: [
              {
                claimId: 'read-payroll-claim',
                membershipId: 'service-worker-0',
                poolId: 'local',
                rateVersion: 'rate-worker-0',
                dueAt: campaignTick('999'),
                fromTick: campaignTick('998'),
                toTick: campaignTick('999'),
                dailyWageMilli: '13',
                maintenanceId: null,
                earned: [
                  {
                    fromTick: campaignTick('998'),
                    toTick: campaignTick('999'),
                    dailyWageMilli: '13',
                    maintenanceId: null,
                  },
                ],
                paidQ: moneyQ('5'),
                reportedQ: moneyQ('13'),
                reportedCoveredQ: moneyQ('3'),
              },
            ],
            reservations: [
              {
                reservationId: 'read-payroll-hold',
                walletId: 'purse',
                claimId: 'read-payroll-claim',
                amountQ: moneyQ('2'),
                purpose: 'PENDING_CONFIRMATION' as const,
              },
            ],
          },
        },
      };
      const storedState = JSON.parse(
        JSON.stringify(state)
          .replaceAll('"world"', JSON.stringify(worldId))
          .replaceAll('"a-company"', JSON.stringify(companyId)),
      ) as typeof state;
      const lifecycle = storedState.economy.lifecycle;
      const issuer = `company-read-test-${accountId}`;
      const appConfig = loadServerConfig({
        DATABASE_URL: connectionString,
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
        OIDC_CLIENT_SECRET: 'local-only-secret',
        OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
        HOST: '127.0.0.1',
        PORT: '3107',
      });
      const createdApp = buildApp({
        identity: { config: appConfig.identity!, database },
        company: { database, worldId },
      });
      apps.push(createdApp);

      try {
        await database
          .insertInto('identity_accounts')
          .values([
            { id: accountId, issuer, subject: 'owner' },
            { id: foreignAccountId, issuer, subject: 'unowned' },
          ])
          .execute();
        await database
          .insertInto('identity_sessions')
          .values([
            {
              token_digest: createHash('sha256').update(sessionToken).digest(),
              account_id: accountId,
              expires_at: new Date(Date.now() + 60_000),
            },
            {
              token_digest: createHash('sha256').update(foreignSessionToken).digest(),
              account_id: foreignAccountId,
              expires_at: new Date(Date.now() + 60_000),
            },
          ])
          .execute();
        await database
          .insertInto('company_snapshots')
          .values({
            world_id: worldId,
            company_id: companyId,
            schema_version: COMPANY_SCHEMA_VERSION,
            ruleset_id: COMPANY_RULESET_ID,
            catalogue_version: COMPANY_CATALOGUE_VERSION,
            command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
            public_revision: lifecycle.knowledge.revision,
            canonical_revision: lifecycle.revision,
            state: storedState,
          })
          .execute();
        await database
          .insertInto('company_account_owners')
          .values({ world_id: worldId, company_id: companyId, account_id: accountId })
          .execute();

        const anonymous = await createdApp.inject({ method: 'GET', url: '/company' });
        expect(anonymous.statusCode).toBe(401);

        const ownerRead = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers: { cookie: `warwrit_session=${sessionToken}` },
        });
        expect(ownerRead.statusCode).toBe(200);
        const view = projectCompanyLifecycle(lifecycle, companyId);
        if (view === null) throw new Error('fixture company projection missing');
        const publicPerks = COMPANY_CATALOGUE.perks
          .filter(
            (perk) =>
              !['medicine', 'scholarship'].includes(perk.skillId) && !RETIRED_PERK_IDS.has(perk.id),
          )
          .map(({ id, skillId, milestone, effect, condition }) => ({
            perkId: id,
            skillId,
            milestone,
            effect,
            ...(condition && { condition }),
          }));
        expect(ownerRead.json()).toEqual({
          schemaVersion: 1,
          company: {
            perkCatalogue: publicPerks,
            companyId: view.companyId,
            revision: view.revision,
            companyPresentation: view.companyPresentation,
            leaderId: view.leaderId,
            founderId: lifecycle.company?.founderId,
            runStatus: view.runStatus,
            fieldPartyCapacity: { current: 4, next: { leadershipLevel: 50, capacity: 5 } },
            characters: view.characters.map((character) => ({
              characterId: character.characterId,
              name: character.name,
              sex: lifecycle.knowledge.characters.find(
                (entry) => entry.identity.characterId === character.characterId,
              )?.identity.sex,
              nicknameTextKey: character.nicknameTextKey,
              perkIds: character.perkIds,
              ...(character.characterId !== 'a-provider' && {
                perkChoices: publicPerks.filter(
                  (p) => p.skillId === 'leadership' && p.milestone === 25,
                ),
              }),
              skills: Object.entries(character.skills).map(([skillId, level]) => ({
                skillId,
                level,
              })),
              knownStatus: character.knownStatus,
              inFieldParty: ['a-leader', 'a-worker-0', 'a-worker-1'].includes(
                character.characterId,
              ),
              canJoinFieldParty: character.characterId === 'a-provider',
              fieldPartyFull: false,
            })),
          },
          holdings: expect.objectContaining({ cashQ: expect.stringMatching(/^[0-9]+$/u) }),
        });
        const loaded = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId));
        if (!loaded) throw new Error('stored company missing');
        const observed = projectCompanyEconomy(loaded.economy, companyId)!;
        const response = ownerRead.json();
        expect(response.holdings.payroll).toEqual({
          atTick: observed.finance.atTick,
          publicRevision: response.company.revision,
          agreedDailyWageMilli: '2',
          pools: observed.finance.wallets,
          services: observed.finance.services.map(
            ({ membershipId, poolId, currentAgreedRateMilli, materialSupportOnly }) => ({
              membershipId,
              poolId,
              currentAgreedRateMilli,
              materialSupportOnly,
            }),
          ),
          claims: [
            {
              claimId: 'read-payroll-claim',
              membershipId: 'service-worker-0',
              poolId: 'local',
              payee: { kind: 'CHARACTER', id: 'a-worker-0' },
              dueAt: '999',
              estimatedQ: '13',
              cashPaidQ: '5',
              currentMaintenanceQ: '3',
              pendingQ: '2',
              unsecuredQ: '3',
            },
          ],
          owedQ: '5',
          dueQ: '5',
          payableQ: '3',
          duePayableQ: '3',
        });
        expect({ owedQ: response.holdings.wagesOwedQ, dueQ: response.holdings.wagesDueQ }).toEqual({
          owedQ: '5',
          dueQ: '5',
        });
        expect(loaded).toEqual(storedState);
        expect(JSON.stringify(response)).not.toContain('finance');

        const otherAccountRead = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers: { cookie: `warwrit_session=${foreignSessionToken}` },
        });
        expect(otherAccountRead.statusCode).toBe(200);
        expect(otherAccountRead.json()).toEqual({ schemaVersion: 1, company: null });

        // Same bodies, with skill changes after the last character observation.
        const changedSkills = {
          ...lifecycle,
          characters: lifecycle.characters.map((character) => {
            const id = character.identity.characterId;
            const observed = lifecycle.knowledge.characters.find(
              (entry) => entry.identity.characterId === id,
            );
            const skills = { ...observed?.skills };
            if (id === 'a-leader')
              skills['leadership'] = initialSkillProgress(75, 'leader-practice');
            if (id === 'a-worker-0') skills['blades'] = initialSkillProgress(4, 'local-practice');
            if (id === 'a-provider') skills['blades'] = initialSkillProgress(5, 'other-practice');
            return { ...character, skills };
          }),
        };
        await database
          .updateTable('company_snapshots')
          .set({
            state: {
              ...storedState,
              economy: { ...storedState.economy, lifecycle: changedSkills },
            },
          })
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .executeTakeFirstOrThrow();
        const reread = () =>
          createdApp.inject({
            method: 'GET',
            url: '/company',
            headers: { cookie: `warwrit_session=${sessionToken}` },
          });
        // Before a lawful current-tick observation, the private threshold crossing stays hidden.
        const beforeObservation = await reread();
        expect(beforeObservation.statusCode).toBe(200);
        expect(beforeObservation.json().company.fieldPartyCapacity).toEqual(
          response.company.fieldPartyCapacity,
        );
        await database
          .updateTable('world_campaign_clocks')
          .set({ epoch_ms: String(Date.now()), starting_tick: lifecycle.campaignTick })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const afterPractice = await reread();
        expect(afterPractice.statusCode).toBe(200);
        const skillView = afterPractice.json().company;
        expect(skillView.revision).not.toBe(response.company.revision);
        expect(skillView.fieldPartyCapacity).toEqual({ current: 6 });
        expect(skillView.characters).toContainEqual(
          expect.objectContaining({
            characterId: 'a-worker-0',
            skills: expect.arrayContaining([{ skillId: 'blades', level: 4 }]),
          }),
        );
        expect(skillView.characters).toContainEqual(
          expect.objectContaining({
            characterId: 'a-provider',
            skills: response.company.characters.find(
              (entry: { characterId: string }) => entry.characterId === 'a-provider',
            ).skills,
          }),
        );
        expect(afterPractice.body).not.toMatch(
          /milliXp|carryDenominator|local-practice|other-practice|leader-practice/u,
        );
        expect((await reread()).json().company).toEqual(skillView);

        // An heir leads by their own skill, though the company still knows the old captain.
        const { state: beforeHeir } = await database
          .selectFrom('company_snapshots')
          .select('state')
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .executeTakeFirstOrThrow();
        const underCaptain = beforeHeir as unknown as typeof storedState;
        const { lifecycle: led } = underCaptain.economy;
        await database
          .updateTable('company_snapshots')
          .set({
            state: {
              ...underCaptain,
              economy: {
                ...underCaptain.economy,
                lifecycle: { ...led, company: { ...led.company!, currentLeaderId: 'a-worker-0' } },
              },
            },
          })
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .executeTakeFirstOrThrow();
        const underHeir = (await reread()).json().company;
        expect(underHeir.leaderId).toBe('a-worker-0');
        expect(underHeir.fieldPartyCapacity).toEqual({
          current: 4,
          next: { leadershipLevel: 50, capacity: 5 },
        });
      } finally {
        await database.transaction().execute(async (transaction) => {
          await transaction
            .deleteFrom('company_account_owners')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId)
            .execute();
          await transaction
            .deleteFrom('company_receipts')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId)
            .execute();
          await transaction
            .deleteFrom('company_audit_events')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId)
            .execute();
          await transaction
            .deleteFrom('company_snapshots')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId)
            .execute();
          await transaction
            .deleteFrom('identity_sessions')
            .where('account_id', 'in', [accountId, foreignAccountId])
            .execute();
          await transaction
            .deleteFrom('identity_accounts')
            .where('id', 'in', [accountId, foreignAccountId])
            .execute();
        });
      }
    },
  );

  it.skipIf(database === undefined)(
    'issues one account option and atomically creates, replays and reloads its company',
    async () => {
      if (database === undefined || connectionString === undefined)
        throw new Error('company test database missing');

      const accountId = randomUUID();
      const sessionToken = randomUUID();
      const foreignAccountId = randomUUID();
      const foreignSessionToken = randomUUID();
      const issuer = `company-create-test-${accountId}`;
      const worldId = randomUUID();
      const appConfig = loadServerConfig({
        DATABASE_URL: connectionString,
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
        OIDC_CLIENT_SECRET: 'local-only-secret',
        OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
        HOST: '127.0.0.1',
        PORT: '3107',
      });
      const createdApp = buildApp({
        identity: { config: appConfig.identity!, database },
        company: { database, worldId },
      });
      apps.push(createdApp);
      let companyId: string | undefined;
      let candidateSetId: string | undefined;
      let commandId: string | undefined;

      try {
        await database
          .insertInto('identity_accounts')
          .values([
            { id: accountId, issuer, subject: 'owner' },
            { id: foreignAccountId, issuer, subject: 'foreign' },
          ])
          .execute();
        await database
          .insertInto('identity_sessions')
          .values([
            {
              token_digest: createHash('sha256').update(sessionToken).digest(),
              account_id: accountId,
              expires_at: new Date(Date.now() + 60_000),
            },
            {
              token_digest: createHash('sha256').update(foreignSessionToken).digest(),
              account_id: foreignAccountId,
              expires_at: new Date(Date.now() + 60_000),
            },
          ])
          .execute();
        const headers = {
          cookie: `warwrit_session=${sessionToken}`,
          origin: 'http://127.0.0.1:3107',
        };
        expect(
          await database
            .selectFrom('world_campaign_clocks')
            .select('world_id')
            .where('world_id', '=', worldId)
            .executeTakeFirst(),
        ).toBeUndefined();
        const options = await createdApp.inject({
          method: 'POST',
          url: '/company/opening-options',
          headers,
          payload: {},
        });
        expect(options.statusCode).toBe(200);
        expect(
          await database
            .selectFrom('world_campaign_clocks')
            .select('world_id')
            .where('world_id', '=', worldId)
            .executeTakeFirst(),
        ).toEqual({ world_id: worldId });
        const opening = options.json().opening as {
          candidateSetId: string;
          companyId: string;
          origin: { id: string };
          culture: { id: string };
          homeland: { id: string };
          familyStory: { id: string };
          bannerId: string;
          leaderDefaults: Omit<CreateCompanyPayloadDto['leaderInput'], 'birthName'>;
          candidates: readonly {
            characterId: string;
            name: string;
            sex: string;
            templateId: string;
            appearance?: string;
          }[];
        };
        companyId = opening.companyId;
        candidateSetId = opening.candidateSetId;
        expect(opening.candidates.length).toBe(3);
        expect(
          opening.candidates.map(({ templateId, appearance }) => [templateId, appearance]),
        ).toEqual([
          ['front', 'W01S'],
          ['reach', 'W04F'],
          ['support', 'W15'],
        ]);
        const repeatedOpening = (
          await createdApp.inject({
            method: 'POST',
            url: '/company/opening-options',
            headers,
            payload: {},
          })
        ).json().opening;
        expect(repeatedOpening.candidateSetId).toBe(candidateSetId);
        expect(repeatedOpening.candidates).toEqual(opening.candidates);

        const evidenceRow = await database
          .selectFrom('company_opening_options')
          .select('evidence')
          .where('world_id', '=', worldId)
          .where('account_id', '=', accountId)
          .where('id', '=', candidateSetId)
          .executeTakeFirstOrThrow();
        const evidence = evidenceRow.evidence as OpeningEvidence;
        const initial = createOpeningAggregate(evidence, []);
        await database
          .insertInto('company_snapshots')
          .values({
            world_id: worldId,
            company_id: companyId,
            schema_version: COMPANY_SCHEMA_VERSION,
            ruleset_id: COMPANY_RULESET_ID,
            catalogue_version: COMPANY_CATALOGUE_VERSION,
            command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
            public_revision: initial.economy.lifecycle.knowledge.revision,
            canonical_revision: initial.economy.lifecycle.revision,
            state: initial,
          })
          .execute();
        commandId = `company-create-${accountId}`;
        await database
          .insertInto('company_receipts')
          .values({
            world_id: worldId,
            company_id: companyId,
            receipt_id: `rollback-${accountId}`,
            command_id: commandId,
            source_key: null,
            request_key: 'rollback-sentinel',
            response: { sentinel: true },
            resulting_revision: '0',
          })
          .execute();

        const payload: CreateCompanyPayloadDto = {
          originId: opening.origin.id,
          cultureId: opening.culture.id,
          homelandId: opening.homeland.id,
          familyStoryId: opening.familyStory.id,
          leaderInput: { birthName: 'Alda', ...opening.leaderDefaults },
          candidateSetId,
          selectedCandidateIds: [opening.candidates[0]!.characterId],
          name: 'The Gray Company',
          bannerId: opening.bannerId,
        };
        const requestBody: CreateCompanyRequestDto = {
          schemaVersion: 1,
          commandId,
          type: 'CreateCompany',
          payload,
        };
        const invalidCommandId = `${commandId}-invalid`;
        const rejected = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers,
          payload: {
            ...requestBody,
            commandId: invalidCommandId,
            payload: { ...payload, selectedCandidateIds: [] },
          },
        });
        expect(rejected.statusCode).toBe(409);
        expect(rejected.json()).toEqual({
          commandId: invalidCommandId,
          ok: false,
          publicRevision: '0',
          code: 'INVALID_COMMAND',
        });
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(initial);
          expect(
            await transaction
              .selectFrom('company_account_owners')
              .select('account_id')
              .where('world_id', '=', worldId)
              .where('account_id', '=', accountId)
              .executeTakeFirst(),
          ).toBeUndefined();
          expect(
            await transaction
              .selectFrom('company_receipts')
              .select('command_id')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .where('command_id', '=', invalidCommandId)
              .executeTakeFirst(),
          ).toBeUndefined();
          expect(
            (
              await transaction
                .selectFrom('company_opening_options')
                .select('consumed_at')
                .where('world_id', '=', worldId)
                .where('account_id', '=', accountId)
                .where('id', '=', candidateSetId!)
                .executeTakeFirstOrThrow()
            ).consumed_at,
          ).toBeNull();
        });
        const failed = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers,
          payload: requestBody,
        });
        expect(failed.statusCode, failed.body).toBe(500);
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(initial);
          expect(
            await transaction
              .selectFrom('company_account_owners')
              .selectAll()
              .where('world_id', '=', worldId)
              .where('account_id', '=', accountId)
              .executeTakeFirst(),
          ).toBeUndefined();
          expect(
            (
              await transaction
                .selectFrom('company_opening_options')
                .select('consumed_at')
                .where('world_id', '=', worldId)
                .where('account_id', '=', accountId)
                .where('id', '=', candidateSetId!)
                .executeTakeFirstOrThrow()
            ).consumed_at,
          ).toBeNull();
          expect(
            await transaction
              .selectFrom('company_audit_events')
              .select('sequence')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .executeTakeFirst(),
          ).toBeUndefined();
        });
        await database
          .deleteFrom('company_receipts')
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .where('receipt_id', '=', `rollback-${accountId}`)
          .execute();

        const failingDatabase = new Proxy(database, {
          get(target, property) {
            if (property === 'transaction') {
              return () => {
                const transaction = target.transaction();
                return {
                  execute: (callback: Parameters<typeof transaction.execute>[0]) =>
                    transaction.execute(async (connection) => {
                      await callback(connection);
                      throw new Error('injected failure before transaction commit');
                    }),
                };
              };
            }
            const value = Reflect.get(target, property, target) as unknown;
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
        const preCommitFailureApp = buildApp({
          identity: { config: appConfig.identity!, database: failingDatabase },
          company: { database: failingDatabase, worldId },
        });
        apps.push(preCommitFailureApp);
        const preCommitFailed = await preCommitFailureApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers,
          payload: requestBody,
        });
        expect(preCommitFailed.statusCode, preCommitFailed.body).toBe(500);
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(initial);
          expect(
            await transaction
              .selectFrom('company_account_owners')
              .select('account_id')
              .where('world_id', '=', worldId)
              .where('account_id', '=', accountId)
              .executeTakeFirst(),
          ).toBeUndefined();
          expect(
            await transaction
              .selectFrom('company_receipts')
              .select('receipt_id')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .where('command_id', '=', commandId!)
              .executeTakeFirst(),
          ).toBeUndefined();
          expect(
            await transaction
              .selectFrom('company_audit_events')
              .select('sequence')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .executeTakeFirst(),
          ).toBeUndefined();
          const option = await transaction
            .selectFrom('company_opening_options')
            .select('consumed_at')
            .where('world_id', '=', worldId)
            .where('account_id', '=', accountId)
            .where('id', '=', candidateSetId!)
            .executeTakeFirstOrThrow();
          expect(option.consumed_at).toBeNull();
        });

        const created = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers,
          payload: requestBody,
        });
        expect(created.statusCode, created.body).toBe(201);
        expect(created.json()).toMatchObject({ commandId, ok: true });
        const replay = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers,
          payload: requestBody,
        });
        expect(replay.statusCode).toBe(200);
        expect(replay.json()).toEqual(created.json());

        const ownerRead = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers: { cookie: `warwrit_session=${sessionToken}` },
        });
        expect(ownerRead.statusCode).toBe(200);
        expect(ownerRead.json().holdings.items).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ definitionId: 'ration', inPartySupply: true }),
            expect.objectContaining({ definitionId: 'sword', inPartySupply: false }),
          ]),
        );
        const ownerCompany = ownerRead.json().company as {
          revision: string;
          companyPresentation: { name: string; bannerId: string } | null;
          leaderId: string | null;
          runStatus: string;
          characters: readonly {
            characterId: string;
            name: string;
            knownStatus: string;
            perkIds: readonly string[];
            appearance?: string;
          }[];
        };
        expect(ownerCompany).toMatchObject({ companyId, runStatus: 'ACTIVE' });
        expect(ownerCompany.companyPresentation).toEqual({
          name: 'The Gray Company',
          bannerId: opening.bannerId,
        });
        expect(ownerCompany.leaderId).toBeTruthy();
        expect(ownerCompany.characters).toHaveLength(2);
        expect(ownerCompany.characters.map((character) => character.name)).toEqual(
          expect.arrayContaining(['Alda', opening.candidates[0]!.name]),
        );
        expect(
          ownerCompany.characters.find(
            (character) => character.characterId === opening.candidates[0]!.characterId,
          )?.appearance,
        ).toBe(opening.candidates[0]!.appearance);
        expect(
          ownerCompany.characters.every((character) => character.knownStatus === 'AVAILABLE'),
        ).toBe(true);
        expect(
          ownerCompany.characters.some((character) =>
            opening.candidates
              .slice(1)
              .some((candidate) => candidate.characterId === character.characterId),
          ),
        ).toBe(false);

        // Give the already-observed leader a real catalogue milestone so this
        // route-level test exercises a valid ChoosePerk instead of bypassing
        // domain preconditions with a placeholder command.
        await database.transaction().execute(async (transaction) => {
          const stored = await loadCompanyAggregate(transaction, worldId, companyId!);
          if (!stored) throw new Error('created company snapshot missing');
          const lifecycle = stored.economy.lifecycle;
          const characterId = ownerCompany.leaderId!;
          const progress = initialSkillProgress(25, `perk-test-${accountId}`);
          const polearms = initialSkillProgress(10, `spear-test-${accountId}`);
          const characters = lifecycle.characters.map((character) =>
            character.identity.characterId === characterId
              ? { ...character, skills: { ...character.skills, leadership: progress, polearms } }
              : character,
          );
          const knownCharacters = lifecycle.knowledge.characters.map((character) =>
            character.identity.characterId === characterId
              ? { ...character, skills: { ...character.skills, leadership: progress, polearms } }
              : character,
          );
          const next = readCompanyCombatAggregateState({
            ...stored,
            economy: {
              ...stored.economy,
              lifecycle: {
                ...lifecycle,
                characters,
                knowledge: { ...lifecycle.knowledge, characters: knownCharacters },
              },
            },
          });
          await transaction
            .updateTable('company_snapshots')
            .set({ state: next })
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .executeTakeFirstOrThrow();
        });

        const commandHeaders = {
          ...headers,
          [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId!,
        };
        const malformedPerk = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: {
            schemaVersion: 2,
            commandId: `malformed-${accountId}`,
            expectedPublicRevision: ownerCompany.revision,
            type: 'ChoosePerk',
            payload: {
              characterId: ownerCompany.leaderId!,
              perkId: 'leadership-25-a',
              milestone: 25,
              privileged: true,
            },
          },
        });
        expect(malformedPerk.statusCode).toBe(400);

        for (const payload of [
          { itemId: 'ration', quantity: 0, fromContainerId: 'supply', toContainerId: 'pack' },
          { itemId: 'ration', quantity: 1.5, fromContainerId: 'supply', toContainerId: 'pack' },
          {
            itemId: 'ration',
            quantity: 1,
            fromContainerId: 'supply',
            toContainerId: 'pack',
            splitItemId: 'injected',
          },
          {
            itemId: 'ration',
            quantity: 1,
            fromContainerId: 'supply',
            toContainerId: 'pack',
            accessEvidenceId: 'injected',
          },
        ]) {
          const invalidTransfer = await createdApp.inject({
            method: 'POST',
            url: '/company/commands',
            headers: commandHeaders,
            payload: {
              schemaVersion: 2,
              commandId: `invalid-transfer-${accountId}`,
              expectedPublicRevision: ownerCompany.revision,
              type: 'TransferItem',
              payload,
            },
          });
          expect(invalidTransfer.statusCode).toBe(400);
          expect(invalidTransfer.json()).toMatchObject({ code: 'INVALID_COMMAND' });
        }

        for (const payload of [
          {},
          { itemId: 'coat', repairUnits: 2 },
          { itemId: 'coat', materialsContainerId: 'wagon' },
          { itemId: 'coat', serviceReceiptId: 'paid' },
        ]) {
          const invalidRepair = await createdApp.inject({
            method: 'POST',
            url: '/company/commands',
            headers: commandHeaders,
            payload: {
              schemaVersion: 2,
              commandId: `invalid-repair-${accountId}`,
              expectedPublicRevision: ownerCompany.revision,
              type: 'RepairItem',
              payload,
            },
          });
          expect(invalidRepair.statusCode).toBe(400);
          expect(invalidRepair.json()).toMatchObject({ code: 'INVALID_COMMAND' });
        }

        const malformedPayroll = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: { ...headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId! },
          payload: {
            schemaVersion: 2,
            commandId: `malformed-payroll-${accountId}`,
            expectedPublicRevision: ownerCompany.revision,
            type: 'PayClaims',
            payload: { poolId: 'local', amountQ: '0', claimIds: [], mode: 'DEFAULT' },
          },
        });
        expect(malformedPayroll.statusCode).toBe(400);

        const foreignCommand = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: {
            cookie: `warwrit_session=${foreignSessionToken}`,
            origin: 'http://127.0.0.1:3107',
            [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId!,
          },
          payload: {
            schemaVersion: 2,
            commandId: `foreign-${accountId}`,
            expectedPublicRevision: ownerCompany.revision,
            type: 'RenameCompany',
            payload: { name: 'Foreign takeover', bannerId: opening.bannerId },
          },
        });
        expect(foreignCommand.statusCode).toBe(403);
        expect(foreignCommand.json()).toMatchObject({ code: 'NOT_AUTHORIZED' });
        const foreignPayroll = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: {
            cookie: `warwrit_session=${foreignSessionToken}`,
            origin: 'http://127.0.0.1:3107',
            [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId!,
          },
          payload: {
            schemaVersion: 2,
            commandId: `foreign-payroll-${accountId}`,
            expectedPublicRevision: ownerCompany.revision,
            type: 'PayClaims',
            payload: { poolId: 'local', amountQ: '1', claimIds: [], mode: 'DEFAULT' },
          },
        });
        expect(foreignPayroll.statusCode).toBe(403);
        expect(foreignPayroll.json()).toMatchObject({ code: 'NOT_AUTHORIZED' });
        expect(
          await database
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .where('command_id', '=', `foreign-${accountId}`)
            .executeTakeFirst(),
        ).toBeUndefined();
        const perkCommand = {
          schemaVersion: 2,
          commandId: `perk-${accountId}`,
          expectedPublicRevision: ownerCompany.revision,
          type: 'ChoosePerk',
          payload: {
            characterId: ownerCompany.leaderId!,
            perkId: 'leadership-25-a',
            milestone: 25,
          },
        };
        const selectedPerk = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: perkCommand,
        });
        expect(selectedPerk.statusCode, selectedPerk.body).toBe(200);
        const perkRevision = (BigInt(ownerCompany.revision) + 1n).toString();
        expect(selectedPerk.json()).toMatchObject({ ok: true, publicRevision: perkRevision });
        const perkRead = await createdApp.inject({ method: 'GET', url: '/company', headers });
        expect(perkRead.json().company.characters).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              characterId: ownerCompany.leaderId,
              perkIds: ['leadership-25-a'],
            }),
          ]),
        );
        const perkReplay = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: perkCommand,
        });
        expect(perkReplay.statusCode).toBe(200);
        expect(perkReplay.json()).toEqual(selectedPerk.json());

        const afterChoice = perkRead.json().company as CompanySummaryDto;
        expect(afterChoice.perkCatalogue).toHaveLength(51);
        const offers = afterChoice.characters.find(
          (c) => c.characterId === afterChoice.leaderId,
        )!.perkChoices!;
        expect(offers.filter((p) => p.skillId === 'polearms').map((p) => p.perkId)).toEqual([
          'v4-polearms-5-reach-thrust',
          'v4-polearms-5-accuracy',
          'v2-polearms-10-b',
        ]);
        expect(offers.some((p) => p.skillId === 'leadership')).toBe(false);
        const early = {
          ...perkCommand,
          commandId: `spear-${accountId}`,
          expectedPublicRevision: perkRevision,
          payload: {
            characterId: ownerCompany.leaderId!,
            perkId: 'v2-polearms-10-b',
            milestone: 10,
          },
        };
        const submitEarly = () =>
          createdApp.inject({
            method: 'POST',
            url: '/company/commands',
            headers: commandHeaders,
            payload: early,
          });
        const picked = await submitEarly();
        expect(picked.statusCode, picked.body).toBe(200);
        expect((await submitEarly()).json()).toEqual(picked.json());
        const refreshed = (
          await createdApp.inject({ method: 'GET', url: '/company', headers })
        ).json().company as CompanySummaryDto;
        const trained = refreshed.characters.find((c) => c.characterId === refreshed.leaderId)!;
        expect(trained.perkIds).toEqual(['leadership-25-a', 'v2-polearms-10-b']);
        expect(
          trained.perkChoices?.filter((p) => p.skillId === 'polearms').map((p) => p.milestone),
        ).toEqual([5, 5]);
        const renameCommand = {
          schemaVersion: 2,
          commandId: `rename-${accountId}`,
          expectedPublicRevision: refreshed.revision,
          type: 'RenameCompany',
          payload: { name: 'The Ashen Company', bannerId: opening.bannerId },
        };
        const renamed = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: renameCommand,
        });
        expect(renamed.statusCode, renamed.body).toBe(200);
        const renamedRevision = (BigInt(refreshed.revision) + 1n).toString();
        expect(renamed.json()).toMatchObject({ ok: true, publicRevision: renamedRevision });
        expect(
          (await createdApp.inject({ method: 'GET', url: '/company', headers })).json().company,
        ).toMatchObject({
          revision: renamedRevision,
          companyPresentation: { name: 'The Ashen Company', bannerId: opening.bannerId },
        });
        const renameReplay = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: renameCommand,
        });
        expect(renameReplay.statusCode).toBe(200);
        expect(renameReplay.json()).toEqual(renamed.json());

        const commandCollision = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: {
            ...renameCommand,
            payload: { name: 'Changed request', bannerId: opening.bannerId },
          },
        });
        expect(commandCollision.statusCode).toBe(409);
        expect(commandCollision.json()).toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
        const stale = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: {
            ...renameCommand,
            commandId: `stale-${accountId}`,
            payload: { name: 'Stale Company', bannerId: opening.bannerId },
          },
        });
        expect(stale.statusCode).toBe(409);
        expect(stale.json()).toMatchObject({
          code: 'STALE_REVISION',
          publicRevision: renamedRevision,
        });
        const invalidAssignment = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: {
            schemaVersion: 2,
            commandId: `unsupported-${accountId}`,
            expectedPublicRevision: renamedRevision,
            type: 'SetAssignment',
            payload: {},
          },
        });
        expect(invalidAssignment.statusCode).toBe(400);
        expect(invalidAssignment.json()).toMatchObject({ code: 'INVALID_COMMAND' });
        const unsupported = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: {
            schemaVersion: 2,
            commandId: `unsupported-action-${accountId}`,
            expectedPublicRevision: renamedRevision,
            type: 'ReturnToService',
            payload: { characterId: 'a-member' },
          },
        });
        expect(unsupported.statusCode).toBe(409);
        expect(unsupported.json()).toMatchObject({ code: 'UNSUPPORTED_ACTION' });

        const concurrentRevision = renamedRevision;
        const concurrent = await Promise.all(
          ['One', 'Two'].map((suffix) =>
            createdApp.inject({
              method: 'POST',
              url: '/company/commands',
              headers: commandHeaders,
              payload: {
                schemaVersion: 2,
                commandId: `concurrent-${suffix}-${accountId}`,
                expectedPublicRevision: concurrentRevision,
                type: 'RenameCompany',
                payload: { name: `Concurrent ${suffix}`, bannerId: opening.bannerId },
              },
            }),
          ),
        );
        expect(concurrent.map((response) => response.statusCode).toSorted()).toEqual([200, 409]);
        expect(
          concurrent
            .map((response) => response.json())
            .find((body) => body.code === 'STALE_REVISION'),
        ).toBeDefined();
        const postConcurrentRevision = (BigInt(concurrentRevision) + 1n).toString();

        const rollbackBefore = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId!));
        if (!rollbackBefore) throw new Error('company snapshot missing before rollback check');
        const failingCommandDatabase = new Proxy(database, {
          get(target, property) {
            if (property === 'transaction') {
              return () => {
                const transaction = target.transaction();
                return {
                  execute: (callback: Parameters<typeof transaction.execute>[0]) =>
                    transaction.execute(async (connection) => {
                      await callback(connection);
                      throw new Error('injected failure before transaction commit');
                    }),
                };
              };
            }
            const value = Reflect.get(target, property, target) as unknown;
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
        const failingCommandApp = buildApp({
          identity: { config: appConfig.identity!, database: failingCommandDatabase },
          company: { database: failingCommandDatabase, worldId },
        });
        apps.push(failingCommandApp);
        const rollbackCommand = {
          schemaVersion: 2,
          commandId: `rollback-rename-${accountId}`,
          expectedPublicRevision: postConcurrentRevision,
          type: 'RenameCompany',
          payload: { name: 'Must Roll Back', bannerId: opening.bannerId },
        };
        const rolledBack = await failingCommandApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders,
          payload: rollbackCommand,
        });
        expect(rolledBack.statusCode).toBe(500);
        const rollbackAfter = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId!));
        expect(rollbackAfter).toEqual(rollbackBefore);
        expect(
          await database
            .selectFrom('company_receipts')
            .select('command_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .where('command_id', '=', rollbackCommand.commandId)
            .executeTakeFirst(),
        ).toBeUndefined();

        const readbackDatabase = createDatabase(connectionString);
        try {
          await readbackDatabase.transaction().execute(async (transaction) => {
            const stored = await loadCompanyAggregate(transaction, worldId, companyId!);
            expect(stored?.economy.lifecycle.company?.companyId).toBe(companyId);
            expect(stored?.economy.lifecycle.company?.name).toMatch(/^Concurrent (One|Two)$/);
            expect(
              stored?.economy.lifecycle.characters.find(
                (character) => character.identity.characterId === ownerCompany.leaderId,
              )?.perks,
            ).toContain('leadership-25-a');
            expect(
              stored?.economy.lifecycle.characters.some(
                (character) =>
                  character.identity.characterId === stored.economy.lifecycle.company?.founderId,
              ),
            ).toBe(true);
            expect(
              await transaction
                .selectFrom('company_account_owners')
                .select('account_id')
                .where('world_id', '=', worldId)
                .where('account_id', '=', accountId)
                .executeTakeFirst(),
            ).toEqual({ account_id: accountId });
            expect(
              (
                await transaction
                  .selectFrom('company_opening_options')
                  .select('consumed_command_id')
                  .where('world_id', '=', worldId)
                  .where('account_id', '=', accountId)
                  .where('id', '=', candidateSetId!)
                  .executeTakeFirstOrThrow()
              ).consumed_command_id,
            ).toBe(commandId);
            expect(
              await transaction
                .selectFrom('company_receipts')
                .select('response')
                .where('world_id', '=', worldId)
                .where('company_id', '=', companyId!)
                .where('command_id', '=', commandId!)
                .executeTakeFirst(),
            ).toEqual({ response: created.json() });
          });
        } finally {
          await readbackDatabase.destroy();
        }
        const summary = await createdApp.inject({ method: 'GET', url: '/company', headers });
        expect(summary.statusCode).toBe(200);
        expect(summary.json().company.companyId).toBe(companyId);

        // Replace only this already-created integration company's state with the
        // canonical service fixture. Its opening evidence, owner and purse remain
        // the actual values produced by the route above.
        const payrollSeed = createCompanyStateFixture();
        const payrollSeedState = JSON.parse(
          JSON.stringify(payrollSeed)
            .replaceAll('"world"', JSON.stringify(worldId))
            .replaceAll('"a-company"', JSON.stringify(companyId))
            .replaceAll('"a-party"', JSON.stringify(evidence.partyId))
            .replaceAll('"purse"', JSON.stringify(`${evidence.id}:company-purse`)),
        ) as typeof payrollSeed;
        const payrollParty = payrollSeedState.economy.lifecycle.parties.find(
          (party) => party.partyId === evidence.partyId,
        );
        if (!payrollParty || payrollParty.location.kind !== 'AT')
          throw new Error('payroll fixture party is not at a settlement');
        const stalePurseLocation = {
          kind: 'AT' as const,
          siteId: 'previous-village',
          areaId: 'previous-yard',
        };
        const purseWalletId = `${evidence.id}:company-purse`;
        const payrollState = {
          ...payrollSeedState,
          economy: {
            ...payrollSeedState.economy,
            finance: {
              ...payrollSeedState.economy.finance,
              wallets: payrollSeedState.economy.finance.wallets.map((wallet) =>
                wallet.walletId === purseWalletId
                  ? { ...wallet, location: stalePurseLocation }
                  : wallet,
              ),
            },
          },
        };
        await database.transaction().execute(async (transaction) => {
          await transaction
            .deleteFrom('company_receipts')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          await transaction
            .deleteFrom('company_audit_events')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          await transaction
            .updateTable('company_snapshots')
            .set({
              state: payrollState,
              public_revision: payrollState.economy.lifecycle.knowledge.revision,
              canonical_revision: payrollState.economy.lifecycle.revision,
            })
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .executeTakeFirstOrThrow();
        });

        // Observe at the fixture's current tick before testing future time.
        await database
          .updateTable('world_campaign_clocks')
          .set({
            epoch_ms: String(Date.now()),
            starting_tick: payrollState.economy.lifecycle.campaignTick,
          })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        // A later healthy FIELD read must disclose new wages without a
        // test-only domain advance or an unrelated order.
        const beforeAccrualRead = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers,
        });
        expect(beforeAccrualRead.statusCode).toBe(200);
        const accrued = await setPayrollWorldTick(worldId, companyId!);
        const payrollRead = await createdApp.inject({ method: 'GET', url: '/company', headers });
        expect(payrollRead.statusCode).toBe(200);
        expect(payrollRead.json().holdings.payroll.atTick).toBe('2000');
        const projectedLocalPool = payrollRead
          .json()
          .holdings.payroll.pools.find((pool: { poolId: string }) => pool.poolId === 'local');
        expect(projectedLocalPool?.location).toEqual(payrollParty.location);
        expect(BigInt(payrollRead.json().holdings.payroll.duePayableQ)).toBeGreaterThanOrEqual(4n);
        const observedAccrued = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId!));
        if (!observedAccrued) throw new Error('company snapshot missing after payroll read');
        expect(
          observedAccrued.economy.finance.wallets.find(
            (wallet) => wallet.walletId === purseWalletId,
          )?.location,
        ).toEqual(stalePurseLocation);
        const projectedAccruedEconomy = {
          ...observedAccrued.economy,
          finance: {
            ...observedAccrued.economy.finance,
            wallets: payrollSeedState.economy.finance.wallets,
          },
        };
        expect(payrollRead.json().holdings.payroll).toEqual(
          projectPayroll(projectedAccruedEconomy, companyId!),
        );
        expect(observedAccrued.economy.finance.wallets).toEqual(accrued.economy.finance.wallets);
        const paidMembers = observedAccrued.economy.lifecycle.memberships.filter((member) =>
          member.characterId.startsWith('a-worker-'),
        );
        expect(paidMembers.length).toBeGreaterThanOrEqual(2);
        for (const member of paidMembers) {
          expect(
            observedAccrued.economy.finance.accounts.find(
              (account) => account.membershipId === member.membershipId,
            )?.confirmedAt,
          ).toBe('2000');
          expect(
            payrollRead
              .json()
              .holdings.payroll.claims.some(
                (claim: { membershipId: string; unsecuredQ: string }) =>
                  claim.membershipId === member.membershipId && BigInt(claim.unsecuredQ) > 0n,
              ),
          ).toBe(true);
        }
        const stablePayrollRead = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers,
        });
        expect(stablePayrollRead.json()).toEqual(payrollRead.json());
        expect(
          await database
            .transaction()
            .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId!)),
        ).toEqual(observedAccrued);

        const payrollHeaders = {
          ...headers,
          [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId!,
        };
        const payrollCommand = {
          schemaVersion: 2,
          commandId: `payroll-${accountId}`,
          expectedPublicRevision: observedAccrued.economy.lifecycle.knowledge.revision,
          type: 'PayClaims',
          payload: {
            poolId: 'local',
            amountQ: '2',
            claimIds: [],
            mode: 'TARGETED',
            payeeId: 'a-worker-0',
          },
        };
        const refusedRequest = {
          ...payrollCommand,
          commandId: `payroll-poor-${accountId}`,
          payload: { ...payrollCommand.payload, amountQ: '999999' },
        };
        const beforeRefusal = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId!));
        if (!beforeRefusal) throw new Error('company snapshot missing before payroll refusal');
        const refusal = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: payrollHeaders,
          payload: refusedRequest,
        });
        expect(refusal.statusCode).toBe(409);
        expect(refusal.json()).toMatchObject({
          ok: false,
          publicRevision: beforeRefusal.economy.lifecycle.knowledge.revision,
          code: 'INSUFFICIENT_FUNDS',
        });
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(
            beforeRefusal,
          );
          expect(
            await transaction
              .selectFrom('company_receipts')
              .select('command_id')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .where('command_id', '=', refusedRequest.commandId)
              .executeTakeFirst(),
          ).toBeUndefined();
        });
        const afterRefusalReadback = await createdApp.inject({
          method: 'GET',
          url: '/company',
          headers,
        });
        expect(afterRefusalReadback.json().company.revision).toBe(
          beforeRefusal.economy.lifecycle.knowledge.revision,
        );

        const failingPayrollDatabase = new Proxy(database, {
          get(target, property) {
            if (property === 'transaction') {
              return () => {
                const transaction = target.transaction();
                return {
                  execute: (callback: Parameters<typeof transaction.execute>[0]) =>
                    transaction.execute(async (connection) => {
                      await callback(connection);
                      throw new Error('injected payroll persistence failure');
                    }),
                };
              };
            }
            const value = Reflect.get(target, property, target) as unknown;
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
        const failingPayrollApp = buildApp({
          identity: { config: appConfig.identity!, database: failingPayrollDatabase },
          company: { database: failingPayrollDatabase, worldId },
        });
        apps.push(failingPayrollApp);
        const payrollAuditBeforeFailure = await database
          .selectFrom('company_audit_events')
          .select(['event_id', 'event'])
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId!)
          .execute();
        const rollbackPayroll = {
          ...payrollCommand,
          commandId: `rollback-payroll-${accountId}`,
        };
        const payrollRollback = await failingPayrollApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: payrollHeaders,
          payload: rollbackPayroll,
        });
        expect(payrollRollback.statusCode).toBe(500);
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(
            beforeRefusal,
          );
          expect(
            await transaction
              .selectFrom('company_receipts')
              .select('command_id')
              .where('world_id', '=', worldId)
              .where('company_id', '=', companyId!)
              .where('command_id', '=', rollbackPayroll.commandId)
              .executeTakeFirst(),
          ).toBeUndefined();
          const payrollAudit = await transaction
            .selectFrom('company_audit_events')
            .select(['event_id', 'event'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          expect(payrollAudit).toEqual(payrollAuditBeforeFailure);
        });

        const firstPayrollSubmissions = await Promise.all(
          [0, 1].map(() =>
            createdApp.inject({
              method: 'POST',
              url: '/company/commands',
              headers: payrollHeaders,
              payload: payrollCommand,
            }),
          ),
        );
        expect(firstPayrollSubmissions.map((response) => response.statusCode)).toEqual([200, 200]);
        const paid = firstPayrollSubmissions[0]!;
        expect(firstPayrollSubmissions[1]!.json()).toEqual(paid.json());
        expect(paid.json()).toMatchObject({ commandId: payrollCommand.commandId, ok: true });
        const storedPayment = await database.transaction().execute(async (transaction) => {
          const stored = await loadCompanyAggregate(transaction, worldId, companyId!);
          if (!stored) throw new Error('company snapshot missing after payroll payment');
          const receipt = await transaction
            .selectFrom('company_receipts')
            .select(['response', 'resulting_revision'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .where('command_id', '=', payrollCommand.commandId)
            .executeTakeFirstOrThrow();
          const audit = await transaction
            .selectFrom('company_audit_events')
            .select(['event_id', 'event'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          return { stored, receipt, audit };
        });
        expect(storedPayment.stored.economy.finance.wallets).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              walletId: purseWalletId,
              cashQ: '98',
              location: payrollParty.location,
            }),
            expect.objectContaining({ walletId: 'wallet-worker-0', cashQ: '2' }),
          ]),
        );
        expect(storedPayment.receipt).toMatchObject({
          response: paid.json(),
          resulting_revision: storedPayment.stored.economy.lifecycle.revision,
        });
        expect(storedPayment.audit).toContainEqual(
          expect.objectContaining({
            event: expect.objectContaining({
              type: 'CompanyPayrollPaid',
              commandId: payrollCommand.commandId,
              amountQ: '2',
            }),
          }),
        );
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(
            storedPayment.stored,
          );
          const audit = await transaction
            .selectFrom('company_audit_events')
            .select(['event_id', 'event'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          expect(audit).toEqual(storedPayment.audit);
        });
        const paymentReplay = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: payrollHeaders,
          payload: payrollCommand,
        });
        expect(paymentReplay.statusCode).toBe(200);
        expect(paymentReplay.json()).toEqual(paid.json());
        const conflictingPayroll = {
          ...payrollCommand,
          payload: { ...payrollCommand.payload, amountQ: '1' },
        };
        const conflict = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: payrollHeaders,
          payload: conflictingPayroll,
        });
        expect(conflict.statusCode).toBe(409);
        expect(conflict.json()).toMatchObject({
          commandId: payrollCommand.commandId,
          code: 'IDEMPOTENCY_CONFLICT',
        });

        const concurrentPayroll = {
          ...payrollCommand,
          commandId: `payroll-race-${accountId}`,
          expectedPublicRevision: storedPayment.stored.economy.lifecycle.knowledge.revision,
          payload: { ...payrollCommand.payload, payeeId: 'a-worker-1' },
        };
        const concurrentConflict = {
          ...concurrentPayroll,
          payload: { ...concurrentPayroll.payload, amountQ: '1' },
        };
        const concurrentCommands = [concurrentPayroll, concurrentConflict];
        const concurrentSubmissions = await Promise.all(
          concurrentCommands.map((payload) =>
            createdApp.inject({
              method: 'POST',
              url: '/company/commands',
              headers: payrollHeaders,
              payload,
            }),
          ),
        );
        expect(concurrentSubmissions.map((response) => response.statusCode).toSorted()).toEqual([
          200, 409,
        ]);
        const winnerIndex = concurrentSubmissions.findIndex(
          (response) => response.statusCode === 200,
        );
        const winningPayrollCommand = concurrentCommands[winnerIndex]!;
        const racePaid = concurrentSubmissions[winnerIndex]!;
        expect(racePaid.json()).toMatchObject({
          commandId: winningPayrollCommand.commandId,
          ok: true,
        });
        expect(concurrentSubmissions[1 - winnerIndex]!.json()).toMatchObject({
          commandId: concurrentPayroll.commandId,
          code: 'IDEMPOTENCY_CONFLICT',
        });
        const postRacePayment = await database.transaction().execute(async (transaction) => {
          const stored = await loadCompanyAggregate(transaction, worldId, companyId!);
          if (!stored) throw new Error('company snapshot missing after concurrent payroll payment');
          const receipt = await transaction
            .selectFrom('company_receipts')
            .select(['response', 'resulting_revision'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .where('command_id', '=', concurrentPayroll.commandId)
            .executeTakeFirstOrThrow();
          const beforePayroll = projectPayroll(storedPayment.stored.economy, companyId!);
          const afterPayroll = projectPayroll(stored.economy, companyId!);
          const unpaidBefore =
            beforePayroll?.claims
              .filter((claim) => claim.payee.id === 'a-worker-1')
              .reduce((sum, claim) => sum + BigInt(claim.unsecuredQ), 0n) ?? 0n;
          const unpaidAfter =
            afterPayroll?.claims
              .filter((claim) => claim.payee.id === 'a-worker-1')
              .reduce((sum, claim) => sum + BigInt(claim.unsecuredQ), 0n) ?? 0n;
          expect(unpaidBefore - unpaidAfter).toBe(BigInt(winningPayrollCommand.payload.amountQ));
          const audit = await transaction
            .selectFrom('company_audit_events')
            .select(['event_id', 'event'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          return { stored, receipt, audit };
        });
        const raceAmountQ = BigInt(winningPayrollCommand.payload.amountQ);
        expect(postRacePayment.stored.economy.finance.wallets).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              walletId: `${evidence.id}:company-purse`,
              cashQ: (98n - raceAmountQ).toString(),
            }),
            expect.objectContaining({
              walletId: 'wallet-worker-0',
              cashQ: '2',
            }),
            expect.objectContaining({
              walletId: 'wallet-worker-1',
              cashQ: raceAmountQ.toString(),
            }),
          ]),
        );
        expect(postRacePayment.receipt).toMatchObject({
          response: racePaid.json(),
          resulting_revision: postRacePayment.stored.economy.lifecycle.revision,
        });
        const racePaidEvents = postRacePayment.audit.filter(
          (row) =>
            typeof row.event === 'object' &&
            row.event !== null &&
            'type' in row.event &&
            row.event.type === 'CompanyPayrollPaid' &&
            'commandId' in row.event &&
            row.event.commandId === winningPayrollCommand.commandId,
        );
        expect(racePaidEvents).toHaveLength(1);
        expect(postRacePayment.audit).toContainEqual(
          expect.objectContaining({
            event: expect.objectContaining({
              type: 'CompanyPayrollPaid',
              commandId: winningPayrollCommand.commandId,
              amountQ: winningPayrollCommand.payload.amountQ,
            }),
          }),
        );
        const exactRaceReplays = await Promise.all(
          [0, 1].map(() =>
            createdApp.inject({
              method: 'POST',
              url: '/company/commands',
              headers: payrollHeaders,
              payload: winningPayrollCommand,
            }),
          ),
        );
        expect(exactRaceReplays.map((response) => response.statusCode)).toEqual([200, 200]);
        expect(exactRaceReplays[0]!.json()).toEqual(racePaid.json());
        expect(exactRaceReplays[1]!.json()).toEqual(racePaid.json());
        await database.transaction().execute(async (transaction) => {
          expect(await loadCompanyAggregate(transaction, worldId, companyId!)).toEqual(
            postRacePayment.stored,
          );
          const audit = await transaction
            .selectFrom('company_audit_events')
            .select(['event_id', 'event'])
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .execute();
          expect(audit).toEqual(postRacePayment.audit);
        });

        const remoteLocation = { kind: 'AT' as const, siteId: 'remote', areaId: 'road' };
        const moved = {
          ...postRacePayment.stored,
          economy: {
            ...postRacePayment.stored.economy,
            lifecycle: {
              ...postRacePayment.stored.economy.lifecycle,
              parties: postRacePayment.stored.economy.lifecycle.parties.map((party) =>
                party.partyId === evidence.partyId ? { ...party, location: remoteLocation } : party,
              ),
              characters: postRacePayment.stored.economy.lifecycle.characters.map((character) =>
                character.presence.fieldPartyId === evidence.partyId
                  ? { ...character, presence: { ...character.presence, location: remoteLocation } }
                  : character,
              ),
            },
          },
        };
        await database.transaction().execute(async (transaction) => {
          await transaction
            .updateTable('company_snapshots')
            .set({ state: moved })
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyId!)
            .executeTakeFirstOrThrow();
          await transaction
            .updateTable('world_campaign_clocks')
            .set({ epoch_ms: String(Date.now()), starting_tick: '3000' })
            .where('world_id', '=', worldId)
            .executeTakeFirstOrThrow();
        });
        const historicalReplay = await createdApp.inject({
          method: 'POST',
          url: '/company/commands',
          headers: payrollHeaders,
          payload: payrollCommand,
        });
        expect(historicalReplay.statusCode).toBe(200);
        expect(historicalReplay.json()).toEqual(paid.json());
      } finally {
        if (companyId !== undefined) {
          const cleanupCompanyId = companyId;
          await database.transaction().execute(async (transaction) => {
            await transaction
              .deleteFrom('company_account_owners')
              .where('world_id', '=', worldId)
              .where('company_id', '=', cleanupCompanyId)
              .execute();
            await transaction
              .deleteFrom('company_receipts')
              .where('world_id', '=', worldId)
              .where('company_id', '=', cleanupCompanyId)
              .execute();
            await transaction
              .deleteFrom('company_audit_events')
              .where('world_id', '=', worldId)
              .where('company_id', '=', cleanupCompanyId)
              .execute();
            await transaction
              .deleteFrom('company_snapshots')
              .where('world_id', '=', worldId)
              .where('company_id', '=', cleanupCompanyId)
              .execute();
          });
        }
        await database
          .deleteFrom('company_opening_options')
          .where('world_id', '=', worldId)
          .where('account_id', '=', accountId)
          .execute();
        await database
          .deleteFrom('identity_sessions')
          .where('account_id', 'in', [accountId, foreignAccountId])
          .execute();
        await database
          .deleteFrom('identity_accounts')
          .where('id', 'in', [accountId, foreignAccountId])
          .execute();
        await database
          .deleteFrom('world_campaign_clocks')
          .where('world_id', '=', worldId)
          .execute();
        expect(
          await database
            .selectFrom('world_campaign_clocks')
            .select('world_id')
            .where('world_id', '=', worldId)
            .executeTakeFirst(),
        ).toBeUndefined();
        expect(
          await database
            .selectFrom('identity_accounts')
            .select('id')
            .where('id', '=', accountId)
            .executeTakeFirst(),
        ).toBeUndefined();
        if (candidateSetId !== undefined) {
          expect(
            await database
              .selectFrom('company_opening_options')
              .select('id')
              .where('world_id', '=', worldId)
              .where('account_id', '=', accountId)
              .where('id', '=', candidateSetId)
              .executeTakeFirst(),
          ).toBeUndefined();
        }
        if (companyId !== undefined) {
          await database.transaction().execute(async (transaction) => {
            expect(
              await transaction
                .selectFrom('company_snapshots')
                .select('company_id')
                .where('world_id', '=', worldId)
                .where('company_id', '=', companyId!)
                .executeTakeFirst(),
            ).toBeUndefined();
            expect(
              await transaction
                .selectFrom('company_account_owners')
                .select('company_id')
                .where('world_id', '=', worldId)
                .where('company_id', '=', companyId!)
                .executeTakeFirst(),
            ).toBeUndefined();
            expect(
              await transaction
                .selectFrom('company_receipts')
                .select('company_id')
                .where('world_id', '=', worldId)
                .where('company_id', '=', companyId!)
                .executeTakeFirst(),
            ).toBeUndefined();
            expect(
              await transaction
                .selectFrom('company_audit_events')
                .select('company_id')
                .where('world_id', '=', worldId)
                .where('company_id', '=', companyId!)
                .executeTakeFirst(),
            ).toBeUndefined();
          });
        }
      }
    },
  );

  it.skipIf(database === undefined)(
    'founds exactly one new company after a finished run and keeps the old record',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const worldId = randomUUID();
      const endedCompanyId = randomUUID();
      const app = seeds.createApp(worldId);
      apps.push(app);
      const owner = player(app);
      const foreign = player(app);
      const state = aggregateAt(worldId, endedCompanyId, FIRST_HUNT_ISSUER_LOCATION, {
        prefix: 'ended',
        cashQ: '777000000',
      });
      await seeds.seedCompany({
        ...owner,
        worldId,
        companyId: endedCompanyId,
        issuer: `refound-${owner.accountId}`,
        state,
        startClock: true,
      });
      await database
        .insertInto('identity_accounts')
        .values({
          id: foreign.accountId,
          issuer: `refound-${foreign.accountId}`,
          subject: 'foreign',
        })
        .execute();
      await database
        .insertInto('identity_sessions')
        .values({
          token_digest: createHash('sha256').update(foreign.sessionToken).digest(),
          account_id: foreign.accountId,
          expires_at: new Date(Date.now() + 60_000),
        })
        .execute();

      const active = await owner.options();
      expect(active.statusCode, active.body).toBe(409);

      const saved = () =>
        Promise.all([
          database
            .selectFrom('company_snapshots')
            .selectAll()
            .where('world_id', '=', worldId)
            .where('company_id', '=', endedCompanyId)
            .execute(),
          database
            .selectFrom('company_receipts')
            .selectAll()
            .where('world_id', '=', worldId)
            .where('company_id', '=', endedCompanyId)
            .orderBy('receipt_id')
            .execute(),
          database
            .selectFrom('company_audit_events')
            .selectAll()
            .where('world_id', '=', worldId)
            .where('company_id', '=', endedCompanyId)
            .orderBy('sequence')
            .execute(),
        ]);
      await database
        .updateTable('company_snapshots')
        .set({ state: ended(state) })
        .where('world_id', '=', worldId)
        .where('company_id', '=', endedCompanyId)
        .executeTakeFirstOrThrow();
      await database
        .insertInto('company_receipts')
        .values({
          world_id: worldId,
          company_id: endedCompanyId,
          receipt_id: 'old-receipt',
          command_id: 'old-command',
          source_key: null,
          request_key: 'old-request',
          response: { ok: true },
          resulting_revision: state.economy.lifecycle.revision,
        })
        .execute();
      await database
        .insertInto('company_audit_events')
        .values({
          world_id: worldId,
          company_id: endedCompanyId,
          revision: state.economy.lifecycle.revision,
          event_id: 'old-event',
          event: { type: 'CompanyEnded' },
        })
        .execute();
      expect((await owner.company()).company).toMatchObject({
        companyId: endedCompanyId,
        runStatus: 'GAME_OVER',
      });
      const record = await saved();

      const options = await owner.options();
      expect(options.statusCode, options.body).toBe(200);
      const first = createRequest(options.json(), 'Second Company');
      const second = { ...first, commandId: randomUUID() };
      const stolen = await foreign.post('/company/commands', first);
      expect(stolen.statusCode).toBe(409);
      expect(stolen.json()).toMatchObject({ ok: false, code: 'INVALID_COMMAND' });

      const attempts = await Promise.all(
        [first, second].map((request) => owner.post('/company/commands', request)),
      );
      expect(attempts.map(({ statusCode }) => statusCode).toSorted()).toEqual([201, 409]);
      const winner = attempts.findIndex(({ statusCode }) => statusCode === 201);
      expect(attempts[1 - winner]!.json()).toMatchObject({ ok: false, code: 'NOT_AUTHORIZED' });
      const retried = await owner.post('/company/commands', [first, second][winner]!);
      expect(retried.statusCode, retried.body).toBe(200);
      expect(retried.json()).toEqual(attempts[winner]!.json());

      const newCompanyId = options.json().opening.companyId as string;
      expect(newCompanyId).not.toBe(endedCompanyId);
      expect(
        await database
          .selectFrom('company_account_owners')
          .select(['account_id', 'company_id'])
          .where('world_id', '=', worldId)
          .execute(),
      ).toEqual([{ account_id: owner.accountId, company_id: newCompanyId }]);
      expect(
        (
          await database
            .selectFrom('company_snapshots')
            .select('company_id')
            .where('world_id', '=', worldId)
            .execute()
        )
          .map(({ company_id }) => company_id)
          .toSorted(),
      ).toEqual([endedCompanyId, newCompanyId].toSorted());
      expect(await saved()).toEqual(record);
      expect(
        await database
          .selectFrom('company_opening_options')
          .select(['account_id', 'company_id'])
          .where('world_id', '=', worldId)
          .where('consumed_at', 'is not', null)
          .execute(),
      ).toEqual([{ account_id: owner.accountId, company_id: newCompanyId }]);

      // A first company of another account is the reference for ordinary starting terms.
      expect(await foreign.company()).toEqual({ schemaVersion: 1, company: null });
      const foreignOptions = await foreign.options();
      expect(foreignOptions.body).not.toContain(endedCompanyId);
      expect(foreignOptions.body).not.toContain(newCompanyId);
      const foreignCreated = await foreign.post(
        '/company/commands',
        createRequest(foreignOptions.json(), 'Second Company'),
      );
      expect(foreignCreated.statusCode, foreignCreated.body).toBe(201);
      const refounded = await owner.company();
      const reference = await foreign.company();
      const terms = ({ company, holdings }: typeof refounded) => ({
        runStatus: company.runStatus,
        // Each offer draws its own companions, and rolls their skill levels.
        people: company.characters
          .map((entry: CompanySummaryDto['characters'][number]) => [
            entry.characterId === company.leaderId,
            entry.knownStatus,
            entry.skills?.map(({ skillId }) => skillId),
          ])
          .toSorted(),
        cashQ: holdings.cashQ,
        wagesOwedQ: holdings.wagesOwedQ,
        items: holdings.items
          .map((entry: { definitionId: string; quantity: number }) => [
            entry.definitionId,
            entry.quantity,
          ])
          .toSorted(),
      });
      expect(refounded.company).toMatchObject({ companyId: newCompanyId, runStatus: 'ACTIVE' });
      expect(terms(refounded)).toEqual(terms(reference));
      const root = await database
        .transaction()
        .execute((transaction) => loadCompanyAggregate(transaction, worldId, newCompanyId));
      expect(BigInt(root!.economy.lifecycle.campaignTick)).toBeGreaterThanOrEqual(
        BigInt(state.economy.lifecycle.campaignTick),
      );
      expect(JSON.stringify(root)).not.toMatch(new RegExp(`${endedCompanyId}|ended-`, 'u'));
      expect((await owner.options()).statusCode).toBe(409);
    },
  );

  it.skipIf(database === undefined)(
    'refuses a new company while a battle still holds the finished one',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const { begun, f } = createCompanyCombatAggregateFixture();
      // The frozen binding names its own world and company, so this case keeps those IDs.
      const { worldId, companyId } = f.root.lifecycle;
      const app = seeds.createApp(worldId);
      apps.push(app);
      const owner = player(app);
      const state = ended(begun.next);
      expect(state.encounter.active).not.toBeNull();
      await seeds.seedCompany({
        ...owner,
        worldId,
        companyId,
        issuer: `refound-${owner.accountId}`,
        state,
        startClock: true,
      });
      const refused = await owner.options();
      expect(refused.statusCode, refused.body).toBe(409);
    },
  );

  it.skipIf(database === undefined)(
    'pays the surviving hunt partner once after the fallen partner founds again',
    async () => {
      if (database === undefined) throw new Error('company test database missing');
      const worldId = randomUUID();
      const app = seeds.createApp(worldId);
      apps.push(app);
      const survivor = { ...player(app), companyId: randomUUID() };
      const fallen = { ...player(app), companyId: randomUUID() };
      const foreign = { ...player(app), companyId: randomUUID() };
      const encounterId = randomUUID();
      const sourceId = `encounter:${encounterId}:terminal`;
      const at = (companyId: string, prefix: string) =>
        aggregateAt(worldId, companyId, FIRST_HUNT_ISSUER_LOCATION, { prefix });
      const base = at(survivor.companyId, 'survivor');
      const physical = base.economy.physical!;
      const proof = {
        itemId: FIRST_HUNT_PROOF_ID,
        definitionId: FIRST_HUNT_PROOF_DEFINITION_ID,
        owner: { kind: 'COMPANY' as const, id: survivor.companyId },
        containerId: physical.containers[0]!.containerId,
        quantity: 1,
        currentCondition: 10000,
        maximumCondition: 10000,
        contentRevision: '0',
        provenance: { sourceId, parentItemId: null, ordinal: 0 },
        equipped: null,
        tombstone: null,
      };
      const carrying = readCompanyCombatAggregateState({
        ...base,
        economy: {
          ...base.economy,
          physical: {
            ...physical,
            items: [...physical.items, proof],
            knowledge: {
              ...physical.knowledge,
              itemSnapshots: [...physical.knowledge.itemSnapshots, proof],
            },
          },
        },
      });
      const fallenState = at(fallen.companyId, 'fallen');
      for (const [seed, state] of [
        [survivor, carrying],
        [fallen, fallenState],
        [foreign, at(foreign.companyId, 'foreign')],
      ] as const)
        await seeds.seedCompany({
          ...seed,
          worldId,
          issuer: `partner-${seed.accountId}`,
          state,
          startClock: true,
        });
      await database.transaction().execute(async (transaction) => {
        await ensureFirstHuntGenesisInTransaction(transaction, worldId);
        await transaction
          .updateTable('contract_instances')
          .set({ owner_company_id: survivor.companyId, helper_company_id: fallen.companyId })
          .where('world_id', '=', worldId)
          .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID)
          .executeTakeFirstOrThrow();
        await transaction
          .insertInto('encounters')
          .values({
            id: encounterId,
            world_id: worldId,
            schema_version: 2,
            setup: {},
            state: {},
            revision: 8,
            status: 'resolved',
            activation_id: null,
            activation_epoch: 0,
            deadline_at: new Date(),
          })
          .execute();
        await transaction
          .insertInto('encounter_commands')
          .values({
            encounter_id: encounterId,
            revision: 8,
            command_id: `partner-terminal-${worldId}`,
            account_id: null,
            source_kind: 'system_ai',
            body_digest: Buffer.alloc(32),
            command: {},
          })
          .execute();
        await transaction
          .insertInto('encounter_admissions')
          .values({
            encounter_id: encounterId,
            world_id: worldId,
            instance_id: FIRST_HUNT_INSTANCE_ID,
            binding_version: 2,
            binding: {
              worldId,
              version: 's02-encounter-binding-2',
              participants: [{ companyId: survivor.companyId }, { companyId: fallen.companyId }],
            },
            terminal_revision: 8,
            effects_source_id: `first-hunt-terminal:${encounterId}:8`,
            effects_applied_at: new Date(),
          })
          .execute();
        await transaction
          .insertInto('world_proof_claims')
          .values({
            world_id: worldId,
            item_id: FIRST_HUNT_PROOF_ID,
            source_id: sourceId,
            encounter_id: encounterId,
            terminal_revision: 8,
            ground_item: null,
            custodian_company_id: survivor.companyId,
            redeemed_company_id: null,
            redemption_receipt_id: null,
          })
          .execute();
      });
      const present = async (actor: Pick<ReturnType<typeof player>, 'post'>, commandId: string) => {
        const { revision } = await database
          .selectFrom('contract_instances')
          .select('revision')
          .where('world_id', '=', worldId)
          .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID)
          .executeTakeFirstOrThrow();
        return actor.post('/contracts/commands', {
          schemaVersion: 1,
          commandId,
          expectedPublicRevision: revision,
          type: 'PRESENT',
          payload: { instanceId: FIRST_HUNT_INSTANCE_ID },
        });
      };
      const issuerCash = async () =>
        BigInt(
          (
            await database
              .selectFrom('world_first_hunt_state')
              .select('wallet_q')
              .where('world_id', '=', worldId)
              .executeTakeFirstOrThrow()
          ).wallet_q,
        );
      const cash = async () => BigInt((await survivor.company()).holdings.cashQ);

      // A partner that is merely ownerless, but still in play, keeps the contract closed.
      await database
        .deleteFrom('company_account_owners')
        .where('world_id', '=', worldId)
        .where('company_id', '=', fallen.companyId)
        .execute();
      const ownerless = await present(survivor, randomUUID());
      expect(ownerless.statusCode).toBe(403);
      await database
        .insertInto('company_account_owners')
        .values({
          world_id: worldId,
          company_id: fallen.companyId,
          account_id: fallen.accountId,
        })
        .execute();

      await database
        .updateTable('company_snapshots')
        .set({ state: ended(fallenState) })
        .where('world_id', '=', worldId)
        .where('company_id', '=', fallen.companyId)
        .executeTakeFirstOrThrow();
      const options = await fallen.options();
      expect(options.statusCode, options.body).toBe(200);
      const founded = await fallen.post(
        '/company/commands',
        createRequest(options.json(), 'Second Company'),
      );
      expect(founded.statusCode, founded.body).toBe(201);

      const issuerBefore = await issuerCash();
      const cashBefore = await cash();
      for (const stranger of [foreign, fallen]) {
        const refused = await present(stranger, randomUUID());
        expect(refused.json()).toMatchObject({ ok: false });
      }
      expect(await issuerCash()).toBe(issuerBefore);

      const commandId = randomUUID();
      const paid = await present(survivor, commandId);
      expect(paid.statusCode, paid.body).toBe(200);
      const again = await present(survivor, randomUUID());
      expect(again.statusCode).toBe(409);
      expect(await issuerCash()).toBe(issuerBefore - BigInt(FIRST_HUNT_REWARD_Q));
      expect(await cash()).toBe(cashBefore + BigInt(FIRST_HUNT_REWARD_Q));
      expect(
        await database
          .selectFrom('contract_instances')
          .select(['owner_company_id', 'helper_company_id'])
          .where('world_id', '=', worldId)
          .where('instance_id', '=', FIRST_HUNT_INSTANCE_ID)
          .executeTakeFirstOrThrow(),
      ).toEqual({ owner_company_id: survivor.companyId, helper_company_id: fallen.companyId });
    },
  );
});
