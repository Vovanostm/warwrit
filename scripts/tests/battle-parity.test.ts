import { expect, it } from 'vitest';
import { COMBAT_SKILLS, hexDistance as coreHexDistance } from '@warwrit/game-core';
import { COMBAT_LAB_SKILL_IDS } from '@warwrit/protocol';
import { createEmptyTiles } from '../../apps/web/src/combat-lab/editor-model.js';
import { hexDistance } from '../../apps/web/src/combat-lab/field-obstacles.js';
import { loadoutWeapons } from '../../apps/web/src/combat-lab/fighter-loadouts.js';
import { availableActions } from '../../apps/web/src/playground/fighter-frame-coverage.js';

it('keeps gallery skill equipment compatible with canonical combat skills', () => {
  const skillIds = new Set<string>(COMBAT_LAB_SKILL_IDS);
  expect(new Set(COMBAT_SKILLS.map(({ skillId }) => skillId))).toEqual(skillIds);
  for (const weapon of loadoutWeapons) {
    const gallerySkills = availableActions(weapon).filter((action) => skillIds.has(action));
    const canonicalSkills = COMBAT_SKILLS.filter((skill) =>
      skill.equipment.some((equipped) => equipped === weapon),
    ).map(({ skillId }) => skillId);
    expect(new Set(gallerySkills)).toEqual(new Set(canonicalSkills));
  }
});

it('matches canonical hex distance for every pair of battlefield tiles', () => {
  const tiles = createEmptyTiles();
  expect(tiles.length).toBeGreaterThan(1);
  for (const origin of tiles) {
    expect(tiles.map((tile) => hexDistance(origin, tile))).toEqual(
      tiles.map((tile) => coreHexDistance(origin, tile)),
    );
  }
});
