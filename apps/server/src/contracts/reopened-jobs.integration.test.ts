import { randomUUID } from 'node:crypto';

import * as combat from '@warwrit/game-core';
import {
  type CompanyCourseResponseDto,
  type FirstHuntReadResponseDto,
  type OrdinaryContractBoardDto,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
} from '@warwrit/protocol';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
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
  endCompany,
  itemHolders,
  setTick,
} = huntFixture();
const market = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const mill = { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' };
const opening = 'ci.m1.bounty-severny-dvor.01';
const second = 'ci.m1.bounty-severny-dvor.02';
const raiders = combat.FIRST_HUNT_INSTANCE_ID;
const parcel = 'ci.m1.ferry-nails.01';

type Hunt = NonNullable<FirstHuntReadResponseDto['contract']>;

async function foes(worldId: string) {
  const row = await database!
    .selectFrom('world_first_hunt_state')
    .select('hostiles')
    .where('world_id', '=', worldId)
    .executeTakeFirstOrThrow();
  return row.hostiles;
}

async function lesson(app: ReturnType<typeof buildApp>, { headers, companyId }: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/company/courses/kamenny-brod',
    headers: { ...headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: companyId },
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<CompanyCourseResponseDto>().course;
}

async function startLesson(app: ReturnType<typeof buildApp>, company: Company) {
  const { courseId, learners, publicRevision } = await lesson(app, company);
  const { characterId, resourceIds } = learners[0]!;
  const response = await app.inject({
    method: 'POST',
    url: '/company/commands',
    headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
    payload: {
      schemaVersion: 2,
      commandId: randomUUID(),
      expectedPublicRevision: publicRevision,
      type: 'StartLearning',
      payload: { courseId, characterId, resourceIds },
    },
  });
  expect(response.statusCode, response.body).toBe(200);
}

async function job(app: ReturnType<typeof buildApp>, company: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: company.headers,
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as OrdinaryContractBoardDto).contracts.find(
    ({ instanceId }) => instanceId === parcel,
  )!;
}

async function jobCommand(
  app: ReturnType<typeof buildApp>,
  company: Company,
  type: 'ACCEPT' | 'WITHDRAW' | 'STEP',
  stepId: string | null = null,
) {
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: company.headers,
    payload: {
      schemaVersion: 1,
      commandId: randomUUID(),
      instanceId: parcel,
      expectedRevision: (await job(app, company)).revision,
      type,
      stepId,
    },
  });
  return response.json() as { ok: boolean; code?: string; rewardQ?: string | null };
}

