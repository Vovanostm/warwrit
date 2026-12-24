import {
  FIRST_HUNT_INSTANCE_ID,
  WHOSE_WOLVES_INSTANCE_ID,
  isFirstHuntCommand,
  type FirstHuntCommandDto,
  type FirstHuntCommandResponseDto,
  type FirstHuntContractViewDto,
  type FirstHuntReadResponseDto,
} from '@warwrit/protocol';

export interface FirstHuntScope {
  readonly accountId: string;
  readonly companyId: string;
  /** Hunts after FIRST HUNT keep their own pending attempt. */
  readonly instanceId?: string;
}

export interface FirstHuntAttempt {
  readonly scope: FirstHuntScope;
  readonly request: FirstHuntCommandDto;
  readonly body: string;
}

export interface FirstHuntStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS = Object.freeze([
  3_000, 6_000, 12_000, 24_000, 30_000,
]);

export function shouldPollForFirstHuntActivation(contract: FirstHuntContractViewDto): boolean {
  return (
    contract.knownState === 'ACTIVE' &&
    contract.yourRole !== 'NONE' &&
    contract.yourJoinIntent &&
    (contract.encounterId === null || contract.repeatAvailable === true)
  );
}

export function startFirstHuntActivationPolling(input: {
  readonly initialContract: FirstHuntContractViewDto;
  readonly refresh: () => Promise<FirstHuntReadResponseDto | undefined>;
  readonly onEncounterDiscovered: (encounterId: string) => void;
}): () => void {
  let contract: FirstHuntContractViewDto | undefined = input.initialContract;
  let delayIndex = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const schedule = () => {
    if (stopped || !contract || !shouldPollForFirstHuntActivation(contract)) return;
    const delay =
      FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS[
        Math.min(delayIndex, FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS.length - 1)
      ]!;
    timer = setTimeout(() => {
      timer = undefined;
      void poll();
    }, delay);
  };

  const poll = async () => {
    if (stopped || !contract || !shouldPollForFirstHuntActivation(contract)) return;

    let response: FirstHuntReadResponseDto | undefined;
    try {
      response = await input.refresh();
    } catch {
      // Keep the last confirmed JOIN state and retry after the capped backoff.
    }
    if (stopped) return;
    if (response) contract = response.contract ?? undefined;
    if (!contract) return;

    const encounterId = firstHuntEncounterDiscoveryId(contract);
    if (encounterId) {
      input.onEncounterDiscovered(encounterId);
      return;
    }
    if (!shouldPollForFirstHuntActivation(contract)) return;

    delayIndex = Math.min(delayIndex + 1, FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS.length - 1);
    schedule();
  };

  schedule();
  return () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
}

export function firstHuntEncounterDiscoveryId(
  contract: FirstHuntContractViewDto,
): string | undefined {
  // A company that took over after someone else's battle has no terminal summary of it.
  const finished =
    contract.terminal === undefined
      ? contract.repeatAvailable === true ||
        !['ACTIVE', 'ENCOUNTER_ACTIVE'].includes(contract.knownState)
      : contract.terminal.effects === 'APPLIED';
  return finished ? undefined : (contract.encounterId ?? undefined);
}

export function firstHuntAttemptKey(scope: FirstHuntScope): string {
  const base = `warwrit:first-hunt:v1:${encodeURIComponent(scope.accountId)}:${encodeURIComponent(scope.companyId)}`;
  return scope.instanceId === undefined || scope.instanceId === FIRST_HUNT_INSTANCE_ID
    ? base
    : `${base}:${encodeURIComponent(scope.instanceId)}`;
}

