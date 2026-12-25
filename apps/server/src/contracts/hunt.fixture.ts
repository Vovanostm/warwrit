import { createHash, randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import type {
  CompanyOpeningOptionsResponseDto,
  EncounterLeadershipDto,
  FirstHuntReadResponseDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { afterAll, expect } from 'vitest';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { readEncounterAccess } from '../encounters/access.js';
import { applyPendingFirstHuntTerminalEffects } from '../encounters/effects.js';
import { executeEncounterAiWake, listDueEncounterAiWakes } from '../encounters/executor.js';
import { contractFixture } from './contract.fixture.js';

const origin = 'http://127.0.0.1:3107';

export interface Company {
  readonly worldId: string;
  readonly accountId: string;
  readonly headers: { readonly cookie: string; readonly origin: string };
  readonly companyId: string;
}

/** Past work, in the shape that its payment leaves behind. */
export const paid = (crowns: number) => ({
  type: 'ContractRewardPaid',
  instanceId: 'ci.m1.watch-letter.01',
  rewardQ: `${crowns}000000`,
});

/** Plays hunts through the public routes over a real database. */
export function huntFixture() {
  const { database, setCompanyLocation } = contractFixture();
  const apps: ReturnType<typeof buildApp>[] = [];

  afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await database?.destroy();
  });

  /** A fresh server over the same database, as after a restart. */
  function startServer(worldId: string) {
    const config = loadServerConfig({
      DATABASE_URL: process.env['WARWRIT_COMPANY_DATABASE_URL'],
      OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
      OIDC_CLIENT_ID: 'warwrit-local',
      OIDC_CLIENT_SECRET: 'local-only-secret',
      OIDC_REDIRECT_URI: `${origin}/auth/callback`,
      PUBLIC_ORIGIN: origin,
      HOST: '127.0.0.1',
      PORT: '3107',
    });
    const app = buildApp({
      identity: { config: config.identity!, database: database! },
      company: { database: database!, worldId },
      encounters: { database: database! },
    });
    apps.push(app);
    return app;
  }

  async function signIn() {
    const accountId = randomUUID();
    const token = randomUUID();
    await database!
      .insertInto('identity_accounts')
      .values({ id: accountId, issuer: `reopened-${accountId}`, subject: accountId })
      .execute();
    await database!
      .insertInto('identity_sessions')
      .values({
        token_digest: createHash('sha256').update(token).digest(),
        account_id: accountId,
        expires_at: new Date(Date.now() + 600_000),
      })
      .execute();
    return { accountId, headers: { cookie: `warwrit_session=${token}`, origin } };
  }

  /** Create a company of three through the routes a player uses. */
  async function found(
    worldId: string,
    app: ReturnType<typeof buildApp>,
    name: string,
    account?: Pick<Company, 'accountId' | 'headers'>,
  ) {
    const { accountId, headers } = account ?? (await signIn());
    const options = await app.inject({
      method: 'POST',
      url: '/company/opening-options',
      headers,
      payload: {},
    });
    expect(options.statusCode, options.body).toBe(200);
    const start = (options.json() as CompanyOpeningOptionsResponseDto).opening;
    const created = await app.inject({
      method: 'POST',
      url: '/company/commands',
      headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        type: 'CreateCompany',
        payload: {
          originId: start.origin.id,
          cultureId: start.culture.id,
          homelandId: start.homeland.id,
          familyStoryId: start.familyStory.id,
          leaderInput: { ...start.leaderDefaults, birthName: name },
          candidateSetId: start.candidateSetId,
          selectedCandidateIds: start.candidates.slice(0, 2).map((entry) => entry.characterId),
          name,
          bannerId: start.bannerId,
        },
      },
    });
    expect(created.statusCode, created.body).toBe(201);
    return { worldId, accountId, headers, companyId: start.companyId };
  }

  async function hunt(app: ReturnType<typeof buildApp>, company: Company, instanceId: string) {
    const response = await app.inject({
      method: 'GET',
      url: `/contracts/first-hunt?instanceId=${instanceId}`,
      headers: company.headers,
    });
    expect(response.statusCode, response.body).toBe(200);
    return (response.json() as FirstHuntReadResponseDto | null)?.contract ?? null;
  }

  async function huntList(app: ReturnType<typeof buildApp>, company: Company) {
    const response = await app.inject({
      method: 'GET',
      url: '/contracts/hunts',
      headers: company.headers,
    });
    expect(response.statusCode, response.body).toBe(200);
    return (response.json() as { hunts: FirstHuntReadResponseDto[] }).hunts.map(
      ({ contract }) => contract!,
    );
  }

  async function huntCommand(
    app: ReturnType<typeof buildApp>,
    company: Company,
    instanceId: string,
    type: 'ACCEPT' | 'HELP' | 'LEAVE' | 'JOIN' | 'PICKUP' | 'PRESENT',
    commandId: string = randomUUID(),
  ) {
    const read = await app.inject({
      method: 'GET',
      url: `/contracts/first-hunt?instanceId=${instanceId}`,
      headers: company.headers,
    });
    const { publicRevision, contract } = read.json() as FirstHuntReadResponseDto;
    const response = await app.inject({
      method: 'POST',
      url: '/contracts/commands',
      headers: company.headers,
      payload: {
        schemaVersion: 1,
        commandId,
        expectedPublicRevision: publicRevision,
        type,
        payload: {
          instanceId,
          ...(type === 'ACCEPT' || type === 'HELP' ? { termsDigest: contract!.termsDigest } : {}),
          ...(type === 'PICKUP' ? { toContainerId: contract!.pickupTargets[0]!.containerId } : {}),
        },
      },
    });
    return response.json() as { ok: boolean; code?: string };
  }

  /** Play one battle through the public command route. Both sides use the game's own tactics. */
  async function playBattle(...battle: Parameters<typeof fight>) {
    await fight(...battle);
    const [app, companies, encounterId] = battle;
    await settle(app, companies, encounterId);
  }

  /** An open game reports all the time. On a slow machine a battle outlasts a player's silence. */
  const stayOnline = (companies: readonly Company[]) =>
    sql`
      update company_road_status as status
      set online_at_ms = greatest(status.online_at_ms, ${Date.now()}::bigint + clock.qa_offset_ms)
      from world_campaign_clocks as clock
      where clock.world_id = status.world_id
        and status.company_id in (${sql.join(companies.map(({ companyId }) => companyId))})
    `.execute(database!);

  async function fight(
    app: ReturnType<typeof buildApp>,
    companies: readonly Company[],
    encounterId: string,
    retreat = false,
  ) {
    for (let step = 0; step < 600; step += 1) {
      const row = await database!
        .selectFrom('encounters')
        .select(['status', 'state'])
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      if (row.status === 'resolved') break;
      await stayOnline(companies);
      const wakes = (
        await listDueEncounterAiWakes(database!, new Date(Date.now() + 60_000))
      ).filter((wake) => wake.encounterId === encounterId);
      if (wakes.length > 0) {
        for (const wake of wakes) await executeEncounterAiWake(database!, wake);
        continue;
      }
      const state = row.state as combat.BattleState;
      const activation = state.activation!;
      let headers: Company['headers'] | undefined;
      for (const company of companies) {
        const access = await readEncounterAccess(database!, company.accountId, encounterId);
        if (access?.controlGrant.actorActions?.actorId === activation.unitId)
          headers = company.headers;
      }
      const actor = state.units.find((unit) => unit.id === activation.unitId)!;
      const exit = state.sides
        .find((side) => side.id === actor.sideId)!
        .retreatHexes.map((hex) => `${hex.q},${hex.r}`);
      const onExit = exit.includes(`${actor.position.q},${actor.position.r}`);
      const way = combat
        .previewCombatMovement(state)
        .find(({ to }) => exit.includes(`${to.q},${to.r}`));
      const response = await app.inject({
        method: 'POST',
        url: '/encounters/commands',
        headers: headers!,
        payload: {
          version: 2,
          encounterId,
          commandId: randomUUID(),
          expectedRevision: state.revision,
          activationId: activation.id,
          actorId: activation.unitId,
          intent: !retreat
            ? { type: 'autoplay' }
            : onExit
              ? { type: 'retreat' }
              : way
                ? { type: 'move', to: way.to }
                : { type: 'autoplay' },
        },
      });
      expect(response.json(), response.body).toMatchObject({ status: 'accepted' });
    }
  }

  /** Close a finished battle. A company that lost its captain names a successor first. */
  async function settle(
    app: ReturnType<typeof buildApp>,
    companies: readonly Company[],
    encounterId: string,
  ) {
    for (const { headers } of companies) {
      const url = `/encounters/${encounterId}/leadership`;
      const read = await app.inject({ method: 'GET', url, headers });
      if (read.statusCode !== 200) continue;
      const leadership = read.json() as EncounterLeadershipDto;
      // When everyone fell, there is nobody to choose.
      if (!leadership.required || leadership.candidates.length === 0) continue;
      const chosen = await app.inject({
        method: 'POST',
        url,
        headers,
        payload: {
          version: 1,
          candidateId: leadership.candidates[0]!.characterId,
          mode: 'PERMANENT',
        },
      });
      expect(chosen.statusCode, chosen.body).toBe(202);
    }
    expect(await applyPendingFirstHuntTerminalEffects(database!)).toContain(encounterId);
  }

  /** Fight until the trophy drops. A foe may flee, and a beaten company must rest before a rematch. */
  async function win(
    app: ReturnType<typeof buildApp>,
    companies: readonly Company[],
    instanceId: string,
  ) {
    const battles: string[] = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      for (const company of companies)
        expect(await huntCommand(app, company, instanceId, 'JOIN')).toMatchObject({ ok: true });
      const { encounterId } = (await hunt(app, companies[0]!, instanceId))!;
      await playBattle(app, companies, encounterId!);
      if ((await hunt(app, companies[0]!, instanceId))?.knownState === 'PROOF_AVAILABLE') return;
      const { state } = await database!
        .selectFrom('encounters')
        .select('state')
        .where('id', '=', encounterId!)
        .executeTakeFirstOrThrow();
      battles.push(
        (state as combat.BattleState).units
          .map((unit) => `${unit.id.slice(0, 24)} ${unit.status} ${unit.health}/${unit.morale}`)
          .join(', '),
      );
      for (const company of companies) await rest(company);
    }
    throw new Error(`No trophy after five battles\n${battles.join('\n')}`);
  }

  /** Time returns a beaten company's nerve. Without it the company walks off the field at once. */
  async function rest({ worldId, companyId }: Company) {
    await sql`
      update company_snapshots set state = jsonb_set(state, '{economy,physical,vitals}', (
        select jsonb_agg(case when entry ? 'morale'
          then entry || jsonb_build_object('morale', ${combat.PHYSICAL_RULES.openingMorale}::int)
          else entry end order by ordinal)
        from jsonb_array_elements(state #> '{economy,physical,vitals}') with ordinality as v(entry, ordinal)
      )) where world_id = ${worldId} and company_id = ${companyId}
    `.execute(database!);
  }

  /**
   * Leave the foes alive and bold, but bare, spent and one blow from death, so no result depends
   * on luck. After a fight their stored gear has to agree with their armour, so it stays as it is.
   */
  async function weaken(worldId: string, instanceId: string) {
    const first = instanceId === combat.FIRST_HUNT_INSTANCE_ID;
    await sql`
      update ${sql.table(first ? 'world_first_hunt_state' : 'world_hunt_states')} set hostiles = (
        select jsonb_agg(
          jsonb_set(foe, '{currentPools}', foe -> 'currentPools' || jsonb_build_object(
            'health', 1, 'stamina', 0, 'morale', foe #> '{initialPools,morale}',
            'armor', case when foe ? 'gear' then foe #> '{currentPools,armor}' else '0' end
          )) order by ordinal
        )
        from jsonb_array_elements(hostiles) with ordinality as entry(foe, ordinal)
      ) where world_id = ${worldId} ${first ? sql`` : sql`and instance_id = ${instanceId}`}
    `.execute(database!);
  }

  /** Everyone in the company is gone. With `replaced`, the account then founded a new one. */
  async function endCompany(company: Company, replaced = false) {
    const { worldId, companyId } = company;
    await sql`
      update company_snapshots
      set state = jsonb_set(state, '{economy,lifecycle,company,runStatus}', '"GAME_OVER"')
      where world_id = ${worldId} and company_id = ${companyId}
    `.execute(database!);
    if (replaced)
      await database!
        .deleteFrom('company_account_owners')
        .where('world_id', '=', worldId)
        .where('company_id', '=', companyId)
        .execute();
  }

  async function itemHolders(worldId: string, itemId: string) {
    const { rows } = await sql<{ readonly company_id: string }>`
      select company_id from company_snapshots, jsonb_array_elements(state #> '{economy,physical,items}') item
      where world_id = ${worldId} and item ->> 'itemId' = ${itemId}
    `.execute(database!);
    return rows.map((row) => row.company_id);
  }

  async function setTick(worldId: string, tick: number) {
    await database!
      .updateTable('world_campaign_clocks')
      .set({ epoch_ms: String(Date.now()), starting_tick: String(tick) })
      .where('world_id', '=', worldId)
      .executeTakeFirstOrThrow();
  }

  async function cash({ worldId, companyId }: Company) {
    const row = await database!
      .selectFrom('company_snapshots')
      .select('state')
      .where('world_id', '=', worldId)
      .where('company_id', '=', companyId)
      .executeTakeFirstOrThrow();
    return combat
      .readCompanyCombatAggregateState(row.state)
      .economy.finance.wallets.filter(({ owner }) => owner.kind === 'COMPANY')
      .reduce((sum, { cashQ }) => sum + BigInt(cashQ), 0n);
  }

  /** Past work, as the server's own events. */
  async function remember({ worldId, companyId }: Company, events: readonly object[]) {
    const { canonical_revision: revision } = await database!
      .selectFrom('company_snapshots')
      .select('canonical_revision')
      .where('world_id', '=', worldId)
      .where('company_id', '=', companyId)
      .executeTakeFirstOrThrow();
    for (const event of events)
      await database!
        .insertInto('company_audit_events')
        .values({
          world_id: worldId,
          company_id: companyId,
          revision,
          event_id: randomUUID(),
          event: { schemaVersion: 1, ...event },
        })
        .execute();
  }

  return {
    database,
    remember,
    setCompanyLocation,
    cash,
    startServer,
    found,
    hunt,
    huntList,
    huntCommand,
    playBattle,
    fight,
    settle,
    win,
    rest,
    weaken,
    endCompany,
    itemHolders,
    setTick,
  };
}
