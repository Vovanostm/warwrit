import { randomUUID } from 'node:crypto';

import { goalPoints, huntProfile, offeredGoals, type GoalId } from '@warwrit/game-core';
import {
  isChooseCompanyGoalResponse,
  isCompanyGoals,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type OrdinaryContractBoardDto,
  type WorldSurroundingsDto,
} from '@warwrit/protocol';
import { describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { huntFixture, type Company } from '../contracts/hunt.fixture.js';

const {
  database,
  startServer,
  found,
  huntCommand,
  weaken,
  win,
  rest,
  remember,
  endCompany,
  setCompanyLocation,
} = huntFixture();

type App = ReturnType<typeof buildApp>;

async function look(app: App, company: Company) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: company.headers,
  });
  expect(response.statusCode, response.body).toBe(200);
  const { goals, standing } = response.json<OrdinaryContractBoardDto>();
  if (goals) expect(isCompanyGoals(goals)).toBe(true);
  return { goals: goals!, points: standing!.points };
}

async function choose(
  app: App,
  company: Company,
  goalId: GoalId | null,
  insteadOf: GoalId | null = null,
) {
  const response = await app.inject({
    method: 'POST',
    url: '/company/goal',
    headers: { ...company.headers, [WORLD_EXPECTED_COMPANY_ID_HEADER]: company.companyId },
    payload: { schemaVersion: 1, goalId, insteadOf },
  });
  if (response.statusCode === 403) return undefined;
  const body: unknown = response.json();
  if (!isChooseCompanyGoalResponse(body)) throw new Error(response.body);
  expect(response.statusCode).toBe(body.ok ? 200 : 409);
  return body;
}

/** Which goals a company sees first depends on its ID, so the others are already behind it. */
async function lead(company: Company, wanted: GoalId) {
  const reached: GoalId[] = [];
  for (;;) {
    const offered = offeredGoals(company.companyId, reached).find(
      (goalId) => goalPoints(goalId) === goalPoints(wanted),
    )!;
    if (offered === wanted) break;
    reached.push(offered);
    await database!
      .insertInto('company_goals')
      .values({
        world_id: company.worldId,
        company_id: company.companyId,
        goal_id: offered,
        after_sequence: '0',
        chosen_at: new Date(0),
        reached_at: new Date(reached.length),
      })
      .execute();
  }
  return reached;
}

const goTo = (company: Company, place: { siteId: string; areaId: string }) =>
  setCompanyLocation(company.worldId, company.companyId, place);

