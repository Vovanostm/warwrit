import { createHash } from 'node:crypto';
import {
  birthTick,
  campaignTick,
  canPerform,
  COMPANY_CATALOGUE,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  canonicalJson,
  entityId,
  moneyQ,
  parseCompanyCommand,
  prepareCompanyEconomyWithLearning,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  CommandOf,
  LocalMoneyAccess,
  LifecycleCharacter,
  LearningSourceEvidence,
  LearningTask,
  LearningTimeInterval,
  PhysicalEvidence,
  TrustedLearningCauseManifest,
  Wallet,
} from '@warwrit/game-core';
import { FIRST_HUNT_ISSUER_ID, FIRST_HUNT_ISSUER_LOCATION } from '@warwrit/game-core';
import { localCompanyContacts } from './recruitment.js';

export const KAMENNY_BROD_GUARD_COURSE = Object.freeze({
  id: 'course.kamenny-brod-guard.blades',
  providerId: FIRST_HUNT_ISSUER_ID,
  location: Object.freeze({
    kind: 'AT' as const,
    siteId: FIRST_HUNT_ISSUER_LOCATION.siteId,
    areaId: FIRST_HUNT_ISSUER_LOCATION.areaId,
  }),
  skillId: 'blades',
  challengeLevel: 1,
  durationTicks: '3000',
  costQPerDay: moneyQ('5000000'),
  maxBudgetQ: moneyQ('15000000'),
  sourceVersion: 'guard-blades-course-playtest-2026-11-15-v1',
});

export const KAMENNY_BROD_GUARD_RETRAINING = Object.freeze({
  id: 'retraining.kamenny-brod.blades-25',
  providerId: FIRST_HUNT_ISSUER_ID,
  location: KAMENNY_BROD_GUARD_COURSE.location,
  skillId: 'blades',
  durationTicks: '3000',
  costQPerDay: moneyQ('5000000'),
  sourceVersion: 'guard-blades-retraining-playtest-2026-11-15-v1',
  perkPairs: Object.freeze([
    Object.freeze({ oldPerkId: 'blades-25-a', newPerkId: 'blades-25-b' }),
    Object.freeze({ oldPerkId: 'blades-25-b', newPerkId: 'blades-25-a' }),
  ]),
});

export function courseProviderWalletId(worldId: string, companyId: string): string {
  const digest = createHash('sha256')
    .update(`warwrit-course-wallet-v1:${worldId}:${companyId}:${KAMENNY_BROD_GUARD_COURSE.id}`)
    .digest('hex');
  return `course-wallet-${digest.slice(0, 32)}`;
}

export function courseResourceIds(state: CompanyCombatAggregateState): readonly string[] {
  const { lifecycle, physical } = state.economy;
  if (!physical) return [];
  const members = new Set<string>(
    lifecycle.memberships
      .filter(
        (membership) => membership.companyId === lifecycle.companyId && membership.endedAt === null,
      )
      .map((membership) => membership.characterId),
  );
  const containers = new Set(
    physical.containers
      .filter(
        (container) =>
          container.closed === null &&
          container.location.kind === 'AT' &&
          container.location.siteId === KAMENNY_BROD_GUARD_COURSE.location.siteId &&
          container.location.areaId === KAMENNY_BROD_GUARD_COURSE.location.areaId,
      )
      .map((container) => container.containerId),
  );
  return physical.items
    .filter(
      (item) =>
        item.tombstone === null &&
        ((item.owner.kind === 'COMPANY' && item.owner.id === lifecycle.companyId) ||
          (item.owner.kind === 'CHARACTER' && members.has(item.owner.id))) &&
        item.containerId !== null &&
        containers.has(item.containerId) &&
        COMPANY_CATALOGUE.items.find((definition) => definition.id === item.definitionId)
          ?.skillId === KAMENNY_BROD_GUARD_COURSE.skillId,
    )
    .map((item) => item.itemId)
    .toSorted();
}

