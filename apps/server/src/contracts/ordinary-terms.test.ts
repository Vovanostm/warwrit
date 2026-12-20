import { describe, expect, it } from 'vitest';

import {
  MILL_DESCENT_KIT_INITIAL_STOCK,
  MILL_DESCENT_KIT_PRICE_Q,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractProfileVersion,
  ordinaryContractTerms,
  prepareOrdinaryContractCommand,
  readOrdinaryContractState,
} from '@warwrit/game-core';

import { contractView } from './ordinary.js';

const profile = ordinaryContractProfile('ci.m1.lost-scout.01')!;
const issuer = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const bank = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
const gates = {
  DAYLIGHT: true,
  RAIDERS_DEFEATED: false,
  BEAST_DEFEATED: false,
  LIVING_MILL_BEAST_AT_NIGHT: false,
  HERBALIST_PRESENT: true,
  HERBALIST_EXILED: false,
};

function acceptedState() {
  const result = prepareOrdinaryContractCommand(
    profile,
    ordinaryContractGenesis(profile),
    { type: 'ACCEPT' },
    {
      companyId: 'company-a',
      standingAt: issuer,
      atTick: '10',
      expectedRevision: '0',
      sourceEventId: 'accept-1',
      gates,
      battleStarted: false,
    },
  );
  if (result.kind !== 'PREPARED') throw new Error('expected accepted state');
  return result.next;
}

