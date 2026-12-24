import { randomUUID } from 'node:crypto';

import { FIRST_HUNT_INSTANCE_ID, huntProfile } from '@warwrit/game-core';
import {
  isFirstHuntReadResponse,
  type FirstHuntReadResponseDto,
  type OrdinaryContractBoardDto,
} from '@warwrit/protocol';
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, paid, type Company } from './hunt.fixture.js';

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
  rest,
  remember,
  setTick,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

const OK = { ok: true };
const GATE = 'ci.m1.lair-gate.0.1.2';
const VETERANS = 'ci.m1.heavy-kamenny-brod-veterans.0.2';

const goTo = (
  { worldId, companyId }: Company,
  instanceId: string,
  side: 'issuerLocation' | 'objectiveLocation',
) => setCompanyLocation(worldId, companyId, huntProfile(instanceId)![side]);

/** One company has the job, the other promised to help. Both are still at the payer. */
async function promiseHelp(instanceId: string) {
  const worldId = randomUUID();
  const app = startServer(worldId);
  const owner = await found(worldId, app, 'Owner');
  const helper = await found(worldId, app, 'Helper');
  for (const company of [owner, helper]) {
    await remember(company, [paid(500)]);
    await goTo(company, instanceId, 'issuerLocation');
    await huntList(app, company);
  }
  expect(await huntCommand(app, owner, instanceId, 'ACCEPT')).toMatchObject(OK);
  expect(await huntCommand(app, helper, instanceId, 'HELP')).toMatchObject(OK);
  return { worldId, app, owner, helper };
}

/** The order to start alone, as the owner sees the hunt now. Sent as often as `send` is called. */
async function startAlone(app: App, { headers }: Company, instanceId: string) {
  const url = `/contracts/first-hunt?instanceId=${instanceId}`;
  const read = await app.inject({ method: 'GET', url, headers });
  const payload = {
    schemaVersion: 1,
    commandId: randomUUID(),
    expectedPublicRevision: (read.json() as FirstHuntReadResponseDto).publicRevision,
    type: 'JOIN',
    payload: { instanceId, withoutHelper: true },
  };
  return async () =>
    (await app.inject({ method: 'POST', url: '/contracts/commands', headers, payload })).json() as {
      ok: boolean;
      code?: string;
    };
}

async function fighters(encounterId: string) {
  const { rows } = await sql<{ readonly company_id: string }>`
    select distinct entry ->> 'companyId' as company_id
    from encounter_admissions, jsonb_array_elements(binding -> 'participants') as entry
    where encounter_id = ${encounterId}
  `.execute(database!);
  return rows.map(({ company_id }) => company_id).toSorted();
}

async function points(app: App, { headers }: Company) {
  const board = await app.inject({ method: 'GET', url: '/contracts/board', headers });
  return (board.json() as OrdinaryContractBoardDto).standing!.points;
}

