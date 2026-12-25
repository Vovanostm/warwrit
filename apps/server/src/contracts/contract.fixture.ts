import { createHash } from 'node:crypto';
import {
  COMPANY_CATALOGUE_VERSION,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  COMPANY_SCHEMA_VERSION,
  readCompanyCombatAggregateState,
  type CompanyCombatAggregateState,
  type ContractPlace,
  type LocationRef,
} from '@warwrit/game-core';
import { createCompanyStateFixture } from '@warwrit/testkit';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';

const localIssuer = 'http://127.0.0.1:5557/dex';

function asLocation(place: ContractPlace | LocationRef): LocationRef {
  return 'kind' in place ? place : { kind: 'AT', ...place };
}

function atLocation(state: CompanyCombatAggregateState, location: LocationRef, cashQ?: string) {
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
          ? {
              ...finance,
              wallets: finance.wallets.map((wallet) => ({
                ...wallet,
                location,
                ...(cashQ !== undefined && wallet.owner.kind === 'COMPANY' ? { cashQ } : {}),
              })),
            }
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

// Only fresh companies get new IDs and starting funds. Moves use the persisted snapshot.
export function aggregateAt(
  worldId: string,
  companyId: string,
  place: ContractPlace | LocationRef,
  { prefix, cashQ }: { prefix?: string; cashQ?: string } = {},
) {
  const fixture = createCompanyStateFixture();
  const { lifecycle } = fixture.economy;
  const replaced = JSON.parse(
    JSON.stringify(fixture, (_key, value: unknown) => {
      if (value === lifecycle.worldId) return worldId;
      if (value === lifecycle.companyId) return companyId;
      if (prefix && typeof value === 'string' && value.startsWith('a-'))
        return `${prefix}-${value.slice(2)}`;
      return value;
    }),
  ) as CompanyCombatAggregateState;
  return atLocation(replaced, asLocation(place), cashQ);
}

// Each integration file owns its pool and closes it after its scenario-specific cleanup.
export function contractFixture() {
  const connectionString = process.env['WARWRIT_COMPANY_DATABASE_URL'];
  const database = connectionString === undefined ? undefined : createDatabase(connectionString);

  function config() {
    if (connectionString === undefined) throw new Error('company test database missing');
    return loadServerConfig({
      DATABASE_URL: connectionString,
      OIDC_ISSUER: localIssuer,
      OIDC_CLIENT_ID: 'warwrit-local',
      OIDC_CLIENT_SECRET: 'local-only-secret',
      OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
      PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
      HOST: '127.0.0.1',
      PORT: '3107',
    });
  }

  function createApp(worldId: string) {
    if (!database) throw new Error('company test database missing');
    return buildApp({
      identity: { config: config().identity!, database },
      company: { database, worldId },
    });
  }

  async function seedCompany(input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly accountId: string;
    readonly sessionToken: string;
    readonly state: CompanyCombatAggregateState;
    readonly issuer?: string;
    readonly startClock?: boolean;
    readonly subject?: string;
  }) {
    if (!database) throw new Error('company test database missing');
    const lifecycle = input.state.economy.lifecycle;
    if (input.startClock)
      await database
        .insertInto('world_campaign_clocks')
        .values({
          world_id: input.worldId,
          epoch_ms: String(Date.now()),
          starting_tick: lifecycle.campaignTick,
        })
        .onConflict((conflict) => conflict.column('world_id').doNothing())
        .execute();
    await database
      .insertInto('identity_accounts')
      .values({
        id: input.accountId,
        issuer: input.issuer ?? localIssuer,
        subject: input.subject ?? input.accountId,
      })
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

  async function setCompanyLocation(
    worldId: string,
    companyId: string,
    place: ContractPlace | LocationRef,
  ) {
    if (!database) throw new Error('company test database missing');
    const previous = await database
      .selectFrom('company_snapshots')
      .select(['state'])
      .where('world_id', '=', worldId)
      .where('company_id', '=', companyId)
      .executeTakeFirstOrThrow();
    const state = atLocation(readCompanyCombatAggregateState(previous.state), asLocation(place));
    await database
      .updateTable('company_snapshots')
      .set({ state })
      .where('world_id', '=', worldId)
      .where('company_id', '=', companyId)
      .executeTakeFirstOrThrow();
  }

  return { database, createApp, seedCompany, setCompanyLocation };
}