export function createFirstHuntAttempt(input: {
  readonly scope: FirstHuntScope;
  readonly current: FirstHuntReadResponseDto;
  readonly commandId: string;
  readonly type: FirstHuntCommandDto['type'];
  readonly containerId?: string;
  readonly findingId?: 'bones-and-fish-guts' | 'efim-feeds-the-pack';
  /** The owner does not wait for its helper any longer. */
  readonly withoutHelper?: boolean;
}): FirstHuntAttempt {
  const contract = input.current.contract;
  if (!contract) throw new TypeError('The FIRST HUNT contract is unavailable');
  const instanceId = contract.instanceId;
  let request: FirstHuntCommandDto;
  if (input.type === 'ACCEPT' || input.type === 'HELP') {
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: input.type,
      payload: { instanceId, termsDigest: contract.termsDigest },
    };
  } else if (input.type === 'PICKUP') {
    if (!input.containerId) throw new TypeError('A destination container is required');
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: 'PICKUP',
      payload: { instanceId, toContainerId: input.containerId },
    };
  } else if (input.type === 'OBSERVE') {
    if (!input.findingId) throw new TypeError('A quest finding is required');
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: 'OBSERVE',
      payload: { instanceId, findingId: input.findingId },
    };
  } else if (input.type === 'REPORT_SPARED') {
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: 'REPORT_SPARED',
      payload: { instanceId },
    };
  } else if (input.type === 'JOIN') {
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: 'JOIN',
      payload: { instanceId, ...(input.withoutHelper && { withoutHelper: true }) },
    };
  } else {
    request = {
      schemaVersion: 1,
      commandId: input.commandId,
      expectedPublicRevision: input.current.publicRevision,
      type: input.type,
      payload: { instanceId },
    };
  }
  const body = JSON.stringify(request);
  return Object.freeze({ scope: Object.freeze({ ...input.scope }), request, body });
}

export function availableFirstHuntActions(
  contract: FirstHuntContractViewDto,
  currentSiteId: string | null,
  hasPickupTarget: boolean,
): readonly FirstHuntCommandDto['type'][] {
  if (contract.terminal?.effects === 'PENDING') return [];
  const actions: FirstHuntCommandDto['type'][] = [];
  const atIssuer = currentSiteId === contract.terms.issuerLocation.siteId;
  const atObjective = currentSiteId === contract.terms.objectiveLocation.siteId;

  // The reward of a lair stays open while nobody fights there, and it can be taken on the spot.
  const claimable =
    contract.lair && (atIssuer || atObjective)
      ? contract.knownState === 'OFFERED' ||
        (contract.knownState === 'ACTIVE' &&
          (contract.encounterId === null || contract.repeatAvailable === true))
      : atIssuer && contract.knownState === 'OFFERED';
  if (
    contract.yourRole === 'NONE' &&
    claimable &&
    contract.issuerRefusedOffer !== true &&
    !contract.heavy?.refusal
  )
    actions.push('ACCEPT');
  const whoseWolves = contract.whoseWolves;
  const bonesObserved = whoseWolves?.findings.includes('bones-and-fish-guts') === true;
  const efimObserved = whoseWolves?.findings.includes('efim-feeds-the-pack') === true;
  if (
    contract.instanceId === WHOSE_WOLVES_INSTANCE_ID &&
    contract.yourRole === 'OWNER' &&
    whoseWolves?.outcome === undefined &&
    contract.encounterId === null
  ) {
    if (atObjective && !bonesObserved) actions.push('OBSERVE');
    else if (atObjective && bonesObserved && !efimObserved) actions.push('OBSERVE');
    if (atIssuer && bonesObserved && efimObserved) actions.push('REPORT_SPARED');
  }

  if (
    contract.yourRole === 'NONE' &&
    atIssuer &&
    contract.knownState === 'ACTIVE' &&
    contract.helperSlot === 'AVAILABLE' &&
    !(contract.instanceId === WHOSE_WOLVES_INSTANCE_ID && contract.whoseWolves?.outcome) &&
    (contract.encounterId === null || contract.repeatAvailable === true)
  )
    actions.push('HELP');
  if (
    (contract.yourRole === 'HELPER' &&
      contract.knownState !== 'ENCOUNTER_ACTIVE' &&
      contract.knownState !== 'EXPIRED' &&
      contract.knownState !== 'SETTLED') ||
    // An owner may leave a lost hunt, but not with the trophy in its own or a partner's hands.
    (contract.yourRole === 'OWNER' &&
      (contract.knownState === 'ACTIVE' || contract.knownState === 'PROOF_AVAILABLE') &&
      !(contract.instanceId === WHOSE_WOLVES_INSTANCE_ID && contract.whoseWolves?.outcome))
  )
    actions.push('LEAVE');
  if (
    contract.yourRole !== 'NONE' &&
    atObjective &&
    contract.knownState === 'ACTIVE' &&
    !(contract.instanceId === WHOSE_WOLVES_INSTANCE_ID && contract.whoseWolves?.outcome) &&
    !contract.yourJoinIntent &&
    (contract.encounterId === null || contract.repeatAvailable === true)
  )
    actions.push('JOIN');
  if (
    contract.yourRole !== 'NONE' &&
    atObjective &&
    contract.knownState === 'PROOF_AVAILABLE' &&
    hasPickupTarget
  )
    actions.push('PICKUP');
  if (
    contract.yourProof?.redemption === 'UNREDEEMED' &&
    atIssuer &&
    contract.knownState === 'PROOF_HELD'
  )
    actions.push('PRESENT');
  return Object.freeze(actions);
}