describe.skipIf(database === undefined)('a helper on a hunt (isolated PostgreSQL)', () => {
  it.each([FIRST_HUNT_INSTANCE_ID, GATE, VETERANS])(
    'does not hold up %s by staying away',
    async (instanceId) => {
      const { app, owner, helper } = await promiseHelp(instanceId);
      const before = { cash: await cash(helper), points: await points(app, helper) };
      await goTo(owner, instanceId, 'objectiveLocation');
      expect(await huntCommand(app, owner, instanceId, 'JOIN')).toMatchObject(OK);
      const waiting = (await hunt(app, owner, instanceId))!;
      expect(waiting).toMatchObject({
        knownState: 'ACTIVE',
        yourJoinIntent: true,
        encounterId: null,
        helper: { companyName: 'Helper', ready: false },
      });
      expect(
        isFirstHuntReadResponse({ schemaVersion: 1, publicRevision: '0', contract: waiting }),
      ).toBe(true);

      // Only the owner may decide it, and an answer that got lost can be asked for again.
      await goTo(helper, instanceId, 'objectiveLocation');
      expect(await (await startAlone(app, helper, instanceId))()).toMatchObject({
        code: 'NOT_AVAILABLE',
      });
      await goTo(helper, instanceId, 'issuerLocation');
      const send = await startAlone(app, owner, instanceId);
      const [first, second] = [await send(), await send()];
      expect(first).toMatchObject(OK);
      expect(second).toEqual(first);
      const { knownState, encounterId } = (await hunt(app, owner, instanceId))!;
      expect(knownState).toBe('ENCOUNTER_ACTIVE');
      expect(await fighters(encounterId!)).toEqual([owner.companyId]);

      // The helper reads about it wherever it is, and pays nothing.
      const left = (await hunt(app, helper, instanceId))!;
      expect(left).toMatchObject({
        yourRole: 'NONE',
        knownState: 'ENCOUNTER_ACTIVE',
        startedWithoutYou: true,
      });
      expect(
        isFirstHuntReadResponse({ schemaVersion: 1, publicRevision: '0', contract: left }),
      ).toBe(true);
      expect({ cash: await cash(helper), points: await points(app, helper) }).toEqual(before);
      if (instanceId !== FIRST_HUNT_INSTANCE_ID)
        expect((await huntList(app, helper)).map((entry) => entry.instanceId)).toContain(
          instanceId,
        );

      // After a lost fight it may offer its help again, and then it is waited for.
      await playBattle(app, [owner], encounterId!, true);
      expect(await huntCommand(app, helper, instanceId, 'HELP')).toMatchObject(OK);
      const again = (await hunt(app, helper, instanceId))!;
      expect(again).toMatchObject({ yourRole: 'HELPER' });
      expect(again.startedWithoutYou).toBeUndefined();
    },
  );

  it('lets both companies fight after a hungry day in the field', async () => {
    const instanceId = FIRST_HUNT_INSTANCE_ID;
    const { worldId, app, owner, helper } = await promiseHelp(instanceId);
    for (const company of [owner, helper]) await goTo(company, instanceId, 'objectiveLocation');
    await sql`
      update company_snapshots set state = jsonb_set(state, '{economy,physical,items}', (
        select jsonb_agg(item) from jsonb_array_elements(state #> '{economy,physical,items}') item
        where item ->> 'definitionId' <> 'ration'
      )) where world_id = ${worldId}
    `.execute(database!);
    expect(await huntCommand(app, helper, instanceId, 'JOIN')).toMatchObject(OK);
    await setTick(worldId, 2_000);
    expect((await hunt(app, owner, instanceId))!.helper).toMatchObject({ ready: true });
    expect(await huntCommand(app, owner, instanceId, 'JOIN')).toMatchObject(OK);
    const { encounterId } = (await hunt(app, owner, instanceId))!;
    expect(await fighters(encounterId!)).toEqual([owner.companyId, helper.companyId].toSorted());
    await playBattle(app, [owner, helper], encounterId!, true);
  });

  it('fights together with a helper who is ready, and only with one', async () => {
    const instanceId = FIRST_HUNT_INSTANCE_ID;
    const { worldId, app, owner, helper } = await promiseHelp(instanceId);
    for (const company of [owner, helper]) await goTo(company, instanceId, 'objectiveLocation');
    expect(await huntCommand(app, helper, instanceId, 'JOIN')).toMatchObject(OK);
    expect((await hunt(app, owner, instanceId))!.helper).toEqual({
      companyName: 'Helper',
      ready: true,
    });
    expect(await (await startAlone(app, owner, instanceId))()).toMatchObject({
      code: 'NOT_AVAILABLE',
    });
    expect((await hunt(app, helper, instanceId))!).toMatchObject({
      yourRole: 'HELPER',
      yourJoinIntent: true,
    });

    // It confirmed and walked away, so nobody has to wait for it.
    await goTo(helper, instanceId, 'issuerLocation');
    expect((await hunt(app, owner, instanceId))!.helper).toMatchObject({ ready: false });
    await goTo(helper, instanceId, 'objectiveLocation');
    expect((await hunt(app, owner, instanceId))!.helper).toMatchObject({ ready: true });
    expect(await huntCommand(app, owner, instanceId, 'JOIN')).toMatchObject(OK);
    const { encounterId } = (await hunt(app, owner, instanceId))!;
    expect(await fighters(encounterId!)).toEqual([owner.companyId, helper.companyId].toSorted());
    await playBattle(app, [owner, helper], encounterId!, true);
    for (const company of [owner, helper]) await rest(company);

    // Both orders come at once. Either the helper is in the battle or it lost its place.
    const other = startServer(worldId);
    const start = await startAlone(app, owner, instanceId);
    const [alone, joined] = await Promise.all([
      start(),
      huntCommand(other, helper, instanceId, 'JOIN'),
    ]);
    expect([alone.ok, joined.ok].toSorted()).toEqual([false, true]);
    expect((await hunt(app, helper, instanceId))!).toMatchObject(
      joined.ok
        ? { yourRole: 'HELPER', yourJoinIntent: true }
        : { yourRole: 'NONE', startedWithoutYou: true },
    );
  });
});
