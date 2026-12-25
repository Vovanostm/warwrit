import { describe, expect, it, vi } from 'vitest';

import {
  WHOSE_WOLVES_INSTANCE_ID,
  isFirstHuntReadResponse,
  type FirstHuntReadResponseDto,
} from '@warwrit/protocol';
import {
  availableFirstHuntActions,
  createFirstHuntAttempt,
  firstHuntEncounterDiscoveryId,
  firstHuntAttemptKey,
  FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS,
  readFirstHuntCommandResponse,
  readFirstHuntAttempt,
  saveFirstHuntAttempt,
  shouldPollForFirstHuntActivation,
  startFirstHuntActivationPolling,
  type FirstHuntStorage,
} from './first-hunt-attempt.js';
import {
  firstHuntCommandError,
  firstHuntGuidance,
  firstHuntReadyView,
  firstHuntRoleLabel,
  firstHuntStateLabel,
  readHunt,
} from './FirstHunt.js';
import {
  canIssueEncounterIntent,
  readEncounterControlGrant,
  readEncounterProjection,
} from './renderer/projection.js';

const offer: FirstHuntReadResponseDto = {
  schemaVersion: 1,
  publicRevision: '3',
  contract: {
    instanceId: 'ci.m1.raider-standard.01',
    definitionEdition: 'first-hunt-runtime-profile-2026-10-01-v1',
    termsDigest: 'a'.repeat(64),
    terms: {
      profileId: 'first-hunt-runtime-profile-2026-10-01-v1',
      issuerId: 'npc.city-watch-contact.kamenny-brod.01',
      issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
      objectiveLocation: { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' },
      rewardQ: '100000000',
      claimPolicy: 'UNIQUE_CURRENT_BEARER',
      maximumHelpers: 1,
    },
    yourRole: 'NONE',
    knownState: 'OFFERED',
    yourJoinIntent: false,
    helperSlot: 'AVAILABLE',
    encounterId: null,
    pickupTargets: [],
    yourProof: null,
  },
};

class MemoryStorage implements FirstHuntStorage {
  readonly values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe('FIRST HUNT browser command attempts', () => {
  it('accepts only the complete public response and rejects extra or private fields', () => {
    expect(
      isFirstHuntReadResponse({ schemaVersion: 1, publicRevision: '3', contract: offer.contract }),
    ).toBe(true);
    expect(
      isFirstHuntReadResponse({
        schemaVersion: 1,
        publicRevision: '3',
        contract: { ...offer.contract, walletBalance: '100000000' },
      }),
    ).toBe(false);
    expect(
      isFirstHuntReadResponse({ ...offer, hiddenHostiles: ['world.raider.old-mill.front.01'] }),
    ).toBe(false);
  });

  it('reuses the exact owner-scoped command body without adding client authority', () => {
    const scope = { accountId: 'account-one', companyId: 'company-one' };
    const storage = new MemoryStorage();
    const attempt = createFirstHuntAttempt({
      scope,
      current: offer,
      commandId: 'accept-once',
      type: 'ACCEPT',
    });
    saveFirstHuntAttempt(storage, attempt);

    const replay = readFirstHuntAttempt(storage, scope);
    expect(replay?.body).toBe(attempt.body);
    expect(JSON.parse(attempt.body)).toEqual({
      schemaVersion: 1,
      commandId: 'accept-once',
      expectedPublicRevision: '3',
      type: 'ACCEPT',
      payload: {
        instanceId: 'ci.m1.raider-standard.01',
        termsDigest: 'a'.repeat(64),
      },
    });
    expect(readFirstHuntAttempt(storage, { ...scope, companyId: 'company-two' })).toBeUndefined();
    expect(storage.getItem(firstHuntAttemptKey(scope))).not.toBeNull();
  });

  it('keeps exact response identity and rejects malformed or private reply fields', () => {
    const accepted = {
      schemaVersion: 1,
      commandId: 'accept-once',
      ok: true,
      receiptId: 'receipt-one',
      publicRevision: '4',
    };
    expect(readFirstHuntCommandResponse(accepted, 'accept-once')).toEqual(accepted);
    expect(readFirstHuntCommandResponse(accepted, 'another-command')).toBeUndefined();
    expect(
      readFirstHuntCommandResponse({ ...accepted, walletBalance: '100000000' }, 'accept-once'),
    ).toBeUndefined();
    expect(
      readFirstHuntCommandResponse(
        {
          schemaVersion: 1,
          commandId: 'accept-once',
          ok: false,
          code: 'PRIVATE_STATE',
          publicRevision: '4',
        },
        'accept-once',
      ),
    ).toBeUndefined();
    expect(
      readFirstHuntCommandResponse(
        {
          schemaVersion: 1,
          commandId: 'accept-once',
          ok: false,
          code: 'STALE_REVISION',
          publicRevision: '4',
        },
        'accept-once',
      ),
    ).toMatchObject({ ok: false, code: 'STALE_REVISION' });
    expect(
      readFirstHuntCommandResponse(
        {
          schemaVersion: 1,
          commandId: 'accept-once',
          ok: false,
          code: 'CAPACITY',
          publicRevision: '4',
        },
        'accept-once',
      ),
    ).toMatchObject({ ok: false, code: 'CAPACITY' });
    const incomplete = {
      schemaVersion: 1,
      commandId: 'join-once',
      ok: false,
      code: 'INCOMPLETE_LOADOUT',
      publicRevision: '4',
    };
    expect(readFirstHuntCommandResponse(incomplete, 'join-once')).toEqual(incomplete);
    expect(firstHuntCommandError(incomplete.code)).toContain('щит каждому бойцу с мечом');
    expect(
      readFirstHuntCommandResponse(
        {
          schemaVersion: 1,
          commandId: 'accept-once',
          ok: false,
          code: 'INCOMPATIBLE_ACTIVITY',
          reason: 'INCOMPLETE_WEAPON_PAIR',
          publicRevision: '4',
        },
        'accept-once',
      ),
    ).toMatchObject({ ok: false, code: 'INCOMPATIBLE_ACTIVITY', reason: 'INCOMPLETE_WEAPON_PAIR' });
    expect(
      readFirstHuntCommandResponse(
        {
          schemaVersion: 1,
          commandId: 'accept-once',
          ok: false,
          code: 'CAPACITY',
          reason: 'INCOMPLETE_WEAPON_PAIR',
          publicRevision: '4',
        },
        'accept-once',
      ),
    ).toBeUndefined();
    const refusal = {
      schemaVersion: 1,
      commandId: 'offer-once',
      ok: false,
      receiptId: 'refusal-receipt',
      publicRevision: '5',
      result: 'ISSUER_REFUSED_OFFER',
    };
    expect(readFirstHuntCommandResponse(refusal, 'offer-once')).toEqual(refusal);
    expect(readFirstHuntCommandResponse(refusal, 'other-command')).toBeUndefined();
  });

  it('offers ordered wolf clues in the field and the spare report only at Kondrat’s yard', () => {
    const wolves: NonNullable<FirstHuntReadResponseDto['contract']> = {
      ...offer.contract!,
      instanceId: WHOSE_WOLVES_INSTANCE_ID,
      terms: {
        ...offer.contract!.terms,
        issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
        objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      },
      yourRole: 'OWNER',
      knownState: 'ACTIVE',
      encounterId: null,
      whoseWolves: { findings: [] },
    };
    expect(availableFirstHuntActions(wolves, 'tikhaya-gat', false)).toContain('OBSERVE');
    const current: FirstHuntReadResponseDto = { ...offer, contract: wolves };
    const attempt = createFirstHuntAttempt({
      scope: { accountId: 'account-one', companyId: 'company-one' },
      current,
      commandId: 'observe-bones',
      type: 'OBSERVE',
      findingId: 'bones-and-fish-guts',
    });
    expect(JSON.parse(attempt.body)).toMatchObject({
      type: 'OBSERVE',
      payload: { instanceId: WHOSE_WOLVES_INSTANCE_ID, findingId: 'bones-and-fish-guts' },
    });

    const informed = {
      ...wolves,
      whoseWolves: { findings: ['bones-and-fish-guts', 'efim-feeds-the-pack'] as const },
    };
    const bones = { ...wolves, whoseWolves: { findings: ['bones-and-fish-guts'] as const } };
    expect(firstHuntGuidance(bones, 'tikhaya-gat')).toContain('Расспросите пастуха Ефима');
    expect(firstHuntGuidance(bones, 'tikhaya-gat')).not.toContain('люди Обуха');
    expect(firstHuntGuidance(informed, 'tikhaya-gat')).toContain(
      'До начала боя можно оставить стаю',
    );
    const pursuit = {
      ...informed,
      encounterId: 'first',
      repeatAvailable: true,
      terminal: { effects: 'APPLIED' as const, hostileRetreated: true },
    };
    expect(firstHuntGuidance(pursuit, 'tikhaya-gat')).toContain('Перехватите уцелевших у мостков');
    expect(firstHuntGuidance(pursuit, 'severny-dvor')).not.toContain('оставить стаю');
    expect(firstHuntGuidance(informed, 'severny-dvor')).toContain('доме старейшины');
    expect(firstHuntGuidance(wolves, 'tikhaya-gat')).not.toContain('Ефима');
    expect(firstHuntGuidance({ ...informed, yourRole: 'HELPER' }, 'tikhaya-gat')).not.toContain(
      'оставить стаю',
    );
    expect(availableFirstHuntActions(informed, 'severny-dvor', false)).toContain('REPORT_SPARED');
    expect(availableFirstHuntActions(informed, 'tikhaya-gat', false)).not.toContain(
      'REPORT_SPARED',
    );
    const report = createFirstHuntAttempt({
      scope: { accountId: 'account-one', companyId: 'company-one' },
      current: { ...offer, contract: informed },
      commandId: 'report-efim',
      type: 'REPORT_SPARED',
    });
    expect(JSON.parse(report.body)).toMatchObject({
      type: 'REPORT_SPARED',
      payload: { instanceId: WHOSE_WOLVES_INSTANCE_ID },
    });
  });

  it('shows a persisted issuer refusal and removes the denied offer action', () => {
    const refused = { ...offer.contract!, issuerRefusedOffer: true };
    expect(availableFirstHuntActions(refused, 'kamenny-brod', false)).not.toContain('ACCEPT');
    expect(firstHuntStateLabel(refused)).toBe('заказчик отказал');
    expect(firstHuntGuidance(refused, 'kamenny-brod')).toContain('Кондрат отказал');
    expect(firstHuntCommandError('ISSUER_REFUSED_OFFER')).toContain('Работу ищите');
  });

  it('uses only a server-proposed local destination for proof pickup and retains it for retry', () => {
    const current: FirstHuntReadResponseDto = {
      ...offer,
      contract: {
        ...offer.contract!,
        yourRole: 'OWNER',
        knownState: 'PROOF_AVAILABLE',
        pickupTargets: [
          { containerId: 'owned-pack-7', label: 'Carried container', availableWeightG: '5000' },
        ],
      },
    };
    const contract = current.contract!;
    const actions = availableFirstHuntActions(contract, 'staraya-melnitsa', true);
    expect(actions).toContain('PICKUP');
    expect(availableFirstHuntActions(contract, 'kamenny-brod', true)).not.toContain('PICKUP');
    const storage = new MemoryStorage();
    const attempt = createFirstHuntAttempt({
      scope: { accountId: 'account-one', companyId: 'company-one' },
      current,
      commandId: 'pickup-once',
      type: 'PICKUP',
      containerId: contract.pickupTargets[0]!.containerId,
    });
    saveFirstHuntAttempt(storage, attempt);
    expect(JSON.parse(attempt.body).payload).toEqual({
      instanceId: contract.instanceId,
      toContainerId: 'owned-pack-7',
    });
    expect(
      readFirstHuntAttempt(storage, { accountId: 'account-one', companyId: 'company-one' })?.body,
    ).toBe(attempt.body);
  });

  it('enables contract actions only for the observer role, state, location, and proof custody', () => {
    const contract = offer.contract!;
    expect(availableFirstHuntActions(contract, 'kamenny-brod', false)).toEqual(['ACCEPT']);
    expect(
      availableFirstHuntActions(
        { ...contract, knownState: 'ACTIVE', helperSlot: 'AVAILABLE' },
        'kamenny-brod',
        false,
      ),
    ).toEqual(['HELP']);
    expect(
      availableFirstHuntActions(
        { ...contract, yourRole: 'OWNER', knownState: 'ACTIVE' },
        'staraya-melnitsa',
        false,
      ),
    ).toEqual(['LEAVE', 'JOIN']);
    expect(
      availableFirstHuntActions(
        { ...contract, yourRole: 'HELPER', knownState: 'ENCOUNTER_ACTIVE' },
        'staraya-melnitsa',
        true,
      ),
    ).toEqual([]);
    expect(
      availableFirstHuntActions(
        {
          ...contract,
          yourRole: 'OWNER',
          knownState: 'PROOF_HELD',
          yourProof: { itemId: 'proof-one', containerId: 'pack-one', redemption: 'UNREDEEMED' },
        },
        'kamenny-brod',
        false,
      ),
    ).toEqual(['PRESENT']);
    expect(
      availableFirstHuntActions(
        {
          ...contract,
          yourRole: 'OWNER',
          knownState: 'SETTLED',
          yourProof: { itemId: 'proof-one', containerId: 'pack-one', redemption: 'REDEEMED' },
        },
        'kamenny-brod',
        false,
      ),
    ).toEqual([]);
  });

  it('tracks paired JOIN activation independently from own JOIN acceptance', () => {
    const helperBeforeHelp = {
      ...offer.contract!,
      knownState: 'ACTIVE' as const,
      helperSlot: 'AVAILABLE' as const,
    };
    expect(availableFirstHuntActions(helperBeforeHelp, 'kamenny-brod', false)).toEqual(['HELP']);

    const helperAfterHelp = {
      ...offer.contract!,
      yourRole: 'HELPER' as const,
      knownState: 'ACTIVE' as const,
      helperSlot: 'OCCUPIED' as const,
    };
    expect(availableFirstHuntActions(helperAfterHelp, 'staraya-melnitsa', false)).toEqual([
      'LEAVE',
      'JOIN',
    ]);
    expect(shouldPollForFirstHuntActivation(helperAfterHelp)).toBe(false);

    const ownerBeforeJoin = {
      ...offer.contract!,
      yourRole: 'OWNER' as const,
      knownState: 'ACTIVE' as const,
      helperSlot: 'OCCUPIED' as const,
    };
    expect(availableFirstHuntActions(ownerBeforeJoin, 'staraya-melnitsa', false)).toEqual([
      'LEAVE',
      'JOIN',
    ]);
    const ownerAfterJoin = {
      ...ownerBeforeJoin,
      yourJoinIntent: true,
    };
    expect(shouldPollForFirstHuntActivation(ownerAfterJoin)).toBe(true);
    expect(firstHuntEncounterDiscoveryId(ownerAfterJoin)).toBeUndefined();
    expect(shouldPollForFirstHuntActivation({ ...ownerAfterJoin, yourJoinIntent: false })).toBe(
      false,
    );
    expect(FIRST_HUNT_ACTIVATION_POLL_DELAYS_MS).toEqual([3000, 6000, 12000, 24000, 30000]);

    const helperAfterJoin = {
      ...helperAfterHelp,
      knownState: 'ENCOUNTER_ACTIVE' as const,
      yourJoinIntent: true,
      encounterId: 'encounter-paired',
    };
    expect(firstHuntEncounterDiscoveryId(helperAfterJoin)).toBe('encounter-paired');
    expect(
      firstHuntEncounterDiscoveryId({ ...ownerAfterJoin, encounterId: 'encounter-paired' }),
    ).toBe('encounter-paired');
    expect(shouldPollForFirstHuntActivation(helperAfterJoin)).toBe(false);
  });

  it('discovers paired JOIN activation after more than a minute and stops polling', async () => {
    vi.useFakeTimers();
    const active: FirstHuntReadResponseDto = {
      ...offer,
      contract: {
        ...offer.contract!,
        yourRole: 'OWNER',
        knownState: 'ACTIVE',
        helperSlot: 'OCCUPIED',
        yourJoinIntent: true,
      },
    };
    const activated: FirstHuntReadResponseDto = {
      ...active,
      contract: {
        ...active.contract!,
        knownState: 'ENCOUNTER_ACTIVE',
        encounterId: 'encounter-paired-late',
      },
    };
    let reads = 0;
    const refresh = vi.fn(async () => (++reads === 5 ? activated : active));
    const onEncounterDiscovered = vi.fn();
    const stop = startFirstHuntActivationPolling({
      initialContract: active.contract!,
      refresh,
      onEncounterDiscovered,
    });

    try {
      await vi.advanceTimersByTimeAsync(75_000);

      expect(refresh).toHaveBeenCalledTimes(5);
      expect(onEncounterDiscovered).toHaveBeenCalledExactlyOnceWith('encounter-paired-late');
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(refresh).toHaveBeenCalledTimes(5);
      expect(onEncounterDiscovered).toHaveBeenCalledExactlyOnceWith('encounter-paired-late');
    } finally {
      stop();
      vi.useRealTimers();
    }
  });

  it('does not overlap refreshes and stays stopped when cleaned up during a read', async () => {
    vi.useFakeTimers();
    const active: FirstHuntReadResponseDto = {
      ...offer,
      contract: {
        ...offer.contract!,
        yourRole: 'OWNER',
        knownState: 'ACTIVE',
        helperSlot: 'OCCUPIED',
        yourJoinIntent: true,
      },
    };
    let finishRead: ((response: FirstHuntReadResponseDto) => void) | undefined;
    const refresh = vi.fn(
      () =>
        new Promise<FirstHuntReadResponseDto>((resolve) => {
          finishRead = resolve;
        }),
    );
    const stop = startFirstHuntActivationPolling({
      initialContract: active.contract!,
      refresh,
      onEncounterDiscovered: vi.fn(),
    });

    try {
      await vi.advanceTimersByTimeAsync(3_000);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);

      stop();
      finishRead!(active);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      stop();
      vi.useRealTimers();
    }
  });

  it('retains server rejection feedback after refresh and does not misstate another company’s proof', () => {
    const rejection = firstHuntCommandError('CAPACITY');
    expect(firstHuntCommandError('STALE_REVISION', 'JOIN')).toContain('отдайте приказ заново');
    expect(rejection).toBe('Для всех участников не хватает места в бою.');
    expect(firstHuntCommandError('INCOMPATIBLE_ACTIVITY')).toBe(
      'Состав компании не может сейчас участвовать в этом действии.',
    );
    expect(
      firstHuntCommandError('INCOMPATIBLE_ACTIVITY', undefined, 'INCOMPLETE_WEAPON_PAIR'),
    ).toBe('Бойцу с мечом нужен щит. Дайте ему щит или уберите меч в обоз.');
    expect(firstHuntReadyView(offer, undefined, rejection)).toMatchObject({
      status: 'ready',
      error: rejection,
    });
    expect(firstHuntReadyView(offer, undefined, undefined)).not.toHaveProperty('error');

    const heldByOther: NonNullable<FirstHuntReadResponseDto['contract']> = {
      ...offer.contract!,
      yourRole: 'OWNER',
      knownState: 'PROOF_HELD',
      yourProof: null,
    };
    expect(firstHuntRoleLabel('OWNER')).toBe('владелец поручения');
    expect(firstHuntStateLabel(heldByOther)).toBe('трофей у другого отряда');
    expect(firstHuntGuidance(heldByOther, 'kamenny-brod')).toContain(
      'Трофей забрал другой участник охоты',
    );
    expect(availableFirstHuntActions(heldByOther, 'kamenny-brod', true)).not.toContain('PRESENT');
  });

  it('gates encounter intents on the current authenticated turn grant and strict self AFK fields', () => {
    const projection = {
      version: 1 as const,
      encounterId: 'encounter-one',
      revision: 5,
      status: 'active' as const,
      round: 2,
      activationId: 'activation-one',
      actorUnitId: 'unit-one',
      deadlineAt: '2026-10-01T00:00:00.000Z',
      units: [
        { id: 'unit-one', sideId: 'side-own', q: 0, r: 0, health: 10, status: 'active' as const },
      ],
    };
    const grant = readEncounterControlGrant(
      {
        version: 1,
        encounterId: 'encounter-one',
        revision: 5,
        controllableUnitIds: ['unit-one'],
        selfAfk: true,
        resumeRequestedAfterEpoch: 3,
      },
      'encounter-one',
    );
    expect(grant?.selfAfk).toBe(true);
    expect(grant?.resumeRequestedAfterEpoch).toBe(3);
    expect(canIssueEncounterIntent(projection, grant, 'unit-one')).toBe(false);
    const activeGrant = { ...grant!, selfAfk: false, resumeRequestedAfterEpoch: null };
    expect(canIssueEncounterIntent(projection, activeGrant, 'unit-one')).toBe(true);
    expect(canIssueEncounterIntent(projection, { ...activeGrant, revision: 4 }, 'unit-one')).toBe(
      false,
    );
    expect(canIssueEncounterIntent(projection, activeGrant, 'other-unit')).toBe(false);
    expect(
      readEncounterControlGrant(
        {
          version: 1,
          encounterId: 'encounter-one',
          revision: 5,
          controllableUnitIds: ['unit-one'],
          selfAfk: true,
        },
        'encounter-one',
      ),
    ).toBeUndefined();
    expect(
      readEncounterControlGrant(
        {
          version: 1,
          encounterId: 'encounter-one',
          revision: 5,
          controllableUnitIds: ['unit-one'],
          selfAfk: true,
          resumeRequestedAfterEpoch: null,
          otherAccountAfk: false,
        },
        'encounter-one',
      ),
    ).toBeUndefined();
  });

  it('accepts only the optional detached public map and preserves old projection compatibility', () => {
    const projection = {
      version: 1,
      encounterId: 'encounter-one',
      revision: 5,
      status: 'active',
      round: 2,
      activationId: 'activation-one',
      actorUnitId: 'unit-one',
      deadlineAt: null,
      units: [{ id: 'unit-one', sideId: 'side-own', q: 0, r: 0, health: 10, status: 'active' }],
    };
    expect(readEncounterProjection(projection, 'encounter-one')?.map).toBeUndefined();
    const mapped = readEncounterProjection(
      {
        ...projection,
        map: {
          hexes: [
            { q: -1, r: 0 },
            { q: 0, r: 0 },
          ],
          blocked: [{ q: 0, r: 0 }],
        },
      },
      'encounter-one',
    );
    expect(mapped?.map?.blocked).toEqual([{ q: 0, r: 0 }]);
    expect(
      readEncounterProjection(
        {
          ...projection,
          map: {
            hexes: [
              { q: 0, r: 0 },
              { q: -1, r: 0 },
            ],
            blocked: [],
          },
        },
        'encounter-one',
      ),
    ).toBeUndefined();
    expect(
      readEncounterProjection(
        {
          ...projection,
          map: {
            hexes: [{ q: 0, r: 0 }],
            blocked: [],
            hiddenHostiles: ['unseen'],
          },
        },
        'encounter-one',
      ),
    ).toBeUndefined();
  });
});

describe('FIRST HUNT meeting offer transport', () => {
  it('loads the requested hunt and rejects unauthorized or malformed offers', async () => {
    const fetchOffer = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(offer), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...offer, privateWallet: '1' }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchOffer);
    try {
      expect(await readHunt(offer.contract!.instanceId)).toEqual(offer);
      expect(fetchOffer.mock.calls[0]![0]).toContain('?instanceId=ci.m1.raider-standard.01');
      expect(fetchOffer.mock.calls[0]![1]).toMatchObject({
        credentials: 'same-origin',
        cache: 'no-store',
      });
      expect(await readHunt(undefined)).toBe('unauthorized');
      await expect(readHunt(undefined)).rejects.toThrow('Ответ контракта имеет неверный формат.');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it('guides a fresh hunt by location and participation before terminal feedback takes over', () => {
  expect(firstHuntGuidance(offer.contract!, 'kamenny-brod')).toContain('примите контракт');
  expect(firstHuntGuidance(offer.contract!, 'staraya-melnitsa')).toContain('вернитесь к заказчику');
  const active: NonNullable<FirstHuntReadResponseDto['contract']> = {
    ...offer.contract!,
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
  };
  expect(firstHuntGuidance(active, 'kamenny-brod')).toContain('Проверьте запас еды');
  expect(firstHuntGuidance(active, 'staraya-melnitsa')).toContain('вступите в бой');
  const waiting = { ...active, yourJoinIntent: true, helperSlot: 'OCCUPIED' as const };
  expect(firstHuntGuidance(waiting, 'staraya-melnitsa')).toContain('Отряд готов к бою');
  expect(firstHuntGuidance(waiting, 'staraya-melnitsa')).toContain('подтверждения помощника');
  expect(firstHuntGuidance({ ...waiting, yourRole: 'HELPER' }, 'staraya-melnitsa')).toContain(
    'кто взял поручение',
  );
  expect(firstHuntGuidance({ ...waiting, yourJoinIntent: false }, 'staraya-melnitsa')).toContain(
    'оба отряда будут готовы',
  );
  expect(firstHuntGuidance({ ...active, knownState: 'ENCOUNTER_ACTIVE' }, null)).toContain(
    'отказаться от поручения нельзя',
  );
  const outsider = { ...active, yourRole: 'NONE' as const };
  expect(firstHuntGuidance(outsider, 'kamenny-brod')).toContain('Можете предложить помощь');
  expect(firstHuntGuidance(outsider, 'staraya-melnitsa')).toContain('Прибудьте к заказчику');
  expect(firstHuntGuidance({ ...outsider, helperSlot: 'OCCUPIED' }, 'kamenny-brod')).toContain(
    'Место помощника занято',
  );
  const admitted = { ...outsider, encounterId: 'past-battle', repeatAvailable: false };
  expect(firstHuntStateLabel(admitted)).toBe('принят другой компанией');
  expect(firstHuntGuidance(admitted, 'kamenny-brod')).toBe(
    'На эту охоту уже выходили. Выберите другое поручение.',
  );
  expect(availableFirstHuntActions(admitted, 'kamenny-brod', false)).toEqual([]);
  const lost = { ...admitted, repeatAvailable: true };
  expect(availableFirstHuntActions(lost, 'kamenny-brod', false)).toEqual(['HELP']);
  expect(firstHuntGuidance(lost, 'kamenny-brod')).toContain('Можете предложить помощь');
  // Its owner left: a new company takes the job without inheriting the old battle.
  const reopened = { ...lost, knownState: 'OFFERED' as const };
  expect(availableFirstHuntActions(reopened, 'kamenny-brod', false)).toEqual(['ACCEPT']);
  expect(firstHuntEncounterDiscoveryId(reopened)).toBeUndefined();
  const successor = { ...lost, yourRole: 'OWNER' as const };
  expect(firstHuntEncounterDiscoveryId(successor)).toBeUndefined();
  expect(firstHuntGuidance(successor, 'staraya-melnitsa')).not.toContain('снова');
  for (const yourRole of ['OWNER', 'HELPER'] as const) {
    const settled = { ...active, yourRole, knownState: 'SETTLED' as const };
    expect(availableFirstHuntActions(settled, 'kamenny-brod', false)).toEqual([]);
    expect(firstHuntStateLabel(settled)).toBe('поручение выполнено');
    expect(firstHuntGuidance(settled, 'kamenny-brod')).toBe(
      'Заказчик уже заплатил за этот трофей.',
    );
    expect(firstHuntGuidance({ ...settled, rewardReceived: true }, 'kamenny-brod')).toContain(
      'Ваш отряд получил',
    );
  }
});

it('distinguishes pending and saved retreat from a fresh JOIN or reward', () => {
  const pending: NonNullable<FirstHuntReadResponseDto['contract']> = {
    ...offer.contract!,
    yourRole: 'HELPER',
    knownState: 'ACTIVE',
    encounterId: 'saved-battle',
    terminal: { effects: 'PENDING', hostileRetreated: true },
  };
  expect(firstHuntStateLabel(pending)).toContain('сохраняем последствия');
  expect(firstHuntGuidance(pending, 'staraya-melnitsa')).toContain('ещё не сохранены');
  expect(availableFirstHuntActions(pending, 'staraya-melnitsa', true)).toEqual([]);
  expect(firstHuntEncounterDiscoveryId(pending)).toBe('saved-battle');
  const applied = { ...pending, terminal: { effects: 'APPLIED' as const, hostileRetreated: true } };
  expect(firstHuntStateLabel(applied)).toBe('охота не завершена');
  expect(firstHuntGuidance(applied, 'staraya-melnitsa')).toContain('Противники ушли живыми');
  expect(firstHuntGuidance(applied, 'staraya-melnitsa')).toContain(
    'Повторная попытка пока недоступна',
  );
  expect(availableFirstHuntActions(applied, 'staraya-melnitsa', true)).toEqual(['LEAVE']);
  expect(firstHuntEncounterDiscoveryId(applied)).toBeUndefined();
});

it('offers a saved hunt repeat, polls fresh consent and discovers only the new battle', async () => {
  const saved: NonNullable<FirstHuntReadResponseDto['contract']> = {
    ...offer.contract!,
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
    encounterId: 'previous-battle',
    terminal: { effects: 'APPLIED', hostileRetreated: true },
    repeatAvailable: true,
  };
  expect(isFirstHuntReadResponse({ ...offer, contract: saved })).toBe(true);
  expect(
    isFirstHuntReadResponse({ ...offer, contract: { ...saved, repeatAvailable: 'yes' } }),
  ).toBe(false);
  expect(availableFirstHuntActions(saved, 'staraya-melnitsa', false)).toEqual(['LEAVE', 'JOIN']);
  expect(firstHuntGuidance(saved, 'staraya-melnitsa')).toContain('Можно вступить в бой снова');
  expect(firstHuntGuidance(saved, 'kamenny-brod')).toContain('вернитесь');
  expect(firstHuntEncounterDiscoveryId(saved)).toBeUndefined();
  const waiting = { ...saved, yourJoinIntent: true };
  expect(shouldPollForFirstHuntActivation(waiting)).toBe(true);
  expect(availableFirstHuntActions(waiting, 'staraya-melnitsa', false)).toEqual(['LEAVE']);
  expect(firstHuntGuidance(waiting, 'staraya-melnitsa')).toContain('Ожидаем подтверждения');
  const expired = { ...saved, joinConfirmationExpired: true as const };
  expect(shouldPollForFirstHuntActivation(expired)).toBe(false);
  expect(availableFirstHuntActions(expired, 'staraya-melnitsa', false)).toEqual(['LEAVE', 'JOIN']);
  expect(firstHuntGuidance(expired, 'staraya-melnitsa')).toContain('снова подтвердите готовность');
  const nightHunt = { ...saved, instanceId: 'ci.m1.mill-beast.01' as const };
  expect(firstHuntGuidance(nightHunt, 'staraya-melnitsa', 'DAY')).toContain(
    'Последствия боя сохранены. Попробуйте снова после заката.',
  );
  expect(
    firstHuntGuidance({ ...nightHunt, joinConfirmationExpired: true }, 'staraya-melnitsa', 'DAY'),
  ).toContain('После заката снова подтвердите готовность');
  expect(firstHuntGuidance(nightHunt, 'staraya-melnitsa', 'NIGHT')).toContain(
    'Можно вступить в бой снова',
  );
  vi.useFakeTimers();
  try {
    const discovered = vi.fn();
    const { terminal: _terminal, ...nextContract } = waiting;
    const stop = startFirstHuntActivationPolling({
      initialContract: waiting,
      refresh: async () => ({
        ...offer,
        contract: {
          ...nextContract,
          encounterId: 'next-battle',
          knownState: 'ENCOUNTER_ACTIVE',
          repeatAvailable: false,
        },
      }),
      onEncounterDiscovered: discovered,
    });
    await vi.advanceTimersByTimeAsync(3000);
    expect(discovered).toHaveBeenCalledWith('next-battle');
    stop();
  } finally {
    vi.useRealTimers();
  }
  const pending = {
    ...saved,
    terminal: { effects: 'PENDING' as const, hostileRetreated: true },
    repeatAvailable: false,
  };
  expect(availableFirstHuntActions(pending, 'staraya-melnitsa', false)).toEqual([]);
});
