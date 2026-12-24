import { expect, it, vi } from 'vitest';
import { portraitCrop } from './fighter-portraits.js';
import {
  portraitForFighter,
  portraitForUnit,
  spriteForUnit,
  spriteGeometry,
  spriteScale,
} from './sprite-art.js';
import * as loadoutArt from './fighter-loadouts.js';
import {
  actionLoadoutArt,
  fighterWeapons,
  fixedFighters,
  isLoadoutFighter,
  loadoutFighters,
  loadoutWeapons,
  loadoutActionFrames,
} from './fighter-loadouts.js';

it('aligns the gaze, limits crown clearance and scales uniformly across source sizes', () => {
  expect(portraitCrop(200, 10, 59, 90)).toEqual([110, -2, 180, 180]);
  expect(portraitCrop(200, 10, 80, 90)).toEqual([110, -1, 180, 180]);
  expect(portraitCrop(200, 10, 30, 90)).toEqual([110, -13, 180, 180]);
  expect(portraitCrop(400, 20, 118, 180)).toEqual([220, -4, 360, 360]);
});

it.each(['W03', 'W06'] as const)(
  'uses the same ready drawing for %s on the field and in the queue',
  (id) => {
    const weaponId = fixedFighters[id].weapon;
    const ready = spriteForUnit({ id, fighterSkin: id, weaponId } as never);
    expect(ready.url).toContain(`${id}-${weaponId}-ready.webp`);
    expect(portraitForFighter(id).url).toBe(ready.url);
    const poses = loadoutActionFrames(id, weaponId).map((frame) => frame.id);
    for (const pose of [
      'windup',
      'strike',
      'recover',
      'stride-a',
      'stride-b',
      'guard',
      'armor-pressure-windup',
      'armor-pressure-strike',
      'rally',
      'hit',
      'evade',
      'fall',
    ]) {
      expect(poses).toContain(`${id}-${weaponId}-${pose}`);
    }
  },
);

it('uses one square head crop per stable portrait and leaves other silhouettes whole', () => {
  for (const id of Object.keys({
    ...loadoutFighters,
    ...fixedFighters,
  }) as loadoutArt.FighterSkin[]) {
    const portrait = portraitForFighter(id);
    const [left, top, width, height] = portrait.portraitBounds!;
    expect(width).toBe(height);
    expect(width).toBeGreaterThan(0);
    expect(left + width / 2).toBeGreaterThan(0);
    expect(left + width / 2).toBeLessThan(portrait.width);
    expect(top + height).toBeLessThan(portrait.footY);
    expect(portraitForUnit({ id, fighterSkin: id } as never)).toEqual(portrait);
  }
  expect(portraitForUnit({ id: 'legacy', profileId: 'W03' } as never)).toEqual(
    portraitForFighter('W03'),
  );
  for (const visualKind of ['unknown', 'creature']) {
    const unit = { id: 'B001', visualKind } as never;
    expect(portraitForUnit(unit)).toEqual(spriteForUnit(unit));
    expect(portraitForUnit(unit).portraitBounds).toBeUndefined();
  }
});

it.each([
  ['W01', 'sword-shield', 'human', 1.4, 1096],
  ['B002', undefined, 'creature', 1.62, 951],
  ['B053', undefined, 'creature', 1.62, 1206],
  ['W01', 'fists', 'human', 1.4, 572],
  ['unknown', undefined, 'human', 1.23, 418],
] as const)(
  'preserves dimensions, pivot and padded corners for %s/%s',
  (profileId, weaponId, visualKind, bodyHeight, sourceHeight) => {
    const art = spriteForUnit({ id: profileId, profileId, weaponId, visualKind } as never);
    const scale = (bodyHeight * 0.82) / sourceHeight;
    expect(spriteScale(art)).toBe(scale);
    const geometry = spriteGeometry(art);
    expect(geometry.width).toBe(art.width * scale);
    expect(geometry.height).toBe(art.height * scale);
    expect(geometry.anchorX).toBe((art.footX / art.width - 0.5) * (art.width * scale));
    expect(geometry.footY).toBe((art.footY - art.height / 2) * scale);
    expect(geometry.corners).toHaveLength(6);
    const [left, top, w, h] = art.visibleBounds;
    const right = left + w;
    const bottom = top + h;
    expect(geometry.corners).toEqual([
      { x: (left - art.footX) * scale, up: (art.footY - top) * scale },
      { x: (left - art.footX) * scale, up: (art.footY - bottom) * scale },
      { x: (left - art.footX) * scale, up: 0 },
      { x: (right - art.footX) * scale, up: (art.footY - top) * scale },
      { x: (right - art.footX) * scale, up: (art.footY - bottom) * scale },
      { x: (right - art.footX) * scale, up: 0 },
    ]);
  },
);

