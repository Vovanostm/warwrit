import { randomUUID } from 'node:crypto';

import { WORLD_EXPECTED_COMPANY_ID_HEADER } from '@warwrit/protocol';
import type {
  CompanyReadResponseDto,
  LocalRecruitOffersResponseDto,
  OrdinaryContractBoardDto,
  OrdinaryContractCommandDto,
  SupplyShopDto,
  WorldSurroundingsDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, type Company } from './hunt.fixture.js';

const { database, setCompanyLocation, cash, startServer, found, endCompany, huntList } =
  huntFixture();

type App = ReturnType<typeof buildApp>;

const NORTH = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
const CITY = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const VILLAGE = { siteId: 'bereznyak', areaId: 'bereznyak-green' };
/** It pays 21 crowns as written. */
const cheese = 'ci.m1.order-severny-dvor-kamenny-brod.0';
const herbs = 'ci.m1.missing-herbs.01';

const goTo = (company: Company, place: { siteId: string; areaId: string }) =>
  setCompanyLocation(company.worldId, company.companyId, place);

async function read<T>(app: App, company: Company, url: string): Promise<T> {
  const response = await app.inject({ method: 'GET', url, headers: company.headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as T;
}

const shop = (app: App, company: Company, siteId: string) =>
  read<SupplyShopDto>(app, company, `/company/supplies/${siteId}`);
const recruits = async (app: App, company: Company, siteId: string) =>
  (await read<LocalRecruitOffersResponseDto>(app, company, `/company/recruits/${siteId}`)).offers;
const board = (app: App, company: Company) =>
  read<OrdinaryContractBoardDto>(app, company, '/contracts/board');
const standing = async (app: App, company: Company) => (await board(app, company)).standing!;
const job = async (app: App, company: Company, instanceId: string) =>
  (await board(app, company)).contracts.find((entry) => entry.instanceId === instanceId)!;

async function send(
  app: App,
  company: Company,
  instanceId: string,
  command: Pick<OrdinaryContractCommandDto, 'type' | 'rewardQ'> & { readonly stepId?: string },
) {
  const { revision } = await job(app, company, instanceId);
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: company.headers,
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      instanceId,
      expectedRevision: revision,
      stepId: null,
      ...command,
    },
  });
  return response.json() as { ok: boolean; code?: string; rewardQ?: string | null };
}

async function companyCommand(app: App, company: Company, type: string, payload: object) {
  const { company: view } = await read<CompanyReadResponseDto>(app, company, '/company');
  const response = await app.inject({
    method: 'POST',
    url: '/company/commands',
    headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: view!.revision,
      type,
      payload,
    },
  });
  return response.json() as { ok: boolean; code?: string };
}

/** Past work, in the shape that its payment or its expiry leaves behind. */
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

const paid = (crowns: number) => ({
  type: 'ContractRewardPaid',
  instanceId: 'ci.m1.watch-letter.01',
  rewardQ: `${crowns}000000`,
});

