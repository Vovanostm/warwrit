import { randomUUID } from 'node:crypto';

import {
  huntProfile,
  lairInstanceId,
  readCompanyCombatAggregateState,
  type BattleState,
  type LairPlaceId,
} from '@warwrit/game-core';
import {
  type HostileLootAvailabilityDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
} from '@warwrit/protocol';
import { describe, expect, it } from 'vitest';

import { readEncounterAccess } from '../encounters/access.js';
import { verifyEncounterReplay } from '../encounters/executor.js';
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
  fight,
  settle,
  win,
  weaken,
  setTick,
} = huntFixture();

/** Opens a lair there on the first day, whatever the turn. */
async function plant(worldId: string, place: LairPlaceId) {
  const id = lairInstanceId({ place, birthDay: 0, step: 1, paysDouble: true });
  await database!
    .transaction()
    .execute((transaction) =>
      ensureHuntGenesisInTransaction(transaction, worldId, huntProfile(id)!),
    );
  return id;
}

const goTo = (company: Company, instanceId: string, side: 'issuerLocation' | 'objectiveLocation') =>
  setCompanyLocation(company.worldId, company.companyId, huntProfile(instanceId)![side]);

describe.skipIf(database === undefined)('lairs of beasts (isolated PostgreSQL)', () => {
  it('pays for a bear and leaves its hide to the winner', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Hunter');
    const bear = await plant(worldId, 'hives');
    await goTo(company, bear, 'issuerLocation');
    expect((await hunt(app, company, bear))!.lair).toMatchObject({
      foes: [{ kind: 'BEAR', count: 1 }],
      growing: false,
    });
    expect(await huntCommand(app, company, bear, 'ACCEPT')).toMatchObject({ ok: true });
    await goTo(company, bear, 'objectiveLocation');
    await weaken(worldId, bear);
    await win(app, [company], bear);

    const lootUrl = `/company/hostile-loot/${bear}`;
    const headers = { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId };
    const read = async () =>
      (
        await app.inject({ method: 'GET', url: lootUrl, headers })
      ).json<HostileLootAvailabilityDto>();
    const loot = await read();
    const [source] = loot.sources;
    expect(source!.items).toEqual([expect.objectContaining({ definitionId: 'bear-hide' })]);
    const taken = await app.inject({
      method: 'POST',
      url: `${lootUrl}/pickup`,
      headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: loot.publicRevision,
        instanceId: bear,
        hostileId: source!.hostileId,
        itemId: source!.items[0]!.itemId,
        toContainerId: loot.targetContainerIds[0]!,
      },
    });
    expect(taken.json(), taken.body).toMatchObject({ ok: true });
    expect((await read()).sources.flatMap(({ items }) => items)).toEqual([]);

    expect(await huntCommand(app, company, bear, 'PICKUP')).toMatchObject({ ok: true });
    await goTo(company, bear, 'issuerLocation');
    const before = await cash(company);
    expect(await huntCommand(app, company, bear, 'PRESENT')).toMatchObject({ ok: true });
    expect((await cash(company)) - before).toBeGreaterThan(0n);
  }, 60_000);

  it('robs the villages of beasts, and the dead rob nobody', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const company = await found(worldId, app, 'Bystander');
    const hives = await plant(worldId, 'hives');
    await plant(worldId, 'burial');
    await plant(worldId, 'clay-bank');
    await huntList(app, company);
    await setTick(worldId, 4000);
    await huntList(app, company);
    const raids = await database!
      .selectFrom('settlement_raids')
      .select(['instance_id', 'robbed_site_id', 'campaign_day'])
      .where('world_id', '=', worldId)
      .where('instance_id', '~', 'hives|burial|clay-bank')
      .orderBy('instance_id')
      .execute();
    expect(raids).toEqual([
      {
        instance_id: expect.stringContaining('burial'),
        robbed_site_id: 'tikhaya-gat',
        campaign_day: 4,
      },
      { instance_id: expect.stringContaining('clay-bank'), robbed_site_id: null, campaign_day: 4 },
      { instance_id: hives, robbed_site_id: 'severny-dvor', campaign_day: 2 },
    ]);
  }, 60_000);

  it('counts a fighter whom a grave beast has eaten as dead, and replays that battle', async () => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const worldId = randomUUID();
      const app = startServer(worldId);
      const company = await found(worldId, app, 'Prey');
      const burial = await plant(worldId, 'burial');
      await goTo(company, burial, 'issuerLocation');
      expect(await huntCommand(app, company, burial, 'ACCEPT')).toMatchObject({ ok: true });
      await goTo(company, burial, 'objectiveLocation');
      expect(await huntCommand(app, company, burial, 'JOIN')).toMatchObject({ ok: true });
      const encounterId = (await hunt(app, company, burial))!.encounterId!;
      await fight(app, [company], encounterId);
      const { state } = await database!
        .selectFrom('encounters')
        .select('state')
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const units = (state as BattleState).units;
      const eaten = units.find((unit) => unit.eaten && !unit.id.startsWith('world.'));
      // Battle dice differ in every run, and in some of them nobody is eaten.
      if (!eaten) continue;

      const view = await readEncounterAccess(database!, company.accountId, encounterId);
      expect(view!.projection.units.find(({ id }) => id === eaten.id)).toMatchObject({
        status: 'dead',
        eaten: true,
      });
      expect(view!.projection.units.find(({ id }) => id === eaten.id)).not.toHaveProperty(
        'survived',
      );
      expect(view!.projection.units.some(({ feasts }) => feasts)).toBe(true);
      expect(await verifyEncounterReplay(database!, encounterId)).toBe(true);
      await settle(app, [company], encounterId);
      const saved = await database!
        .selectFrom('company_snapshots')
        .select('state')
        .where('world_id', '=', worldId)
        .where('company_id', '=', company.companyId)
        .executeTakeFirstOrThrow();
      expect(
        readCompanyCombatAggregateState(saved.state).economy.lifecycle.characters.find(
          ({ identity }) => String(identity.characterId) === eaten.id,
        )?.presence.availability,
      ).toBe('DEAD');
      return;
    }
    throw new Error('No grave beast reached a body in eight battles');
  }, 180_000);
});
