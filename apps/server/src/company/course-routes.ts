import { randomUUID } from 'node:crypto';
import {
  canonicalJson,
  canPerform,
  companySourceKey,
  evaluatePerkEffects,
  quoteCourseTime,
  readSkillProgress,
  skillLevel,
  spendableQ,
} from '@warwrit/game-core';
import type { CompanyCourseResponseDto } from '@warwrit/protocol';
import type { FastifyInstance } from 'fastify';
import type { Transaction } from 'kysely';
import { lockIdentityAccount, resolveSessionAccount } from '../auth/session.js';
import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import {
  findOwnedCompanyId,
  lockCompanyAggregate,
  updateCompanyAggregateWithReceipt,
} from './repository.js';
import { readExpectedCompanyId, type CompanyRoutesOptions } from './routes.js';
import { prepareStationaryFoodFacts } from './travel-food.js';
import {
  KAMENNY_BROD_GUARD_COURSE,
  prepareCourseAdvance,
  courseAdvanceCommand,
  coursePayer,
  courseResourceIds,
} from './courses.js';
import { localCompanyContacts } from './recruitment.js';
import { locateCarriedCompanyPurse, readCarriedSupplyPurse } from './supplies.js';

export function registerCompanyCourseRoutes(
  app: FastifyInstance,
  { database, worldId }: CompanyRoutesOptions,
): void {
  app.get<{ Params: { siteId: string } }>(
    '/company/courses/:siteId',
    async (request, reply): Promise<CompanyCourseResponseDto | unknown> => {
      const accountId = await resolveSessionAccount(request, database);
      if (!accountId) return reply.code(401).send({ error: 'authentication required' });
      const result = await database.transaction().execute(async (transaction) => {
        if (!(await lockIdentityAccount(transaction, accountId)))
          return reply.code(401).send({ error: 'authentication required' });
        const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
        if (!companyId) return null;
        const expectedCompanyId = readExpectedCompanyId(request.raw.rawHeaders);
        if (expectedCompanyId !== companyId)
          return reply.code(409).send({ error: 'company scope changed' });
        let state = await lockCompanyAggregate(transaction, worldId, companyId);
        if (!state) throw new Error('Owned company snapshot is unavailable');
        const clock = await readWorldClock(transaction, worldId, new Date(), true);
        const party =
          state.economy.lifecycle.parties.length === 1
            ? state.economy.lifecycle.parties[0]
            : undefined;
        const local =
          party?.location.kind === 'AT' &&
          party.location.siteId === request.params.siteId &&
          request.params.siteId === KAMENNY_BROD_GUARD_COURSE.location.siteId &&
          party.location.areaId === KAMENNY_BROD_GUARD_COURSE.location.areaId &&
          localCompanyContacts(state, companyId, KAMENNY_BROD_GUARD_COURSE.location).length > 0;
        if (local && BigInt(clock.tick) > BigInt(state.economy.lifecycle.campaignTick)) {
          const advanced = await advanceCourseToClock(transaction, state, clock.tick);
          if (advanced) state = advanced;
        }
        if (!local) return courseView(state, companyId, false);
        const carriedPurse = await readCarriedSupplyPurse(
          transaction,
          worldId,
          companyId,
          accountId,
        );
        return courseView(locateCarriedCompanyPurse(state, carriedPurse), companyId, true);
      });
      return result === null ? reply.code(403).send({ error: 'company required' }) : result;
    },
  );
}

async function advanceCourseToClock(
  transaction: Transaction<DatabaseSchema>,
  state: NonNullable<Awaited<ReturnType<typeof lockCompanyAggregate>>>,
  toTick: string,
) {
  const active = state.learning.tasks.tasks.filter((task) => !task.stop && !task.terminal);
  if (active.length !== 1 || active[0]?.start.inputs?.kind !== 'COURSE') return undefined;
  const commandId = randomUUID();
  const command = courseAdvanceCommand(state, toTick, commandId);
  if (!command) return undefined;
  const food = prepareStationaryFoodFacts(state, toTick, commandId, { allowShortfall: true });
  if (food.kind !== 'PREPARED') return undefined;
  const prepared = prepareCourseAdvance({
    state,
    command,
    physicalFacts: food.facts,
  });
  if (prepared.kind !== 'PREPARED') return undefined;
  const next = prepared.next;
  const response = {
    commandId,
    ok: true as const,
    publicRevision: next.economy.lifecycle.knowledge.revision,
  };
  const sourceKey = companySourceKey(command);
  if (sourceKey === null) return undefined;
  await updateCompanyAggregateWithReceipt(
    transaction,
    state.economy.lifecycle.revision,
    next.economy.lifecycle.revision,
    next,
    {
      command,
      receipt: {
        receiptId: randomUUID(),
        commandId,
        sourceKey,
        requestKey: canonicalJson({ kind: 'COURSE_OBSERVATION', commandId, toTick }),
        response,
        resultingRevision: next.economy.lifecycle.revision,
      },
      auditEvents: prepared.events.map((event) => ({
        eventId: (event as { readonly id?: string }).id ?? randomUUID(),
        revision: next.economy.lifecycle.revision,
        event,
      })),
    },
  );
  return next;
}