describe.skipIf(database === undefined)('jobs that open again (isolated PostgreSQL)', () => {
  it('gives No 09 to another company after the first one loses and leaves', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const first = await found(worldId, app, 'First');
    const next = await found(worldId, app, 'Next');
    const helper = await found(worldId, app, 'Helper');
    for (const company of [first, next, helper])
      await setCompanyLocation(worldId, company.companyId, market);

    expect(await huntCommand(app, first, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await huntCommand(app, next, raiders, 'ACCEPT')).toMatchObject({ ok: false });
    await setCompanyLocation(worldId, first.companyId, mill);
    expect(await huntCommand(app, first, raiders, 'JOIN')).toMatchObject({ ok: true });
    const { encounterId } = (await hunt(app, first, raiders))!;
    expect(await huntCommand(app, first, raiders, 'LEAVE')).toMatchObject({ ok: false });
    await playBattle(app, [first], encounterId!, true);
    await weaken(worldId, raiders);
    const survivors = await foes(worldId);

    // Help is possible after a lost battle, and the helper keeps the job when the owner leaves.
    expect(await huntCommand(app, helper, raiders, 'HELP')).toMatchObject({ ok: true });
    expect(await huntCommand(app, first, raiders, 'LEAVE')).toMatchObject({ ok: true });
    expect(await hunt(app, helper, raiders)).toMatchObject({ yourRole: 'OWNER' });
    expect(await huntCommand(app, helper, raiders, 'LEAVE')).toMatchObject({ ok: true });

    const offer = (await hunt(app, next, raiders)) as Hunt;
    expect(offer).toMatchObject({ knownState: 'OFFERED', yourRole: 'NONE' });
    expect(offer.terminal).toBeUndefined();
    expect(offer.yourProof).toBeNull();
    expect(await huntCommand(app, next, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await foes(worldId)).toEqual(survivors);
    await setCompanyLocation(worldId, next.companyId, mill);
    await win(app, [next], raiders);
    expect(await huntCommand(app, next, raiders, 'PICKUP')).toMatchObject({ ok: true });
    await setCompanyLocation(worldId, next.companyId, market);
    // A lesson in the same town neither blocks the payment nor loses its own day.
    await setTick(worldId, 3000);
    await startLesson(app, next);
    await setTick(worldId, 4000);
    expect(await huntCommand(app, next, raiders, 'PRESENT')).toMatchObject({ ok: true });
    expect(await lesson(app, next)).toMatchObject({
      status: 'IN_PROGRESS',
      progress: { acceptedTicks: '1000' },
    });
    expect(await hunt(app, next, raiders)).toMatchObject({
      knownState: 'SETTLED',
      rewardReceived: true,
    });
    expect((await hunt(app, first, raiders))?.rewardReceived).toBeUndefined();
  }, 60_000);

  it('opens the job and the unpaid trophy of a finished company', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const finished = await found(worldId, app, 'Finished');
    const heir = await found(worldId, app, 'Heir');
    for (const company of [finished, heir])
      await setCompanyLocation(worldId, company.companyId, market);
    expect(await huntCommand(app, finished, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    await weaken(worldId, raiders);
    await setCompanyLocation(worldId, finished.companyId, mill);
    await win(app, [finished], raiders);
    expect(await huntCommand(app, finished, raiders, 'PICKUP')).toMatchObject({ ok: true });
    expect(await hunt(app, heir, raiders)).toMatchObject({ knownState: 'PROOF_HELD' });
    expect(await huntCommand(app, heir, raiders, 'ACCEPT')).toMatchObject({ ok: false });

    // The account has moved on, so the old company has no owner row any more.
    await endCompany(finished, true);
    expect(await hunt(app, heir, raiders)).toMatchObject({
      knownState: 'OFFERED',
      yourRole: 'NONE',
      yourProof: null,
    });
    expect(await huntCommand(app, heir, raiders, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await itemHolders(worldId, combat.FIRST_HUNT_PROOF_ID)).toEqual([]);
    await setCompanyLocation(worldId, heir.companyId, mill);
    expect(await huntCommand(app, heir, raiders, 'PICKUP')).toMatchObject({ ok: true });
    expect(await itemHolders(worldId, combat.FIRST_HUNT_PROOF_ID)).toEqual([heir.companyId]);
    await setCompanyLocation(worldId, heir.companyId, market);
    expect(await huntCommand(app, heir, raiders, 'PRESENT')).toMatchObject({ ok: true });
  }, 60_000);

  it('offers a parcel again after its return and after its carrier is finished', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const [first, second, third] = [
      await found(worldId, app, 'First'),
      await found(worldId, app, 'Second'),
      await found(worldId, app, 'Third'),
    ];
    for (const company of [first, second, third])
      await setCompanyLocation(worldId, company.companyId, market);

    expect(await jobCommand(app, first, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, first, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    expect(await jobCommand(app, first, 'WITHDRAW')).toMatchObject({ ok: true });
    expect(await job(app, second)).toMatchObject({ canAccept: false });
    expect(await jobCommand(app, first, 'STEP', 'return-cargo-after-withdrawal')).toMatchObject({
      ok: true,
      rewardQ: null,
    });

    expect(await job(app, second)).toMatchObject({ state: 'OFFERED', canAccept: true });
    expect(await jobCommand(app, second, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, second, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    expect(await job(app, third)).toMatchObject({ canAccept: false });
    await endCompany(second);

    expect(await job(app, third)).toMatchObject({ state: 'OFFERED', canAccept: true });
    expect(await jobCommand(app, third, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await jobCommand(app, third, 'STEP', 'collect-parcel')).toMatchObject({ ok: true });
    await setCompanyLocation(worldId, third.companyId, {
      siteId: 'tikhaya-gat',
      areaId: 'tikhaya-gat-bank',
    });
    expect(await jobCommand(app, third, 'STEP', 'deliver-parcel')).toMatchObject({
      ok: true,
      rewardQ: '30000000',
    });
  }, 120_000);

  it('pays the opening fight in the founding yard and leaves its place to a lair', async () => {
    const worldId = randomUUID();
    let app = startServer(worldId);
    const company = await found(worldId, app, 'Opening');
    const rival = await found(worldId, app, 'Rival');
    const yardJobs = async (viewer: Company) =>
      (await huntList(app, viewer))
        .map(({ instanceId }) => instanceId)
        .filter((id) => id.includes('.bounty-') || id.includes('.lair-fold.'));

    // Founded a moment ago in Северный Двор: no travel, no waiting for the night.
    expect(await yardJobs(company)).toEqual([opening]);
    expect(await huntCommand(app, company, opening, 'ACCEPT')).toMatchObject({ ok: true });
    expect(await huntCommand(app, rival, opening, 'HELP')).toMatchObject({ ok: true });
    await win(app, [company, rival], opening);
    const before = [await cash(company), await cash(rival)] as const;

    // Two claimants, one trophy, one payment.
    const pickups = await Promise.all(
      [company, rival].map((viewer) => huntCommand(app, viewer, opening, 'PICKUP')),
    );
    expect(pickups.filter(({ ok }) => ok)).toHaveLength(1);
    const winner = pickups[0]!.ok ? company : rival;
    const loser = winner === company ? rival : company;
    await setTick(worldId, 6500);
    expect(await yardJobs(rival)).toEqual([opening]);
    const commandId = randomUUID();
    expect(await huntCommand(app, loser, opening, 'PRESENT')).toMatchObject({ ok: false });
    const publicRevision = (
      (
        await app.inject({
          method: 'GET',
          url: `/contracts/first-hunt?instanceId=${opening}`,
          headers: winner.headers,
        })
      ).json() as FirstHuntReadResponseDto
    ).publicRevision;
    const present = () =>
      app.inject({
        method: 'POST',
        url: '/contracts/commands',
        headers: winner.headers,
        payload: {
          schemaVersion: 1,
          commandId,
          expectedPublicRevision: publicRevision,
          type: 'PRESENT',
          payload: { instanceId: opening },
        },
      });
    const paid = await Promise.all([present(), present()]);
    expect(paid.map((response) => response.json())).toEqual([paid[0]!.json(), paid[0]!.json()]);
    expect(paid[0]!.json()).toMatchObject({ ok: true });
    expect(await cash(loser)).toBeLessThanOrEqual(before[loser === company ? 0 : 1]);

    // The old series ends here. Wolves come to the same fold and bring their own pay.
    const lair = 'ci.m1.lair-fold.6.1.2';
    app = startServer(worldId);
    const lists = await Promise.all([yardJobs(company), yardJobs(rival), yardJobs(rival)]);
    for (const ids of lists) expect(ids).toEqual([opening, lair]);
    expect((await present()).json()).toEqual(paid[0]!.json());
    const wallets = await database!
      .selectFrom('world_hunt_states')
      .select(['instance_id', 'wallet_q'])
      .where('world_id', '=', worldId)
      .where('instance_id', 'in', [opening, second, lair])
      .orderBy('instance_id')
      .execute();
    expect(wallets).toEqual([
      { instance_id: opening, wallet_q: '0' },
      { instance_id: lair, wallet_q: '70000000' },
    ]);
    // A newcomer sees the open job only, not the closed one.
    expect(await yardJobs(await found(worldId, app, 'Late'))).toEqual([lair]);
  }, 120_000);
});
