import { ContractTravel } from './ContractTravel.js';
import { ContractLead } from './ContractLead.js';
import type { OrdinaryContractCommandDto, OrdinaryContractDto } from '@warwrit/protocol';
import type { OrdinaryContractAttemptScope } from './ordinary-contract-attempt-storage.js';

import { useEffect, type ReactNode } from 'react';
import { lookup } from '../i18n/index.js';
import {
  deadlineDays,
  deadlineText,
  formatCrowns,
  formatRations,
  formatTickDuration,
} from './format.js';
import {
  contractCardId,
  issuerBuilding,
  issuerVenue,
  meetingVenue,
  ordinaryStepVenue,
  oldMillVisit,
  visitingIssuer,
  contractTerrainTargetMarkers,
  hasCompanyRecord,
  isRepeatOrder,
  orderWaits,
  separateLukaHandover,
  knowsMillDirections,
  type ContractVisitProps,
  type FirstJobReading,
} from './contract-visits.js';
import { EscortedPeople } from './EscortedPeople.js';
import { bandAdviceText } from './hunt-advice.js';
import { RenownRaise } from './standing.js';
import {
  ESCORT_LIMIT_TEXT,
  ESCORT_RISK_TEXT,
  ORDER_LIMIT_TEXT,
  OTHER_SIDE_TEXT,
  PARCEL_RISK_TEXT,
  useOrdinaryContractBoard,
} from './use-ordinary-contract-board.js';

const siteName = (siteId: string) => lookup(`place.${siteId}.name`) ?? siteId;
const siteIn = (siteId: string) => lookup(`place.${siteId}.in`) ?? siteId;
const contractText = (instanceId: string, part: 'title' | 'issuer' | 'brief') =>
  lookup(`contract.${instanceId}.${part}`);
const stepText = (instanceId: string, stepId: string) =>
  lookup(`contract.${instanceId}.step.${stepId}`);
const findingText = (instanceId: string, stepId: string) =>
  lookup(`contract.${instanceId}.finding.${stepId}`);
const conditionText = (instanceId: string, stepId: string) =>
  lookup(`contract.${instanceId}.condition.${stepId}`);
const personName = (personId: string) =>
  lookup(personId) ?? lookup(`person.${personId}`) ?? 'Спутник';

export function selectFirstJobReading(input: {
  readonly contracts: readonly OrdinaryContractDto[] | undefined;
  readonly pending: OrdinaryContractCommandDto | undefined;
  readonly readFailed: boolean;
  readonly canVisit: boolean;
  readonly siteId: string | null;
  readonly companyRunEnded: boolean;
}): FirstJobReading {
  if (input.pending) return 'pending';
  if (input.readFailed) return 'retry';
  if (!input.contracts) return 'loading';

  const active = input.companyRunEnded
    ? undefined
    : (input.contracts.find((contract) => contract.yourCustody.length > 0) ??
      input.contracts.find(
        (contract) => contract.state !== 'COMPLETED' && contract.yourCargo.length > 0,
      ) ??
      input.contracts.find(
        (contract) => contract.yourRole !== 'NONE' && contract.state === 'ACTIVE',
      ));
  const offers = input.contracts.filter(
    (contract) =>
      !input.companyRunEnded &&
      input.canVisit &&
      input.siteId !== null &&
      contract.issuerLocation.siteId === input.siteId &&
      contract.yourRole === 'NONE' &&
      contract.state === 'OFFERED' &&
      contract.canAccept &&
      issuerBuilding(contract.instanceId) !== undefined,
  );
  const isCourier = (contract: OrdinaryContractDto) =>
    contract.steps.some((step) => step.stepId === 'collect-parcel') &&
    contract.steps.some((step) => step.stepId === 'deliver-parcel');
  const offer =
    offers.find((contract) => isCourier(contract) && !isRepeatOrder(contract.instanceId)) ??
    offers.find(
      (contract) => contract.template === 'INVESTIGATE' && !isRepeatOrder(contract.instanceId),
    ) ??
    offers[0];
  let completed: OrdinaryContractDto | undefined;
  let travelFoodPersons = 0;
  for (const contract of input.contracts) {
    travelFoodPersons += contract.yourTravelFoodPersons ?? 0;
    if (contract.state !== 'COMPLETED' || !hasCompanyRecord(contract)) continue;
    if (
      !completed ||
      BigInt(contract.yourCompletionTick ?? -1) > BigInt(completed.yourCompletionTick ?? -1)
    )
      completed = contract;
  }
  return {
    ...(active ? { active } : {}),
    ...(offer ? { offer } : {}),
    ...(completed ? { completed } : {}),
    ...(travelFoodPersons && !input.companyRunEnded ? { travelFoodPersons } : {}),
  };
}

function stepBlockerText(
  contract: OrdinaryContractDto,
  step: OrdinaryContractDto['steps'][number],
) {
  switch (step.blocker) {
    case null:
      return null;
    case 'WRONG_PLACE':
      return `нужно быть ${siteIn(step.location.siteId)}`;
    case 'MISSING_EVIDENCE':
      return 'сначала предыдущие шаги';
    case 'ALTERNATIVE_CHOSEN':
      return 'выбран другой способ';
    case 'CONDITION_NOT_MET':
      return conditionText(contract.instanceId, step.stepId) ?? 'условие не выполнено';
    case 'ALREADY_DONE':
      return 'сделано';
    case 'NOT_A_PARTICIPANT':
      return 'возьмите контракт';
    case 'NOT_AVAILABLE':
      return 'недоступно';
  }
}

