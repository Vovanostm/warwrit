import { ContractTravel } from './game/ContractTravel.js';
import { ContractLead } from './game/ContractLead.js';
import { huntAdvice } from './game/hunt-advice.js';
import { deadlineText, formatCrowns } from './game/format.js';
import { foesText, lairFacts, lairOutsiderNote, soldiersText } from './game/lair-text.js';
import { heavyOrderRefusal, RenownRaise } from './game/standing.js';
import { OTHER_SIDE_TEXT } from './game/use-ordinary-contract-board.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  contractCardId,
  huntSeries,
  huntTextId,
  isHeavyOrder,
  isLair,
  issuerBuilding,
  issuerVenue,
  oldMillVisit,
  visitingIssuer,
  type ContractVisitProps,
  type HuntSeriesId,
  warFightKind,
} from './game/contract-visits.js';
import { lookup } from './i18n/index.js';
import { NpcPortrait } from './game/NpcPortrait.js';
import { TrophyArt } from './game/TrophyArt.js';

import {
  FIRST_HUNT_INSTANCE_ID,
  WHOSE_WOLVES_INSTANCE_ID,
  isFirstHuntReadResponse,
  type FirstHuntCommandDto,
  type FirstHuntReadResponseDto,
} from '@warwrit/protocol';
import {
  availableFirstHuntActions,
  clearFirstHuntAttempt,
  createFirstHuntAttempt,
  firstHuntEncounterDiscoveryId,
  readFirstHuntCommandResponse,
  readFirstHuntAttempt,
  saveFirstHuntAttempt,
  startFirstHuntActivationPolling,
  shouldPollForFirstHuntActivation,
  type FirstHuntAttempt,
  type FirstHuntScope,
  type FirstHuntStorage,
} from './first-hunt-attempt.js';

const apiBaseUrl = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const CONTRACT_POLL_MS = 10_000;

interface ViewState {
  readonly status: 'loading' | 'ready' | 'failed';
  readonly response?: FirstHuntReadResponseDto;
  readonly error?: string;
  readonly attempt?: FirstHuntAttempt;
  readonly pending?: boolean;
}

function storage(): FirstHuntStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function firstHuntCommandError(
  code: unknown,
  type?: FirstHuntCommandDto['type'],
  reason?: unknown,
  instanceId?: string,
): string {
  if (code === 'NOT_AVAILABLE' && type === 'JOIN' && nightHunt(instanceId))
    return 'Сейчас бой недоступен. Проверьте, наступила ли ночь, и попробуйте снова.';
  switch (code) {
    case 'STALE_REVISION':
      if (type === 'JOIN')
        return 'Приказ не принят. Поручение изменилось. Проверьте, кто идёт в бой, и отдайте приказ заново.';
      return 'Состояние контракта изменилось. Данные обновлены; проверьте условия перед новым действием.';
    case 'TERMS_CHANGED':
      if (isLair(instanceId)) return lookup('contract.lair.grown');
      if (isHeavyOrder(instanceId)) return lookup('contract.heavy.changed');
      return 'Условия изменились; контракт не принят.';
    case 'ORDER_EXPIRED':
      return lookup('contract.heavy.expired');
    case 'RENOWN_TOO_LOW':
      return lookup('contract.heavy.unknown-company');
    case 'ISSUER_DISTRUST':
      return lookup('contract.heavy.distrust');
    case 'OTHER_SIDE':
      return OTHER_SIDE_TEXT;
    case 'INCOMPATIBLE_ACTIVITY':
      return reason === 'INCOMPLETE_WEAPON_PAIR'
        ? 'Бойцу с мечом нужен щит. Дайте ему щит или уберите меч в обоз.'
        : 'Состав компании не может сейчас участвовать в этом действии.';
    case 'INCOMPLETE_LOADOUT':
      return 'Откройте «Отряд» и возьмите щит каждому бойцу с мечом. Если боец держит только щит, дайте ему меч. Затем снова вступите в бой.';
    case 'JOIN_CONFIRMATION_EXPIRED':
      return 'Сведения о втором отряде изменились. Попросите его командира снова подтвердить готовность, затем вступите в бой.';
    case 'CAPACITY':
      if (type === 'PICKUP') return 'Отряд не может унести трофей. Освободите место в обозе.';
      return 'Для всех участников не хватает места в бою.';
    case 'INSUFFICIENT_FUNDS':
      return 'Кошелёк заказчика не покрывает выплату.';
    case 'ISSUER_REFUSED_OFFER':
      return 'Кондрат отворачивается к амбару: «Работу ищите в другом месте».';
    case 'NOT_AUTHORIZED':
      return 'Сеанс или право компании изменились.';
    default:
      return 'Действие пока недоступно для этого состояния контракта.';
  }
}

/** These leave the board on their own: a lair grows, and a payer asks for other work. */
const isReplaceable = (instanceId: string | undefined) =>
  isLair(instanceId) || isHeavyOrder(instanceId);

/** Container ids are opaque; the player sees where the item is carried. */
function containerLabel(containerId: string): string {
  return containerId.endsWith('"party-supply"]') ? 'в обозе отряда' : 'у бойца отряда';
}

function nightHunt(id: string | undefined) {
  return (
    id === 'ci.m1.sheepfold.01' ||
    id === 'ci.m1.mill-beast.01' ||
    id === 'ci.m1.bounty-severny-dvor.02' ||
    id === 'ci.m1.bounty-severny-dvor.03' ||
    id?.startsWith('ci.m1.lair-night-fold.') === true ||
    id?.startsWith('ci.m1.lair-graves.') === true ||
    id?.startsWith('ci.m1.lair-clay-bank.') === true
  );
}

function joinLabel(
  contract: NonNullable<FirstHuntReadResponseDto['contract']>,
  waitingForNight: boolean,
) {
  if (contract.helperSlot === 'OCCUPIED') {
    if (waitingForNight) return 'Подтвердить готовность после заката';
    return contract.repeatAvailable && contract.terminal
      ? 'Снова подтвердить готовность'
      : 'Подтвердить готовность';
  }
  if (waitingForNight) return 'Вступить в бой после заката';
  if (contract.repeatAvailable && contract.terminal) return 'Вступить в бой снова';
  return contract.instanceId === WHOSE_WOLVES_INSTANCE_ID ? 'Убить стаю' : 'Вступить в бой';
}

