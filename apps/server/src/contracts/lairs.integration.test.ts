import { randomUUID } from 'node:crypto';

import { huntProfile } from '@warwrit/game-core';
import {
  isFirstHuntReadResponse,
  type FirstHuntContractViewDto,
  type HostileLootAvailabilityDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { ensureHuntGenesisInTransaction } from './first-hunt-runtime.js';
import { huntFixture, type Company } from './hunt.fixture.js';

const {
  database,
  setCompanyLocation,
  cash,
  startServer,
  found,
  hunt,
  huntList,
  huntCommand,
  playBattle,
  win,
  weaken,
  setTick,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

const place = (instanceId: string, side: 'issuerLocation' | 'objectiveLocation') =>
  huntProfile(instanceId)![side];

async function lairs(app: App, company: Company) {
  return (await huntList(app, company))
    .map(({ instanceId }) => instanceId)
    .filter((id) => id.includes('.lair-'));
}

/** Lair rows as stored: each has a contract, a world state and exactly its own pay. */
async function storedLairs(worldId: string) {
  const { rows } = await sql<{ readonly instance_id: string; readonly wallet_q: string }>`
    select c.instance_id, h.wallet_q
    from contract_instances c
    full join world_hunt_states h using (world_id, instance_id)
    where world_id = ${worldId} and instance_id like 'ci.m1.lair-%'
    order by instance_id
  `.execute(database!);
  return rows;
}

/** Sends ACCEPT for the terms the player has on screen, however old they are. */
async function acceptSeen(app: App, company: Company, seen: FirstHuntContractViewDto) {
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/commands',
    headers: company.headers,
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      expectedPublicRevision: '0',
      type: 'ACCEPT',
      payload: { instanceId: seen.instanceId, termsDigest: seen.termsDigest },
    },
  });
  return response.json() as { ok: boolean; code?: string };
}

async function goTo(company: Company, location: { siteId: string; areaId: string }) {
  await setCompanyLocation(company.worldId, company.companyId, location);
}

/** Opens a battle and walks out of it. */
async function lose(app: App, company: Company, instanceId: string) {
  expect(await huntCommand(app, company, instanceId, 'JOIN')).toMatchObject({ ok: true });
  const { encounterId } = (await hunt(app, company, instanceId))!;
  await playBattle(app, [company], encounterId!, true);
}