it.each(Object.keys(loadoutFighters).filter(isLoadoutFighter))(
  'keeps %s across the available weapons and resolves the matching action art',
  (skin) => {
    const weapons = fighterWeapons(skin);
    expect(weapons).toEqual(loadoutWeapons);
    const urls = new Set<string>();
    const portraits = new Set<string>();
    for (const weaponId of weapons) {
      const unit = { id: 'fighter', fighterSkin: skin, visualKind: 'human', weaponId } as never;
      const ready = spriteForUnit(unit);
      const action = actionLoadoutArt(skin, weaponId, weaponId === 'bow' ? 'draw' : 'strike');
      expect(ready.id).toBe(skin);
      expect(ready.url).toBeTruthy();
      const usesW05ReadyStance = skin === 'W05' && weaponId !== 'bow' && weaponId !== 'spear';
      const usesW13ReadyStance =
        skin === 'W13' && weaponId !== 'sword-shield' && weaponId !== 'spear';
      const usesW15ReadyStance = skin === 'W15' && weaponId !== 'bow' && weaponId !== 'raider';
      const hasReadyStanceOnly =
        usesW05ReadyStance ||
        usesW13ReadyStance ||
        usesW15ReadyStance ||
        ((skin === 'W16' || skin === 'W17') && weaponId !== loadoutFighters[skin].weapon);
      if (hasReadyStanceOnly) {
        expect(ready.url).toContain(`${skin}-${weaponId}-ready.webp`);
        const legacy = {
          id: 'legacy-fighter',
          profileId: skin,
          sex: skin === 'W16' ? 'female' : 'male',
          weaponId,
        } as never;
        expect(spriteForUnit(legacy)).toEqual(ready);
      }
      if (action || !hasReadyStanceOnly) {
        expect(action?.url).toBeTruthy();
        expect(action?.url).not.toBe(ready.url);
        expect(action?.footY).toBeLessThanOrEqual(action?.height ?? 0);
      }
      urls.add(ready.url);
      portraits.add(portraitForUnit(unit).url);
    }
    expect(urls.size).toBe(weapons.length);
    expect(portraits.size).toBe(1);
  },
);

it.each([
  ['W05', 'bow', 'aimed-shot', 'release'],
  ['W05', 'spear', 'reach-thrust', 'strike'],
  ['W05', 'spear', 'reach-thrust', 'windup'],
  ['W14', 'raider', 'armor-pressure', 'windup'],
  ['W14', 'raider', 'armor-pressure', 'strike'],
  ['W13', 'sword-shield', 'armor-pressure', 'strike'],
  ['W13', 'spear', 'reach-thrust', 'strike'],
] as const)('uses a dedicated drawing for %s with %s and %s', (skin, weapon, technique, pose) => {
  const drawing = actionLoadoutArt(skin, weapon, pose, technique);
  expect(drawing?.id).toBe(`${skin}-${weapon}-${technique}-${pose}`);
  expect(drawing).not.toBe(actionLoadoutArt(skin, weapon, pose));
  expect(loadoutActionFrames(skin, weapon)).toContain(drawing);
});

