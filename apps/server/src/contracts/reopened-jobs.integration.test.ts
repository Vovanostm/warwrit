import { createHash, randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
  type CompanyCourseResponseDto,
  type CompanyOpeningOptionsResponseDto,
  type EncounterLeadershipDto,
  type FirstHuntReadResponseDto,
  type OrdinaryContractBoardDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';

import { readEncounterAccess } from '../encounters/access.js';
import { applyPendingFirstHuntTerminalEffects } from '../encounters/effects.js';
import { executeEncounterAiWake, listDueEncounterAiWakes } from '../encounters/executor.js';
import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { contractFixture } from './contract.fixture.js';

const { database, setCompanyLocation } = contractFixture();
const apps: ReturnType<typeof buildApp>[] = [];
const origin = 'http://127.0.0.1:3107';
const market = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const mill = { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' };
const opening = 'ci.m1.bounty-severny-dvor.01';
const second = 'ci.m1.bounty-severny-dvor.02';
const raiders = combat.FIRST_HUNT_INSTANCE_ID;
const parcel = 'ci.m1.ferry-nails.01';

type Company = Awaited<ReturnType<typeof found>>;
type Hunt = NonNullable<FirstHuntReadResponseDto['contract']>;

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

/** Sign in and create a company of three through the routes a player uses. */
async function found(worldId: string, app: ReturnType<typeof buildApp>, name: string) {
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
  const headers = { cookie: `warwrit_session=${token}`, origin };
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
async function playBattle(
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
    const wakes = (await listDueEncounterAiWakes(database!, new Date(Date.now() + 60_000))).filter(
      (wake) => wake.encounterId === encounterId,
    );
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
  // A company that lost its captain names a successor, as the player is asked to.
  for (const { headers } of companies) {
    const url = `/encounters/${encounterId}/leadership`;
    const read = await app.inject({ method: 'GET', url, headers });
    if (read.statusCode !== 200) continue;
    const leadership = read.json() as EncounterLeadershipDto;
    if (!leadership.required) continue;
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

/** Leave the foes alive and bold, but spent and one blow from death, so no result depends on luck. */
async function weakenRaiders(worldId: string) {
  await sql`
    update world_first_hunt_state set hostiles = (
      select jsonb_agg(
        jsonb_set(foe, '{currentPools}', foe -> 'currentPools' || jsonb_build_object(
          'health', 1, 'stamina', 0, 'morale', foe #> '{initialPools,morale}'
        )) order by ordinal
      )
      from jsonb_array_elements(hostiles) with ordinality as entry(foe, ordinal)
    ) where world_id = ${worldId}
  `.execute(database!);
}

async function foes(worldId: string) {
  const row = await database!
    .selectFrom('world_first_hunt_state')
    .select('hostiles')
    .where('world_id', '=', worldId)
    .executeTakeFirstOrThrow();
  return row.hostiles;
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

async function lesson(app: ReturnType<typeof buildApp>, { headers, companyId }: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/company/courses/kamenny-brod',
    headers: { ...headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId },
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<CompanyCourseResponseDto>().course;
}

async function startLesson(app: ReturnType<typeof buildApp>, company: Company) {
  const { courseId, learners, publicRevision } = await lesson(app, company);
  const { characterId, resourceIds } = learners[0]!;
  const response = await app.inject({
    method: 'POST',
    url: '/company/commands',
    headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: publicRevision,
      type: 'StartLearning',
      payload: { courseId, characterId, resourceIds },
    },
  });
  expect(response.statusCode, response.body).toBe(200);
}

async function job(app: ReturnType<typeof buildApp>, company: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: company.headers,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as OrdinaryContractBoardDto).contracts.find(
    ({ instanceId }) => instanceId === parcel,
  )!;
}

async function jobCommand(
  app: ReturnType<typeof buildApp>,
  company: Company,
  type: 'ACCEPT' | 'WITHDRAW' | 'STEP',
  stepId: string | null = null,
) {
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: company.headers,
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      instanceId: parcel,
      expectedRevision: (await job(app, company)).revision,
      type,
      stepId,
    },
  });
  return response.json() as { ok: boolean; code?: string; rewardQ?: string | null };
}

describe.skipIf(database === undefined)('jobs that open again (isolated PostgreSQL)', () => {
  it('gives No 09 to another company after the first one loses and leaves', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const helper = await found(worldId, app, 'Helper');
    for (const company of [first, next, helper])
      await setCompanyLocation(worldId, company.companyId, market);

    expect(await huntCommand(app, first, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await huntCommand(app, next, raiders, 'ACCEPT')).toMatchObject({ ok: false });
    await setCompanyLocation(worldId, first.companyId, mill);
    expect(await huntCommand(app, first, raiders, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(app, first, raiders))!;
    expect(await huntCommand(app, first, raiders, 'LEAVE')).toMatchObject({ ok: false });
    await playBattle(app, [first], encounterId!, true);
    await weakenRaiders(worldId);
    const survivors = await foes(worldId);

    // Help is possible after a lost battle, and the helper keeps the job when the owner leaves.
    expect(await huntCommand(app, helper, raiders, 'HELP')).toMatchObject({ ok: true });
    expect(await huntCommand(app, first, raiders, 'LEAVE')).toMatchObject({ ok: true });
    expect(await hunt(app, helper, raiders)).toMatchObject({ yourRole: 'OWNER' });
    expect(await huntCommand(app, helper, raiders, 'LEAVE')).toMatchObject({ ok: true });

    const offer = (await hunt(app, next, raiders)) as Hunt;
    expect(offer).toMatchObject({ knownState: 'OFFERED', yourRole: 'NONE' });
    expect(offer.terminal).toBeUndefined();
    expect(offer.yourProof).toBeNull();
    expect(await huntCommand(app, next, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await foes(worldId)).toEqual(survivors);
    await setCompanyLocation(worldId, next.companyId, mill);
    await win(app, [next], raiders);
    expect(await huntCommand(app, next, raiders, 'PICKUP')).toMatchObject({ ok: true });
    await setCompanyLocation(worldId, next.companyId, market);
    // A lesson in the same town neither blocks the payment nor loses its own day.
    await setTick(worldId, 3000);
    await startLesson(app, next);
    await setTick(worldId, 4000);
    expect(await huntCommand(app, next, raiders, 'PRESENT')).toMatchObject({ ok: true });
    expect(await lesson(app, next)).toMatchObject({
      status: 'IN_PROGRESS',
      progress: { acceptedTicks: '1000' },
    });
    expect(await hunt(app, next, raiders)).toMatchObject({
      knownState: 'SETTLED',
      rewardReceived: true,
    });
    expect((await hunt(app, first, raiders))?.rewardReceived).toBeUndefined();
  }, 60_000);

  it('opens the job and the unpaid trophy of a finished company', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const finished = await found(worldId, app, 'Finished');
    const heir = await found(worldId, app, 'Heir');
    for (const company of [finished, heir])
      await setCompanyLocation(worldId, company.companyId, market);
    expect(await huntCommand(app, finished, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    await weakenRaiders(worldId);
    await setCompanyLocation(worldId, finished.companyId, mill);
    await win(app, [finished], raiders);
    expect(await huntCommand(app, finished, raiders, 'PICKUP')).toMatchObject({ ok: true });
    expect(await hunt(app, heir, raiders)).toMatchObject({ knownState: 'PROOF_HELD' });
    expect(await huntCommand(app, heir, raiders, 'ACCEPT')).toMatchObject({ ok: false });

    // The account has moved on, so the old company has no owner row any more.
    await endCompany(finished, true);
    expect(await hunt(app, heir, raiders)).toMatchObject({
      knownState: 'OFFERED',
      yourRole: 'NONE',
      yourProof: null,
    });
    expect(await huntCommand(app, heir, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await itemHolders(worldId, combat.FIRST_HUNT_PROOF_ID)).toEqual([]);
    await setCompanyLocation(worldId, heir.companyId, mill);
    expect(await huntCommand(app, heir, raiders, 'PICKUP')).toMatchObject({ ok: true });
    expect(await itemHolders(worldId, combat.FIRST_HUNT_PROOF_ID)).toEqual([heir.companyId]);
    await setCompanyLocation(worldId, heir.companyId, market);
    expect(await huntCommand(app, heir, raiders, 'PRESENT')).toMatchObject({ ok: true });
  }, 60_000);

  it('offers a parcel again after its return and after its carrier is finished', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const [first, second, third] = [
      await found(worldId, app, 'First'),
      await found(worldId, app, 'Second'),
      await found(worldId, app, 'Third'),
    ];
    for (const company of [first, second, third])
      await setCompanyLocation(worldId, company.companyId, market);

    expect(await jobCommand(app, first, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, first, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    expect(await jobCommand(app, first, 'WITHDRAW')).toMatchObject({ ok: true });
    expect(await job(app, second)).toMatchObject({ canAccept: false });
    expect(await jobCommand(app, first, 'STEP', 'return-cargo-after-withdrawal')).toMatchObject({
      ok: true,
      rewardQ: null,
    });

    expect(await job(app, second)).toMatchObject({ state: 'OFFERED', canAccept: true });
    expect(await jobCommand(app, second, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, second, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    expect(await job(app, third)).toMatchObject({ canAccept: false });
    await endCompany(second);

    expect(await job(app, third)).toMatchObject({ state: 'OFFERED', canAccept: true });
    expect(await jobCommand(app, third, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, third, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    await setCompanyLocation(worldId, third.companyId, {
      siteId: 'tikhaya-gat',
      areaId: 'tikhaya-gat-bank',
    });
    expect(await jobCommand(app, third, 'STEP', 'deliver-parcel')).toMatchObject({
      ok: true,
      rewardQ: '30000000',
    });
  }, 60_000);

  it('pays the opening fight in the founding yard and opens the next after pay and time', async () => {
    const worldId = randomUUID();
    let app = startServer(worldId);
    const company = await found(worldId, app, 'Opening');
    const rival = await found(worldId, app, 'Rival');
    const bounties = async (viewer: Company) =>
      (await huntList(app, viewer))
        .map(({ instanceId }) => instanceId)
        .filter((id) => id.includes('.bounty-'));

    // Founded a moment ago in Северный Двор: no travel, no waiting for the night.
    expect(await bounties(company)).toEqual([opening]);
    expect(await huntCommand(app, company, opening, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await huntCommand(app, rival, opening, 'HELP')).toMatchObject({ ok: true });
    await win(app, [company, rival], opening);
    const cash = async (viewer: Company) => {
      const row = await database!
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', viewer.companyId)
        .executeTakeFirstOrThrow();
      return combat
        .readCompanyCombatAggregateState(row.state)
        .economy.finance.wallets.filter(({ owner }) => owner.kind === 'COMPANY')
        .reduce((sum, { cashQ }) => sum + BigInt(cashQ), 0n);
    };
    const before = [await cash(company), await cash(rival)] as const;

    // Two claimants, one trophy, one payment.
    const pickups = await Promise.all(
      [company, rival].map((viewer) => huntCommand(app, viewer, opening, 'PICKUP')),
    );
    expect(pickups.filter(({ ok }) => ok)).toHaveLength(1);
    const winner = pickups[0]!.ok ? company : rival;
    const loser = winner === company ? rival : company;
    await setTick(worldId, 6500);
    expect(await bounties(rival)).not.toContain(second);
    const commandId = randomUUID();
    expect(await huntCommand(app, loser, opening, 'PRESENT')).toMatchObject({ ok: false });
    const publicRevision = (
      (
        await app.inject({
          method: 'GET',
          url: `/contracts/first-hunt?instanceId=${opening}`,
          headers: winner.headers,
        })
      ).json() as FirstHuntReadResponseDto
    ).publicRevision;
    const present = () =>
      app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: winner.headers,
        payload: {
          schemaVersion: 1,
          commandId,
          expectedPublicRevision: publicRevision,
          type: 'PRESENT',
          payload: { instanceId: opening },
        },
      });
    const paid = await Promise.all([present(), present()]);
    expect(paid.map((response) => response.json())).toEqual([paid[0]!.json(), paid[0]!.json()]);
    expect(paid[0]!.json()).toMatchObject({ ok: true });
    expect(await cash(loser)).toBeLessThanOrEqual(before[loser === company ? 0 : 1]);

    // Paid, but its day has not come: the clock stands before 6000.
    await setTick(worldId, 5900);
    expect(await bounties(rival)).not.toContain(second);
    await setTick(worldId, 6500);
    app = startServer(worldId);
    const list = await Promise.all([bounties(company), bounties(rival), bounties(rival)]);
    for (const ids of list)
      expect(ids.filter((id) => id.includes('severny-dvor'))).toEqual([opening, second]);
    expect((await present()).json()).toEqual(paid[0]!.json());
    const wallet = await database!
      .selectFrom('world_hunt_states')
      .select(['instance_id', 'wallet_q'])
      .where('world_id', '=', worldId)
      .where('instance_id', 'in', [opening, second])
      .orderBy('instance_id')
      .execute();
    expect(wallet).toEqual([
      { instance_id: opening, wallet_q: '0' },
      { instance_id: second, wallet_q: '45000000' },
    ]);
    // A newcomer sees the open job only, not the closed one.
    const late = await found(worldId, app, 'Late');
    expect((await bounties(late)).filter((id) => id.includes('severny-dvor'))).toEqual([second]);
  }, 60_000);
});
