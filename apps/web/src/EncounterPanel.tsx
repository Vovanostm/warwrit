import { useEffect, useRef, useState, type ReactNode } from 'react';
import { lookup } from './i18n/index.js';

import type {
  EncounterCommandDto,
  EncounterControlGrantDto,
  EncounterPublicProjectionDto,
} from '@warwrit/protocol';
import type { CombatLabAction, CombatLabHex, CompanyFighterAppearanceDto } from '@warwrit/protocol';

import {
  startEncounterConnection,
  type EncounterCommandSender,
  type EncounterConnectionStatus,
  type EncounterScope,
} from './encounter/connection.js';
import { BattleView } from './combat-lab/BattleView.js';
import { isRoadBattle, toEncounterBattlePresentation } from './encounter/battle-presentation.js';
import { EncounterCommandDesk, primaryCommands } from './encounter/EncounterCommandDesk.js';
import { EncounterLiveLane } from './encounter/EncounterLiveLane.js';
import { FirstOrderGuide, useFirstOrderGuide } from './encounter/FirstOrderGuide.js';
import { attackApproach, inspectEncounterUnit } from './encounter/selection.js';
import { encounterUnitLabel } from './encounter/unit-label.js';
import { LeadershipChoice } from './encounter/LeadershipChoice.js';
import {
  createEncounterCommand,
  postEncounterCommand,
  prepareEncounterCommandAttempt,
  settleEncounterCommandAttempt,
} from './encounter/command-attempt.js';
import {
  browserEncounterCommandAttemptStorage,
  readEncounterCommandAttempt,
  type EncounterCommandAttempt,
} from './encounter/command-attempt-storage.js';
import {
  canIssueEncounterIntent,
  encounterConditionAllows,
  retainedSelection,
} from './renderer/projection.js';

interface EncounterPanelState {
  readonly scopeKey?: string;
  readonly status: EncounterConnectionStatus;
  readonly projection?: EncounterPublicProjectionDto;
  readonly grant?: EncounterControlGrantDto;
  readonly commandSender?: EncounterCommandSender;
  readonly pendingCommand?: EncounterCommandDto;
  readonly commandPending?: boolean;
  readonly commandStorageBlocked?: boolean;
  readonly resumePending?: boolean;
  readonly message?: string;
}

const initialState: EncounterPanelState = { status: 'discovering' };
const CUT_OFF: ReadonlySet<EncounterConnectionStatus> = new Set([
  'reconnecting',
  'failed',
  'lost-access',
]);

const statusLabels: Record<EncounterConnectionStatus, string> = {
  discovering: 'Проверяем активный бой',
  'no-active': 'Активного боя нет',
  connecting: 'Подключаем общую сводку боя',
  connected: 'Сводка боя синхронизирована',
  reconnecting: 'Связь прервана · восстанавливаем подключение',
  'lost-access': 'Доступ к бою не подтверждён',
  failed: 'Не удалось восстановить бой',
};

function healthLabel(unit: EncounterPublicProjectionDto['units'][number]): string {
  return unit.maximumHealth === undefined
    ? `Здоровье ${unit.health} · максимум неизвестен`
    : `Здоровье ${unit.health}/${unit.maximumHealth}`;
}