it('keeps W15 identity and portrait stable while swapping its axe and bow loadouts', () => {
  expect(fighterWeapons('W15')).toEqual(expect.arrayContaining(['raider', 'bow']));
  const unit = {
    id: 'grey-mercenary',
    profileId: 'W15',
    visualKind: 'human',
    sideId: 'human',
    status: 'active',
    position: { q: 0, r: 0 },
    pools: {},
  } as const;
  const axe = spriteForUnit({ ...unit, weaponId: 'raider' } as never);
  const bow = spriteForUnit({ ...unit, weaponId: 'bow' } as never);
  expect(axe.url).toContain('W15-raider-ready.webp');
  expect(bow.url).toContain('W15-bow-ready.webp');
  expect(axe.id).toBe('W15');
  expect(bow.id).toBe('W15');
  expect(spriteForUnit(unit as never).url).toContain('W15-raider-ready.webp');
  const portrait = portraitForUnit({ ...unit, weaponId: 'raider' } as never);
  expect(portrait.url).toContain('W15-raider-ready.webp');
  expect(portrait.portraitBounds).toEqual([37, -11, 119, 119]);
  expect(portraitForUnit({ ...unit, weaponId: 'bow' } as never)).toMatchObject({
    url: portrait.url,
    portraitBounds: portrait.portraitBounds,
  });

  for (const weapon of ['raider', 'bow'] as const) {
    const ordinaryAttack = weapon === 'bow' ? 'release' : 'strike';
    for (const pose of [
      weapon === 'bow' ? 'draw' : 'windup',
      ordinaryAttack,
      'recover',
      'stride-a',
      'stride-b',
      'guard',
      'hit',
      'evade',
      'rally',
      'fall',
    ] as const) {
      const drawing = actionLoadoutArt('W15', weapon, pose);
      expect(drawing?.id).toBe(`W15-${weapon}-${pose}`);
      expect(loadoutActionFrames('W15', weapon)).toContain(drawing);
    }
  }
  for (const [weapon, technique, poses] of [
    ['raider', 'armor-pressure', ['windup', 'strike']],
    ['bow', 'aimed-shot', ['draw', 'release']],
  ] as const) {
    for (const pose of poses) {
      const drawing = actionLoadoutArt('W15', weapon, pose, technique);
      expect(drawing?.id).toBe(`W15-${weapon}-${technique}-${pose}`);
      expect(loadoutActionFrames('W15', weapon)).toContain(drawing);
    }
  }
});

it('keeps the unknown portrait when an observed sex conflicts with a roster profile', () => {
  const unit = {
    id: 'observed-crossbowman',
    profileId: 'W08',
    visualKind: 'human',
    sex: 'male',
    weaponId: 'bow',
  } as const;
  expect(spriteForUnit(unit as never).id).toBe('unknown-combatant');
  expect(portraitForUnit(unit as never).id).toBe('unknown-combatant');
});

it.each([
  ['W13', 'bow', /bow-youth\.webp/],
  ['W15', 'fists', /w01-unarmed\/sprite\.webp/],
] as const)('preserves unsupported legacy equipment for %s with %s', (profileId, weaponId, url) => {
  const unit = {
    id: `legacy-${profileId}`,
    profileId,
    visualKind: 'human',
    sex: 'male',
    weaponId,
  } as const;
  const resolveReady = loadoutArt.readyLoadoutArt;
  const missingReady = vi
    .spyOn(loadoutArt, 'readyLoadoutArt')
    .mockImplementation((skin, weapon) =>
      skin === profileId && weapon === weaponId ? undefined : resolveReady(skin, weapon),
    );
  try {
    expect(spriteForUnit(unit as never).url).toMatch(url);
    const defaultUnit = { ...unit, weaponId: loadoutFighters[profileId].weapon };
    expect(portraitForUnit(unit as never)).toEqual(portraitForUnit(defaultUnit as never));
  } finally {
    missingReady.mockRestore();
  }
});

it.each([
  ['sword-shield', 'armor-pressure'],
  ['spear', 'reach-thrust'],
] as const)('preloads the mercenary movement and technique frames with %s', (weapon, technique) => {
  const frames = loadoutActionFrames('W13', weapon);
  for (const phase of [
    'stride-a',
    'stride-b',
    'hit',
    'evade',
    'fall',
    'recover',
    'guard',
  ] as const) {
    const drawing = actionLoadoutArt('W13', weapon, phase);
    expect(drawing?.id).toBe(`W13-${weapon}-${phase}`);
    expect(frames).toContain(drawing);
  }
  const windup = actionLoadoutArt('W13', weapon, 'windup', technique);
  expect(windup?.id).toBe(`W13-${weapon}-${technique}-windup`);
  expect(windup).not.toBe(actionLoadoutArt('W13', weapon, 'windup'));
  expect(frames).toContain(windup);
});

it('selects the observed fighter and equipped weapon without inferring identity from a name', () => {
  const unit = {
    id: 'company-2',
    name: 'W01',
    visualKind: 'human',
    sex: 'female',
    weaponId: 'spear',
  } as const;
  expect(spriteForUnit(unit as never).url).toContain('/female-spear-v1.webp');
  expect(spriteForUnit({ ...unit, weaponId: 'bow' } as never).url).toContain('/bow-hood.webp');
  expect(spriteForUnit({ ...unit, sex: 'male', profileId: 'W02' } as never).url).toMatch(
    /(pike-tall|spear-veteran)\.webp/,
  );
  expect(spriteForUnit({ ...unit, visualKind: 'unknown' } as never).id).toBe('unknown-combatant');
  expect(spriteForUnit({ ...unit, weaponId: 'fists' } as never).id).toBe('unknown-combatant');
});

