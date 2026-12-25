import { describe, expect, it } from 'vitest';

import { isEntityId } from '../company/values.js';
import {
  escortedPeople,
  loseEscortedPeople,
  ordinaryContractGenesis,
  prepareOrdinaryContractCommand,
  readOrdinaryContractState,
  releaseFinishedOrdinaryCompany,
  type OrdinaryContractCommand,
  type OrdinaryContractState,
} from './ordinary.js';
import {
  fleeingOrders,
  merchantsOfDay,
  ORDER_SETTLEMENT_IDS,
  ordinaryContractProfile,
  readRepeatOrder,
  repeatOrderId,
} from './repeat-orders.js';
import { situationEscorts } from './situations.js';

const order = { from: 'severny-dvor', to: 'kamenny-brod', day: 12, escort: 'merchant' } as const;
const profile = ordinaryContractProfile(repeatOrderId(order))!;
const [merchant, driver] = profile.escort!.people as [string, string];
const start = profile.issuerPlace;
const goal = profile.steps.at(-1)!.place;
const elsewhere = { siteId: 'bereznyak', areaId: 'bereznyak-green' };

const give = (
  state: OrdinaryContractState,
  command: OrdinaryContractCommand,
  standingAt: typeof start | null = start,
  companyId = 'company',
  atTick = '12000',
) =>
  prepareOrdinaryContractCommand(profile, state, command, {
    companyId,
    standingAt,
    atTick,
    expectedRevision: state.revision,
    sourceEventId: `event-${state.revision}`,
    gates: {} as never,
  });

function after(...args: Parameters<typeof give>) {
  const result = give(...args);
  if (result.kind !== 'PREPARED') throw new Error(result.code);
  // Every state has to survive the strict reader of saved orders.
  expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(result.next)))).toEqual(
    result.next,
  );
  return result.next;
}

const gather = { type: 'STEP', stepId: 'gather-people' } as const;
const bring = { type: 'STEP', stepId: 'bring-people' } as const;
const accepted = after(ordinaryContractGenesis(profile), { type: 'ACCEPT' });
const onTheWay = after(accepted, gather);
const lose = (state: OrdinaryContractState, ...fallen: string[]) =>
  loseEscortedPeople(profile, state, fallen, {
    companyId: 'company',
    sourceEventId: 'encounter:1',
    atTick: '12500',
  });
const led = (state: OrdinaryContractState, atTick = '12600', companyId = 'company') =>
  escortedPeople(profile, state, companyId, atTick).people;