function worldContact(): LifecycleCharacter {
  const id = KAMENNY_BROD_GUARD_COURSE.providerId;
  return {
    identity: {
      characterId: entityId<'Character'>(id),
      birthName: 'Гордей Лапа',
      sex: 'male',
      birthCultureId: entityId('north'),
      birthplaceId: entityId(KAMENNY_BROD_GUARD_COURSE.location.siteId),
      originId: entityId('broken-company'),
      speciesId: entityId('human'),
      bornAt: birthTick('-10000000'),
    },
    presence: {
      characterId: entityId<'Character'>(id),
      location: KAMENNY_BROD_GUARD_COURSE.location,
      availability: 'AVAILABLE',
      assignment: 'NONE',
      fieldPartyId: null,
      encounterBindingId: null,
    },
    skills: {},
    aptitudeBySkill: {},
    perks: [],
    conditionIds: [],
  };
}

/** Materialize only the already-established guard contact and this company's empty tuition till. */
export function ensureCourseProvider(
  state: CompanyCombatAggregateState,
): CompanyCombatAggregateState {
  const lifecycle = state.economy.lifecycle;
  const providerId = KAMENNY_BROD_GUARD_COURSE.providerId;
  const existing = lifecycle.characters.find((entry) => entry.identity.characterId === providerId);
  if (existing) {
    if (
      existing.presence.location.kind !== 'AT' ||
      existing.presence.location.siteId !== KAMENNY_BROD_GUARD_COURSE.location.siteId ||
      existing.presence.location.areaId !== KAMENNY_BROD_GUARD_COURSE.location.areaId
    )
      throw new Error('Course provider identity conflicts with canonical guard contact');
  }
  const walletId = courseProviderWalletId(lifecycle.worldId, lifecycle.companyId);
  const wallet: Wallet = {
    walletId,
    owner: { kind: 'CHARACTER', id: providerId },
    location: KAMENNY_BROD_GUARD_COURSE.location,
    cashQ: moneyQ('0'),
  };
  const existingWallet = state.economy.finance.wallets.find((entry) => entry.walletId === walletId);
  if (
    existingWallet &&
    (existingWallet.owner.kind !== 'CHARACTER' ||
      existingWallet.owner.id !== providerId ||
      existingWallet.location.kind !== 'AT' ||
      existingWallet.location.siteId !== KAMENNY_BROD_GUARD_COURSE.location.siteId ||
      existingWallet.location.areaId !== KAMENNY_BROD_GUARD_COURSE.location.areaId)
  )
    throw new Error('Course provider wallet conflicts with canonical company tuition till');
  return {
    ...state,
    economy: {
      ...state.economy,
      lifecycle: existing
        ? lifecycle
        : { ...lifecycle, characters: [...lifecycle.characters, worldContact()] },
      finance: existingWallet
        ? state.economy.finance
        : { ...state.economy.finance, wallets: [...state.economy.finance.wallets, wallet] },
    },
  };
}

function learningSourceForCourseTask(task: LearningTask): LearningSourceEvidence {
  const command = task.start.command;
  const sourceId = task.start.quote.sourceId;
  const funding = task.start.quote.funding;
  if (
    !funding ||
    task.start.inputs?.kind !== 'COURSE' ||
    command.type !== 'StartLearning' ||
    command.payload.methodId !== 'funded-practice'
  )
    throw new Error('Expected a funded guard course task');
  return {
    id: sourceId,
    companyId: command.companyId,
    worldId: command.worldId,
    revision: command.expectedRevision,
    atTick: command.campaignTick,
    expiresAt: (
      BigInt(command.campaignTick) + BigInt(KAMENNY_BROD_GUARD_COURSE.durationTicks)
    ).toString(),
    learnerId: command.payload.characterId,
    location: KAMENNY_BROD_GUARD_COURSE.location,
    resourceIds: command.payload.resourceIds,
    sourceVersion: task.start.quote.sourceVersion,
    kind: 'COURSE',
    methodId: 'funded-practice',
    skillId: KAMENNY_BROD_GUARD_COURSE.skillId,
    challengeLevel: KAMENNY_BROD_GUARD_COURSE.challengeLevel,
    providerId: KAMENNY_BROD_GUARD_COURSE.providerId,
    mentorId: KAMENNY_BROD_GUARD_COURSE.providerId,
    poolId: funding.poolId,
    providerWalletId: funding.providerWalletId,
    moneyAccessEvidenceId: `course-access-${command.commandId}`,
    costQPerDay: KAMENNY_BROD_GUARD_COURSE.costQPerDay,
    maxTicks: KAMENNY_BROD_GUARD_COURSE.durationTicks,
  };
}