it('uses the spearfighter’s original portrait and only resolves poses for the equipped weapon', () => {
  const unit = {
    id: 'scout',
    sideId: 'human',
    status: 'active',
    position: { q: 0, r: 0 },
    pools: {},
    profileId: 'W04',
    visualKind: 'human',
    sex: 'female',
    weaponId: 'spear',
  } as const;
  expect(spriteForUnit(unit).id).toBe('W04F');
  expect(portraitForUnit({ ...unit, weaponId: 'bow' }).url).toBe(portraitForUnit(unit).url);
  expect(actionLoadoutArt('W04F', 'bow', 'release')?.id).toBe('W04F-bow-release');
  expect(actionLoadoutArt('W04F', 'spear', 'recover')?.id).toBe('W04F-spear-recover');
  expect(actionLoadoutArt('W04F', 'sword-shield', 'hit')?.id).toBe('W04F-sword-shield-hit');
  expect(actionLoadoutArt('W04F', 'bow', 'brace')).toBeUndefined();
});

it('keeps the hooded fighter’s portrait and weapon when playing her techniques and reactions', () => {
  const unit = {
    id: 'hooded-archer',
    profileId: 'W05',
    visualKind: 'human',
    sex: 'female',
    weaponId: 'bow',
    sideId: 'human',
    status: 'active',
    position: { q: 0, r: 0 },
    pools: {},
  } as const;
  expect(spriteForUnit(unit).url).toContain('/bow-hood.webp');
  const sword = { ...unit, weaponId: 'sword-shield' } as const;
  expect(spriteForUnit(sword).id).toBe('W05F');
  expect(spriteForUnit(sword).url).not.toBe(spriteForUnit(unit).url);
  expect(portraitForUnit(sword).url).toBe(portraitForUnit(unit).url);
  for (const [weapon, technique, phases] of [
    ['sword-shield', 'armor-pressure', ['windup', 'strike']],
    ['spear', 'reach-thrust', ['windup', 'strike']],
    ['bow', 'aimed-shot', ['draw', 'release']],
  ] as const) {
    const preloaded = loadoutActionFrames('W05F', weapon);
    for (const phase of phases) {
      const drawing = actionLoadoutArt('W05F', weapon, phase, technique);
      expect(drawing?.id).toBe(`W05F-${weapon}-${technique}-${phase}`);
      expect(preloaded).toContain(drawing);
    }
  }
  for (const phase of ['brace', 'rally', 'hit', 'evade'] as const) {
    expect(actionLoadoutArt('W05F', 'sword-shield', phase)?.id).toBe(`W05F-sword-shield-${phase}`);
    expect(actionLoadoutArt('W05F', 'bow', phase)).toBeUndefined();
  }
});

it.each(['bow', 'sword-shield'] as const)(
  'preloads both grounded strides and the fall with the hooded fighter’s %s',
  (weapon) => {
    const frames = loadoutActionFrames('W05F', weapon);
    for (const pose of ['stride-a', 'stride-b', 'fall'] as const) {
      const drawing = actionLoadoutArt('W05F', weapon, pose);
      expect(drawing?.id).toBe(`W05F-${weapon}-${pose}`);
      expect(frames).toContain(drawing);
    }
    expect(actionLoadoutArt('W05F', 'spear', 'stride-a')).toBeUndefined();
  },
);

it.each([
  ['sword-shield', 'armor-pressure', 'windup', 'strike'],
  ['spear', 'reach-thrust', 'windup', 'strike'],
  ['bow', 'aimed-shot', 'draw', 'release'],
] as const)(
  'loads the scout’s %s %s art and retains ordinary attack art',
  (weapon, skill, start, end) => {
    const preloaded = loadoutActionFrames('W04F', weapon);
    for (const pose of [start, end]) {
      const ordinary = actionLoadoutArt('W04F', weapon, pose);
      const special = actionLoadoutArt('W04F', weapon, pose, skill);
      expect(ordinary?.url).toBeTruthy();
      expect(special?.url).toBeTruthy();
      expect(special?.url).not.toBe(ordinary?.url);
      expect(preloaded).toContain(special);
    }
    expect(
      actionLoadoutArt('W04F', weapon, end, skill === 'aimed-shot' ? 'reach-thrust' : 'aimed-shot'),
    ).toBe(actionLoadoutArt('W04F', weapon, end));
  },
);

