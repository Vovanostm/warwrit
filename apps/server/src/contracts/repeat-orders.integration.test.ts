import { randomUUID } from 'node:crypto';

import {
  ordinaryContractProfile,
  PAINTED_ATLAS_REGION,
  readRepeatOrder,
  REGIMENT_CAMPS,
  type BattleState,
} from '@warwrit/game-core';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type LocalRecruitOffersResponseDto,
  type OrdinaryContractBoardDto,
  type OrdinaryContractCommandDto,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { settleEscortedPeople } from './escorts.js';
import { huntFixture, type Company } from './hunt.fixture.js';

const { database, setCompanyLocation, cash, startServer, found, endCompany, setTick } =
  huntFixture();

type App = ReturnType<typeof buildApp>;

const NORTH = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
const CITY = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const RIVER = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
const FOREST = { siteId: 'bereznyak', areaId: 'bereznyak-green' };

const cheese = 'ci.m1.order-severny-dvor-kamenny-brod.0';
const oil = 'ci.m1.order-kamenny-brod-tikhaya-gat.0';
const fish = 'ci.m1.order-tikhaya-gat-bereznyak.0';
const wheel = 'ci.m1.order-bereznyak-severny-dvor.0';
const merchantNorth = 'ci.m1.order-escort-merchant-severny-dvor-kamenny-brod.0';
const merchantRiver = 'ci.m1.order-escort-merchant-tikhaya-gat-bereznyak.0';
const convoy = 'ci.m1.order-escort-convoy-severny-dvor-tikhaya-gat.0';
const firstDay = [cheese, oil, fish, wheel, merchantNorth, merchantRiver, convoy];
const secondDay = [
  'ci.m1.order-severny-dvor-tikhaya-gat.1',
  'ci.m1.order-kamenny-brod-bereznyak.1',
  'ci.m1.order-tikhaya-gat-severny-dvor.1',
  'ci.m1.order-bereznyak-kamenny-brod.1',
  'ci.m1.order-escort-merchant-kamenny-brod-tikhaya-gat.1',
  'ci.m1.order-escort-merchant-bereznyak-severny-dvor.1',
];

async function readBoard(app: App, company: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: company.headers,
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<OrdinaryContractBoardDto>();
}

const board = async (app: App, company: Company) => (await readBoard(app, company)).contracts;
const news = async (app: App, company: Company) => (await readBoard(app, company)).situations;

async function orders(app: App, company: Company) {
  return (await board(app, company)).filter(({ instanceId }) => readRepeatOrder(instanceId));
}

const orderIds = async (app: App, company: Company) =>
  (await orders(app, company)).map(({ instanceId }) => instanceId).toSorted();

async function send(
  app: App,
  company: Company,
  instanceId: string,
  type: OrdinaryContractCommandDto['type'],
  stepId: string | null = null,
  expectedRevision?: string,
) {
  const seen = (await board(app, company)).find((job) => job.instanceId === instanceId);
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: company.headers,
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      instanceId,
      expectedRevision: expectedRevision ?? seen?.revision ?? '0',
      type,
      stepId,
    },
  });
  return response.json() as { ok: boolean; code?: string; rewardQ?: string | null };
}

const goTo = (company: Company, place: { siteId: string; areaId: string }) =>
  setCompanyLocation(company.worldId, company.companyId, place);

async function purses(worldId: string) {
  const { rows } = await sql<{ readonly instance_id: string; readonly wallet_q: string }>`
    select instance_id, wallet_q from ordinary_contracts
    where world_id = ${worldId} and instance_id like 'ci.m1.order-%'
  `.execute(database!);
  return Object.fromEntries(rows.map((row) => [row.instance_id, row.wallet_q]));
}

async function expiries(company: Company) {
  const { rows } = await sql<{ readonly instance: string; readonly tick: string }>`
    select event ->> 'instanceId' as instance, event ->> 'atTick' as tick
    from company_audit_events
    where company_id = ${company.companyId} and event ->> 'type' = 'OrdinaryContractExpired'
    order by instance
  `.execute(database!);
  return rows;
}

