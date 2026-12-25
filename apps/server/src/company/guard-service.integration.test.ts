import { createHash, randomUUID } from 'node:crypto';

import {
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  CONTINUOUS_WORLD_REGION,
  campaignTick,
  moneyQ,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState, LocationRef } from '@warwrit/game-core';
import { WORLD_EXPECTED_COMPANY_ID_HEADER, type CompanyReadResponseDto } from '@warwrit/protocol';
import { createCompanyStateFixture } from '@warwrit/testkit';
import { afterAll, describe, expect, it } from 'vitest';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';
import { executeContinuousMovement } from '../world/continuous-movement.js';
import { guardServiceOfferId } from './guard-service.js';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const apps: ReturnType<typeof buildApp>[] = [];
const guardLocation = {
  kind: 'AT' as const,
  siteId: 'kamenny-brod',
  areaId: 'kamenny-brod-market',
};
const foundingLocation = {
  kind: 'AT' as const,
  siteId: 'severny-dvor',
  areaId: 'severny-dvor-yard',
};

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await database?.destroy();
});

describe('local guard service (PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'authenticates the offer, atomically enters, covers elapsed intervals, amends, exits and replays exactly',
    async () => {
      if (!database || !connectionString) throw new Error('company test database missing');
      const worldId = randomUUID();
      const companyA = randomUUID();
      const companyB = randomUUID();
      const accountA = randomUUID();
      const accountB = randomUUID();
      const sessionA = randomUUID();
      const sessionB = randomUUID();
      const issuer = `guard-service-test-${randomUUID()}`;
      const stateA = serviceCompanyState(worldId, companyA, false, true);
      const openingB = randomUUID();
      const purseB = `${openingB}:company-purse`;
      const roadside = serviceCompanyState(
        worldId,
        companyB,
        true,
        false,
        {
          kind: 'TERRAIN',
          regionVersion: CONTINUOUS_WORLD_REGION.mapEdition,
          q: String(-64 * 65_536),
          r: '0',
        },
        purseB,
      );
      expect(
        stateA.economy.finance.accounts.find((account) => account.schedule === null)?.confirmedAt,
      ).toBe('500');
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
        company: { database, worldId },
      });
      apps.push(app);

      await database
        .insertInto('identity_accounts')
        .values([
          { id: accountA, issuer, subject: 'guard-owner-a' },
          { id: accountB, issuer, subject: 'guard-owner-b' },
        ])
        .execute();
      await database
        .insertInto('identity_sessions')
        .values([
          {
            token_digest: createHash('sha256').update(sessionA).digest(),
            account_id: accountA,
            expires_at: new Date(Date.now() + 60_000),
          },
          {
            token_digest: createHash('sha256').update(sessionB).digest(),
            account_id: accountB,
            expires_at: new Date(Date.now() + 60_000),
          },
        ])
        .execute();
      await database
        .insertInto('world_campaign_clocks')
        .values({
          world_id: worldId,
          epoch_ms: String(Date.now()),
          starting_tick: '1000',
          qa_offset_ms: '0',
        })
        .execute();
      for (const [companyId, accountId, state] of [
        [companyA, accountA, stateA],
        [companyB, accountB, roadside],
      ] as const) {
        const lifecycle = state.economy.lifecycle;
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
            state,
          })
          .execute();
        await database
          .insertInto('company_account_owners')
          .values({ world_id: worldId, company_id: companyId, account_id: accountId })
          .execute();
      }

      await database
        .insertInto('company_opening_options')
        .values({
          id: openingB,
          world_id: worldId,
          company_id: companyB,
          account_id: accountB,
          evidence: {
            id: openingB,
            worldId,
            companyId: companyB,
            partyId: roadside.economy.lifecycle.parties[0]!.partyId,
          },
          expires_at: new Date(Date.now() + 60_000),
          consumed_at: new Date(),
          consumed_command_id: randomUUID(),
          consumed_request_key: 'guard-payroll-fixture',
        })
        .execute();

      try {
        const wrongCompany = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: {
            cookie: `warwrit_session=${sessionB}`,
            [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyA,
          },
        });
        expect(wrongCompany.statusCode).toBe(409);
        expect(wrongCompany.json()).toEqual({ error: 'company scope changed' });
        expect(wrongCompany.body).not.toContain(companyA);

        const offerResponse = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionA, companyA),
        });
        expect(offerResponse.statusCode, offerResponse.body).toBe(200);
        const quote = offerResponse.json() as GuardServiceRead;
        expect(quote).toMatchObject({ local: true, providerName: 'Гордей Лапа' });
        expect(quote.offer?.beneficiaryIds).toContain('a-leader');
        expect(quote.offer?.beneficiaryIds).toContain('a-worker-0');
        const afterQuote = await readCompanyState(worldId, companyA);
        expect(
          afterQuote.economy.finance.accounts.find((account) => account.schedule === null)
            ?.confirmedAt,
        ).toBe('1000');

        const accept = {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: quote.publicRevision,
          type: 'AcceptSafeService',
          payload: {
            offerId: quote.offer!.offerId,
            beneficiaryIds: quote.offer!.beneficiaryIds,
            quoteRevision: quote.offer!.quoteRevision,
          },
        };
        const entry = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionA, companyA),
          payload: accept,
        });
        expect(entry.statusCode, entry.body).toBe(200);
        expect(entry.json()).toMatchObject({ commandId: accept.commandId, ok: true });
        const afterEntry = await readCompanyState(worldId, companyA);
        expect(afterEntry.economy.finance.maintenance).toContainEqual(
          expect.objectContaining({
            kind: 'SAFE_SERVICE',
            startedAt: '1000',
            endedAt: null,
            beneficiaryIds: quote.offer!.beneficiaryIds,
          }),
        );
        expect(walletCash(afterEntry, 'purse')).toBe(walletCash(stateA, 'purse'));

        const previousAmendmentQuoteResponse = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionA, companyA),
        });
        expect(previousAmendmentQuoteResponse.statusCode, previousAmendmentQuoteResponse.body).toBe(
          200,
        );
        const previousAmendmentQuote = previousAmendmentQuoteResponse.json() as GuardServiceRead;
        await database
          .updateTable('world_campaign_clocks')
          .set({ qa_offset_ms: '10800000' })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const exactRetry = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionA, companyA),
          payload: accept,
        });
        expect(exactRetry.statusCode).toBe(entry.statusCode);
        expect(exactRetry.json()).toEqual(entry.json());
        expect(
          await database
            .selectFrom('company_receipts')
            .select('receipt_id')
            .where('world_id', '=', worldId)
            .where('company_id', '=', companyA)
            .where('command_id', '=', accept.commandId)
            .execute(),
        ).toHaveLength(1);
        const staleAmendment = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionA, companyA),
          payload: {
            schemaVersion: 2,
            commandId: randomUUID(),
            expectedPublicRevision: previousAmendmentQuote.publicRevision,
            type: 'AmendSafeService',
            payload: {
              agreementId: previousAmendmentQuote.agreement!.agreementId,
              beneficiaryIds: previousAmendmentQuote.offer!.beneficiaryIds,
              quoteRevision: previousAmendmentQuote.offer!.quoteRevision,
            },
          },
        });
        expect(staleAmendment.statusCode).toBe(409);
        expect(staleAmendment.json()).toMatchObject({ ok: false, code: 'STALE_REVISION' });

        const amendmentQuoteResponse = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionA, companyA),
        });
        expect(amendmentQuoteResponse.statusCode, amendmentQuoteResponse.body).toBe(200);
        const amendmentQuote = amendmentQuoteResponse.json() as GuardServiceRead;
        expect(amendmentQuote.agreement?.agreementId).toBeTruthy();
        const amendment = {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: amendmentQuote.publicRevision,
          type: 'AmendSafeService',
          payload: {
            agreementId: amendmentQuote.agreement!.agreementId,
            beneficiaryIds: amendmentQuote.offer!.beneficiaryIds,
            quoteRevision: amendmentQuote.offer!.quoteRevision,
          },
        };
        const amended = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionA, companyA),
          payload: amendment,
        });
        expect(amended.statusCode, amended.body).toBe(200);
        expect(amended.json()).toMatchObject({ commandId: amendment.commandId, ok: true });

        const afterAmendment = await readCompanyState(worldId, companyA);
        const covered = afterAmendment.economy.finance.maintenanceReceipts.filter(
          (receipt) => receipt.fulfillment === 'CURRENT_FOOD_LODGING_WAGE',
        );
        expect(covered.length).toBeGreaterThan(0);
        expect(
          covered.every((receipt) => receipt.fromTick === '1000' && receipt.toTick === '1500'),
        ).toBe(true);
        expect(
          afterAmendment.economy.finance.claims
            .filter((claim) => claim.maintenanceId !== null)
            .some((claim) => BigInt(claim.reportedCoveredQ) > 0n),
        ).toBe(true);
        expect(walletCash(afterAmendment, 'purse')).toBe(walletCash(stateA, 'purse'));
        const activeAfterAmendment = afterAmendment.economy.finance.maintenance.find(
          (mode) => mode.kind === 'SAFE_SERVICE' && mode.endedAt === null,
        )!;
        expect(
          afterAmendment.economy.finance.maintenance.find(
            (mode) => mode.agreementId === amendmentQuote.agreement!.agreementId,
          ),
        ).toMatchObject({ endedAt: '1500', knownEndedAt: '1500' });
        expect(activeAfterAmendment.startedAt).toBe('1500');

        await database
          .updateTable('world_campaign_clocks')
          .set({ qa_offset_ms: '21600000' })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const exitQuoteResponse = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionA, companyA),
        });
        expect(exitQuoteResponse.statusCode, exitQuoteResponse.body).toBe(200);
        const exitQuote = exitQuoteResponse.json() as GuardServiceRead;
        const exit = {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: exitQuote.publicRevision,
          type: 'EndSafeService',
          payload: { agreementId: exitQuote.agreement!.agreementId },
        };
        const ended = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionA, companyA),
          payload: exit,
        });
        expect(ended.statusCode, ended.body).toBe(200);
        expect(ended.json()).toMatchObject({ commandId: exit.commandId, ok: true });
        const afterExit = await readCompanyState(worldId, companyA);
        expect(
          afterExit.economy.finance.maintenance.find(
            (mode) => mode.agreementId === exit.payload.agreementId,
          ),
        ).toMatchObject({ endedAt: '2000', knownEndedAt: '2000' });
        expect(
          afterExit.economy.finance.maintenanceReceipts.some(
            (receipt) => receipt.fromTick === '1500' && receipt.toTick === '2000',
          ),
        ).toBe(true);
        expect(
          new Set(
            afterExit.economy.finance.maintenanceReceipts.map(
              (receipt) => `${receipt.fromTick}-${receipt.toTick}`,
            ),
          ),
        ).toEqual(new Set(['1000-1500', '1500-2000']));
        expect(walletCash(afterExit, 'purse')).toBe(walletCash(stateA, 'purse'));

        const remoteStatus = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionB, companyB),
        });
        expect(remoteStatus.statusCode, remoteStatus.body).toBe(200);
        expect(remoteStatus.json()).toEqual({
          publicRevision: roadside.economy.lifecycle.knowledge.revision,
          local: false,
          providerName: 'Гордей Лапа',
        });
        expect(await readCompanyState(worldId, companyB)).toEqual(roadside);

        const moving = await executeContinuousMovement(database, worldId, accountB, companyB, {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: roadside.economy.lifecycle.knowledge.revision,
          expectedMovementEpoch: '0',
          action: {
            kind: 'MOVE_TO',
            mapEdition: CONTINUOUS_WORLD_REGION.mapEdition,
            target: { kind: 'SITE', siteId: 'kamenny-brod' },
          },
        });
        expect(moving.mode).toBe('MOVING');
        await database
          .updateTable('world_campaign_clocks')
          .set({
            qa_offset_ms: String(BigInt(moving.plan!.arrivesAtMs) - BigInt(Date.now()) + 25n),
          })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();

        const debtOfferResponse = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionB, companyB),
        });
        expect(debtOfferResponse.statusCode, debtOfferResponse.body).toBe(200);
        expect(debtOfferResponse.json()).toMatchObject({
          local: true,
          unavailableReason: 'UNPAID_OBLIGATIONS',
          unpaidWageMemberIds: expect.arrayContaining(['a-worker-0']),
        });
        expect(debtOfferResponse.json().offer).toBeUndefined();
        expect(
          (await readCompanyState(worldId, companyB)).economy.lifecycle.parties[0]?.location,
        ).toEqual(guardLocation);
        const debtOffer = debtOfferResponse.json() as GuardServiceRead;
        const debtStateBeforeCommand = await readCompanyState(worldId, companyB);
        const rejectDebtEntry = {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: debtOffer.publicRevision,
          type: 'AcceptSafeService',
          payload: {
            // A direct client cannot bypass the underlying wage rule.
            offerId: guardServiceOfferId(
              worldId,
              companyB,
              debtOffer.publicRevision,
              debtStateBeforeCommand.economy.lifecycle.campaignTick,
            ),
            beneficiaryIds: quote.offer!.beneficiaryIds,
            quoteRevision: debtOffer.publicRevision,
          },
        };
        const refused = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionB, companyB),
          payload: rejectDebtEntry,
        });
        expect(refused.statusCode).toBe(409);
        expect(refused.json()).toMatchObject({ ok: false, code: 'INSUFFICIENT_FUNDS' });
        const afterRefusal = await readCompanyState(worldId, companyB);
        expect(afterRefusal.economy.finance.maintenance).toEqual([]);
        expect(afterRefusal.economy.finance.maintenanceReceipts).toEqual([]);
        expect(afterRefusal.economy.finance.reservations).toEqual(
          debtStateBeforeCommand.economy.finance.reservations,
        );
        expect(walletCash(afterRefusal, purseB)).toBe(walletCash(debtStateBeforeCommand, purseB));
        expect(afterRefusal.economy.finance.claims).toEqual(
          debtStateBeforeCommand.economy.finance.claims,
        );
        expect(afterRefusal.economy.lifecycle.knowledge.revision).toBe(
          debtStateBeforeCommand.economy.lifecycle.knowledge.revision,
        );

        const companyRead = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers(sessionB, companyB),
        });
        expect(companyRead.statusCode, companyRead.body).toBe(200);
        const payroll = companyRead.json<CompanyReadResponseDto>().holdings!.payroll!;
        expect(
          payroll.claims.find((claim) => claim.claimId === 'overdue-service-wage'),
        ).toMatchObject({ pendingQ: '500', cashPaidQ: '0' });
        const dueQ = payroll.claims
          .filter(
            (claim) => claim.poolId === 'local' && BigInt(claim.dueAt) <= BigInt(payroll.atTick),
          )
          .reduce((sum, claim) => sum + BigInt(claim.unsecuredQ), 0n);
        expect(dueQ).toBeGreaterThan(0n);
        const paid = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionB, companyB),
          payload: {
            schemaVersion: 2,
            commandId: randomUUID(),
            expectedPublicRevision: companyRead.json<CompanyReadResponseDto>().company!.revision,
            type: 'PayClaims',
            payload: { poolId: 'local', amountQ: String(dueQ), claimIds: [], mode: 'DEFAULT' },
          },
        });
        expect(paid.statusCode, paid.body).toBe(200);
        const afterPayday = await readCompanyState(worldId, companyB);
        expect(
          afterPayday.economy.finance.claims.find(
            (claim) => claim.claimId === 'overdue-service-wage',
          )?.paidQ,
        ).toBe('1000');
        expect(
          afterPayday.economy.finance.reservations.filter(
            (reservation) => reservation.purpose === 'PENDING_CONFIRMATION',
          ),
        ).toEqual([]);

        const refreshed = await app.inject({
          method: 'GET',
          url: '/company/guard-service/kamenny-brod',
          headers: headers(sessionB, companyB),
        });
        expect(refreshed.statusCode, refreshed.body).toBe(200);
        const freshQuote = refreshed.json<GuardServiceRead>();
        expect(freshQuote.offer).toBeDefined();
        expect(refreshed.json().unavailableReason).toBeUndefined();
        const freshAccept = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: commandHeaders(sessionB, companyB),
          payload: {
            ...rejectDebtEntry,
            commandId: randomUUID(),
            expectedPublicRevision: freshQuote.publicRevision,
            payload: {
              offerId: freshQuote.offer!.offerId,
              beneficiaryIds: freshQuote.offer!.beneficiaryIds,
              quoteRevision: freshQuote.offer!.quoteRevision,
            },
          },
        });
        expect(freshAccept.statusCode, freshAccept.body).toBe(200);
        expect(
          (await readCompanyState(worldId, companyB)).economy.finance.maintenance,
        ).toContainEqual(expect.objectContaining({ kind: 'SAFE_SERVICE', endedAt: null }));
      } finally {
        await app.close();
      }
    },
  );
});

