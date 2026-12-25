import {
  campaignDay,
  goalPoints,
  goalProgress,
  isGoalId,
  isGoalPossible,
  isWarAhead,
  offeredGoals,
  type CompanyCombatAggregateState,
  type GoalFacts,
  type GoalId,
} from '@warwrit/game-core';
import {
  isChooseCompanyGoalRequest,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type ChooseCompanyGoalResponseDto,
  type CompanyGoalsDto,
} from '@warwrit/protocol';
import type { FastifyInstance } from 'fastify';
import { sql, type Kysely, type Transaction } from 'kysely';

import { lockIdentityAccount, resolveSessionAccount } from '../auth/session.js';
import { paidJob } from '../contracts/company-record.js';
import { COMPANY_SIDE_ID } from '../contracts/executor.js';
import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import { findOwnedCompanyId, lockCompanyAggregate } from './repository.js';

/** Fights won and jobs paid after this event of the company. */
async function readGoalFacts(
  executor: Kysely<DatabaseSchema>,
  company: CompanyCombatAggregateState,
  afterSequence: string,
): Promise<GoalFacts> {
  const { worldId, companyId } = company.economy.lifecycle;
  const { rows: fights } = await sql<{
    readonly encounter_id: string;
    readonly instance_id: string;
    readonly at_night: boolean;
  }>`
    select encounter.id as encounter_id, admission.instance_id,
      encounter.admission_light is not distinct from 'NIGHT' as at_night
    from company_audit_events as fought
    join encounters as encounter on encounter.id::text = fought.event ->> 'encounterId'
    join encounter_admissions as admission on admission.encounter_id = encounter.id
    where fought.world_id = ${worldId} and fought.company_id = ${companyId}
      and fought.sequence > ${afterSequence}
      and fought.event ->> 'type' = 'FirstHuntEncounterTerminalized'
      and encounter.state -> 'outcome' ->> 'winnerSideId' = ${COMPANY_SIDE_ID}
  `.execute(executor);
  const { rows: jobs } = await sql<{ readonly source: string }>`
    select coalesce(event ->> 'instanceId', event ->> 'itemId') as source
    from company_audit_events
    where world_id = ${worldId} and company_id = ${companyId}
      and sequence > ${afterSequence}
      and event ->> 'type' in ('ContractRewardPaid', 'FirstHuntProofPresented')
  `.execute(executor);
  const lostIn = (encounterId: string) =>
    company.encounter.completed
      .find((entry) => entry.terminalSourceEventId === `encounter:${encounterId}:terminal`)
      ?.dispositions.filter(({ status }) => status !== 'PRESENT').length ?? 0;
  return {
    wonFights: fights.map((fight) => ({
      instanceId: fight.instance_id,
      atNight: fight.at_night,
      peopleLost: lostIn(fight.encounter_id),
    })),
    paidJobs: jobs.map(({ source }) => paidJob(source)),
    company,
  };
}

/**
 * The goals of one company. A goal that the company has met since the last look is written down
 * here, once. After the end of a company there is nothing left to aim for.
 */
export async function readCompanyGoals(
  transaction: Transaction<DatabaseSchema>,
  company: CompanyCombatAggregateState,
  today: number,
): Promise<CompanyGoalsDto | undefined> {
  const { worldId, companyId, company: run } = company.economy.lifecycle;
  if (run?.runStatus !== 'ACTIVE') return undefined;
  const rows = await transaction
    .selectFrom('company_goals')
    .select(['id', 'goal_id', 'after_sequence', 'reached_at'])
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .orderBy('reached_at', (order) => order.asc().nullsLast())
    .orderBy('id')
    .execute();
  // A later build may know more goals than this one.
  const reached = rows.flatMap(({ goal_id: goalId, reached_at: at }) =>
    at !== null && isGoalId(goalId) ? [goalId] : [],
  );
  const open = rows.find((row) => row.reached_at === null);
  let current: CompanyGoalsDto['current'];
  if (open && isGoalId(open.goal_id)) {
    const facts = await readGoalFacts(transaction, company, open.after_sequence);
    const progress = goalProgress(open.goal_id, facts);
    if (progress.done < progress.needed) {
      if (isGoalPossible(open.goal_id, today)) current = { goalId: open.goal_id, ...progress };
      else await transaction.deleteFrom('company_goals').where('id', '=', open.id).execute();
    } else {
      await transaction
        .updateTable('company_goals')
        .set({ reached_at: sql<Date>`now()` })
        .where('id', '=', open.id)
        .where('reached_at', 'is', null)
        .execute();
      reached.push(open.goal_id);
    }
  }
  const offers = offeredGoals(companyId, reached, isWarAhead(today));
  // The last siege may have ended while garrisons still can be beaten.
  const late = current && !offers.includes(current.goalId) ? [current.goalId] : [];
  return {
    ...(current && { current }),
    offers: [...offers, ...late].map((goalId) => ({
      goalId,
      points: goalPoints(goalId),
    })),
    reached: reached.filter((goalId, index) => reached.lastIndexOf(goalId) === index),
  };
}