it('uses the approved crossbow fighter and authored aiming, release and recovery drawings', () => {
  const unit = {
    id: 'crossbow',
    profileId: 'W08',
    visualKind: 'human',
    weaponId: 'bow',
    sideId: 'human',
    status: 'active',
    position: { q: 0, r: 0 },
    pools: {},
  } as const;
  expect(spriteForUnit(unit).url).toContain('/crossbow-braid.webp');
  for (const pose of ['draw', 'release', 'recover'] as const) {
    expect(actionLoadoutArt('W08', 'bow', pose)?.id).toBe(`W08-bow-${pose}`);
  }
});

it('keeps the commander distinct in a live battle profile and its animation preview', () => {
  const commander = {
    id: 'human-6',
    sideId: 'human',
    status: 'active',
    position: { q: 4, r: 8 },
    pools: {},
    profileId: 'W10',
    visualKind: 'human',
    weaponId: 'sword-shield',
  } as const;
  const sprite = spriteForUnit(commander);
  expect(sprite.id).toBe('W10');
  expect(sprite.url).toContain('W10-sword-shield-ready.webp');
  expect(spriteForUnit({ ...commander, fighterSkin: 'W10' })).toEqual(sprite);
  expect(portraitForUnit(commander).id).toBe('W10');
  expect(spriteForUnit({ ...commander, weaponId: 'spear' }).id).toMatch(/^W04/);
  const drawings = loadoutActionFrames(sprite.id, commander.weaponId);
  for (const pose of ['brace', 'rally', 'hit', 'evade', 'stride-a', 'stride-b', 'fall'] as const) {
    expect(drawings).toContain(actionLoadoutArt(sprite.id, commander.weaponId, pose));
  }
  expect(actionLoadoutArt(sprite.id, commander.weaponId, 'strike', 'armor-pressure')?.url).not.toBe(
    actionLoadoutArt(sprite.id, commander.weaponId, 'strike')?.url,
  );
});

it.each(Object.entries(fixedFighters))(
  'preloads the correct three attack drawings for %s',
  (id, { weapon }) => {
    const frames = loadoutActionFrames(id, weapon);
    for (const name of ['windup', 'strike', 'recover']) {
      expect(frames.some((frame) => frame.id === `${id}-${weapon}-${name}` && !!frame.url)).toBe(
        true,
      );
    }
    expect(loadoutActionFrames(id, 'fists')).toEqual([]);
  },
);

it('uses the raised shield, rally and recoil drawings of the ochre sword fighter', () => {
  for (const pose of ['brace', 'rally', 'hit'] as const) {
    expect(actionLoadoutArt('W01', 'sword-shield', pose)?.id).toBe(`W01-sword-shield-${pose}`);
  }
  expect(actionLoadoutArt('W01', 'sword-shield', 'evade')?.id).not.toBe('W01-sword-shield-brace');
});

it.each([
  ['W01', 'sword-shield', 'bow'],
  ['W04F', 'spear', 'sword-shield'],
  ['W08', 'bow', 'spear'],
] as const)(
  'preloads the drawn steps and fall for %s with its matching weapon',
  (skin, weapon, other) => {
    const frames = loadoutActionFrames(skin, weapon);
    for (const phase of ['stride-a', 'stride-b', 'fall'] as const) {
      const drawing = actionLoadoutArt(skin, weapon, phase);
      expect(drawing?.id).toBe(`${skin}-${weapon}-${phase}`);
      expect(frames).toContain(drawing);
      expect(actionLoadoutArt(skin, other, phase)).toBeUndefined();
    }
  },
);

