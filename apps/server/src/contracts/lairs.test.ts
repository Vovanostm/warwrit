import {
  GOAL_IDS,
  HEAVY_ORDER_PROFILE_IDS,
  LAIR_PLACE_IDS,
  ORDER_SETTLEMENT_IDS,
  repeatOrderId,
  SITUATION_KINDS,
  situationOrder,
} from '@warwrit/game-core';
import {
  COMPANY_GOALS,
  HEAVY_ORDERS,
  LAIR_PLACES,
  RELIEF_ORDERS,
  SETTLEMENT_SITUATIONS,
} from '@warwrit/protocol';
import { expect, it } from 'vitest';

it('names the same places to the client as the rules do', () => {
  expect(LAIR_PLACES).toEqual(LAIR_PLACE_IDS);
  expect(HEAVY_ORDERS.map((name) => `ct.m1.heavy-${name}.v1`)).toEqual(HEAVY_ORDER_PROFILE_IDS);
  expect(COMPANY_GOALS).toEqual(GOAL_IDS);
  expect(SETTLEMENT_SITUATIONS).toEqual(SITUATION_KINDS);
  const relief = SITUATION_KINDS.flatMap((kind) =>
    ORDER_SETTLEMENT_IDS.flatMap((siteId) => {
      const order = situationOrder({ kind, siteId, firstDay: 8, lastDay: 10 });
      if (!order) return [];
      const name = repeatOrderId(order).replace(/^ci\.m1\.order-|\.8$/g, '');
      return [[name, { from: order.from, to: order.to }]];
    }),
  );
  expect(RELIEF_ORDERS).toEqual(Object.fromEntries(relief));
});
