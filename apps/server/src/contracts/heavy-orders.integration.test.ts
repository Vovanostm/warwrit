import { createHash, randomUUID } from 'node:crypto';

import { canonicalJson, huntProfile } from '@warwrit/game-core';
import {
  isFirstHuntReadResponse,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type FirstHuntReadResponseDto,
  type OrdinaryContractBoardDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it, vi } from 'vitest';

import type { buildApp } from '../app.js';
import type * as CompanyRecord from './company-record.js';
import { readCompanyRecord } from './company-record.js';
import { ensureHuntGenesisInTransaction } from './first-hunt-runtime.js';
import { huntFixture, paid, type Company } from './hunt.fixture.js';

vi.mock('./company-record.js', async (load) => {
  const actual = await load<typeof CompanyRecord>();
  return { ...actual, readCompanyRecord: vi.fn(actual.readCompanyRecord) };
});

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
  rest,
  weaken,
  endCompany,
  setTick,
  remember,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

/** What both payers ask for in a new world. */
const VETERANS = 'ci.m1.heavy-kamenny-brod-veterans.0.2';
const CAPTAIN = 'ci.m1.heavy-tikhaya-gat-captain.0.2';

const OK = { ok: true };
const missed = (instanceId: string) => ({ type: 'OrdinaryContractExpired', instanceId });

async function goTo(
  company: Company,
  instanceId: string,
  side: 'issuerLocation' | 'objectiveLocation',
) {
  await setCompanyLocation(company.worldId, company.companyId, huntProfile(instanceId)![side]);
}

async function foundKnown(worldId: string, app: App, name: string) {
  const company = await found(worldId, app, name);
  await remember(company, [paid(400), paid(100)]);
  return company;
}

async function take(app: App, company: Company, instanceId: string) {
  await goTo(company, instanceId, 'issuerLocation');
  expect(await huntCommand(app, company, instanceId, 'ACCEPT')).toMatchObject(OK);
}

/** Sends the same command twice, as a client does that got no answer. */
async function sendTwice(
  app: App,
  company: Company,
  instanceId: string,
  type: 'ACCEPT' | 'PRESENT',
) {
  const { headers } = company;
  const url = `/contracts/first-hunt?instanceId=${instanceId}`;
  const read = await app.inject({ method: 'GET', url, headers });
  const { publicRevision, contract } = read.json() as FirstHuntReadResponseDto;
  const payload = {
    schemaVersion: 1,
    commandId: randomUUID(),
    expectedPublicRevision: publicRevision,
    type,
    payload: { instanceId, ...(type === 'ACCEPT' && { termsDigest: contract!.termsDigest }) },
  };
  const send = () => app.inject({ method: 'POST', url: '/contracts/commands', headers, payload });
  const [first, second] = [await send(), await send()];
  expect(first.json(), first.body).toMatchObject(OK);
  expect(second.json()).toEqual(first.json());
}

/** The trophy goes from the field to the payer. Returns what he paid. */
async function bringTrophy(app: App, company: Company, instanceId: string) {
  await goTo(company, instanceId, 'objectiveLocation');
  expect(await huntCommand(app, company, instanceId, 'PICKUP')).toMatchObject(OK);
  await goTo(company, instanceId, 'issuerLocation');
  const before = await cash(company);
  await sendTwice(app, company, instanceId, 'PRESENT');
  return (await cash(company)) - before;
}

async function heavyIds(app: App, company: Company) {
  return (await huntList(app, company)).flatMap(({ instanceId, heavy }) =>
    heavy ? [instanceId] : [],
  );
}

async function standing(app: App, company: Company) {
  const { headers } = company;
  const board = await app.inject({ method: 'GET', url: '/contracts/board', headers });
  const { points, settlements } = (board.json() as OrdinaryContractBoardDto).standing!;
  const at = (siteId: string) => settlements.find((entry) => entry.siteId === siteId)!;
  return { points, city: at('kamenny-brod'), village: at('tikhaya-gat') };
}

