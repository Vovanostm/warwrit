import { randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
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
  startServer,
  found,
  hunt,
  huntList,
  huntCommand,
  playBattle,
  win,
  rest,
  weaken,
  setTick,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

async function goTo(
  company: Company,
  instanceId: string,
  side: 'issuerLocation' | 'objectiveLocation',
) {
  await setCompanyLocation(
    company.worldId,
    company.companyId,
    combat.huntProfile(instanceId)![side],
  );
}

async function take(app: App, company: Company, instanceId: string) {
  await goTo(company, instanceId, 'issuerLocation');
  expect(await huntCommand(app, company, instanceId, 'ACCEPT')).toMatchObject({ ok: true });
  await goTo(company, instanceId, 'objectiveLocation');
}

async function snapshot({ worldId, companyId }: Company) {
  const row = await database!
    .selectFrom('company_snapshots')
    .select(['state', 'public_revision'])
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirstOrThrow();
  const { economy } = combat.readCompanyCombatAggregateState(row.state);
  return { revision: String(row.public_revision), economy, items: economy.physical!.items };
}

async function battle(encounterId: string) {
  const row = await database!
    .selectFrom('encounters')
    .select(['setup', 'state'])
    .where('id', '=', encounterId)
    .executeTakeFirstOrThrow();
  return { setup: row.setup as combat.BattleSetupV3, state: row.state as combat.BattleState };
}

const ownHeaders = (company: Company) => ({
  ...company.headers,
  [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId,
});

async function readLoot(app: App, company: Company, instanceId: string) {
  const response = await app.inject({
    method: 'GET',
    url: `/company/hostile-loot/${instanceId}`,
    headers: ownHeaders(company),
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<HostileLootAvailabilityDto>();
}

async function pickUp(
  app: App,
  company: Company,
  instanceId: string,
  hostileId: string,
  itemId: string,
) {
  const loot = await readLoot(app, company, instanceId);
  const response = await app.inject({
    method: 'POST',
    url: `/company/hostile-loot/${instanceId}/pickup`,
    headers: ownHeaders(company),
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      expectedPublicRevision: loot.publicRevision,
      instanceId,
      hostileId,
      itemId,
      toContainerId: loot.targetContainerIds[0]!,
    },
  });
  expect(response.json(), response.body).toMatchObject({ ok: true });
}

async function companyCommand(app: App, company: Company, type: string, payload: object) {
  const response = await app.inject({
    method: 'POST',
    url: '/company/commands',
    headers: ownHeaders(company),
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: (await snapshot(company)).revision,
      type,
      payload,
    },
  });
  expect(response.statusCode, response.body).toBe(200);
}

/** Everyone puts on what lies in their own pack, as the player does before the first contract. */
async function arm(app: App, company: Company) {
  const { economy, items } = await snapshot(company);
  for (const { containerId, carrier } of economy.physical!.containers) {
    if (carrier?.kind !== 'CHARACTER') continue;
    for (const item of items.filter((entry) => entry.containerId === containerId)) {
      const { slot } = combat.COMPANY_CATALOGUE.items.find(({ id }) => id === item.definitionId)!;
      if (!slot) continue;
      const payload = { characterId: carrier.id, itemId: item.itemId, slotId: slot };
      await companyCommand(app, company, 'EquipItem', payload);
    }
  }
}

/** Puts an item on the captain. Whatever he lays aside goes to the wagon. */
async function wear(
  app: App,
  company: Company,
  itemId: string,
  slotId: 'BODY' | 'MAIN_HAND',
  aside?: string,
) {
  const { economy, items } = await snapshot(company);
  const characterId = economy.lifecycle.company!.currentLeaderId!;
  const { containers } = economy.physical!;
  const pack = containers.find(({ carrier }) => carrier?.id === characterId)!.containerId;
  const wagon = containers.find(({ kind }) => kind === 'PARTY_SUPPLY')!.containerId;
  const move = async (moved: string, toContainerId: string) => {
    const fromContainerId = items.find((item) => item.itemId === moved)!.containerId;
    if (fromContainerId === toContainerId) return;
    const payload = { itemId: moved, quantity: 1, fromContainerId, toContainerId };
    await companyCommand(app, company, 'TransferItem', payload);
  };
  const old = items.find(
    ({ definitionId, equipped }) => definitionId === aside && equipped?.characterId === characterId,
  );
  if (old) await move(old.itemId, wagon);
  await move(itemId, pack);
  await companyCommand(app, company, 'EquipItem', { characterId, itemId, slotId });
  return characterId;
}

async function storedGear(worldId: string, instanceId: string) {
  const { rows } = await sql<{ readonly foe: combat.FirstHuntHostileDefinition & Gear }>`
    select foe from world_hunt_states, jsonb_array_elements(hostiles) foe
    where world_id = ${worldId} and instance_id = ${instanceId}
  `.execute(database!);
  return rows.map(({ foe }) => foe);
}
interface Gear {
  readonly gear?: { readonly items: readonly combat.ItemInstance[] };
}

describe.skipIf(database === undefined)('gear of bandits (isolated PostgreSQL)', () => {
  it('lets a company take the coat and axe of a veteran, wear them and fight with them', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Taker');
    await arm(app, company);
    const gate = 'ci.m1.lair-gate.0.2.2';
    const veteranId = 'world.raider.lair-gate.veteran.0.3';
    await huntList(app, company);
    await setTick(worldId, 1000);
    expect(
      (await huntList(app, company)).find(({ instanceId }) => instanceId === gate),
    ).toMatchObject({
      terms: { rewardQ: '190000000' },
      lair: { foes: [{ kind: 'AXEMAN' }, { kind: 'ARCHER' }, { kind: 'VETERAN' }], advice: 'FOUR' },
    });

    await take(app, company, gate);
    await weaken(worldId, gate);
    await win(app, [company], gate);

    const { encounterId } = (await hunt(app, company, gate))!;
    const fight = await battle(encounterId!);
    expect(fight.setup.units.find(({ id }) => id === veteranId)).toMatchObject({
      weaponId: 'raider',
      weapon: combat.itemWeaponNumbers({ definitionId: 'war-axe' }),
      moralePolicy: 'human',
      attributes: { armor: 60, stamina: 80, initiative: 40 },
    });
    const veteran = fight.state.units.find(({ id }) => id === veteranId)!;
    const loot = (await readLoot(app, company, gate)).sources.find(
      ({ hostileId }) => hostileId === veteranId,
    )!;
    expect(loot.items.map(({ itemId: _, ...item }) => item)).toEqual([
      { definitionId: 'war-axe', currentCondition: 10000, maximumCondition: 10000 },
      { definitionId: 'leather-coat', currentCondition: veteran.armor, maximumCondition: 60 },
    ]);
    const [axe, coat] = loot.items;
    for (const { itemId } of loot.items) await pickUp(app, company, gate, veteranId, itemId);
    await wear(app, company, axe!.itemId, 'MAIN_HAND', 'shield');
    const captainId = await wear(app, company, coat!.itemId, 'BODY');

    // The next enemy meets the same person behind another coat and another axe.
    const ferry = 'ci.m1.lair-ferry.0.2.2';
    await take(app, company, ferry);
    await rest(company);
    expect(await huntCommand(app, company, ferry, 'JOIN')).toMatchObject({ ok: true });
    const next = await battle((await hunt(app, company, ferry))!.encounterId!);
    const helmet = (await snapshot(company)).items.find(
      ({ equipped, definitionId }) =>
        equipped?.characterId === captainId && definitionId === 'simple-helmet',
    )!;
    const captainIn = ({ setup }: Awaited<ReturnType<typeof battle>>) =>
      setup.units.find(({ id }) => id === combat.unitId(captainId))!;
    const { stamina, initiative } = captainIn(fight).attributes;
    expect(captainIn(next)).toMatchObject({
      weaponId: 'raider',
      weapon: { baseDamage: 24, damageVariance: 4, armorDamagePercent: 110 },
      attributes: {
        armor: 60 + helmet.maximumCondition,
        // The coat weighs on him: a burden of four, and half of it on initiative.
        stamina: stamina - 4,
        initiative: initiative - 2,
      },
      initialPools: { armor: veteran.armor + helmet.currentCondition },
    });
  }, 120_000);

  it('hands over exactly the named item a captain carried and refuses a forged one', async () => {
    // One captain in three carries one, and here his plate must have a name.
    const mill = 'ci.m1.lair-mill.1.3.2';
    const captain = combat.huntProfile(mill)!.hostiles[3]!;
    let worldId = randomUUID();
    const plateOf = (world: string) =>
      combat
        .foeGear(world, captain)!
        .find(({ named, definitionId }) => named && definitionId === 'plate-coat');
    while (!plateOf(worldId)) worldId = randomUUID();
    const { named } = plateOf(worldId)!;
    const maximumCondition = combat.itemMaximumArmor(plateOf(worldId)!)!;

    const app = startServer(worldId);
    const company = await found(worldId, app, 'Named');
    await arm(app, company);
    await setTick(worldId, 3000);
    await database!
      .transaction()
      .execute((transaction) =>
        ensureHuntGenesisInTransaction(transaction, worldId, combat.huntProfile(mill)!),
      );
    const board = await huntList(app, company);
    expect(board.find(({ instanceId }) => instanceId === mill)).toMatchObject({
      terms: { rewardQ: '460000000' },
      lair: {
        foes: [
          { kind: 'DESERTER', count: 1 },
          { kind: 'AXEMAN', count: 1 },
          { kind: 'DESERTER_ARCHER', count: 1 },
          { kind: 'CAPTAIN', count: 1 },
        ],
        growing: false,
        advice: 'TWO_COMPANIES_ARMORED',
      },
    });
    expect(JSON.stringify(board)).not.toMatch(/named|plate-coat/);
    expect(JSON.stringify(board)).not.toContain(named!.nameId);

    await take(app, company, mill);
    await weaken(worldId, mill);
    expect(await huntCommand(app, company, mill, 'JOIN')).toMatchObject({ ok: true });
    const first = (await hunt(app, company, mill))!.encounterId!;
    const burden = combat.itemBurden(plateOf(worldId)!) + 6;
    expect(
      (await battle(first)).setup.units.find(({ id }) => id === captain.entityId),
    ).toMatchObject({
      weaponId: 'great-weapon',
      weapon: { baseDamage: 36 },
      attributes: {
        armor: maximumCondition + 60,
        stamina: 80 - burden,
        initiative: 40 - Math.floor(burden / 2),
      },
    });
    await playBattle(app, [company], first);
    if ((await hunt(app, company, mill))!.knownState !== 'PROOF_AVAILABLE') {
      await rest(company);
      await weaken(worldId, mill);
      await win(app, [company], mill);
    }
    const lootOfCaptain = async (server: App) =>
      (await readLoot(server, company, mill)).sources.find(
        ({ hostileId }) => hostileId === captain.entityId,
      )!.items;
    const plate = (await lootOfCaptain(app)).find(({ nameId }) => nameId === named!.nameId)!;
    expect(plate).toMatchObject({ definitionId: 'plate-coat', maximumCondition });

    // Somebody raises one bonus in the saved world. The server serves and moves nothing.
    const honest = await storedGear(worldId, mill);
    const store = async (foes: unknown) => {
      await sql`
        update world_hunt_states set hostiles = ${JSON.stringify(foes)}::jsonb
        where world_id = ${worldId} and instance_id = ${mill}
      `.execute(database!);
    };
    const forged = structuredClone(honest);
    const item = forged[3]!.gear!.items.find((entry) => entry.named)!;
    const { burdenPercent = 0 } = item.named!.bonuses;
    Object.assign(item.named!.bonuses, { burdenPercent: burdenPercent === -50 ? -49 : -50 });
    await store(forged);
    const url = `/company/hostile-loot/${mill}`;
    const headers = ownHeaders(company);
    expect((await app.inject({ method: 'GET', url, headers })).statusCode).toBe(500);
    const before = await snapshot(company);
    const refused = await app.inject({
      method: 'POST',
      url: `${url}/pickup`,
      headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: before.revision,
        instanceId: mill,
        hostileId: captain.entityId,
        itemId: plate.itemId,
        toContainerId: before.economy.physical!.containers.find(
          ({ kind }) => kind === 'PARTY_SUPPLY',
        )!.containerId,
      },
    });
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(await snapshot(company)).toEqual(before);
    await store(honest);

    // The honest item survives a restart in the world and then in the save of its new owner.
    await pickUp(startServer(worldId), company, mill, captain.entityId, plate.itemId);
    await huntList(startServer(worldId), company);
    expect(
      (await snapshot(company)).items.find(({ itemId }) => itemId === plate.itemId),
    ).toMatchObject({
      definitionId: 'plate-coat',
      named,
      currentCondition: plate.currentCondition,
      maximumCondition,
      owner: { kind: 'COMPANY', id: company.companyId },
    });
  }, 120_000);

  it('leaves the gear of an authored raider hunt as it was', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Old road');
    const post = 'ci.m1.toll-post.01';
    await take(app, company, post);
    expect(await huntCommand(app, company, post, 'JOIN')).toMatchObject({ ok: true });
    const { setup } = await battle((await hunt(app, company, post))!.encounterId!);
    const foes = setup.units.filter(({ id }) => id.startsWith('world.'));
    expect(foes).toHaveLength(2);
    for (const foe of foes) {
      expect(foe).not.toHaveProperty('weapon');
      expect(foe).toMatchObject({ moralePolicy: 'human', attributes: { armor: 40, stamina: 80 } });
    }
    expect(
      (await storedGear(worldId, post)).map(({ gear }) =>
        gear!.items.map(({ definitionId, currentCondition, maximumCondition }) => [
          definitionId,
          currentCondition,
          maximumCondition,
        ]),
      ),
    ).toEqual([
      [
        ['raider-weapon', 10000, 10000],
        ['padded-coat', 40, 40],
      ],
      [
        ['bow', 10000, 10000],
        ['padded-coat', 40, 40],
      ],
    ]);
  }, 60_000);
});
