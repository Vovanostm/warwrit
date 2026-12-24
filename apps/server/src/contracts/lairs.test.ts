import { LAIR_PLACE_IDS } from '@warwrit/game-core';
import { LAIR_PLACES } from '@warwrit/protocol';
import { expect, it } from 'vitest';

it('names the same places to the client as the rules do', () => {
  expect(LAIR_PLACES).toEqual(LAIR_PLACE_IDS);
});