interface GuardServiceRead {
  readonly publicRevision: string;
  readonly local: boolean;
  readonly providerName: string;
  readonly offer?: {
    readonly offerId: string;
    readonly quoteRevision: string;
    readonly beneficiaryIds: readonly string[];
  };
  readonly agreement?: { readonly agreementId: string; readonly beneficiaryIds: readonly string[] };
}

function serviceCompanyState(
  worldId: string,
  companyId: string,
  overdueWage = false,
  staleFounderContact = false,
  location: LocationRef = guardLocation,
  purseId = 'purse',
): CompanyCombatAggregateState {
  const fixture = createCompanyStateFixture();
  const initial = JSON.parse(
    JSON.stringify(fixture)
      .replaceAll('"world"', JSON.stringify(worldId))
      .replaceAll('"a-company"', JSON.stringify(companyId))
      .replaceAll('"purse"', JSON.stringify(purseId)),
  ) as CompanyCombatAggregateState;
  const state = readCompanyCombatAggregateState({
    ...initial,
    economy: {
      ...initial.economy,
      lifecycle: {
        ...initial.economy.lifecycle,
        parties: initial.economy.lifecycle.parties.map((party) => ({
          ...party,
          location,
        })),
        characters: initial.economy.lifecycle.characters.map((character) => ({
          ...character,
          presence: { ...character.presence, location },
        })),
      },
      physical: {
        ...initial.economy.physical!,
        containers: initial.economy.physical!.containers.map((container) => ({
          ...container,
          location,
        })),
      },
      finance: {
        ...initial.economy.finance,
        accounts: staleFounderContact
          ? initial.economy.finance.accounts.map((account) =>
              account.schedule === null
                ? { ...account, confirmedAt: campaignTick('500') }
                : account,
            )
          : initial.economy.finance.accounts,
        wallets: initial.economy.finance.wallets.map((wallet) => ({
          ...wallet,
          // Purses start in the founding town; the people who own them walk on from there.
          location: location.kind === 'AT' ? location : foundingLocation,
          ...(wallet.walletId === purseId ? { cashQ: moneyQ('20000000') } : {}),
        })),
        reservations: overdueWage
          ? [
              {
                reservationId: 'awaiting-wage-pickup',
                walletId: purseId,
                claimId: 'overdue-service-wage',
                amountQ: moneyQ('500'),
                purpose: 'PENDING_CONFIRMATION',
              },
            ]
          : initial.economy.finance.reservations,
        claims: overdueWage
          ? [
              {
                claimId: 'overdue-service-wage',
                membershipId: 'service-worker-0',
                poolId: 'local',
                rateVersion: 'rate-worker-0',
                dueAt: campaignTick('1000'),
                fromTick: campaignTick('0'),
                toTick: campaignTick('1000'),
                dailyWageMilli: '1',
                maintenanceId: null,
                earned: [
                  {
                    fromTick: campaignTick('0'),
                    toTick: campaignTick('1000'),
                    dailyWageMilli: '1',
                    maintenanceId: null,
                  },
                ],
                paidQ: moneyQ('0'),
                reportedQ: moneyQ('1000'),
                reportedCoveredQ: moneyQ('0'),
              },
            ]
          : initial.economy.finance.claims,
      },
    },
  });
  return state;
}

function headers(session: string, companyId: string) {
  return {
    cookie: `warwrit_session=${session}`,
    origin: 'http://127.0.0.1:3107',
    [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId,
  };
}

function commandHeaders(session: string, companyId: string) {
  return headers(session, companyId);
}

async function readCompanyState(worldId: string, companyId: string) {
  if (!database) throw new Error('company test database missing');
  const row = await database
    .selectFrom('company_snapshots')
    .select('state')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
  return readCompanyCombatAggregateState(row.state);
}

function walletCash(state: CompanyCombatAggregateState, walletId: string): string {
  return state.economy.finance.wallets.find((wallet) => wallet.walletId === walletId)!.cashQ;
}