function learningSourceForRetrainingTask(task: LearningTask): LearningSourceEvidence {
  const command = task.start.command;
  const sourceId = task.start.quote.sourceId;
  const funding = task.start.quote.funding;
  if (
    command.type !== 'StartRetraining' ||
    !task.start.retraining ||
    !funding ||
    task.start.inputs?.kind !== 'COURSE'
  )
    throw new Error('Expected a funded guard retraining task');
  return {
    id: sourceId,
    companyId: command.companyId,
    worldId: command.worldId,
    revision: command.expectedRevision,
    atTick: command.campaignTick,
    expiresAt: (
      BigInt(command.campaignTick) + BigInt(KAMENNY_BROD_GUARD_RETRAINING.durationTicks)
    ).toString(),
    learnerId: command.payload.characterId,
    location: KAMENNY_BROD_GUARD_RETRAINING.location,
    resourceIds: [],
    sourceVersion: task.start.quote.sourceVersion,
    kind: 'RETRAINING',
    methodId: 'funded-practice',
    skillId: KAMENNY_BROD_GUARD_RETRAINING.skillId,
    oldPerkId: task.start.retraining.oldPerkId,
    newPerkId: task.start.retraining.newPerkId,
    providerId: KAMENNY_BROD_GUARD_RETRAINING.providerId,
    mentorId: KAMENNY_BROD_GUARD_RETRAINING.providerId,
    poolId: funding.poolId,
    providerWalletId: funding.providerWalletId,
    moneyAccessEvidenceId: `retraining-access-${command.commandId}`,
    costQPerDay: KAMENNY_BROD_GUARD_RETRAINING.costQPerDay,
    maxTicks: KAMENNY_BROD_GUARD_RETRAINING.durationTicks,
  };
}

function learningSourceForTask(task: LearningTask): LearningSourceEvidence {
  return task.start.retraining
    ? learningSourceForRetrainingTask(task)
    : learningSourceForCourseTask(task);
}

export function retrainingSourceForStart(input: {
  readonly command: CommandOf<'StartRetraining'>;
  readonly revision: string;
  readonly providerWalletId: string;
  readonly accessEvidenceId: string;
}): LearningSourceEvidence {
  return {
    id: input.command.payload.mentorEvidenceId,
    companyId: input.command.companyId,
    worldId: input.command.worldId,
    revision: input.revision,
    atTick: campaignTick(input.command.campaignTick),
    expiresAt: (
      BigInt(input.command.campaignTick) + BigInt(KAMENNY_BROD_GUARD_RETRAINING.durationTicks)
    ).toString(),
    learnerId: input.command.payload.characterId,
    location: KAMENNY_BROD_GUARD_RETRAINING.location,
    resourceIds: [],
    sourceVersion: KAMENNY_BROD_GUARD_RETRAINING.sourceVersion,
    kind: 'RETRAINING',
    methodId: 'funded-practice',
    skillId: KAMENNY_BROD_GUARD_RETRAINING.skillId,
    oldPerkId: input.command.payload.oldPerkId,
    newPerkId: input.command.payload.newPerkId,
    providerId: KAMENNY_BROD_GUARD_RETRAINING.providerId,
    mentorId: KAMENNY_BROD_GUARD_RETRAINING.providerId,
    poolId: input.command.payload.budgetPoolId,
    providerWalletId: input.providerWalletId,
    moneyAccessEvidenceId: input.accessEvidenceId,
    costQPerDay: KAMENNY_BROD_GUARD_RETRAINING.costQPerDay,
    maxTicks: KAMENNY_BROD_GUARD_RETRAINING.durationTicks,
  };
}