export function saveFirstHuntAttempt(storage: FirstHuntStorage, attempt: FirstHuntAttempt): void {
  storage.setItem(
    firstHuntAttemptKey(attempt.scope),
    JSON.stringify({
      version: 1,
      accountId: attempt.scope.accountId,
      companyId: attempt.scope.companyId,
      body: attempt.body,
    }),
  );
}

export function clearFirstHuntAttempt(storage: FirstHuntStorage, scope: FirstHuntScope): void {
  storage.removeItem(firstHuntAttemptKey(scope));
}

export function readFirstHuntAttempt(
  storage: FirstHuntStorage,
  scope: FirstHuntScope,
): FirstHuntAttempt | undefined {
  try {
    const value = storage.getItem(firstHuntAttemptKey(scope));
    if (!value) return undefined;
    const envelope: unknown = JSON.parse(value);
    if (
      !isRecord(envelope) ||
      envelope['version'] !== 1 ||
      envelope['accountId'] !== scope.accountId ||
      envelope['companyId'] !== scope.companyId ||
      typeof envelope['body'] !== 'string'
    )
      throw new TypeError('Invalid FIRST HUNT attempt');
    const request: unknown = JSON.parse(envelope['body']);
    if (!isFirstHuntCommand(request) || JSON.stringify(request) !== envelope['body'])
      throw new TypeError('Invalid FIRST HUNT request');
    return Object.freeze({
      scope: Object.freeze({ ...scope }),
      request,
      body: envelope['body'],
    });
  } catch {
    try {
      storage.removeItem(firstHuntAttemptKey(scope));
    } catch {
      return undefined;
    }
    return undefined;
  }
}

const rejectedCodes = new Set([
  'INVALID_COMMAND',
  'NOT_AUTHORIZED',
  'NOT_AVAILABLE',
  'STALE_REVISION',
  'TERMS_CHANGED',
  'INCOMPATIBLE_ACTIVITY',
  'INCOMPLETE_LOADOUT',
  'JOIN_CONFIRMATION_EXPIRED',
  'CAPACITY',
  'INSUFFICIENT_FUNDS',
  'ORDER_EXPIRED',
  'RENOWN_TOO_LOW',
  'ISSUER_DISTRUST',
  'OTHER_SIDE',
]);

/** Accept only the stored command's exact public reply shape and identity. */
export function readFirstHuntCommandResponse(
  value: unknown,
  commandId: string,
): FirstHuntCommandResponseDto | undefined {
  if (
    !isRecord(value) ||
    value['schemaVersion'] !== 1 ||
    value['commandId'] !== commandId ||
    typeof value['publicRevision'] !== 'string' ||
    !/^(0|[1-9][0-9]*)$/.test(value['publicRevision'])
  )
    return undefined;
  if (
    value['ok'] === true &&
    Object.keys(value).length === 5 &&
    typeof value['receiptId'] === 'string' &&
    value['receiptId'].length > 0
  )
    return value as unknown as FirstHuntCommandResponseDto;
  if (
    value['ok'] === false &&
    Object.keys(value).length === 6 &&
    typeof value['receiptId'] === 'string' &&
    value['receiptId'].length > 0 &&
    value['result'] === 'ISSUER_REFUSED_OFFER'
  )
    return value as unknown as FirstHuntCommandResponseDto;
  if (
    value['ok'] === false &&
    typeof value['code'] === 'string' &&
    rejectedCodes.has(value['code']) &&
    ((Object.keys(value).length === 5 && !Object.hasOwn(value, 'reason')) ||
      (Object.keys(value).length === 6 &&
        value['code'] === 'INCOMPATIBLE_ACTIVITY' &&
        value['reason'] === 'INCOMPLETE_WEAPON_PAIR'))
  )
    return value as unknown as FirstHuntCommandResponseDto;
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