/** What a ration and the cheapest newcomer cost this company in one settlement. */
async function pricesAt(app: App, company: Company, place: { siteId: string; areaId: string }) {
  await goTo(company, place);
  const read = async (what: string) =>
    app.inject({
      method: 'GET',
      url: `/company/${what}/${place.siteId}`,
      headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
    });
  const { offers } = (await read('recruits')).json<LocalRecruitOffersResponseDto>();
  return {
    ration: Number((await read('supplies')).json<SupplyShopDto>().rationPriceQ),
    signing: offers.map((offer) => Number(offer.signingQ)),
  };
}

describe.skipIf(database === undefined)('repeat orders (isolated PostgreSQL)', () => {
  it('opens the orders of the day for everybody, pays one delivery once and replaces the rest', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const views = await Promise.all([
      orderIds(app, first),
      orderIds(other, next),
      orderIds(app, next),
      orderIds(other, first),
    ]);
    for (const view of views) expect(view).toEqual(firstDay.toSorted());
    expect(await purses(worldId)).toEqual(
      Object.fromEntries(firstDay.map((id) => [id, ordinaryContractProfile(id)!.genesisWalletQ])),
    );

    for (const company of [first, next]) await goTo(company, NORTH);
    expect(await send(app, first, cheese, 'ACCEPT')).toMatchObject({ ok: true });
    const taken = (await orders(app, next)).find(({ instanceId }) => instanceId === cheese);
    expect(taken).toMatchObject({ state: 'ACTIVE', canAccept: false, canHelp: false });
    expect(await send(app, next, cheese, 'HELP')).toMatchObject({ code: 'NOT_AVAILABLE' });
    expect(await send(app, first, cheese, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });

    await goTo(first, CITY);
    const before = await cash(first);
    const deliveries = await Promise.all(
      [app, other].map((server) => send(server, first, cheese, 'STEP', 'deliver-parcel', '2')),
    );
    expect(deliveries.map(({ ok }) => ok).toSorted()).toEqual([false, true]);
    expect((await cash(first)) - before).toBe(21_000_000n);
    // The part of the purse that nobody earned is gone with the order.
    expect((await purses(worldId))[cheese]).toBe('0');
    expect(await orderIds(app, next)).not.toContain(cheese);

    await setTick(worldId, 1000);
    const [mine, theirs] = await Promise.all([orderIds(app, first), orderIds(other, next)]);
    expect(theirs).toEqual(secondDay.toSorted());
    expect(mine).toEqual([cheese, ...secondDay].toSorted());
    expect(Object.keys(await purses(worldId)).toSorted()).toEqual(
      [cheese, ...secondDay].toSorted(),
    );
    await goTo(first, CITY);
    expect(await send(app, first, oil, 'ACCEPT')).toMatchObject({ code: 'STALE_REVISION' });
  }, 60_000);

  it('lets a company carry two and gives a returned or orphaned order to the next one', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    await goTo(first, NORTH);
    expect(await send(app, first, cheese, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, first, cheese, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    await goTo(first, CITY);
    expect(await send(app, first, oil, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(first, RIVER);
    expect((await orders(app, first)).find(({ instanceId }) => instanceId === fish)).toMatchObject({
      canAccept: false,
      orderLimitReached: true,
    });
    expect(await send(app, first, fish, 'ACCEPT')).toMatchObject({ code: 'ORDER_LIMIT' });

    // Leaving the job frees the place. The parcel still has to go back.
    expect(await send(app, first, cheese, 'WITHDRAW')).toMatchObject({ ok: true });
    expect(await send(app, first, fish, 'ACCEPT')).toMatchObject({ ok: true });
    for (const company of [first, next]) await goTo(company, NORTH);
    expect(await send(app, next, cheese, 'ACCEPT')).toMatchObject({ code: 'NOT_AVAILABLE' });
    expect(await send(app, first, cheese, 'STEP', 'return-cargo-after-withdrawal')).toMatchObject({
      ok: true,
      rewardQ: null,
    });
    expect(await send(app, next, cheese, 'ACCEPT')).toMatchObject({ ok: true });

    await endCompany(first, true);
    await goTo(next, CITY);
    expect(await send(app, next, oil, 'ACCEPT')).toMatchObject({ ok: true });
  }, 60_000);

  it('records a late order once and still takes the parcel back', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const late = await found(worldId, app, 'Late');
    const reader = await found(worldId, app, 'Reader');
    await orders(app, late);
    await setTick(worldId, 500);
    await goTo(late, NORTH);
    expect(await send(app, late, cheese, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, late, cheese, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    await goTo(late, RIVER);
    const letter = 'ci.m1.watch-letter.01';
    expect(await send(app, late, letter, 'ACCEPT')).toMatchObject({ ok: true });

    await setTick(worldId, 4400);
    expect((await orders(app, late)).find(({ instanceId }) => instanceId === cheese)).toMatchObject(
      {
        state: 'ACTIVE',
        canWithdraw: true,
      },
    );
    expect((await expiries(late)).map(({ instance }) => instance)).toEqual([letter]);

    await setTick(worldId, 4600);
    await Promise.all([app, other, app, other].map((server) => orders(server, reader)));
    const restarted = startServer(worldId);
    const card = (await orders(restarted, late)).find(({ instanceId }) => instanceId === cheese);
    expect(card).toMatchObject({ state: 'EXPIRED', terminalPayout: 'NO_PAYOUT' });
    const records = await expiries(late);
    expect(records.map(({ instance }) => instance)).toEqual([cheese, letter]);
    expect(Number(records[0]!.tick)).toBeGreaterThanOrEqual(4500);
    expect(Number(records[0]!.tick)).toBeLessThan(4600);
    expect((await purses(worldId))[cheese]).toBe('0');

    await goTo(late, CITY);
    expect(await send(app, late, cheese, 'STEP', 'deliver-parcel')).toMatchObject({
      code: 'NOT_AVAILABLE',
    });
    await goTo(late, NORTH);
    expect(await send(app, late, cheese, 'STEP', 'return-cargo-after-withdrawal')).toMatchObject({
      ok: true,
      rewardQ: null,
    });
    expect(await expiries(late)).toEqual(records);
  }, 60_000);

  it('sends help to a settlement in trouble, and its prices fall for everybody', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const carrier = await found(worldId, app, 'Carrier');
    const buyer = await found(worldId, app, 'Buyer');
    const deliver = async (id: string, from: typeof NORTH, to: typeof NORTH) => {
      await goTo(carrier, from);
      expect(await send(app, carrier, id, 'ACCEPT')).toMatchObject({ ok: true });
      expect(await send(app, carrier, id, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
      await goTo(carrier, to);
      const before = await cash(carrier);
      expect(await send(app, carrier, id, 'STEP', 'deliver-parcel')).toMatchObject({ ok: true });
      return (await cash(carrier)) - before;
    };
    const usual = [await pricesAt(app, buyer, NORTH), await pricesAt(app, buyer, CITY)];

    // A fair is cheap for three days and pays for one more cart.
    await setTick(worldId, 4000);
    const fair = { kind: 'FAIR', siteId: 'severny-dvor', daysLeft: 3 } as const;
    const heard = await Promise.all([app, other, app].map((server) => news(server, buyer)));
    for (const told of heard) expect(told).toEqual([{ ...fair, helpFrom: 'tikhaya-gat' }]);
    const toFair = 'ci.m1.order-fair-severny-dvor.4';
    expect((await purses(worldId))[toFair]).toBe('50400000');
    expect((await pricesAt(app, buyer, NORTH)).ration).toBe(usual[0]!.ration * 0.8);
    expect(await deliver(toFair, RIVER, NORTH)).toBe(42_000_000n);
    expect(await news(app, buyer)).toEqual([fair]);
    expect((await pricesAt(app, buyer, NORTH)).ration).toBe(usual[0]!.ration * 0.8);
    await setTick(worldId, 5000);
    expect(await orderIds(app, buyer)).not.toContain(toFair);
    await setTick(worldId, 7000);
    expect(await news(app, buyer)).toEqual([]);

    // The remedy ends the plague at once. Nobody is asked for a second one.
    await setTick(worldId, 8000);
    const plague = 'ci.m1.order-plague-kamenny-brod.8';
    expect(await news(app, buyer)).toEqual([
      { kind: 'PLAGUE', siteId: 'kamenny-brod', daysLeft: 3, helpFrom: 'bereznyak' },
    ]);
    expect((await pricesAt(app, buyer, CITY)).ration).toBe(usual[1]!.ration * 1.5);
    expect(await deliver(plague, FOREST, CITY)).toBe(42_000_000n);
    const restarted = startServer(worldId);
    expect((await pricesAt(restarted, buyer, CITY)).ration).toBe(usual[1]!.ration);
    expect(await news(restarted, buyer)).toEqual([]);
    expect(await orderIds(restarted, buyer)).not.toContain(plague);
    expect((await purses(worldId))[plague]).toBe('0');
  }, 60_000);

  it('takes an unwanted plea off the board and still pays for one signed in time', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const carrier = await found(worldId, app, 'Carrier');
    const late = await found(worldId, app, 'Late');
    await setTick(worldId, 11_000);
    const usual = await pricesAt(app, late, RIVER);

    await setTick(worldId, 14_000);
    const letter = 'ci.m1.order-recruiters-tikhaya-gat.12';
    expect(await news(app, late)).toEqual([
      { kind: 'RECRUITERS', siteId: 'tikhaya-gat', daysLeft: 1, helpFrom: 'tikhaya-gat' },
    ]);
    const dear = await pricesAt(app, late, RIVER);
    expect(dear.ration).toBe(usual.ration);
    expect(Math.min(...dear.signing)).toBeGreaterThan(Math.min(...usual.signing));
    await goTo(carrier, RIVER);
    expect(await send(app, carrier, letter, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, carrier, letter, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    expect((await news(app, late))![0]).not.toHaveProperty('helpFrom');

    // The recruiters have left by themselves. The word given to the carrier still holds.
    await setTick(worldId, 15_000);
    expect(await news(app, late)).toEqual([]);
    await goTo(carrier, CITY);
    const before = await cash(carrier);
    expect(await send(app, carrier, letter, 'STEP', 'deliver-parcel')).toMatchObject({ ok: true });
    expect((await cash(carrier)) - before).toBe(32_000_000n);

    await setTick(worldId, 16_000);
    const pies = 'ci.m1.order-fair-bereznyak.16';
    expect(await orderIds(app, late)).toContain(pies);
    await setTick(worldId, 19_000);
    expect(await orderIds(app, late)).not.toContain(pies);
    expect(await purses(worldId)).not.toHaveProperty([pies]);
    await goTo(late, CITY);
    expect(await send(app, late, pies, 'ACCEPT')).toMatchObject({ code: 'STALE_REVISION' });
  }, 60_000);

  /** A battle on the way, as its settlement sees it. */
  const loseOnTheWay = (company: Company, people: readonly string[], won = true) =>
    database!.transaction().execute((transaction) =>
      settleEscortedPeople(transaction, {
        worldId: company.worldId,
        companyId: company.companyId,
        encounterId: randomUUID(),
        units: people.map((id) => ({ id, status: 'dead' })) as unknown as BattleState['units'],
        won,
        atTick: '100',
      }),
    );
  const cardOf = async (app: App, company: Company, id: string) =>
    (await orders(app, company)).find(({ instanceId }) => instanceId === id);
  const [merchant, driver] = ordinaryContractProfile(merchantNorth)!.escort!.people as [
    string,
    string,
  ];

  it('leads one group of people at a time and leaves them only in a settlement', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const guard = await found(worldId, app, 'Guard');
    const next = await found(worldId, app, 'Next');
    await goTo(guard, NORTH);
    expect(await cardOf(app, guard, merchantNorth)).toMatchObject({
      canAccept: true,
      rewardQ: '42000000',
      escort: { ownFood: true, paysNowQ: '42000000' },
      yourCustody: [],
    });
    expect(await send(app, guard, merchantNorth, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(guard, RIVER);
    expect(await cardOf(app, guard, merchantRiver)).toMatchObject({
      canAccept: false,
      orderLimitReached: true,
    });
    expect(await send(app, guard, merchantRiver, 'ACCEPT')).toMatchObject({ code: 'ORDER_LIMIT' });
    // The second place is still free for a parcel.
    expect(await send(app, guard, fish, 'ACCEPT')).toMatchObject({ ok: true });

    await goTo(guard, NORTH);
    expect(await send(app, guard, merchantNorth, 'STEP', 'gather-people')).toMatchObject({
      ok: true,
    });
    const led = await cardOf(app, guard, merchantNorth);
    expect(led).toMatchObject({ yourCustody: [merchant, driver], canWithdraw: true });
    expect(led).not.toHaveProperty('yourTravelFoodPersons');

    await setCompanyLocation(worldId, guard.companyId, {
      kind: 'TERRAIN',
      regionVersion: PAINTED_ATLAS_REGION.mapEdition,
      q: '0',
      r: '0',
    });
    expect(await cardOf(app, guard, merchantNorth)).toMatchObject({ canWithdraw: false });
    expect(await send(app, guard, merchantNorth, 'WITHDRAW')).toMatchObject({
      code: 'WRONG_PLACE',
    });

    // Back at the start with everybody alive, the next company can take them.
    for (const company of [guard, next]) await goTo(company, NORTH);
    expect(await send(app, guard, merchantNorth, 'WITHDRAW')).toMatchObject({ ok: true });
    expect(await send(app, next, merchantNorth, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, next, merchantNorth, 'STEP', 'gather-people')).toMatchObject({
      ok: true,
    });
    await goTo(next, CITY);
    const before = await cash(next);
    expect(await send(app, next, merchantNorth, 'STEP', 'bring-people')).toMatchObject({
      ok: true,
      rewardQ: '42000000',
    });
    expect((await cash(next)) - before).toBe(42_000_000n);
    const { standing } = await readBoard(app, next);
    expect(standing!.points).toBeGreaterThan(0);
    expect((await purses(worldId))[merchantNorth]).toBe('0');
  }, 60_000);

  it('pays for those who arrive and thanks nobody for the rest', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const guard = await found(worldId, app, 'Guard');
    await goTo(guard, NORTH);
    const start = (await readBoard(app, guard)).standing!;
    expect(await send(app, guard, merchantNorth, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, guard, merchantNorth, 'STEP', 'gather-people')).toMatchObject({
      ok: true,
    });
    expect(await loseOnTheWay(guard, [driver])).toEqual([driver]);
    expect(await loseOnTheWay(guard, [driver])).toEqual([]);
    expect(await cardOf(app, guard, merchantNorth)).toMatchObject({
      state: 'ACTIVE',
      yourCustody: [merchant],
      escort: {
        people: [
          { personId: merchant, lost: false },
          { personId: driver, lost: true },
        ],
        paysNowQ: '21000000',
      },
    });
    await goTo(guard, CITY);
    const before = await cash(guard);
    expect(await send(app, guard, merchantNorth, 'STEP', 'bring-people')).toMatchObject({
      ok: true,
      rewardQ: '21000000',
    });
    expect((await cash(guard)) - before).toBe(21_000_000n);
    expect((await readBoard(app, guard)).standing).toEqual(start);
  }, 60_000);

  it('ends the order at once when nobody is left to bring', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const guard = await found(worldId, app, 'Guard');
    await goTo(guard, NORTH);
    expect(await send(app, guard, merchantNorth, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, guard, merchantNorth, 'STEP', 'gather-people')).toMatchObject({
      ok: true,
    });
    expect(await loseOnTheWay(guard, [merchant, driver], false)).toEqual([merchant, driver]);
    const card = await cardOf(app, guard, merchantNorth);
    expect(card).toMatchObject({ state: 'EXPIRED', terminalPayout: 'NO_PAYOUT', yourCustody: [] });
    expect((await expiries(guard)).map(({ instance }) => instance)).toEqual([merchantNorth]);
    expect((await purses(worldId))[merchantNorth]).toBe('0');
    const { standing } = await readBoard(app, guard);
    expect(standing!.settlements.find(({ siteId }) => siteId === 'severny-dvor')).toMatchObject({
      expired: 1,
    });

    // The deadline of an order that is already over is no second failure.
    await setTick(worldId, 5000);
    await orders(app, guard);
    expect(await expiries(guard)).toHaveLength(1);
    await goTo(guard, CITY);
    expect(await send(app, guard, merchantNorth, 'STEP', 'bring-people')).toMatchObject({
      ok: false,
    });
  }, 60_000);

  it('lets companies decide who takes a besieged settlement', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const south = await found(worldId, app, 'South');
    const north = await found(worldId, app, 'North');
    const buyer = await found(worldId, app, 'Buyer');
    const siege = async (company: Company, server = app) =>
      (await readBoard(server, company)).siege;
    const take = async (company: Company, id: string, from: typeof NORTH) => {
      await goTo(company, from);
      expect(await send(app, company, id, 'ACCEPT')).toMatchObject({ ok: true });
      expect(await send(app, company, id, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    };
    const bring = async (company: Company, id: string, to: typeof NORTH) => {
      await goTo(company, to);
      const before = await cash(company);
      expect(await send(app, company, id, 'STEP', 'deliver-parcel')).toMatchObject({ ok: true });
      return (await cash(company)) - before;
    };
    const parcel = (side: string, siteId: string, day: number) =>
      `ci.m1.order-siege-${side}-${siteId}.${day}`;
    await setTick(worldId, 15_000);
    const usual = await pricesAt(app, buyer, NORTH);
    const cheapest = async (place: typeof NORTH) =>
      Math.min(...(await pricesAt(app, buyer, place)).signing);
    const usualHire = await cheapest(RIVER);

    // Everybody knows four days in advance where the regiments go, and bread gets dear there.
    await setTick(worldId, 19_000);
    const comes = { kind: 'WAR_COMES', siteId: 'severny-dvor', daysLeft: 1 };
    expect(await news(app, buyer)).toEqual([comes]);
    expect(await siege(buyer)).toBeUndefined();
    expect((await pricesAt(app, buyer, NORTH)).ration).toBe(usual.ration * 1.25);

    await setTick(worldId, 20_000);
    // Both merchants of this day would have to pass the regiments, and the convoy goes elsewhere.
    // Others want to get out.
    const [convoyOfDay, refugees, wounded] = [
      'ci.m1.order-escort-convoy-tikhaya-gat-kamenny-brod.20',
      'ci.m1.order-escort-refugees-severny-dvor-bereznyak.20',
      'ci.m1.order-escort-wounded-severny-dvor-bereznyak.20',
    ];
    expect((await orderIds(app, buyer)).filter((id) => id.includes('escort'))).toEqual([
      convoyOfDay,
      refugees,
      wounded,
    ]);
    await goTo(buyer, NORTH);
    expect(await send(app, buyer, refugees, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await send(app, buyer, refugees, 'STEP', 'gather-people')).toMatchObject({ ok: true });
    expect(await cardOf(app, buyer, refugees)).toMatchObject({ yourTravelFoodPersons: 3 });
    await goTo(buyer, FOREST);
    expect(await send(app, buyer, refugees, 'STEP', 'bring-people')).toMatchObject({
      ok: true,
      rewardQ: '10000000',
    });
    // Those who took them in remember it, not those whom they left.
    const thankful = (await readBoard(app, buyer)).standing!.settlements;
    expect(thankful.filter(({ paid }) => paid > 0).map(({ siteId }) => siteId)).toEqual([
      'bereznyak',
    ]);
    const views = await Promise.all([siege(south), siege(north, other), siege(buyer)]);
    for (const view of views)
      expect(view).toEqual({
        siteId: 'severny-dvor',
        deeds: { zhitnoe: 0, polesye: 0 },
        ahead: 'polesye',
        winner: 'polesye',
        parcelsFrom: { zhitnoe: 'kamenny-brod', polesye: 'bereznyak' },
        fightsFrom: {},
        camps: REGIMENT_CAMPS['severny-dvor'],
      });
    expect((await pricesAt(app, buyer, NORTH)).ration).toBe(usual.ration * 1.5);
    // The next ones to be besieged would rather leave with a company.
    expect(await cheapest(RIVER)).toBe(usualHire * 0.75);

    // Whoever signs for one side gets nothing from the other, whatever an old page sends.
    const [bread, tar] = [
      parcel('zhitnoe', 'severny-dvor', 20),
      parcel('polesye', 'severny-dvor', 20),
    ];
    await take(south, bread, CITY);
    expect(await siege(south)).toMatchObject({ yourSide: 'zhitnoe' });
    expect((await siege(north))!.parcelsFrom).toEqual({ polesye: 'bereznyak' });
    await goTo(south, FOREST);
    expect((await orders(app, south)).find((job) => job.instanceId === tar)).toMatchObject({
      canAccept: false,
      servesOtherSide: true,
    });
    expect(await send(app, south, tar, 'ACCEPT')).toMatchObject({ ok: false, code: 'OTHER_SIDE' });
    // An order given up binds nobody.
    await goTo(buyer, FOREST);
    expect(await send(app, buyer, tar, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await siege(buyer)).toMatchObject({ yourSide: 'polesye' });
    expect(await send(app, buyer, tar, 'WITHDRAW')).toMatchObject({ ok: true });
    expect(await siege(buyer)).not.toHaveProperty('yourSide');

    expect(await bring(south, bread, NORTH)).toBe(32_000_000n);
    expect(await siege(north, other)).toMatchObject({ deeds: { zhitnoe: 1, polesye: 0 } });
    expect(await siege(north)).not.toHaveProperty('winner');
    await setTick(worldId, 22_000);
    await take(south, parcel('zhitnoe', 'severny-dvor', 22), CITY);
    expect(await bring(south, parcel('zhitnoe', 'severny-dvor', 22), NORTH)).toBe(32_000_000n);
    expect(await siege(north)).toMatchObject({ winner: 'zhitnoe' });
    // This parcel for the other side is paid, but it comes when the siege is over.
    await setTick(worldId, 23_000);
    await take(north, parcel('polesye', 'severny-dvor', 23), FOREST);

    await setTick(worldId, 24_000);
    const held = { kind: 'OCCUPIED', siteId: 'severny-dvor', daysLeft: 8, side: 'zhitnoe' };
    expect(await news(app, buyer)).toContainEqual(held);
    expect(await bring(north, parcel('polesye', 'severny-dvor', 23), NORTH)).toBe(30_000_000n);
    const restarted = startServer(worldId);
    expect(await news(restarted, buyer)).toContainEqual(held);
    expect((await pricesAt(restarted, buyer, NORTH)).ration).toBe(usual.ration * 1.25);
    // Another siege, another choice.
    expect(await siege(south)).toMatchObject({ siteId: 'tikhaya-gat', winner: 'zhitnoe' });
    expect(await siege(south)).not.toHaveProperty('yourSide');
    await take(south, parcel('polesye', 'tikhaya-gat', 24), NORTH);

    // Nobody looked for a week. The truce comes by itself, and one order sends a regiment home.
    await setTick(worldId, 33_000);
    const leaving = (siteId: string, helpFrom: string) => ({
      kind: 'LEAVING',
      siteId,
      daysLeft: 3,
      helpFrom,
      side: 'zhitnoe',
    });
    expect(await news(app, buyer)).toEqual([
      leaving('severny-dvor', 'kamenny-brod'),
      leaving('tikhaya-gat', 'kamenny-brod'),
    ]);
    const home = 'ci.m1.order-leaving-severny-dvor.32';
    await take(north, home, CITY);
    await bring(north, home, NORTH);
    expect(await news(app, buyer)).toEqual([leaving('tikhaya-gat', 'kamenny-brod')]);
    expect((await pricesAt(app, buyer, NORTH)).ration).toBe(usual.ration);
    await setTick(worldId, 36_000);
    expect((await news(app, buyer))!.map(({ kind }) => kind)).not.toContain('LEAVING');
    expect(await siege(buyer)).toBeUndefined();
  }, 60_000);
});