function journalPriority(contract: OrdinaryContractDto, noticeId: string | undefined) {
  if (contract.instanceId === noticeId) return -1;
  if (contract.yourCargo.length || contract.yourCustody.length) return 0;
  if (contract.yourRole === 'NONE') return 1;
  return contract.state === 'ACTIVE' ? 0 : 2;
}

/** Ordinary contracts offered where the party stands, and those the company has taken. */
export function ContractBoard(
  props: ContractVisitProps & {
    readonly scope: OrdinaryContractAttemptScope;
    readonly siteId: string | null;
    readonly rations?: number;
    readonly campRecruitment?: ReactNode;
    readonly refreshKey: number;
    readonly onUnauthorized: () => void;
    readonly onSettlement: () => void;
  },
) {
  const { board, busy, commandBusy, message, messageFor, readFailed, refresh, pending, send } =
    useOrdinaryContractBoard({
      scope: props.scope,
      siteId: props.siteId,
      terrainStopEpoch: props.terrainStopEpoch,
      refreshKey: props.refreshKey,
      onUnauthorized: props.onUnauthorized,
      onSettlement: props.onSettlement,
      ...(props.onPlaceFacts ? { onPlaceFacts: props.onPlaceFacts } : {}),
      onStanding: props.onStanding,
      onSituations: props.onSituations,
      onSiege: props.onSiege,
      onWarMemory: props.onWarMemory,
      onGoals: props.onGoals,
    });
  useEffect(() => {
    props.onTerrainTargets?.(contractTerrainTargetMarkers(board));
  }, [board, props.onTerrainTargets]);
  const { onMillDirections } = props;
  const hasDirections = !readFailed && !props.companyRunEnded && knowsMillDirections(board);
  useEffect(() => {
    onMillDirections?.(hasDirections);
    return () => onMillDirections?.(false);
  }, [hasDirections, onMillDirections]);

  const command = (
    contract: OrdinaryContractDto,
    type: OrdinaryContractCommandDto['type'],
    stepId: string | null,
  ): OrdinaryContractCommandDto => ({
    schemaVersion: 1,
    commandId: crypto.randomUUID(),
    instanceId: contract.instanceId,
    expectedRevision: contract.revision,
    type,
    stepId,
    // The pay of an order follows renown, so the captain signs for the sum on the card.
    ...(type === 'ACCEPT' && isRepeatOrder(contract.instanceId) && { rewardQ: contract.rewardQ }),
  });

  const contracts = board?.contracts ?? [];
  useEffect(() => {
    props.onFirstJob?.(
      selectFirstJobReading({
        contracts: board?.contracts,
        pending,
        readFailed,
        canVisit: props.canVisit,
        siteId: props.siteId,
        companyRunEnded: Boolean(props.companyRunEnded),
      }),
    );
  }, [
    board,
    pending,
    readFailed,
    props.canVisit,
    props.companyRunEnded,
    props.onFirstJob,
    props.siteId,
  ]);
  if (!board && !readFailed && !message) return null;
  const herbalistExiled = contracts.some(
    ({ publicConsequences: result }) =>
      result?.kind === 'FOUL_WELL' && result.herbalist === 'EXILED',
  );
  const visit = props.companyRunEnded ? null : props.visit;
  const closed = herbalistExiled && visit?.siteId === 'bereznyak' && visit.building === 'herbalist';
  const visible = closed
    ? []
    : visit === null
      ? contracts.filter(
          (contract) =>
            hasCompanyRecord(contract) ||
            contract.yourCustody.length > 0 ||
            (contract.state !== 'COMPLETED' && contract.yourCargo.length > 0) ||
            (!props.companyRunEnded &&
              contract.state !== 'COMPLETED' &&
              contract.issuerLocation.siteId === props.siteId),
        )
      : contracts.filter(
          (contract) =>
            (contract.state !== 'COMPLETED' ||
              hasCompanyRecord(contract) ||
              contract.yourCustody.length > 0) &&
            (visitingIssuer(visit, contract.instanceId, contract.issuerLocation.siteId) ||
              (contract.yourRole !== 'NONE' &&
                contract.steps.some(
                  (step) =>
                    (contract.state !== 'COMPLETED' || !step.doneByYou) &&
                    step.location.siteId === visit.siteId &&
                    (ordinaryStepVenue(contract.instanceId, step) === visit.building ||
                      oldMillVisit(visit, step.location.siteId)),
                ))),
        );
  const showNotice =
    message &&
    (!visit ||
      !messageFor ||
      pending ||
      visible.some((contract) => contract.instanceId === messageFor) ||
      // An order of yesterday has left the board together with its card.
      !contracts.some((contract) => contract.instanceId === messageFor));
  if (visible.length === 0 && !showNotice && !readFailed) {
    if (!board || !visit || closed || !props.canVisit || props.siteId !== visit.siteId) return null;
    const speaker =
      visit.siteId === 'bereznyak' && visit.building === 'herbalist'
        ? 'Агафьи'
        : visit.siteId === 'kamenny-brod' && visit.building === 'chapel'
          ? 'отца Никона'
          : null;
    if (!speaker) return null;
    const lead = contracts.find(
      (contract) =>
        contract.issuerLocation.siteId === visit.siteId &&
        contract.state === 'OFFERED' &&
        contract.canAccept &&
        issuerBuilding(contract.instanceId) !== undefined,
    );
    return (
      <>
        <p className="state-note">У {speaker} сейчас нет для вас поручений.</p>
        {lead && (
          <ContractLead
            instanceId={lead.instanceId}
            siteId={visit.siteId}
            title={contractText(lead.instanceId, 'title') ?? lead.instanceId}
            issuer={contractText(lead.instanceId, 'issuer')}
            rewardQ={lead.rewardQ}
            detail={lead.deadlineTicks && `Срок — ${deadlineDays(lead.deadlineTicks)}`}
            canVisit={!commandBusy}
            onVisitIssuer={props.onVisitIssuer}
          />
        )}
      </>
    );
  }
  const noticeId = message ? messageFor : pending?.instanceId;
  if (!visit) {
    visible.sort((a, b) => journalPriority(a, noticeId) - journalPriority(b, noticeId));
  } else {
    const selected = noticeId ?? visit.instanceId;
    visible.sort((a, b) => Number(b.instanceId === selected) - Number(a.instanceId === selected));
  }
  const notice = showNotice && (
    <p className="contract-message" role="status">
      {message}
      {pending ? (
        <button
          type="button"
          className="gear-action"
          disabled={busy}
          onClick={() => void send(pending, true)}
        >
          Повторить
        </button>
      ) : (
        visit && (
          <button
            type="button"
            className="quiet-action"
            onClick={() => props.onJournal(messageFor)}
          >
            К журналу отряда
          </button>
        )
      )}
    </p>
  );

  return (
    <section className="contract-board" aria-label="Контракты">
      <h3>{visit ? 'Местные поручения' : 'Поручения'}</h3>
      {readFailed && (
        <p className="contract-message" role="alert">
          Не удалось обновить поручения.
          <button
            type="button"
            className="quiet-action"
            disabled={busy}
            onClick={() => void refresh()}
          >
            Обновить поручения
          </button>
        </p>
      )}
      {!visible.some((contract) => contract.instanceId === messageFor) && notice}
      {visible.map((contract) => (
        <ContractConversation
          key={contract.instanceId}
          contract={contract}
          herbalistExiled={herbalistExiled}
          {...(props.campaignClock && { campaignClock: props.campaignClock })}
          notice={contract.instanceId === messageFor ? notice : null}
          currentSiteId={props.siteId}
          companyRunEnded={Boolean(props.companyRunEnded)}
          visit={visit}
          {...(props.rations === undefined ? {} : { rations: props.rations })}
          campRecruitment={props.campRecruitment}
          canVisit={props.canVisit}
          onVisitIssuer={props.onVisitIssuer}
          onJournal={props.onJournal}
          millHuntInJournal={props.millHuntInJournal ?? false}
          {...(props.objectiveTravel && { objectiveTravel: props.objectiveTravel })}
          busy={commandBusy}
          onCommand={(type, stepId) => void send(command(contract, type, stepId))}
        />
      ))}
    </section>
  );
}

