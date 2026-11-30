import { COMPANY_CATALOGUE, COMPANY_RULES } from './definitions.js';
import {
  poolWallet,
  requireEconomy,
  requirePoolAccess,
  spendableQ,
  walletFor,
} from './economy-state.js';
import { snapshotJson } from './input.js';
import { admitLearningSource } from './learning-source.js';
import type { LearningSourceContext } from './learning-source.js';
import { canPerform, person, sameLocation } from './lifecycle-state.js';
import type { CommandOf } from './lifecycle-types.js';
import { evaluatePerkEffects } from './perk-effects.js';
import type { CharacterPerkEffectSnapshot, ExactBps } from './perk-effects.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import { physicalItem } from './physical-state.js';
import { skillLevel } from './skill-progress.js';
import { isExactInteger, moneyQ } from './values.js';
import type { MoneyQ } from './values.js';

export type LearningQuoteContext = LearningSourceContext;
export interface LearningTaskQuote {
  readonly sourceId: string;
  readonly sourceVersion: string;
  readonly maxTicks: string;
  readonly mentorId: string | null;
  readonly funding: null | {
    readonly poolId: string;
    readonly walletId: string;
    readonly providerWalletId: string;
    readonly authorizedBudgetQ: MoneyQ;
    readonly costQPerDay: { readonly numerator: string; readonly denominator: string };
  };
  readonly coefficients: CharacterPerkEffectSnapshot;
}

const min = (...values: bigint[]) => values.reduce((a, b) => (a < b ? a : b));
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;
function ratio(value: ExactBps) {
  const numerator = BigInt(value.numerator);
  const denominator = BigInt(value.denominator) * 10000n;
  requireEconomy(numerator > 0n && denominator > 0n, 'INVALID_STATE');
  return { numerator, denominator };
}

/** The maximum whole lesson ticks covered by the accessible budget. */
export function quoteCourseTime(input: {
  readonly maxTicks: bigint;
  readonly budgetLimitQ: bigint;
  readonly spendableCashQ: bigint;
  readonly baseCostQPerDay: bigint;
  readonly trainingCostBps: ExactBps;
}) {
  const authorizedBudgetQ = min(input.budgetLimitQ, input.spendableCashQ);
  const rate = ratio(input.trainingCostBps);
  const numerator = input.baseCostQPerDay * rate.numerator;
  const denominator = rate.denominator * BigInt(COMPANY_RULES.ticksPerDay);
  const maxTicks = min(input.maxTicks, (authorizedBudgetQ * denominator) / numerator);
  return {
    authorizedBudgetQ: moneyQ(authorizedBudgetQ.toString()),
    maxTicks,
    maximumChargeQ: moneyQ(ceilDiv(maxTicks * numerator, denominator).toString()),
    costQPerDay: { numerator: numerator.toString(), denominator: rate.denominator.toString() },
  };
}

