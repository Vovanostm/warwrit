import { expect, it } from 'vitest';

import {
  ordinaryContractProfile,
  readRepeatOrder,
  repeatOrderId,
  type RepeatOrder,
} from './repeat-orders.js';
import { localPrices } from './situations.js';
import {
  countSiegeDeeds,
  DEED_STEPS,
  isWarFreshNews,
  pastSieges,
  siegeOrders,
  siegeOrdersUntil,
  siegeWinner,
  warPhase,
  warSituations,
  type WarDeed,
} from './war.js';

const nobody = countSiegeDeeds([]);
const onDay = (today: number, deeds = nobody) =>
  warSituations(today, deeds).map(({ kind, siteId, side }) =>
    [kind, siteId, side].filter(Boolean).join(' '),
  );
const deed = (side: WarDeed['side'], askedOnDay: number, doneOnDay = askedOnDay): WarDeed => ({
  side,
  steps: DEED_STEPS.PARCEL,
  askedOnDay,
  doneOnDay,
});

it('comes and goes by the day, also when nobody plays', () => {
  expect([15, 16, 20, 31, 32, 35, 36].map((day) => warPhase(day)?.kind)).toEqual([
    undefined,
    'SIGNS',
    'SIEGE',
    'SIEGE',
    'TRUCE',
    'TRUCE',
    undefined,
  ]);
  expect(onDay(15)).toEqual([]);
  expect(onDay(19)).toEqual(['WAR_COMES severny-dvor']);
  expect(onDay(20)).toEqual(['SIEGE severny-dvor', 'WAR_COMES tikhaya-gat']);
  expect(onDay(24)).toEqual([
    'OCCUPIED severny-dvor polesye',
    'SIEGE tikhaya-gat',
    'WAR_COMES kamenny-brod',
  ]);
  expect(onDay(31)).toEqual([
    'OCCUPIED severny-dvor polesye',
    'OCCUPIED tikhaya-gat zhitnoe',
    'SIEGE kamenny-brod',
  ]);
  // Nobody came first to the city, so it stands.
  expect(onDay(32)).toEqual(['LEAVING severny-dvor polesye', 'LEAVING tikhaya-gat zhitnoe']);
  expect(onDay(36)).toEqual([]);
});

it('keeps every situation from its first day to its last', () => {
  for (let day = 16; day < 36; day += 1)
    for (const situation of warSituations(day, nobody)) {
      expect(situation.firstDay).toBeLessThanOrEqual(day);
      expect(situation.lastDay).toBeGreaterThanOrEqual(day);
      expect(warSituations(situation.firstDay, nobody)).toContainEqual(situation);
      expect(warSituations(situation.lastDay, nobody)).toContainEqual(situation);
      expect(warSituations(situation.lastDay + 1, nobody)).not.toContainEqual(situation);
    }
});

it('lets companies tip the scales, and leaves a settlement alone when they are even', () => {
  const one = countSiegeDeeds([deed('zhitnoe', 20)]);
  expect(siegeWinner(0, one[0]!)).toBeUndefined();
  expect(onDay(24, one)).not.toContainEqual(expect.stringContaining('severny-dvor'));
  const two = countSiegeDeeds([deed('zhitnoe', 20), deed('zhitnoe', 23)]);
  expect(onDay(24, two)).toContain('OCCUPIED severny-dvor zhitnoe');
  const city = countSiegeDeeds([deed('polesye', 28), deed('polesye', 29), deed('zhitnoe', 28)]);
  expect(onDay(32, city)).toContain('LEAVING kamenny-brod polesye');
});

it('counts what was done before the siege ended and nothing else', () => {
  const deeds = countSiegeDeeds([
    deed('zhitnoe', 20, 23),
    deed('zhitnoe', 23, 24),
    deed('polesye', 24, 26),
    deed('polesye', 40),
  ]);
  expect(deeds).toEqual([
    { zhitnoe: 1, polesye: 0 },
    { zhitnoe: 0, polesye: 1 },
    { zhitnoe: 0, polesye: 0 },
  ]);
});