/** The last goal of each of these companies. It gives the nickname that strangers use. */
export async function readLastGoals(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyIds: readonly string[],
): Promise<ReadonlyMap<string, GoalId>> {
  if (companyIds.length === 0) return new Map();
  const rows = await executor
    .selectFrom('company_goals')
    .select(['company_id', 'goal_id'])
    .distinctOn('company_id')
    .where('world_id', '=', worldId)
    .where('company_id', 'in', [...companyIds])
    .where('reached_at', 'is not', null)
    .orderBy('company_id')
    .orderBy('reached_at', 'desc')
    .orderBy('id', 'desc')
    .execute();
  return new Map(
    rows.flatMap((row) => (isGoalId(row.goal_id) ? [[row.company_id, row.goal_id] as const] : [])),
  );
}

async function chooseGoal(
  transaction: Transaction<DatabaseSchema>,
  company: CompanyCombatAggregateState,
  wanted: { readonly goalId: GoalId | null; readonly insteadOf: GoalId | null },
): Promise<ChooseCompanyGoalResponseDto | undefined> {
  const { tick } = await readWorldClock(transaction, company.economy.lifecycle.worldId);
  const today = campaignDay(tick);
  const goals = await readCompanyGoals(transaction, company, today);
  if (!goals) return undefined;
  const current = goals.current?.goalId ?? null;
  const { goalId, insteadOf } = wanted;
  // The answer to a repeated order is the same as to the first one.
  if (goalId === current) return { schemaVersion: 1, ok: true, goals };
  if (
    insteadOf !== current ||
    (goalId !== null && !goals.offers.some((offer) => offer.goalId === goalId))
  )
    return { schemaVersion: 1, ok: false, goals };
  const { worldId, companyId } = company.economy.lifecycle;
  await transaction
    .deleteFrom('company_goals')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .where('reached_at', 'is', null)
    .execute();
  if (goalId !== null)
    await transaction
      .insertInto('company_goals')
      .values({
        world_id: worldId,
        company_id: companyId,
        goal_id: goalId,
        after_sequence: sql<string>`(
          select coalesce(max(sequence), 0) from company_audit_events
          where world_id = ${worldId} and company_id = ${companyId}
        )`,
      })
      .execute();
  const changed = await readCompanyGoals(transaction, company, today);
  return changed && { schemaVersion: 1, ok: true, goals: changed };
}

export function registerCompanyGoalRoute(
  app: FastifyInstance,
  { database, worldId }: { readonly database: Kysely<DatabaseSchema>; readonly worldId: string },
): void {
  app.post('/company/goal', { bodyLimit: 512 }, async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (!accountId) return reply.code(401).send({ error: 'authentication required' });
    const wanted = request.body;
    if (!isChooseCompanyGoalRequest(wanted))
      return reply.code(400).send({ error: 'invalid goal request' });
    const response = await database.transaction().execute(async (transaction) => {
      if (!(await lockIdentityAccount(transaction, accountId))) return undefined;
      const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
      if (!companyId || companyId !== request.headers[WORLD_EXPECTED_COMPANY_ID_HEADER])
        return undefined;
      // Two tabs of one captain choose one after the other.
      const company = await lockCompanyAggregate(transaction, worldId, companyId);
      return company && (await chooseGoal(transaction, company, wanted));
    });
    if (!response) return reply.code(403).send({ error: 'active company required' });
    return reply.code(response.ok ? 200 : 409).send(response);
  });
}