const HUNT_ISSUER_PORTRAITS: Readonly<Record<string, string>> = {
  [FIRST_HUNT_INSTANCE_ID]: 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.toll-post.01': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.river-camp.01': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.raid-camp.01': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.wolf-trail.01': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.mill-beast.01': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.bounty-bereznyak': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.bounty-tikhaya-gat': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.bounty-kamenny-brod': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.lair-meadow': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.lair-landing': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.lair-gate': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.lair-ferry': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.lair-oats': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.lair-pack': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.lair-burial': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.lair-stray': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.lair-mill': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.lair-bridge': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.lair-ruin': 'npc.woodland-village-caller.bereznyak.01',
  'ci.m1.lair-graves': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.lair-tollhouse': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.heavy-kamenny-brod': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.heavy-tikhaya-gat': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.heavy-war.kamenny-brod': 'npc.city-watch-contact.kamenny-brod.01',
  'ci.m1.heavy-war.tikhaya-gat': 'npc.local-warning-keeper.tikhaya-gat.01',
  'ci.m1.heavy-war.bereznyak': 'npc.woodland-village-caller.bereznyak.01',
};
const HUNT_PROOF_DEFINITIONS: Readonly<Record<string, string>> = {
  [FIRST_HUNT_INSTANCE_ID]: 'raider-standard-trophy',
  'ci.m1.toll-post.01': 'raider-standard-trophy',
  'ci.m1.river-camp.01': 'raider-standard-trophy',
  'ci.m1.raid-camp.01': 'raider-standard-trophy',
  'ci.m1.mill-beast.01': 'beast-claw-trophy',
  'ci.m1.bounty-tikhaya-gat': 'raider-standard-trophy',
  'ci.m1.bounty-kamenny-brod': 'raider-standard-trophy',
  'ci.m1.lair-landing': 'raider-standard-trophy',
  'ci.m1.lair-gate': 'raider-standard-trophy',
  'ci.m1.lair-ferry': 'raider-standard-trophy',
  'ci.m1.lair-oats': 'boar-tusk-trophy',
  'ci.m1.lair-burial': 'grave-jaw-trophy',
  'ci.m1.lair-hives': 'bear-paw-trophy',
  'ci.m1.lair-clay-bank': 'burial-cloth-trophy',
  'ci.m1.lair-mill': 'raider-standard-trophy',
  'ci.m1.lair-bridge': 'raider-standard-trophy',
  'ci.m1.lair-redoubt': 'raider-standard-trophy',
  'ci.m1.lair-ruin': 'raider-standard-trophy',
  'ci.m1.lair-tollhouse': 'raider-standard-trophy',
  'ci.m1.heavy-kamenny-brod': 'raider-standard-trophy',
  'ci.m1.heavy-tikhaya-gat': 'raider-standard-trophy',
  'ci.m1.heavy-war.kamenny-brod': 'raider-standard-trophy',
  'ci.m1.heavy-war.tikhaya-gat': 'raider-standard-trophy',
  'ci.m1.heavy-war.severny-dvor': 'raider-standard-trophy',
  'ci.m1.heavy-war.bereznyak': 'raider-standard-trophy',
};

const FOLD_FIGHTS: ReadonlySet<string> = new Set([
  'ci.m1.sheepfold.01',
  'ci.m1.bounty-severny-dvor',
  'ci.m1.lair-fold',
  'ci.m1.lair-night-fold',
  'ci.m1.lair-hives',
]);

const followUpHints: Readonly<Record<string, string>> = {
  [WHOSE_WOLVES_INSTANCE_ID]: lookup('contract.ci.m1.whose-wolves.01.paid'),
  'ci.m1.not-one-pack.01': lookup('contract.ci.m1.not-one-pack.01.paid'),
  'ci.m1.toll-post.01': 'В караульне Гордей написал грамоту для косарей из Березняка.',
  'ci.m1.river-camp.01':
    'Фрол принёс в трактир два наконечника с парома. Просил показать их Гордею.',
  'ci.m1.sheepfold.01': 'В доме старейшины Ерёма просил отвезти Нилу треснувший колокольчик.',
};

const HUNT_TROPHIES = {
  [FIRST_HUNT_INSTANCE_ID]: 'знамя налётчиков',
  'ci.m1.toll-post.01': 'знамя с поста',
  'ci.m1.river-camp.01': 'знамя из лагеря',
  'ci.m1.raid-camp.01': 'знамя с берега',
  'ci.m1.sheepfold.01': 'шкуру вожака',
  'ci.m1.wolf-trail.01': 'шкуру вожака',
  'ci.m1.not-one-pack.01': 'шкуру вожака с рваным ухом',
  [WHOSE_WOLVES_INSTANCE_ID]: 'шкуры волков',
  'ci.m1.mill-beast.01': 'коготь зверя',
  'ci.m1.bounty-severny-dvor': 'волчью шкуру',
  'ci.m1.bounty-bereznyak': 'волчью шкуру',
  'ci.m1.bounty-tikhaya-gat': 'знамя налётчиков',
  'ci.m1.bounty-kamenny-brod': 'знамя налётчиков',
  'ci.m1.lair-fold': 'волчью шкуру',
  'ci.m1.lair-meadow': 'волчью шкуру',
  'ci.m1.lair-landing': 'знамя налётчиков',
  'ci.m1.lair-gate': 'знамя налётчиков',
  'ci.m1.lair-ferry': 'знамя налётчиков',
  'ci.m1.lair-oats': 'клык вепря',
  'ci.m1.lair-pack': 'волчью шкуру',
  'ci.m1.lair-burial': 'челюсть зверя',
  'ci.m1.lair-night-fold': 'волчью шкуру',
  'ci.m1.lair-hives': 'медвежью лапу',
  'ci.m1.lair-stray': 'волчью шкуру',
  'ci.m1.lair-mill': 'знамя налётчиков',
  'ci.m1.lair-bridge': 'знамя налётчиков',
  'ci.m1.lair-redoubt': 'знамя налётчиков',
  'ci.m1.lair-ruin': 'знамя налётчиков',
  'ci.m1.lair-graves': 'волчью шкуру',
  'ci.m1.lair-tollhouse': 'знамя налётчиков',
  'ci.m1.lair-clay-bank': 'обрывок савана',
  'ci.m1.heavy-kamenny-brod': 'знамя налётчиков',
  'ci.m1.heavy-tikhaya-gat': 'знамя налётчиков',
  'ci.m1.heavy-war.kamenny-brod': 'вражеское знамя',
  'ci.m1.heavy-war.tikhaya-gat': 'вражеское знамя',
  'ci.m1.heavy-war.severny-dvor': 'вражеское знамя',
  'ci.m1.heavy-war.bereznyak': 'вражеское знамя',
} satisfies Record<HuntSeriesId, string>;

const huntTrophy = (instanceId: string) => HUNT_TROPHIES[huntSeries(instanceId) as HuntSeriesId];

