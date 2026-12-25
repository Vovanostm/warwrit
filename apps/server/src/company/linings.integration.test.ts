import { randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyReadResponseDto,
  type EquipmentMarketDto,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, type Company } from '../contracts/hunt.fixture.js';

const { database, setCompanyLocation, startServer, found, hunt, huntList, huntCommand, cash } =
  huntFixture();

type App = ReturnType<typeof buildApp>;

const MARKET = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };

const goTo = ({ worldId, companyId }: Company, place: { siteId: string; areaId: string }) =>
  setCompanyLocation(worldId, companyId, place);

async function read<T>(app: App, company: Company, url: string): Promise<T> {
  const response = await app.inject({ method: 'GET', url, headers: company.headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as T;
}
const shop = (app: App, company: Company) =>
  read<SupplyShopDto>(app, company, '/company/supplies/kamenny-brod');
const boarOffer = async (app: App, company: Company) =>
  (await shop(app, company)).linings!.find(({ liningId }) => liningId === 'boar-leather')!;
const view = (app: App, company: Company) => read<CompanyReadResponseDto>(app, company, '/company');
const itemsOf = async (app: App, company: Company) => (await view(app, company)).holdings!.items;

/** The coat that the captain has since the company was founded, first in the bag and then worn. */
async function captainCoat(app: App, company: Company) {
  const { company: roster, holdings } = await view(app, company);
  return holdings!.items.find(
    ({ slot, carrierCharacterId }) => slot === 'BODY' && carrierCharacterId === roster!.leaderId,
  )!;
}
async function putOnCoat(app: App, company: Company) {
  const { itemId, carrierCharacterId } = await captainCoat(app, company);
  expect(
    await send(app, company, {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: (await view(app, company)).company!.revision,
      type: 'EquipItem',
      payload: { characterId: carrierCharacterId, itemId, slotId: 'BODY' },
    }),
  ).toMatchObject({ ok: true });
}
async function salePrice(app: App, company: Company, itemId: string) {
  const url = '/company/equipment-market/kamenny-brod';
  const { items } = await read<EquipmentMarketDto>(app, company, url);
  return items.find((item) => item.itemId === itemId)!.priceQ;
}

/** The order that the player gives while looking at this counter. */
async function lining(app: App, company: Company, itemId: string) {
  return {
    schemaVersion: 2,
    commandId: randomUUID(),
    expectedPublicRevision: (await view(app, company)).company!.revision,
    type: 'LineArmor',
    payload: {
      siteId: 'kamenny-brod',
      itemId,
      liningId: 'boar-leather',
      shopRevision: (await shop(app, company)).revision,
    },
  };
}
async function send(app: App, company: Company, payload: object) {
  const headers = { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId };
  const response = await app.inject({ method: 'POST', url: '/company/commands', headers, payload });
  return response.json() as { ok: boolean; code?: string };
}

/** Hides that the company took off the field, one by one in its wagon. */
async function takeHides({ worldId, companyId }: Company, count: number) {
  const { state } = await database!
    .selectFrom('company_snapshots')
    .select('state')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
  const { economy, ...rest } = combat.readCompanyCombatAggregateState(state);
  const physical = economy.physical!;
  const { items, containers } = physical;
  const { containerId } = containers.find(({ kind }) => kind === 'PARTY_SUPPLY')!;
  const hides = Array.from({ length: count }, (_, ordinal) => ({
    ...items.find(({ equipped }) => equipped)!,
    itemId: randomUUID(),
    definitionId: 'boar-hide',
    containerId,
    currentCondition: combat.PHYSICAL_RULES.defaultConditionMaximum,
    maximumCondition: combat.PHYSICAL_RULES.defaultConditionMaximum,
    provenance: { sourceId: randomUUID(), parentItemId: null, ordinal },
    equipped: null,
  }));
  await database!
    .updateTable('company_snapshots')
    .set({
      state: combat.readCompanyCombatAggregateState({
        ...rest,
        economy: { ...economy, physical: { ...physical, items: [...items, ...hides] } },
      }),
    })
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
}

describe.skipIf(database === undefined)('armour linings (isolated PostgreSQL)', () => {
  it('takes three hides and the money once, and the coat keeps its points into the next battle', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Lined');
    const other = await found(worldId, app, 'Other');
    for (const visitor of [company, other]) await goTo(visitor, MARKET);
    await putOnCoat(app, company);
    const coat = await captainCoat(app, company);
    const price = await salePrice(app, company, coat.itemId);

    // Two hides are not enough, and the master takes nothing.
    await takeHides(company, 2);
    expect((await boarOffer(app, company)).part).toEqual({
      definitionId: 'boar-hide',
      needed: 3,
      held: 2,
    });
    const untouched = await view(app, company);
    const early = await lining(app, company, coat.itemId);
    expect(await send(app, company, early)).toMatchObject({ code: 'INSUFFICIENT_ITEMS' });
    expect(await view(app, company)).toEqual(untouched);

    // Nor does he take a coat that belongs to somebody else.
    await takeHides(company, 1);
    const foreign = await captainCoat(app, other);
    expect(await send(app, company, await lining(app, company, foreign.itemId))).toMatchObject({
      code: 'CONTACT_OR_ACCESS_REQUIRED',
    });
    expect(await captainCoat(app, other)).toEqual(foreign);

    const offered = (await boarOffer(app, company)).coats.find(
      ({ itemId }) => itemId === coat.itemId,
    );
    const purse = await cash(company);
    const order = await lining(app, company, coat.itemId);
    const done = await send(app, company, order);
    expect(done).toMatchObject({ ok: true });
    const lined = await captainCoat(app, company);
    expect(lined).toMatchObject({
      itemId: coat.itemId,
      liningId: 'boar-leather',
      currentCondition: coat.currentCondition + 10,
      maximumCondition: coat.maximumCondition + 10,
    });
    expect(offered).toMatchObject({
      after: {
        currentCondition: lined.currentCondition,
        maximumCondition: lined.maximumCondition,
      },
    });
    // The same order after a lost answer takes nothing more.
    expect(await send(app, company, order)).toEqual(done);
    expect(purse - (await cash(company))).toBe(25_000_000n);

    // All of it outlives the server, and Нил pays for the coat alone.
    const later = startServer(worldId);
    const items = await itemsOf(later, company);
    expect(items.filter(({ definitionId }) => definitionId === 'boar-hide')).toEqual([]);
    expect(await captainCoat(later, company)).toEqual(lined);
    expect(await salePrice(later, company, coat.itemId)).toBe(price);

    const meadow = 'ci.m1.lair-meadow.0.1.2';
    await huntList(later, company);
    const { issuerLocation, objectiveLocation } = combat.huntProfile(meadow)!;
    await goTo(company, issuerLocation);
    expect(await huntCommand(later, company, meadow, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(company, objectiveLocation);
    expect(await huntCommand(later, company, meadow, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(later, company, meadow))!;
    const { setup } = await database!
      .selectFrom('encounters')
      .select('setup')
      .where('id', '=', encounterId!)
      .executeTakeFirstOrThrow();
    const captainId = lined.equippedBy!;
    const worn = items
      .filter(({ slot, equippedBy }) => equippedBy === captainId && slot && /BODY|HEAD/u.test(slot))
      .reduce((sum, { maximumCondition }) => sum + maximumCondition, 0);
    const captain = (setup as combat.BattleSetupV2).units.find(
      ({ id }) => id === combat.unitId(captainId),
    )!;
    expect(captain.attributes.armor).toBe(worn);
  }, 60_000);
});