describe('escort orders', () => {
  it('sends two merchants a day over every road in six days, for twice the pay of a parcel', () => {
    const sixDays = [6, 7, 8, 9, 10, 11].flatMap(merchantsOfDay);
    expect(new Set(sixDays.map(({ from, to }) => `${from}-${to}`)).size).toBe(12);
    for (const next of sixDays) {
      const id = repeatOrderId(next);
      expect(readRepeatOrder(id)).toEqual(next);
      const parcel = ordinaryContractProfile(id.replace('escort-merchant-', ''))!;
      expect(BigInt(ordinaryContractProfile(id)!.rewardQ)).toBe(BigInt(parcel.rewardQ) * 2n);
    }
    expect(ORDER_SETTLEMENT_IDS).toContain(sixDays[0]!.from);
    expect(new Set([merchant, driver]).size).toBe(2);
    expect([merchant, driver].every(isEntityId)).toBe(true);
  });

  it('lets people leave a robbed or besieged settlement, and nobody else', () => {
    const event = { siteId: 'severny-dvor', firstDay: 20, lastDay: 23 } as const;
    expect(situationEscorts({ ...event, kind: 'PLAGUE' })).toEqual([]);
    expect(situationEscorts({ ...event, kind: 'SIEGE' })).toEqual(
      fleeingOrders('severny-dvor', 20),
    );
    const jobs = fleeingOrders('severny-dvor', 20).map((flight) =>
      ordinaryContractProfile(repeatOrderId(flight))!,
    );
    // The parcel on this road brings 20 crowns.
    expect(jobs.map(({ rewardQ }) => rewardQ)).toEqual(['10000000', '30000000']);
    expect(jobs.map(({ escort }) => [escort!.people.length, escort!.ownFood])).toEqual([
      [3, false],
      [2, false],
    ]);
    expect(jobs.map(({ steps }) => steps[0]!.custodyTravelMode)).toEqual(['ON_FOOT', 'STRETCHER']);
    // Refugees tell their story where they arrive.
    expect(jobs.map(({ rememberedAtSiteId }) => rememberedAtSiteId)).toEqual([
      'bereznyak',
      undefined,
    ]);
    for (const siteId of ORDER_SETTLEMENT_IDS)
      for (const flight of fleeingOrders(siteId, 20))
        expect(readRepeatOrder(repeatOrderId(flight))).toEqual(flight);
  });

  it('leads the group from the start to the goal for the whole pay', () => {
    expect(led(accepted)).toEqual([]);
    expect(escortedPeople(profile, onTheWay, 'company', '12600')).toEqual({
      people: [merchant, driver],
      travelMode: 'ON_FOOT',
    });
    expect(led(onTheWay, '12600', 'other')).toEqual([]);
    expect(give(onTheWay, bring, start)).toMatchObject({ code: 'WRONG_PLACE' });
    expect(give(onTheWay, bring, goal)).toMatchObject({
      payout: { rewardQ: profile.rewardQ },
      next: { custody: [], outcome: { kind: 'SUCCESS' } },
    });
    // After the four days the group finds its own way.
    expect(led(onTheWay, '16000')).toEqual([]);
    expect(give(onTheWay, bring, goal, 'company', '16000')).toMatchObject({
      code: 'NOT_AVAILABLE',
    });
  });

  it('pays by those who arrive and ends without anybody left', () => {
    const one = lose(onTheWay, driver, 'somebody-else');
    expect(led(one)).toEqual([merchant]);
    expect(lose(one, driver)).toBe(one);
    expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(one)))).toEqual(one);
    // The parcel on this road brings 21 crowns, so the group pays 42 and one of two pays 21.
    expect(give(one, bring, goal)).toMatchObject({ payout: { rewardQ: '21000000' } });

    const none = lose(one, merchant);
    expect(none).toMatchObject({
      ownerCompanyId: 'company',
      custody: [],
      outcome: { kind: 'EXPIRED', payoutPolicy: 'NO_PAYOUT', sourceEventId: 'encounter:1' },
    });
    expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(none)))).toEqual(none);
    expect(give(none, bring, goal)).toMatchObject({ code: 'NOT_AVAILABLE' });
    expect(lose(accepted, merchant)).toBe(accepted);
  });

  it('refuses a saved loss of somebody who was never there', () => {
    const saved = JSON.parse(JSON.stringify(lose(onTheWay, driver))) as {
      lostPeople: { personId: string }[];
    };
    const [lost] = saved.lostPeople;
    for (const lostPeople of [[{ ...lost, personId: 'stranger' }], [lost, lost], {}])
      expect(() => readOrdinaryContractState(profile, { ...saved, lostPeople })).toThrow();
  });

  it('leaves the group only in a settlement, and opens the order again only at the start', () => {
    const leave = { type: 'WITHDRAW' } as const;
    expect(after(accepted, leave, null)).toMatchObject({ ownerCompanyId: null, outcome: null });
    expect(give(onTheWay, leave, null)).toMatchObject({ code: 'WRONG_PLACE' });
    expect(
      give(onTheWay, leave, { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' }),
    ).toMatchObject({ code: 'WRONG_PLACE' });

    const back = after(onTheWay, leave, start);
    const other = after(after(back, { type: 'ACCEPT' }, start, 'other'), gather, start, 'other');
    expect(led(other, '12600', 'other')).toEqual([merchant, driver]);

    for (const [state, place] of [
      [onTheWay, elsewhere],
      [lose(onTheWay, driver), start],
    ] as const) {
      const left = after(state, leave, place);
      expect(left).toMatchObject({ ownerCompanyId: null, outcome: { kind: 'EXPIRED' } });
      expect(give(left, { type: 'ACCEPT' }, start, 'other')).toMatchObject({
        code: 'NOT_AVAILABLE',
      });
    }
  });

  it('closes the order of a company that is gone, unless nobody had been collected', () => {
    const release = (state: OrdinaryContractState) =>
      releaseFinishedOrdinaryCompany(profile, state, 'company');
    expect(release(accepted)).toMatchObject({ ownerCompanyId: null, outcome: null });
    expect(release(onTheWay)).toMatchObject({
      ownerCompanyId: null,
      custody: [],
      outcome: { kind: 'EXPIRED' },
    });
  });
});
