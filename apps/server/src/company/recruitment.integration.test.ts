import { createHash, randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { readFile } from 'node:fs/promises';

import {
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULES,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyReadResponseDto,
  type LocalRecruitOffersResponseDto,
} from '@warwrit/protocol';
import { createCompanyStateFixture } from '@warwrit/testkit';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';
import { ensureWorldRecruitPool } from './recruitment.js';
import { loadCompanyAggregate } from './repository.js';

const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const apps: ReturnType<typeof buildApp>[] = [];

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await database?.destroy();
});

/** Two companies side by side in one settlement, each with `crowns` in the field purse. */
async function twoCompanies(
  database: NonNullable<ReturnType<typeof createDatabase>>,
  connectionString: string,
  place: { readonly siteId: string; readonly areaId: string },
  crowns: bigint,
  { wagon = false } = {},
) {
  const worldId = randomUUID();
  const companies = [randomUUID(), randomUUID()] as const;
  const accounts = [randomUUID(), randomUUID()] as const;
  const sessions = [randomUUID(), randomUUID()] as const;
  const issuer = `recruit-test-${worldId}`;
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
  const app = buildApp({
    identity: { config: appConfig.identity!, database },
    company: { database, worldId },
  });
  apps.push(app);
  const location = { kind: 'AT' as const, ...place };
  const fixture = createCompanyStateFixture();
  const storedStates = companies.map((companyId) => {
    const source = JSON.parse(
      JSON.stringify(fixture)
        .replaceAll('"world"', JSON.stringify(worldId))
        .replaceAll('"a-company"', JSON.stringify(companyId))
        .replaceAll('"purse"', JSON.stringify(`${companyId}:company-purse`)),
    ) as typeof fixture;
    const party = source.economy.lifecycle.parties[0];
    if (!party) throw new Error('fixture has no field party');
    const lifecycle = source.economy.lifecycle;
    const active = new Set(
      lifecycle.memberships
        .filter((membership) => membership.endedAt === null)
        .map((membership) => membership.characterId),
    );
    const physical = source.economy.physical;
    if (!physical) throw new Error('fixture has no physical state');
    const localCharacters = lifecycle.characters.map((character) =>
      active.has(character.identity.characterId)
        ? {
            ...character,
            presence: {
              ...character.presence,
              location,
              ...(character.identity.characterId === 'a-worker-1'
                ? { fieldPartyId: null, assignment: 'NONE' as const }
                : {}),
            },
          }
        : character,
    );
    return readCompanyCombatAggregateState({
      ...source,
      economy: {
        ...source.economy,
        lifecycle: {
          ...lifecycle,
          characters: localCharacters,
          knowledge: {
            ...lifecycle.knowledge,
            characters: lifecycle.knowledge.characters.map(
              (known) =>
                localCharacters.find(
                  (person) => person.identity.characterId === known.identity.characterId,
                ) ?? known,
            ),
          },
          parties: lifecycle.parties.map((entry) => ({ ...entry, location })),
        },
        finance: {
          ...source.economy.finance,
          wallets: source.economy.finance.wallets.map((wallet) => ({
            ...wallet,
            location: wallet.owner.kind === 'COMPANY' ? wallet.location : location,
            cashQ:
              wallet.walletId ===
              source.economy.finance.pools.find((pool) => pool.poolId === 'local')?.walletId
                ? (crowns * BigInt(COMPANY_RULES.moneyQPerCrown)).toString()
                : wallet.cashQ,
          })),
        },
        physical: {
          ...physical,
          containers: physical.containers.map((container) => ({
            ...container,
            location,
            ...(wagon &&
              container.containerId === 'fixture-supply' && {
                kind: 'PARTY_SUPPLY' as const,
                carrier: { kind: 'PARTY' as const, id: party.partyId },
              }),
          })),
        },
      },
    });
  });
  const headers = sessions.map((session, index) => ({
    cookie: `warwrit_session=${session}`,
    origin: 'http://127.0.0.1:3107',
    [WORLD_EXPECTED_COMPANY_ID_HEADER]: companies[index]!,
  }));

  await database
    .insertInto('identity_accounts')
    .values(accounts.map((id, index) => ({ id, issuer, subject: String(index) })))
    .execute();
  await database
    .insertInto('identity_sessions')
    .values(
      sessions.map((session, index) => ({
        token_digest: createHash('sha256').update(session).digest(),
        account_id: accounts[index]!,
        expires_at: new Date(Date.now() + 60_000),
      })),
    )
    .execute();
  await database.transaction().execute(async (transaction) => {
    for (const [index, state] of storedStates.entries()) {
      await transaction
        .insertInto('company_snapshots')
        .values({
          world_id: worldId,
          company_id: companies[index]!,
          schema_version: COMPANY_SCHEMA_VERSION,
          ruleset_id: COMPANY_RULESET_ID,
          catalogue_version: COMPANY_CATALOGUE_VERSION,
          command_schema_version: COMPANY_COMMAND_SCHEMA_VERSION,
          public_revision: state.economy.lifecycle.knowledge.revision,
          canonical_revision: state.economy.lifecycle.revision,
          state,
        })
        .execute();
      await transaction
        .insertInto('company_account_owners')
        .values({
          world_id: worldId,
          company_id: companies[index]!,
          account_id: accounts[index]!,
        })
        .execute();
    }
    await transaction
      .insertInto('world_campaign_clocks')
      .values({
        world_id: worldId,
        epoch_ms: String(Date.now()),
        starting_tick: String(storedStates[0]!.economy.lifecycle.campaignTick),
      })
      .execute();
  });
  /** The opening evidence says which purse travels with the party; without it nobody can pay. */
  const attestPurses = async () => {
    for (const [index, companyId] of companies.entries()) {
      await database
        .insertInto('company_opening_options')
        .values({
          id: companyId,
          world_id: worldId,
          account_id: accounts[index]!,
          company_id: companyId,
          evidence: {
            id: companyId,
            worldId,
            companyId,
            partyId: storedStates[index]!.economy.lifecycle.parties[0]!.partyId,
          },
          expires_at: new Date(Date.now() + 60_000),
          consumed_at: new Date(),
          consumed_command_id: `opening-${companyId}`,
          consumed_request_key: '{}',
        })
        .execute();
    }
  };
  const cleanup = async () => {
    await database.transaction().execute(async (transaction) => {
      await transaction
        .deleteFrom('world_recruit_offers')
        .where('world_id', '=', worldId)
        .execute();
      await transaction
        .deleteFrom('company_opening_options')
        .where('world_id', '=', worldId)
        .execute();
      await transaction
        .deleteFrom('company_account_owners')
        .where('world_id', '=', worldId)
        .execute();
      await transaction
        .deleteFrom('company_audit_events')
        .where('world_id', '=', worldId)
        .execute();
      await transaction.deleteFrom('company_receipts').where('world_id', '=', worldId).execute();
      await transaction
        .deleteFrom('company_return_report_cursors')
        .where('world_id', '=', worldId)
        .execute();
      await transaction.deleteFrom('company_snapshots').where('world_id', '=', worldId).execute();
      await transaction
        .deleteFrom('world_campaign_clocks')
        .where('world_id', '=', worldId)
        .execute();
      await transaction
        .deleteFrom('identity_sessions')
        .where('account_id', 'in', accounts)
        .execute();
      await transaction.deleteFrom('identity_accounts').where('id', 'in', accounts).execute();
    });
  };
  return { app, worldId, companies, headers, attestPurses, cleanup };
}

