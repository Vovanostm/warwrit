import { expect, it, vi } from 'vitest';
import { COMBAT_SKILLS } from '@warwrit/game-core';
import type { StaticSpriteArt } from '../combat-lab/sprite-art.js';
import * as loadoutArt from '../combat-lab/fighter-loadouts.js';
import { fighterWeapons } from '../combat-lab/fighter-loadouts.js';
import {
  availableActions,
  fighters,
  framesFor,
  missingFrameManifest,
  missingReadyFrameManifest,
  phaseName,
  type FrameResolver,
} from './fighter-frame-coverage.js';

function fixtureArt(frameIds: ReadonlySet<string>): FrameResolver {
  const artById = new Map<string, StaticSpriteArt>();
  const art = (id: string) => {
    const existing = artById.get(id);
    if (existing) return existing;
    const created = { id } as StaticSpriteArt;
    artById.set(id, created);
    return created;
  };
  return (skin, weapon, pose, technique) => {
    const prefix = `${skin}-${skin.startsWith('B') ? 'natural' : weapon}-`;
    const id = `${prefix}${technique ? `${technique}-` : ''}${pose}`;
    const genericId = `${prefix}${pose}`;
    if (frameIds.has(id)) return art(id);
    if (technique && frameIds.has(genericId)) return art(genericId);
    return undefined;
  };
}

const completeArt: FrameResolver = (skin, weapon, pose, technique) => {
  const prefix = `${skin}-${skin.startsWith('B') ? 'natural' : weapon}-`;
  const id = `${prefix}${technique ? `${technique}-` : ''}${pose}`;
  return { id } as StaticSpriteArt;
};

it('recognizes dedicated technique art as complete', () => {
  const resolveArt = fixtureArt(
    new Set(['W05F-bow-aimed-shot-draw', 'W05F-bow-aimed-shot-release']),
  );
  const frames = framesFor('W05F', 'bow', 'aimed-shot', resolveArt);
  expect(frames.every((frame) => frame.dedicated && frame.missingFrameIds.length === 0)).toBe(true);
});

it('requests only a missing technique frame when ordinary art provides fallback', () => {
  const resolveArt = fixtureArt(new Set(['W01-sword-shield-windup', 'W01-sword-shield-strike']));
  const frames = framesFor('W01', 'sword-shield', 'armor-pressure', resolveArt);
  expect(frames.map(({ missingFrameIds }) => missingFrameIds)).toEqual([
    ['W01-sword-shield-armor-pressure-windup'],
    ['W01-sword-shield-armor-pressure-strike'],
  ]);
  expect(frames.flatMap(({ missingFrameIds }) => missingFrameIds)).not.toContain(
    'W01-sword-shield-windup',
  );

  const missingGenericAndTechnique = framesFor(
    'W01',
    'sword-shield',
    'armor-pressure',
    () => undefined,
  );
  expect(missingGenericAndTechnique[0]?.missingFrameIds).toEqual([
    'W01-sword-shield-windup',
    'W01-sword-shield-armor-pressure-windup',
  ]);
});

it('keeps real-roster export consistent with current coverage, including a complete gallery', () => {
  expect(missingFrameManifest(completeArt).groups).toEqual([]);

  const manifest = missingFrameManifest();
  for (const [fighterId] of fighters) {
    for (const weapon of fighterWeapons(fighterId)) {
      const hasMissingFrames = availableActions(weapon).some((action) =>
        framesFor(fighterId, weapon, action).some((frame) => frame.missingFrameIds.length > 0),
      );
      const group = manifest.groups.find(
        (candidate) => candidate.fighter.id === fighterId && candidate.weapon.id === weapon,
      );
      expect(Boolean(group)).toBe(hasMissingFrames);
      if (!group) continue;
      const ids = group.missingFrames.map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(group.missingFrames.every(({ uses }) => uses.length > 0)).toBe(true);
    }
  }
  expect(phaseName('draw', 'W08')).toBe('взведение арбалета');
});

it('queues the exact missing ready stance for a declared alternate kit', () => {
  const resolveWeapons = loadoutArt.fighterWeapons;
  const missingBow = vi.spyOn(loadoutArt, 'fighterWeapons').mockImplementation((skin) => {
    const available = resolveWeapons(skin);
    return skin === 'W13' ? available.filter((weapon) => weapon !== 'bow') : available;
  });
  try {
    const manifest = missingReadyFrameManifest();
    const group = manifest.groups.find(
      ({ fighter, weapon }) => fighter.id === 'W13' && weapon.id === 'bow',
    );
    expect(manifest.schemaVersion).toBe(1);
    expect(group?.missingFrames).toEqual([
      {
        id: 'W13-bow-ready',
        fileName: 'W13-bow-ready.webp',
        uses: [{ action: 'loadout', pose: 'ready' }],
      },
    ]);
    expect(manifest.groups.filter(({ fighter }) => fighter.id === 'W13')).toEqual([group]);
    expect(manifest.groups.map(({ fighter }) => fighter.id)).not.toContain('W09');
  } finally {
    missingBow.mockRestore();
  }
});

it('exports an empty ready queue for the complete declared roster', () => {
  expect(missingReadyFrameManifest()).toEqual({ schemaVersion: 1, groups: [] });
});

it('keeps gallery skill compatibility in parity with canonical combat skills', () => {
  const skillActions = new Set([
    'shield-brace',
    'armor-pressure',
    'reach-thrust',
    'aimed-shot',
    'rally',
  ]);
  for (const weapon of [
    'sword-shield',
    'spear',
    'bow',
    'raider',
    'great-weapon',
    'fists',
  ] as const) {
    const gallerySkills = availableActions(weapon).filter((action) => skillActions.has(action));
    const canonicalSkills = COMBAT_SKILLS.filter((skill) =>
      skill.equipment.some((equipped) => equipped === weapon),
    ).map(({ skillId }) => skillId);
    expect(new Set(gallerySkills)).toEqual(new Set(canonicalSkills));
  }
});
