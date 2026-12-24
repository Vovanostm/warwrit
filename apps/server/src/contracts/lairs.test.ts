import {
  GOAL_IDS,
  HEAVY_ORDER_PROFILE_IDS,
  LAIR_PLACE_IDS,
  ORDER_SETTLEMENT_IDS,
  readRepeatOrder,
  repeatOrderId,
  siegeOrdersUntil,
  SITUATION_KINDS,
  situationOrder,
  WAR_SIDES,
  type RepeatOrder,
} from '@warwrit/game-core';
import {
  COMPANY_GOALS,
  HEAVY_ORDERS,
  LAIR_PLACES,
  RELIEF_ORDERS,
  SETTLEMENT_SITUATIONS,
  SIEGE_ORDERS,
  WAR_SIDES as WAR_SIDE_DTOS,
} from '@warwrit/protocol';
import { expect, it } from 'vitest';

const named = (order: RepeatOrder) => [
  repeatOrderId(order).replace(/^ci\.m1\.order-|\.\d+$/g, ''),
  { from: order.from, to: order.to },
];

it('names the same places to the client as the rules do', () => {
  expect(LAIR_PLACES).toEqual(LAIR_PLACE_IDS);
  expect(HEAVY_ORDERS.map((name) => `ct.m1.heavy-${name}.v1`)).toEqual(HEAVY_ORDER_PROFILE_IDS);
  expect(COMPANY_GOALS).toEqual(GOAL_IDS);
  expect(SETTLEMENT_SITUATIONS).toEqual(SITUATION_KINDS);
  const relief = SITUATION_KINDS.flatMap((kind) =>
    ORDER_SETTLEMENT_IDS.flatMap((siteId) => {
      const order = situationOrder({ kind, siteId, firstDay: 8, lastDay: 10 });
      // No regiment ever holds Березняк, so nothing has to lead one out of it.
      return order && readRepeatOrder(repeatOrderId(order)) ? [named(order)] : [];
    }),
  );
  expect(RELIEF_ORDERS).toEqual(Object.fromEntries(relief));
  expect(WAR_SIDE_DTOS).toEqual(WAR_SIDES);
  expect(SIEGE_ORDERS).toEqual(Object.fromEntries(siegeOrdersUntil(35).map(named)));
});
