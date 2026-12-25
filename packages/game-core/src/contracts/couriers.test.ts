import { describe, expect, it } from 'vitest';

import {
  ordinaryContractGenesis,
  prepareOrdinaryContractCommand,
  readOrdinaryContractState,
  releaseFinishedOrdinaryCompany,
  type ContractPlace,
  type OrdinaryContractCommand,
  type OrdinaryContractProfile,
  type OrdinaryContractState,
} from './ordinary.js';
import { ordinaryContractProfile } from './repeat-orders.js';

const CITY: ContractPlace = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const RIVER: ContractPlace = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
const ELSEWHERE: ContractPlace = { siteId: 'bereznyak', areaId: 'bereznyak-green' };
const gates = {
  DAYLIGHT: true,
  RAIDERS_DEFEATED: false,
  BEAST_DEFEATED: false,
  LIVING_MILL_BEAST_AT_NIGHT: false,
  HERBALIST_PRESENT: true,
  HERBALIST_EXILED: false,
};

const ferryNails = ordinaryContractProfile('ci.m1.ferry-nails.01')!;
const watchLetter = ordinaryContractProfile('ci.m1.watch-letter.01')!;
const couriers = [
  ferryNails,
  watchLetter,
  ordinaryContractProfile('ci.m1.toll-notice.01')!,
  ordinaryContractProfile('ci.m1.river-arrows.01')!,
  ordinaryContractProfile('ci.m1.fold-bells.01')!,
];

function command(
  profile: OrdinaryContractProfile,
  state: OrdinaryContractState,
  companyId: string,
  standingAt: ContractPlace,
  action: OrdinaryContractCommand,
  atTick = '10',
) {
  return prepareOrdinaryContractCommand(profile, state, action, {
    companyId,
    standingAt,
    atTick,
    expectedRevision: state.revision,
    sourceEventId: `${profile.instanceId}:${companyId}:${state.revision}:${action.type}`,
    gates,
  });
}

function prepared(result: ReturnType<typeof command>) {
  if (result.kind !== 'PREPARED') throw new Error(`expected PREPARED, got ${result.code}`);
  return result;
}