/** Leaves an order as it was stored while pay still had parts of a crown. */
async function priceAsBefore(worldId: string, instanceId: string, rewardQ: string) {
  const { terms } = await database!
    .selectFrom('contract_instances')
    .select('terms')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .executeTakeFirstOrThrow();
  const before = { ...(terms as object), rewardQ };
  await database!
    .updateTable('contract_instances')
    .set({
      terms: before,
      terms_digest: createHash('sha256').update(canonicalJson(before), 'utf8').digest(),
    })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .execute();
}

async function stored(worldId: string) {
  const { rows } = await sql<{ readonly instance_id: string; readonly wallet_q: string }>`
    select c.instance_id, h.wallet_q
    from contract_instances c
    full join world_hunt_states h using (world_id, instance_id)
    where world_id = ${worldId} and instance_id like 'ci.m1.heavy-%'
    order by instance_id
  `.execute(database!);
  return Object.fromEntries(rows.map((row) => [row.instance_id, row.wallet_q]));
}

describe.skipIf(database === undefined)('heavy orders (isolated PostgreSQL)', () => {
  it('signs with a known company alone, survives a lost fight and pays its raise once', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const known = await foundKnown(worldId, app, 'Known');
    const rival = await foundKnown(worldId, app, 'Rival');
    const newcomer = await found(worldId, app, 'Newcomer');
    const distrusted = await foundKnown(worldId, app, 'Distrusted');
    await remember(distrusted, [paid(300), missed(VETERANS), missed(VETERANS)]);

    for (const company of [known, rival, newcomer, distrusted])
      await goTo(company, VETERANS, 'issuerLocation');
    const refused = (await hunt(app, newcomer, VETERANS))!;
    expect(refused).toMatchObject({
      knownState: 'OFFERED',
      terms: { rewardQ: '262000000' },
      heavy: {
        foes: [
          { kind: 'VETERAN', count: 2 },
          { kind: 'ARCHER', count: 1 },
        ],
        advice: 'FOUR',
        deadlineTicks: '4000',
        refusal: { kind: 'RENOWN', points: 0, needed: 25 },
      },
    });
    expect(await huntCommand(app, newcomer, VETERANS, 'ACCEPT')).toMatchObject({
      ok: false,
      code: 'RENOWN_TOO_LOW',
    });
    expect((await hunt(app, distrusted, VETERANS))!.heavy!.refusal).toEqual({ kind: 'DISTRUST' });
    expect(await huntCommand(app, distrusted, VETERANS, 'ACCEPT')).toMatchObject({
      ok: false,
      code: 'ISSUER_DISTRUST',
    });
    // Two offers ask what the company did before, and one answer serves both.
    vi.mocked(readCompanyRecord).mockClear();
    expect(await heavyIds(app, distrusted)).toEqual([VETERANS, CAPTAIN].toSorted());
    expect(vi.mocked(readCompanyRecord)).toHaveBeenCalledTimes(1);
    // The other payer remembers nothing bad.
    expect((await hunt(app, distrusted, CAPTAIN))!.heavy!.refusal).toBeUndefined();

    const offer = (await hunt(app, known, VETERANS))!;
    expect(offer).toMatchObject({
      terms: { rewardQ: '288000000' },
      heavy: { renownRaiseQ: '26000000' },
    });
    const body = { schemaVersion: 1, publicRevision: '0', contract: offer };
    expect(isFirstHuntReadResponse(JSON.parse(JSON.stringify(body)))).toBe(true);
    await sendTwice(app, known, VETERANS, 'ACCEPT');

    // Nobody takes it over, whatever its name. Anyone may still help.
    const seen = (await hunt(app, rival, VETERANS))!;
    expect(seen).toMatchObject({ yourRole: 'NONE', knownState: 'ACTIVE' });
    expect(await huntCommand(app, rival, VETERANS, 'ACCEPT')).toMatchObject({ ok: false });
    expect(await huntCommand(app, newcomer, VETERANS, 'HELP')).toMatchObject(OK);
    // With the helper's place taken, neither the board nor a direct question tells of it.
    expect(await heavyIds(app, rival)).toEqual([CAPTAIN]);
    expect(await hunt(app, rival, VETERANS)).toBeNull();
    expect((await hunt(app, known, VETERANS))!).toMatchObject({
      yourRole: 'OWNER',
      terms: { rewardQ: '288000000' },
    });

    // They walk away from the first fight and come back for the second one.
    await weaken(worldId, VETERANS);
    for (const company of [known, newcomer]) {
      await goTo(company, VETERANS, 'objectiveLocation');
      expect(await huntCommand(app, company, VETERANS, 'JOIN')).toMatchObject(OK);
    }
    const { encounterId } = (await hunt(app, known, VETERANS))!;
    await playBattle(app, [known, newcomer], encounterId!, true);
    expect((await hunt(app, known, VETERANS))!).toMatchObject({
      knownState: 'ACTIVE',
      repeatAvailable: true,
    });
    for (const company of [known, newcomer]) await rest(company);
    await win(app, [known, newcomer], VETERANS);

    // A restarted server still knows the price that was signed.
    const restarted = startServer(worldId);
    expect(await bringTrophy(restarted, known, VETERANS)).toBe(288_000_000n);
    expect(await huntCommand(restarted, known, VETERANS, 'PRESENT')).toMatchObject({ ok: false });
    expect((await standing(app, known)).points).toBe(25 + 14);

    // The result stays on the board of those who fought, and the payer keeps no open purse.
    expect(await heavyIds(app, known)).toEqual([VETERANS, CAPTAIN].toSorted());
    expect((await hunt(app, known, VETERANS))!).toMatchObject({
      knownState: 'SETTLED',
      rewardReceived: true,
    });
    expect((await hunt(app, newcomer, VETERANS))!.knownState).toBe('SETTLED');
    expect(await hunt(app, rival, VETERANS)).toBeNull();
    expect(await stored(worldId)).toEqual({ [VETERANS]: '0', [CAPTAIN]: '600000000' });
  });

  it('is fought beside a lair at the same place, both for the pay from before it rose', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const known = await foundKnown(worldId, app, 'Known');
    const rival = await found(worldId, app, 'Rival');
    const [VETERANS, GATE] = ['ci.m1.heavy-kamenny-brod-veterans.0', 'ci.m1.lair-gate.0.1'];
    expect(huntProfile(VETERANS)!.objectiveLocation).toEqual(huntProfile(GATE)!.objectiveLocation);
    await database!.transaction().execute(async (transaction) => {
      for (const instanceId of [VETERANS, GATE])
        await ensureHuntGenesisInTransaction(transaction, worldId, huntProfile(instanceId)!);
    });
    // Offers used to count parts of a crown.
    await priceAsBefore(worldId, VETERANS, '131250000');
    // The same people do not ask a second time for the higher pay.
    expect(await heavyIds(app, known)).toEqual([VETERANS, CAPTAIN].toSorted());
    await take(app, known, VETERANS);
    expect((await hunt(app, known, VETERANS))!.terms.rewardQ).toBe('144000000');
    await priceAsBefore(worldId, VETERANS, '144375000');
    await take(app, known, GATE);
    await goTo(known, VETERANS, 'objectiveLocation');
    await weaken(worldId, VETERANS);
    await win(app, [known], VETERANS);
    expect((await hunt(app, known, GATE))!).toMatchObject({ yourRole: 'OWNER' });

    // A rival takes the lair away, but has no say in the personal order.
    await take(app, rival, GATE);
    expect((await hunt(app, known, GATE))!).toMatchObject({ yourRole: 'NONE' });
    await goTo(rival, GATE, 'objectiveLocation');
    await weaken(worldId, GATE);
    await win(app, [rival], GATE);
    expect(await bringTrophy(app, rival, GATE)).toBe(55_000_000n);
    expect(await bringTrophy(app, known, VETERANS)).toBe(144_375_000n);
  });

  it('ends unpaid after four days, except for a running fight and a trophy', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const winner = await foundKnown(worldId, app, 'Winner');
    const late = await foundKnown(worldId, app, 'Late');
    await take(app, winner, VETERANS);
    await take(app, late, CAPTAIN);
    await goTo(winner, VETERANS, 'objectiveLocation');
    await weaken(worldId, VETERANS);
    await win(app, [winner], VETERANS);

    // Two days on, both payers ask for the next group.
    await setTick(worldId, 3_900);
    expect(await heavyIds(app, late)).toEqual([
      'ci.m1.heavy-kamenny-brod-deserters.2.2',
      'ci.m1.heavy-tikhaya-gat-veterans.2.2',
      CAPTAIN,
    ]);
    await goTo(late, CAPTAIN, 'objectiveLocation');
    expect(await huntCommand(app, late, CAPTAIN, 'JOIN')).toMatchObject(OK);

    await setTick(worldId, 4_100);
    const { knownState, encounterId } = (await hunt(app, late, CAPTAIN))!;
    expect(knownState).toBe('ENCOUNTER_ACTIVE');
    expect(await standing(app, late)).toMatchObject({ points: 25 });
    // Untouched orders of the second day are gone, signed ones stay.
    expect(Object.keys(await stored(worldId))).toEqual(
      [
        VETERANS,
        CAPTAIN,
        'ci.m1.heavy-kamenny-brod-captain.4.2',
        'ci.m1.heavy-tikhaya-gat-deserters.4.2',
      ].toSorted(),
    );
    expect(await bringTrophy(app, winner, VETERANS)).toBe(288_000_000n);

    // The fight is lost and there is no time for another.
    await playBattle(app, [late], encounterId!, true);
    await Promise.all([heavyIds(app, late), heavyIds(other, late), heavyIds(app, winner)]);
    expect((await hunt(app, late, CAPTAIN))!).toMatchObject({
      knownState: 'EXPIRED',
      yourRole: 'OWNER',
      repeatAvailable: false,
    });
    for (const type of ['JOIN', 'LEAVE'] as const)
      expect(await huntCommand(app, late, CAPTAIN, type)).toMatchObject({ code: 'ORDER_EXPIRED' });
    const { points, village } = await standing(app, late);
    expect({ points, ...village }).toMatchObject({ points: 22, abandoned: 0, expired: 1 });
    expect((await stored(worldId))[CAPTAIN]).toBe('0');
  });

  it('charges the signer who leaves, and only a helper can go on', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const signer = await foundKnown(worldId, app, 'Signer');
    const helper = await found(worldId, app, 'Helper');
    const rival = await foundKnown(worldId, app, 'Rival');
    await take(app, signer, VETERANS);
    await goTo(helper, VETERANS, 'issuerLocation');
    expect(await huntCommand(app, helper, VETERANS, 'HELP')).toMatchObject(OK);
    expect(await huntCommand(app, signer, VETERANS, 'LEAVE')).toMatchObject(OK);
    expect(await standing(app, signer)).toMatchObject({
      points: 23,
      city: { abandoned: 1, expired: 0, priceChangePercent: 2 },
    });
    // Who gave its word up has no way back, even while the helper's place is free.
    const { publicRevision, contract } = (
      await app.inject({
        method: 'GET',
        url: `/contracts/first-hunt?instanceId=${VETERANS}`,
        headers: helper.headers,
      })
    ).json() as FirstHuntReadResponseDto;
    expect(contract).toMatchObject({ yourRole: 'OWNER', helperSlot: 'AVAILABLE' });
    expect(await hunt(app, signer, VETERANS)).toBeNull();
    const back = await app.inject({
      method: 'POST',
      url: '/contracts/commands',
      headers: signer.headers,
      payload: {
        schemaVersion: 1,
        commandId: randomUUID(),
        expectedPublicRevision: publicRevision,
        type: 'HELP',
        payload: { instanceId: VETERANS, termsDigest: contract!.termsDigest },
      },
    });
    expect(back.json()).toMatchObject({ ok: false, code: 'NOT_AVAILABLE' });
    await goTo(rival, VETERANS, 'issuerLocation');
    expect(await huntCommand(app, rival, VETERANS, 'ACCEPT')).toMatchObject({ ok: false });

    await goTo(helper, VETERANS, 'objectiveLocation');
    await weaken(worldId, VETERANS);
    await win(app, [helper], VETERANS);
    expect(await bringTrophy(app, helper, VETERANS)).toBe(288_000_000n);

    // Without a helper the work is over for everyone until the payer asks anew.
    await take(app, rival, CAPTAIN);
    expect(await huntCommand(app, rival, CAPTAIN, 'LEAVE')).toMatchObject(OK);
    expect((await standing(app, rival)).points).toBe(23);
    expect(await hunt(app, rival, CAPTAIN)).toBeNull();
    expect((await stored(worldId))[CAPTAIN]).toBe('0');

    // A company that ends its run leaves no debt and no open order.
    await setTick(worldId, 2_000);
    const next = 'ci.m1.heavy-tikhaya-gat-veterans.2.2';
    const doomed = await foundKnown(worldId, app, 'Doomed');
    await take(app, doomed, next);
    await endCompany(doomed);
    expect(await heavyIds(app, rival)).toEqual(['ci.m1.heavy-kamenny-brod-deserters.2.2']);
    expect((await stored(worldId))[next]).toBe('0');
  });

  it('hires for both duchies: a won fight tips a siege and a beaten garrison leaves', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const south = await foundKnown(worldId, app, 'South');
    const north = await foundKnown(worldId, app, 'North');
    const fight = (side: string, kind: string, siteId: string, day: number) =>
      `ci.m1.heavy-war-${side}-${kind}-${siteId}.${day}.2`;
    const readWarNews = async (company: Company) => {
      const { headers } = company;
      const board = await app.inject({ method: 'GET', url: '/contracts/board', headers });
      const { siege, situations, contracts, warMemory, goals } =
        board.json<OrdinaryContractBoardDto>();
      const parcels = contracts.filter(({ instanceId }) => instanceId.includes('order-siege'));
      const inNorth = situations!.find(
        ({ kind, siteId }) => siteId === 'severny-dvor' && kind !== 'EVE' && kind !== 'ROBBED',
      );
      return { siege, inNorth, parcels, warMemory, goals };
    };
    const warIds = async (company: Company) =>
      (await heavyIds(app, company)).filter((id) => id.includes('heavy-war'));
    const winFight = async (company: Company, instanceId: string) => {
      await goTo(company, instanceId, 'objectiveLocation');
      await weaken(worldId, instanceId);
      await win(app, [company], instanceId);
      await rest(company);
    };

    await setTick(worldId, 19_000);
    expect(await warIds(south)).toEqual([]);
    expect((await readWarNews(south)).warMemory).toBeUndefined();
    await setTick(worldId, 20_000);
    const [forSouth, forNorth] = ['zhitnoe', 'polesye'].map((side) =>
      fight(side, 'siege', 'severny-dvor', 20),
    ) as [string, string];
    expect(await warIds(south)).toEqual([forNorth, forSouth]);
    expect((await readWarNews(south)).siege).toMatchObject({
      winner: 'polesye',
      fightsFrom: { zhitnoe: 'kamenny-brod', polesye: 'bereznyak' },
    });

    // A fourth goal comes with the war.
    const { goals } = await readWarNews(south);
    expect(goals!.offers.map(({ goalId }) => goalId)).toHaveLength(4);
    const idle = await foundKnown(worldId, app, 'Idle');
    for (const { headers, companyId } of [south, idle]) {
      const chosen = await app.inject({
        method: 'POST',
        url: '/company/goal',
        headers: { ...headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId },
        payload: { schemaVersion: 1, goalId: 'WAR_FIGHT', insteadOf: null },
      });
      expect(chosen.json()).toMatchObject({ ok: true, goals: { current: { done: 0, needed: 1 } } });
    }

    // One master for parcels and fights alike, also for a helper.
    await take(app, south, forSouth);
    const { siege, parcels } = await readWarNews(south);
    expect(siege).toMatchObject({ yourSide: 'zhitnoe', fightsFrom: { polesye: 'bereznyak' } });
    expect(parcels.filter((parcel) => parcel.servesOtherSide)).toHaveLength(1);
    await goTo(south, forNorth, 'issuerLocation');
    expect((await hunt(app, south, forNorth))!.heavy!.refusal).toEqual({ kind: 'OTHER_SIDE' });
    const refused = { ok: false, code: 'OTHER_SIDE' };
    expect(await huntCommand(app, south, forNorth, 'ACCEPT')).toMatchObject(refused);
    await setTick(worldId, 21_000);
    await take(app, north, forNorth);
    expect(await huntCommand(app, south, forNorth, 'HELP')).toMatchObject(refused);

    await winFight(south, forSouth);
    expect((await readWarNews(north)).siege).toMatchObject({
      deeds: { zhitnoe: 2, polesye: 0 },
      winner: 'zhitnoe',
      yourSide: 'polesye',
    });
    expect(await bringTrophy(app, south, forSouth)).toBe(330_000_000n);
    expect((await readWarNews(south)).goals!.reached).toEqual(['WAR_FIGHT']);

    // The other fight is won too late for the siege. Its side now pays to beat the garrison.
    await setTick(worldId, 24_000);
    await winFight(north, forNorth);
    const garrison = fight('polesye', 'garrison', 'severny-dvor', 24);
    const held = { kind: 'OCCUPIED', siteId: 'severny-dvor', daysLeft: 8, side: 'zhitnoe' };
    expect(await warIds(north)).toContain(garrison);
    expect((await readWarNews(north)).inNorth).toEqual({ ...held, helpFrom: 'bereznyak' });
    await take(app, north, garrison);
    expect((await readWarNews(north)).inNorth).toEqual(held);

    // Two days later the same work is offered again, until the first company has done it.
    await setTick(worldId, 26_000);
    const again = fight('polesye', 'garrison', 'severny-dvor', 26);
    expect(await warIds(south)).toContain(again);
    await winFight(north, garrison);
    expect(await warIds(south)).not.toContain(again);
    expect(await stored(worldId)).not.toHaveProperty(again);
    expect((await readWarNews(south)).inNorth).toBeUndefined();
    expect(await bringTrophy(app, north, garrison)).toBe(550_000_000n);

    // The truce ends this work, and what was done stays done.
    await setTick(worldId, 32_000);
    const late = (await readWarNews(idle)).goals!;
    expect(late.current).toMatchObject({ goalId: 'WAR_FIGHT' });
    expect(late.offers.map(({ goalId }) => goalId)).toContain('WAR_FIGHT');
    expect(await warIds(south)).toEqual([forSouth]);
    expect((await readWarNews(south)).inNorth).toBeUndefined();

    // Long after the peace each company still finds its own part in the book.
    const [first, ...others] = [
      { siteId: 'severny-dvor', winner: 'zhitnoe' },
      { siteId: 'tikhaya-gat', winner: 'zhitnoe' },
      { siteId: 'kamenny-brod' },
    ];
    const ofSouth = [{ ...first, freedBy: 'OTHERS', yourSide: 'zhitnoe', yourSteps: 2 }, ...others];
    expect((await readWarNews(south)).warMemory).toEqual({
      isFreshNews: true,
      pastSieges: ofSouth,
    });
    await setTick(worldId, 90_000);
    expect((await readWarNews(south)).warMemory).toEqual({
      isFreshNews: false,
      pastSieges: ofSouth,
    });
    expect((await readWarNews(north)).goals!.offers).toHaveLength(3);
    // Peace takes away a goal that nobody can reach any more.
    const { goals: ofIdle } = await readWarNews(idle);
    expect(ofIdle).toMatchObject({ reached: [] });
    expect(ofIdle!.current).toBeUndefined();
    // Its fight came too late for the siege, but it beat the garrison.
    expect((await readWarNews(north)).warMemory!.pastSieges[0]).toEqual({
      ...first,
      freedBy: 'YOU',
    });
  });
});