export function courseSourceForStart(input: {
  readonly command: CommandOf<'StartLearning'>;
  readonly revision: string;
  readonly providerWalletId: string;
  readonly accessEvidenceId: string;
}): LearningSourceEvidence {
  return {
    id: `course:${input.command.commandId}`,
    companyId: input.command.companyId,
    worldId: input.command.worldId,
    revision: input.revision,
    atTick: campaignTick(input.command.campaignTick),
    expiresAt: (
      BigInt(input.command.campaignTick) + BigInt(KAMENNY_BROD_GUARD_COURSE.durationTicks)
    ).toString(),
    learnerId: input.command.payload.characterId,
    location: KAMENNY_BROD_GUARD_COURSE.location,
    resourceIds: input.command.payload.resourceIds,
    sourceVersion: KAMENNY_BROD_GUARD_COURSE.sourceVersion,
    kind: 'COURSE',
    methodId: 'funded-practice',
    skillId: KAMENNY_BROD_GUARD_COURSE.skillId,
    challengeLevel: KAMENNY_BROD_GUARD_COURSE.challengeLevel,
    providerId: KAMENNY_BROD_GUARD_COURSE.providerId,
    mentorId: KAMENNY_BROD_GUARD_COURSE.providerId,
    poolId: 'local',
    providerWalletId: input.providerWalletId,
    moneyAccessEvidenceId: input.accessEvidenceId,
    costQPerDay: KAMENNY_BROD_GUARD_COURSE.costQPerDay,
    maxTicks: KAMENNY_BROD_GUARD_COURSE.durationTicks,
  };
}

export function coursePayer(state: CompanyCombatAggregateState, companyId: string) {
  const { finance } = state.economy;
  const location = KAMENNY_BROD_GUARD_COURSE.location;
  const operatorId = localCompanyContacts(state, companyId, location)[0];
  const pool = finance.pools.find((entry) => entry.poolId === 'local');
  const wallet = finance.wallets.find((entry) => entry.walletId === pool?.walletId);
  if (
    !operatorId ||
    !wallet ||
    wallet.location.kind !== 'AT' ||
    wallet.location.siteId !== location.siteId ||
    wallet.location.areaId !== location.areaId
  )
    return undefined;
  return { operatorId, wallet };
}

export function courseMoneyAccess(input: {
  readonly state: CompanyCombatAggregateState;
  readonly worldId: string;
  readonly companyId: string;
  readonly atTick: string;
  readonly evidenceId: string;
  readonly recipientWalletIds: readonly string[];
}): LocalMoneyAccess | undefined {
  const payer = coursePayer(input.state, input.companyId);
  if (!payer) return undefined;
  return {
    id: input.evidenceId,
    sourceEventId: input.evidenceId,
    worldId: input.worldId,
    companyId: input.companyId,
    revision: input.state.economy.lifecycle.revision,
    atTick: campaignTick(input.atTick),
    kind: 'LOCAL_MONEY_ACCESS',
    operatorId: payer.operatorId,
    location: KAMENNY_BROD_GUARD_COURSE.location,
    poolIds: ['local'],
    recipientWalletIds: [...input.recipientWalletIds],
  };
}