describe('ordinary accepted term projection', () => {
  it('projects the authored outdoor venues separately from paid issuer steps', () => {
    const dragged = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const sidor = ordinaryContractProfile('ci.m1.man-by-road.01')!;
    const projected = (profile: typeof dragged) =>
      contractView(profile, ordinaryContractGenesis(profile), undefined, null, gates, false).steps;
    expect(
      projected(dragged)
        .filter(({ venue }) => venue === 'OUTDOORS')
        .map(({ stepId }) => stepId),
    ).toEqual(['leave-flour']);
    const rescue = projected(sidor);
    expect(rescue.filter(({ venue }) => venue === 'OUTDOORS').map(({ stepId }) => stepId)).toEqual([
      'deliver-on-foot-after-exile',
      'deliver-on-stretcher-after-exile',
    ]);
    expect(rescue.find(({ stepId }) => stepId === 'walk-with-stops')?.terrainTarget).toBeDefined();
  });

  it('shows only the rescue actions taken when both branches record Nastya’s arrival', () => {
    const rescue = ordinaryContractProfile('ci.m1.stretcher-and-sword.01')!;
    let state = ordinaryContractGenesis(rescue);
    function advance(stepId: string | null, sourceEventId: string, atVillage = false) {
      const result = prepareOrdinaryContractCommand(
        rescue,
        state,
        stepId ? { type: 'STEP', stepId } : { type: 'ACCEPT' },
        {
          companyId: 'company-a',
          standingAt: atVillage ? rescue.issuerPlace : issuer,
          atTick: '100',
          expectedRevision: state.revision,
          sourceEventId,
          gates,
          battleStarted: false,
        },
      );
      if (result.kind !== 'PREPARED') throw new Error(`Cannot prepare ${stepId ?? 'accept'}`);
      state = result.next;
    }
    advance(null, 'accept', true);
    advance('search-road', 'find');
    advance('take-only-nastya', 'child');
    advance('deliver-only-nastya', 'delivery', true);
    const view = contractView(rescue, state, 'company-a', rescue.issuerPlace, gates, false, '100');

    expect(view.steps.find(({ stepId }) => stepId === 'deliver-only-nastya')).toMatchObject({
      doneByYou: true,
    });
    const road = (viewer: string, place: typeof issuer) =>
      contractView(rescue, state, viewer, place, gates, false, '101').steps.find(
        (step) => step.stepId === 'inspect-return-road',
      );
    expect(road('stranger', issuer)).toBeUndefined();
    expect(road('company-a', rescue.issuerPlace)).toMatchObject({
      blocker: 'WRONG_PLACE',
      doneByYou: false,
    });
    expect(road('company-a', rescue.issuerPlace)?.findingTextKey).toBeUndefined();
    expect(road('company-a', issuer)).toMatchObject({ blocker: null, doneByYou: false });
    advance('inspect-return-road', 'observed');
    expect(road('company-a', rescue.issuerPlace)).toMatchObject({
      doneByYou: true,
      findingTextKey:
        'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.luka-death-observed',
    });
    expect(road('stranger', issuer)).toBeUndefined();
    for (const id of ['pick-up-nastya', 'deliver-nastya', 'deliver-luka']) {
      const step = view.steps.find(({ stepId }) => stepId === id);
      expect(step?.doneByYou).toBe(false);
      expect(step?.findingTextKey).toBeUndefined();
    }
  });

  it('projects the retained V1 separate Luka carrier return after the child carrier settles', () => {
    const rescue = ordinaryContractProfile('ci.m1.stretcher-and-sword.01')!;
    const journey = issuer;
    const village = rescue.issuerPlace;
    let commandNumber = 0;
    let state = ordinaryContractGenesis(rescue);
    const prepare = (
      from: typeof state,
      companyId: string,
      standingAt: typeof issuer,
      action: string,
    ) => {
      const commandNumberForAttempt = commandNumber++;
      return prepareOrdinaryContractCommand(
        rescue,
        from,
        action === 'ACCEPT' || action === 'HELP'
          ? { type: action }
          : { type: 'STEP', stepId: action },
        {
          companyId,
          standingAt,
          atTick: String(10 + commandNumberForAttempt),
          expectedRevision: from.revision,
          sourceEventId: `v1-split-rescue-${commandNumberForAttempt}`,
          gates,
          battleStarted: false,
        },
      );
    };
    const advance = (companyId: string, standingAt: typeof issuer, action: string) => {
      const result = prepare(state, companyId, standingAt, action);
      if (result.kind !== 'PREPARED') throw new Error(`expected ${action}: ${result.code}`);
      state = readOrdinaryContractState(rescue, result.next);
      return result;
    };

    advance('company-a', village, 'ACCEPT');
    advance('company-b', village, 'HELP');
    advance('company-a', journey, 'search-road');
    advance('company-b', journey, 'search-road');
    const found = state;
    const luka = prepare(found, 'company-a', journey, 'carry-both');
    const child = prepare(found, 'company-b', journey, 'take-only-nastya');
    if (luka.kind !== 'PREPARED' || child.kind !== 'PREPARED')
      throw new Error('expected retained V1 split pickups');
    const bothPassengers = prepare(luka.next, 'company-a', journey, 'pick-up-nastya');
    if (bothPassengers.kind !== 'PREPARED')
      throw new Error('expected company-a to carry both rescued travellers');
    expect(
      contractView(rescue, bothPassengers.next, 'company-a', journey, gates, false)
        .yourTravelFoodPersons,
    ).toBe(2);
    expect(
      contractView(rescue, bothPassengers.next, 'company-b', journey, gates, false)
        .yourTravelFoodPersons,
    ).toBeUndefined();
    state = readOrdinaryContractState(rescue, {
      ...luka.next,
      revision: '6',
      custody: [...luka.next.custody, ...child.next.custody],
      facts: [
        ...luka.next.facts,
        ...child.next.facts
          .slice(found.facts.length)
          .map((fact) => ({ ...fact, sourceEventId: 'legacy-v1-split-pickup' })),
      ],
    });

    const settlementTick = String(10 + commandNumber);
    const settlement = prepare(state, 'company-b', village, 'deliver-only-nastya');
    if (settlement.kind !== 'PREPARED') throw new Error('expected child carrier settlement');
    expect(settlement.payout).toEqual({ companyId: 'company-b', rewardQ: '90000000' });
    state = readOrdinaryContractState(rescue, settlement.next);
    expect(state.outcome).toMatchObject({ kind: 'SUCCESS', companyId: 'company-b' });

    const onJourney = contractView(rescue, state, 'company-a', journey, gates, false);
    expect(onJourney.yourCustody).toEqual(['person.luka.01']);
    expect(onJourney.yourTravelFoodPersons).toBe(1);
    expect(onJourney).not.toHaveProperty('yourCompletionTick');
    expect(onJourney.steps.find((step) => step.stepId === 'deliver-luka')).toMatchObject({
      blocker: 'WRONG_PLACE',
      doneByYou: false,
    });
    const atIssuer = contractView(rescue, state, 'company-a', village, gates, false);
    expect(atIssuer.steps.find((step) => step.stepId === 'deliver-luka')).toMatchObject({
      blocker: null,
      doneByYou: false,
    });

    const returnedLuka = prepare(state, 'company-a', village, 'deliver-luka');
    if (returnedLuka.kind !== 'PREPARED') throw new Error('expected retained Luka handover');
    expect(returnedLuka.payout).toBeNull();
    const settledOutcome = state.outcome;
    state = readOrdinaryContractState(rescue, returnedLuka.next);
    expect(state.outcome).toEqual(settledOutcome);
    expect(contractView(rescue, state, 'company-a', village, gates, false)).toMatchObject({
      yourCustody: [],
    });
    expect(
      contractView(rescue, state, 'company-a', village, gates, false).yourTravelFoodPersons,
    ).toBeUndefined();
    expect(contractView(rescue, state, 'company-a', village, gates, false)).not.toHaveProperty(
      'yourCompletionTick',
    );
    expect(contractView(rescue, state, 'company-b', village, gates, false)).toMatchObject({
      yourCustody: [],
      yourCompletionTick: settlementTick,
    });
  });

  it('keeps the mowers-or-bandits truth hidden in both sealed tracks editions', () => {
    for (const definitionId of [
      'ct.m1.tracks-over-tracks.kosars.v1',
      'ct.m1.tracks-over-tracks.bandits.v1',
    ]) {
      const scenario = ordinaryContractProfileVersion('ci.m1.tracks-over-tracks.01', definitionId)!;
      const view = contractView(
        scenario,
        ordinaryContractGenesis(scenario),
        undefined,
        null,
        gates,
        false,
      );
      expect(view.issuerRoleId).toBe('city-watch-contact');
      expect(view.rewardQ).toBe('40000000');
      expect(view.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
    }
  });

  it('exposes the finite price and stock only on the new quiet-rescue terms', () => {
    const current = ordinaryContractProfile('ci.m1.voice-under-boards.01')!;
    const legacy = ordinaryContractProfileVersion(
      'ci.m1.voice-under-boards.01',
      'ct.m1.voice-under-boards.v1',
    )!;
    const stock = {
      revision: '0',
      quantity: MILL_DESCENT_KIT_INITIAL_STOCK,
      priceQ: MILL_DESCENT_KIT_PRICE_Q,
    };
    expect(
      contractView(
        current,
        ordinaryContractGenesis(current),
        undefined,
        null,
        gates,
        false,
        '0',
        true,
        stock,
      ).materialOffer,
    ).toEqual({
      itemId: 'mill-descent-kit',
      contents: 'lantern-rope-support-boards',
      priceQ: MILL_DESCENT_KIT_PRICE_Q,
      stock: MILL_DESCENT_KIT_INITIAL_STOCK,
      revision: '0',
    });
    expect(
      contractView(
        legacy,
        ordinaryContractGenesis(legacy),
        undefined,
        null,
        gates,
        false,
        '0',
        true,
        stock,
      ).materialOffer,
    ).toBeUndefined();
  });

  it('keeps both light-sack scenarios indistinguishable before their clues', () => {
    const stepProjections = [
      'ct.m1.light-sack.measure-error.v1',
      'ct.m1.light-sack.damp-rye.v1',
    ].map((definitionId) => {
      const scenario = ordinaryContractProfileVersion('ci.m1.light-sack.01', definitionId)!;
      const genesis = ordinaryContractGenesis(scenario);
      const accepted = prepareOrdinaryContractCommand(
        scenario,
        genesis,
        { type: 'ACCEPT' },
        {
          companyId: 'company-a',
          standingAt: issuer,
          atTick: '10',
          expectedRevision: genesis.revision,
          sourceEventId: `accept-${definitionId}`,
          gates,
        },
      );
      if (accepted.kind !== 'PREPARED') throw new Error('expected accepted light-sack terms');

      const view = contractView(
        scenario,
        accepted.next,
        'company-a',
        { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
        gates,
        false,
      );
      expect(view.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
      return view.steps;
    });

    expect(stepProjections[0]).toEqual(stepProjections[1]);
  });

  it('hides the light-sack truth until the participant records its clue', () => {
    const profile = ordinaryContractProfileVersion(
      'ci.m1.light-sack.01',
      'ct.m1.light-sack.damp-rye.v1',
    )!;
    const farm = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const genesis = ordinaryContractGenesis(profile);
    const offered = contractView(profile, genesis, undefined, null, gates, false);
    expect(offered.steps.every((step) => step.findingTextKey === undefined)).toBe(true);

    const accepted = prepareOrdinaryContractCommand(
      profile,
      genesis,
      { type: 'ACCEPT' },
      {
        companyId: 'company-a',
        standingAt: issuer,
        atTick: '10',
        expectedRevision: genesis.revision,
        sourceEventId: 'accept-light-sack',
        gates,
      },
    );
    if (accepted.kind !== 'PREPARED') throw new Error('expected accepted light-sack terms');
    const beforeClue = contractView(profile, accepted.next, 'company-a', farm, gates, false);
    expect(beforeClue.steps.every((step) => step.findingTextKey === undefined)).toBe(true);

    const clue = prepareOrdinaryContractCommand(
      profile,
      accepted.next,
      { type: 'STEP', stepId: 'inspect-granary' },
      {
        companyId: 'company-a',
        standingAt: farm,
        atTick: '11',
        expectedRevision: accepted.next.revision,
        sourceEventId: 'inspect-light-sack-granary',
        gates,
      },
    );
    if (clue.kind !== 'PREPARED') throw new Error('expected the granary clue');
    const afterClue = contractView(profile, clue.next, 'company-a', farm, gates, false);
    expect(afterClue.steps.find((step) => step.stepId === 'inspect-granary')).toMatchObject({
      doneByYou: true,
      findingTextKey: 'contract.ci.m1.light-sack.01.result.light-sack.dry-grain-clue',
    });
    const stranger = contractView(profile, clue.next, 'company-b', farm, gates, false);
    expect(stranger.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
  });

  it.each([
    ['helper', 'report-tikhon', 'tikhon-only'],
    ['owner', 'report-both', 'tikhon-and-collector'],
  ] as const)(
    'keeps the receipt findings and %s report private (%s)',
    (reporter, report, ending) => {
      const receipts = ordinaryContractProfile('ci.m1.two-receipts.01')!;
      let state = ordinaryContractGenesis(receipts);
      const view = (companyId: string) =>
        contractView(receipts, state, companyId, receipts.issuerPlace, gates, false);
      const findings = (companyId: string) =>
        view(companyId).steps.flatMap((step) => (step.findingTextKey ? [step.findingTextKey] : []));
      const key = (name: string) => `contract.ci.m1.two-receipts.01.result.two-receipts.${name}`;
      function apply(companyId: string, action: string) {
        return prepareOrdinaryContractCommand(
          receipts,
          state,
          action === 'ACCEPT' || action === 'HELP'
            ? { type: action }
            : { type: 'STEP', stepId: action },
          {
            companyId,
            standingAt:
              action === 'ask-ledger' || action === 'ask-gordey' ? issuer : receipts.issuerPlace,
            atTick: String(10 + Number(state.revision)),
            expectedRevision: state.revision,
            sourceEventId: `two-receipts-${companyId}-${action}`,
            gates,
          },
        );
      }
      function advance(companyId: string, action: string) {
        const result = apply(companyId, action);
        if (result.kind !== 'PREPARED') throw new Error(`expected ${action}, got ${result.code}`);
        state = result.next;
      }
      advance('owner', 'ACCEPT');
      advance('helper', 'HELP');
      expect(findings('owner')).toEqual([]);
      advance('owner', 'inspect-receipt');
      expect(view('owner').steps.find((step) => step.stepId === 'inspect-receipt')).toMatchObject({
        doneByYou: true,
        findingTextKey: key('smudged-seal'),
      });
      expect(findings('helper')).toEqual([]);
      expect(apply('helper', 'ask-ledger')).toMatchObject({
        kind: 'REJECTED',
        code: 'MISSING_EVIDENCE',
      });
      if (reporter === 'helper') advance('helper', 'inspect-receipt');
      advance(reporter, 'ask-ledger');
      advance(reporter, 'ask-gordey');
      const evidence = [key('smudged-seal'), key('empty-ledger'), key('stolen-badge')];
      expect(findings(reporter)).toEqual(evidence);
      advance(reporter, report);
      expect(view(reporter).completedByYou).toBe(true);
      expect(findings(reporter)).toEqual([...evidence, key(ending)]);
      const other = reporter === 'helper' ? 'owner' : 'helper';
      expect(view(other).completedByYou).toBe(false);
      expect(findings(other)).toEqual(other === 'owner' ? [key('smudged-seal')] : []);
      expect(findings('stranger')).toEqual([]);
    },
  );

  it('publishes the resolved empty-watch camp state without publishing its private evidence', () => {
    const emptyWatch = ordinaryContractProfile('ci.m1.empty-watch-record.01')!;
    const genesis = ordinaryContractGenesis(emptyWatch);
    expect(contractView(emptyWatch, genesis, 'company-b', issuer, gates, false)).not.toHaveProperty(
      'publicConsequences',
    );

    const projectOutcome = (
      slotId: string,
      viewer = 'company-b',
      currentTick = '20',
      fordRevealed = false,
    ) => {
      const sourceEventId = `empty-watch:${slotId}`;
      const state = readOrdinaryContractState(emptyWatch, {
        ...genesis,
        revision: '8',
        ownerCompanyId: 'company-a',
        acceptedTerms: ordinaryContractTerms(emptyWatch),
        facts: [
          {
            slotId,
            companyId: 'company-a',
            sourceEventId,
            atTick: '20',
          },
          ...(fordRevealed
            ? [
                {
                  slotId: 'empty-watch-old-ford-revealed',
                  companyId: 'company-a',
                  sourceEventId: 'ford-read',
                  atTick: currentTick,
                },
              ]
            : []),
        ],
        outcome: {
          kind: 'SUCCESS',
          companyId: 'company-a',
          sourceEventId,
          atTick: '20',
        },
      });
      return contractView(emptyWatch, state, viewer, issuer, gates, false, currentTick);
    };

    const handedOverEarly = projectOutcome('empty-watch-sack-handed-over', 'company-a', '2019');
    expect(handedOverEarly.publicConsequences).toEqual({
      kind: 'EMPTY_WATCH_RECORD',
      refugeeCamp: 'PRESENT',
      watchman: 'IN_CUSTODY',
    });
    expect(projectOutcome('empty-watch-sack-handed-over', 'company-a', '2020')).toMatchObject({
      completedByYou: true,
      terminalPayout: 'PAID',
      publicConsequences: {
        kind: 'EMPTY_WATCH_RECORD',
        refugeeCamp: 'REMOVED',
        watchman: 'IN_CUSTODY',
      },
    });
    const spared = projectOutcome('empty-watch-proof-destroyed');
    expect(spared.publicConsequences).toEqual({
      kind: 'EMPTY_WATCH_RECORD',
      refugeeCamp: 'PRESENT',
      watchman: 'ON_DUTY',
    });
    expect(spared.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
    expect(spared.steps.some((step) => step.stepId === 'ask-prokop-about-old-ford')).toBe(false);
    expect(spared).toMatchObject({ completedByYou: false, terminalPayout: 'NO_PAYOUT' });
    expect(projectOutcome('empty-watch-proof-destroyed', 'company-a')).toMatchObject({
      completedByYou: false,
      terminalPayout: 'NO_PAYOUT',
    });
    const revealed = projectOutcome('empty-watch-proof-destroyed', 'company-a', '3020', true);
    expect(revealed.steps).toContainEqual(
      expect.objectContaining({
        stepId: 'ask-prokop-about-old-ford',
        doneByYou: true,
        findingTextKey:
          'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.old-ford-revealed',
      }),
    );
    expect(
      projectOutcome('empty-watch-proof-destroyed', 'company-b', '3020', true).steps.some(
        (step) => step.stepId === 'ask-prokop-about-old-ford',
      ),
    ).toBe(false);
  });

  it('publishes grain loss while keeping Yerema’s sleep fact company-private', () => {
    const draggedSack = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const genesis = ordinaryContractGenesis(draggedSack);
    const sourceEventId = 'dragged-sack-short-delivery';
    const state = readOrdinaryContractState(draggedSack, {
      ...genesis,
      revision: '5',
      ownerCompanyId: 'company-a',
      acceptedTerms: ordinaryContractTerms(draggedSack),
      facts: [
        {
          slotId: 'dragged-sack-found',
          companyId: 'company-a',
          sourceEventId: 'dragged-sack-pickup',
          atTick: '12',
        },
        {
          slotId: 'dragged-sack-flour-shared',
          companyId: 'company-a',
          sourceEventId: 'dragged-sack-share',
          atTick: '13',
        },
        {
          slotId: 'dragged-sack-yerema-slept',
          companyId: 'company-a',
          sourceEventId: 'dragged-sack-share',
          atTick: '13',
        },
        {
          slotId: 'dragged-sack-delivered-short',
          companyId: 'company-a',
          sourceEventId,
          atTick: '14',
        },
      ],
      cargoCustody: [
        {
          cargoId: 'dragged-sack.01',
          companyId: null,
          pickupCompanyId: 'company-a',
          pickupSourceEventId: 'dragged-sack-pickup',
          pickupAtTick: '12',
          sourceEventId,
          atTick: '14',
        },
      ],
      outcome: { kind: 'SUCCESS', companyId: 'company-a', sourceEventId, atTick: '14' },
    });

    const ownerView = contractView(draggedSack, state, 'company-a', issuer, gates, false);
    expect(ownerView.publicConsequences).toEqual({
      kind: 'DRAGGED_SACK',
      northernDvorGrain: 'SHORT_SACK',
      yourCompanyKnowsYeremaSlept: true,
    });
    expect(ownerView.yourCompletionTick).toBe('14');
    expect(
      contractView(draggedSack, state, 'company-b', issuer, gates, false).publicConsequences,
    ).toEqual({
      kind: 'DRAGGED_SACK',
      northernDvorGrain: 'SHORT_SACK',
      yourCompanyKnowsYeremaSlept: false,
    });
    expect(contractView(draggedSack, state, 'company-b', issuer, gates, false)).not.toHaveProperty(
      'yourCompletionTick',
    );
  });

  it('projects a withdrawn sack return as terminal without payment', () => {
    const draggedSack = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const sourceEventId = 'dragged-sack-after-withdrawal';
    const pickupSourceEventId = 'dragged-sack-original-pickup';
    const state = readOrdinaryContractState(draggedSack, {
      ...ordinaryContractGenesis(draggedSack),
      revision: '5',
      facts: [
        {
          slotId: 'dragged-sack-found',
          companyId: 'company-a',
          sourceEventId: pickupSourceEventId,
          atTick: '12',
        },
        {
          slotId: 'dragged-sack-returned-after-withdrawal',
          companyId: 'company-a',
          sourceEventId,
          atTick: '14',
        },
      ],
      cargoCustody: [
        {
          cargoId: 'dragged-sack.01',
          companyId: null,
          pickupCompanyId: 'company-a',
          pickupSourceEventId,
          pickupAtTick: '12',
          sourceEventId,
          atTick: '14',
        },
      ],
      lastWithdrawal: {
        companyId: 'company-a',
        sourceEventId: 'withdraw-command',
        atTick: '13',
      },
      outcome: { kind: 'SUCCESS', companyId: 'company-a', sourceEventId, atTick: '14' },
    });
    expect(contractView(draggedSack, state, 'company-a', issuer, gates, false)).toMatchObject({
      state: 'COMPLETED',
      completedByYou: false,
      terminalPayout: 'NO_PAYOUT',
      yourCompletionTick: '14',
      terminalFindingTextKey:
        'contract.ci.m1.dragged-sack.01.result.dragged-sack.returned-after-withdrawal',
      yourCargo: [],
      publicConsequences: {
        kind: 'DRAGGED_SACK',
        northernDvorGrain: 'FULL_SACK',
      },
    });
    expect(contractView(draggedSack, state, 'company-b', issuer, gates, false)).not.toHaveProperty(
      'yourCompletionTick',
    );
  });

  it('offers only the former holder a return action at the issuer while the sack is carried', () => {
    const draggedSack = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const sackIssuer = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const state = readOrdinaryContractState(draggedSack, {
      ...ordinaryContractGenesis(draggedSack),
      revision: '4',
      facts: [
        {
          slotId: 'dragged-sack-found',
          companyId: 'company-a',
          sourceEventId: 'dragged-sack-pickup',
          atTick: '12',
        },
      ],
      cargoCustody: [
        {
          cargoId: 'dragged-sack.01',
          companyId: 'company-a',
          pickupCompanyId: 'company-a',
          pickupSourceEventId: 'dragged-sack-pickup',
          pickupAtTick: '12',
          sourceEventId: 'dragged-sack-pickup',
          atTick: '12',
        },
      ],
      lastWithdrawal: {
        companyId: 'company-a',
        sourceEventId: 'dragged-sack-withdrawal',
        atTick: '13',
      },
    });

    expect(contractView(draggedSack, state, 'company-a', sackIssuer, gates, false)).toMatchObject({
      canAccept: false,
      canWithdraw: false,
      canReturnCargo: true,
    });
    expect(
      contractView(draggedSack, state, 'company-a', sackIssuer, gates, false),
    ).not.toHaveProperty('deadlineAtTick');
    expect(contractView(draggedSack, state, 'company-a', issuer, gates, false)).toMatchObject({
      canReturnCargo: false,
      yourCargo: ['dragged-sack.01'],
    });
    expect(contractView(draggedSack, state, 'company-b', sackIssuer, gates, false)).toMatchObject({
      canReturnCargo: false,
      yourCargo: [],
    });
  });

  it('projects the saved terms after an offer is changed and reloads an old v1 save', () => {
    const accepted = acceptedState();
    const oldSave = structuredClone(accepted) as unknown as Record<string, unknown>;
    delete oldSave['acceptedTerms'];
    delete oldSave['lastWithdrawal'];
    const editedProfile = {
      ...profile,
      definitionId: 'ct.m1.lost-scout.v2',
      rewardQ: '99000000',
      steps: profile.steps.map((step) =>
        step.stepId === 'deliver' ? { ...step, place: bank } : step,
      ),
    };
    const reloaded = readOrdinaryContractState(editedProfile, oldSave, profile.definitionId);
    const view = contractView(editedProfile, reloaded, 'company-a', issuer, gates, false);
    expect(view.rewardQ).toBe(profile.rewardQ);
    expect(view.steps.find((step) => step.stepId === 'deliver')?.location).toEqual(
      profile.steps.find((step) => step.stepId === 'deliver')?.place,
    );
    expect(view.canWithdraw).toBe(true);
  });

  it('enables pre-battle withdrawal for active participants while preserving held-person custody', () => {
    const state = acceptedState();
    const beforeBattle = contractView(profile, state, 'company-a', issuer, gates, false);
    const duringBattle = contractView(profile, state, 'company-a', issuer, gates, true);
    const stranger = contractView(profile, state, 'company-b', issuer, gates, false);
    expect(beforeBattle.canWithdraw).toBe(true);
    expect(duringBattle.canWithdraw).toBe(false);
    expect(stranger.canWithdraw).toBe(false);
    const held = readOrdinaryContractState(profile, {
      ...state,
      custody: [{ personId: 'person.lost-scout.01', companyId: 'company-a' }],
    });
    expect(contractView(profile, held, 'company-a', issuer, gates, false).canWithdraw).toBe(true);
  });

  it('projects a held rescue return after withdrawal as the holder’s unpaid issuer action', () => {
    for (const scenario of [
      {
        instanceId: 'ci.m1.cellar-rescue.01',
        pickupStep: 'release',
        pickupAt: { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' },
        personId: 'person.cellar-captive.01',
        gates: { ...gates, RAIDERS_DEFEATED: true },
      },
      {
        instanceId: 'ci.m1.lost-scout.01',
        pickupStep: 'search',
        pickupAt: bank,
        personId: 'person.lost-scout.01',
        gates,
      },
    ] as const) {
      const rescue = ordinaryContractProfile(scenario.instanceId)!;
      const run = (
        state: ReturnType<typeof ordinaryContractGenesis>,
        companyId: string,
        commandId: string,
        standingAt: { readonly siteId: string; readonly areaId: string },
        command: Parameters<typeof prepareOrdinaryContractCommand>[2],
      ) =>
        prepareOrdinaryContractCommand(rescue, state, command, {
          companyId,
          standingAt,
          atTick: '10',
          expectedRevision: state.revision,
          sourceEventId: commandId,
          gates: scenario.gates,
        });
      const issuerLocation = rescue.issuerPlace;
      const accepted = run(
        ordinaryContractGenesis(rescue),
        'person-holder',
        `${rescue.instanceId}:accept`,
        issuerLocation,
        { type: 'ACCEPT' },
      );
      if (accepted.kind !== 'PREPARED') throw new Error('expected accepted rescue');
      const pickup = run(
        accepted.next,
        'person-holder',
        `${rescue.instanceId}:pickup`,
        scenario.pickupAt,
        { type: 'STEP', stepId: scenario.pickupStep },
      );
      if (pickup.kind !== 'PREPARED') throw new Error('expected rescued person');
      const withdrawn = run(
        pickup.next,
        'person-holder',
        `${rescue.instanceId}:withdraw`,
        scenario.pickupAt,
        { type: 'WITHDRAW' },
      );
      if (withdrawn.kind !== 'PREPARED')
        throw new Error(
          `expected withdrawal for ${rescue.instanceId}: ${JSON.stringify(withdrawn)}`,
        );

      const holderView = contractView(
        rescue,
        withdrawn.next,
        'person-holder',
        issuerLocation,
        scenario.gates,
        false,
      );
      expect(holderView).toMatchObject({
        state: 'ACTIVE',
        yourRole: 'NONE',
        yourCustody: [scenario.personId],
        canAccept: false,
        canWithdraw: false,
      });
      expect(holderView.yourTravelFoodPersons).toBeUndefined();
      expect(holderView.steps.find((step) => step.stepId === 'deliver')).toMatchObject({
        blocker: null,
      });
      const strangerView = contractView(
        rescue,
        withdrawn.next,
        'stranger',
        issuerLocation,
        scenario.gates,
        false,
      );
      expect(strangerView).toMatchObject({
        yourCustody: [],
      });
      expect(strangerView.steps.find((step) => step.stepId === 'deliver')).toMatchObject({
        blocker: 'NOT_A_PARTICIPANT',
      });

      const returned = run(
        withdrawn.next,
        'person-holder',
        `${rescue.instanceId}:return`,
        issuerLocation,
        { type: 'STEP', stepId: 'deliver' },
      );
      if (returned.kind !== 'PREPARED') throw new Error('expected returned person');
      expect(returned.payout).toBeNull();
      expect(
        contractView(rescue, returned.next, 'person-holder', issuerLocation, scenario.gates, false),
      ).toMatchObject({
        state: 'COMPLETED',
        terminalPayout: 'NO_PAYOUT',
        completedByYou: false,
        yourCustody: [],
      });
    }
  });

  it('projects the dragged-sack deadline and expired return action from campaign time', () => {
    const draggedSack = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const terms = ordinaryContractTerms(draggedSack, '10');
    const state = readOrdinaryContractState(draggedSack, {
      ...ordinaryContractGenesis(draggedSack),
      revision: '3',
      ownerCompanyId: 'company-a',
      acceptedTerms: terms,
      facts: [
        {
          slotId: 'dragged-sack-found',
          companyId: 'company-a',
          sourceEventId: 'sack-pickup',
          atTick: '20',
        },
      ],
      cargoCustody: [
        {
          cargoId: 'dragged-sack.01',
          companyId: 'company-a',
          pickupCompanyId: 'company-a',
          pickupSourceEventId: 'sack-pickup',
          pickupAtTick: '20',
          sourceEventId: 'sack-pickup',
          atTick: '20',
        },
      ],
    });
    const yard = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const beforeDeadline = contractView(
      draggedSack,
      state,
      'company-a',
      yard,
      gates,
      false,
      '1009',
    );
    expect(beforeDeadline).toMatchObject({
      state: 'ACTIVE',
      deadlineTicks: '1000',
      deadlineAtTick: '1010',
      canReturnCargo: false,
      yourCargo: ['dragged-sack.01'],
    });
    const atDeadline = contractView(draggedSack, state, 'company-a', yard, gates, false, '1010');
    expect(atDeadline).toMatchObject({
      state: 'EXPIRED',
      terminalPayout: 'NO_PAYOUT',
      canReturnCargo: true,
      yourCargo: ['dragged-sack.01'],
    });
    expect(atDeadline).not.toHaveProperty('deadlineAtTick');
    expect(atDeadline).not.toHaveProperty('yourCompletionTick');
    const spectator = contractView(draggedSack, state, 'company-b', yard, gates, false, '1009');
    expect(spectator).toMatchObject({
      state: 'ACTIVE',
      canReturnCargo: false,
      yourCargo: [],
    });
    expect(spectator).not.toHaveProperty('deadlineAtTick');
    expect(contractView(draggedSack, state, 'company-b', yard, gates, false, '1010')).toMatchObject(
      {
        state: 'EXPIRED',
        canReturnCargo: false,
        yourCargo: [],
      },
    );
  });

  it('projects the accepted deadline to an active helper', () => {
    const draggedSack = ordinaryContractProfile('ci.m1.dragged-sack.01')!;
    const accepted = prepareOrdinaryContractCommand(
      draggedSack,
      ordinaryContractGenesis(draggedSack),
      { type: 'ACCEPT' },
      {
        companyId: 'company-a',
        standingAt: draggedSack.issuerPlace,
        atTick: '10',
        expectedRevision: '0',
        sourceEventId: 'accept-deadline-helper',
        gates,
        battleStarted: false,
      },
    );
    if (accepted.kind !== 'PREPARED') throw new Error('expected accepted sack contract');
    const helped = prepareOrdinaryContractCommand(
      draggedSack,
      accepted.next,
      { type: 'HELP' },
      {
        companyId: 'company-b',
        standingAt: draggedSack.issuerPlace,
        atTick: '11',
        expectedRevision: accepted.next.revision,
        sourceEventId: 'help-deadline-contract',
        gates,
        battleStarted: false,
      },
    );
    if (helped.kind !== 'PREPARED') throw new Error('expected helper to join sack contract');

    expect(
      contractView(
        draggedSack,
        helped.next,
        'company-b',
        draggedSack.issuerPlace,
        gates,
        false,
        '12',
      ),
    ).toMatchObject({
      yourRole: 'HELPER',
      deadlineAtTick: '1010',
    });
  });

  it('keeps an accepted roadside rescue open but redirects terminal delivery after exile', () => {
    const roadside = ordinaryContractProfile('ci.m1.man-by-road.01')!;
    const bereznyak = { siteId: 'bereznyak', areaId: 'bereznyak-green' };
    const present = { ...gates, HERBALIST_PRESENT: true, HERBALIST_EXILED: false };
    const exiled = { ...gates, HERBALIST_PRESENT: false, HERBALIST_EXILED: true };
    const genesis = ordinaryContractGenesis(roadside);
    expect(contractView(roadside, genesis, 'company-a', bereznyak, exiled, false).canAccept).toBe(
      false,
    );

    const accepted = prepareOrdinaryContractCommand(
      roadside,
      genesis,
      { type: 'ACCEPT' },
      {
        companyId: 'company-a',
        standingAt: bereznyak,
        atTick: '10',
        expectedRevision: genesis.revision,
        sourceEventId: 'accept-roadside-rescue',
        gates: present,
      },
    );
    if (accepted.kind !== 'PREPARED') throw new Error('expected accepted roadside rescue');
    const rescued = readOrdinaryContractState(roadside, {
      ...accepted.next,
      facts: [
        {
          slotId: 'man-by-road-sidor-found',
          companyId: 'company-a',
          sourceEventId: 'find-sidor',
          atTick: '11',
        },
        {
          slotId: 'man-by-road-walking',
          companyId: 'company-a',
          sourceEventId: 'take-sidor',
          atTick: '12',
        },
        {
          slotId: 'man-by-road-rest-complete',
          companyId: 'company-a',
          sourceEventId: 'rest-sidor',
          atTick: '320',
        },
      ],
      custody: [{ personId: 'person.sidor', companyId: 'company-a', travelMode: 'ON_FOOT' }],
    });
    const activeAfterExile = contractView(roadside, rescued, 'company-a', bereznyak, exiled, false);
    expect(activeAfterExile.state).toBe('ACTIVE');
    expect(activeAfterExile.steps.find((step) => step.stepId === 'arrive-on-foot')?.blocker).toBe(
      'CONDITION_NOT_MET',
    );
    expect(
      activeAfterExile.steps.find((step) => step.stepId === 'deliver-on-foot-after-exile')?.blocker,
    ).toBeNull();
  });
});