describe('ordinary courier contracts', () => {
  it('defines immutable, one-carrier pickup, delivery, and return profiles', () => {
    expect(ferryNails).toMatchObject({
      definitionId: 'ct.m1.ferry-nails.v1',
      issuerRoleId: 'city-granary-clerk',
      template: 'INVESTIGATE',
      rewardQ: '30000000',
      allowHelper: false,
    });
    expect(watchLetter).toMatchObject({
      definitionId: 'ct.m1.watch-letter.v1',
      issuerRoleId: 'local-warning-keeper',
      template: 'INVESTIGATE',
      rewardQ: '35000000',
      deadlineTicks: '1000',
      allowHelper: false,
    });

    for (const profile of couriers) {
      const slug = profile.instanceId.split('.')[2];
      expect(profile.acceptanceSlot).toBeUndefined();
      expect(profile.steps.map((step) => [step.stepId, step.action])).toEqual([
        ['collect-parcel', 'ASK'],
        ['deliver-parcel', 'DELIVER'],
        ['return-cargo-after-withdrawal', 'DELIVER'],
      ]);
      expect(profile.steps.map((step) => step.produces)).toEqual([
        [`${slug}-collected`],
        [`${slug}-delivered`],
        [`${slug}-returned`],
      ]);
      expect(profile.steps.map((step) => step.resultTextKey)).toEqual([
        `${slug}.collected`,
        `${slug}.delivered`,
        `${slug}.returned`,
      ]);
      expect(profile.steps[2]).toMatchObject({
        returnsCargoAfterWithdrawal: true,
        payoutPolicy: 'NO_PAYOUT',
        completes: true,
      });
    }
  });

  it('delivers each parcel once to the named destination and reads back the result', () => {
    for (const profile of couriers) {
      const pickupPlace = profile.issuerPlace;
      const destination = profile.steps[1]!.place;
      const slug = profile.instanceId.slice('ci.m1.'.length, -'.01'.length);
      let state = ordinaryContractGenesis(profile);

      state = prepared(command(profile, state, 'carrier', pickupPlace, { type: 'ACCEPT' })).next;
      expect(state.acceptedTerms?.allowHelper).toBe(false);
      expect(command(profile, state, 'helper', pickupPlace, { type: 'HELP' })).toMatchObject({
        kind: 'REJECTED',
        code: 'NOT_AVAILABLE',
      });
      expect(
        command(profile, state, 'carrier', ELSEWHERE, {
          type: 'STEP',
          stepId: 'collect-parcel',
        }),
      ).toMatchObject({ kind: 'REJECTED', code: 'WRONG_PLACE' });

      state = prepared(
        command(profile, state, 'carrier', pickupPlace, {
          type: 'STEP',
          stepId: 'collect-parcel',
        }),
      ).next;
      expect(state.cargoCustody).toMatchObject([{ cargoId: `${slug}.01`, companyId: 'carrier' }]);
      expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(state)))).toEqual(state);
      expect(
        command(profile, state, 'stranger', destination, {
          type: 'STEP',
          stepId: 'deliver-parcel',
        }),
      ).toMatchObject({ kind: 'REJECTED', code: 'NOT_A_PARTICIPANT' });

      const delivery = prepared(
        command(profile, state, 'carrier', destination, {
          type: 'STEP',
          stepId: 'deliver-parcel',
        }),
      );
      expect(delivery.payout).toEqual({ companyId: 'carrier', rewardQ: profile.rewardQ });
      state = delivery.next;
      expect(state.cargoCustody).toMatchObject([
        { cargoId: `${slug}.01`, companyId: null, pickupCompanyId: 'carrier' },
      ]);
      expect(state.facts.map((fact) => fact.slotId)).toContain(`${slug}-delivered`);
      expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(state)))).toEqual(state);
      expect(
        command(profile, state, 'carrier', destination, {
          type: 'STEP',
          stepId: 'deliver-parcel',
        }),
      ).toMatchObject({ kind: 'REJECTED', code: 'NOT_AVAILABLE' });
    }
  });

  it('reopens a job once its withdrawn cargo is back with the issuer', () => {
    for (const profile of couriers) {
      const issuer = profile.issuerPlace;
      let state = ordinaryContractGenesis(profile);
      state = prepared(command(profile, state, 'carrier', issuer, { type: 'ACCEPT' })).next;
      state = prepared(
        command(profile, state, 'carrier', issuer, {
          type: 'STEP',
          stepId: 'collect-parcel',
        }),
      ).next;
      const pickupReceipt = state.cargoCustody[0];
      state = prepared(command(profile, state, 'carrier', issuer, { type: 'WITHDRAW' })).next;

      expect(state).toMatchObject({
        ownerCompanyId: null,
        acceptedTerms: null,
        cargoCustody: [pickupReceipt],
        lastWithdrawal: { companyId: 'carrier' },
      });
      expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(state)))).toEqual(state);
      expect(command(profile, state, 'replacement', issuer, { type: 'ACCEPT' })).toMatchObject({
        kind: 'REJECTED',
        code: 'NOT_AVAILABLE',
      });

      const returned = prepared(
        command(profile, state, 'carrier', issuer, {
          type: 'STEP',
          stepId: 'return-cargo-after-withdrawal',
        }),
      );
      expect(returned.payout).toBeNull();
      state = returned.next;
      expect(state).toMatchObject({ outcome: null, ownerCompanyId: null, cargoCustody: [] });
      expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(state)))).toEqual(state);
      expect(
        command(profile, state, 'carrier', issuer, {
          type: 'STEP',
          stepId: 'return-cargo-after-withdrawal',
        }),
      ).toMatchObject({ kind: 'REJECTED' });

      // The old carrier may take the job again, but it cannot hand cargo back while it owns it.
      state = prepared(command(profile, state, 'carrier', issuer, { type: 'ACCEPT' })).next;
      state = prepared(
        command(profile, state, 'carrier', issuer, { type: 'STEP', stepId: 'collect-parcel' }),
      ).next;
      expect(
        command(profile, state, 'carrier', issuer, {
          type: 'STEP',
          stepId: 'return-cargo-after-withdrawal',
        }),
      ).toMatchObject({ kind: 'REJECTED', code: 'NOT_AVAILABLE' });

      // Its run ends on the road: the parcel waits at the issuer for the next company.
      state = releaseFinishedOrdinaryCompany(profile, state, 'carrier');
      expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(state)))).toEqual(state);
      state = prepared(command(profile, state, 'replacement', issuer, { type: 'ACCEPT' })).next;
      state = prepared(
        command(profile, state, 'replacement', issuer, { type: 'STEP', stepId: 'collect-parcel' }),
      ).next;
      const destination = profile.steps.find((step) => step.stepId === 'deliver-parcel')!.place;
      expect(
        prepared(
          command(profile, state, 'replacement', destination, {
            type: 'STEP',
            stepId: 'deliver-parcel',
          }),
        ).payout,
      ).toEqual({ companyId: 'replacement', rewardQ: profile.rewardQ });
    }
  });

  it('still reads a job that an earlier build closed on the unpaid return', () => {
    const profile = couriers[0]!;
    const slug = profile.instanceId.slice('ci.m1.'.length, -'.01'.length);
    const old = {
      ...ordinaryContractGenesis(profile),
      revision: '4',
      facts: [
        { slotId: `${slug}-collected`, companyId: 'carrier', sourceEventId: 'took', atTick: '1' },
        { slotId: `${slug}-returned`, companyId: 'carrier', sourceEventId: 'gave', atTick: '2' },
      ],
      cargoCustody: [
        {
          cargoId: `${slug}.01`,
          companyId: null,
          pickupCompanyId: 'carrier',
          pickupSourceEventId: 'took',
          pickupAtTick: '1',
          sourceEventId: 'gave',
          atTick: '2',
        },
      ],
      lastWithdrawal: { companyId: 'carrier', sourceEventId: 'left', atTick: '2' },
      outcome: {
        kind: 'SUCCESS',
        companyId: 'carrier',
        sourceEventId: 'gave',
        atTick: '2',
        payoutPolicy: 'NO_PAYOUT',
      },
    };
    const state = readOrdinaryContractState(profile, old);
    expect(state.outcome).toEqual(old.outcome);
    expect(releaseFinishedOrdinaryCompany(profile, state, 'carrier')).toBe(state);
  });

  it('returns an expired watch letter once without payment', () => {
    let state = ordinaryContractGenesis(watchLetter);
    state = prepared(command(watchLetter, state, 'carrier', RIVER, { type: 'ACCEPT' }, '100')).next;
    expect(state.acceptedTerms).toMatchObject({
      deadlineTicks: '1000',
      acceptedAtTick: '100',
      deadlineAtTick: '1100',
    });
    state = prepared(
      command(
        watchLetter,
        state,
        'carrier',
        RIVER,
        { type: 'STEP', stepId: 'collect-parcel' },
        '101',
      ),
    ).next;
    expect(
      command(
        watchLetter,
        state,
        'carrier',
        CITY,
        { type: 'STEP', stepId: 'deliver-parcel' },
        '1100',
      ),
    ).toMatchObject({ kind: 'REJECTED', code: 'NOT_AVAILABLE' });

    const returned = prepared(
      command(
        watchLetter,
        state,
        'carrier',
        RIVER,
        { type: 'STEP', stepId: 'return-cargo-after-withdrawal' },
        '1101',
      ),
    );
    expect(returned.payout).toBeNull();
    state = returned.next;
    expect(state).toMatchObject({ outcome: { kind: 'EXPIRED', payoutPolicy: 'NO_PAYOUT' } });
    expect(state.cargoCustody).toMatchObject([
      { cargoId: 'watch-letter.01', companyId: null, pickupCompanyId: 'carrier' },
    ]);
    expect(readOrdinaryContractState(watchLetter, JSON.parse(JSON.stringify(state)))).toEqual(
      state,
    );
    expect(
      command(watchLetter, state, 'carrier', RIVER, {
        type: 'STEP',
        stepId: 'return-cargo-after-withdrawal',
      }),
    ).toMatchObject({ kind: 'REJECTED', code: 'ALREADY_DONE' });
  });
});