describe.skipIf(database === undefined)('company standing (isolated PostgreSQL)', () => {
  it('pays a known company more for an order, the same for a lair, and keeps a signed pay', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const known = await found(worldId, app, 'Known');
    const nobody = await found(worldId, app, 'Nobody');
    await remember(known, [paid(400), paid(100)]);
    for (const company of [known, nobody]) await goTo(company, NORTH);

    expect(await standing(app, known)).toMatchObject({
      points: 25,
      name: 'KNOWN',
      payRaisePercent: 10,
      next: { name: 'RESPECTED', points: 60, payRaisePercent: 15 },
    });
    expect(await standing(app, nobody)).toMatchObject({ points: 0, name: 'UNKNOWN' });
    expect(await job(app, known, cheese)).toMatchObject({
      rewardQ: '23100000',
      renownRaiseQ: '2100000',
    });
    const plain = await job(app, nobody, cheese);
    expect(plain.rewardQ).toBe('21000000');
    expect(plain).not.toHaveProperty('renownRaiseQ');
    const bounties = async (company: Company) =>
      (await huntList(app, company)).map(({ instanceId, terms }) => [instanceId, terms.rewardQ]);
    const seen = await bounties(known);
    expect(seen.some(([instanceId]) => instanceId!.startsWith('ci.m1.lair-'))).toBe(true);
    expect(await bounties(nobody)).toEqual(seen);

    // Others hear the name and nothing more.
    const { observedCompanies } = await read<WorldSurroundingsDto>(
      app,
      nobody,
      '/world/surroundings',
    );
    expect(observedCompanies).toEqual([
      { companyName: 'Known', renown: 'KNOWN', siteId: NORTH.siteId, memberCount: 3 },
    ]);

    expect(await send(app, known, cheese, { type: 'ACCEPT', rewardQ: '21000000' })).toMatchObject({
      code: 'STALE_REVISION',
    });
    expect(await send(app, known, cheese, { type: 'ACCEPT', rewardQ: '23100000' })).toMatchObject({
      ok: true,
    });
    const taken = await job(app, nobody, cheese);
    expect(taken).toMatchObject({ state: 'ACTIVE', rewardQ: '21000000' });
    expect(taken).not.toHaveProperty('renownRaiseQ');

    await remember(
      known,
      Array.from({ length: 9 }, () => ({
        type: 'OrdinaryContractExpired',
        instanceId: 'ci.m1.watch-letter.01',
      })),
    );
    const restarted = startServer(worldId);
    expect(await standing(restarted, known)).toMatchObject({ points: 0, name: 'UNKNOWN' });
    expect(await job(restarted, known, cheese)).toMatchObject({ rewardQ: '23100000' });
    await send(restarted, known, cheese, { type: 'STEP', stepId: 'collect-parcel' });
    await goTo(known, CITY);
    const before = await cash(known);
    expect(
      await send(restarted, known, cheese, { type: 'STEP', stepId: 'deliver-parcel' }),
    ).toMatchObject({ ok: true, rewardQ: '23100000' });
    expect((await cash(known)) - before).toBe(23_100_000n);
    expect(await standing(restarted, known)).toMatchObject({ points: 1 });

    await endCompany(known, true);
    const successor = await found(worldId, app, 'Successor', known);
    const fresh = await standing(app, successor);
    expect(fresh.points).toBe(0);
    expect(fresh.settlements.every(({ paid: count }) => count === 0)).toBe(true);
    const { rows } = await sql<{ readonly kept: number }>`
      select count(*)::integer as kept from company_audit_events
      where company_id = ${known.companyId} and event ->> 'type' = 'ContractRewardPaid'
    `.execute(database!);
    expect(rows).toEqual([{ kept: 3 }]);
  }, 60_000);

  it('makes the village that was let down charge more and charges what it quotes', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const quitter = await found(worldId, app, 'Quitter');
    const helper = await found(worldId, app, 'Helper');
    for (const company of [quitter, helper]) await goTo(company, VILLAGE);
    const usual = await recruits(app, helper, VILLAGE.siteId);
    const oldQuote = await shop(app, quitter, VILLAGE.siteId);
    expect(await send(app, quitter, herbs, { type: 'ACCEPT' })).toMatchObject({ ok: true });
    expect(await send(app, helper, herbs, { type: 'HELP' })).toMatchObject({ ok: true });
    for (const company of [helper, quitter])
      expect(await send(app, company, herbs, { type: 'WITHDRAW' })).toMatchObject({ ok: true });

    const nothing = { paid: 0, abandoned: 0, expired: 0, priceChangePercent: 0 };
    const memory = Object.fromEntries(
      (await standing(app, quitter)).settlements.map(({ siteId, ...entry }) => [siteId, entry]),
    );
    expect(memory).toEqual({
      bereznyak: { ...nothing, abandoned: 1, priceChangePercent: 2 },
      'kamenny-brod': nothing,
      'severny-dvor': nothing,
      'tikhaya-gat': nothing,
    });
    // A helper has promised the payer nothing.
    expect((await standing(app, helper)).settlements[1]).toEqual({
      siteId: VILLAGE.siteId,
      ...nothing,
    });
    expect(await shop(app, helper, VILLAGE.siteId)).toMatchObject({ rationPriceQ: '4000000' });
    expect(await shop(app, quitter, CITY.siteId)).toMatchObject({ rationPriceQ: '4000000' });
    const quote = await shop(app, quitter, VILLAGE.siteId);
    expect(quote).toMatchObject({ rationPriceQ: '4080000', medicalUnitPriceQ: '5100000' });

    const order = { siteId: VILLAGE.siteId, quantity: 5, shopRevision: quote.revision };
    expect(quote.revision).toBe(oldQuote.revision);
    const before = await cash(quitter);
    expect(
      await companyCommand(app, quitter, 'BuySupplies', {
        ...order,
        unitPriceQ: oldQuote.rationPriceQ,
      }),
    ).toMatchObject({ code: 'STALE_REVISION' });
    expect(await cash(quitter)).toBe(before);
    expect(
      await companyCommand(app, quitter, 'BuySupplies', {
        ...order,
        unitPriceQ: quote.rationPriceQ,
      }),
    ).toMatchObject({ ok: true });
    expect(before - (await cash(quitter))).toBe(5n * BigInt(quote.rationPriceQ));

    const dearer = await recruits(app, quitter, VILLAGE.siteId);
    expect(dearer.map(({ signingQ }) => BigInt(signingQ))).toEqual(
      usual.map(({ signingQ }) => (BigInt(signingQ) * 102n) / 100n),
    );
    expect(dearer.map(({ tryoutQ }) => tryoutQ)).toEqual(usual.map(({ tryoutQ }) => tryoutQ));
    const { offerId, offerRevision, signingQ } = dearer[0]!;
    const purse = await cash(quitter);
    expect(
      await companyCommand(app, quitter, 'Recruit', {
        offerId,
        offerRevision,
        signingQ: usual[0]!.signingQ,
      }),
    ).toMatchObject({ code: 'STALE_REVISION' });
    expect(
      await companyCommand(app, quitter, 'Recruit', { offerId, offerRevision, signingQ }),
    ).toMatchObject({ ok: true });
    expect(purse - (await cash(quitter))).toBe(BigInt(signingQ));
  }, 60_000);
});