it('weighs a won fight as two parcels and frees a settlement whose garrison is beaten', () => {
  const fight = { ...deed('zhitnoe', 20, 22), steps: DEED_STEPS.FIGHT };
  const won = countSiegeDeeds([fight]);
  expect(won[0]).toEqual({ zhitnoe: 2, polesye: 0 });
  expect(onDay(24, won)).toContain('OCCUPIED severny-dvor zhitnoe');

  const freed = new Set(['severny-dvor']);
  const kindsAt = (today: number) =>
    warSituations(today, nobody, freed).map(({ kind, siteId }) => `${kind} ${siteId}`);
  expect(kindsAt(24)).toEqual(['SIEGE tikhaya-gat', 'WAR_COMES kamenny-brod']);
  expect(kindsAt(32)).toEqual(['LEAVING tikhaya-gat']);
});

it('asks for one parcel a day for each side, to the besieged settlement alone', () => {
  expect([19, 32].map(siegeOrders)).toEqual([[], []]);
  expect(siegeOrders(27).map(repeatOrderId)).toEqual([
    'ci.m1.order-siege-zhitnoe-tikhaya-gat.27',
    'ci.m1.order-siege-polesye-tikhaya-gat.27',
  ]);
  expect([19, 20, 31, 35, 36].map((day) => siegeOrdersUntil(day).length)).toEqual([
    0, 2, 24, 24, 0,
  ]);
  for (const order of siegeOrdersUntil(35)) {
    const id = repeatOrderId(order);
    expect(readRepeatOrder(id)).toEqual(order);
    const usual: RepeatOrder = { from: order.from, to: order.to, day: order.day };
    const crowns = (of: RepeatOrder) =>
      Number(ordinaryContractProfile(repeatOrderId(of))!.rewardQ) / 1_000_000;
    expect(crowns(order)).toBe(Math.ceil(crowns(usual) * 1.5));
  }
  expect(readRepeatOrder('ci.m1.order-siege-polesye-bereznyak.21')).toBeUndefined();
  expect(readRepeatOrder('ci.m1.order-leaving-bereznyak.32')).toBeUndefined();
});

it('makes people cheap to hire before a siege and dear under a regiment', () => {
  const pricesOf = (today: number, siteId: string) =>
    localPrices(
      0,
      warSituations(today, nobody).filter((situation) => situation.siteId === siteId),
    );
  expect(pricesOf(19, 'severny-dvor')).toEqual({ rations: 25, goods: 0, signing: -25 });
  expect(pricesOf(20, 'severny-dvor')).toEqual({ rations: 50, goods: 25, signing: 0 });
  expect(pricesOf(24, 'severny-dvor')).toEqual({ rations: 25, goods: 0, signing: 50 });
  expect(pricesOf(32, 'severny-dvor')).toEqual({ rations: 25, goods: -10, signing: 0 });
  for (let day = 16; day < 36; day += 1)
    expect(pricesOf(day, 'bereznyak')).toEqual({ rations: 0, goods: 0, signing: 0 });
});

it('remembers every siege that is over, and tells the news for a while after the peace', () => {
  const told = (today: number, freed: readonly string[] = []) =>
    pastSieges(today, countSiegeDeeds([deed('zhitnoe', 28)]), new Set(freed));
  const north = { siteId: 'severny-dvor', winner: 'polesye' };
  expect(told(23)).toEqual([]);
  expect(told(24)).toEqual([north]);
  expect(told(27, ['severny-dvor'])).toEqual([{ ...north, freed: true }]);
  const all = [
    north,
    { siteId: 'tikhaya-gat', winner: 'zhitnoe' },
    { siteId: 'kamenny-brod', winner: 'zhitnoe' },
  ];
  expect(told(32)).toEqual(all);
  expect(told(500)).toEqual(all);
  expect([31, 32, 43, 44].map(isWarFreshNews)).toEqual([false, true, true, false]);
});
