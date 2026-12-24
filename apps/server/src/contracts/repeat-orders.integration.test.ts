import { randomUUID } from 'node:crypto';

import { ordinaryContractProfile, readRepeatOrder } from '@warwrit/game-core';
import type { OrdinaryContractBoardDto, OrdinaryContractCommandDto } from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, type Company } from './hunt.fixture.js';

const { database, setCompanyLocation, cash, startServer, found, endCompany, setTick } =
  huntFixture();

type App = ReturnType<typeof buildApp>;

const NORTH = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
const CITY = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const RIVER = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };

const cheese = 'ci.m1.order-severny-dvor-kamenny-brod.0';
const oil = 'ci.m1.order-kamenny-brod-tikhaya-gat.0';
const fish = 'ci.m1.order-tikhaya-gat-bereznyak.0';
const wheel = 'ci.m1.order-bereznyak-severny-dvor.0';
const firstDay = [cheese, oil, fish, wheel];
const secondDay = [
  'ci.m1.order-severny-dvor-tikhaya-gat.1',
  'ci.m1.order-kamenny-brod-bereznyak.1',
  'ci.m1.order-tikhaya-gat-severny-dvor.1',
  'ci.m1.order-bereznyak-kamenny-brod.1',
];

async function board(app: App, company: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: company.headers,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as OrdinaryContractBoardDto).contracts;
}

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

describe.skipIf(database === undefined)('repeat orders (isolated PostgreSQL)', () => {
  it('opens four orders for everybody, pays one delivery once and replaces the rest', async () => {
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
});
