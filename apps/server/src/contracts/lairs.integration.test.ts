import { randomUUID } from 'node:crypto';

import { huntProfile } from '@warwrit/game-core';
import {
  isFirstHuntReadResponse,
  type FirstHuntContractViewDto,
  type CompanyReadResponseDto,
  type HostileLootAvailabilityDto,
  type LocalRecruitOffersResponseDto,
  type OrdinaryContractBoardDto,
  type SupplyShopDto,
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

async function raids(worldId: string) {
  return await database!
    .selectFrom('settlement_raids')
    .select(['instance_id', 'robbed_site_id', 'campaign_day'])
    .where('world_id', '=', worldId)
    .orderBy('campaign_day')
    .orderBy('instance_id')
    .execute();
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

    // The opening fight holds the sheepfold, so six other places open.
    const born = ['meadow', 'landing', 'gate', 'ferry', 'oats', 'pack'].map(
      (name) => `ci.m1.lair-${name}.0.1.2`,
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

    const landing = 'ci.m1.lair-landing.0.1.2';
    await goTo(first, place(landing, 'issuerLocation'));
    await goTo(next, place(landing, 'issuerLocation'));
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    const seen = (await hunt(app, next, 'ci.m1.lair-ferry.0.1.2'))!;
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
      'ci.m1.lair-ferry.0.2.2',
      'ci.m1.lair-gate.0.2.2',
      landing,
      'ci.m1.lair-meadow.0.1.2',
      'ci.m1.lair-oats.0.2.2',
      'ci.m1.lair-pack.0.2.2',
    ];
    expect((await lairs(other, next)).toSorted()).toEqual(grown);
    expect((await storedLairs(worldId)).map((row) => row.instance_id)).toEqual(grown);
    expect(await hunt(app, next, seen.instanceId)).toBeNull();
    expect((await hunt(app, first, landing))!.lair).toMatchObject({ days: 1, growing: false });
    expect(await huntCommand(app, next, 'ci.m1.lair-ferry.0.2.2', 'ACCEPT')).toMatchObject({
      ok: true,
    });
    // An ID nobody opened creates nothing.
    expect(
      await acceptSeen(app, next, { ...seen, instanceId: 'ci.m1.lair-stray.1.1.2' }),
    ).toMatchObject({ ok: false });
    expect(await storedLairs(worldId)).toHaveLength(6);
  }, 60_000);

  it('pays whoever brings the trophy, once, and opens the place again in its turn', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const third = await found(worldId, app, 'Third');
    // The opening bounty closes one of twelve places, and eight companies keep eight others in use.
    for (const name of ['Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'])
      await found(worldId, app, name);
    const landing = 'ci.m1.lair-landing.0.1.2';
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
    expect((await cash(next)) - before).toBeLessThanOrEqual(110_000_000n);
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

    // The victory stays on the winner's board only. The place itself is empty.
    const landings = async (server: App, company: Company) =>
      (await lairs(server, company)).filter((id) => id.includes('landing'));
    expect(await landings(app, next)).toEqual([landing]);
    expect(await landings(app, first)).toEqual([]);
    expect(await landings(app, third)).toEqual([]);

    // Places that never had a lair come first, so this one has its turn after two days.
    await setTick(worldId, 4000);
    const reopened = 'ci.m1.lair-landing.4.1.2';
    expect(await landings(app, third)).toEqual([reopened]);
    const restarted = startServer(worldId);
    expect(await landings(restarted, third)).toEqual([reopened]);
    expect((await landings(restarted, next)).toSorted()).toEqual([landing, reopened]);
    expect(await hunt(restarted, third, reopened)).toMatchObject({
      knownState: 'OFFERED',
      terms: { rewardQ: '110000000' },
    });
  }, 60_000);

  it('gives the turn to another place when both sides fell and left no trophy', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Fallen');
    const gate = 'ci.m1.lair-gate.0.1.2';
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
    expect(await lairs(app, company)).toHaveLength(5);
    await setTick(worldId, 1000);
    const next = await lairs(app, company);
    expect(next).toHaveLength(6);
    expect(next).toContain('ci.m1.lair-burial.1.1.2');
  }, 60_000);

  it('robs the settlement that nobody helped and opens another weak lair later', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const gat = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
    const news = async (server: App, company: Company) =>
      (
        await server.inject({ method: 'GET', url: '/contracts/board', headers: company.headers })
      ).json<OrdinaryContractBoardDto>().situations;
    const rationQ = async (company: Company) =>
      (
        await app.inject({
          method: 'GET',
          url: '/company/supplies/tikhaya-gat',
          headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
        })
      ).json<SupplyShopDto>().rationPriceQ;
    const recruits = async (company: Company) =>
      (
        await app.inject({
          method: 'GET',
          url: '/company/recruits/tikhaya-gat',
          headers: company.headers,
        })
      ).json<LocalRecruitOffersResponseDto>();
    await lairs(app, first);
    await goTo(first, gat);
    await goTo(next, gat);

    // The camp at the landing stands at its last step on days 2 and 3.
    await setTick(worldId, 2000);
    const landing = 'ci.m1.lair-landing.0.3.2';
    expect(await lairs(app, first)).toContain(landing);
    expect((await hunt(app, first, landing))!.lair).toMatchObject({
      growing: false,
      raidsTomorrow: false,
    });
    expect((await hunt(app, first, 'ci.m1.lair-meadow.0.1.2'))!.lair).not.toHaveProperty(
      'raidsTomorrow',
    );
    // The road band of the gate needs one day less, and its people pay from another settlement.
    expect(await news(app, first)).toEqual([{ kind: 'EVE', siteId: 'kamenny-brod', daysLeft: 1 }]);
    expect(await rationQ(first)).toBe('4000000');

    await setTick(worldId, 3000);
    const seen = (await hunt(app, next, landing))!;
    expect(seen.lair).toMatchObject({ raidsTomorrow: true });
    expect(await lairs(app, first)).not.toContain('ci.m1.lair-gate.0.2.2');
    expect(await news(app, first)).toEqual([
      { kind: 'EVE', siteId: 'bereznyak', daysLeft: 1 },
      { kind: 'EVE', siteId: 'tikhaya-gat', daysLeft: 1 },
      { kind: 'ROBBED', siteId: 'kamenny-brod', daysLeft: 2, helpFrom: 'tikhaya-gat' },
    ]);
    expect(await rationQ(first)).toBe('5000000');
    // Today nobody leaves home, and the order of an old page is refused too.
    const { closedBy, offers } = await recruits(first);
    expect(closedBy).toBe('EVE');
    const hire = async (company: Company) => {
      const headers = { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId };
      const { company: view } = (
        await app.inject({ method: 'GET', url: '/company', headers })
      ).json<CompanyReadResponseDto>();
      const response = await app.inject({
        method: 'POST',
        url: '/company/commands',
        headers,
        payload: {
          schemaVersion: 2,
          commandId: randomUUID(),
          expectedPublicRevision: view!.revision,
          type: 'Recruit',
          payload: { offerId: offers[0]!.offerId, offerRevision: offers[0]!.offerRevision },
        },
      });
      return response.json();
    };
    expect(await hire(first)).toMatchObject({ ok: false, code: 'OUT_OF_STOCK' });

    // Both lairs of this settlement are due. Whoever takes the order of one holds it back.
    const ferry = 'ci.m1.lair-ferry.0.3.2';
    expect(await huntCommand(app, first, ferry, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await news(app, first)).toContainEqual({
      kind: 'EVE',
      siteId: 'tikhaya-gat',
      daysLeft: 1,
    });

    await setTick(worldId, 4000);
    const views = await Promise.all([
      lairs(app, first),
      lairs(other, next),
      lairs(other, first),
      lairs(app, next),
    ]);
    for (const view of views) {
      expect(view).not.toContain(landing);
      expect(view).toContain(ferry);
    }
    expect(await raids(worldId)).toEqual([
      { instance_id: 'ci.m1.lair-gate.0.2.2', robbed_site_id: 'kamenny-brod', campaign_day: 3 },
      { instance_id: landing, robbed_site_id: 'tikhaya-gat', campaign_day: 4 },
      // The boars left on the same day. One raid a day succeeds, so they only trampled a fence.
      { instance_id: 'ci.m1.lair-oats.0.3.2', robbed_site_id: null, campaign_day: 4 },
    ]);
    // Its reward left the world with it, and nobody can sign for it any more.
    expect((await storedLairs(worldId)).map((row) => row.instance_id)).not.toContain(landing);
    expect(await acceptSeen(app, next, seen)).toMatchObject({ ok: false, code: 'TERMS_CHANGED' });
    expect(await rationQ(next)).toBe('5000000');
    // The pack comes tomorrow, so people still hide until a company takes its order.
    expect((await recruits(next)).closedBy).toBe('EVE');
    expect(await huntCommand(app, next, 'ci.m1.lair-pack.0.4.2', 'ACCEPT')).toMatchObject({
      ok: true,
    });
    expect((await recruits(next)).closedBy).toBeUndefined();
    expect(await hire(next)).toMatchObject({ ok: true });

    // The ferry goes too once its order is given up. The pack waits for the company that took it.
    expect(await huntCommand(app, first, ferry, 'LEAVE')).toMatchObject({ ok: true });
    await setTick(worldId, 5000);
    await lairs(app, first);
    expect((await raids(worldId)).map((raid) => raid.instance_id)).toEqual([
      'ci.m1.lair-gate.0.2.2',
      landing,
      'ci.m1.lair-oats.0.3.2',
      ferry,
    ]);

    // Nobody looked for a week. The raids of that week are over, one a day at most, and the places
    // have their turns again, with weak lairs only.
    const before = (await raids(worldId)).length;
    await setTick(worldId, 12_000);
    await lairs(app, first);
    const week = (await raids(worldId)).slice(before);
    expect(week.length).toBeGreaterThan(2);
    expect(week.every((raid) => raid.campaign_day < 12)).toBe(true);
    const robberies = week.filter((raid) => raid.robbed_site_id !== null);
    expect(robberies).toHaveLength(new Set(week.map((raid) => raid.campaign_day)).size);
    expect(await news(app, first)).not.toContainEqual(expect.objectContaining({ kind: 'ROBBED' }));
    const restarted = startServer(worldId);
    const open = (await lairs(restarted, next)).map((id) => id.split('.'));
    expect(open.length).toBeGreaterThanOrEqual(6);
    expect(new Set(open.map((parts) => parts[3]))).toContain('12');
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
    const around = ['burial', 'ferry', 'gate', 'night-fold', 'oats', 'pack'].map(
      (name) => `ci.m1.lair-${name}.9.1.2`,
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
      [wolves, opening, camp, ...around, 'ci.m1.lair-meadow.9.1.2'].toSorted(),
    );
    expect(await hunt(app, company, camp)).toMatchObject({ knownState: 'OFFERED' });
  }, 60_000);

  it('keeps the board open when a later build left work here that this one does not know', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const landing = 'ci.m1.lair-landing.0.1.2';
    const order = 'ci.m1.heavy-kamenny-brod-veterans.0.2';
    expect(await lairs(app, first)).toContain(landing);
    await goTo(first, place(landing, 'issuerLocation'));
    expect(await huntCommand(app, first, landing, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(first, place(landing, 'objectiveLocation'));
    await weaken(worldId, landing);
    await win(app, [first], landing);

    for (const [known, profileId, later] of [
      [landing, 'ct.m1.lair-tomorrow.v1', 'ci.m1.lair-tomorrow.0.1.2'],
      [order, 'ct.m1.heavy-kamenny-brod-tomorrow.v1', 'ci.m1.heavy-kamenny-brod-tomorrow.0.2'],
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
      update encounter_admissions set instance_id = 'ci.m1.lair-tomorrow.0.1.2'
      where world_id = ${worldId} and instance_id = ${landing}
    `.execute(database!);

    for (const company of [first, next])
      expect((await huntList(app, company)).map(({ instanceId }) => instanceId)).toContain(order);
  }, 60_000);
});
