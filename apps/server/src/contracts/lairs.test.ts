import { HEAVY_ORDER_PROFILE_IDS, LAIR_PLACE_IDS } from '@warwrit/game-core';
import { HEAVY_ORDERS, LAIR_PLACES } from '@warwrit/protocol';
import { expect, it } from 'vitest';

it('names the same places to the client as the rules do', () => {
  expect(LAIR_PLACES).toEqual(LAIR_PLACE_IDS);
  expect(HEAVY_ORDERS.map((name) => `ct.m1.heavy-${name}.v1`)).toEqual(HEAVY_ORDER_PROFILE_IDS);
});