it.each([
  ['sword-shield', 'armor-pressure'],
  ['great-weapon', 'armor-pressure'],
  ['raider', 'armor-pressure'],
  ['spear', 'reach-thrust'],
] as const)('keeps the braided fighter with %s and draws a distinct %s', (weaponId, skill) => {
  const unit = {
    id: 'braided',
    profileId: 'W08',
    sideId: 'human',
    status: 'active',
    visualKind: 'human',
    position: { q: 3, r: 5 },
    pools: {},
    weaponId,
  } as const;
  const sprite = spriteForUnit(unit);
  expect(sprite.id).toBe('W08');
  expect(sprite.url).toContain(`W08-${weaponId}-ready.webp`);
  expect(portraitForUnit(unit).url).toContain('/crossbow-braid.webp');
  const special = actionLoadoutArt(sprite.id, weaponId, 'strike', skill);
  expect(special?.id).toBe(`W08-${weaponId}-${skill}-strike`);
  expect(loadoutActionFrames(sprite.id, weaponId)).toContain(special);
  expect(actionLoadoutArt(sprite.id, weaponId, 'rally')?.id).toBe(`W08-${weaponId}-rally`);
});

it('preloads the crossbow guard and both kneeling aimed shot phases', () => {
  const frames = loadoutActionFrames('W08', 'bow');
  const guard = actionLoadoutArt('W08', 'bow', 'guard');
  expect(guard?.id).toBe('W08-bow-guard');
  expect(frames).toContain(guard);
  for (const phase of ['draw', 'release'] as const) {
    const aimed = actionLoadoutArt('W08', 'bow', phase, 'aimed-shot');
    expect(aimed?.id).toBe(`W08-bow-aimed-shot-${phase}`);
    expect(frames).toContain(aimed);
    expect(actionLoadoutArt('W08', 'bow', phase)?.id).toBe(`W08-bow-${phase}`);
  }
});

it.each([
  ['W01F', 'sword-shield', 'sword-grey-bob.webp'],
  ['W01S', 'sword-shield', 'slate.webp'],
  ['W04F', 'spear', 'female-spear-v1.webp'],
  ['W04P', 'spear', 'pike-tall.webp'],
  ['W05F', 'bow', 'bow-hood.webp'],
  ['W13', 'sword-shield', 'W13-sword-shield-ready.webp'],
  ['W14', 'raider', 'W14-raider-ready.webp'],
  ['W16', 'spear', 'W16-spear-ready.webp'],
  ['W17', 'sword-shield', 'W17-sword-shield-ready.webp'],
] as const)(
  'keeps the editor profile %s explicit regardless of the unit ID',
  (profileId, weaponId, source) => {
    for (const id of ['fighter', 'another-fighter']) {
      const unit = { id, profileId, weaponId, visualKind: 'human' } as never;
      expect(spriteForUnit(unit).id).toBe(profileId);
      expect(portraitForUnit(unit).url).toContain(source);
    }
  },
);

it.each([
  ['B001', 'LEFT'],
  ['B002', 'RIGHT'],
  ['B003', 'RIGHT'],
  ['B004', 'RIGHT'],
  ['B007', 'RIGHT'],
] as const)(
  'keeps %s oriented and scaled in its natural poses without needing a public weapon',
  (profileId, facing) => {
    const unit = {
      id: profileId,
      profileId,
      sideId: 'opponent',
      status: 'active',
      visualKind: 'creature',
      position: { q: 0, r: 0 },
      pools: {},
    } as const;
    const base = spriteForUnit(unit);
    expect(base.facing).toBe(facing);
    const phases = ['stride-a', 'stride-b', 'windup', 'strike', 'hit', 'fall'] as const;
    for (const phase of phases) {
      const drawing = actionLoadoutArt(profileId, 'sword-shield', phase);
      expect(drawing?.url).toBeTruthy();
      expect(drawing?.facing).toBe(facing);
      expect(spriteScale(drawing!) * drawing!.bodyHeight).toBeCloseTo(
        spriteScale(base) * base.bodyHeight,
      );
    }
  },
);

it('selects drawn low attacks when available and preserves other fighters’ attacks', () => {
  for (const id of ['W16', 'W17'] as const) {
    const weapon = loadoutFighters[id].weapon;
    const frames = loadoutActionFrames(id, weapon);
    for (const phase of [
      'low-strike',
      'hit',
      'evade',
      'guard',
      'fall',
      'windup',
      'strike',
      'recover',
      'stride-a',
      'stride-b',
    ] as const) {
      const drawing = actionLoadoutArt(id, weapon, phase);
      expect(drawing?.id).toBe(`${id}-${weapon}-${phase}`);
      expect(frames).toContain(drawing);
    }
  }
  expect(actionLoadoutArt('W01', 'sword-shield', 'low-strike')).toBe(
    actionLoadoutArt('W01', 'sword-shield', 'strike'),
  );
});