export function FirstHunt(
  props: ContractVisitProps & {
    readonly scope: FirstHuntScope;
    readonly raidOffered?: boolean;
    readonly location: string | null;
    readonly onUnauthorized: () => void;
    readonly refreshKey?: number;
    readonly returnedEncounterId?: string | undefined;
    readonly onEncounterDiscovered?: () => void;
    readonly onRewardPaid?: () => void;
    /** What happened to the lair or the order this card replaced. */
    readonly notice?: string | undefined;
    /** The lair has grown or the order is gone: what comes next has an ID and a card of its own. */
    readonly onReplaced?: (notice: string | undefined) => void;
  },
) {
  const [view, setView] = useState<ViewState>({ status: 'loading' });
  const [selectedContainerId, setSelectedContainerId] = useState('');
  const rewardReceipt = useRef<HTMLParagraphElement>(null);
  const focusRewardReceipt = useRef(false);
  const returnedEncounter = useRef(props.returnedEncounterId);
  const generation = useRef(0);
  const unauthorizedRef = useRef(props.onUnauthorized);
  const encounterDiscoveredRef = useRef(props.onEncounterDiscovered);
  const replacedRef = useRef(props.onReplaced);
  const notifiedEncounterRef = useRef<string | undefined>(undefined);
  unauthorizedRef.current = props.onUnauthorized;
  encounterDiscoveredRef.current = props.onEncounterDiscovered;
  replacedRef.current = props.onReplaced;

  const refresh = useCallback(
    async (preservedCommandError?: string) => {
      const currentGeneration = ++generation.current;
      setView((current) => ({ ...current, status: 'loading' }));
      try {
        const value = await readHunt(props.scope.instanceId);
        if (currentGeneration !== generation.current) return undefined;
        if (value === 'unauthorized') {
          unauthorizedRef.current();
          return undefined;
        }
        setView(firstHuntReadyView(value, restoredAttempt(props.scope), preservedCommandError));
        if (!value.contract && isReplaceable(props.scope.instanceId))
          replacedRef.current?.(preservedCommandError);
        return value;
      } catch (error) {
        setView((current) => {
          if (currentGeneration !== generation.current) return current;
          return {
            ...current,
            status: 'failed',
            error: attemptError(error, 'Нет связи с контрактом.'),
          };
        });
        return undefined;
      }
    },
    [props.scope.accountId, props.scope.companyId, props.scope.instanceId, props.refreshKey],
  );

  useEffect(() => {
    void refresh();
    return () => {
      generation.current += 1;
    };
  }, [refresh]);

  // The other company's HELP/JOIN/PICKUP changes the contract without touching our
  // world revision; re-read it periodically unless one of our commands is in flight.
  const pendingRef = useRef(false);
  pendingRef.current = view.pending === true || view.attempt !== undefined;
  useEffect(() => {
    const id = setInterval(() => {
      if (!pendingRef.current) void refresh();
    }, CONTRACT_POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const submit = useCallback(
    async (
      type: FirstHuntCommandDto['type'],
      options: Pick<
        Parameters<typeof createFirstHuntAttempt>[0],
        'findingId' | 'withoutHelper'
      > = {},
    ) => {
      const current = view.response;
      if (!current || view.status !== 'ready' || view.pending) return;
      let attempt = view.attempt;
      if (attempt && attempt.request.type !== type) return;
      if (!attempt) {
        if (props.companyRunEnded) return;
        attempt = createFirstHuntAttempt({
          scope: props.scope,
          current,
          commandId: crypto.randomUUID(),
          type,
          ...(type === 'PICKUP' ? { containerId: selectedContainerId } : {}),
          ...options,
        });
        try {
          const store = storage();
          if (!store) throw new Error('Хранилище повторов недоступно; действие не отправлено.');
          saveFirstHuntAttempt(store, attempt);
        } catch (error) {
          setView((state) => ({
            ...state,
            error: attemptError(error, 'Не удалось сохранить запрос.'),
          }));
          return;
        }
      }
      setView((state) => {
        const { error: _error, ...withoutError } = state;
        return { ...withoutError, attempt, pending: true };
      });
      try {
        const response = await fetch(`${apiBaseUrl}/contracts/commands`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: attempt.body,
        });
        if (response.status === 401) {
          unauthorizedRef.current();
          return;
        }
        const value: unknown = await response.json();
        const result = readFirstHuntCommandResponse(value, attempt.request.commandId);
        if (!result) throw new Error('Ответ команды не подтверждает сохранённый запрос.');
        if (!result.ok) {
          const store = storage();
          if (store) clearFirstHuntAttempt(store, props.scope);
          if ('result' in result && result.result === 'ISSUER_REFUSED_OFFER') {
            setView((state) => {
              const { attempt: _attempt, error: _error, ...withoutAttempt } = state;
              return { ...withoutAttempt, pending: false };
            });
            await refresh();
            return;
          }
          const error = firstHuntCommandError(
            'code' in result ? result.code : result.result,
            attempt.request.type,
            'reason' in result ? result.reason : undefined,
            props.scope.instanceId,
          );
          setView((state) => {
            const { attempt: _attempt, ...withoutAttempt } = state;
            return { ...withoutAttempt, pending: false, error };
          });
          await refresh(error);
          return;
        }
        const store = storage();
        if (store) clearFirstHuntAttempt(store, props.scope);
        setView((state) => {
          const { attempt: _attempt, ...withoutAttempt } = state;
          return { ...withoutAttempt, pending: false };
        });
        if (attempt.request.type === 'PRESENT') focusRewardReceipt.current = true;
        await refresh();
        if (attempt.request.type === 'PRESENT') props.onRewardPaid?.();
      } catch (error) {
        setView((state) => ({
          ...state,
          attempt,
          pending: false,
          error: attemptError(error, 'Неизвестный результат запроса.'),
        }));
      }
    },
    [
      props.scope.accountId,
      props.scope.companyId,
      props.scope.instanceId,
      props.companyRunEnded,
      props.onRewardPaid,
      refresh,
      selectedContainerId,
      view,
    ],
  );

  const contract = view.response?.contract;
  const readUsable = view.status === 'ready' || (view.status === 'loading' && !view.error);
  const hasUnresolvedAttempt = view.attempt !== undefined;
  useEffect(() => {
    if (
      !returnedEncounter.current ||
      contract?.encounterId !== returnedEncounter.current ||
      !rewardReceipt.current
    )
      return;
    returnedEncounter.current = undefined;
    rewardReceipt.current.focus();
  }, [contract?.encounterId]);
  const { onMillHuntChange } = props;
  const participatingAtMill =
    contract?.instanceId === 'ci.m1.mill-beast.01' && contract.yourRole !== 'NONE';
  const millDirections =
    participatingAtMill &&
    contract.knownState === 'ACTIVE' &&
    contract.terminal?.effects !== 'PENDING' &&
    !contract.yourJoinIntent &&
    !props.companyRunEnded &&
    readUsable;
  useEffect(() => {
    if (!participatingAtMill) return;
    onMillHuntChange?.(millDirections ? 'directions' : 'journal');
    return () => onMillHuntChange?.('absent');
  }, [participatingAtMill, millDirections, onMillHuntChange]);
  useEffect(() => {
    if (!focusRewardReceipt.current || !contract?.rewardReceived || !rewardReceipt.current) return;
    focusRewardReceipt.current = false;
    rewardReceipt.current.focus();
  }, [contract?.rewardReceived, view.status]);
  const whoseWolvesSpared =
    contract?.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    contract.whoseWolves?.outcome === 'PACK_SPARED_AND_EXPOSED';
  const encounterId = contract ? firstHuntEncounterDiscoveryId(contract) : undefined;
  const pendingJoinPollKey =
    contract && !props.companyRunEnded && shouldPollForFirstHuntActivation(contract)
      ? `${props.scope.accountId}:${props.scope.companyId}:${contract.instanceId}`
      : undefined;
  const availableActions =
    contract && !props.companyRunEnded
      ? availableFirstHuntActions(contract, props.location, contract.pickupTargets.length > 0)
      : [];
  const actionsDisabled = view.status !== 'ready' || view.pending || hasUnresolvedAttempt;
  const pickupTargets = contract?.pickupTargets ?? [];
  const whoseWolves = contract?.whoseWolves;
  const showWolfFindings =
    contract?.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    whoseWolves &&
    (whoseWolves.findings.length > 0 ||
      whoseWolves.outcome === 'PACK_KILLED' ||
      (whoseWolvesSpared && contract.yourRole === 'OWNER') ||
      whoseWolves.guideAvailable ||
      whoseWolves.raidAtTick);
  const canReturnToKondrat = contract && wolfDecisionOpen(contract) && !props.companyRunEnded;
  const nextWolvesFinding = whoseWolves
    ? !whoseWolves.findings.includes('bones-and-fish-guts')
      ? 'bones-and-fish-guts'
      : !whoseWolves.findings.includes('efim-feeds-the-pack')
        ? 'efim-feeds-the-pack'
        : undefined
    : undefined;
  useEffect(() => {
    if (!pickupTargets.some((target) => target.containerId === selectedContainerId))
      setSelectedContainerId(pickupTargets[0]?.containerId ?? '');
  }, [pickupTargets, selectedContainerId]);
  const notifyEncounterDiscovered = useCallback(
    (discoveredEncounterId: string) => {
      const key = `${props.scope.accountId}:${props.scope.companyId}:${discoveredEncounterId}`;
      if (notifiedEncounterRef.current === key) return;
      notifiedEncounterRef.current = key;
      encounterDiscoveredRef.current?.();
    },
    [props.scope.accountId, props.scope.companyId],
  );
  useEffect(() => {
    if (encounterId) notifyEncounterDiscovered(encounterId);
  }, [encounterId, notifyEncounterDiscovered]);
  useEffect(() => {
    if (view.status !== 'ready' || contract?.knownState !== 'ENCOUNTER_ACTIVE') return;
    const timer = window.setInterval(() => void refresh(), 3000);
    return () => window.clearInterval(timer);
  }, [contract?.knownState, refresh, view.status]);
  useEffect(() => {
    if (!pendingJoinPollKey || !contract) return;
    return startFirstHuntActivationPolling({
      initialContract: contract,
      refresh,
      onEncounterDiscovered: notifyEncounterDiscovered,
    });
  }, [pendingJoinPollKey, refresh, notifyEncounterDiscovered]);

  const huntId = props.scope.instanceId ?? FIRST_HUNT_INSTANCE_ID;
  const waitingForNight = nightHunt(huntId) && props.lightPhase === 'DAY';
  const textId = huntTextId(huntId);
  const lair = contract?.lair;
  const heavy = contract?.heavy;
  const warFight = warFightKind(huntId);
  const foes = lair ? lairFacts(lair) : heavy && (warFight ? soldiersText : foesText)(heavy.foes);
  const huntText = {
    terms: [
      foes,
      lookup(`contract.${textId}.terms`),
      warFight && lookup(`contract.heavy.war-${warFight}`),
    ]
      .filter(Boolean)
      .join(' '),
    title: lookup(`contract.${textId}.title`) ?? 'Охота',
    brief: lookup(`contract.${textId}.brief`),
  };
  const series = huntSeries(contract?.instanceId ?? '');
  const expectedIssuerPortrait = HUNT_ISSUER_PORTRAITS[series];
  const issuerPortraitActorId =
    expectedIssuerPortrait && expectedIssuerPortrait === contract?.terms.issuerId
      ? expectedIssuerPortrait
      : undefined;
  const proofDefinition = HUNT_PROOF_DEFINITIONS[series];
  const atIssuer = contract
    ? visitingIssuer(props.visit, contract.instanceId, contract.terms.issuerLocation.siteId)
    : false;
  const atField =
    props.visit === null ||
    oldMillVisit(props.visit, contract?.terms.objectiveLocation.siteId ?? '');
  // At the place the owner decides whether to wait for its helper.
  const helperAtField =
    atField &&
    !waitingForNight &&
    !props.companyRunEnded &&
    props.location === contract?.terms.objectiveLocation.siteId
      ? contract?.helper
      : undefined;
  const trophy = contract ? huntTrophy(contract.instanceId) : '';
  const advice = contract && huntAdvice(contract);
  const objective = contract?.terms.objectiveLocation;
  const travel = props.objectiveTravel;
  const issuerSite = contract?.terms.issuerLocation.siteId;
  const travellingToMill = millDirections && props.location !== objective?.siteId;
  const canHelp = atIssuer && availableActions.includes('HELP');
  // Far from its payer a lair is taken in the field. Next door the captain walks to the payer,
  // except to win back an order that another company took over.
  const atLair =
    lair !== undefined &&
    props.visit === null &&
    props.location === objective?.siteId &&
    (issuerSite !== objective?.siteId || lair.takenOver === true);
  const canAccept = (atIssuer || atLair) && availableActions.includes('ACCEPT');
  const afterVictory =
    contract?.knownState === 'PROOF_AVAILABLE' || contract?.knownState === 'PROOF_HELD';
  const battlefield =
    objective &&
    `${locationLabel(objective.siteId)}, ${FOLD_FIGHTS.has(series) ? 'у овчарни' : areaLabel(objective.areaId)}`;
  const offered = contract?.knownState === 'OFFERED' && !props.companyRunEnded;
  const settled = contract?.knownState === 'SETTLED';
  const expired = contract?.knownState === 'EXPIRED';
  const closed = props.companyRunEnded && !settled;
  const accepted =
    !closed &&
    contract?.knownState === 'ACTIVE' &&
    contract.yourRole !== 'NONE' &&
    !whoseWolvesSpared &&
    !contract.issuerRefusedOffer &&
    contract.terminal?.effects !== 'PENDING';
  const travellingToPack =
    (contract?.instanceId === 'ci.m1.not-one-pack.01' ||
      (contract?.instanceId === WHOSE_WOLVES_INSTANCE_ID && !canReturnToKondrat)) &&
    accepted &&
    !contract.yourJoinIntent &&
    (!contract.encounterId || contract.repeatAvailable) &&
    props.location !== objective?.siteId;
  const followRaid =
    contract?.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    settled &&
    contract.yourRole !== 'NONE' &&
    whoseWolves?.raidAtTick &&
    props.raidOffered &&
    !props.companyRunEnded;
  const localHuntVisible =
    readUsable &&
    contract != null &&
    !view.attempt &&
    !props.companyRunEnded &&
    props.visit === null &&
    props.canVisit &&
    contract.terms.objectiveLocation.siteId === props.location &&
    ((contract.yourRole === 'NONE' &&
      ((contract.knownState === 'OFFERED' &&
        contract.terms.issuerLocation.siteId === props.location) ||
        // Another company may hold the order of a lair, and it can be taken over on the spot.
        (atLair && canAccept))) ||
      (contract.yourRole !== 'NONE' &&
        (contract.knownState === 'ACTIVE' || contract.knownState === 'ENCOUNTER_ACTIVE')));
  const localHuntInstanceId = localHuntVisible && contract ? contract.instanceId : undefined;
  useEffect(() => {
    if (!localHuntInstanceId || !props.onLocalHunt) return;
    props.onLocalHunt(localHuntInstanceId, true);
    return () => props.onLocalHunt?.(localHuntInstanceId, false);
  }, [localHuntInstanceId, props.onLocalHunt]);
  const guidance = contract && (
    <p className="state-note" role="status" ref={rewardReceipt} tabIndex={-1}>
      {closed
        ? 'Путь компании завершён. Запись сохранена, новые приказы закрыты.'
        : firstHuntGuidance(contract, props.location, props.lightPhase)}
    </p>
  );
  const beforeProof =
    !props.companyRunEnded &&
    (contract?.knownState === 'OFFERED' ||
      contract?.knownState === 'ACTIVE' ||
      contract?.knownState === 'ENCOUNTER_ACTIVE');
  const publicProofDefinition =
    beforeProof && contract?.yourRole !== 'NONE' ? proofDefinition : undefined;
  if (contract && !view.attempt) {
    if (
      contract.yourRole === 'NONE' &&
      (props.companyRunEnded ||
        settled ||
        (contract.terms.issuerLocation.siteId !== props.location &&
          !atLair &&
          !lair?.takenOver &&
          !contract.startedWithoutYou))
    )
      return null;
    if (
      props.visit &&
      !atIssuer &&
      !(
        contract.yourRole !== 'NONE' &&
        oldMillVisit(props.visit, contract.terms.objectiveLocation.siteId)
      )
    )
      return null;
    if (contract.yourRole === 'NONE' && !atIssuer && !canAccept) {
      const notice = outsiderHuntNotice(contract);
      const note = lairOutsiderNote(contract);
      const quoted =
        !notice &&
        !contract.issuerRefusedOffer &&
        (contract.knownState === 'OFFERED' || lair !== undefined);
      return (
        <ContractLead
          instanceId={contract.instanceId}
          siteId={contract.terms.issuerLocation.siteId}
          title={huntText.title}
          issuer={issuerLabel(contract.terms.issuerId)}
          rewardQ={quoted ? contract.terms.rewardQ : undefined}
          detail={
            quoted && (
              <>
                {nightHunt(huntId)
                  ? 'Охота · только ночью'
                  : heavy
                    ? 'Личный боевой заказ'
                    : 'Боевой заказ'}{' '}
                · {locationLabel(contract.terms.objectiveLocation.siteId)}
                {foes && (
                  <>
                    <br />
                    {foes}
                  </>
                )}
                {advice && <br />}
                {advice}
              </>
            )
          }
          closed={Boolean(notice) || issuerSite !== props.location}
          focusable={Boolean(localHuntInstanceId)}
          canVisit={props.canVisit}
          onVisitIssuer={props.onVisitIssuer}
        >
          {props.notice && (
            <p className="contract-message" role="alert">
              {props.notice}
            </p>
          )}
          {contract.startedWithoutYou && (
            <p className="contract-message">{lookup('contract.hunt.started-without-you')}</p>
          )}
          {notice || contract.issuerRefusedOffer ? (
            <p className="contract-message">{notice ?? lookup('journey.offer.refused')}</p>
          ) : note ? (
            <p className="contract-message">{note}</p>
          ) : heavy?.refusal ? (
            <p className="contract-message">{heavyOrderRefusal(heavy.refusal)}</p>
          ) : (
            contract.knownState === 'ACTIVE' && (
              <p className="contract-message">Поручение уже взяли. Можно предложить помощь.</p>
            )
          )}
        </ContractLead>
      );
    }
  }
  if (view.status === 'loading' && !view.response)
    return <p className="state-note">Загружаем условия и состояние.</p>;
  return (
    <section
      id={contract ? contractCardId(contract.instanceId) : undefined}
      tabIndex={-1}
      className="first-hunt"
      aria-label={`Контракт: ${huntText.title}`}
    >
      <p className="eyebrow">
        {nightHunt(huntId) ? 'Ночная охота' : heavy ? 'Личный боевой заказ' : 'Боевой заказ'}
      </p>
      <h2>{huntText.title}</h2>
      {view.status === 'failed' && (
        <p className="opening-error" role="alert">
          {view.error}
        </p>
      )}
      {props.notice && contract?.yourRole === 'NONE' && (
        <p className="opening-error" role="alert">
          {props.notice}
        </p>
      )}
      {view.status === 'ready' && !contract && !isReplaceable(huntId) && (
        <p className="state-note">Сервер пока не сообщил доступный контракт этого цикла.</p>
      )}
      {contract && (
        <>
          <div className="first-hunt-issuer">
            {issuerPortraitActorId && <NpcPortrait actorId={issuerPortraitActorId} size="issuer" />}
            <p>
              {issuerLabel(contract.terms.issuerId)}
              <br />
              {locationLabel(contract.terms.issuerLocation.siteId)} ·{' '}
              {issuerVenue(contract.instanceId)}
            </p>
          </div>
          {contract.issuerRefusedOffer && (
            <p className="state-note">
              Кондрат отворачивается к амбару: «Работу ищите в другом месте».
            </p>
          )}
          {settled || expired ? (
            guidance
          ) : !contract.issuerRefusedOffer && !whoseWolvesSpared ? (
            <>
              {!accepted && !afterVictory && huntText.brief && (
                <p className="contract-brief">{huntText.brief}</p>
              )}
              {!afterVictory &&
                huntText.terms &&
                contract.knownState !== 'ENCOUNTER_ACTIVE' &&
                (!contract.terminal || (foes && contract.yourRole === 'NONE')) && (
                  <p>
                    {huntText.terms}
                    {contract.repeatAvailable && ' Там уже был бой. Врагов могло остаться меньше.'}
                  </p>
                )}
              {offered || accepted || canAccept || availableActions.includes('HELP') ? (
                <>
                  <p>Место боя — {battlefield}.</p>
                  {advice && !afterVictory && <p>{advice}</p>}
                  <p className="contract-reward">
                    {rewardLabel(contract.terms.rewardQ)} за {trophy}
                  </p>
                  {heavy && (
                    <>
                      <RenownRaise raiseQ={heavy.renownRaiseQ} />
                      <p className="state-note">
                        {deadlineText(
                          heavy.deadlineTicks,
                          heavy.deadlineAtTick,
                          props.campaignClock,
                        )}
                      </p>
                    </>
                  )}
                  {offered && heavy?.refusal && (
                    <p className="contract-message">{heavyOrderRefusal(heavy.refusal)}</p>
                  )}
                </>
              ) : (
                <p>Награда: {rewardLabel(contract.terms.rewardQ)}.</p>
              )}
            </>
          ) : null}
          {travellingToMill &&
            travel?.mapEdition === 'porechye-atlas-lab-v1' &&
            !travel.sites.has(contract.terms.objectiveLocation.siteId) && (
              <p>{lookup('contract.ci.m1.mill-worker.01.directions')}</p>
            )}
          {beforeProof && !contract.issuerRefusedOffer && !whoseWolvesSpared && (
            <details
              className="contract-conversation"
              open={
                !canHelp &&
                props.visit?.instanceId === contract.instanceId &&
                contract.yourRole === 'NONE'
              }
            >
              <summary>
                {accepted ? 'Слова заказчика и условия оплаты' : 'Как получить награду?'}
              </summary>
              {accepted && huntText.brief && <p className="contract-brief">{huntText.brief}</p>}
              <p className={publicProofDefinition ? 'trophy-proof-target' : undefined}>
                {publicProofDefinition && <TrophyArt definitionId={publicProofDefinition} />}
                <span>После победы заберите {trophy} и покажите добычу заказчику.</span>
              </p>
              <p>{lookup('contract.hunt.payment-rule')}</p>
              {lair && !accepted && <p>{lookup('contract.lair.open-reward')}</p>}
              {heavy && !accepted && (
                <p>{lookup(canHelp ? 'contract.heavy.helper' : 'contract.heavy.personal')}</p>
              )}
            </details>
          )}
          {showWolfFindings && (
            <section className="contract-conversation" aria-label="Находки у Тихой Гати">
              <h3>Что вы узнали</h3>
              {whoseWolves.findings.includes('bones-and-fish-guts') && (
                <p>У мостков лежат кости и свежие рыбьи потроха. Кто-то носит их к лесу.</p>
              )}
              {whoseWolves.findings.includes('efim-feeds-the-pack') && (
                <p>
                  Ефим признался: «Да, кормлю. Пока волки тут, люди Обуха к нам ночью не ходят».
                </p>
              )}
              {whoseWolves.outcome === 'PACK_KILLED' && !contract.rewardReceived && (
                <p>Стая мертва. Кондрат заплатил за шкуры.</p>
              )}
              {whoseWolves.outcome === 'PACK_SPARED_AND_EXPOSED' &&
                contract.yourRole === 'OWNER' && (
                  <p>{lookup('contract.ci.m1.whose-wolves.01.spared')}</p>
                )}
              {whoseWolves.guideAvailable && (
                <p>
                  В камышах через каждые десять шагов торчат ивовые прутья. По тропе Ефима путь из
                  Тихой Гати в Северный Двор займёт на четверть меньше времени.
                </p>
              )}
              {whoseWolves.raidAtTick && (
                <p>
                  Над Тихой Гатью прозвучал колокол. На мостках нашли следы подкованных сапог.
                  {followRaid && ' О налёте расспросите Фрола в трактире Тихой Гати.'}
                </p>
              )}
            </section>
          )}
          {accepted && (
            <p className="hunt-party">
              {contract.yourRole === 'HELPER'
                ? 'Вы помогаете другому отряду.'
                : contract.helperSlot === 'OCCUPIED'
                  ? 'Ваше поручение. Другой отряд вызвался помочь.'
                  : 'Ваше поручение. Помощников пока нет.'}
              {lair && ` ${lookup('contract.lair.open-reward')}`}
            </p>
          )}
          {!offered && !accepted && !canHelp && !canAccept && (
            <dl>
              <dt>Ваша роль</dt>
              <dd>{firstHuntRoleLabel(contract.yourRole)}</dd>
              <dt>Состояние</dt>
              <dd>{closed ? 'участие завершено' : firstHuntStateLabel(contract)}</dd>
            </dl>
          )}
          {!settled && !expired && !offered && guidance}
          {helperAtField && (
            <p className="state-note">
              {lookup(`contract.hunt.helper-${helperAtField.ready ? 'ready' : 'awaited'}`)?.replace(
                '{company}',
                () => helperAtField.companyName,
              )}
            </p>
          )}
          {atField && availableActions.includes('JOIN') && !!props.restingFighters?.length && (
            <p className="person-warning">
              На отдыхе: {props.restingFighters.join(', ')}. Отдых не освобождает от боя.
            </p>
          )}
          {contract.yourProof && (
            <div className="trophy-proof-target state-note">
              {proofDefinition && <TrophyArt definitionId={proofDefinition} />}
              <span>
                Трофей находится {containerLabel(contract.yourProof.containerId)} ·{' '}
                {contract.yourProof.redemption === 'REDEEMED'
                  ? lookup('journey.hunt.redeemed')
                  : 'заказчик его ещё не видел'}
                .
              </span>
            </div>
          )}
          {atIssuer &&
            contract.instanceId === 'ci.m1.wolf-trail.01' &&
            availableActions.includes('PRESENT') &&
            !hasUnresolvedAttempt && (
              <details className="contract-conversation">
                <summary>Спросить Савву, его ли это волк</summary>
                <p>{lookup('contract.ci.m1.not-one-pack.01.wrong-hide')}</p>
              </details>
            )}
          <div className="first-hunt-actions">
            {whoseWolvesSpared &&
              whoseWolves?.guideAvailable &&
              !props.companyRunEnded &&
              issuerSite &&
              props.location === objective?.siteId && (
                <ContractTravel
                  travel={travel}
                  className="action"
                  disabled={actionsDisabled}
                  siteId={issuerSite}
                >
                  В Северный Двор по тропе Ефима →
                </ContractTravel>
              )}
            {followRaid &&
              objective &&
              (props.location === objective.siteId ? (
                <button
                  type="button"
                  className="action"
                  disabled={actionsDisabled || !props.canVisit}
                  onClick={() => props.onVisitIssuer(objective.siteId, 'inn', 'ci.m1.raid-camp.01')}
                >
                  К Фролу в трактир →
                </button>
              ) : (
                <ContractTravel
                  travel={travel}
                  className="action"
                  disabled={actionsDisabled}
                  siteId={objective.siteId}
                >
                  В Тихую Гать к Фролу →
                </ContractTravel>
              ))}
            {(travellingToMill || travellingToPack) && objective && (
              <ContractTravel
                className="action"
                travel={travel}
                disabled={actionsDisabled}
                siteId={objective.siteId}
              >
                Выступить · {locationLabel(objective.siteId)} →
              </ContractTravel>
            )}
            {!props.companyRunEnded &&
              contract.knownState === 'PROOF_HELD' &&
              contract.yourProof?.redemption === 'UNREDEEMED' &&
              contract.terminal?.effects !== 'PENDING' &&
              issuerSite &&
              props.location !== issuerSite && (
                <ContractTravel
                  travel={travel}
                  className="action"
                  disabled={actionsDisabled}
                  siteId={issuerSite}
                >
                  Вернуться · {locationLabel(issuerSite)} →
                </ContractTravel>
              )}
            {canAccept && (
              <button
                className="primary-action button-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('ACCEPT')}
              >
                {atIssuer ? 'Договориться и взять поручение' : 'Взять заказ здесь'}
              </button>
            )}
            {canHelp && (
              <button
                className="primary-action button-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('HELP')}
              >
                Предложить помощь
              </button>
            )}
            {!atField &&
              (availableActions.includes('JOIN') || availableActions.includes('PICKUP')) && (
                <button
                  type="button"
                  className="quiet-action"
                  onClick={() => props.onJournal(contract.instanceId)}
                >
                  Выйти на площадь и продолжить →
                </button>
              )}
            {atField && availableActions.includes('JOIN') && (
              <>
                {readUsable &&
                  !view.pending &&
                  !hasUnresolvedAttempt &&
                  props.canVisit &&
                  props.renderHuntEquipment?.(contract.instanceId)}
                <button
                  className="primary-action button-action"
                  type="button"
                  disabled={actionsDisabled || waitingForNight}
                  onClick={() => void submit('JOIN')}
                >
                  {joinLabel(contract, waitingForNight)}
                </button>
              </>
            )}
            {helperAtField?.ready === false && (
              <button
                className={
                  availableActions.includes('JOIN')
                    ? 'quiet-action'
                    : 'primary-action button-action'
                }
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('JOIN', { withoutHelper: true })}
              >
                Начать без второго отряда
              </button>
            )}
            {canReturnToKondrat &&
              !atIssuer &&
              (props.location === contract.terms.issuerLocation.siteId ? (
                <button
                  className="primary-action button-action"
                  type="button"
                  disabled={actionsDisabled || !props.canVisit}
                  onClick={() =>
                    props.onVisitIssuer(
                      contract.terms.issuerLocation.siteId,
                      'elder',
                      contract.instanceId,
                    )
                  }
                >
                  К Кондрату в дом старейшины →
                </button>
              ) : (
                <ContractTravel
                  className="primary-action button-action"
                  travel={travel}
                  disabled={actionsDisabled}
                  siteId={contract.terms.issuerLocation.siteId}
                >
                  Вернуться к Кондрату →
                </ContractTravel>
              ))}
            {atField && availableActions.includes('OBSERVE') && nextWolvesFinding && (
              <button
                className="primary-action button-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('OBSERVE', { findingId: nextWolvesFinding })}
              >
                {nextWolvesFinding === 'bones-and-fish-guts'
                  ? 'Осмотреть кости у мостков'
                  : 'Расспросить Ефима'}
              </button>
            )}
            {atIssuer && availableActions.includes('REPORT_SPARED') && (
              <button
                className="primary-action button-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('REPORT_SPARED')}
              >
                Рассказать Кондрату про Ефима
              </button>
            )}
            {!props.companyRunEnded &&
              atField &&
              contract.knownState === 'PROOF_AVAILABLE' &&
              pickupTargets.length > 0 && (
                <>
                  {pickupTargets.length > 1 && (
                    <label className="company-field">
                      Куда положить добычу
                      <select
                        value={selectedContainerId}
                        disabled={actionsDisabled || !availableActions.includes('PICKUP')}
                        onChange={(event) => setSelectedContainerId(event.currentTarget.value)}
                      >
                        {pickupTargets.map((target) => (
                          <option key={target.containerId} value={target.containerId}>
                            {containerLabel(target.containerId)} · свободно{' '}
                            {Number(target.availableWeightG) / 1000} кг
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {availableActions.includes('PICKUP') && (
                    <button
                      className="primary-action button-action"
                      type="button"
                      disabled={actionsDisabled || selectedContainerId.length === 0}
                      onClick={() => void submit('PICKUP')}
                    >
                      Забрать {trophy}
                    </button>
                  )}
                </>
              )}
            {!atIssuer &&
              availableActions.includes('PRESENT') &&
              issuerBuilding(contract.instanceId) && (
                <button
                  type="button"
                  className="quiet-action"
                  disabled={!props.canVisit}
                  onClick={() =>
                    props.onVisitIssuer(
                      contract.terms.issuerLocation.siteId,
                      issuerBuilding(contract.instanceId)!,
                      contract.instanceId,
                    )
                  }
                >
                  Вернуться к заказчику · {issuerVenue(contract.instanceId)} →
                </button>
              )}
            {atIssuer && availableActions.includes('PRESENT') && (
              <button
                className="primary-action button-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('PRESENT')}
              >
                {contract.instanceId === 'ci.m1.wolf-trail.01'
                  ? 'Показать шкуру Тихону'
                  : contract.instanceId === 'ci.m1.not-one-pack.01'
                    ? 'Показать Савве шкуру вожака с рваным ухом'
                    : `Показать ${trophy}`}
              </button>
            )}
            {availableActions.includes('LEAVE') && contract.yourRole === 'OWNER' && (
              <p className="state-note">
                {signedHeavyOrder(contract) && `${lookup('contract.heavy.leaving-costs')} `}
                {contract.helperSlot === 'OCCUPIED'
                  ? 'Если откажетесь, поручение перейдёт к отряду помощника.'
                  : heavy
                    ? lookup('contract.heavy.leaving-closes')
                    : 'Если откажетесь, поручение сможет взять другой отряд.'}
              </p>
            )}
            {availableActions.includes('LEAVE') && (
              <button
                className="quiet-action"
                type="button"
                disabled={actionsDisabled}
                onClick={() => void submit('LEAVE')}
              >
                {contract.yourRole === 'OWNER' ? 'Отказаться от поручения' : 'Отказаться от помощи'}
              </button>
            )}
            <button className="quiet-action" type="button" onClick={() => void refresh()}>
              Обновить контракт
            </button>
          </div>
          {!props.companyRunEnded &&
            contract.knownState === 'PROOF_AVAILABLE' &&
            props.location === contract.terms.objectiveLocation.siteId &&
            pickupTargets.length === 0 && (
              <p className="state-note">
                Отряд пока не может забрать добычу. Проверьте, есть ли место в обозе.
              </p>
            )}
        </>
      )}
      {view.attempt && (
        <div role="status">
          <p>
            {view.pending
              ? 'Ждём подтверждение сервера.'
              : 'Ответ не пришёл. Повторите запрос, чтобы узнать результат.'}
          </p>
          <button
            className="quiet-action"
            type="button"
            disabled={view.pending}
            onClick={() => void submit(view.attempt!.request.type)}
          >
            {view.pending ? 'Отправляем…' : 'Повторить сохранённый запрос'}
          </button>
        </div>
      )}
      {view.error && view.status !== 'failed' && (
        <p className="opening-error" role="alert">
          {view.error}
        </p>
      )}
    </section>
  );
}

export function firstHuntReadyView(
  response: FirstHuntReadResponseDto,
  attempt: FirstHuntAttempt | undefined,
  preservedCommandError: string | undefined,
): ViewState {
  return {
    status: 'ready',
    response,
    ...(attempt ? { attempt } : {}),
    ...(preservedCommandError ? { error: preservedCommandError } : {}),
  };
}

export function firstHuntRoleLabel(
  role: NonNullable<FirstHuntReadResponseDto['contract']>['yourRole'],
): string {
  return role === 'OWNER' ? 'владелец поручения' : role === 'HELPER' ? 'помощник' : 'не участвуете';
}

export function firstHuntStateLabel(
  contract: NonNullable<FirstHuntReadResponseDto['contract']>,
): string {
  if (contract.issuerRefusedOffer) return 'заказчик отказал';
  if (contract.whoseWolves?.outcome === 'PACK_SPARED_AND_EXPOSED') return 'стая жива';
  if (contract.terminal?.effects === 'PENDING') return 'бой завершён, сохраняем последствия';
  if (contract.terminal?.hostileRetreated && contract.knownState === 'ACTIVE')
    return 'охота не завершена';
  switch (contract.knownState) {
    case 'OFFERED':
      return 'предложен';
    case 'ACTIVE':
      return contract.yourRole === 'NONE' ? 'принят другой компанией' : 'принят, ждёт участия';
    case 'ENCOUNTER_ACTIVE':
      return 'бой идёт';
    case 'PROOF_AVAILABLE':
      return 'трофей доступен';
    case 'PROOF_HELD':
      return contract.yourProof ? 'трофей у вашей компании' : 'трофей у другого отряда';
    case 'SETTLED':
      return lookup('journey.hunt.settled');
    case 'EXPIRED':
      return 'срок вышел';
  }
}

function issuerLabel(issuerId: string): string {
  return lookup(issuerId) ?? issuerId;
}

function locationLabel(siteId: string): string {
  return lookup(`place.${siteId}.name`) ?? siteId;
}

function areaLabel(areaId: string): string {
  return lookup(`area.${areaId}`) ?? areaId;
}

function rewardLabel(rewardQ: string): string {
  const reward = BigInt(rewardQ);
  const rule = new Intl.PluralRules('ru-RU').select(Number(reward / 1_000_000n));
  const word =
    reward % 1_000_000n !== 0n || rule === 'few' ? 'кроны' : rule === 'one' ? 'крона' : 'крон';
  return `${formatCrowns(rewardQ)} ${word}`;
}

/** Only a signer sees its raise for renown, and no unknown company can sign. */
const signedHeavyOrder = ({ yourRole, heavy }: NonNullable<FirstHuntReadResponseDto['contract']>) =>
  yourRole === 'OWNER' && heavy?.renownRaiseQ !== undefined;

export function firstHuntGuidance(
  contract: NonNullable<FirstHuntReadResponseDto['contract']>,
  currentSiteId: string | null,
  lightPhase?: ContractVisitProps['lightPhase'],
): string {
  if (contract.issuerRefusedOffer)
    return 'Кондрат отказал в работе: «Работу ищите в другом месте».';
  if (contract.whoseWolves?.outcome === 'PACK_SPARED_AND_EXPOSED') {
    if (contract.yourRole !== 'OWNER') return 'Охота окончена. За волков никто не получил платы.';
    const { deniedOfferInstanceId, issuerRefusalPending } = contract.whoseWolves;
    const denied = deniedOfferInstanceId && lookup(`contract.${deniedOfferInstanceId}.title`);
    if (denied) return `Кондрат не заплатил за охоту и отказал вам в поручении «${denied}».`;
    return issuerRefusalPending
      ? 'Кондрат не заплатил за охоту. Следующее поручение он вам не даст.'
      : 'Кондрат не заплатил за охоту.';
  }
  const notice =
    outsiderHuntNotice(contract) ??
    (contract.yourRole === 'NONE' ? lairOutsiderNote(contract) : undefined);
  if (notice) return notice;
  if (contract.terminal?.effects === 'PENDING')
    return 'Бой завершён. Последствия ещё не сохранены; дождитесь обновления.';
  const waitForNight = nightHunt(contract.instanceId) && lightPhase === 'DAY';
  if (contract.joinConfirmationExpired && currentSiteId === contract.terms.objectiveLocation.siteId)
    return waitForNight
      ? 'Сведения об отряде изменились. После заката снова подтвердите готовность.'
      : 'Сведения о вашем отряде изменились. Проверьте снаряжение и снова подтвердите готовность.';
  if (
    contract.knownState === 'ACTIVE' &&
    contract.yourJoinIntent &&
    (!contract.encounterId || contract.repeatAvailable)
  )
    return contract.yourRole === 'HELPER'
      ? 'Отряд готов к бою. Ожидаем подтверждения от того, кто взял поручение.'
      : 'Отряд готов к бою. Ожидаем подтверждения помощника.';
  if (
    contract.knownState === 'ACTIVE' &&
    contract.yourRole !== 'NONE' &&
    waitForNight &&
    currentSiteId === contract.terms.objectiveLocation.siteId &&
    (!contract.encounterId || contract.repeatAvailable)
  )
    return contract.repeatAvailable && contract.terminal
      ? 'Охота не завершена. Последствия боя сохранены. Попробуйте снова после заката.'
      : 'Дождитесь заката. До темноты проверьте снаряжение отряда.';
  if (contract.repeatAvailable && contract.terminal && contract.knownState === 'ACTIVE') {
    if (
      contract.helperSlot === 'OCCUPIED' &&
      currentSiteId === contract.terms.objectiveLocation.siteId
    )
      return 'Охота не завершена. Для нового боя оба отряда должны снова подтвердить готовность.';
    if (contract.instanceId === WHOSE_WOLVES_INSTANCE_ID && contract.terminal?.hostileRetreated)
      return currentSiteId === contract.terms.objectiveLocation.siteId
        ? 'Не все волки погибли. Перехватите уцелевших у мостков. За шкуры Кондрат заплатит, когда вся стая будет убита.'
        : 'Часть стаи ушла. Вернитесь за волками к мосткам Тихой Гати.';
    const repeatHint =
      contract.instanceId === 'ci.m1.wolf-trail.01'
        ? ' Выживших можно перехватить в середине поля.'
        : '';
    return currentSiteId === contract.terms.objectiveLocation.siteId
      ? `Охота не завершена. Последствия боя сохранены. Можно вступить в бой снова.${repeatHint}`
      : `Охота не завершена. Для новой попытки вернитесь на место боя («${locationLabel(contract.terms.objectiveLocation.siteId)}»).`;
  }
  if (contract.terminal?.hostileRetreated && contract.knownState === 'ACTIVE')
    return 'Противники ушли живыми. Трофея и награды нет. Последствия боя сохранены; отряд больше не связан боем. Повторная попытка пока недоступна.';
  const issuer = contract.terms.issuerLocation.siteId;
  const objective = contract.terms.objectiveLocation.siteId;
  switch (contract.knownState) {
    case 'OFFERED':
      return currentSiteId === issuer
        ? 'Условия показаны до принятия; примите контракт у заказчика, когда будете готовы.'
        : `Чтобы принять предложение, вернитесь к заказчику в ${locationLabel(issuer)}.`;
    case 'ACTIVE':
      return activeHuntGuidance(contract, currentSiteId, lightPhase);
    case 'ENCOUNTER_ACTIVE':
      return 'Бой идёт. Пока он не закончится, отказаться от поручения нельзя.';
    case 'PROOF_AVAILABLE':
      if (contract.helperSlot === 'OCCUPIED' && currentSiteId === objective)
        return `Решите, кто заберёт ${huntTrophy(contract.instanceId)}. ${lookup('contract.hunt.payment-rule')}`;
      return currentSiteId === objective
        ? `Заберите ${huntTrophy(contract.instanceId)} с места боя.`
        : `Вернитесь к месту боя: ${locationLabel(objective)}.`;
    case 'PROOF_HELD':
      if (!contract.yourProof)
        return 'Трофей забрал другой участник охоты. Он получит награду, когда покажет добычу заказчику.';
      return currentSiteId === issuer
        ? `Покажите ${huntTrophy(contract.instanceId)} заказчику. Он заплатит ${rewardLabel(contract.terms.rewardQ)}.`
        : `Отнесите ${huntTrophy(contract.instanceId)} заказчику. Место встречи — ${locationLabel(issuer)}, ${issuerVenue(contract.instanceId)}.`;
    case 'EXPIRED':
      return [
        lookup('contract.heavy.expired'),
        signedHeavyOrder(contract) && lookup('contract.heavy.expiry-cost'),
      ]
        .filter(Boolean)
        .join(' ');
    case 'SETTLED':
      if (!contract.rewardReceived) return lookup('journey.hunt.settled-guidance');
      return [
        lookup('journey.hunt.reward-received').replace(
          '{amount}',
          rewardLabel(contract.terms.rewardQ),
        ),
        followUpHints[contract.instanceId],
      ]
        .filter(Boolean)
        .join(' ');
  }
}

function outsiderHuntNotice(
  contract: NonNullable<FirstHuntReadResponseDto['contract']>,
): string | undefined {
  if (contract.yourRole !== 'NONE') return undefined;
  if (contract.lair && contract.knownState !== 'ACTIVE')
    return contract.knownState === 'OFFERED' ? undefined : lairOutsiderNote(contract);
  if (contract.knownState === 'SETTLED' || contract.knownState === 'OFFERED') return undefined;
  if (
    contract.knownState !== 'ACTIVE' ||
    (contract.encounterId !== null && !contract.repeatAvailable)
  )
    return 'На эту охоту уже выходили. Выберите другое поручение.';
  // A full lair can still be taken over.
  return contract.helperSlot === 'OCCUPIED' && !contract.lair
    ? 'Место помощника занято. Выберите другое поручение.'
    : undefined;
}

function wolfDecisionOpen(contract: NonNullable<FirstHuntReadResponseDto['contract']>) {
  return (
    contract.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    contract.knownState === 'ACTIVE' &&
    contract.yourRole === 'OWNER' &&
    contract.encounterId === null &&
    !contract.yourJoinIntent &&
    !contract.whoseWolves?.outcome &&
    contract.whoseWolves?.findings.includes('bones-and-fish-guts') &&
    contract.whoseWolves.findings.includes('efim-feeds-the-pack')
  );
}

function activeHuntGuidance(
  contract: NonNullable<FirstHuntReadResponseDto['contract']>,
  currentSiteId: string | null,
  lightPhase?: ContractVisitProps['lightPhase'],
): string {
  const issuer = contract.terms.issuerLocation.siteId;
  if (contract.yourRole === 'NONE') {
    return currentSiteId === issuer
      ? `Поручение уже взяли. Можете предложить помощь. На месте оба отряда должны подтвердить готовность. ${lookup('contract.hunt.payment-rule')}`
      : 'Прибудьте к заказчику, чтобы предложить помощь.';
  }
  const objective = contract.terms.objectiveLocation.siteId;
  if (contract.instanceId === 'ci.m1.not-one-pack.01')
    return currentSiteId !== objective
      ? 'Ищите стаю Саввы на берегу Тихой Гати.'
      : contract.helperSlot === 'OCCUPIED'
        ? 'У вожака рваное ухо. Чтобы напасть, оба отряда должны подтвердить готовность.'
        : 'Присмотритесь к вожаку. Савва узнает его по рваному уху.';
  if (wolfDecisionOpen(contract))
    return currentSiteId === issuer
      ? 'Кондрат ждёт в доме старейшины. Если расскажете про Ефима, стая останется у Гати. Платы не будет.'
      : `За шкуры Кондрат даст ${rewardLabel(contract.terms.rewardQ)}. До начала боя можно оставить стаю и рассказать ему про Ефима в Северном Дворе. Тогда он не заплатит.`;
  if (
    contract.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    contract.yourRole === 'OWNER' &&
    !contract.encounterId
  )
    return currentSiteId === objective
      ? contract.whoseWolves?.findings.includes('bones-and-fish-guts')
        ? 'Расспросите пастуха Ефима о рыбьих потрохах. После начала боя пощадить стаю уже не получится.'
        : 'Можно напасть сразу или сперва осмотреться у мостков.'
      : 'Ступайте к мосткам в Тихой Гати. Там держится стая.';
  if (
    currentSiteId === objective &&
    contract.helperSlot === 'OCCUPIED' &&
    (!nightHunt(contract.instanceId) || lightPhase === 'NIGHT')
  )
    return 'Подтвердите готовность. Бой начнётся, когда оба отряда будут готовы.';
  if (nightHunt(contract.instanceId) && currentSiteId === objective)
    return lightPhase === 'NIGHT'
      ? 'Стемнело. Можно вступить в бой.'
      : 'Вы на месте. Вступить в бой можно только ночью.';
  return currentSiteId === objective
    ? 'Вы на месте. Когда будете готовы, вступите в бой.'
    : `Доберитесь до места боя («${locationLabel(objective)}»). Проверьте запас еды перед выходом.`;
}

export async function readHunt(instanceId: string | undefined) {
  const query = instanceId === undefined ? '' : `?instanceId=${encodeURIComponent(instanceId)}`;
  const response = await fetch(`${apiBaseUrl}/contracts/first-hunt${query}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (response.status === 401) return 'unauthorized' as const;
  if (!response.ok) throw new Error('Не удалось прочитать условия контракта.');
  const value: unknown = await response.json();
  if (!isFirstHuntReadResponse(value)) throw new Error('Ответ контракта имеет неверный формат.');
  return value;
}

function restoredAttempt(scope: FirstHuntScope) {
  const local = storage();
  return local ? readFirstHuntAttempt(local, scope) : undefined;
}

function attemptError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