/** One attendance interval derived from the pre-command canonical snapshot. */
function courseTimeInterval(input: {
  readonly source: LearningSourceEvidence;
  readonly state: CompanyCombatAggregateState;
  readonly task: LearningTask;
  readonly commandId: string;
  readonly fromTick: string;
  readonly toTick: string;
  readonly kind: 'ELIGIBLE' | 'INELIGIBLE';
}): LearningTimeInterval {
  const { source } = input;
  const interval: LearningTimeInterval = {
    intervalId: `interval-${input.commandId}-${input.task.start.taskId}`,
    taskId: input.task.start.taskId,
    commandId: input.commandId,
    ownerIntervalId: source.id,
    companyId: source.companyId,
    worldId: source.worldId,
    characterId: source.learnerId,
    fromTick: input.fromTick,
    toTick: input.toTick,
    kind: input.kind,
  };
  if (input.kind === 'INELIGIBLE') return interval;
  const membership = input.state.economy.lifecycle.memberships.find(
    (entry) =>
      entry.companyId === source.companyId &&
      entry.characterId === source.learnerId &&
      entry.endedAt === null,
  );
  if (!membership) throw new Error('Course learner has no active company membership');
  const attendanceId = `attendance-${input.commandId}-${input.task.start.taskId}`;
  const observations = [source.learnerId, source.providerId!].map((characterId) => {
    const character = input.state.economy.lifecycle.characters.find(
      (entry) => entry.identity.characterId === characterId,
    );
    if (!character)
      throw new Error('Course attendance participant is absent from the company root');
    const location = character.presence.location;
    if (location.kind !== 'AT')
      throw new Error('Eligible course attendance requires an at-location');
    return {
      observationId: `observation-${attendanceId}-${characterId}`,
      characterId,
      fromTick: input.fromTick,
      toTick: input.toTick,
      location,
      assignment: character.presence.assignment,
      availability: character.presence.availability,
      encounterBindingId: character.presence.encounterBindingId,
      conditionIds: [...character.conditionIds],
    };
  });
  return {
    ...interval,
    courseAttendance: {
      attendanceId,
      sourceId: source.id,
      sourceVersion: source.sourceVersion,
      taskId: input.task.start.taskId,
      companyId: source.companyId,
      worldId: source.worldId,
      learnerId: source.learnerId,
      providerId: source.providerId!,
      mentorId: source.mentorId!,
      skillId: source.skillId!,
      resourceIds: source.resourceIds,
      location: source.location,
      fromTick: input.fromTick,
      toTick: input.toTick,
      membership: {
        membershipId: membership.membershipId,
        companyId: membership.companyId,
        characterId: membership.characterId,
        startedAt: membership.startedAt,
        endedAt: membership.endedAt,
      },
      observations,
    },
  };
}

function courseCauseManifest(input: {
  readonly source: LearningSourceEvidence;
  readonly task: LearningTask;
  readonly commandId: string;
  readonly targetTick: string;
  readonly intervals: readonly LearningTimeInterval[];
  readonly extraEvidenceIds?: readonly string[];
}): TrustedLearningCauseManifest {
  const { source } = input;
  return {
    companyId: source.companyId,
    worldId: source.worldId,
    commandId: input.commandId,
    taskId: input.task.start.taskId,
    ownerIntervalId: source.id,
    targetTick: input.targetTick,
    evidenceIds: [
      source.id,
      ...input.intervals.flatMap((interval) => [
        interval.intervalId,
        ...(interval.courseAttendance
          ? [
              interval.courseAttendance.attendanceId,
              interval.courseAttendance.membership.membershipId,
              ...interval.courseAttendance.observations.map((entry) => entry.observationId),
            ]
          : []),
      ]),
      ...(input.extraEvidenceIds ?? []),
    ],
  };
}

export function courseAdvanceCommand(
  state: CompanyCombatAggregateState,
  toTick: string,
  commandId: string,
): CommandOf<'AdvanceCampaign'> | undefined {
  const { worldId, companyId, revision } = state.economy.lifecycle;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    rulesetId: COMPANY_RULESET_ID,
    commandId,
    sourceEventId: `course-clock-${commandId}`,
    worldId,
    companyId,
    actorRef: { kind: 'SYSTEM', id: 'company-course-clock' },
    expectedRevision: revision,
    campaignTick: campaignTick(toTick),
    type: 'AdvanceCampaign',
    payload: { toTick, authoritativeInputs: [] },
  });
  return parsed.ok && parsed.command.type === 'AdvanceCampaign' ? parsed.command : undefined;
}