describe('local recruitment (PostgreSQL)', () => {
  it.skipIf(database === undefined).each([
    {
      siteId: 'kamenny-brod',
      areaId: 'kamenny-brod-market',
      name: 'Ратко',
      appearance: undefined,
      offerCount: 2,
      sex: 'male',
      skillId: 'medicine',
      level: 6,
      past: 'healer',
      signingQ: '70000000',
      wageMilli: '12000',
    },
    {
      siteId: 'bereznyak',
      areaId: 'bereznyak-green',
      name: 'Аграфена',
      appearance: 'W13',
      offerCount: 2,
      sex: 'female',
      skillId: 'polearms',
      level: 6,
      past: 'deserter',
      signingQ: '45000000',
      wageMilli: '10000',
      unmarkedName: 'Релл',
    },
    {
      siteId: 'kamenny-brod',
      areaId: 'kamenny-brod-market',
      name: 'Василиса',
      appearance: 'W16',
      offerCount: 2,
      sex: 'female',
      skillId: 'polearms',
      level: 4,
      past: 'boatman',
      signingQ: '40000000',
      wageMilli: '9000',
      unmarkedName: 'Ратко',
    },
    {
      siteId: 'tikhaya-gat',
      areaId: 'tikhaya-gat-bank',
      name: 'Мирон',
      appearance: 'W17',
      offerCount: 2,
      sex: 'male',
      skillId: 'blades',
      level: 8,
      past: 'old-mercenary',
      signingQ: '120000000',
      wageMilli: '16000',
      unmarkedName: 'Мора',
    },
  ])(
    'charges once for $name, keeps joining separate, and lets one company consume a shared offer',
    async ({
      siteId,
      areaId,
      name,
      appearance,
      offerCount,
      sex,
      skillId,
      level,
      past,
      signingQ,
      wageMilli,
      unmarkedName,
    }) => {
      if (database === undefined || connectionString === undefined)
        throw new Error('company test database missing');

      const { app, worldId, companies, headers, attestPurses, cleanup } = await twoCompanies(
        database,
        connectionString,
        { siteId, areaId },
        300n,
      );

      try {
        await database.transaction().execute(async (transaction) => {
          await ensureWorldRecruitPool(transaction, worldId);
          await transaction
            .deleteFrom('world_recruit_offers')
            .where('world_id', '=', worldId)
            .where('site_id', '=', 'bereznyak')
            .execute();
          await ensureWorldRecruitPool(transaction, worldId);
          const materializedOffers = await transaction
            .selectFrom('world_recruit_offers')
            .select('offer_id')
            .where('world_id', '=', worldId)
            .where('site_id', '=', 'bereznyak')
            .execute();
          expect(materializedOffers).toHaveLength(2);
          await transaction
            .insertInto('world_recruit_offers')
            .values(
              companies.map((companyId, index) => ({
                world_id: worldId,
                offer_id: `command-scope-offer-${index}-${worldId}`,
                offer_revision: '1',
                site_id: siteId,
                area_id: areaId,
                character_id: `command-scope-character-${index}-${worldId}`,
                candidate: {},
                vitals: {},
                wallet: {},
                consumed_company_id: companyId,
                consumed_command_id: 'same-command-id',
                consumed_at: new Date(),
              })),
            )
            .execute();
          await transaction
            .insertInto('world_recruit_offers')
            .values({
              world_id: worldId,
              offer_id: `wrong-area-${worldId}`,
              offer_revision: '1',
              site_id: siteId,
              area_id: 'elsewhere',
              character_id: `wrong-area-character-${worldId}`,
              candidate: {},
              vitals: {},
              wallet: {},
            })
            .execute();
        });

        // Hidden availability must not change roster affordances before observation.
        const beforeHiddenChange = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[0]!,
        });
        expect(beforeHiddenChange.statusCode, beforeHiddenChange.body).toBe(200);
        const afterFirstRead = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[0]!));
        if (!afterFirstRead) throw new Error('company snapshot disappeared after first read');
        const original = afterFirstRead;
        const hidden = {
          ...original,
          economy: {
            ...original.economy,
            lifecycle: {
              ...original.economy.lifecycle,
              characters: original.economy.lifecycle.characters.map((person) =>
                person.identity.characterId === 'a-worker-1'
                  ? {
                      ...person,
                      presence: {
                        ...person.presence,
                        availability: 'OUT_OF_CONTACT' as const,
                        fieldPartyId: null,
                        assignment: 'NONE' as const,
                      },
                    }
                  : person,
              ),
            },
          },
        };
        await database
          .updateTable('company_snapshots')
          .set({ state: hidden })
          .where('world_id', '=', worldId)
          .where('company_id', '=', companies[0])
          .execute();
        const afterHiddenChange = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[0]!,
        });
        expect(afterHiddenChange.statusCode, afterHiddenChange.body).toBe(200);
        expect(afterHiddenChange.json().company.characters).toEqual(
          beforeHiddenChange.json().company.characters,
        );
        const afterHiddenRead = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[0]!));
        if (!afterHiddenRead) throw new Error('company snapshot disappeared after hidden read');
        // A local reserve is sufficient contact even if every field member is unavailable.
        const reserveContact = {
          ...afterHiddenRead,
          economy: {
            ...afterHiddenRead.economy,
            lifecycle: {
              ...afterHiddenRead.economy.lifecycle,
              characters: afterHiddenRead.economy.lifecycle.characters.map((person) =>
                person.presence.fieldPartyId !== null
                  ? {
                      ...person,
                      presence: {
                        ...person.presence,
                        availability: 'OUT_OF_CONTACT' as const,
                        fieldPartyId: null,
                        assignment: 'NONE' as const,
                      },
                    }
                  : person.identity.characterId === 'a-worker-1'
                    ? {
                        ...person,
                        presence: { ...person.presence, availability: 'AVAILABLE' as const },
                      }
                    : person,
              ),
            },
          },
        };
        await database
          .updateTable('company_snapshots')
          .set({ state: reserveContact })
          .where('world_id', '=', worldId)
          .where('company_id', '=', companies[0])
          .execute();
        const reserveOffers = await app.inject({
          method: 'GET',
          url: `/company/recruits/${siteId}`,
          headers: headers[0]!,
        });
        expect(reserveOffers.statusCode, reserveOffers.body).toBe(200);
        expect(reserveOffers.json().offers).toHaveLength(offerCount);
        const afterReserveRead = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[0]!));
        if (!afterReserveRead) throw new Error('company snapshot disappeared after reserve read');
        const restored = {
          ...afterReserveRead,
          economy: {
            ...afterReserveRead.economy,
            lifecycle: {
              ...afterReserveRead.economy.lifecycle,
              characters: afterReserveRead.economy.lifecycle.characters.map((person) => {
                const baseline = original.economy.lifecycle.characters.find(
                  (entry) => entry.identity.characterId === person.identity.characterId,
                );
                return baseline ? { ...person, presence: baseline.presence } : person;
              }),
            },
          },
        };
        await database
          .updateTable('company_snapshots')
          .set({ state: restored })
          .where('world_id', '=', worldId)
          .where('company_id', '=', companies[0])
          .execute();

        const previews = await Promise.all(
          headers.map((header) =>
            app.inject({ method: 'GET', url: `/company/recruits/${siteId}`, headers: header }),
          ),
        );
        for (const preview of previews) expect(preview.statusCode).toBe(200);
        const offers = previews.map(
          (preview) => preview.json<LocalRecruitOffersResponseDto>().offers,
        );
        const candidate = offers[0]!.find((offer) => offer.name === name);
        expect(candidate).toMatchObject({
          name,
          sex,
          backgroundId: past,
          signingQ,
          dailyWageMilli: wageMilli,
          physician: appearance === undefined,
        });
        expect(candidate?.appearance).toBe(appearance);
        expect(candidate?.skills.find((entry) => entry.skillId === skillId)?.level).toBe(level);
        // Nothing hidden: neither the traits nor the practice speed that would give a talent away.
        expect(candidate?.aptitudes).toEqual([]);
        expect(candidate?.traits).toEqual({
          traitsAfter: { battles: 1, days: 3 },
          talentAfter: { battles: 3, days: 7 },
        });
        for (const preview of previews) expect(preview.body).not.toMatch(/"(trait|talent)-/u);
        expect(offers[1]!.find((offer) => offer.name === name)).toEqual(candidate);
        if (appearance)
          expect(offers[0]!.find((offer) => offer.name === unmarkedName)).not.toHaveProperty(
            'appearance',
          );

        const currentStates = await Promise.all(
          companies.map((companyId) =>
            database
              .transaction()
              .execute((transaction) => loadCompanyAggregate(transaction, worldId, companyId)),
          ),
        );
        if (currentStates.some((state) => !state))
          throw new Error('company snapshot disappeared before recruitment commands');
        const baseRevisions = currentStates.map(
          (state) => state!.economy.lifecycle.knowledge.revision,
        );
        const hireRequests = headers.map((header, index) => ({
          header,
          payload: {
            schemaVersion: 2 as const,
            commandId: `hire-${index}-${worldId}`,
            expectedPublicRevision: baseRevisions[index]!,
            type: 'Recruit' as const,
            payload: { offerId: candidate!.offerId, offerRevision: candidate!.offerRevision },
          },
        }));
        const unattestedHire = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[0]!,
          payload: { ...hireRequests[0]!.payload, commandId: `unattested-${worldId}` },
        });
        expect(unattestedHire.statusCode).toBe(409);
        expect(unattestedHire.json().code).toBe('CONTACT_OR_ACCESS_REQUIRED');
        await attestPurses();
        const hires = await Promise.all(
          hireRequests.map(({ header, payload }) =>
            app.inject({ method: 'POST', url: '/company/commands', headers: header, payload }),
          ),
        );
        const outcomes = hires.map((response) => ({
          status: response.statusCode,
          body: response.json(),
        }));
        expect(
          hires.map((response) => response.statusCode).toSorted(),
          JSON.stringify(outcomes),
        ).toEqual([200, 409]);
        const winner = hires.findIndex((response) => response.statusCode === 200);
        const loser = winner === 0 ? 1 : 0;
        expect(hires[loser]!.json()).toMatchObject({ code: 'OUT_OF_STOCK' });

        const replay = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[winner]!,
          payload: hireRequests[winner]!.payload,
        });
        expect(replay.statusCode).toBe(200);
        expect(replay.json()).toEqual(hires[winner]!.json());

        const winnerState = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[winner]!));
        const loserState = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[loser]!));
        if (!winnerState || !loserState) throw new Error('company snapshots disappeared');
        const hiredCharacter = winnerState.economy.lifecycle.characters.find(
          (entry) =>
            entry.identity.characterId !== undefined &&
            entry.identity.birthName === candidate!.name,
        );
        expect(hiredCharacter).toBeDefined();
        expect(hiredCharacter?.identity.sex).toBe(sex);
        expect(hiredCharacter?.presence.fieldPartyId).toBeNull();
        const candidateWallet = winnerState.economy.finance.wallets.find(
          (wallet) =>
            wallet.owner.kind === 'CHARACTER' &&
            wallet.owner.id === hiredCharacter!.identity.characterId,
        );
        expect(candidateWallet?.cashQ).toBe(signingQ);
        const recruitedMembership = winnerState.economy.lifecycle.memberships.find(
          (membership) =>
            membership.characterId === hiredCharacter!.identity.characterId &&
            membership.endedAt === null,
        );
        const recruitedAccount = winnerState.economy.finance.accounts.find(
          (account) => account.membershipId === recruitedMembership?.membershipId,
        );
        expect(recruitedAccount?.schedule?.rates).toEqual(
          COMPANY_RULES.economy.qualificationBands.map((band) => ({
            minimumLevel: band.level,
            dailyWageMilli: ((BigInt(wageMilli) * BigInt(band.multiplierBps)) / 10_000n).toString(),
          })),
        );
        expect(
          winnerState.economy.finance.movements.filter(
            (movement) =>
              movement.purpose === 'SIGNING' && movement.to === candidateWallet?.walletId,
          ),
        ).toHaveLength(1);
        expect(loserState).toEqual(currentStates[loser]);

        // Let the recruit spend real campaign time in local reserve before Join.
        await database
          .updateTable('world_campaign_clocks')
          .set({ epoch_ms: String(Date.now() - 60_000) })
          .where('world_id', '=', worldId)
          .execute();
        const companyRead = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[winner]!,
        });
        const reserveView = companyRead.json<CompanyReadResponseDto>();
        const companySummary = reserveView.company!;
        expect(reserveView.holdings?.transfer?.containers).not.toContainEqual(
          expect.objectContaining({ carrierCharacterId: hiredCharacter!.identity.characterId }),
        );
        const reserve = companySummary.characters.find(
          (entry) => entry.characterId === hiredCharacter!.identity.characterId,
        );
        expect(reserve).toMatchObject({ name, canJoinFieldParty: true, fieldPartyFull: false });
        if (appearance) expect(reserve).toHaveProperty('appearance', appearance);
        else expect(reserve).not.toHaveProperty('appearance');
        const expectedPublicRevision = companySummary.revision;
        const join = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[winner]!,
          payload: {
            schemaVersion: 2,
            commandId: `join-${worldId}`,
            expectedPublicRevision,
            type: 'JoinFieldParty',
            payload: { characterId: hiredCharacter!.identity.characterId },
          },
        });
        expect(join.statusCode, JSON.stringify(join.json())).toBe(200);
        const joined = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[winner]!));
        expect(
          joined?.economy.lifecycle.characters.find(
            (entry) => entry.identity.characterId === hiredCharacter!.identity.characterId,
          )?.presence.fieldPartyId,
        ).toBe(joined?.economy.lifecycle.parties[0]?.partyId);
        const joinedPhysical = joined?.economy.physical;
        if (!joined || !joinedPhysical) throw new Error('joined physical state disappeared');
        const recruitId = hiredCharacter!.identity.characterId;
        expect(
          joinedPhysical.containers.some(
            (container) =>
              container.kind === 'CARRIED' &&
              container.carrier?.kind === 'CHARACTER' &&
              container.carrier.id === recruitId,
          ),
        ).toBe(false);
        const fullPartyRead = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[winner]!,
        });
        const fullPartyView = fullPartyRead.json() as CompanyReadResponseDto;
        if (!fullPartyView.company || !fullPartyView.holdings)
          throw new Error('joined company view is unavailable');
        const fullPartySummary = fullPartyView.company;
        expect(
          fullPartySummary.characters.find((entry) => entry.characterId === 'a-worker-1'),
        ).toMatchObject({
          canJoinFieldParty: false,
          fieldPartyFull: true,
        });
        const reloadedCharacter = fullPartySummary.characters.find(
          (entry) => entry.characterId === hiredCharacter!.identity.characterId,
        );
        expect(reloadedCharacter).toBeDefined();
        if (appearance) expect(reloadedCharacter).toMatchObject({ appearance, inFieldParty: true });
        else expect(reloadedCharacter).not.toHaveProperty('appearance');
        const transfer = fullPartyView.holdings.transfer;
        if (!transfer) throw new Error('joined company transfer view is unavailable');
        const recruitPack = transfer.containers.find(
          (container) => container.kind === 'CARRIED' && container.carrierCharacterId === recruitId,
        );
        expect(recruitPack).toMatchObject({ canReceive: true });
        const leaderId = joined.economy.lifecycle.company?.currentLeaderId;
        if (!leaderId) throw new Error('joined company has no field leader');
        const leaderSword = joinedPhysical.items.find(
          (item) =>
            item.tombstone === null &&
            item.definitionId === 'sword' &&
            item.owner.kind === 'CHARACTER' &&
            item.owner.id === leaderId,
        );
        if (!leaderSword?.containerId || !recruitPack) {
          throw new Error('expected accessible leader sword and recruit destination');
        }
        expect(
          transfer.items.some(
            (item) =>
              item.itemId === leaderSword.itemId && item.containerId === leaderSword.containerId,
          ),
        ).toBe(true);
        const transferRequest = {
          schemaVersion: 2,
          commandId: `first-recruit-pack-transfer-${worldId}`,
          expectedPublicRevision: fullPartySummary.revision,
          type: 'TransferItem',
          payload: {
            itemId: leaderSword.itemId,
            quantity: leaderSword.quantity,
            fromContainerId: leaderSword.containerId,
            toContainerId: recruitPack.containerId,
          },
        };
        const sendTransfer = (payload: typeof transferRequest) =>
          app.inject({
            method: 'POST',
            url: '/company/commands',
            headers: headers[winner]!,
            payload,
          });
        const refused = await sendTransfer({
          ...transferRequest,
          commandId: `invalid-pack-transfer-${worldId}`,
          payload: { ...transferRequest.payload, quantity: leaderSword.quantity + 1 },
        });
        expect(refused.statusCode, refused.body).toBe(409);
        const afterRefusal = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[winner]!));
        expect(afterRefusal?.economy.physical?.containers).not.toContainEqual(
          expect.objectContaining({ containerId: recruitPack.containerId }),
        );
        const handoff = await sendTransfer(transferRequest);
        expect(handoff.statusCode, JSON.stringify(handoff.json())).toBe(200);
        const handoffReplay = await sendTransfer(transferRequest);
        expect(handoffReplay.statusCode, JSON.stringify(handoffReplay.json())).toBe(200);
        expect(handoffReplay.json()).toEqual(handoff.json());
        const afterHandoff = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[winner]!));
        const handedSword = afterHandoff?.economy.physical?.items.filter(
          (item) => item.itemId === leaderSword.itemId,
        );
        expect(handedSword).toHaveLength(1);
        expect(handedSword?.[0]).toMatchObject({
          owner: leaderSword.owner,
          quantity: leaderSword.quantity,
          containerId: recruitPack.containerId,
          equipped: null,
        });
        const afterHandoffRead = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[winner]!,
        });
        const afterHandoffView = afterHandoffRead.json() as CompanyReadResponseDto;
        if (!afterHandoffView.company || !afterHandoffView.holdings?.transfer)
          throw new Error('company transfer view disappeared after handoff');
        expect(
          afterHandoffView.holdings.transfer.containers.filter(
            (container) =>
              container.kind === 'CARRIED' && container.carrierCharacterId === recruitId,
          ),
        ).toEqual([expect.objectContaining({ containerId: recruitPack.containerId })]);
        expect(afterHandoffView.holdings.items).toContainEqual(
          expect.objectContaining({
            itemId: leaderSword.itemId,
            carrierCharacterId: recruitId,
            equippedBy: null,
          }),
        );
        const equip = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[winner]!,
          payload: {
            schemaVersion: 2,
            commandId: `equip-first-recruit-pack-${worldId}`,
            expectedPublicRevision: afterHandoffView.company.revision,
            type: 'EquipItem',
            payload: { characterId: recruitId, itemId: leaderSword.itemId, slotId: 'MAIN_HAND' },
          },
        });
        expect(equip.statusCode, JSON.stringify(equip.json())).toBe(200);
        const afterEquip = await database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[winner]!));
        expect(
          afterEquip?.economy.physical?.items.filter((item) => item.itemId === leaderSword.itemId),
        ).toEqual([
          expect.objectContaining({
            owner: leaderSword.owner,
            containerId: recruitPack.containerId,
            equipped: { characterId: recruitId, slots: ['MAIN_HAND'] },
          }),
        ]);
        const foreignCompanyRead = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[loser]!,
        });
        expect(foreignCompanyRead.json().company.characters).not.toContainEqual(
          expect.objectContaining({ characterId: hiredCharacter!.identity.characterId }),
        );
        // Legacy receipts may use opaque keys, even containing this offer ID.
        await database
          .insertInto('company_receipts')
          .values({
            world_id: worldId,
            company_id: companies[winner]!,
            receipt_id: randomUUID(),
            command_id: `opaque-${worldId}`,
            source_key: null,
            request_key: `legacy-opaque:${candidate!.offerId}`,
            response: { ok: true },
            resulting_revision: '1',
          })
          .execute();
        // Roll back/reapply the new table; accepted hire receipts remain authoritative.
        await database.transaction().execute(async (transaction) => {
          await sql
            .raw(
              await readFile(
                new URL('../../migrations/0019_world_recruit_pool.down.sql', import.meta.url),
                'utf8',
              ),
            )
            .execute(transaction);
          await sql
            .raw(
              await readFile(
                new URL('../../migrations/0019_world_recruit_pool.up.sql', import.meta.url),
                'utf8',
              ),
            )
            .execute(transaction);
          await ensureWorldRecruitPool(transaction, worldId);
          const recovered = await transaction
            .selectFrom('world_recruit_offers')
            .selectAll()
            .where('world_id', '=', worldId)
            .where('offer_id', '=', candidate!.offerId)
            .executeTakeFirstOrThrow();
          expect(recovered.consumed_company_id).toBe(companies[winner]);
          expect(recovered.consumed_command_id).toBe(hireRequests[winner]!.payload.commandId);
        });
        const afterRollback = await app.inject({
          method: 'GET',
          url: `/company/recruits/${siteId}`,
          headers: headers[loser]!,
        });
        expect(afterRollback.json().offers).toHaveLength(offerCount - 1);
        expect(afterRollback.json().offers).not.toContainEqual(
          expect.objectContaining({ offerId: candidate!.offerId }),
        );
        const refreshedLoser = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[loser]!,
        });
        expect(refreshedLoser.statusCode).toBe(200);
        const duplicatedHire = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[loser]!,
          payload: {
            ...hireRequests[loser]!.payload,
            commandId: `after-rollback-${worldId}`,
            expectedPublicRevision: refreshedLoser.json().company.revision,
          },
        });
        expect(duplicatedHire.statusCode).toBe(409);
        expect(duplicatedHire.json().code).toBe('OUT_OF_STOCK');

        // The hired person's place stays empty until the next arrival, then takes one newcomer.
        await database
          .updateTable('world_campaign_clocks')
          .set({ epoch_ms: String(Date.now()), starting_tick: '3000' })
          .where('world_id', '=', worldId)
          .executeTakeFirstOrThrow();
        const arrivals = async () =>
          (
            await app.inject({
              method: 'GET',
              url: `/company/recruits/${siteId}`,
              headers: headers[loser]!,
            })
          ).json<LocalRecruitOffersResponseDto>().offers;
        const later = await arrivals();
        expect(later).toHaveLength(offerCount);
        const newcomer = later.find(
          (offer) => !offers[0]!.some((known) => known.offerId === offer.offerId),
        );
        expect(newcomer).toMatchObject({ sex, physician: skillId === 'medicine' });
        expect([name, unmarkedName]).not.toContain(newcomer!.name);
        expect(await arrivals()).toEqual(later);
        const beforeHire = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[loser]!,
        });
        const newcomerHire = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[loser]!,
          payload: {
            ...hireRequests[loser]!.payload,
            commandId: `newcomer-${worldId}`,
            expectedPublicRevision: beforeHire.json().company.revision,
            payload: { offerId: newcomer!.offerId, offerRevision: newcomer!.offerRevision },
          },
        });
        expect(newcomerHire.statusCode, newcomerHire.body).toBe(200);
        expect(newcomer!.traits).toBeDefined();
        if (skillId === 'medicine') expect(newcomer!.backgroundId).toBe('healer');
        else expect(newcomer!.backgroundId).toBeTruthy();
        expect(await arrivals()).toHaveLength(offerCount - 1);
      } finally {
        await cleanup();
      }
    },
  );

  it.skipIf(database === undefined)(
    'shows the traits of a stranger only to the company that paid for a tryout',
    async () => {
      if (database === undefined || connectionString === undefined)
        throw new Error('company test database missing');
      const { app, worldId, companies, headers, attestPurses, cleanup } = await twoCompanies(
        database,
        connectionString,
        { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        300n,
      );
      const [payer, other] = [0, 1] as const;
      const load = (company: 0 | 1) =>
        database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[company]))
          .then((state) => state!.economy);
      const get = async (company: 0 | 1, url: string) => {
        const response = await app.inject({ method: 'GET', url, headers: headers[company]! });
        expect(response.statusCode, response.body).toBe(200);
        return response;
      };
      const offerOf = async (company: 0 | 1, offerId: string) =>
        (await get(company, '/company/recruits/bereznyak'))
          .json<LocalRecruitOffersResponseDto>()
          .offers.find((offer) => offer.offerId === offerId);
      const send = async (company: 0 | 1, type: string, commandId: string, payload: object) =>
        app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[company]!,
          payload: {
            schemaVersion: 2,
            commandId: `${commandId}-${worldId}`,
            expectedPublicRevision: (await get(company, '/company')).json<CompanyReadResponseDto>()
              .company!.revision,
            type,
            payload,
          },
        });
      const purse = async (company: 0 | 1) => {
        const { finance } = await load(company);
        const pool = finance.pools.find(({ poolId }) => poolId === 'local');
        return BigInt(finance.wallets.find(({ walletId }) => walletId === pool?.walletId)!.cashQ);
      };
      const stranger = async (offerId: string) => {
        const row = await database
          .selectFrom('world_recruit_offers')
          .select(['candidate', 'wallet', 'character_id'])
          .where('world_id', '=', worldId)
          .where('offer_id', '=', offerId)
          .executeTakeFirstOrThrow();
        return {
          characterId: row.character_id,
          cashQ: BigInt((row.wallet as { readonly cashQ: string }).cashQ),
          ids: (row.candidate as { readonly traitIds: readonly string[] }).traitIds,
        };
      };
      /** Everything a company can read about its own people, as raw text. */
      const everything = async (company: 0 | 1) =>
        (
          await Promise.all(
            [
              '/company',
              '/company/recruits/bereznyak',
              '/company/return-report',
              '/company/field-guide',
              '/company/nicknames',
              '/company/courses/bereznyak',
              '/company/equipment-market/bereznyak',
            ].map((url) =>
              app.inject({ method: 'GET', url, headers: headers[company]! }).then((r) => r.body),
            ),
          )
        ).join('\n');
      const person = async (company: 0 | 1, characterId: string) =>
        (await get(company, '/company'))
          .json<CompanyReadResponseDto>()
          .company!.characters.find((entry) => entry.characterId === characterId);

      try {
        const offers = (
          await get(payer, '/company/recruits/bereznyak')
        ).json<LocalRecruitOffersResponseDto>().offers;
        const [agrafena, rell] = ['Аграфена', 'Релл'].map((name) =>
          offers.find((offer) => offer.name === name)!,
        );
        // Two strangers with different pasts and prices; the tryout costs a fifth of the hire.
        expect(agrafena).toMatchObject({
          backgroundId: 'deserter',
          signingQ: '45000000',
          tryoutQ: '9000000',
        });
        expect(rell).toMatchObject({
          backgroundId: 'town-guard',
          signingQ: '80000000',
          tryoutQ: '16000000',
        });
        const terms = { offerId: rell!.offerId, offerRevision: rell!.offerRevision };
        const hidden = await stranger(rell!.offerId);
        const talentId = hidden.ids.find((id) => id.startsWith('talent-'))!;
        const [, skillId, stars] = talentId.split('-');
        const talent = { skillId, stars: Number(stars) };
        const traitIds = hidden.ids.filter((id) => id !== talentId);

        // An unattested purse cannot pay, and a refusal shows and changes nothing.
        const penniless = await send(payer, 'TryOutRecruit', 'penniless', terms);
        expect(penniless.statusCode, penniless.body).toBe(409);
        expect(penniless.json()).toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
        expect((await stranger(rell!.offerId)).cashQ).toBe(0n);
        expect(await offerOf(payer, rell!.offerId)).toEqual(rell);
        await attestPurses();

        const before = await purse(payer);
        const paid = await send(payer, 'TryOutRecruit', 'tryout', terms);
        expect(paid.statusCode, paid.body).toBe(200);
        expect(paid.body).not.toMatch(/trait|talent/u);
        // What the company lost is exactly what the stranger now carries.
        expect(before - (await purse(payer))).toBe(16_000_000n);
        expect((await stranger(rell!.offerId)).cashQ).toBe(16_000_000n);
        const shown = await offerOf(payer, rell!.offerId);
        expect(shown).toEqual({
          ...rell,
          traits: { traitIds, talent },
          tryoutQ: undefined,
        });

        // The very same request answers from the receipt; a second tryout is refused.
        const tryoutRequest = {
          schemaVersion: 2,
          commandId: `tryout-${worldId}`,
          expectedPublicRevision: (BigInt(paid.json().publicRevision) - 1n).toString(),
          type: 'TryOutRecruit',
          payload: terms,
        };
        const replay = await app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[payer]!,
          payload: tryoutRequest,
        });
        expect(replay.statusCode, replay.body).toBe(200);
        expect(replay.json()).toEqual(paid.json());
        const again = await send(payer, 'TryOutRecruit', 'tryout-again', terms);
        expect(again.statusCode).toBe(409);
        expect(again.json()).toMatchObject({ code: 'UNSUPPORTED_ACTION' });
        expect(before - (await purse(payer))).toBe(16_000_000n);
        expect((await stranger(rell!.offerId)).cashQ).toBe(16_000_000n);
        const audit = await database
          .selectFrom('company_audit_events')
          .select('event')
          .where('world_id', '=', worldId)
          .execute();
        expect(audit).toContainEqual({
          event: expect.objectContaining({
            type: 'RecruitTriedOut',
            characterId: hidden.characterId,
            costQ: '16000000',
          }) as unknown,
        });
        expect(JSON.stringify(audit)).not.toMatch(/"(trait|talent)-/u);

        // The second company still meets a stranger, and hiring him teaches it nothing yet.
        expect(await offerOf(other, rell!.offerId)).toEqual(rell);
        expect(await everything(other)).not.toMatch(/"(trait|talent)-|traitIds/u);
        const hire = await send(other, 'Recruit', 'hire', terms);
        expect(hire.statusCode, hire.body).toBe(200);
        const hired = await load(other);
        expect(
          hired.lifecycle.characters.find(
            (entry) => entry.identity.characterId === hidden.characterId,
          )?.traitIds,
        ).toEqual(hidden.ids);
        // The first company's money left with him.
        expect(
          hired.finance.wallets.find((wallet) => wallet.owner.id === hidden.characterId)?.cashQ,
        ).toBe('96000000');
        expect(await person(other, hidden.characterId)).toMatchObject({
          backgroundId: 'town-guard',
          traits: {
            traitsAfter: { battles: 1, days: 3 },
            talentAfter: { battles: 3, days: 7 },
          },
        });
        expect(await everything(other)).not.toMatch(/"(trait|talent)-|traitIds|"talent":/u);
        expect((await load(payer)).lifecycle.characters).not.toContainEqual(
          expect.objectContaining({ traitIds: hidden.ids }),
        );

        // The payer hires the other stranger after a tryout and keeps what it learned.
        const hers = { offerId: agrafena!.offerId, offerRevision: agrafena!.offerRevision };
        const tryHer = await send(payer, 'TryOutRecruit', 'try-her', hers);
        expect(tryHer.statusCode, tryHer.body).toBe(200);
        const known = await offerOf(payer, agrafena!.offerId);
        const hireHer = await send(payer, 'Recruit', 'hire-her', hers);
        expect(hireHer.statusCode, hireHer.body).toBe(200);
        expect(await person(payer, agrafena!.characterId)).toMatchObject({
          backgroundId: 'deserter',
          traits: known!.traits,
        });

        // Three days show his character, seven show the talent.
        const start = BigInt(
          hired.lifecycle.memberships.find((entry) => entry.characterId === hidden.characterId)!
            .startedAt,
        );
        const afterDays = async (days: number) => {
          await database
            .updateTable('world_campaign_clocks')
            .set({
              epoch_ms: String(Date.now()),
              starting_tick: (start + BigInt(days) * 1000n).toString(),
            })
            .where('world_id', '=', worldId)
            .execute();
          return (await person(other, hidden.characterId))?.traits;
        };
        expect(await afterDays(2)).toEqual({
          traitsAfter: { battles: 1, days: 1 },
          talentAfter: { battles: 3, days: 5 },
        });
        expect(await afterDays(3)).toEqual({ traitIds, talentAfter: { battles: 3, days: 4 } });
        expect(await everything(other)).not.toMatch(/"talent-|"talent":/u);
        expect(await afterDays(7)).toEqual({ traitIds, talent });
      } finally {
        await cleanup();
      }
    },
  );

  it.skipIf(database === undefined).each([
    { purseText: 'a full purse', crowns: 1n },
    { purseText: 'an empty purse, which leaves a debt', crowns: 0n },
  ])(
    'parts with a fighter once from $purseText, returns the gear and frees the place',
    async ({ crowns }) => {
      if (database === undefined || connectionString === undefined)
        throw new Error('company test database missing');
      const { app, worldId, companies, headers, attestPurses, cleanup } = await twoCompanies(
        database,
        connectionString,
        { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        crowns,
        { wagon: true },
      );
      const load = () =>
        database
          .transaction()
          .execute((transaction) => loadCompanyAggregate(transaction, worldId, companies[0]))
          .then((state) => state!.economy);
      const read = async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/company',
          headers: headers[0]!,
        });
        expect(response.statusCode, response.body).toBe(200);
        return response.json<CompanyReadResponseDto>();
      };
      const order = async (characterId: string) => ({
        schemaVersion: 2,
        commandId: randomUUID(),
        expectedPublicRevision: (await read()).company!.revision,
        type: 'RequestDeparture',
        payload: { characterId },
      });
      const send = (payload: object) =>
        app.inject({
          method: 'POST',
          url: '/company/commands',
          headers: headers[0]!,
          payload,
        });
      const purse = async () => {
        const { finance } = await load();
        const pool = finance.pools.find(({ poolId }) => poolId === 'local');
        return BigInt(finance.wallets.find(({ walletId }) => walletId === pool?.walletId)!.cashQ);
      };
      const owed = async (characterId: string) =>
        (await read())
          .holdings!.payroll!.claims.filter((claim) => claim.payee.id === characterId)
          .reduce((sum, claim) => sum + BigInt(claim.unsecuredQ), 0n);
      try {
        await attestPurses();
        const { lifecycle } = await load();
        const leaderId = lifecycle.company!.currentLeaderId!;
        const worker = lifecycle.characters.find(
          ({ presence, identity }) =>
            presence.fieldPartyId !== null && identity.characterId !== leaderId,
        )!.identity;
        const { characterId } = worker;

        for (const [id, code] of [
          [leaderId, 'UNSUPPORTED_ACTION'],
          ['nobody', 'CONTACT_OR_ACCESS_REQUIRED'],
        ] as const) {
          const before = await load();
          const refused = await send(await order(id));
          expect(refused.statusCode, refused.body).toBe(409);
          expect(refused.json()).toMatchObject({ code });
          expect((await load()).lifecycle.memberships).toEqual(before.lifecycle.memberships);
        }

        // Half a day of work is owed to everybody by now.
        await database
          .updateTable('world_campaign_clocks')
          .set({
            epoch_ms: String(Date.now()),
            starting_tick: (BigInt(lifecycle.campaignTick) + 500n).toString(),
          })
          .where('world_id', '=', worldId)
          .execute();
        const debtQ = await owed(characterId);
        expect(debtQ).toBeGreaterThan(0n);
        const cashQ = await purse();

        const request = await order(characterId);
        const parted = await send(request);
        expect(parted.statusCode, parted.body).toBe(200);
        const after = await load();
        expect(
          after.lifecycle.memberships.find((entry) => entry.characterId === characterId)!.endedAt,
        ).not.toBeNull();
        const paidQ = cashQ - (await purse());
        expect(paidQ).toBe(crowns === 0n ? 0n : debtQ);
        expect(await owed(characterId)).toBe(debtQ - paidQ);
        const bags = after.physical!.containers.filter(
          (entry) => entry.carrier?.id === characterId,
        );
        expect(
          after.physical!.items.filter(
            (item) =>
              item.owner.kind === 'COMPANY' &&
              bags.some((bag) => bag.containerId === item.containerId),
          ),
        ).toEqual([]);
        const shown = await read();
        expect(shown.company!.characters.map((entry) => entry.characterId)).not.toContain(
          characterId,
        );
        expect(shown.holdings!.people.map((entry) => entry.characterId)).not.toContain(characterId);
        expect(shown.company!.former).toEqual([{ characterId, name: worker.birthName }]);

        // The same order again answers from its receipt.
        const replay = await send(request);
        expect(replay.statusCode, replay.body).toBe(200);
        expect(replay.json()).toEqual(parted.json());
        expect((await load()).lifecycle.revision).toBe(after.lifecycle.revision);
        const gone = await send(await order(characterId));
        expect(gone.json()).toMatchObject({ code: 'CONTACT_OR_ACCESS_REQUIRED' });
        if (crowns > 0n) return;

        // Money comes in while the company still stands where the person stayed.
        await sql`update company_snapshots set state = jsonb_set(
          state, '{economy,finance,wallets}',
          (select jsonb_agg(case when wallet->>'walletId' = ${`${companies[0]}:company-purse`}
            then jsonb_set(wallet, '{cashQ}', '"1000000"') else wallet end order by place)
            from jsonb_array_elements(state->'economy'->'finance'->'wallets')
              with ordinality as entry(wallet, place)))
          where world_id = ${worldId} and company_id = ${companies[0]}`.execute(database);
        const settled = await send({
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: (await read()).company!.revision,
          type: 'PayClaims',
          payload: {
            poolId: 'local',
            amountQ: debtQ.toString(),
            claimIds: [],
            mode: 'TARGETED',
            payeeId: characterId,
          },
        });
        expect(settled.statusCode, settled.body).toBe(200);
        expect(await owed(characterId)).toBe(0n);
      } finally {
        await cleanup();
      }
    },
  );
});
