import { randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyReadResponseDto,
  type EquipmentMarketDto,
  type GearGoodId,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, type Company } from '../contracts/hunt.fixture.js';
import { gearSalesQuery, lastMarketTradeQuery } from './market-trades.js';

const {
  database,
  setCompanyLocation,
  startServer,
  found,
  hunt,
  huntList,
  huntCommand,
  playBattle,
  cash,
  setTick,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

const MARKET = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const crowns = (sum: number) => `${sum}000000`;

const goTo = ({ worldId, companyId }: Company, place: { siteId: string; areaId: string }) =>
  setCompanyLocation(worldId, companyId, place);

async function read<T>(app: App, company: Company, url: string): Promise<T> {
  const response = await app.inject({ method: 'GET', url, headers: company.headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as T;
}
const shop = (app: App, company: Company) =>
  read<SupplyShopDto>(app, company, '/company/supplies/kamenny-brod');
const shelf = async (app: App, company: Company, goodId: GearGoodId) =>
  (await shop(app, company)).gear!.find((offer) => offer.goodId === goodId)!;
const market = (app: App, company: Company) =>
  read<EquipmentMarketDto>(app, company, '/company/equipment-market/kamenny-brod');
const view = (app: App, company: Company) => read<CompanyReadResponseDto>(app, company, '/company');

async function post(app: App, company: Company, url: string, payload: object) {
  const headers = { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId };
  const response = await app.inject({ method: 'POST', url, headers, payload });
  return response.json() as { ok: boolean; code?: string };
}

async function order(app: App, company: Company, type: string, payload: object) {
  return {
    schemaVersion: 2,
    commandId: randomUUID(),
    expectedPublicRevision: (await view(app, company)).company!.revision,
    type,
    payload,
  };
}
const send = (app: App, company: Company, command: object) =>
  post(app, company, '/company/commands', command);

/** The order that the player gives while looking at this counter. */
async function purchase(app: App, company: Company, goodId: GearGoodId, seen?: SupplyShopDto) {
  const { gear, revision } = seen ?? (await shop(app, company));
  return order(app, company, 'BuySupplies', {
    siteId: 'kamenny-brod',
    goodId,
    quantity: 1,
    shopRevision: revision,
    unitPriceQ: gear!.find((offer) => offer.goodId === goodId)!.priceQ,
  });
}

async function sell(app: App, company: Company, itemId: string) {
  const { publicRevision, revision } = await market(app, company);
  return post(app, company, '/company/equipment-market/kamenny-brod/sell', {
    schemaVersion: 1,
    commandId: randomUUID(),
    expectedRevision: publicRevision,
    itemId,
    shopRevision: revision,
  });
}

describe.skipIf(database === undefined)('gear shop (isolated PostgreSQL)', () => {
  it('shares one finite shelf between companies and restocks it the next day', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const second = await found(worldId, app, 'Second');
    for (const company of [first, second]) await goTo(company, MARKET);

    const seen = await shop(app, second);
    expect(seen.gear!.map(({ goodId, left }) => [goodId, left])).toEqual([
      ...['sword', 'spear', 'raider-weapon', 'bow', 'great-weapon', 'shield'].map((id) => [id, 3]),
      ...['simple-helmet', 'padded-coat'].map((id) => [id, 3]),
      ...['war-axe', 'war-spear', 'leather-coat', 'kettle-helmet'].map((id) => [id, 1]),
    ]);
    expect(seen.gear!.find(({ goodId }) => goodId === 'leather-coat')).toEqual({
      goodId: 'leather-coat',
      priceQ: crowns(90),
      left: 1,
      weightG: 7000,
      fitsWagon: true,
      item: {
        itemId: 'shelf:leather-coat',
        definitionId: 'leather-coat',
        tier: 2,
        burden: 4,
        quantity: 1,
        currentCondition: 60,
        maximumCondition: 60,
        carrierCharacterId: null,
        equippedBy: null,
        slot: 'BODY',
      },
    });

    const before = await cash(first);
    const bow = await purchase(app, first, 'bow');
    const bought = await send(app, first, bow);
    expect(bought).toMatchObject({ ok: true });
    // The same order after a lost answer buys nothing more.
    expect(await send(app, first, bow)).toEqual(bought);
    expect(before - (await cash(first))).toBe(20_000_000n);
    expect(await shelf(app, second, 'bow')).toMatchObject({ left: 2, nextAtTick: '1000' });

    // The other company still looks at the counter as it was.
    const untouched = await view(app, second);
    const late = await purchase(app, second, 'leather-coat', seen);
    expect(await send(app, second, late)).toMatchObject({ code: 'STALE_REVISION' });
    expect(await view(app, second)).toEqual(untouched);

    for (let bought = 0; bought < 2; bought += 1)
      expect(await send(app, second, await purchase(app, second, 'bow'))).toMatchObject({
        ok: true,
      });
    expect(await shelf(app, first, 'bow')).toMatchObject({ left: 0 });
    const nothing = await purchase(app, first, 'bow');
    expect(await send(app, first, nothing)).toMatchObject({ code: 'OUT_OF_STOCK' });
    expect(await send(app, first, await purchase(app, first, 'war-axe'))).toMatchObject({
      ok: true,
    });

    // The shelf outlives the server and fills with the campaign days.
    await setTick(worldId, 1000);
    const later = startServer(worldId);
    expect(await shelf(later, first, 'bow')).toMatchObject({ left: 1, nextAtTick: '2000' });
    expect(await shelf(later, first, 'war-axe')).toMatchObject({ left: 0, nextAtTick: '2000' });
    await setTick(worldId, 2000);
    expect((await shelf(later, first, 'war-axe')).left).toBe(1);

    // A settlement that was let down asks more, and the old price buys nothing.
    const usual = await shop(later, first);
    await database!
      .insertInto('company_audit_events')
      .values({
        world_id: worldId,
        company_id: first.companyId,
        revision: '1',
        event_id: randomUUID(),
        event: { type: 'OrdinaryContractExpired', instanceId: 'ci.m1.ferry-nails.01' },
      })
      .execute();
    const purse = await cash(first);
    const cheap = await purchase(later, first, 'leather-coat', usual);
    expect(await send(later, first, cheap)).toMatchObject({ code: 'STALE_REVISION' });
    expect(await cash(first)).toBe(purse);
    expect((await shelf(later, first, 'leather-coat')).priceQ).toBe('92700000');
    expect((await shelf(later, second, 'leather-coat')).priceQ).toBe(crowns(90));
    const dear = await purchase(later, first, 'leather-coat');
    expect(
      await send(later, first, { ...dear, payload: { ...dear.payload, quantity: 2 } }),
    ).toMatchObject({ ok: false, code: 'INVALID_COMMAND' });
    expect(await send(later, first, dear)).toMatchObject({ ok: true });
    expect(purse - (await cash(first))).toBe(92_700_000n);
  }, 60_000);

  it('buys loot from a purse that opens every day with 150 crowns and never at a profit', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Seller');
    await goTo(company, MARKET);
    expect((await market(app, company)).merchantCashQ).toBe(crowns(150));

    // An old world where the merchant spent nearly everything long ago.
    await setTick(worldId, 43_000);
    await database!
      .updateTable('settlement_supplies')
      .set({ cash_q: crowns(5) })
      .where('world_id', '=', worldId)
      .where('site_id', '=', 'kamenny-brod')
      .execute();
    expect((await market(app, company)).merchantCashQ).toBe(crowns(150));

    const before = await cash(company);
    const axe = await purchase(app, company, 'war-axe');
    expect(await send(app, company, axe)).toMatchObject({ ok: true });
    expect((await market(app, company)).merchantCashQ).toBe(crowns(210));
    expect(await sell(app, company, axe.commandId)).toMatchObject({ ok: true });
    expect(before - (await cash(company))).toBe(48_000_000n);
    expect((await market(app, company)).merchantCashQ).toBe(crowns(198));

    // The same day never fills the purse twice, also after a restart.
    await database!
      .updateTable('settlement_supplies')
      .set({ cash_q: crowns(3) })
      .where('world_id', '=', worldId)
      .where('site_id', '=', 'kamenny-brod')
      .execute();
    const restarted = startServer(worldId);
    const poor = await market(restarted, company);
    expect(poor.merchantCashQ).toBe(crowns(3));
    const coat = poor.items.find(({ definitionId }) => definitionId === 'padded-coat')!;
    expect(coat).toMatchObject({ canSell: false, refusal: 'INSUFFICIENT_FUNDS' });
    const kept = await view(restarted, company);
    expect(await sell(restarted, company, coat.itemId)).toMatchObject({
      code: 'INSUFFICIENT_FUNDS',
    });
    expect(await view(restarted, company)).toEqual(kept);

    await setTick(worldId, 44_000);
    expect((await market(restarted, company)).merchantCashQ).toBe(crowns(150));
    expect(await sell(restarted, company, coat.itemId)).toMatchObject({ ok: true });
    expect((await market(restarted, company)).merchantCashQ).toBe(crowns(145));
  }, 60_000);

  it('arms an archer who had no bow, and he shoots with the bow he bought', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Archer');
    await goTo(company, MARKET);
    const bow = await purchase(app, company, 'bow');
    expect(await send(app, company, bow)).toMatchObject({ ok: true });
    const axe = await purchase(app, company, 'war-axe');
    expect(await send(app, company, axe)).toMatchObject({ ok: true });
    const { company: roster } = await view(app, company);
    const archerId = roster!.leaderId!;
    /** What the archer holds, and what lies in the wagon, by kind. */
    const hands = async () => {
      const { holdings } = await view(app, company);
      const arms = holdings!.items.filter(
        ({ slot }) => slot === 'MAIN_HAND' || slot === 'OFF_HAND',
      );
      const names = (items: typeof arms) => items.map(({ definitionId }) => definitionId).sort();
      return {
        held: names(arms.filter(({ equippedBy }) => equippedBy === archerId)),
        wagon: names(arms.filter(({ inPartySupply }) => inPartySupply)),
        ids: new Map(arms.map(({ definitionId, itemId }) => [definitionId, itemId])),
      };
    };
    const take = async (itemId: string, slotId: 'MAIN_HAND' | 'OFF_HAND', ok = true) =>
      expect(
        await send(
          app,
          company,
          await order(app, company, 'EquipItem', { characterId: archerId, itemId, slotId }),
        ),
      ).toMatchObject({ ok });
    // One order fetches a weapon from the wagon and puts back what cannot be used with it.
    const kit = (await view(app, company)).holdings!.items.filter(
      ({ carrierCharacterId, slot }) =>
        carrierCharacterId === archerId && (slot === 'MAIN_HAND' || slot === 'OFF_HAND'),
    );
    const own = (slot: string) => kit.find((item) => item.slot === slot)!.itemId;
    await take(own('MAIN_HAND'), 'MAIN_HAND');
    await take(own('OFF_HAND'), 'OFF_HAND');
    expect(await hands()).toMatchObject({ held: ['shield', 'sword'], wagon: ['bow', 'war-axe'] });
    await take(axe.commandId, 'MAIN_HAND');
    expect(await hands()).toMatchObject({ held: ['war-axe'], wagon: ['bow', 'shield', 'sword'] });
    await take(own('OFF_HAND'), 'OFF_HAND');
    expect(await hands()).toMatchObject({ held: ['shield'], wagon: ['bow', 'sword', 'war-axe'] });
    await take(bow.commandId, 'MAIN_HAND');
    expect(await hands()).toMatchObject({ held: ['bow'], wagon: ['shield', 'sword', 'war-axe'] });
    // Nobody undresses a friend this way.
    const friend = (await view(app, company)).holdings!.items.find(
      ({ slot, equippedBy }) => slot === 'MAIN_HAND' && equippedBy && equippedBy !== archerId,
    );
    if (friend) await take(friend.itemId, 'MAIN_HAND', false);

    const meadow = 'ci.m1.lair-meadow.0.1.2';
    await huntList(app, company);
    const { issuerLocation, objectiveLocation } = combat.huntProfile(meadow)!;
    await goTo(company, issuerLocation);
    expect(await huntCommand(app, company, meadow, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(company, objectiveLocation);
    expect(await huntCommand(app, company, meadow, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(app, company, meadow))!;
    await playBattle(app, [company], encounterId!);
    const { rows: shots } = await sql<{ readonly weapon: string }>`
      select unit ->> 'weaponId' as weapon
      from encounter_events, encounters, json_array_elements(setup -> 'units') unit
      where encounter_id = ${encounterId} and id = encounter_id
        and event ->> 'type' = 'attack.resolved'
        and event ->> 'attackerId' = ${combat.unitId(archerId)}
        and unit ->> 'id' = event ->> 'attackerId'
    `.execute(database!);
    expect(shots.length).toBeGreaterThan(0);
    expect(new Set(shots.map(({ weapon }) => weapon))).toEqual(new Set(['bow']));
  }, 60_000);

  it('finds its trades in a long history without reading the rest of it', async () => {
    const worldId = randomUUID();
    const { companyId } = await found(worldId, startServer(worldId), 'Old');
    // 200,000 events. Every fourth of the older half is a trade here, and every hundredth trade
    // is a bow. Since then nobody has traded.
    await sql`
      insert into company_audit_events (world_id, company_id, revision, event_id, event)
      select ${worldId}, ${companyId}, '1', 'history-' || n, case
        when n > 100000 then jsonb_build_object('type', 'CampaignAdvanced', 'toTick', n::text)
        when n % 400 = 0 then jsonb_build_object('type', 'SuppliesPurchased',
          'siteId', 'kamenny-brod', 'goodId', 'bow', 'atTick', n::text)
        when n % 8 = 0 then jsonb_build_object('type', 'SuppliesPurchased',
          'siteId', 'kamenny-brod', 'atTick', n::text)
        when n % 4 = 0 then jsonb_build_object('type', 'EquipmentSold',
          'siteId', 'kamenny-brod', 'atTick', n::text)
        else jsonb_build_object('type', 'CampaignAdvanced', 'toTick', n::text)
      end
      from generate_series(1, 200000) as n
    `.execute(database!);
    await sql`analyze company_audit_events`.execute(database!);

    const rowsRead = async (query: ReturnType<typeof lastMarketTradeQuery>) => {
      const { rows } = await sql<{ readonly 'QUERY PLAN': readonly object[] }>`
        explain (analyze, format json) ${query}
      `.execute(database!);
      const plan = JSON.stringify(rows[0]!['QUERY PLAN']);
      expect(plan).not.toContain('Seq Scan');
      const all = [...plan.matchAll(/"(?:Actual Rows|Rows Removed by [^"]+)":\s*([\d.]+)/g)];
      return Math.max(...all.map(([, count]) => Number(count)));
    };
    expect(await rowsRead(lastMarketTradeQuery(worldId))).toBe(1);
    expect(await rowsRead(gearSalesQuery(worldId, ['bow', 'war-axe']))).toBe(250);
  }, 60_000);
});