export function EncounterPanel(props: {
  readonly idleContent?: ReactNode;
  readonly knownFounderId?: string | undefined;
  readonly unitSexes?: Readonly<Record<string, string>>;
  readonly unitAppearances?: Readonly<Record<string, CompanyFighterAppearanceDto>>;
  readonly unitNames?: Readonly<Record<string, string>>;
  readonly scope: EncounterScope;
  readonly onUnauthorized: () => void;
  readonly onTerminal?: () => void;
  readonly onReturn?: (huntEncounterId?: string) => void;
  /** Can the player command the running battle, or has the page lost it? */
  readonly onLink?: (linked: boolean) => void;
}) {
  const [state, setState] = useState<EncounterPanelState>(initialState);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [inspectedHex, setInspectedHex] = useState<CombatLabHex | null>(null);
  const [connectionGeneration, setConnectionGeneration] = useState(0);
  const [clearedEncounter, setClearedEncounter] = useState<string | null>(null);
  const firstOrderGuide = useFirstOrderGuide(props.scope);
  const projectionRef = useRef<EncounterPublicProjectionDto | undefined>(undefined);
  const grantRef = useRef<EncounterControlGrantDto | undefined>(undefined);
  const commandSenderRef = useRef<EncounterCommandSender | undefined>(undefined);
  const pendingCommandRef = useRef<EncounterCommandDto | undefined>(undefined);
  const pendingAttemptRef = useRef<EncounterCommandAttempt | undefined>(undefined);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const commandSending = useRef(false);
  const commandGeneration = useRef(0);
  const selectedRef = useRef<string | null>(null);
  const unauthorizedRef = useRef(props.onUnauthorized);
  const notifiedTerminalEncounter = useRef<string | undefined>(undefined);
  unauthorizedRef.current = props.onUnauthorized;

  useEffect(() => {
    const generation = ++commandGeneration.current;
    const scopeKey = `${props.scope.accountId}:${props.scope.companyId}`;
    pendingCommandRef.current = undefined;
    pendingAttemptRef.current = undefined;
    commandSending.current = false;
    const updateSelection = (next: string | null) => {
      selectedRef.current = next;
      setSelectedUnitId(next);
    };
    setClearedEncounter(null);
    setState({ ...initialState, scopeKey });
    projectionRef.current = undefined;
    grantRef.current = undefined;
    updateSelection(null);

    const stopConnection = startEncounterConnection({
      scope: props.scope,
      observer: {
        onStatus(status) {
          if (generation !== commandGeneration.current) return;
          if (status !== 'connected') {
            grantRef.current = undefined;
            commandSenderRef.current = undefined;
            updateSelection(null);
          }
          setState((current) => ({ ...current, scopeKey, status }));
        },
        onProjection(projection) {
          if (generation !== commandGeneration.current) return;
          projectionRef.current = projection;
          if (!projection) {
            grantRef.current = undefined;
            updateSelection(null);
            setState({ scopeKey, status: 'failed' });
            return;
          }
          const nextSelection = retainedSelection(
            selectedRef.current,
            projection,
            grantRef.current,
          );
          updateSelection(nextSelection);
          const storage = browserEncounterCommandAttemptStorage();
          const storedAttempt = storage
            ? readEncounterCommandAttempt(storage, props.scope, projection.encounterId)
            : { kind: 'UNAVAILABLE' as const };
          if (storedAttempt.kind === 'FOUND') {
            pendingAttemptRef.current = storedAttempt.attempt;
            pendingCommandRef.current = storedAttempt.attempt.command;
          } else {
            pendingAttemptRef.current = undefined;
            pendingCommandRef.current = undefined;
          }
          setState((current) => {
            const { message: _message, pendingCommand: _pending, ...rest } = current;
            return {
              ...rest,
              scopeKey,
              projection,
              ...(storedAttempt.kind === 'FOUND'
                ? { pendingCommand: storedAttempt.attempt.command }
                : {}),
              ...(storedAttempt.kind === 'INVALID' || storedAttempt.kind === 'UNAVAILABLE'
                ? {
                    commandStorageBlocked: true,
                    message:
                      'Не удалось восстановить команду боя; новые команды временно недоступны.',
                  }
                : { commandStorageBlocked: false }),
            };
          });
        },
        onControlGrant(grant) {
          if (generation !== commandGeneration.current) return;
          grantRef.current = grant;
          const projection = projectionRef.current;
          updateSelection(
            projection ? retainedSelection(selectedRef.current, projection, grant) : null,
          );
          setState((current) => {
            const { grant: _previousGrant, ...rest } = current;
            return grant === undefined ? { ...rest, scopeKey } : { ...rest, scopeKey, grant };
          });
        },
        onCommandSender(sender) {
          if (generation !== commandGeneration.current) return;
          commandSenderRef.current = sender;
          setState((current) => {
            const { commandSender: _previousSender, ...rest } = current;
            return sender ? { ...rest, scopeKey, commandSender: sender } : { ...rest, scopeKey };
          });
        },
        onUnauthorized() {
          if (generation !== commandGeneration.current) return;
          unauthorizedRef.current();
        },
        onError(message) {
          if (generation !== commandGeneration.current) return;
          setState((current) => ({ ...current, scopeKey, message }));
        },
      },
    });
    return () => {
      if (commandGeneration.current === generation) commandGeneration.current += 1;
      commandSending.current = false;
      stopConnection();
    };
  }, [props.scope.accountId, props.scope.companyId, connectionGeneration]);

  useEffect(() => {
    const projection =
      state.scopeKey === `${props.scope.accountId}:${props.scope.companyId}`
        ? state.projection
        : undefined;
    if (
      projection?.status === 'resolved' &&
      notifiedTerminalEncounter.current !== projection.encounterId
    ) {
      notifiedTerminalEncounter.current = projection.encounterId;
      props.onTerminal?.();
    }
  }, [props.onTerminal, props.scope.accountId, props.scope.companyId, state]);

  const currentScopeKey = `${props.scope.accountId}:${props.scope.companyId}`;
  const scopedState = state.scopeKey === currentScopeKey ? state : undefined;
  const projection = scopedState?.projection;
  useEffect(() => {
    setInspectedUnitId(null);
    setInspectedHex(null);
  }, [projection?.encounterId, projection?.activationId]);
  const currentGrant =
    projection !== undefined &&
    scopedState?.grant !== undefined &&
    scopedState.grant.encounterId === projection.encounterId &&
    scopedState.grant.revision === projection.revision
      ? scopedState.grant
      : undefined;
  const conditionAllows = (intent: EncounterCommandDto['intent']['type']) =>
    encounterConditionAllows(
      currentGrant,
      projection?.activationId,
      projection?.actorUnitId,
      intent,
    );
  const selectable = new Set(currentGrant?.controllableUnitIds ?? []);
  const actorUnitId = projection?.actorUnitId ?? null;
  const canIssue =
    projection !== undefined &&
    canIssueEncounterIntent(projection, scopedState?.grant, selectedUnitId) &&
    scopedState?.status === 'connected' &&
    scopedState.commandSender !== undefined &&
    scopedState.commandPending !== true &&
    scopedState.pendingCommand === undefined &&
    scopedState.commandStorageBlocked !== true;
  const actorIsOurs =
    projection !== undefined &&
    actorUnitId !== null &&
    currentGrant?.controllableUnitIds.includes(actorUnitId) === true;
  // A new owned quote restores command selection even when the same fighter keeps the turn.
  useEffect(() => {
    if (actorIsOurs && actorUnitId !== null && selectedRef.current !== actorUnitId)
      updateUnitSelection(actorUnitId);
  }, [actorIsOurs, actorUnitId, currentGrant?.revision]);
  const actorUnit = projection?.units.find((unit) => unit.id === actorUnitId);
  const ourNames = props.unitNames ?? {};
  const presentation = projection
    ? toEncounterBattlePresentation(
        projection,
        currentGrant,
        (unit) => encounterUnitLabel(unit, ourNames),
        Object.keys(ourNames),
        props.unitSexes,
        props.knownFounderId,
        props.unitAppearances,
      )
    : undefined;
  const isFullscreen = presentation !== undefined;
  useEffect(() => {
    if (!isFullscreen) return;
    const root = document.documentElement;
    const body = document.body;
    const rootOverflow = root.style.overflow;
    const bodyOverflow = body.style.overflow;
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      root.style.overflow = rootOverflow;
      body.style.overflow = bodyOverflow;
    };
  }, [isFullscreen]);
  useEffect(() => {
    if (!isFullscreen && scopedState?.status === 'failed')
      retryButtonRef.current?.scrollIntoView?.({ block: 'center' });
  }, [isFullscreen, scopedState?.status]);

  // Without idle content the page exists only for a running battle.
  const fighting = useRef(props.idleContent === undefined);
  const { onLink } = props;
  const status = scopedState?.status;
  const outcome = scopedState?.projection?.status;
  useEffect(() => {
    if (outcome !== undefined) fighting.current = outcome === 'active';
    if (status === 'connected' || status === 'no-active') onLink?.(true);
    else if (fighting.current && status !== undefined && CUT_OFF.has(status)) onLink?.(false);
  }, [onLink, outcome, status]);

  const pendingCommand = scopedState?.pendingCommand;
  const canShowFirstOrderGuide =
    canIssue &&
    !actorUnit?.panicking &&
    scopedState?.message === undefined &&
    pendingCommand === undefined &&
    currentGrant?.selfAfk !== true;
  const waitingForOwnControl =
    projection?.status === 'active' &&
    actorUnitId !== null &&
    (actorIsOurs || Object.hasOwn(ourNames, actorUnitId)) &&
    pendingCommand === undefined &&
    (scopedState?.status === 'connecting' || scopedState?.status === 'reconnecting');
  const tactical =
    projection !== undefined &&
    projection.actorUnitId !== null &&
    !currentGrant?.selfAfk &&
    currentGrant?.tactical !== undefined &&
    currentGrant.tactical.activationId === projection.activationId &&
    currentGrant.tactical.actorId === actorUnitId
      ? currentGrant.tactical
      : undefined;
  const techniques = (conditionAllows('use-skill') && tactical?.techniques) || [];
  const brace = techniques.find(({ skillId }) => skillId === 'shield-brace');
  const movePreview = tactical?.moves.find(
    ({ to }) => to.q === inspectedHex?.q && to.r === inspectedHex?.r,
  );
  const attackPreview = tactical?.attacks.find((attack) => attack.targetId === inspectedUnitId);
  const attackCost = attackPreview ?? tactical?.ordinaryAttackCost;
  const attackTargets =
    actorUnit && projection
      ? projection.units.filter(
          (unit) =>
            unit.status === 'active' &&
            unit.sideId !== actorUnit.sideId &&
            (!tactical || tactical.attacks.some((attack) => attack.targetId === unit.id)),
        )
      : [];
  const blockedHexes = new Set((projection?.map?.blocked ?? []).map(({ q, r }) => `${q},${r}`));
  const occupiedHexes = new Set(
    projection?.units.filter((unit) => unit.status === 'active').map(({ q, r }) => `${q},${r}`) ??
      [],
  );
  const moveDestinations = tactical
    ? tactical.moves.map((move) => move.to)
    : (projection?.map?.hexes.filter(({ q, r }) => {
        const key = `${q},${r}`;
        return !blockedHexes.has(key) && !occupiedHexes.has(key);
      }) ?? []);
  const destination =
    moveDestinations.find(({ q, r }) => q === inspectedHex?.q && r === inspectedHex?.r) ?? null;
  const selectedTarget = attackTargets.find((unit) => unit.id === inspectedUnitId);
  const inspectedEnemy = projection?.units.find(
    (unit) =>
      unit.id === inspectedUnitId && unit.status === 'active' && unit.sideId !== actorUnit?.sideId,
  );
  const enemyView = presentation?.units.find(({ id }) => id === inspectedEnemy?.id);
  const selectHex = (hex: CombatLabHex) => {
    setInspectedUnitId(null);
    setInspectedHex(hex);
  };
  const retreatHexes = tactical?.retreatHexes ?? [];
  const canMove = conditionAllows('move');
  const afterBrace =
    canIssue &&
    canMove &&
    currentGrant?.actorActions &&
    actorUnit &&
    !actorUnit.panicking &&
    tactical &&
    brace?.targets.some(({ targetId }) => targetId === actorUnit.id)
      ? {
          actionPoints: tactical.actionPoints - brace.actionPointCost,
          stamina: tactical.stamina - brace.staminaCost,
        }
      : undefined;
  const approachHex =
    canIssue &&
    canMove &&
    conditionAllows('attack') &&
    actorUnit &&
    !actorUnit.panicking &&
    tactical &&
    inspectedEnemy &&
    !attackPreview
      ? attackApproach(tactical.moves, inspectedEnemy.id, actorUnit.health)
      : undefined;
  const available = {
    attack:
      Boolean(selectedTarget) && (!tactical || Boolean(attackPreview)) && conditionAllows('attack'),
    move: destination !== null && (!tactical || Boolean(movePreview)) && canMove,
    defend: conditionAllows('defend'),
    wait: conditionAllows('wait'),
    retreat:
      conditionAllows('retreat') &&
      retreatHexes.some(({ q, r }) => q === actorUnit?.q && r === actorUnit?.r),
  };
  const firstLegalAction = primaryCommands.find(({ intent }) => available[intent]);
  const onlyWait =
    firstLegalAction?.intent === 'wait' &&
    !available.retreat &&
    (!canMove || moveDestinations.length === 0) &&
    (!conditionAllows('attack') || attackTargets.length === 0);
  const guide =
    canShowFirstOrderGuide && firstLegalAction && firstOrderGuide.progress.status !== 'complete' ? (
      <FirstOrderGuide guide={firstOrderGuide} legalAction={firstLegalAction.label} />
    ) : null;
  const guideStep =
    guide !== null &&
    firstOrderGuide.progress.status === 'active' &&
    !firstOrderGuide.progress.hidden
      ? firstOrderGuide.progress.step
      : undefined;

  const leadershipChoice =
    projection?.status === 'resolved' ? (
      <LeadershipChoice encounterId={projection.encounterId} onClearance={setClearedEncounter} />
    ) : null;

  if (props.idleContent !== undefined) {
    if (!scopedState || scopedState.status === 'discovering') return null;
    if (scopedState.status === 'no-active') return props.idleContent;
  }

  const liveLane = isFullscreen ? (
    <EncounterLiveLane
      status={scopedState?.status ?? 'discovering'}
      statusLabel={statusLabels[scopedState?.status ?? 'discovering']}
      battleActive={projection?.status === 'active'}
      roadBattle={projection !== undefined && isRoadBattle(projection)}
      {...(scopedState?.message !== undefined ? { message: scopedState.message } : {})}
      {...(scopedState?.grant !== undefined ? { grant: scopedState.grant } : {})}
      resumePending={scopedState?.resumePending === true}
      commandPending={scopedState?.commandPending === true}
      retryAvailable={
        scopedState?.status === 'connected' && scopedState.commandSender !== undefined
      }
      {...(pendingCommand !== undefined ? { pendingCommand } : {})}
      onResume={() => void requestResume()}
      onRetry={(command) => void submitIntent(command)}
    />
  ) : undefined;

  return (
    <section
      className={`encounter-panel${presentation ? ' encounter-panel--fullscreen' : ''}`}
      aria-label="Активное сражение"
      onKeyDown={(event) => {
        if (isFullscreen && event.key === 'Escape') event.stopPropagation();
      }}
    >
      <div className="encounter-panel-heading">
        <div>
          <p className="eyebrow">Состояние компании</p>
          <h2>Сражение</h2>
        </div>
        <span
          className={`encounter-status encounter-status-${scopedState?.status ?? 'discovering'}`}
          role="status"
        >
          {statusLabels[scopedState?.status ?? 'discovering']}
        </span>
      </div>

      {!presentation && scopedState?.message && (
        <p className="encounter-message" role="status">
          {scopedState.message}
        </p>
      )}
      {!presentation && scopedState?.status === 'failed' && (
        <button
          ref={retryButtonRef}
          type="button"
          className="quiet-action"
          onClick={() => setConnectionGeneration((generation) => generation + 1)}
        >
          {lookup('journey.encounter.retry')}
        </button>
      )}
      {isFullscreen && projection?.status !== 'active' && liveLane}
      {scopedState?.status === 'no-active' && (
        <p className="encounter-empty">Отряд больше не участвует в бою.</p>
      )}
      {!presentation &&
        props.onReturn &&
        (scopedState?.status === 'no-active' || scopedState?.status === 'lost-access') && (
          <button type="button" className="quiet-action" onClick={() => props.onReturn?.()}>
            Вернуться к отряду
          </button>
        )}
      {projection && (
        <>
          <p className="encounter-summary">
            {projection.status === 'active' ? 'Бой продолжается' : 'Бой завершён'} · раунд{' '}
            {projection.round} · обновление {projection.revision}
          </p>
          {!presentation && leadershipChoice}
          {presentation && (
            <BattleView
              key={presentation.sceneKey}
              view={afterBrace ? { ...presentation, afterBrace } : presentation}
              canRetreat={canIssue && available.retreat}
              terminalNotice={leadershipChoice}
              statusNotice={liveLane}
              guideNotice={guideStep !== undefined ? guide : null}
              helpAction={guideStep !== undefined ? null : guide}
              {...(props.onReturn && clearedEncounter === projection.encounterId
                ? {
                    onContinue: () =>
                      props.onReturn?.(
                        presentation.returnToHunt && !presentation.roadBattle
                          ? projection.encounterId
                          : undefined,
                      ),
                  }
                : {})}
              selectedUnitId={
                presentation.units.some((unit) => unit.id === inspectedUnitId)
                  ? inspectedUnitId
                  : selectedUnitId
              }
              selectedHex={inspectedHex}
              approachHex={approachHex}
              busy={scopedState?.commandPending === true}
              onSelectUnit={(unitId) => {
                if (guideStep !== undefined && unitId === actorUnitId) firstOrderGuide.actorFound();
                if (
                  guideStep !== undefined &&
                  actorUnit &&
                  projection.units.some(
                    (unit) =>
                      unit.id === unitId &&
                      unit.status === 'active' &&
                      unit.sideId !== actorUnit.sideId,
                  )
                )
                  firstOrderGuide.targetInspected();
                const selection = inspectEncounterUnit(unitId, actorIsOurs ? actorUnitId : null);
                setInspectedUnitId(selection.inspectedUnitId);
                setInspectedHex(null);
                if (selection.commandUnitId) updateUnitSelection(selection.commandUnitId);
              }}
              onSelectHex={selectHex}
              onAct={(action: CombatLabAction['intent']) => {
                if (!canIssue) return;
                if (
                  action.type === 'move' &&
                  moveDestinations.some(
                    (move) => move.q === action.to.q && move.r === action.to.r,
                  ) &&
                  (!tactical ||
                    tactical.moves.some(
                      (move) => move.to.q === action.to.q && move.to.r === action.to.r,
                    )) &&
                  conditionAllows('move')
                )
                  void submitIntent({ type: 'move', to: action.to });
                if (
                  action.type === 'attack' &&
                  attackTargets.some((unit) => unit.id === action.targetId) &&
                  (!tactical ||
                    tactical.attacks.some((attack) => attack.targetId === action.targetId)) &&
                  conditionAllows('attack')
                )
                  void submitIntent({ type: 'attack', targetId: action.targetId });
              }}
              selectedSkillId={null}
            >
              {canIssue && (
                <EncounterCommandDesk
                  suggestedIntent={guideStep === 2 ? firstLegalAction?.intent : undefined}
                  techniques={techniques.map((technique) => {
                    const id = technique === brace ? actorUnitId : inspectedUnitId;
                    const name = presentation.units.find((unit) => unit.id === id)?.name;
                    return {
                      technique,
                      target: id
                        ? { id, name: name ?? (id === actorUnitId ? 'На себя' : 'Цель') }
                        : undefined,
                    };
                  })}
                  targetId={selectedTarget?.id ?? ''}
                  targetLabel={
                    actorUnit?.panicking
                      ? 'Боец в панике'
                      : inspectedEnemy
                        ? (enemyView?.name ?? encounterUnitLabel(inspectedEnemy, ourNames))
                        : 'Выберите цель'
                  }
                  destination={destination}
                  destinationLabel={
                    destination
                      ? retreatHexes.some(({ q, r }) => q === destination.q && r === destination.r)
                        ? `Клетка отхода (${destination.q}, ${destination.r})`
                        : `клетка ${destination.q}, ${destination.r}`
                      : actorUnit?.panicking
                        ? 'Переместиться'
                        : 'Выберите клетку'
                  }
                  {...(attackCost ? { attackCost } : {})}
                  {...(presentation.defendCost && { defendCost: presentation.defendCost })}
                  {...(movePreview ? { moveCost: movePreview } : {})}
                  attackAllowed={available.attack}
                  moveAllowed={available.move}
                  defendAllowed={available.defend}
                  waitAllowed={available.wait}
                  retreatAllowed={available.retreat}
                  {...(actorUnit?.panicking
                    ? {}
                    : retreatHexes.length
                      ? {
                          retreatChoices: {
                            cells: retreatHexes.map((hex) => {
                              const move = canMove
                                ? tactical?.moves.find(({ to }) => to.q === hex.q && to.r === hex.r)
                                : undefined;
                              return {
                                ...hex,
                                here: actorUnit?.q === hex.q && actorUnit.r === hex.r,
                                ...(move && { actionPointCost: move.actionPointCost }),
                              };
                            }),
                            onSelect: selectHex,
                          },
                        }
                      : { retreatRequirement: 'Клетки отхода не подтверждены' })}
                  autoplayAllowed={Boolean(tactical) && conditionAllows('autoplay')}
                  fleeAllowed={Boolean(tactical) && conditionAllows('flee')}
                  fleeBlocked={actorUnit?.panicking === true && tactical?.fleeBlocked === true}
                  surrenderAllowed={Boolean(tactical) && conditionAllows('surrender')}
                  {...(onlyWait
                    ? { feedback: 'Из основных приказов доступно только завершение хода.' }
                    : enemyView?.habit
                      ? { feedback: enemyView.habit }
                      : {})}
                  busy={Boolean(scopedState?.commandPending)}
                  onAct={(intent) => void submitIntent(intent)}
                />
              )}
              {projection.status === 'active' &&
                !presentation.skippingTurns &&
                presentation.viewerSideKnown &&
                actorUnit &&
                actorUnit.sideId !== presentation.controlledSideId && (
                  <p>Приказы появятся, когда начнётся ход вашего бойца.</p>
                )}
              {waitingForOwnControl && (
                <p role="status">Ждём подтверждения управления. Приказы пока недоступны.</p>
              )}
            </BattleView>
          )}
          <ul className="encounter-roster" aria-label="Открытая сводка участников">
            {projection.units.map((unit) => {
              const canSelect = selectable.has(unit.id);
              return (
                <li key={unit.id}>
                  <button
                    className="encounter-unit"
                    type="button"
                    disabled={!canSelect}
                    aria-pressed={selectedUnitId === unit.id}
                    onClick={() => updateUnitSelection(unit.id)}
                  >
                    <span>
                      {encounterUnitLabel(unit, ourNames)}
                      {unit.id in ourNames ? ' · ваш' : ''}
                    </span>
                    <span>
                      {unit.status === 'active'
                        ? healthLabel(unit)
                        : unit.status === 'dead'
                          ? unit.survived
                            ? 'Выжил'
                            : 'Погиб'
                          : unit.status === 'surrendered'
                            ? 'Сдался'
                            : 'Отступил'}
                      {canSelect ? ' · можно выбрать' : ' · выбор недоступен'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!presentation &&
            actorIsOurs &&
            !canIssue &&
            pendingCommand === undefined &&
            projection.status === 'active' &&
            scopedState?.grant?.selfAfk !== true && (
              <p className="state-note">
                Ваш ход известен, но текущая сводка или полномочие управления устарели. Дождитесь
                синхронизации связи.
              </p>
            )}
          {!presentation && !actorIsOurs && projection.status === 'active' && (
            <p className="state-note">
              Команды появятся, когда сервер подтвердит ваш ход и право управления.
            </p>
          )}
          {!presentation && pendingCommand && (
            <div className="encounter-command-pending" role="status">
              <p>
                {scopedState.commandPending
                  ? 'Ждём подтверждение команды.'
                  : 'Ответ не подтверждён. Повтор отправит тот же запрос с тем же ID.'}
              </p>
              {!scopedState.commandPending && (
                <button
                  className="quiet-action"
                  type="button"
                  disabled={
                    scopedState.status !== 'connected' || scopedState.commandSender === undefined
                  }
                  onClick={() => void submitIntent(pendingCommand)}
                >
                  Повторить команду
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );

  function updateUnitSelection(unitId: string | null) {
    const current = projectionRef.current;
    updateSelected(
      current && retainedSelection(unitId, current, grantRef.current) === unitId ? unitId : null,
    );
  }

  function updateSelected(unitId: string | null) {
    selectedRef.current = unitId;
    setSelectedUnitId(unitId);
  }

  async function submitIntent(
    intentOrCommand: EncounterCommandDto['intent'] | EncounterCommandDto,
  ): Promise<void> {
    const projection = projectionRef.current;
    const grant = grantRef.current;
    const sender = commandSenderRef.current;
    const generation = commandGeneration.current;
    const retry = 'commandId' in intentOrCommand;
    const guideVisibleAtChoice = !retry && guideStep === 2;
    const command = createEncounterCommand({
      value: intentOrCommand,
      projection,
      grant,
      selectedUnitId: selectedRef.current,
      pending: pendingCommandRef.current,
    });
    if (!command || !sender || commandSending.current) return;
    const storage = browserEncounterCommandAttemptStorage();
    if (!storage) {
      setState((current) => ({
        ...current,
        commandStorageBlocked: true,
        message: 'Не удалось сохранить команду боя. Команда не отправлена.',
      }));
      return;
    }
    const prepared = prepareEncounterCommandAttempt({
      storage,
      scope: props.scope,
      command,
      retry,
      pending: pendingAttemptRef.current,
    });
    if (prepared.kind !== 'READY') {
      setState((current) => ({
        ...current,
        commandStorageBlocked: true,
        message:
          prepared.kind === 'RETRY_MISMATCH'
            ? 'Не удалось подтвердить сохранённую команду. Команда не отправлена.'
            : 'Не удалось проверить или сохранить команду боя. Команда не отправлена.',
      }));
      return;
    }
    const attempt = prepared.attempt;
    if (!retry) pendingAttemptRef.current = attempt;
    commandSending.current = true;
    pendingCommandRef.current = command;
    setState((current) => {
      const { message: _message, ...rest } = current;
      return {
        ...rest,
        pendingCommand: command,
        commandPending: true,
        commandStorageBlocked: false,
      };
    });
    try {
      const posted = await postEncounterCommand(sender, command);
      if (generation !== commandGeneration.current) return;
      if (posted.kind === 'UNKNOWN') {
        setState((current) => ({
          ...current,
          pendingCommand: command,
          commandPending: false,
          commandStorageBlocked: false,
          message: posted.message,
        }));
        return;
      }
      const response = posted.response;
      const settlement = settleEncounterCommandAttempt(storage, attempt, response);
      if (settlement === 'UNAUTHORIZED') {
        setState((current) => ({
          ...current,
          commandPending: false,
          message: 'Сеанс не подтверждён. Сохранённая команда останется до входа снова.',
        }));
        unauthorizedRef.current();
        return;
      }
      if (settlement === 'RETAINED') {
        setState((current) => ({
          ...current,
          commandPending: false,
          message:
            'Ответ подтверждён, но запись команды не удалена. Повтор отправит тот же запрос.',
        }));
        return;
      }
      if (response.status === 'accepted' && guideVisibleAtChoice) firstOrderGuide.actionAccepted();
      pendingCommandRef.current = undefined;
      pendingAttemptRef.current = undefined;
      setState((current) => {
        const { pendingCommand: _pending, ...rest } = current;
        return {
          ...rest,
          commandPending: false,
          commandStorageBlocked: false,
          message:
            response.status === 'accepted'
              ? 'Команда принята сервером. Обновляем состояние боя.'
              : response.code === 'CONFLICT'
                ? 'Состояние хода изменилось. Сверяем бой перед новой командой.'
                : 'Сервер не принял команду; состояние боя не изменено.',
        };
      });
      if (response.status === 'rejected') setConnectionGeneration((value) => value + 1);
    } finally {
      if (generation === commandGeneration.current) commandSending.current = false;
    }
  }

  async function requestResume(): Promise<void> {
    const generation = commandGeneration.current;
    const projection = projectionRef.current;
    const grant = grantRef.current;
    if (
      !projection ||
      projection.status !== 'active' ||
      grant?.selfAfk !== true ||
      grant.encounterId !== projection.encounterId ||
      grant.revision !== projection.revision ||
      grant.resumeRequestedAfterEpoch != null
    )
      return;
    const stillActive = () =>
      generation === commandGeneration.current &&
      projectionRef.current?.encounterId === projection.encounterId &&
      projectionRef.current.status === 'active';
    setState((current) => {
      const { message: _message, ...rest } = current;
      return { ...rest, resumePending: true };
    });
    try {
      const response = await fetch(
        `${import.meta.env['VITE_API_BASE_URL'] ?? '/api'}/encounters/${encodeURIComponent(projection.encounterId)}/resume`,
        {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({ version: 1, encounterId: projection.encounterId }),
        },
      );
      if (!stillActive()) return;
      if (response.status === 401) {
        unauthorizedRef.current();
        return;
      }
      const value: unknown = await response.json();
      if (
        !response.ok ||
        typeof value !== 'object' ||
        value === null ||
        Array.isArray(value) ||
        Object.keys(value).length !== 3 ||
        !('version' in value) ||
        value.version !== 1 ||
        !('encounterId' in value) ||
        value.encounterId !== projection.encounterId ||
        !('afterEpoch' in value) ||
        typeof value.afterEpoch !== 'number' ||
        !Number.isSafeInteger(value.afterEpoch) ||
        value.afterEpoch < 0
      )
        throw new Error('Сервер не подтвердил запрос на возвращение в бой.');
      if (!stillActive()) return;
      const afterEpoch = value.afterEpoch;
      // The acknowledgement records a request. The room grants the next manual turn.
      setState((current) => ({
        ...current,
        resumePending: false,
        ...(current.grant?.selfAfk && {
          grant: { ...current.grant, resumeRequestedAfterEpoch: afterEpoch },
        }),
      }));
    } catch {
      if (!stillActive()) return;
      setState((current) => ({
        ...current,
        resumePending: false,
        ...(current.grant?.selfAfk && {
          message: 'Не удалось вернуть управление. Попробуйте ещё раз.',
        }),
      }));
    }
  }
}