describe.skipIf(database === undefined)('lairs (isolated PostgreSQL)', () => {
  it('opens one set for parallel readers and grows only what nobody took', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');

    // The opening fight holds the sheepfold, so five other places open.
    const born = ['meadow', 'landing', 'gate', 'ferry', 'pack'].map(
      (name) => `ci.m1.lair-${name}.0.1`,
    );
    const views = await Promise.all([
      lairs(app, first),
      lairs(other, next),
      lairs(app, next),
      lairs(other, first),
    ]);
    for (const view of views) expect(view.toSorted()).toEqual(born.toSorted());
    expect(await storedLairs(worldId)).toEqual(
      born.toSorted().map((instance_id) => ({
        instance_id,
        wallet_q: huntProfile(instance_id)!.rewardQ,
      })),
    );

    const landing = 'ci.m1.lair-landing.0.1';
    await goTo(first, place(landing, 'issuerLocation'));
    await goTo(next, place(landing, 'issuerLocation'));
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    const seen = (await hunt(app, next, 'ci.m1.lair-ferry.0.1'))!;
    expect(seen).toMatchObject({
      knownState: 'OFFERED',
      lair: {
        foes: [
          { kind: 'AXEMAN', count: 1 },
          { kind: 'HEAVY', count: 1 },
        ],
        days: 0,
        growing: true,
        advice: 'THREE',
      },
    });

    // A day later the camp has grown. The order for yesterday's pay is refused.
    await setTick(worldId, 1000);
    const [accepted] = await Promise.all([
      acceptSeen(app, next, seen),
      lairs(other, first),
      lairs(app, first),
    ]);
    expect(accepted).toMatchObject({ ok: false, code: 'TERMS_CHANGED' });
    const grown = [
      'ci.m1.lair-ferry.0.2',
      'ci.m1.lair-gate.0.2',
      landing,
      'ci.m1.lair-meadow.0.1',
      'ci.m1.lair-pack.0.2',
    ];
    expect((await lairs(other, next)).toSorted()).toEqual(grown);
    expect((await storedLairs(worldId)).map((row) => row.instance_id)).toEqual(grown);
    expect(await hunt(app, next, seen.instanceId)).toBeNull();
    expect((await hunt(app, first, landing))!.lair).toMatchObject({ days: 1, growing: false });
    expect(await huntCommand(app, next, 'ci.m1.lair-ferry.0.2', 'ACCEPT')).toMatchObject({
      ok: true,
    });
    // An ID nobody opened creates nothing.
    expect(
      await acceptSeen(app, next, { ...seen, instanceId: 'ci.m1.lair-stray.1.1' }),
    ).toMatchObject({ ok: false });
    expect(await storedLairs(worldId)).toHaveLength(5);
  }, 60_000);

  it('pays whoever brings the trophy, once, and opens the place again next day', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const third = await found(worldId, app, 'Third');
    // The opening bounty closes one of nine places, and eight companies keep the rest in use.
    for (const name of ['Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'])
      await found(worldId, app, name);
    const landing = 'ci.m1.lair-landing.0.1';
    expect(await lairs(app, first)).toContain(landing);
    await goTo(first, place(landing, 'issuerLocation'));
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    for (const company of [first, next]) await goTo(company, place(landing, 'objectiveLocation'));

    // While the battle runs, nobody else can take the reward.
    expect(await huntCommand(app, first, landing, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(app, first, landing))!;
    expect(await huntCommand(app, next, landing, 'ACCEPT')).toMatchObject({ ok: false });
    await playBattle(app, [first], encounterId!, true);

    // The first company lost but keeps the order. The next one takes it on the spot.
    expect(await hunt(app, first, landing)).toMatchObject({ yourRole: 'OWNER' });
    expect(await huntCommand(app, next, landing, 'ACCEPT')).toMatchObject({ ok: true });
    const takenOver = (await huntList(app, first)).find((entry) => entry.instanceId === landing)!;
    expect(takenOver).toMatchObject({
      yourRole: 'NONE',
      knownState: 'ACTIVE',
      lair: { takenOver: true },
    });
    expect(
      isFirstHuntReadResponse({ schemaVersion: 1, publicRevision: '9', contract: takenOver }),
    ).toBe(true);
    expect(await huntCommand(app, first, landing, 'JOIN')).toMatchObject({ ok: false });
    // It can take the reward back, and the other company learns of it the same way.
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    expect((await hunt(app, next, landing))!.lair).toMatchObject({ takenOver: true });
    expect(await huntCommand(app, next, landing, 'ACCEPT')).toMatchObject({ ok: true });

    await setTick(worldId, 2500);
    await weaken(worldId, landing);
    await win(app, [next], landing);
    const lootUrl = `/company/hostile-loot/${landing}`;
    const headers = { ...next.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: next.companyId };
    const loot = (
      await app.inject({ method: 'GET', url: lootUrl, headers })
    ).json<HostileLootAvailabilityDto>();
    const source = loot.sources[0]!;
    const taken = await app.inject({
      method: 'POST',
      url: `${lootUrl}/pickup`,
      headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: loot.publicRevision,
        instanceId: landing,
        hostileId: source.hostileId,
        itemId: source.items[0]!.itemId,
        toContainerId: loot.targetContainerIds[0]!,
      },
    });
    expect(taken.json(), taken.body).toMatchObject({ ok: true });
    // The company that lost here earlier still stands by, but this victory was not its own.
    const others = { ...first.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: first.companyId };
    expect(
      (await app.inject({ method: 'GET', url: lootUrl, headers: others })).json(),
    ).toMatchObject({ sources: [] });

    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: false });
    expect(await huntCommand(app, next, landing, 'PICKUP')).toMatchObject({ ok: true });
    await goTo(next, place(landing, 'issuerLocation'));
    const before = await cash(next);
    const presented = await Promise.all([
      huntCommand(app, next, landing, 'PRESENT'),
      huntCommand(app, next, landing, 'PRESENT'),
    ]);
    expect(presented.filter(({ ok }) => ok)).toHaveLength(1);
    // The day's wages may leave in the same step, but the reward arrives once.
    expect((await cash(next)) - before).toBeGreaterThan(0n);
    expect((await cash(next)) - before).toBeLessThanOrEqual(55_000_000n);
    expect(await storedLairs(worldId)).toContainEqual({ instance_id: landing, wallet_q: '0' });
    expect(await hunt(app, next, landing)).toMatchObject({
      knownState: 'SETTLED',
      rewardReceived: true,
    });

    // Spoils name their foe at length, and the trader still buys them.
    await goTo(next, { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' });
    const { itemId } = source.items[0]!;
    const sale = async () => {
      const url = '/company/equipment-market/kamenny-brod';
      const market = (await app.inject({ method: 'GET', url, headers })).json();
      const payload = {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedRevision: market.publicRevision,
        shopRevision: market.revision,
        itemId,
      };
      return (await app.inject({ method: 'POST', url: `${url}/sell`, headers, payload })).json();
    };
    expect(JSON.stringify(['equipment-sale', itemId]).length).toBeGreaterThan(256);
    expect(await sale()).toMatchObject({ ok: true });
    expect(await sale()).toMatchObject({ ok: false });

    // The victory stays on the winner's board only. The place itself rests until tomorrow.
    const landings = async (server: App, company: Company) =>
      (await lairs(server, company)).filter((id) => id.includes('landing'));
    expect(await landings(app, next)).toEqual([landing]);
    expect(await landings(app, first)).toEqual([]);
    expect(await landings(app, third)).toEqual([]);

    await setTick(worldId, 3000);
    const reopened = 'ci.m1.lair-landing.3.1';
    expect(await landings(app, third)).toEqual([reopened]);
    const restarted = startServer(worldId);
    expect(await landings(restarted, third)).toEqual([reopened]);
    expect((await landings(restarted, next)).toSorted()).toEqual([landing, reopened]);
    expect(await hunt(restarted, third, reopened)).toMatchObject({
      knownState: 'OFFERED',
      terms: { rewardQ: '55000000' },
    });
  }, 60_000);

  it('gives the turn to another place when both sides fell and left no trophy', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Fallen');
    const gate = 'ci.m1.lair-gate.0.1';
    await lairs(app, company);
    await goTo(company, place(gate, 'issuerLocation'));
    expect(await huntCommand(app, company, gate, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(company, place(gate, 'objectiveLocation'));
    await lose(app, company, gate);
    expect(await lairs(app, company)).toContain(gate);
    await sql`
      update world_hunt_states set hostiles = (
        select jsonb_agg(jsonb_set(foe, '{currentPools,health}', '0'))
        from jsonb_array_elements(hostiles) foe
      ) where world_id = ${worldId} and instance_id = ${gate}
    `.execute(database!);

    expect(await lairs(app, company)).not.toContain(gate);
    expect(await huntCommand(app, company, gate, 'LEAVE')).toMatchObject({ ok: true });
    expect(await huntCommand(app, company, gate, 'ACCEPT')).toMatchObject({ ok: false });
    expect(await lairs(app, company)).toHaveLength(4);
    await setTick(worldId, 1000);
    const next = await lairs(app, company);
    expect(next).toHaveLength(5);
    expect(next).toContain('ci.m1.lair-night-fold.1.1');
  }, 60_000);

  it('keeps the bounties of an older world and opens lairs around them', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Old');
    const [wolves, camp] = ['ci.m1.bounty-bereznyak.01', 'ci.m1.bounty-tikhaya-gat.01'];
    await database!.transaction().execute(async (transaction) => {
      for (const id of [wolves, camp])
        await ensureHuntGenesisInTransaction(transaction, worldId, huntProfile(id)!);
    });
    await setTick(worldId, 9000);
    const board = async () =>
      (await huntList(app, company))
        .map(({ instanceId }) => instanceId)
        .filter((id) => /\.(?:lair|bounty)-/.test(id))
        .toSorted();
    const opening = 'ci.m1.bounty-severny-dvor.01';
    const around = ['ferry', 'gate', 'night-fold', 'pack', 'stray'].map(
      (name) => `ci.m1.lair-${name}.9.1`,
    );
    expect(await board()).toEqual([wolves, opening, camp, ...around]);

    await goTo(company, place(wolves, 'issuerLocation'));
    expect(await huntCommand(app, company, wolves, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(company, place(wolves, 'objectiveLocation'));
    await weaken(worldId, wolves);
    await win(app, [company], wolves);
    expect(await huntCommand(app, company, wolves, 'PICKUP')).toMatchObject({ ok: true });
    expect(await board()).toEqual([wolves, opening, camp, ...around]);
    await goTo(company, place(wolves, 'issuerLocation'));
    expect(await huntCommand(app, company, wolves, 'PRESENT')).toMatchObject({ ok: true });

    // Its payer has a lair now. The camp still waits for its own bounty.
    expect(await board()).toEqual(
      [wolves, opening, camp, ...around, 'ci.m1.lair-meadow.9.1'].toSorted(),
    );
    expect(await hunt(app, company, camp)).toMatchObject({ knownState: 'OFFERED' });
  }, 60_000);

  it('keeps the board open when a later build left work here that this one does not know', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const landing = 'ci.m1.lair-landing.0.1';
    const order = 'ci.m1.heavy-kamenny-brod-veterans.0';
    expect(await lairs(app, first)).toContain(landing);
    await goTo(first, place(landing, 'issuerLocation'));
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(first, place(landing, 'objectiveLocation'));
    await weaken(worldId, landing);
    await win(app, [first], landing);

    for (const [known, profileId, later] of [
      [landing, 'ct.m1.lair-tomorrow.v1', 'ci.m1.lair-tomorrow.0.1'],
      [order, 'ct.m1.heavy-kamenny-brod-tomorrow.v1', 'ci.m1.heavy-kamenny-brod-tomorrow.0'],
    ] as const)
      for (const table of ['contract_instances', 'world_hunt_states'] as const)
        await sql`
          insert into ${sql.table(table)}
          select (jsonb_populate_record(row, jsonb_build_object(
            'instance_id', ${later}::text, 'profile_id', ${profileId}::text, 'wallet_id', ${later}::text
          ))).*
          from ${sql.table(table)} as row
          where world_id = ${worldId} and instance_id = ${known}
        `.execute(database!);
    await sql`
      update encounter_admissions set instance_id = 'ci.m1.lair-tomorrow.0.1'
      where world_id = ${worldId} and instance_id = ${landing}
    `.execute(database!);

    for (const company of [first, next])
      expect((await huntList(app, company)).map(({ instanceId }) => instanceId)).toContain(order);
  }, 60_000);
});