function courseView(
  state: NonNullable<Awaited<ReturnType<typeof lockCompanyAggregate>>>,
  companyId: string,
  local: boolean,
): CompanyCourseResponseDto {
  const courseTasks = state.learning.tasks.tasks.filter(
    (task) =>
      task.start.quote.sourceVersion === KAMENNY_BROD_GUARD_COURSE.sourceVersion &&
      task.start.inputs?.kind === 'COURSE',
  );
  const active = courseTasks.find((task) => !task.stop && !task.terminal);
  const otherLearning = state.learning.tasks.tasks.some(
    (task) => !task.stop && !task.terminal && task !== active,
  );
  const lastTask = courseTasks.at(-1);
  const completed =
    lastTask &&
    (lastTask.terminal?.kind === 'GOAL_REACHED' ||
      (lastTask.terminal?.kind === 'QUOTE_LIMIT' &&
        lastTask.completedTicks === KAMENNY_BROD_GUARD_COURSE.durationTicks))
      ? lastTask
      : undefined;
  const visibleTask = active ?? lastTask;
  const resources = courseResourceIds(state);
  const payer = local ? coursePayer(state, companyId) : undefined;
  const availableCashQ = payer && spendableQ(state.economy.finance, payer.wallet.walletId);
  const physical = state.economy.physical;
  const learners =
    !local || active || otherLearning || !physical || resources.length === 0
      ? []
      : state.economy.lifecycle.characters.flatMap((character) => {
          const characterId = character.identity.characterId;
          const membership = state.economy.lifecycle.memberships.find(
            (entry) =>
              entry.characterId === characterId &&
              entry.companyId === companyId &&
              entry.endedAt === null,
          );
          const skill = character.skills[KAMENNY_BROD_GUARD_COURSE.skillId];
          if (
            !membership ||
            character.presence.fieldPartyId !== state.economy.lifecycle.parties[0]?.partyId ||
            character.presence.location.kind !== 'AT' ||
            character.presence.location.siteId !== KAMENNY_BROD_GUARD_COURSE.location.siteId ||
            character.presence.location.areaId !== KAMENNY_BROD_GUARD_COURSE.location.areaId ||
            !canPerform(character, 'study')
          )
            return [];
          const currentProgress = skill === undefined ? 0 : readSkillProgress(skill);
          const currentLevel =
            typeof currentProgress === 'number' ? currentProgress : skillLevel(currentProgress);
          const priced =
            availableCashQ === undefined
              ? undefined
              : quoteCourseTime({
                  maxTicks: BigInt(KAMENNY_BROD_GUARD_COURSE.durationTicks),
                  budgetLimitQ: BigInt(KAMENNY_BROD_GUARD_COURSE.maxBudgetQ),
                  spendableCashQ: availableCashQ,
                  baseCostQPerDay: BigInt(KAMENNY_BROD_GUARD_COURSE.costQPerDay),
                  trainingCostBps: evaluatePerkEffects(
                    { ...state.economy, physical },
                    {
                      kind: 'CHARACTER',
                      characterId,
                      task: 'TRAINING',
                    },
                  ).task.trainingCostBps,
                });
          return [
            {
              characterId,
              currentLevel,
              resourceIds: resources,
              ...(priced && {
                tuition: {
                  ticks: priced.maxTicks.toString(),
                  maximumChargeQ: priced.maximumChargeQ,
                },
              }),
            },
          ];
        });
  return {
    course: {
      publicRevision: state.economy.lifecycle.knowledge.revision,
      courseId: KAMENNY_BROD_GUARD_COURSE.id,
      providerId: KAMENNY_BROD_GUARD_COURSE.providerId,
      skillId: KAMENNY_BROD_GUARD_COURSE.skillId,
      durationTicks: KAMENNY_BROD_GUARD_COURSE.durationTicks,
      costQPerDay: KAMENNY_BROD_GUARD_COURSE.costQPerDay,
      ...(availableCashQ !== undefined && { availableCashQ: availableCashQ.toString() }),
      status: active
        ? 'IN_PROGRESS'
        : completed
          ? 'COMPLETE'
          : local && learners.length
            ? 'AVAILABLE'
            : 'UNAVAILABLE',
      ...(!local
        ? { unavailableReason: 'NOT_LOCAL' as const }
        : resources.length === 0
          ? { unavailableReason: 'NO_RESOURCE' as const }
          : learners.length === 0 && !active && !completed
            ? {
                unavailableReason: otherLearning
                  ? ('OTHER_LEARNING' as const)
                  : ('NO_ELIGIBLE_LEARNER' as const),
              }
            : {}),
      learners,
      ...(visibleTask
        ? {
            progress: {
              taskId: visibleTask.start.taskId,
              learnerId: visibleTask.start.command.payload.characterId,
              outcome:
                visibleTask === active
                  ? 'ACTIVE'
                  : visibleTask === completed
                    ? 'COMPLETE'
                    : visibleTask.terminal?.kind === 'QUOTE_LIMIT' ||
                        visibleTask.terminal?.kind === 'FUNDING_SHORTFALL'
                      ? 'BUDGET_LIMIT'
                      : visibleTask.stop?.payload.reason === 'PLAYER'
                        ? 'STOPPED'
                        : 'INTERRUPTED',
              acceptedTicks: visibleTask.completedTicks,
              plannedTicks: visibleTask.start.quote.maxTicks,
              remainingTicks: (
                BigInt(visibleTask.start.quote.maxTicks) - BigInt(visibleTask.completedTicks)
              ).toString(),
              chargedQ: (state.economy.finance.learningEffects ?? [])
                .filter((effect) => effect.taskId === visibleTask.start.taskId)
                .reduce((sum, effect) => sum + BigInt(effect.transferQ), 0n)
                .toString(),
              ...(visibleTask.start.inputs?.kind === 'COURSE' &&
                visibleTask.courseLevelAfter !== undefined && {
                  skillLevels: {
                    before: visibleTask.start.inputs.levelAtStart,
                    after: visibleTask.courseLevelAfter,
                  },
                }),
            },
          }
        : {}),
    },
  };
}