/** C03 only: detached finite quote; no interval, debit, task state or StartLearning activation. */
export function quoteLearningTask(
  root: MaterializedCompanyState,
  command: CommandOf<'StartLearning' | 'StartRetraining'>,
  context: LearningQuoteContext,
): LearningTaskQuote {
  const learning = command.type === 'StartLearning' ? command.payload : undefined;
  const retraining = command.type === 'StartRetraining' ? command.payload : undefined;
  const characterId = command.payload.characterId;
  const learner = person(root.lifecycle, characterId);
  const requested = learning ? BigInt(learning.goal.maxTicks) : undefined;
  if (requested !== undefined) requireEconomy(requested > 0n, 'INVALID_SOURCE');
  const method = COMPANY_CATALOGUE.methods.find(
    (entry) => entry.id === (learning?.methodId ?? 'funded-practice') && entry.enabled,
  );
  requireEconomy(method, 'INVALID_SOURCE');
  const source = admitLearningSource(root, command, context);
  if (retraining) {
    const oldPerk = COMPANY_CATALOGUE.perks.find((perk) => perk.id === retraining.oldPerkId);
    requireEconomy(
      oldPerk &&
        learner.perks.includes(oldPerk.id) &&
        !learner.perks.includes(retraining.newPerkId) &&
        skillLevel(learner.skills[oldPerk.skillId] ?? 0) >= oldPerk.milestone,
      'INCOMPATIBLE_ACTIVITY',
    );
  }
  const coefficients = evaluatePerkEffects(root, {
    kind: 'CHARACTER',
    characterId,
    task: source.kind === 'SELF_STUDY' ? 'STUDY' : 'TRAINING',
  });
  let maxTicks: bigint;
  let funding: LearningTaskQuote['funding'] = null;

  if (source.kind === 'COURSE' || source.kind === 'RETRAINING') {
    requireEconomy(
      source.methodId === 'funded-practice' &&
        method.interval === 'CAMPAIGN_DAY' &&
        source.skillId !== undefined &&
        (retraining
          ? source.kind === 'RETRAINING' &&
            source.oldPerkId === retraining.oldPerkId &&
            source.newPerkId === retraining.newPerkId &&
            source.skillId ===
              COMPANY_CATALOGUE.perks.find((perk) => perk.id === retraining.oldPerkId)?.skillId
          : learning !== undefined &&
            source.kind === 'COURSE' &&
            'skillId' in learning.goal &&
            source.skillId === learning.goal.skillId) &&
        source.poolId === command.payload.budgetPoolId &&
        source.providerId !== undefined &&
        source.mentorId !== undefined &&
        source.providerWalletId !== undefined &&
        source.moneyAccessEvidenceId !== undefined &&
        source.costQPerDay !== undefined &&
        source.maxTicks !== undefined &&
        isExactInteger(source.costQPerDay) &&
        BigInt(source.costQPerDay) > 0n &&
        isExactInteger(source.maxTicks) &&
        BigInt(source.maxTicks) > 0n &&
        (!retraining ||
          (source.costQPerDay === (5n * BigInt(COMPANY_RULES.moneyQPerCrown)).toString() &&
            BigInt(source.maxTicks) === 3n * BigInt(COMPANY_RULES.ticksPerDay))) &&
        COMPANY_CATALOGUE.skills.some((skill) => skill.id === source.skillId && skill.enabled),
      'INVALID_SOURCE',
    );
    if (learning && 'skillId' in learning.goal)
      requireEconomy(
        learning.goal.targetLevel === undefined ||
          learning.goal.targetLevel > skillLevel(learner.skills[source.skillId] ?? 0),
        'INCOMPATIBLE_ACTIVITY',
      );
    for (const id of [source.providerId, source.mentorId]) {
      const provider = person(root.lifecycle, id);
      requireEconomy(
        context.contactIds.includes(id) &&
          provider.presence.location.kind === 'AT' &&
          sameLocation(provider.presence.location, source.location) &&
          canPerform(provider, 'basicWork'),
        'CONTACT_OR_ACCESS_REQUIRED',
      );
    }
    const access = requirePoolAccess(root, source.poolId, context, source.moneyAccessEvidenceId);
    const payer = poolWallet(root.finance, source.poolId);
    const recipient = walletFor(root.finance, source.providerWalletId);
    requireEconomy(
      access.recipientWalletIds.includes(source.providerWalletId) &&
        recipient.owner.kind === 'CHARACTER' &&
        recipient.owner.id === source.providerId &&
        sameLocation(payer.location, source.location) &&
        sameLocation(recipient.location, source.location),
      'CONTACT_OR_ACCESS_REQUIRED',
    );
    const budgetLimitQ = retraining
      ? ceilDiv(
          BigInt(source.costQPerDay) * BigInt(source.maxTicks),
          BigInt(COMPANY_RULES.ticksPerDay),
        )
      : BigInt(learning!.maxBudgetQ);
    const priced = quoteCourseTime({
      maxTicks: retraining ? BigInt(source.maxTicks) : min(requested!, BigInt(source.maxTicks)),
      budgetLimitQ,
      spendableCashQ: spendableQ(root.finance, payer.walletId),
      baseCostQPerDay: BigInt(source.costQPerDay),
      trainingCostBps: retraining
        ? { numerator: '10000', denominator: '1' }
        : coefficients.task.trainingCostBps,
    });
    requireEconomy(priced.maxTicks > 0n, 'UNPAID_OBLIGATIONS');
    maxTicks = retraining ? BigInt(source.maxTicks) : priced.maxTicks;
    funding = {
      poolId: source.poolId,
      walletId: payer.walletId,
      providerWalletId: source.providerWalletId,
      authorizedBudgetQ: retraining ? moneyQ(budgetLimitQ.toString()) : priced.authorizedBudgetQ,
      costQPerDay: retraining
        ? { numerator: source.costQPerDay, denominator: '1' }
        : priced.costQPerDay,
    };
  } else {
    requireEconomy(command.type === 'StartLearning', 'INVALID_SOURCE');
    requireEconomy(
      source.methodId === 'book-study' &&
        method.interval === 'FINITE_SECTION' &&
        'workId' in learning!.goal &&
        BigInt(learning!.maxBudgetQ) === 0n &&
        source.workId !== undefined &&
        source.sectionId !== undefined,
      'INVALID_SOURCE',
    );
    const work = COMPANY_CATALOGUE.works.find(
      (entry) => entry.id === source.workId && entry.sectionId === source.sectionId,
    );
    requireEconomy(
      work &&
        learning!.goal.workId === work.id &&
        (learning!.goal.sectionId ?? work.sectionId) === work.sectionId,
      'INVALID_SOURCE',
    );
    for (const id of source.resourceIds) {
      const definition = COMPANY_CATALOGUE.items.find(
        (entry) => entry.id === physicalItem(root.physical, id).definitionId,
      );
      requireEconomy(
        definition?.enabled && definition.kind === 'book' && definition.workId === work.id,
        'INVALID_SOURCE',
      );
    }
    const duration = ratio(coefficients.task.studyDurationBps);
    maxTicks = min(
      requested!,
      ceilDiv(BigInt(work.durationTicks) * duration.numerator, duration.denominator),
    );
  }

  const quote = snapshotJson({
    sourceId: source.id,
    sourceVersion: source.sourceVersion,
    maxTicks: maxTicks.toString(),
    mentorId: source.kind === 'SELF_STUDY' ? null : (source.mentorId ?? null),
    funding,
    coefficients,
  });
  requireEconomy(quote !== undefined, 'INVALID_SOURCE');
  return quote as unknown as LearningTaskQuote;
}