describe.skipIf(database === undefined)('goals of a company (isolated PostgreSQL)', () => {
  it('counts from the choice, is reached once and gives a nickname that others see', async () => {
    const worldId = randomUUID();
    const [app, other] = [startServer(worldId), startServer(worldId)];
    const ours = await found(worldId, app, 'Ours');
    const stranger = await found(worldId, app, 'Stranger');
    const before = await lead(ours, 'SURVIVORS');
    const fightAt = async (instanceId: string) => {
      const { issuerLocation, objectiveLocation } = huntProfile(instanceId)!;
      await goTo(ours, issuerLocation);
      expect(await huntCommand(app, ours, instanceId, 'ACCEPT')).toMatchObject({ ok: true });
      await goTo(ours, objectiveLocation);
      await weaken(worldId, instanceId);
      await win(app, [ours], instanceId);
      await rest(ours);
    };
    const nickname = async (server: App) => {
      const response = await server.inject({
        method: 'GET',
        url: '/world/surroundings',
        headers: stranger.headers,
      });
      return response.json<WorldSurroundingsDto>().observedCompanies[0]!.goalId;
    };

    // Lairs open when somebody looks at the hunts. A fight before the choice does not count.
    const lairs = ['landing', 'gate', 'ferry'].map((place) => `ci.m1.lair-${place}.0.1.2`);
    await app.inject({ method: 'GET', url: '/contracts/hunts', headers: ours.headers });
    await fightAt(lairs[0]!);
    const start = await look(app, ours);
    expect(start.goals.current).toBeUndefined();
    expect(start.goals.offers.map(({ points }) => points)).toEqual([5, 10, 20]);
    expect(await choose(app, ours, 'SURVIVORS')).toMatchObject({
      ok: true,
      goals: { current: { goalId: 'SURVIVORS', done: 0, needed: 2 } },
    });

    await fightAt(lairs[1]!);
    expect((await look(app, ours)).goals.current).toMatchObject({ done: 1 });
    // The answer got lost and the captain presses again. The count stays.
    expect(await choose(other, ours, 'SURVIVORS')).toMatchObject({
      ok: true,
      goals: { current: { done: 1 } },
    });
    await fightAt(lairs[2]!);

    const views = await Promise.all([app, other, app, other].map((server) => look(server, ours)));
    for (const { goals, points } of views) {
      expect(goals.current).toBeUndefined();
      expect(goals.reached).toEqual([...before, 'SURVIVORS']);
      expect(goals.offers.map(({ goalId }) => goalId)).not.toContain('SURVIVORS');
      expect(points).toBe(start.points + 5);
    }
    const place = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
    for (const company of [ours, stranger]) await goTo(company, place);
    const restarted = startServer(worldId);
    expect(await nickname(restarted)).toBe('SURVIVORS');
    expect((await look(restarted, ours)).points).toBe(start.points + 5);
  }, 120_000);

  it('lets a captain change the goal, but not from a page that shows an old one', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const ours = await found(worldId, app, 'Ours');
    const { goals } = await look(app, ours);
    const [easy, harder, hard] = goals.offers.map(({ goalId }) => goalId);
    const far = offeredGoals(ours.companyId, [easy!])[0]!;
    expect(await choose(app, ours, far)).toMatchObject({ ok: false });

    // Two tabs choose at the same moment: one wins, the other sees what was chosen.
    const answers = await Promise.all([choose(app, ours, easy!), choose(app, ours, harder!)]);
    expect(answers.map((answer) => answer!.ok).toSorted()).toEqual([false, true]);
    const chosen = answers.find((answer) => answer!.ok)!.goals.current!.goalId;
    expect(answers.every((answer) => answer!.goals.current?.goalId === chosen)).toBe(true);

    expect(await choose(app, ours, hard!, chosen)).toMatchObject({
      ok: true,
      goals: { current: { goalId: hard }, offers: goals.offers },
    });
    const given = await choose(app, ours, null, hard);
    expect(given).toMatchObject({ ok: true, goals: { offers: goals.offers, reached: [] } });
    expect(given!.goals.current).toBeUndefined();

    await endCompany(ours);
    expect(await choose(app, ours, easy!)).toBeUndefined();
    expect((await look(app, ours)).goals).toBeUndefined();
  }, 60_000);

  it('counts work paid by every settlement, and what a company already owns', async () => {
    const worldId = randomUUID();
    const app = startServer(worldId);
    const carrier = await found(worldId, app, 'Carrier');
    await lead(carrier, 'FOUR_SETTLEMENTS');
    const paidJob = (instanceId: string) => ({
      type: 'ContractRewardPaid',
      instanceId,
      rewardQ: '20000000',
    });
    await remember(carrier, [paidJob('ci.m1.order-bereznyak-severny-dvor.0')]);
    expect(await choose(app, carrier, 'FOUR_SETTLEMENTS')).toMatchObject({ ok: true });
    await remember(carrier, [
      paidJob('ci.m1.order-severny-dvor-kamenny-brod.0'),
      paidJob('ci.m1.order-kamenny-brod-tikhaya-gat.0'),
      { type: 'FirstHuntProofPresented', itemId: 'proof.lair-landing.0.1.2', rewardQ: '1' },
    ]);
    expect((await look(app, carrier)).goals.current).toMatchObject({ done: 3, needed: 4 });
    await remember(carrier, [paidJob('ci.m1.order-bereznyak-kamenny-brod.1')]);
    expect((await look(app, carrier)).goals.reached).toContain('FOUR_SETTLEMENTS');

    const rich = await found(worldId, app, 'Rich');
    await lead(rich, 'FULL_PURSE');
    expect(await choose(app, rich, 'FULL_PURSE')).toMatchObject({
      goals: { current: { needed: 2000 } },
    });
    const { done } = (await look(app, rich)).goals.current!;
    expect(done).toBeGreaterThan(100);
  }, 60_000);
});
