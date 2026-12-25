import { expect, it } from 'vitest';
import { COMPANY_CATALOGUE, NAMED_ARMOR_NAME_IDS, NAMED_WEAPON_NAME_IDS } from '@warwrit/game-core';
import { itemLabel, itemTitle } from '../../apps/web/src/game/format.js';

it('has a Russian label for all equipment and every named item', () => {
  const russian = /^[А-ЯЁ][а-яё]+(?: [а-яё]+)*$/u;
  const gear = COMPANY_CATALOGUE.items.filter(({ slot }) => slot !== undefined);
  for (const { id } of gear) expect(itemLabel(id), id).toMatch(russian);
  const names = [...NAMED_WEAPON_NAME_IDS, ...NAMED_ARMOR_NAME_IDS].map((nameId) =>
    itemTitle({ definitionId: 'mail-coat', nameId }),
  );
  expect(names.every((name) => /^Кольчуга «[А-ЯЁ][а-яё ]+»$/u.test(name))).toBe(true);
  expect(new Set(names).size).toBe(24);
});