type CourseSettlement =
  | {
      readonly kind: 'PREPARED';
      readonly next: CompanyCombatAggregateState;
      readonly events: readonly Readonly<object>[];
    }
  | { readonly kind: 'UNAVAILABLE' };

function settleCourse(input: {
  readonly state: CompanyCombatAggregateState;
  readonly command: CommandOf<'AdvanceCampaign' | 'StopLearning'>;
  readonly physicalFacts: readonly PhysicalEvidence[];
  readonly task: LearningTask;
  readonly source: LearningSourceEvidence;
  readonly access: LocalMoneyAccess;
  readonly sourceEventId: string;
  readonly effectId: string;
}): CourseSettlement {
  const { task, source, access, command, state } = input;
  const targetTick =
    command.type === 'AdvanceCampaign' ? command.payload.toTick : command.campaignTick;
  const fromTick = task.processedThroughTick ?? task.start.command.campaignTick;
  const intervals =
    BigInt(fromTick) < BigInt(targetTick)
      ? [
          courseTimeInterval({
            state,
            source,
            task,
            commandId: command.commandId,
            fromTick,
            toTick: targetTick,
            kind: courseAttendanceAvailable(state, source) ? 'ELIGIBLE' : 'INELIGIBLE',
          }),
        ]
      : [];
  const manifest = courseCauseManifest({
    source,
    task,
    commandId: command.commandId,
    targetTick,
    intervals,
    ...(command.type === 'StopLearning' && { extraEvidenceIds: [task.start.taskId] }),
  });
  const context = {
    worldId: source.worldId,
    companyId: source.companyId,
    principal: command.actorRef,
    publicRevision: state.economy.lifecycle.knowledge.revision,
    canonicalRevision: state.economy.lifecycle.revision,
    atTick: campaignTick(targetTick),
    completeGraph: true,
    contactIds: [
      ...localCompanyContacts(state, source.companyId, source.location),
      source.providerId!,
      source.learnerId,
    ],
    internalGrant: {
      commandId: command.commandId,
      sourceEventId: input.sourceEventId,
      canonicalRequest: canonicalJson(command),
    },
    facts: [],
    financeFacts: [access],
    physicalFacts: input.physicalFacts,
    practiceFacts: [],
    learningFacts: [source],
  };
  const prepared = prepareCompanyEconomyWithLearning(
    { economy: state.economy, learning: state.learning },
    command,
    context,
    {
      taskId: task.start.taskId,
      effectId: input.effectId,
      intervals,
      manifest,
    },
  );
  if (prepared.kind !== 'PREPARED' || prepared.replayed || prepared.receipt.requirements.length > 0)
    return { kind: 'UNAVAILABLE' };
  return {
    kind: 'PREPARED',
    next: readCompanyCombatAggregateState({
      ...state,
      economy: prepared.next.economy,
      learning: prepared.next.learning,
    }),
    events: prepared.receipt.events,
  };
}

function activeCourse(state: CompanyCombatAggregateState) {
  const active = state.learning.tasks.tasks.filter((task) => !task.stop && !task.terminal);
  return active.length === 1 && active[0]?.start.inputs?.kind === 'COURSE' ? active[0] : undefined;
}

function courseFunding(
  state: CompanyCombatAggregateState,
  task: LearningTask,
  atTick: string,
  evidenceId: string,
) {
  const source = learningSourceForTask(task);
  const access = courseMoneyAccess({
    state,
    worldId: source.worldId,
    companyId: source.companyId,
    atTick,
    evidenceId,
    recipientWalletIds: [source.providerWalletId!],
  });
  return access && { task, source, access };
}

/** Compose elapsed course time into an existing server-owned campaign advance. */
export function prepareCourseAdvance(input: {
  readonly state: CompanyCombatAggregateState;
  readonly command: CommandOf<'AdvanceCampaign'>;
  readonly physicalFacts: readonly PhysicalEvidence[];
}): CourseSettlement {
  const task = activeCourse(input.state);
  if (!task) return { kind: 'UNAVAILABLE' };
  const funding = courseFunding(
    input.state,
    task,
    input.command.payload.toTick,
    `course-advance-access-${input.command.commandId}`,
  );
  if (!funding) return { kind: 'UNAVAILABLE' };
  return settleCourse({
    ...input,
    ...funding,
    sourceEventId: input.command.sourceEventId!,
    effectId: `course-advance-${input.command.commandId}`,
  });
}