/** Render established offer/state; callbacks alone submit the existing commands. */
type ConversationProps = ContractVisitProps & {
  readonly contract: OrdinaryContractDto;
  readonly herbalistExiled?: boolean;
  readonly notice?: ReactNode;
  readonly currentSiteId: string | null;
  readonly rations?: number;
  readonly campRecruitment?: ReactNode;
  readonly busy: boolean;
  readonly onCommand: (type: OrdinaryContractCommandDto['type'], stepId: string | null) => void;
};

export function ContractConversation(props: ConversationProps) {
  const contract = props.contract;

  const title = contractText(contract.instanceId, 'title');
  const issuer = contractText(contract.instanceId, 'issuer');
  const brief = contractText(contract.instanceId, 'brief');
  const scene = lookup(`contract.${contract.instanceId}.scene`);
  const terms = lookup(`contract.${contract.instanceId}.terms`);
  const { escort } = contract;
  const someLost = escort?.people.some(({ lost }) => lost) === true;
  const paysQ = escort?.paysNowQ ?? contract.rewardQ;
  const price = lookup('journey.offer.price').replace('{amount}', formatCrowns(paysQ));
  const limitText = escort ? ESCORT_LIMIT_TEXT : ORDER_LIMIT_TEXT;
  const archived = props.companyRunEnded;
  const atIssuer =
    !archived && visitingIssuer(props.visit, contract.instanceId, contract.issuerLocation.siteId);
  const returning =
    contract.state !== 'COMPLETED' &&
    contract.yourCargo.length > 0 &&
    (contract.state === 'EXPIRED' || contract.yourRole === 'NONE');
  const blueKerchief = contract.instanceId === 'ci.m1.stretcher-and-sword.01';
  const separateReturn = separateLukaHandover(contract);
  const unpaidReturn =
    separateReturn || (contract.yourRole === 'NONE' && contract.yourCustody.length > 0);
  const roadside = contract.instanceId === 'ci.m1.man-by-road.01';
  const exiledReturn = roadside && props.herbalistExiled && contract.state === 'ACTIVE';
  if (exiledReturn && contract.yourRole === 'NONE' && !unpaidReturn) return null;
  const recorded = hasCompanyRecord(contract);
  if (!archived && !recorded && !atIssuer && !returning && !unpaidReturn) {
    return (
      <ContractLead
        instanceId={contract.instanceId}
        siteId={contract.issuerLocation.siteId}
        title={title ?? contract.instanceId}
        issuer={issuer}
        rewardQ={contract.canAccept ? contract.rewardQ : undefined}
        detail={
          contract.canAccept &&
          contract.deadlineTicks &&
          `Срок — ${deadlineDays(contract.deadlineTicks)}`
        }
        canVisit={props.canVisit}
        onVisitIssuer={props.onVisitIssuer}
      >
        {contract.canAccept && <RenownRaise raiseQ={contract.renownRaiseQ} />}
        {contract.orderLimitReached && <p className="contract-message">{limitText}</p>}
        {contract.servesOtherSide && <p className="contract-message">{OTHER_SIDE_TEXT}</p>}
        {contract.issuerRefusedOffer ? (
          <p className="contract-message">{lookup('journey.offer.refused')}</p>
        ) : (
          contract.state === 'ACTIVE' && (
            <p className="contract-message">
              {lookup('journey.offer.taken')}
              {contract.canHelp && ' Можно предложить помощь.'}
            </p>
          )
        )}
        {props.notice}
      </ContractLead>
    );
  }
  const selectedOffer =
    props.visit?.instanceId === contract.instanceId && contract.yourRole === 'NONE';
  const emptyWatch = contract.instanceId === 'ci.m1.empty-watch-record.01';
  const foulWell = contract.instanceId === 'ci.m1.foul-well.01';
  const receipt = contract.instanceId === 'ci.m1.two-receipts.01';
  const reportTrip = !atIssuer && (foulWell || receipt);
  const herbs = contract.instanceId === 'ci.m1.missing-herbs.01';
  const hasLead = (step: OrdinaryContractDto['steps'][number]) =>
    step.blocker === null || step.blocker === 'WRONG_PLACE';
  const rest = roadside
    ? contract.steps.find((step) => step.stepId === 'continue-after-rest')
    : undefined;
  const transportChoice =
    roadside &&
    contract.steps.some(
      (step) => step.stepId === 'walk-with-stops' && !step.doneByYou && hasLead(step),
    );
  const foundTravellers =
    blueKerchief && contract.steps.some((step) => step.stepId === 'search-road' && step.doneByYou);
  const courierContract =
    escort !== undefined || contract.steps.some((step) => step.stepId === 'collect-parcel');
  const sack = contract.instanceId === 'ci.m1.dragged-sack.01';
  const searchOver =
    sack &&
    (contract.yourCargo.length > 0 ||
      contract.state === 'COMPLETED' ||
      contract.state === 'EXPIRED');
  const hideOffer =
    archived ||
    returning ||
    searchOver ||
    unpaidReturn ||
    (blueKerchief && contract.state === 'COMPLETED' && !foundTravellers);
  const flourChoice =
    sack &&
    contract.state === 'ACTIVE' &&
    ['leave-flour', 'return-full-sack'].every((id) =>
      contract.steps.some((step) => step.stepId === id && !step.doneByYou && hasLead(step)),
    );
  const isChoice = (step: OrdinaryContractDto['steps'][number]) => {
    if (transportChoice)
      return step.stepId === 'walk-with-stops' || step.stepId === 'fetch-stretcher';
    if (flourChoice) return step.stepId === 'leave-flour' || step.stepId === 'return-full-sack';
    if (blueKerchief) return step.stepId === 'carry-both' || step.stepId === 'take-only-nastya';
    return (emptyWatch || foulWell || receipt) && step.completes;
  };
  const hideFutureSteps =
    blueKerchief || emptyWatch || sack || foulWell || roadside || herbs || receipt;
  const mill = contract.instanceId === 'ci.m1.mill-worker.01';
  const release = mill ? contract.steps.find((step) => step.stepId === 'release') : undefined;
  const released = release?.doneByYou || release?.blocker === 'ALREADY_DONE';
  const objectives = contract.steps.filter((step) => {
    if (step.doneByYou) return true;
    if (archived) return false;
    if (separateReturn) return step.stepId === 'deliver-luka' && hasLead(step);
    if (
      roadside &&
      step.completes &&
      step.blocker === 'WRONG_PLACE' &&
      (step.venue === 'OUTDOORS') !== Boolean(props.herbalistExiled)
    )
      return false;
    if (
      (step === rest || (herbs && step.stepId === 'inspect-green')) &&
      step.blocker === 'CONDITION_NOT_MET'
    )
      return true;
    if (mill) {
      if (step.blocker === 'MISSING_EVIDENCE') return false;
      if (step.stepId === 'inspect-yard-at-night' && (released || release?.blocker === null))
        return false;
    }
    if (unpaidReturn)
      return hasLead(step) || (step.action === 'REST' && step.blocker === 'CONDITION_NOT_MET');
    if (
      blueKerchief &&
      step.stepId === 'inspect-luka-at-camp' &&
      step.blocker === 'CONDITION_NOT_MET'
    )
      return true;
    return !isChoice(step) && (!hideFutureSteps || hasLead(step));
  });
  const choices =
    !archived && contract.state === 'ACTIVE'
      ? contract.steps.filter((step) => isChoice(step) && !step.doneByYou && hasLead(step))
      : [];
  const carryingFlour =
    sack && !archived && contract.state === 'ACTIVE' && contract.yourCargo.length > 0;
  const groupFindings =
    carryingFlour && (!props.canVisit || props.currentSiteId !== 'kamenny-brod');
  const findings = groupFindings ? objectives.filter((step) => step.doneByYou) : [];
  const nextSteps = groupFindings ? objectives.filter((step) => !step.doneByYou) : objectives;
  const unpaid =
    returning || unpaidReturn || exiledReturn || contract.terminalPayout === 'NO_PAYOUT';
  return (
    <article
      id={contractCardId(contract.instanceId)}
      tabIndex={-1}
      aria-label={title}
      className="contract-card"
    >
      <header>
        <h4>{title ?? contract.instanceId}</h4>
        <span className="contract-reward">{unpaid ? 'Без оплаты' : price}</span>
      </header>
      <p className="contract-issuer">
        {issuer}, {siteName(contract.issuerLocation.siteId)}
        {contract.yourRole === 'OWNER' && ` · ${lookup('journey.offer.owner')}`}
        {contract.yourRole === 'HELPER' && ` · ${lookup('journey.offer.helper')}`}
        {contract.state === 'COMPLETED' &&
          (contract.terminalPayout === 'NO_PAYOUT'
            ? ' · выполнен, платы не было'
            : contract.completedByYou
              ? ' · выполнен, плату получили вы'
              : ' · выполнен')}
        {contract.state === 'EXPIRED' &&
          (escort?.people.every(({ lost }) => lost)
            ? ' · никто не дошёл, платы не будет'
            : ' · срок вышел, платы не будет')}
      </p>
      {!unpaid && !someLost && <RenownRaise raiseQ={contract.renownRaiseQ} />}
      {!archived &&
        contract.deadlineTicks &&
        !returning &&
        (contract.state === 'OFFERED' || contract.state === 'ACTIVE') && (
          <p className="state-note">
            {deadlineText(
              contract.deadlineTicks,
              contract.state === 'ACTIVE' && contract.yourRole !== 'NONE'
                ? contract.deadlineAtTick
                : undefined,
              props.campaignClock,
            )}
          </p>
        )}
      {!archived &&
        (contract.canAccept || contract.yourCargo.length > 0) &&
        contract.steps.some(({ stepId }) => stepId === 'collect-parcel') && (
          <p className="state-note">{PARCEL_RISK_TEXT}</p>
        )}
      {!archived && escort && (contract.canAccept || contract.yourCustody.length > 0) && (
        <p className="state-note">{ESCORT_RISK_TEXT}</p>
      )}
      {!archived &&
        escort?.ambushAdvice &&
        (contract.canAccept ||
          (contract.yourRole === 'OWNER' &&
            contract.steps.some(
              ({ stepId, doneByYou }) => stepId === 'gather-people' && !doneByYou,
            ))) && (
          <p className="contract-message">
            В пути на них нападут. {bandAdviceText(escort.ambushAdvice)}
          </p>
        )}
      {!archived &&
        !blueKerchief &&
        !roadside &&
        contract.yourRole === 'NONE' &&
        contract.template === 'RESCUE' &&
        contract.steps.some(
          (step) => step.action === 'DELIVER' && step.completes && step.blocker === null,
        ) && (
          <p className="state-note">
            Верните человека заказчику; за этот возврат платить не будут.
          </p>
        )}
      {foundTravellers && contract.terminalPayout === 'NO_PAYOUT' && (
        <p className="contract-result">Настя дома. Кондрат ничего не заплатил.</p>
      )}
      {roadside && contract.completedByYou && (
        <p className="contract-result contract-brief">
          {lookup('contract.ci.m1.man-by-road.01.paid')}
        </p>
      )}
      {exiledReturn && (
        <p className="state-note">
          Агафью выслали. Доведите раненого до площади в Березняке. Платы не будет.
        </p>
      )}
      {roadside && unpaidReturn && !exiledReturn && (
        <p className="state-note">
          Вы отказались от поручения. Доведите Сидора до Агафьи без оплаты.
        </p>
      )}
      {contract.terminalFindingTextKey && (
        <p className="contract-result">{lookup(contract.terminalFindingTextKey)}</p>
      )}
      {!archived && separateReturn && (
        <p className="state-note">Отнесите Луку к костру в Северном Дворе. За это не заплатят.</p>
      )}
      {!archived && unpaidReturn && !separateReturn && blueKerchief && (
        <p className="state-note">Вы отказались от поручения. Теперь за спасение не заплатят.</p>
      )}
      {hideOffer ? null : (roadside || foulWell || herbs || receipt) && recorded ? (
        <details className="contract-conversation">
          <summary>
            {receipt
              ? 'Разговор с Тихоном'
              : foulWell
                ? 'Разговор с отцом Никоном'
                : 'Разговор с Агафьей'}
          </summary>
          <p className="contract-brief">{brief}</p>
        </details>
      ) : foundTravellers ? (
        <details className="contract-conversation">
          <summary>Разговор с Пелагеей и Кондратом</summary>
          <p className="contract-brief">{brief}</p>
        </details>
      ) : courierContract && atIssuer && contract.canAccept ? (
        <>
          <p className="contract-brief">{brief}</p>
          <p>{terms}</p>
          {isRepeatOrder(contract.instanceId) && (
            <p className="state-note">{orderWaits(contract.instanceId)}</p>
          )}
        </>
      ) : atIssuer ? (
        <>
          {contract.issuerRefusedOffer && (
            <p className="contract-message" role="status">
              {lookup('journey.offer.refused')}
            </p>
          )}
          <details
            className="contract-conversation"
            open={selectedOffer || roadside || foulWell || receipt || contract.yourRole !== 'NONE'}
          >
            <summary>{lookup('journey.offer.story')}</summary>
            {scene ? (
              scene.split('\n').map((line) => (
                <p key={line} className="contract-brief">
                  {line}
                </p>
              ))
            ) : (
              <p className="contract-brief">{brief}</p>
            )}
            {contract.materialOffer && (
              <p>
                Комплект для спуска: фонарь, верёвка и подпорки. Цена —{' '}
                {formatCrowns(contract.materialOffer.priceQ)} кр.; в запасе —{' '}
                {contract.materialOffer.stock}.
              </p>
            )}
          </details>
          <details className="contract-conversation" open={selectedOffer}>
            <summary>{lookup('journey.offer.terms')}</summary>
            {blueKerchief ? (
              <p>
                Верните Настю Пелагее. Кондрат заплатит {formatCrowns(contract.rewardQ)} кр. и
                запишет их Пелагее в долг.
              </p>
            ) : emptyWatch ? (
              <p>
                Евсей даст {formatCrowns(contract.rewardQ)} кр. за мешок с городским клеймом. Одних
                слов ему мало.
              </p>
            ) : foulWell ? (
              <p>Никон заплатит {formatCrowns(contract.rewardQ)} кр., если вы обвините травницу.</p>
            ) : roadside ? (
              <p>Доведите раненого до Агафьи. Он сам заплатит вам {price}.</p>
            ) : (
              <>
                <p>
                  {terms ??
                    (contract.template === 'RESCUE'
                      ? 'Верните живого человека заказчику. Победа в бою сама по себе не завершает спасение.'
                      : 'Соберите сведения и лично доложите заказчику. Принятые условия и награда фиксированы.')}
                </p>
                {!courierContract && (
                  <p>{lookup('journey.offer.payment').replace('{price}', price)}</p>
                )}
              </>
            )}
          </details>
        </>
      ) : (
        <p className="contract-brief">{brief}</p>
      )}
      {props.notice}
      {atIssuer &&
        contract.yourRole === 'NONE' &&
        contract.state === 'ACTIVE' &&
        !unpaidReturn &&
        !contract.canAccept && <p className="state-note">{lookup('journey.offer.taken')}</p>}
      {atIssuer && contract.orderLimitReached && <p className="state-note">{limitText}</p>}
      {atIssuer && contract.servesOtherSide && <p className="state-note">{OTHER_SIDE_TEXT}</p>}
      {atIssuer && (contract.canAccept || contract.canHelp) && (
        <button
          type="button"
          className="primary-action button-action"
          disabled={props.busy}
          onClick={() => props.onCommand(contract.canAccept ? 'ACCEPT' : 'HELP', null)}
        >
          {lookup(contract.canAccept ? 'journey.offer.accept' : 'journey.offer.help')}
        </button>
      )}
      {!returning && (recorded || contract.yourCustody.length > 0) && (
        <>
          {findings.length > 0 && (
            <details className="contract-conversation">
              <summary>Как нашли мешок</summary>
              <ol className="contract-steps">
                {findings.map((step) => (
                  <ContractStep key={step.stepId} {...props} step={step} />
                ))}
              </ol>
            </details>
          )}
          {nextSteps.length > 0 && (
            <ol
              className={mill ? 'contract-steps mill-steps' : 'contract-steps'}
              start={findings.length ? findings.length + 1 : undefined}
            >
              {nextSteps.map((step) => (
                <ContractStep key={step.stepId} {...props} step={step} />
              ))}
            </ol>
          )}
          {!archived &&
            mill &&
            contract.state === 'ACTIVE' &&
            !released &&
            release?.blocker !== null && <MillLeads {...props} />}
          {choices.length > 0 && (
            <section
              className={blueKerchief ? 'contract-choices rescue-choices' : 'contract-choices'}
              aria-label="Выбор"
            >
              <h5>
                {receipt
                  ? atIssuer
                    ? 'Кому рассказать об Обухе?'
                    : 'Вернуться к Тихону'
                  : foulWell && !atIssuer
                    ? 'Что сказать Никону?'
                    : 'Как поступить?'}
              </h5>
              {transportChoice ? (
                <p>
                  {rest?.restDurationTicks && props.campaignClock
                    ? `Пешком придётся сделать привал на ${formatTickDuration(Number(rest.restDurationTicks), props.campaignClock.msPerTick)}. `
                    : 'Пешком придётся сделать привал. '}
                  За носилками надо сходить в Березняк и вернуться к Сидору.
                </p>
              ) : receipt ? (
                atIssuer && (
                  <p>
                    Тихон заплатит {price} в любом случае. Сборщик по-прежнему требует шесть мешков.
                  </p>
                )
              ) : flourChoice ? (
                <p>Если поделитесь, в амбаре недосчитаются двух шапок муки.</p>
              ) : blueKerchief ? (
                <p>
                  За возвращение Насти Кондрат даст {price} и запишет их Пелагее в долг. Если несёте
                  обоих, расчёт после возвращения Луки.
                  {props.rations !== undefined && ` В обозе ${formatRations(props.rations)}.`}
                </p>
              ) : foulWell ? (
                <p>
                  Если обвините Агафью, Никон заплатит {formatCrowns(contract.rewardQ)} кр.{' '}
                  {choices.length > 1
                    ? 'За рассказ про овраг выплаты не будет.'
                    : contract.steps.some(
                          (step) => step.stepId === 'search-ravine' && step.doneByYou,
                        )
                      ? 'О могилах можно расспросить Фрола Звонаря в Березняке.'
                      : props.currentSiteId === 'bereznyak'
                        ? 'Можно сперва осмотреть овраг.'
                        : 'Можно вернуться в Березняк и осмотреть овраг.'}
                </p>
              ) : (
                <p>
                  За мешок с клеймом Евсей заплатит {formatCrowns(contract.rewardQ)} кр. Если
                  бросить мешок в реку, поручение завершится без выплаты.
                </p>
              )}
              {reportTrip ? (
                <ul className="contract-steps">
                  <ContractStep
                    {...props}
                    step={choices[0]!}
                    travelLabel={
                      receipt ? 'Отнести расписку в дом старейшины' : 'Дать ответ в часовне'
                    }
                  />
                </ul>
              ) : (
                <ul className="contract-steps">
                  {choices.map((step) => (
                    <ContractStep key={step.stepId} {...props} step={step} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
      {!archived &&
        blueKerchief &&
        contract.steps.some(
          ({ stepId, doneByYou }) => stepId === 'inspect-luka-at-camp' && doneByYou,
        ) &&
        props.campRecruitment}
      {!archived && contract.canWithdraw && (
        <button
          type="button"
          className="quiet-action"
          disabled={props.busy}
          onClick={() => props.onCommand('WITHDRAW', null)}
        >
          {lookup('journey.offer.withdraw')}
        </button>
      )}
      {!archived &&
        !exiledReturn &&
        !escort &&
        contract.canWithdraw &&
        contract.yourCustody.length > 0 && (
          <p className="contract-custody">После отказа придётся довести спасённых без оплаты.</p>
        )}
      {contract.canReturnCargo && atIssuer && (
        <button
          type="button"
          className="quiet-action"
          disabled={props.busy}
          onClick={() => props.onCommand('STEP', 'return-cargo-after-withdrawal')}
        >
          {stepText(contract.instanceId, 'return-cargo-after-withdrawal')}
        </button>
      )}
      {escort && contract.yourRole === 'OWNER' && <EscortedPeople contract={contract} />}
      {!escort && contract.yourCustody.length > 0 && (
        <p className="contract-custody">
          С отрядом: {contract.yourCustody.map(personName).join(', ')}
        </p>
      )}
      {contract.yourCargo.length > 0 && (
        <p className="contract-custody">
          С отрядом:{' '}
          {contract.yourCargo
            .map((cargoId) => lookup(`contract.${contract.instanceId}.cargo.${cargoId}`) ?? 'груз')
            .join(', ')}
        </p>
      )}
      {!archived && returning && <CargoReturnGuide {...props} />}
    </article>
  );
}

function MillLeads(props: ConversationProps) {
  const { contract, currentSiteId, objectiveTravel } = props;
  const observed = (id: string) =>
    contract.steps.some((step) => step.stepId === id && step.doneByYou);
  const asked = observed('ask-keeper');
  if (!observed('inspect-yard-at-night') && !(asked && observed('inspect-yard'))) {
    return asked &&
      objectiveTravel?.mapEdition === 'porechye-atlas-lab-v1' &&
      !objectiveTravel.sites.has('staraya-melnitsa') ? (
      <p className="contract-finding">{lookup('contract.ci.m1.mill-worker.01.directions')}</p>
    ) : null;
  }
  if (props.millHuntInJournal)
    return (
      <button
        type="button"
        className="action"
        onClick={() => props.onJournal('ci.m1.mill-beast.01')}
      >
        {lookup('contract.ci.m1.mill-beast.01.title')} →
      </button>
    );
  const village = 'tikhaya-gat';
  return (
    <div className="contract-choices">
      <p>{lookup('contract.ci.m1.mill-worker.01.hunt')}</p>
      {currentSiteId === village ? (
        <button
          type="button"
          className="action"
          disabled={!props.canVisit}
          onClick={() => props.onVisitIssuer(village, 'inn', 'ci.m1.mill-beast.01')}
        >
          {lookup('contract.ci.m1.mill-worker.01.to-inn')}
        </button>
      ) : (
        asked && (
          <ContractTravel
            travel={objectiveTravel}
            className="action"
            disabled={props.busy}
            siteId={village}
          >
            {lookup('contract.ci.m1.mill-worker.01.to-village')}
          </ContractTravel>
        )
      )}
    </div>
  );
}

function CargoReturnGuide(props: ConversationProps) {
  const { contract, currentSiteId, objectiveTravel } = props;
  const { siteId } = contract.issuerLocation;
  const building = issuerBuilding(contract.instanceId);
  return (
    <div className="contract-custody">
      <p>{lookup(`contract.${contract.instanceId}.cargo-return-hint`)}</p>
      {currentSiteId === siteId && building && props.visit?.building !== building && (
        <button
          type="button"
          className="quiet-action"
          disabled={!props.canVisit}
          onClick={() => props.onVisitIssuer(siteId, building, contract.instanceId)}
        >
          Вернуться · {issuerVenue(contract.instanceId)} →
        </button>
      )}
      {currentSiteId !== siteId && (
        <ContractTravel
          travel={objectiveTravel}
          className="quiet-action"
          disabled={props.busy}
          siteId={siteId}
        >
          Выступить · {siteName(siteId)} →
        </ContractTravel>
      )}
    </div>
  );
}

function ContractStep(
  props: ConversationProps & {
    readonly step: OrdinaryContractDto['steps'][number];
    readonly travelLabel?: string;
  },
) {
  const { contract, step } = props;
  const showSack =
    step.stepId === 'ask-prokop' &&
    contract.steps
      .slice(0, contract.steps.indexOf(step))
      .some((s) => s.stepId === 'inspect-sack' && s.doneByYou);
  const label = stepText(contract.instanceId, showSack ? 'show-sack' : step.stepId);
  const finding = step.findingTextKey
    ? lookup(step.findingTextKey)
    : findingText(contract.instanceId, step.stepId);
  const heading = <span>{props.travelLabel ?? label ?? step.stepId}</span>;
  if (step.doneByYou)
    return (
      <li className="contract-step-done">
        {heading}
        {finding && <span className="contract-finding">{finding}</span>}
      </li>
    );
  if (contract.state === 'COMPLETED' && step.blocker === 'CONDITION_NOT_MET')
    return <li>{conditionText(contract.instanceId, step.stepId) ?? heading}</li>;
  const followUp =
    contract.state === 'COMPLETED' &&
    (step.blocker === null ||
      (step.blocker === 'WRONG_PLACE' &&
        (step.stepId === 'inspect-return-road' || step.stepId === 'deliver-luka')));
  if (contract.state !== 'ACTIVE' && !followUp) return <li>{heading}</li>;
  const { visit } = props;
  const { objectiveTravel } = props;
  if (step.terrainTarget && step.blocker === 'WRONG_PLACE') {
    const target = step.terrainTarget;
    const travel = objectiveTravel?.mapEdition === target.mapEdition ? objectiveTravel : undefined;
    return (
      <li>
        {heading}
        {travel?.terrainDestination?.instanceId === contract.instanceId ? (
          <span className="contract-enroute">{travel.terrainDestination.progress}</span>
        ) : travel?.startTerrain ? (
          <button
            type="button"
            className="gear-action contract-travel"
            disabled={props.busy}
            onClick={() => travel.startTerrain?.(target.xFp, target.zFp)}
          >
            К отметке на дороге →
          </button>
        ) : (
          <span className="contract-blocker">Ищите отметку на дороге у Березняка.</span>
        )}
      </li>
    );
  }
  if (step.restUntilTick && step.blocker === 'CONDITION_NOT_MET' && props.campaignClock) {
    const remaining = Number(step.restUntilTick) - props.campaignClock.tick;
    return (
      <li>
        {heading}
        <span className="contract-enroute" role="status">
          {remaining > 0
            ? `Сидор отдыхает. Осталось около ${formatTickDuration(remaining, props.campaignClock.msPerTick)}.`
            : 'Проверяем, готов ли Сидор идти…'}
        </span>
      </li>
    );
  }
  const askForDirections =
    contract.instanceId === 'ci.m1.mill-worker.01' &&
    step.stepId === 'inspect-yard' &&
    step.blocker === 'WRONG_PLACE' &&
    objectiveTravel?.mapEdition === 'porechye-atlas-lab-v1' &&
    !objectiveTravel.sites.has(step.location.siteId) &&
    contract.steps.some(
      (lead) =>
        lead.stepId === 'ask-keeper' &&
        !lead.doneByYou &&
        (lead.blocker === null || lead.blocker === 'WRONG_PLACE'),
    );
  const blocker = askForDirections
    ? lookup('contract.ci.m1.mill-worker.01.ask-directions')
    : stepBlockerText(contract, step);
  if (
    step.stepId === 'inspect-yard-at-night' &&
    step.blocker === 'WRONG_PLACE' &&
    contract.steps.some(
      (other) =>
        other !== step &&
        !other.doneByYou &&
        other.location.siteId === step.location.siteId &&
        other.blocker === 'WRONG_PLACE',
    )
  )
    return <li>{heading}</li>;
  if (
    step.blocker === 'WRONG_PLACE' &&
    step.location.siteId !== props.currentSiteId &&
    objectiveTravel?.sites.has(step.location.siteId)
  )
    return (
      <li>
        {heading}
        <ContractTravel
          travel={objectiveTravel}
          className="gear-action contract-travel"
          disabled={props.busy}
          siteId={step.location.siteId}
        >
          Выступить · {siteName(step.location.siteId)} →
        </ContractTravel>
      </li>
    );
  if (blocker)
    return (
      <li>
        {heading}
        <span className="contract-blocker">{blocker}</span>
      </li>
    );
  const venue = ordinaryStepVenue(contract.instanceId, step);
  const building = venue === 'OUTDOORS' ? undefined : venue;
  const atStepVenue = building
    ? visit?.siteId === step.location.siteId && visit.building === building
    : visit === null || (venue === undefined && oldMillVisit(visit, step.location.siteId));
  const alternativeEnding =
    step.completes &&
    contract.steps.some((candidate) => candidate.completes && candidate.stepId !== step.stepId);
  const authoredAction = lookup(`contract.${contract.instanceId}.action.${step.stepId}`);
  if (atStepVenue) {
    const unpaidRescue =
      step.completes &&
      contract.yourRole === 'NONE' &&
      contract.template === 'RESCUE' &&
      step.action === 'DELIVER';
    const choiceCost = lookup(`contract.${contract.instanceId}.cost.${step.stepId}`);
    const costId = choiceCost ? `cost-${contract.instanceId}-${step.stepId}` : undefined;
    const action =
      unpaidRescue &&
      contract.instanceId !== 'ci.m1.stretcher-and-sword.01' &&
      contract.instanceId !== 'ci.m1.man-by-road.01'
        ? 'Отвести человека заказчику без выплаты'
        : (authoredAction ??
          (step.completes && !alternativeEnding && venue !== 'OUTDOORS'
            ? 'Передать результат заказчику'
            : (label ?? 'Продолжить')));
    return (
      <li>
        {action !== label && heading}
        <button
          type="button"
          className="gear-action"
          disabled={props.busy}
          aria-describedby={costId}
          onClick={() => props.onCommand('STEP', step.stepId)}
        >
          {action}
        </button>
        {choiceCost && (
          <span className="contract-choice-cost" id={costId}>
            {choiceCost}
          </span>
        )}
      </li>
    );
  }
  if (building && step.location.siteId === props.currentSiteId)
    return (
      <li>
        {heading}
        <button
          type="button"
          className="quiet-action"
          disabled={!props.canVisit}
          onClick={() => props.onVisitIssuer(step.location.siteId, building, contract.instanceId)}
        >
          Встретиться · {meetingVenue(building)} →
        </button>
      </li>
    );
  if (!building)
    return (
      <li>
        {heading}
        <button
          type="button"
          className="quiet-action"
          onClick={() => props.onJournal(contract.instanceId)}
        >
          Выйти на площадь и продолжить →
        </button>
      </li>
    );
  return (
    <li>
      {heading}
      <span className="contract-blocker">Заказчик ждёт {siteIn(step.location.siteId)}.</span>
    </li>
  );
}
