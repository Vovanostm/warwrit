import { randomUUID } from 'node:crypto';

import {
  huntProfile,
  lairInstanceId,
  PAINTED_ATLAS_SITES,
  WILD_LAIR_PLACE_IDS,
  type LairPlaceId,
} from '@warwrit/game-core';
import {
  type HostileLootAvailabilityDto,
  type WorldFreeMovementV2ResponseDto,
  type WorldSurroundingsDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
} from '@warwrit/protocol';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import {
  cartographyIdentity,
  knownSiteSnapshot,
  sightField,
} from '../world-lab/cartography-field.js';
import { grantCompanyMap, registerCartographyMap } from '../world-lab/cartography-store.js';
import { PAINTED_GAME_WORLD_ID } from '../world/map-context.js';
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
} = huntFixture();

type App = ReturnType<typeof buildApp>;

/** Real minutes on foot, from SANDBOX-DEPTH.md section 1. */
const ROADS = { bridge: 4, redoubt: 6, ruin: 7, graves: 10, tollhouse: 14, 'clay-bank': 8 };
const MINUTE = 60_000;

const headersOf = (company: Company) => ({
  ...company.headers,
  [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId,
});

async function surroundings(app: App, company: Company) {
  const url = '/world/surroundings';
  const response = await app.inject({ method: 'GET', url, headers: company.headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<WorldSurroundingsDto>();
}

async function movement(app: App, company: Company) {
  const url = '/world/free-movement';
  const response = await app.inject({ method: 'GET', url, headers: headersOf(company) });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<WorldFreeMovementV2ResponseDto>();
}

/** One click on a named place. */
async function setOut(app: App, company: Company, siteId: string) {
  const current = await movement(app, company);
  const { map } = await surroundings(app, company);
  return app.inject({
    method: 'POST',
    url: '/world/free-movement',
    headers: headersOf(company),
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: current.publicRevision,
      expectedMovementEpoch: current.movementEpoch,
      action: {
        kind: 'MOVE_TO',
        mapEdition: map.cartography!.mapEdition,
        target: { kind: 'SITE', siteId },
      },
    },
  });
}

async function passTime(ms: number) {
  await database!
    .updateTable('world_campaign_clocks')
    .set((eb) => ({ qa_offset_ms: eb('qa_offset_ms', '+', String(ms)) }))
    .where('world_id', '=', PAINTED_GAME_WORLD_ID)
    .executeTakeFirstOrThrow();
}

/** Walks there with one order and returns the length of the road in minutes. */
async function walk(app: App, company: Company, siteId: string) {
  const response = await setOut(app, company, siteId);
  expect(response.statusCode, response.body).toBe(200);
  const { plan } = response.json<WorldFreeMovementV2ResponseDto>();
  const ms = Number(plan!.arrivesAtMs) - Number(plan!.startedAtMs);
  await passTime(ms + 1000);
  expect(await movement(app, company)).toMatchObject({ mode: 'STATIONARY_SITE' });
  return ms / MINUTE;
}

const place = (instanceId: string) => huntProfile(instanceId)!;

async function goTo(company: Company, location: { siteId: string; areaId: string }) {
  await setCompanyLocation(company.worldId, company.companyId, location);
}

/** Opens a later lair there at once, whatever the turn. */
async function settle(wild: LairPlaceId) {
  const id = lairInstanceId({ place: wild, birthDay: 9, step: 1 });
  await database!
    .transaction()
    .execute((transaction) =>
      ensureHuntGenesisInTransaction(transaction, PAINTED_GAME_WORLD_ID, place(id)),
    );
  return id;
}

/** The payer only marks the mill, so a company finds the way there by itself. */
async function exploreEverything({ worldId, companyId }: Company) {
  const { regionId, gridEdition } = cartographyIdentity(worldId, companyId);
  const { columns, rows, origin, cellSizeFp } = sightField;
  const map = { mapId: `test.everything.${companyId}`, edition: '1' };
  await database!.transaction().execute(async (transaction) => {
    await registerCartographyMap(transaction, {
      ...map,
      regionId,
      gridEdition,
      columns,
      rows,
      originXQ: String(origin.xFp * 65_536),
      originZQ: String(origin.zFp * 65_536),
      cellSizeFp: String(cellSizeFp),
      coverageSnapshot: new Uint8Array(Math.ceil((columns * rows) / 8)).fill(255),
      siteSnapshot: PAINTED_ATLAS_SITES.map(knownSiteSnapshot),
    });
    await grantCompanyMap(transaction, {
      ...map,
      worldId,
      companyId,
      sourceRef: 'test.everything',
      sourceKind: 'HOME',
      receiptId: null,
      grantedAt: new Date(),
    });
  });
}

const farLairs = async (app: App, company: Company) =>
  (await huntList(app, company))
    .map(({ instanceId }) => instanceId)
    .filter((id) => WILD_LAIR_PLACE_IDS.some((wild) => id.startsWith(`ci.m1.lair-${wild}.`)));

const knownBits = (value: string) =>
  Buffer.from(value, 'base64').reduce((sum, byte) => {
    let bits = 0;
    for (let rest = byte; rest; rest &= rest - 1) bits += 1;
    return sum + bits;
  }, 0);

async function camp(app: App, company: Company, type: 'BeginFieldCamp' | 'EndFieldCamp') {
  const read = await app.inject({ method: 'GET', url: '/company', headers: company.headers });
  const response = await app.inject({
    method: 'POST',
    url: '/company/commands',
    headers: headersOf(company),
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: read.json<{ company: { revision: string } }>().company.revision,
      type,
      payload: {},
    },
  });
  return response.json<{ ok: boolean; code?: string }>().code ?? 'OK';
}

// The far places exist only in the painted world, so every case shares it and runs in order.
describe.skipIf(database === undefined)('lairs in the wilds (isolated PostgreSQL)', () => {
  const worldId = PAINTED_GAME_WORLD_ID;
  const [bridge, redoubt] = ['ci.m1.lair-bridge.0.1.2', 'ci.m1.lair-redoubt.0.1.2'];
  const bridgeSite = place(bridge).objectiveLocation.siteId;

  it('leads one company along the shown road to the fight, its loot and one payment', async () => {
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');

    // Two far lairs stand beside the ordinary six.
    expect(await farLairs(app, first)).toEqual([bridge, redoubt]);
    expect((await huntList(app, first)).filter(({ lair }) => lair)).toHaveLength(8);
    for (const company of [first, next]) await goTo(company, place(bridge).issuerLocation);

    const before = await surroundings(app, first);
    expect(before.map.sites.map(({ siteId }) => siteId)).not.toContain(bridgeSite);
    expect((await setOut(app, first, bridgeSite)).json()).toMatchObject({
      code: 'MAP_INFORMATION_REQUIRED',
    });

    expect(await huntCommand(app, first, bridge, 'ACCEPT')).toMatchObject({ ok: true });
    const after = await surroundings(app, first);
    expect(after.map.sites).toContainEqual(
      expect.objectContaining({ siteId: bridgeSite, name: 'Караульный мост', kind: 'LANDMARK' }),
    );
    expect(after.map.cartography!.sites).toContainEqual(
      expect.objectContaining({ siteId: bridgeSite, questMarker: true, visited: false }),
    );
    const chart = after.map.cartography!;
    const shown = knownBits(chart.charted) - knownBits(before.map.cartography!.charted);
    // A strip, not a region: a few dozen cells of the whole map.
    expect(shown).toBeGreaterThan(5);
    expect(shown).toBeLessThan(60);
    // The other company learns nothing from an order it did not take.
    expect((await surroundings(app, next)).map.sites).toEqual(before.map.sites);

    expect(await walk(app, first, bridgeSite)).toBeCloseTo(ROADS.bridge, 0);
    const there = await surroundings(app, first);
    expect(there).toMatchObject({ observerSiteId: bridgeSite });
    expect(there.observedHostiles.map(({ entityId }) => entityId)).toEqual(
      place(bridge).hostiles.map(({ entityId }) => entityId),
    );
    expect(await camp(app, first, 'BeginFieldCamp')).toBe('UNSUPPORTED_ACTION');

    // Another company came on its own. It may take the reward on the spot, and lose it again.
    await goTo(next, place(bridge).objectiveLocation);
    expect(await huntCommand(app, next, bridge, 'ACCEPT')).toMatchObject({ ok: true });
    expect((await hunt(app, first, bridge))!.lair).toMatchObject({ takenOver: true });
    expect(await huntCommand(app, next, bridge, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(app, next, bridge))!;
    await playBattle(app, [next], encounterId!, true);
    expect(await huntCommand(app, first, bridge, 'ACCEPT')).toMatchObject({ ok: true });

    await weaken(worldId, bridge);
    await win(app, [first], bridge);
    const lootUrl = `/company/hostile-loot/${bridge}`;
    const loot = (
      await app.inject({ method: 'GET', url: lootUrl, headers: headersOf(first) })
    ).json<HostileLootAvailabilityDto>();
    const source = loot.sources[0]!;
    const taken = await app.inject({
      method: 'POST',
      url: `${lootUrl}/pickup`,
      headers: headersOf(first),
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: loot.publicRevision,
        instanceId: bridge,
        hostileId: source.hostileId,
        itemId: source.items[0]!.itemId,
        toContainerId: loot.targetContainerIds[0]!,
      },
    });
    expect(taken.json(), taken.body).toMatchObject({ ok: true });
    expect(await huntCommand(app, first, bridge, 'PICKUP')).toMatchObject({ ok: true });

    // Nobody is left here, so the company may camp.
    expect((await surroundings(app, first)).observedHostiles).toEqual([]);
    expect(await camp(app, first, 'BeginFieldCamp')).toBe('OK');
    expect(await camp(app, first, 'EndFieldCamp')).toBe('OK');

    await walk(app, first, place(bridge).issuerLocation.siteId);
    const purse = await cash(first);
    const paid = await Promise.all([
      huntCommand(app, first, bridge, 'PRESENT'),
      huntCommand(app, first, bridge, 'PRESENT'),
    ]);
    expect(paid.filter(({ ok }) => ok)).toHaveLength(1);
    expect((await cash(first)) - purse).toBeGreaterThan(0n);
    expect((await cash(first)) - purse).toBeLessThanOrEqual(130_000_000n);

    // After a restart the place stays cleared, known and empty, and keeps its turn until tomorrow.
    const restarted = startServer(worldId);
    expect(await hunt(restarted, first, bridge)).toMatchObject({ knownState: 'SETTLED' });
    expect(await farLairs(restarted, next)).toEqual([redoubt]);
    expect((await surroundings(restarted, first)).map.sites.map(({ siteId }) => siteId)).toContain(
      bridgeSite,
    );
    // The other company spends that day at the place itself: it eats, and its wages fall due.
    await passTime(360 * MINUTE);
    const ruin = 'ci.m1.lair-ruin.1.1.2';
    expect(await farLairs(restarted, next)).toEqual(['ci.m1.lair-redoubt.0.2.2', ruin]);

    // A helper is shown the same road, and both fight at its end.
    await goTo(next, place(ruin).issuerLocation);
    expect(await huntCommand(restarted, first, ruin, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await huntCommand(restarted, next, ruin, 'HELP')).toMatchObject({ ok: true });
    const { siteId } = place(ruin).objectiveLocation;
    for (const company of [first, next]) await walk(restarted, company, siteId);
    await weaken(worldId, ruin);
    await win(restarted, [first, next], ruin);
    expect(await huntCommand(restarted, next, ruin, 'PICKUP')).toMatchObject({ ok: true });
  }, 120_000);

  it('shows a road that can be walked both ways to every far place', async () => {
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Walker');
    await farLairs(app, company);
    for (const wild of WILD_LAIR_PLACE_IDS) {
      const id = await settle(wild);
      const { issuerLocation, objectiveLocation } = place(id);
      await goTo(company, issuerLocation);
      expect(await huntCommand(app, company, id, 'ACCEPT')).toMatchObject({ ok: true });
      const minutes = await walk(app, company, objectiveLocation.siteId);
      expect(Math.abs(minutes - ROADS[wild as keyof typeof ROADS]), wild).toBeLessThan(1);
      await walk(app, company, issuerLocation.siteId);
    }
  }, 120_000);

  it('lets a company that took the lair at the mill walk there and back', async () => {
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Miller');
    const id = await settle('mill');
    const { issuerLocation, objectiveLocation } = place(id);
    await goTo(company, issuerLocation);
    await surroundings(app, company);
    await exploreEverything(company);
    expect((await setOut(app, company, objectiveLocation.siteId)).json()).toMatchObject({
      code: 'ROUTE_FORBIDDEN',
    });
    expect(await huntCommand(app, company, id, 'ACCEPT')).toMatchObject({ ok: true });
    await walk(app, company, objectiveLocation.siteId);
    await walk(app, company, issuerLocation.siteId);
  }, 60_000);

  it('shows the pack at the graves only to a company that stands there at night', async () => {
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Watcher');
    await goTo(company, place(await settle('graves')).objectiveLocation);
    const seen: Record<string, number> = {};
    for (let step = 0; step < 3; step += 1) {
      const { light, observedHostiles } = await surroundings(app, company);
      seen[light.phase] = observedHostiles.length;
      await passTime(5 * MINUTE);
    }
    expect(seen).toEqual({ DAY: 0, NIGHT: 4 });
  }, 60_000);
});