export function prepareCourseInterruption(input: {
  readonly state: CompanyCombatAggregateState;
  readonly commandId: string;
  readonly sourceEventId: string;
  readonly atTick: string;
  readonly reason: 'PLAYER' | 'PREREQUISITES';
  readonly physicalFacts: readonly PhysicalEvidence[];
}):
  | {
      readonly kind: 'PREPARED';
      readonly command: CommandOf<'StopLearning'>;
      readonly next: CompanyCombatAggregateState;
      readonly events: readonly Readonly<object>[];
    }
  | { readonly kind: 'UNAVAILABLE' } {
  const task = activeCourse(input.state);
  if (!task) return { kind: 'UNAVAILABLE' };
  const funding = courseFunding(
    input.state,
    task,
    input.atTick,
    `course-stop-access-${input.commandId}`,
  );
  if (!funding) return { kind: 'UNAVAILABLE' };
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    rulesetId: COMPANY_RULESET_ID,
    commandId: input.commandId,
    sourceEventId: input.sourceEventId,
    worldId: funding.source.worldId,
    companyId: funding.source.companyId,
    actorRef: { kind: 'SYSTEM', id: 'company-course-interruption' },
    expectedRevision: input.state.economy.lifecycle.revision,
    campaignTick: campaignTick(input.atTick),
    type: 'StopLearning',
    payload: { taskId: task.start.taskId, reason: input.reason },
  });
  if (!parsed.ok || parsed.command.type !== 'StopLearning') return { kind: 'UNAVAILABLE' };
  const result = settleCourse({
    state: input.state,
    command: parsed.command,
    physicalFacts: input.physicalFacts,
    ...funding,
    sourceEventId: input.sourceEventId,
    effectId: `course-interruption-${input.commandId}`,
  });
  return result.kind === 'PREPARED' ? { ...result, command: parsed.command } : result;
}

export function prepareCourseStop(input: {
  readonly state: CompanyCombatAggregateState;
  readonly command: CommandOf<'StopLearning'>;
  readonly physicalFacts: readonly PhysicalEvidence[];
}): CourseSettlement {
  const task = input.state.learning.tasks.tasks.find(
    (entry) =>
      entry.start.taskId === input.command.payload.taskId && !entry.stop && !entry.terminal,
  );
  if (!task || task.start.inputs?.kind !== 'COURSE') return { kind: 'UNAVAILABLE' };
  const funding = courseFunding(
    input.state,
    task,
    input.command.campaignTick,
    `course-stop-access-${input.command.commandId}`,
  );
  if (!funding) return { kind: 'UNAVAILABLE' };
  return settleCourse({
    ...input,
    ...funding,
    sourceEventId: input.command.sourceEventId ?? `course-event-${input.command.commandId}`,
    effectId: `course-stop-${input.command.commandId}`,
  });
}

function courseAttendanceAvailable(
  state: CompanyCombatAggregateState,
  source: LearningSourceEvidence,
): boolean {
  const characters = [source.learnerId, source.providerId].map((id) =>
    state.economy.lifecycle.characters.find((entry) => entry.identity.characterId === id),
  );
  const learner = characters[0];
  const provider = characters[1];
  return !!(
    learner &&
    provider &&
    learner.presence.location.kind === 'AT' &&
    learner.presence.location.siteId === source.location.siteId &&
    learner.presence.location.areaId === source.location.areaId &&
    provider.presence.location.kind === 'AT' &&
    provider.presence.location.siteId === source.location.siteId &&
    provider.presence.location.areaId === source.location.areaId &&
    canPerform(learner, 'study') &&
    canPerform(provider, 'basicWork') &&
    provider.presence.assignment !== 'REMOTE_TASK'
  );
}
