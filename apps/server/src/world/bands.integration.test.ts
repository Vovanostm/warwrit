import { randomUUID } from 'node:crypto';

import {
  ambushInstanceId,
  BAND_RULES,
  bandDistanceFp,
  bandInstanceId,
  bandPatrolAt,
  COMPANY_CATALOGUE,
  convoysOfDay,
  escortPayQ,
  hexDistance,
  huntProfile,
  lairInstanceId,
  merchantsOfDay,
  MICRO_FP_PER_FP,
  ordinaryContractProfile,
  PAINTED_ATLAS_REGION,
  PAINTED_ATLAS_SITES,
  previewCombatMovement,
  readCompanyCombatAggregateState,
  repeatOrderId,
  repeatOrdersOfDay,
  type BandId,
  type BattleState,
  type LairPlaceId,
  type OrdinaryContractState,
  type PointMicroFp,
  type RepeatOrder,
  WHOSE_WOLVES_INSTANCE_ID,
} from '@warwrit/game-core';
import type {
  CompanyHoldingsDto,
  CompanyReturnReportReadResponseDto,
  DeceasedWageQuoteDto,
  HostileLootAvailabilityDto,
  OrdinaryPlayerCompanyCommandV2Dto,
  RoadBandDto,
  WorldFreeMovementV2RequestDto,
  WorldFreeMovementV2ResponseDto,
  WorldSurroundingsDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { beforeEach, describe, expect, it } from 'vitest';

import { ensureHuntGenesisInTransaction } from '../contracts/first-hunt-runtime.js';
import { huntFixture, type Company } from '../contracts/hunt.fixture.js';
import { isOrderOffered } from '../contracts/repeat-orders.js';
import { applyPendingFirstHuntTerminalEffects } from '../encounters/effects.js';
import {
  executeEncounterAiWake,
  executeEncounterTimeout,
  listDueEncounterAiWakes,
  listDueEncounterTimeouts,
  verifyEncounterReplay,
} from '../encounters/executor.js';
import {
  bandPatrol,
  homeless,
  readWorldBand,
  readWorldBands,
  saveWorldBand,
} from './band-store.js';
import { tickWorldBands } from './band-worker.js';
import { readWorldClock } from './clock.js';
import { PAINTED_GAME_WORLD_ID } from './map-context.js';
import { PLAYER_ONLINE_MS } from './road-status.js';

const fixture = huntFixture();
const { database } = fixture;
const worldId = PAINTED_GAME_WORLD_ID;
const bandId = 'south-road';

type App = ReturnType<typeof fixture.startServer>;
type MovementTarget = Extract<
  WorldFreeMovementV2RequestDto['action'],
  { readonly kind: 'MOVE_TO' }
>['target'];

const headersOf = (company: Company) => ({
  ...company.headers,
  'x-warwrit-expected-company-id': company.companyId,
});
const patrolAt = (elapsedMs: number, id: BandId = bandId) =>
  bandPatrolAt(bandPatrol(id), elapsedMs).point;
/** What a company sees of one band. */
const seenOf = (road: RoadBandDto, id: BandId = bandId) =>
  road.bands.find((band) => band.bandId === id);

describe.skipIf(database === undefined)('bands on the roads (PostgreSQL)', () => {
  const db = database!;
  let day = 0;

  /** Every scene starts at dawn of its own campaign day, with nobody else on the road. */
  beforeEach(async () => {
    day += 10;
    await db.deleteFrom('world_bands').execute();
    await db.deleteFrom('company_road_status').execute();
    await dawn();
  });

  const dawn = () =>
    sql`
      insert into world_campaign_clocks (world_id, epoch_ms, starting_tick, qa_offset_ms)
      values (${worldId}, ${String(Date.now())}, ${String(day * 1000)}, 0)
      on conflict (world_id) do update set epoch_ms = excluded.epoch_ms,
        starting_tick = excluded.starting_tick, qa_offset_ms = 0
    `.execute(db);

  const pass = (ms: number) =>
    sql`update world_campaign_clocks set qa_offset_ms = qa_offset_ms + ${ms}
        where world_id = ${worldId}`.execute(db);
  const tick = () =>
    tickWorldBands(db, worldId, (error) => {
      throw error;
    });
  const readBandRow = async (id: BandId = bandId) =>
    (await db.transaction().execute((tx) => readWorldBand(tx, worldId, id)))!;
  const activity = async (id: BandId = bandId) => (await readBandRow(id)).activity;
  const stateOf = async (company: Company) =>
    readCompanyCombatAggregateState(
      (
        await db
          .selectFrom('company_snapshots')
          .select('state')
          .where('world_id', '=', worldId)
          .where('company_id', '=', company.companyId)
          .executeTakeFirstOrThrow()
      ).state,
    );
  const battlesOf = async (instanceId: string) =>
    (
      await db
        .selectFrom('encounter_admissions')
        .select(['encounter_id', 'instance_id'])
        .where('instance_id', '=', instanceId)
        .execute()
    ).map((row) => row.encounter_id);
  const battles = () => battlesOf(bandInstanceId({ bandId, day }));

  async function look(app: App, company: Company): Promise<RoadBandDto> {
    const response = await app.inject({
      method: 'GET',
      url: '/world/road-band',
      headers: headersOf(company),
    });
    expect(response.statusCode, response.body).toBe(200);
    return response.json();
  }

  async function order(
    app: App,
    company: Company,
    command: Pick<OrdinaryPlayerCompanyCommandV2Dto, 'type' | 'payload'>,
  ) {
    const response = await app.inject({
      method: 'POST',
      url: '/company/commands',
      headers: headersOf(company),
      payload: {
        schemaVersion: 2,
        commandId: randomUUID(),
        expectedPublicRevision: (await stateOf(company)).economy.lifecycle.knowledge.revision,
        ...command,
      },
    });
    return response.json<{ ok: boolean; code?: string }>();
  }

  /** Everyone puts on what he carries, as a player would have him do. */
  async function arm(
    app: App,
    company: Company,
    wanted: (definitionId: string) => boolean = () => true,
  ) {
    const { physical } = (await stateOf(company)).economy;
    for (const item of physical!.items) {
      const { carrier } = physical!.containers.find(
        ({ containerId }) => containerId === item.containerId,
      )!;
      const slotId = COMPANY_CATALOGUE.items.find(({ id }) => id === item.definitionId)!.slot;
      if (carrier?.kind !== 'CHARACTER' || !slotId || !wanted(item.definitionId)) continue;
      const equipped = await order(app, company, {
        type: 'EquipItem',
        payload: { characterId: carrier.id, itemId: item.itemId, slotId },
      });
      expect(equipped).toMatchObject({ ok: true });
    }
  }

  async function foundOnRoad(
    app: App,
    name: string,
    point: PointMicroFp,
    wanted?: (definitionId: string) => boolean,
  ): Promise<Company> {
    const company = await fixture.found(worldId, app, name);
    await arm(app, company, wanted);
    await fixture.setCompanyLocation(worldId, company.companyId, {
      kind: 'TERRAIN',
      regionVersion: PAINTED_ATLAS_REGION.mapEdition,
      q: point.xMicroFp,
      r: point.zMicroFp,
    });
    return company;
  }

  const walkTo = (app: App, company: Company, point: PointMicroFp) =>
    travel(app, company, {
      kind: 'TERRAIN',
      xFp: Math.round(Number(point.xMicroFp) / MICRO_FP_PER_FP),
      zFp: Math.round(Number(point.zMicroFp) / MICRO_FP_PER_FP),
    });

  async function travel(app: App, company: Company, target: MovementTarget) {
    const read = await app.inject({
      method: 'GET',
      url: '/world/free-movement?schemaVersion=2',
      headers: headersOf(company),
    });
    expect(read.statusCode, read.body).toBe(200);
    const { publicRevision, movementEpoch } = read.json();
    const response = await app.inject({
      method: 'POST',
      url: '/world/free-movement',
      headers: headersOf(company),
      payload: {
        schemaVersion: 2,
        commandId: randomUUID(),
        expectedPublicRevision: publicRevision,
        expectedMovementEpoch: movementEpoch,
        action: {
          kind: 'MOVE_TO',
          mapEdition: PAINTED_ATLAS_REGION.mapEdition,
          target,
        },
      },
    });
    return response;
  }

  /** One second after another until the band does this. The open game keeps asking. */
  async function until(
    state: Awaited<ReturnType<typeof activity>>['state'],
    playing: readonly (() => Promise<unknown>)[] = [],
    id: BandId = bandId,
  ) {
    for (let second = 0; second < 200; second += 1) {
      await tick();
      const now = await activity(id);
      if (now.state === state) return now;
      await pass(1000);
      for (const ask of playing) await ask();
    }
    throw new Error(`The band never came to ${state}: ${JSON.stringify(await activity(id))}`);
  }

  /** Nobody gives an order. The battle goes on until its end, or until somebody has seen enough. */
  async function playUnattended(
    encounterId: string,
    seenEnough: () => Promise<boolean> = () => Promise.resolve(false),
  ) {
    for (let step = 0; step < 2000; step += 1) {
      if (await seenEnough()) return;
      const row = await db
        .selectFrom('encounters')
        .select('status')
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      if (row.status === 'resolved') return;
      // No turn has to wait for its second here. World time still runs on evenly.
      await sql`
        with due as (
          update encounters set deadline_at = clock_timestamp() - interval '5 seconds'
          where id = ${encounterId} and deadline_at is not null returning activation_id, deadline_at
        )
        update encounter_activation_policies as policy
        set started_at = due.deadline_at - interval '1 second', deadline_at = due.deadline_at
        from due where policy.encounter_id = ${encounterId} and policy.activation_id = due.activation_id
      `.execute(db);
      const later = new Date(Date.now() + 60_000);
      for (const wake of await listDueEncounterAiWakes(db, later))
        await executeEncounterAiWake(db, wake);
      for (const timeout of await listDueEncounterTimeouts(db))
        await executeEncounterTimeout(db, timeout);
    }
    throw new Error('The battle never ended');
  }

  const readLoot = async (
    app: App,
    company: Company,
    instanceId = bandInstanceId({ bandId, day }),
  ) => {
    const response = await app.inject({
      method: 'GET',
      url: `/company/hostile-loot/${instanceId}`,
      headers: headersOf(company),
    });
    expect(response.statusCode, response.body).toBe(200);
    return response.json<HostileLootAvailabilityDto>();
  };
  const truceMs = (road: RoadBandDto) =>
    Number(BigInt(road.truce!.untilMs) - BigInt(road.serverTimeMs));
  const locationAt = (point: PointMicroFp) => ({
    kind: 'TERRAIN' as const,
    regionVersion: PAINTED_ATLAS_REGION.mapEdition,
    q: point.xMicroFp,
    r: point.zMicroFp,
  });
  const partyLocation = async (company: Company) =>
    (await stateOf(company)).economy.lifecycle.parties[0]!.location;

  /** The band starts at home and walks this way. A company here is noticed at once. */
  const ahead = patrolAt(40_000);

  /** The player has been in the game for a while, so his first minute of peace is over. */
  async function enter(app: App, company: Company) {
    await look(app, company);
    await db
      .updateTable('company_road_status')
      .set({ truce_reason: null, truce_until_ms: null })
      .where('company_id', '=', company.companyId)
      .execute();
  }

  /** The band's people are in the world before they meet anybody, and so weak that they lose. */
  async function weakenBand(instanceId = bandInstanceId({ bandId, day })) {
    await db
      .transaction()
      .execute((transaction) =>
        ensureHuntGenesisInTransaction(transaction, worldId, huntProfile(instanceId)!),
      );
    await fixture.weaken(worldId, instanceId);
  }

  /** Bring a company and the band together. */
  async function meet(app: App, company: Company, id: BandId = bandId) {
    const ask = () => look(app, company);
    await enter(app, company);
    await until('CHASE', [ask], id);
    await pass(1000);
    await tick();
    const battle = await until('BATTLE', [ask], id);
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    return battle;
  }

  it('meets a company once, leaves its gear, and is gone until the next day', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Дозорная', ahead);
    await enter(app, company);
    await tick();
    const warned = await look(app, company);
    expect(warned).toMatchObject({
      pursued: false,
      truce: null,
      encounterId: null,
      lastBattle: null,
    });
    expect(seenOf(warned)).toMatchObject({
      foes: [{ kind: 'AXEMAN', count: 2 }],
      advice: 'TWO',
      moving: true,
      busy: false,
      pursuing: false,
      attacked: false,
    });
    expect(seenOf(warned)!.distanceFp).toBeLessThanOrEqual(BAND_RULES.noticeFp.day);

    const instanceId = bandInstanceId({ bandId, day });
    await weakenBand(instanceId);
    await until('CHASE', [() => look(app, company)]);
    const chased = await look(app, company);
    expect(chased.pursued).toBe(true);
    expect(seenOf(chased)).toMatchObject({ pursuing: true });
    // Two servers and the player's own orders, all at the same moment.
    const answers: number[] = [];
    for (let second = 0; (await activity()).state === 'CHASE' && second < 120; second += 1) {
      await pass(1000);
      const [walked] = await Promise.all([
        walkTo(app, company, patrolAt(second % 2 ? 90_000 : 85_000)),
        tick(),
        tick(),
        look(app, company),
      ]);
      answers.push(walked.statusCode);
    }
    expect(answers[0]).toBe(200);
    const meeting = await activity();
    if (meeting.state !== 'BATTLE') throw new Error(`No battle but ${meeting.state}`);
    const { encounterId } = meeting;
    expect(await battles()).toEqual([encounterId]);
    expect(meeting.targetCompanyId).toBe(company.companyId);

    // It stands where it was met, and everything is settled up to that moment.
    expect(await partyLocation(company)).toEqual(locationAt(meeting.point));
    const { economy } = await stateOf(company);
    expect(economy.finance.processedTick).toBe(economy.lifecycle.campaignTick);
    const stops = await db
      .selectFrom('world_route_receipts')
      .select('request_key')
      .where('company_id', '=', company.companyId)
      .where('request_key', 'like', '%SYSTEM_BAND_CONTACT%')
      .execute();
    expect(stops).toHaveLength(1);
    expect((await walkTo(app, company, ahead)).statusCode).not.toBe(200);
    const fighting = await look(app, company);
    expect(fighting).toMatchObject({ pursued: false, encounterId });
    expect(seenOf(fighting)).toBeUndefined();

    await fixture.playBattle(app, [company], encounterId);
    const won = await look(app, company);
    // The people of the southern road come from no lair.
    expect(won.lastBattle).toEqual({ instanceId, won: true });
    expect(won).toMatchObject({ encounterId: null, truce: { reason: 'WIN' } });
    expect(seenOf(won)).toBeUndefined();
    expect(truceMs(won)).toBeGreaterThan(BAND_RULES.truceMs.WIN - 20_000);
    expect(await activity()).toMatchObject({ state: 'BEATEN', backOnDay: day + 1 });

    // The gear shows the blows of this battle, and it stays with the company.
    const loot = await readLoot(app, company);
    expect(loot.sources.length).toBeGreaterThan(0);
    const [body] = loot.sources;
    expect(body!.location).toBeNull();
    for (const item of body!.items)
      expect(item.currentCondition).toBeLessThanOrEqual(item.maximumCondition);
    const axe = body!.items[0]!;
    const picked = await app.inject({
      method: 'POST',
      url: `/company/hostile-loot/${instanceId}/pickup`,
      headers: headersOf(company),
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: loot.publicRevision,
        instanceId,
        hostileId: body!.hostileId,
        itemId: axe.itemId,
        toContainerId: loot.targetContainerIds[0]!,
      },
    });
    expect(picked.json(), picked.body).toMatchObject({ ok: true });
    expect(await fixture.itemHolders(worldId, axe.itemId)).toEqual([company.companyId]);

    // Whoever walks away leaves the rest behind.
    expect((await walkTo(app, company, patrolAt(90_000))).statusCode).toBe(200);
    await pass(30_000);
    expect((await readLoot(fixture.startServer(worldId), company)).sources).toEqual([]);
    expect((await look(app, company)).lastBattle).toBeNull();

    // Even a server that has forgotten the band finds its people dead, not a band of nobody.
    await db.deleteFrom('world_bands').execute();
    await tick();
    expect(await activity()).toMatchObject({ state: 'BEATEN', backOnDay: day + 1 });
    await tick();
    expect((await activity()).state).toBe('BEATEN');
    await fixture.setTick(worldId, (day + 1) * 1000);
    await until('PATROL');
    expect((await readBandRow()).band).toEqual({ bandId, day: day + 1 });
  });

  it('lets a company retreat, and gives it a longer peace on the spot', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Отходящая', ahead);
    const { encounterId, point } = await meet(app, company);
    await fixture.playBattle(app, [company], encounterId, true);

    const road = await look(app, company);
    expect(road).toMatchObject({
      truce: { reason: 'RETREAT' },
      pursued: false,
      encounterId: null,
      lastBattle: { won: false },
    });
    expect(truceMs(road)).toBeGreaterThan(BAND_RULES.truceMs.RETREAT - 20_000);
    expect(await partyLocation(company)).toEqual(locationAt(point));
    expect(await activity()).toMatchObject({ state: 'RETURN', point });
    // The band walks home past the company and leaves it alone.
    for (let second = 0; second < 5; second += 1) {
      await pass(1000);
      await tick();
      await look(app, company);
    }
    expect((await activity()).state).toBe('RETURN');

    // Peace ends when the company itself goes to fight on, not when it only gives the order.
    const order = await app.inject({
      method: 'POST',
      url: '/world/road-band/attack',
      headers: headersOf(company),
      payload: { schemaVersion: 1, bandId },
    });
    expect(order.json(), order.body).toMatchObject({
      truce: { reason: 'RETREAT', untilMs: road.truce!.untilMs },
    });
    expect(seenOf(order.json())).toMatchObject({ attacked: true });
    await tick();
    expect(await activity()).toMatchObject({
      state: 'CHASE',
      targetCompanyId: company.companyId,
    });
    expect(await look(app, company)).toMatchObject({ pursued: true, truce: null });
  });

  /** The next blow kills this person. */
  const bringNearDeath = (company: Company, characterId: string) =>
    sql`
      update company_snapshots set state = jsonb_set(state, '{economy,physical,vitals}', (
        select jsonb_agg(case when entry ->> 'characterId' = ${characterId}
          then entry || '{"currentHealth": 1}' else entry end order by ordinal)
        from jsonb_array_elements(state #> '{economy,physical,vitals}') with ordinality as v(entry, ordinal)
      )) where world_id = ${worldId} and company_id = ${company.companyId}
    `.execute(db);

  /** One comrade steps up to the enemy and falls. The rest watch from where they stand. */
  async function loseComrade(app: App, company: Company, encounterId: string, characterId: string) {
    const { participants } = (await stateOf(company)).encounter.active!.binding;
    const { unitId } = participants.find(
      ({ projection }) => projection.characterId === characterId,
    )!;
    for (let step = 0; step < 600; step += 1) {
      const row = await db
        .selectFrom('encounters')
        .select('state')
        .where('id', '=', encounterId)
        .executeTakeFirstOrThrow();
      const state = row.state as BattleState;
      const lost = state.units.find(({ id }) => id === unitId)!;
      if (lost.status === 'dead') return;
      expect(state.status).toBe('active');
      const wakes = await listDueEncounterAiWakes(db, new Date(Date.now() + 60_000));
      if (wakes.length > 0) {
        for (const wake of wakes) await executeEncounterAiWake(db, wake);
        continue;
      }
      const activation = state.activation!;
      const foes = state.units.filter(
        ({ sideId, status }) => sideId !== lost.sideId && status === 'active',
      );
      const gap = (from: BattleState['units'][number]['position']) =>
        Math.min(...foes.map(({ position }) => hexDistance(from, position)));
      const [closer] =
        activation.unitId === unitId && gap(lost.position) > 1
          ? [...previewCombatMovement(state)].sort((a, b) => gap(a.to) - gap(b.to))
          : [];
      const response = await app.inject({
        method: 'POST',
        url: '/encounters/commands',
        headers: company.headers,
        payload: {
          version: 2,
          encounterId,
          commandId: randomUUID(),
          expectedRevision: state.revision,
          activationId: activation.id,
          actorId: activation.unitId,
          intent:
            closer && gap(closer.to) < gap(lost.position)
              ? { type: 'move', to: closer.to }
              : { type: 'wait' },
        },
      });
      expect(response.json(), response.body).toMatchObject({ status: 'accepted' });
    }
    throw new Error('Nobody fell');
  }

  it('leaves the gear of a fallen comrade within reach and tells the books of his death', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Скорбная', ahead);
    const fallenId = (await stateOf(company)).economy.lifecycle.memberships.find(
      ({ basis }) => basis === 'PAID',
    )!.characterId;
    // A day of service, so that there is a wage to owe.
    day += 1;
    await fixture.setTick(worldId, day * 1000);
    await bringNearDeath(company, fallenId);
    const { encounterId, point } = await meet(app, company);
    await loseComrade(app, company, encounterId, fallenId);
    await fixture.playBattle(app, [company], encounterId, true);

    // The survivors saw it. Nobody has to visit the spot again for the wage to stop.
    const { lifecycle, finance, physical } = (await stateOf(company)).economy;
    expect(
      lifecycle.knowledge.characters.find(({ identity }) => identity.characterId === fallenId)!
        .presence.availability,
    ).toBe('DEAD');
    const membership = lifecycle.memberships.find(({ characterId }) => characterId === fallenId)!;
    const account = finance.accounts.find(
      ({ membershipId }) => membershipId === membership.membershipId,
    )!;
    expect(account).toMatchObject({ knownDeath: true, knownPaused: true });

    // His things lie at that spot, and the company can take them before it goes.
    const body = physical!.containers.find(
      ({ kind, location }) => kind === 'CORPSE' && location.kind === 'TERRAIN',
    )!;
    expect(body.location).toEqual(locationAt(point));
    const readHoldings = async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/company',
        headers: headersOf(company),
      });
      expect(response.statusCode, response.body).toBe(200);
      return response.json<{ holdings: CompanyHoldingsDto }>().holdings;
    };
    const { transfer } = await readHoldings();
    expect(
      transfer?.containers.find(({ containerId }) => containerId === body.containerId),
    ).toMatchObject({ kind: 'CORPSE', canReceive: false });
    const left = transfer!.items.filter(({ containerId }) => containerId === body.containerId);
    expect(left.length).toBeGreaterThan(0);
    const bags = transfer!.containers.filter(({ canReceive }) => canReceive !== false);
    const taken = left[0]!;
    const results = [];
    for (const { containerId } of bags) {
      results.push(
        await order(app, company, {
          type: 'TransferItem',
          payload: {
            itemId: taken.itemId,
            quantity: taken.quantity,
            fromContainerId: body.containerId,
            toContainerId: containerId,
          },
        }),
      );
      if (results.at(-1)!.ok) break;
    }
    expect(results.at(-1), JSON.stringify(results)).toMatchObject({ ok: true });
    expect(await fixture.itemHolders(worldId, taken.itemId)).toEqual([company.companyId]);

    // Whoever leaves gives up the rest.
    expect((await walkTo(app, company, patrolAt(90_000))).statusCode).toBe(200);
    await pass(60_000);
    await walkTo(app, company, patrolAt(90_000));
    const after = (await readHoldings()).transfer;
    expect(
      after?.containers.some(({ containerId }) => containerId === body.containerId) ?? false,
    ).toBe(false);

    // The family is paid where every family is paid.
    const brod = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'kamenny-brod')!;
    await fixture.setCompanyLocation(worldId, company.companyId, {
      kind: 'AT',
      siteId: brod.siteId,
      areaId: brod.areaId,
    });
    const quoted = await app.inject({
      method: 'GET',
      url: '/company/deceased-wages',
      headers: headersOf(company),
    });
    expect(quoted.json<DeceasedWageQuoteDto>()).toMatchObject({
      local: true,
      people: [{ characterId: fallenId }],
    });
    expect(
      await order(app, company, { type: 'PayDeceasedWages', payload: { characterId: fallenId } }),
    ).toMatchObject({ ok: true });
  });

  it('never touches a company in a village', async () => {
    const app = fixture.startServer(worldId);
    const gat = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'tikhaya-gat')!;
    const guest = await fixture.found(worldId, app, 'Гостья');
    await fixture.setCompanyLocation(worldId, guest.companyId, {
      kind: 'AT',
      siteId: gat.siteId,
      areaId: gat.areaId,
    });
    for (let second = 0; second < 40; second += 1) {
      await tick();
      expect((await activity()).state).toBe('PATROL');
      await pass(1000);
      await look(app, guest);
    }
    expect(await battles()).toEqual([]);
    const order = await app.inject({
      method: 'POST',
      url: '/world/road-band/attack',
      headers: headersOf(guest),
      payload: { schemaVersion: 1, bandId },
    });
    expect(order.statusCode).toBe(409);
  });

  const statusOf = (company: Company) =>
    db
      .selectFrom('company_road_status')
      .selectAll()
      .where('company_id', '=', company.companyId)
      .executeTakeFirstOrThrow();
  /** Where the company walks to by itself. */
  const goalOf = async (company: Company) =>
    (
      await db
        .selectFrom('world_party_routes')
        .select(sql<string | null>`accepted_route #>> '{execution,siteId}'`.as('siteId'))
        .where('company_id', '=', company.companyId)
        .where('status', '=', 'IN_TRANSIT')
        .executeTakeFirst()
    )?.siteId;
  const readReport = async (app: App, company: Company) => {
    const response = await app.inject({
      method: 'GET',
      url: '/company/return-report',
      headers: headersOf(company),
    });
    expect(response.statusCode, response.body).toBe(200);
    return response.json<CompanyReturnReportReadResponseDto>().report;
  };

  /** The tab is closed, the band comes, and its people are so weak that the company wins. */
  async function winUnattended(app: App, company: Company) {
    await weakenBand();
    await pass(PLAYER_ONLINE_MS + 1000);
    expect(await until('CHASE')).toMatchObject({ targetCompanyId: company.companyId });
    const battle = await until('BATTLE');
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    await playUnattended(battle.encounterId);
    await fixture.settle(app, [company], battle.encounterId);
    expect(await statusOf(company)).toMatchObject({
      battle_won: true,
      onward_encounter_id: battle.encounterId,
    });
    expect(await partyLocation(company)).toEqual(locationAt(battle.point));
    return battle;
  }

  it('finds a company left in the open, which wins, takes the spoils and goes to shelter', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Оставленная', ahead);
    await enter(app, company);
    expect(await readReport(app, company)).toBeNull();
    const before = (await stateOf(company)).economy.physical!.items.length;
    const { encounterId } = await winUnattended(app, company);

    await tick();
    expect(await goalOf(company)).toBe('tikhaya-gat');
    expect((await statusOf(company)).onward_encounter_id).toBeNull();
    const taken = (await stateOf(company)).economy.physical!.items.length - before;
    expect(taken).toBeGreaterThan(0);
    // Another server and another second change nothing.
    await tick();
    expect((await stateOf(company)).economy.physical!.items.length - before).toBe(taken);

    const report = await readReport(app, company);
    expect(report!.roadBattles).toEqual([
      expect.objectContaining({ wolves: false, won: true, taken, walkedTo: 'tikhaya-gat' }),
    ]);
    const told = await db
      .selectFrom('company_audit_events')
      .select('event_id')
      .where('company_id', '=', company.companyId)
      .where('event_id', 'like', `Road%:${encounterId}`)
      .execute();
    expect(told).toHaveLength(2);
  });

  it('finds a company that walks without its player, which then goes on where it was going', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Бредущая', patrolAt(5000));
    await enter(app, company);
    // Another settlement is nearer, but this is where the player sent them.
    const goal = { kind: 'SITE', siteId: 'kamenny-brod' } as const;
    const sent = await travel(app, company, goal);
    expect(sent.statusCode, sent.body).toBe(200);
    await winUnattended(app, company);
    await tick();
    expect(await goalOf(company)).toBe('kamenny-brod');
  });

  it('gives the orders back to a player who returns before his people set out', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Застигнутая', ahead);
    await enter(app, company);
    const { point } = await winUnattended(app, company);
    expect((await look(app, company)).lastBattle).toMatchObject({ won: true });
    await tick();
    expect(await partyLocation(company)).toEqual(locationAt(point));
    expect((await statusOf(company)).onward_encounter_id).toBeNull();
    // What the beaten left still lies there for him.
    expect((await readLoot(app, company)).sources.length).toBeGreaterThan(0);
  });

  it('waits where it fought until its player names an heir', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Осиротевшая', ahead);
    const captainId = (await stateOf(company)).economy.lifecycle.company!.currentLeaderId!;
    await bringNearDeath(company, captainId);
    const { encounterId, point } = await meet(app, company);
    await loseComrade(app, company, encounterId, captainId);
    await fixture.fight(app, [company], encounterId, true);

    // Nobody decides this for him, and nobody touches those who wait.
    await pass(PLAYER_ONLINE_MS + 1000);
    expect(await applyPendingFirstHuntTerminalEffects(db)).not.toContain(encounterId);
    await tick();
    expect((await stateOf(company)).encounter.active).not.toBeNull();

    await look(app, company);
    await fixture.settle(app, [company], encounterId);
    await tick();
    expect(await partyLocation(company)).toEqual(locationAt(point));
  });

  it('goes after a parcel from farther away and leaves its owner less peace', async () => {
    const app = fixture.startServer(worldId);
    const far = patrolAt(130_000);
    expect(bandDistanceFp(patrolAt(0), far)).toBeGreaterThan(BAND_RULES.noticeFp.day);
    expect(bandDistanceFp(patrolAt(0), far)).toBeLessThan(BAND_RULES.cargo.noticeFp.day);
    const company = await foundOnRoad(app, 'Обозная', far);
    await enter(app, company);
    await tick();
    expect((await activity()).state).toBe('PATROL');
    expect((await look(app, company)).carriesParcel).toBe(false);

    const order = repeatOrderId(repeatOrdersOfDay(day)[0]!);
    await sql`
      insert into ordinary_contracts
        (world_id, instance_id, profile_id, revision, wallet_id, wallet_q, state)
      values (${worldId}, ${order}, 'test', 1, ${`wallet.${order}`}, 0,
        ${JSON.stringify({ cargoCustody: [{ companyId: company.companyId }] })}::jsonb)
    `.execute(db);
    try {
      expect((await look(app, company)).carriesParcel).toBe(true);
      await tick();
      expect(await activity()).toMatchObject({
        state: 'CHASE',
        targetCompanyId: company.companyId,
      });
      // It comes to a village, and the next people may try soon.
      const gat = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'tikhaya-gat')!;
      await fixture.setCompanyLocation(worldId, company.companyId, {
        kind: 'AT',
        siteId: gat.siteId,
        areaId: gat.areaId,
      });
      await pass(1000);
      await tick();
      const free = await look(app, company);
      expect(free.truce).toMatchObject({ reason: 'ESCAPE' });
      expect(truceMs(free)).toBeLessThanOrEqual(BAND_RULES.cargo.escapeTruceMs);
    } finally {
      await db.deleteFrom('ordinary_contracts').where('instance_id', '=', order).execute();
    }
  });

  async function work(
    app: App,
    company: Company,
    instanceId: string,
    [type, stepId, expectedRevision]: readonly [string, string | null, string],
  ) {
    // The board opens the orders of the day.
    await app.inject({ method: 'GET', url: '/contracts/board', headers: company.headers });
    const response = await app.inject({
      method: 'POST',
      url: '/contracts/ordinary/commands',
      headers: company.headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        instanceId,
        expectedRevision,
        type,
        stepId,
      },
    });
    expect(response.json(), response.body).toMatchObject({ ok: true });
  }

  /** Not every day has such an order, and nobody sets out to a besieged settlement. */
  async function whenOffered(
    orderOf: (today: number) => RepeatOrder | undefined,
  ): Promise<RepeatOrder> {
    for (; ; day += 1) {
      const order = orderOf(day);
      if (!order || !(await isOrderOffered(db, worldId, order, day))) continue;
      await dawn();
      return order;
    }
  }

  /** Take the order where it waits, and the people with it. */
  async function gatherPeople(app: App, company: Company, instanceId: string) {
    const { issuerPlace } = ordinaryContractProfile(instanceId)!;
    await fixture.setCompanyLocation(worldId, company.companyId, issuerPlace);
    await work(app, company, instanceId, ['ACCEPT', null, '0']);
    await work(app, company, instanceId, ['STEP', 'gather-people', '1']);
  }

  it('lets a convoy be ambushed once in the open, then brings it to the goal', async () => {
    const app = fixture.startServer(worldId);
    const convoy = await whenOffered((today) => convoysOfDay(today)[0]);
    const orderId = repeatOrderId(convoy);
    const ambushId = ambushInstanceId(convoy);
    const { steps, escort } = ordinaryContractProfile(orderId)!;
    const company = await fixture.found(worldId, app, 'Стерегущая');
    await arm(app, company);
    await gatherPeople(app, company, orderId);
    await weakenBand(ambushId);

    const [start, goal] = [convoy.from, convoy.to].map(
      (id) => PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === id)!.anchorFp,
    );
    const goAlong = (percent: number) => {
      const along = (from: number, to: number) =>
        String(Math.round((from + ((to - from) * percent) / 100) * MICRO_FP_PER_FP));
      return fixture.setCompanyLocation(
        worldId,
        company.companyId,
        locationAt({
          xMicroFp: along(start!.xFp, goal!.xFp),
          zMicroFp: along(start!.zFp, goal!.zFp),
        }),
      );
    };
    // The first step only calls the bands of the day together.
    await tick();
    for (const [percent, met] of [
      [30, 0],
      [70, 1],
    ] as const) {
      await goAlong(percent);
      await enter(app, company);
      await tick();
      expect(await battlesOf(ambushId)).toHaveLength(met);
    }

    // Another server reads everything about the battle from what is stored.
    const restarted = fixture.startServer(worldId);
    const { encounterId } = await look(restarted, company);
    expect([encounterId]).toEqual(await battlesOf(ambushId));
    const { state } = await db
      .selectFrom('encounters')
      .select('state')
      .where('id', '=', encounterId!)
      .executeTakeFirstOrThrow();
    const { units } = state as BattleState;
    expect(units.filter(({ id }) => escort!.people.includes(id))).toHaveLength(3);
    expect(units.filter(({ id }) => id.startsWith('world.raider.band-ambush-'))).toHaveLength(3);
    await fixture.playBattle(restarted, [company], encounterId!);
    expect(await verifyEncounterReplay(db, encounterId!)).toBe(true);
    const after = await look(restarted, company);
    expect(after).toMatchObject({
      encounterId: null,
      truce: { reason: 'WIN' },
      lastBattle: { instanceId: ambushId, won: true },
      leadsPeople: true,
    });

    await enter(restarted, company);
    await tick();
    expect(await battlesOf(ambushId)).toHaveLength(1);
    await fixture.setCompanyLocation(worldId, company.companyId, steps.at(-1)!.place);
    const order = await db
      .selectFrom('ordinary_contracts')
      .select(['revision', 'state'])
      .where('world_id', '=', worldId)
      .where('instance_id', '=', orderId)
      .executeTakeFirstOrThrow();
    const profile = ordinaryContractProfile(orderId)!;
    const payQ = escortPayQ(profile, order.state as OrdinaryContractState, profile.rewardQ);
    const cashQ = async () =>
      (await stateOf(company)).economy.finance.wallets.reduce(
        (sum, wallet) => sum + BigInt(wallet.cashQ),
        0n,
      );
    const before = await cashQ();
    await work(restarted, company, orderId, ['STEP', 'bring-people', String(order.revision)]);
    expect((await cashQ()) - before).toBe(BigInt(payQ));
  });

  it('attacks a company with people under its protection, and they are lost for good', async () => {
    const app = fixture.startServer(worldId);
    const far = patrolAt(130_000);
    const company = await foundOnRoad(app, 'Провожатая', far);
    const onRoad = await partyLocation(company);
    const merchant = await whenOffered((today) => merchantsOfDay(today)[0]);
    const instanceId = repeatOrderId(merchant);
    const { escort } = ordinaryContractProfile(instanceId)!;
    await gatherPeople(app, company, instanceId);
    await fixture.setCompanyLocation(worldId, company.companyId, onRoad);
    await enter(app, company);
    expect(await look(app, company)).toMatchObject({ carriesParcel: false, leadsPeople: true });
    // They slow the whole company down and eat what they carry themselves.
    const walk = await walkTo(app, company, patrolAt(90_000));
    expect(walk.json<{ plan: { travelModifiers?: object } }>().plan.travelModifiers).toEqual({
      custodyModes: ['ON_FOOT'],
    });

    const { encounterId } = await meet(app, company);
    const people = escort!.people;
    const readBattle = async () =>
      (
        await db
          .selectFrom('encounters')
          .select('state')
          .where('id', '=', encounterId)
          .executeTakeFirstOrThrow()
      ).state as BattleState;
    const seats = (await readBattle()).units.filter(({ id }) => people.includes(id));
    expect(seats.map(({ capabilities }) => capabilities?.attack)).toEqual([false, false]);
    await fixture.playBattle(app, [company], encounterId);

    expect(await verifyEncounterReplay(db, encounterId)).toBe(true);
    const { units, outcome } = await readBattle();
    const lost = units
      .filter(
        ({ id, status }) =>
          people.includes(id) &&
          (status === 'dead' ||
            (status === 'surrendered' && outcome?.winnerSideId !== seats[0]!.sideId)),
      )
      .map(({ id }): string => id);
    const { state } = await db
      .selectFrom('ordinary_contracts')
      .select('state')
      .where('world_id', '=', worldId)
      .where('instance_id', '=', instanceId)
      .executeTakeFirstOrThrow();
    const saved = (state as { lostPeople?: { personId: string }[] }).lostPeople ?? [];
    expect(saved.map(({ personId }) => personId).toSorted()).toEqual(lost.toSorted());
    expect((await look(app, company)).leadsPeople).toBe(lost.length < people.length);
  });

  it('gives a player who comes back a minute to look around', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Вернувшаяся', ahead);
    const first = await look(app, company);
    expect(first.truce).toMatchObject({ reason: 'RETURN' });
    expect(truceMs(first)).toBe(BAND_RULES.truceMs.RETURN);
    // The band is right there and leaves the company alone.
    for (let second = 0; second < 5; second += 1) {
      await tick();
      expect((await activity()).state).toBe('PATROL');
      await pass(1000);
      await look(app, company);
    }
    // Asking on and on does not renew the peace.
    for (let step = 0; step < 6; step += 1) {
      await pass(10_000);
      await look(app, company);
    }
    expect((await look(app, company)).truce).toBeNull();

    // Coming and going does not make one peace after another.
    await pass(PLAYER_ONLINE_MS + 1000);
    expect((await look(app, company)).truce).toBeNull();

    // A server that was down is as good as a closed game. A longer peace stays as it is.
    await pass(BAND_RULES.returnPauseMs);
    const back = await look(fixture.startServer(worldId), company);
    expect(back.truce).toMatchObject({ reason: 'RETURN' });
    const longer = String(BigInt(back.serverTimeMs) + BigInt(BAND_RULES.truceMs.RETREAT));
    await db
      .updateTable('company_road_status')
      .set({ truce_reason: 'RETREAT', truce_until_ms: longer })
      .where('company_id', '=', company.companyId)
      .execute();
    await pass(PLAYER_ONLINE_MS + 1000);
    expect((await look(app, company)).truce).toEqual({ reason: 'RETREAT', untilMs: longer });
  });

  it('does not even open the save of a company that shelters in a village', async () => {
    const app = fixture.startServer(worldId);
    const gat = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'tikhaya-gat')!;
    const guest = await fixture.found(worldId, app, 'Гостья');
    await fixture.setCompanyLocation(worldId, guest.companyId, {
      kind: 'AT',
      siteId: gat.siteId,
      areaId: gat.areaId,
    });
    await tick();
    await enter(app, guest);
    const reported = await db
      .selectFrom('company_road_status')
      .select(['x_micro_fp as xMicroFp', 'z_micro_fp as zMicroFp'])
      .where('company_id', '=', guest.companyId)
      .executeTakeFirstOrThrow();
    expect(bandDistanceFp(reported, patrolAt(0))).toBeLessThan(BAND_RULES.noticeFp.day);
    await sql`update company_snapshots set state = state #- '{economy,lifecycle}'
      where world_id = ${worldId} and company_id = ${guest.companyId}`.execute(db);
    await tick();
    expect((await activity()).state).toBe('PATROL');
  });

  it('goes on without the player and ends the battle for him', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Брошенная', ahead);
    await enter(app, company);
    await until('CHASE', [() => look(app, company)]);
    // The tab is closed: nobody asks any more.
    const battle = await until('BATTLE');
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    await playUnattended(battle.encounterId);
    await fixture.settle(app, [company], battle.encounterId);

    const commands = await db
      .selectFrom('encounter_commands')
      .select('command')
      .where('encounter_id', '=', battle.encounterId)
      .where('activation_policy_id', 'is not', null)
      .execute();
    // The rules fought and withdrew for him. They did not stand and wait.
    const played = commands.map(({ command }) => (command as { type: string }).type);
    expect(played.length).toBeGreaterThan(2);
    expect(played.some((type) => type !== 'wait')).toBe(true);
    const { encounter, economy } = await stateOf(company);
    expect(encounter.active).toBeNull();
    expect(economy.lifecycle.parties[0]!.location).toEqual(locationAt(battle.point));
    const road = await look(fixture.startServer(worldId), company);
    expect(road.truce).not.toBeNull();
    expect(road.lastBattle).not.toBeNull();
  });

  /** What the server did when a turn ran out of time, in order. */
  const silentTurns = async (encounterId: string) =>
    (
      await db
        .selectFrom('encounter_commands as command')
        .innerJoin('encounter_activation_policies as policy', (join) =>
          join
            .onRef('policy.encounter_id', '=', 'command.encounter_id')
            .onRef('policy.activation_id', '=', 'command.activation_policy_id'),
        )
        .select(['policy.policy_version as policy', 'command.command'])
        .where('command.encounter_id', '=', encounterId)
        .where('command.account_id', 'is', null)
        .orderBy('command.revision')
        .execute()
    ).map(({ policy, command }) => ({ policy, type: (command as { type: string }).type }));
  /** The same battle, as if the company had gone to it for an order. */
  async function pretendOrder(encounterId: string, ordered: boolean) {
    const band = bandInstanceId({ bandId, day });
    const order = `ci.m1.test-order.${day}`;
    await sql`
      insert into contract_instances
        (world_id, instance_id, profile_id, terms, terms_digest, revision)
      select world_id, ${order}, profile_id, terms, terms_digest, revision
      from contract_instances where world_id = ${worldId} and instance_id = ${band}
      on conflict do nothing
    `.execute(db);
    await db
      .updateTable('encounter_admissions')
      .set({ instance_id: ordered ? order : band })
      .where('encounter_id', '=', encounterId)
      .execute();
  }

  it('plays the turns that a player lets pass while the game is open', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Молчаливая', ahead);
    const { encounterId } = await meet(app, company);
    await playUnattended(encounterId, async () => {
      await look(app, company);
      return (await silentTurns(encounterId)).length > 2;
    });
    const played = await silentTurns(encounterId);
    expect(played.some(({ type }) => type !== 'wait')).toBe(true);
    expect(played.map(({ policy }) => policy)).not.toContain('band-absent-player-v1');
    // The battle then goes on quickly, until the player takes his people back.
    const { afk } = await db
      .selectFrom('encounter_participants')
      .select('afk')
      .where('encounter_id', '=', encounterId)
      .executeTakeFirstOrThrow();
    expect(afk).toBe(true);

    expect(await verifyEncounterReplay(db, encounterId)).toBe(true);
    // In a fight for an order these people would have waited, so there this history is false.
    await pretendOrder(encounterId, true);
    expect(await verifyEncounterReplay(db, encounterId)).toBe(false);
    await pretendOrder(encounterId, false);
    await playUnattended(encounterId);
    await fixture.settle(app, [company], encounterId);
    expect((await look(app, company)).lastBattle).not.toBeNull();
  });

  it('takes no skipped turn for a turn of a road battle', async () => {
    const app = fixture.startServer(worldId);
    const company = await foundOnRoad(app, 'Пропустившая', ahead);
    const { encounterId } = await meet(app, company);
    await pretendOrder(encounterId, true);
    await playUnattended(encounterId, async () => (await silentTurns(encounterId)).length > 0);
    expect(await silentTurns(encounterId)).toMatchObject([{ type: 'wait' }]);
    expect(await verifyEncounterReplay(db, encounterId)).toBe(true);
    await pretendOrder(encounterId, false);
    expect(await verifyEncounterReplay(db, encounterId)).toBe(false);
    // Leave a valid battle behind for the other tests.
    await pretendOrder(encounterId, true);
  });

  it('survives a restart during the pursuit and during the battle', async () => {
    const before = fixture.startServer(worldId);
    const company = await foundOnRoad(before, 'Стойкая', ahead);
    await enter(before, company);
    const chase = await until('CHASE', [() => look(before, company)]);
    if (chase.state !== 'CHASE') throw new Error('No chase');
    const gap = bandDistanceFp(chase.chase.point, ahead);
    expect(gap).toBeGreaterThan(BAND_RULES.contactFp);

    // The band needs less than this, but it caught nobody while the server was down.
    await pass(40_000);
    const after = fixture.startServer(worldId);
    expect(await look(after, company)).toMatchObject({ pursued: true, truce: null });
    await tick();
    const resumed = await activity();
    if (resumed.state !== 'CHASE') throw new Error(`Not a chase but ${resumed.state}`);
    expect(resumed.chase.startedAtMs).toBe(chase.chase.startedAtMs);
    expect(bandDistanceFp(resumed.chase.point, ahead)).toBeGreaterThan(gap - 10);
    const { encounterId } = await until('BATTLE', [() => look(after, company)]).then((battle) => {
      if (battle.state !== 'BATTLE') throw new Error('No battle');
      return battle;
    });

    const restarted = fixture.startServer(worldId);
    expect(await look(restarted, company)).toMatchObject({ encounterId });
    await tick();
    expect(await battles()).toEqual([encounterId]);
    await fixture.playBattle(restarted, [company], encounterId);
    expect((await look(restarted, company)).truce).not.toBeNull();
  });

  it('keeps the way that Efim showed after a fight on it', async () => {
    const app = fixture.startServer(worldId);
    const company = await fixture.found(worldId, app, 'Проводница');
    await arm(app, company);
    const gat = PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === 'tikhaya-gat')!;
    await fixture.setCompanyLocation(worldId, company.companyId, {
      kind: 'AT',
      siteId: gat.siteId,
      areaId: gat.areaId,
    });
    const quest = huntProfile(WHOSE_WOLVES_INSTANCE_ID)!;
    await db
      .transaction()
      .execute((transaction) => ensureHuntGenesisInTransaction(transaction, worldId, quest));
    const { companyId } = company;
    const told = {
      schemaVersion: 1,
      companies: [{ companyId, findings: [], refusalPending: false }],
      outcome: {
        kind: 'PACK_SPARED_AND_EXPOSED',
        companyId,
        sourceEventId: 'wolf-guide-source',
        atTick: '700',
      },
    };
    await sql`
      update world_hunt_states set quest_state = ${JSON.stringify(told)}::jsonb
      where world_id = ${worldId} and instance_id = ${WHOSE_WOLVES_INSTANCE_ID}
    `.execute(db);
    const toDvor = async () => {
      const response = await travel(app, company, { kind: 'SITE', siteId: 'severny-dvor' });
      expect(response.statusCode, response.body).toBe(200);
      return response.json<WorldFreeMovementV2ResponseDto>().plan;
    };
    await enter(app, company);
    expect(await toDvor()).toMatchObject({
      travelModifiers: { wolvesGuideSourceEventId: 'wolf-guide-source' },
    });
    const battle = await until('BATTLE', [() => look(app, company)]);
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    await fixture.playBattle(app, [company], battle.encounterId, true);

    expect(await toDvor()).toMatchObject({
      travelModifiers: { wolvesGuideSourceEventId: 'wolf-guide-source' },
    });
    // Whoever turns aside has left that way, and Efim is not there to show it again.
    expect((await walkTo(app, company, patrolAt(60_000))).statusCode).toBe(200);
    expect(await toDvor()).not.toHaveProperty('travelModifiers');
  });

  it('gives peace to a company that cannot fight', async () => {
    const app = fixture.startServer(worldId);
    // A sword without its shield is no loadout, so no battle can be set up.
    const company = await foundOnRoad(app, 'Неполная', ahead, (id) => id === 'sword');
    await enter(app, company);
    await until('CHASE', [() => look(app, company)]);
    const { revision } = (await stateOf(company)).economy.lifecycle;
    await until('RETURN', [() => look(app, company)]);
    expect(await battles()).toEqual([]);
    expect((await stateOf(company)).economy.lifecycle.revision).toBe(revision);
    const road = await look(app, company);
    expect(road).toMatchObject({ truce: { reason: 'REFUSED' }, pursued: false });
    await pass(1000);
    await tick();
    expect((await activity()).state).toBe('RETURN');
  });

  it('takes the nearest of two companies and lets the other pass', async () => {
    const app = fixture.startServer(worldId);
    const near = await foundOnRoad(app, 'Ближняя', ahead);
    const farther = await foundOnRoad(app, 'Дальняя', patrolAt(80_000));
    const ask = [() => look(app, near), () => look(app, farther)];
    await enter(app, near);
    await enter(app, farther);
    const chase = await until('CHASE', ask);
    expect(chase).toMatchObject({ targetCompanyId: near.companyId });
    // Nobody is told whom the band is after.
    const other = await look(app, farther);
    expect(other).toMatchObject({ pursued: false, encounterId: null, truce: null });
    expect(JSON.stringify(other)).not.toContain(near.companyId);

    await until('BATTLE', ask);
    const passing = await look(app, farther);
    expect(passing).toMatchObject({ pursued: false, encounterId: null });
    expect(seenOf(passing)).toMatchObject({ busy: true });
    const order = await app.inject({
      method: 'POST',
      url: '/world/road-band/attack',
      headers: headersOf(farther),
      payload: { schemaVersion: 1, bandId },
    });
    expect(order.json()).toEqual({ code: 'BUSY' });
    expect((await walkTo(app, farther, patrolAt(100_000))).statusCode).toBe(200);
    expect((await stateOf(farther)).encounter.active).toBeNull();
    expect(await battles()).toHaveLength(1);
  });

  it('does not let one damaged save stop the band', async () => {
    const app = fixture.startServer(worldId);
    const damaged = await foundOnRoad(app, 'Испорченная', ahead);
    const sound = await foundOnRoad(app, 'Целая', patrolAt(80_000));
    await enter(app, damaged);
    await enter(app, sound);
    const damage = (company: Company) =>
      sql`update company_snapshots set state = state #- '{economy,lifecycle}'
          where world_id = ${worldId} and company_id = ${company.companyId}`.execute(db);
    const errors: unknown[] = [];
    const step = () => tickWorldBands(db, worldId, (error) => errors.push(error));

    await damage(damaged);
    await step();
    await step();
    expect(errors).toHaveLength(1);
    expect(await activity()).toMatchObject({ state: 'CHASE', targetCompanyId: sound.companyId });

    // The same happens in mid-pursuit. The band gives up instead of failing every second.
    await damage(sound);
    await pass(1000);
    await step();
    expect(errors).toHaveLength(2);
    expect((await activity()).state).toBe('RETURN');
  });

  /** The only lairs of the world, a day old. Today each of them grows to its second step. */
  async function plant(...places: readonly LairPlaceId[]) {
    await sql`
      with gone as (
        delete from contract_instances as lair
        where lair.world_id = ${worldId} and lair.profile_id like 'ct.m1.lair-%'
          and not exists (
            select 1 from encounter_admissions as battle
            where battle.world_id = lair.world_id and battle.instance_id = lair.instance_id
          )
        returning instance_id
      )
      delete from world_hunt_states where world_id = ${worldId}
        and instance_id in (select instance_id from gone)
    `.execute(db);
    for (const place of places)
      await db
        .transaction()
        .execute((tx) =>
          ensureHuntGenesisInTransaction(
            tx,
            worldId,
            huntProfile(lairInstanceId({ place, birthDay: day - 1, step: 1 }))!,
          ),
        );
  }
  const walking = async () =>
    (await db.transaction().execute((tx) => readWorldBands(tx, worldId)))
      .filter(({ activity: { state } }) => state !== 'AWAY')
      .map(({ band }) => bandInstanceId(band));
  const lairCard = async (app: App, company: Company, place: LairPlaceId) =>
    (await fixture.huntList(app, company)).find(({ instanceId }) =>
      instanceId.startsWith(`ci.m1.lair-${place}.`),
    )!;
  const surroundings = async (app: App, company: Company) =>
    (
      await app.inject({ method: 'GET', url: '/world/surroundings', headers: company.headers })
    ).json<WorldSurroundingsDto>();

  it('come from the oldest lairs, the same for every server and after a day without anybody', async () => {
    await plant('mill', 'gate', 'pack');
    const expected = [
      `ci.m1.band-grey-pack.pack.${day}`,
      `ci.m1.band-south-road.${day}`,
      `ci.m1.band-wood-road.gate.${day}`,
    ];
    await Promise.all([tick(), tick(), tick()]);
    expect(await walking()).toEqual(expected);
    // Nobody looked at the world for a day. A server that forgot its bands finds the same.
    await fixture.setTick(worldId, (day + 1) * 1000);
    await tick();
    expect((await walking()).filter((id) => !id.includes('south-road'))).toEqual(
      expected.filter((id) => !id.includes('south-road')),
    );
    await db.deleteFrom('world_bands').execute();
    await tick();
    expect(await walking()).toEqual([expected[0], `ci.m1.band-south-road.${day + 1}`, expected[2]]);
    // The gate has raided a village and is empty, so nobody watches the wood road.
    await fixture.setTick(worldId, (day + 2) * 1000);
    await tick();
    expect(await walking()).not.toContain(expected[2]);
  });

  it('lead back to the lair in the wilds, and leave the road when it falls', async () => {
    const app = fixture.startServer(worldId);
    const bridge = 'wood-road';
    await plant('bridge');
    await tick();
    const instanceId = `ci.m1.band-wood-road.bridge.${day}`;
    expect(await walking()).toContain(instanceId);

    const company = await foundOnRoad(app, 'Разведка', patrolAt(40_000, bridge));
    const lair = await lairCard(app, company, 'bridge');
    expect(lair.lair).toMatchObject({ watches: 'wood-road' });
    expect((await lairCard(app, company, 'meadow')).lair).not.toHaveProperty('watches');
    const { siteId } = lair.terms.objectiveLocation;
    const known = async () =>
      (await surroundings(app, company)).map.cartography!.sites.some(
        (site) => site.siteId === siteId && 'questMarker' in site,
      );
    expect(await known()).toBe(false);
    expect(seenOf(await look(app, company), bridge)).toMatchObject({
      foes: [
        { kind: 'AXEMAN', count: 1 },
        { kind: 'ARCHER', count: 1 },
      ],
      advice: 'TWO',
    });

    await enter(app, company);
    await weakenBand(instanceId);
    const battle = await until('BATTLE', [() => look(app, company)], bridge);
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    await fixture.playBattle(app, [company], battle.encounterId);
    expect((await look(app, company)).lastBattle).toEqual({
      instanceId,
      won: true,
      from: 'bridge',
    });
    expect(await known()).toBe(true);
    const gear = (await readLoot(app, company, instanceId)).sources.flatMap(({ items }) =>
      items.map(({ definitionId }) => definitionId),
    );
    expect(gear.toSorted()).toEqual(['bow', 'padded-coat', 'padded-coat', 'raider-weapon']);
    // The road is quiet, and the card no longer warns of it.
    expect(await walking()).not.toContain(instanceId);
    expect((await lairCard(app, company, 'bridge')).lair).not.toHaveProperty('watches');
    await pass(60_000);
    await tick();
    expect((await activity(bridge)).state).toBe('AWAY');

    // The lair grows once more and sends others. They leave as soon as it is cleared.
    day += 1;
    await fixture.setTick(worldId, day * 1000);
    await tick();
    expect(await walking()).toContain(`ci.m1.band-wood-road.bridge.${day}`);
    const grown = await lairCard(app, company, 'bridge');
    expect(grown.lair).toMatchObject({ watches: 'wood-road' });
    await fixture.setCompanyLocation(worldId, company.companyId, grown.terms.objectiveLocation);
    await fixture.rest(company);
    expect(await fixture.huntCommand(app, company, grown.instanceId, 'ACCEPT')).toMatchObject({
      ok: true,
    });
    await fixture.weaken(worldId, grown.instanceId);
    await fixture.win(app, [company], grown.instanceId);
    expect((await activity(bridge)).state).toBe('AWAY');
    expect((await look(app, company)).lastBattle?.from).toBeUndefined();
    // Another lair at the same road has grown long ago. It sends nobody to a road just freed.
    await fixture.setTick(worldId, (day + 1) * 1000);
    await tick();
    expect((await activity(bridge)).state).toBe('AWAY');
  });

  it('play a chase to its end after their lair has fallen', async () => {
    const app = fixture.startServer(worldId);
    await plant('ferry');
    await tick();
    const company = await foundOnRoad(app, 'Последняя', patrolAt(40_000, 'river-road'));
    await enter(app, company);
    await until('CHASE', [() => look(app, company)], 'river-road');
    const chasing = await readBandRow('river-road');
    await db.transaction().execute(async (tx) => {
      const live = await readWorldBand(tx, worldId, 'river-road', true);
      await saveWorldBand(tx, homeless(live!, await readWorldClock(tx, worldId, new Date(), true)));
    });
    expect((await activity('river-road')).state).toBe('CHASE');
    expect((await lairCard(app, company, 'ferry')).lair).not.toHaveProperty('watches');
    const battle = await until('BATTLE', [() => look(app, company)], 'river-road');
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    expect(await battlesOf(bandInstanceId(chasing.band))).toEqual([battle.encounterId]);
    await fixture.playBattle(app, [company], battle.encounterId, true);
    expect(await activity('river-road')).toMatchObject({ state: 'AWAY' });
  });

  it('never set two bands on one company', async () => {
    const app = fixture.startServer(worldId);
    await plant('gate');
    await tick();
    const company = await foundOnRoad(app, 'Одинокая', patrolAt(40_000, 'wood-road'));
    await enter(app, company);
    // As if the southern band had followed it all the way here.
    const point = patrolAt(40_000, 'wood-road');
    const south = await readBandRow();
    await db.transaction().execute(async (tx) => {
      const { nowMs } = await readWorldClock(tx, worldId);
      const far = { xMicroFp: point.xMicroFp, zMicroFp: patrolAt(0).zMicroFp };
      await saveWorldBand(tx, {
        ...south,
        activity: {
          state: 'CHASE',
          targetCompanyId: company.companyId,
          chase: { startedAtMs: nowMs, atMs: nowMs, point: far, seenAtMs: nowMs, seenPoint: far },
        },
      });
    });
    await tick();
    expect((await activity('wood-road')).state).toBe('PATROL');
    // The southern band gives up. Its peace holds for every band, but not against an own attack.
    await until('RETURN', [() => look(app, company)]);
    expect((await look(app, company)).truce).toMatchObject({ reason: 'ESCAPE' });
    await pass(1000);
    await tick();
    expect((await activity('wood-road')).state).toBe('PATROL');
    const ordered = await app.inject({
      method: 'POST',
      url: '/world/road-band/attack',
      headers: headersOf(company),
      payload: { schemaVersion: 1, bandId: 'wood-road' },
    });
    expect(seenOf(ordered.json(), 'wood-road')).toMatchObject({ attacked: true });
    await tick();
    expect(await activity('wood-road')).toMatchObject({
      state: 'CHASE',
      targetCompanyId: company.companyId,
    });
  });

  it('are wolves only at night, and a silent player is fought for as on any road', async () => {
    const app = fixture.startServer(worldId);
    const pack = 'grey-pack';
    await plant('graves');
    await tick();
    const instanceId = `ci.m1.band-grey-pack.graves.${day}`;
    expect(await walking()).toContain(instanceId);
    // Night falls after ten minutes. A company sits right on the way of the pack.
    const nightMs = 601_000;
    const company = await foundOnRoad(app, 'Полуночная', patrolAt(nightMs + 30_000, pack));
    await enter(app, company);
    for (let ms = 0; ms < nightMs - 60_000; ms += 60_000) {
      await tick();
      expect((await activity(pack)).state).toBe('PATROL');
      expect(seenOf(await look(app, company), pack)).toBeUndefined();
      await pass(60_000);
    }
    await pass(61_000);
    // He was away for a minute at a time, so his peace is fresh. He may still attack first.
    const night = await look(app, company);
    expect(seenOf(night, pack)).toMatchObject({
      foes: [{ kind: 'WOLF', count: 3 }],
      advice: 'THREE',
    });
    const { roadSightings, lastRoadSightings } = await surroundings(app, company);
    expect(roadSightings).toEqual([]);
    expect(lastRoadSightings).toEqual([]);
    const ordered = await app.inject({
      method: 'POST',
      url: '/world/road-band/attack',
      headers: headersOf(company),
      payload: { schemaVersion: 1, bandId: pack },
    });
    expect(ordered.statusCode, ordered.body).toBe(200);
    const battle = await until('BATTLE', [() => look(app, company)], pack);
    if (battle.state !== 'BATTLE') throw new Error('No battle');
    // The tab is closed. The rules fight on for him, and beasts leave their hides at most.
    await playUnattended(battle.encounterId);
    await fixture.settle(app, [company], battle.encounterId);
    const after = await look(fixture.startServer(worldId), company);
    expect(after.lastBattle).toMatchObject({ instanceId });
    const left = (await readLoot(app, company, instanceId)).sources.flatMap(({ items }) =>
      items.map(({ definitionId }) => definitionId),
    );
    expect(left.filter((id) => id !== 'wolf-hide')).toEqual([]);
    // Morning comes, whatever became of the pack.
    await pass(300_000);
    await tick();
    expect(seenOf(await look(app, company), pack)).toBeUndefined();
  });
});
