import { expect, it } from 'vitest';
import { spriteForUnit, spriteGeometry, spriteScale } from './sprite-art.js';

it.each([
  ['W01', 'sword-shield', 'human', 1.4, 1096],
  ['B002', undefined, 'creature', 1.62, 951],
  ['B053', undefined, 'creature', 1.62, 1206],
  ['W01', 'fists', 'human', 1.4, 1102],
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

it('uses the measured unarmed W01 derivative for a public fists weapon', () => {
  const sprite = spriteForUnit({
    id: 'company.fighter.01',
    name: 'Unarmed fighter',
    profileId: 'W01',
    sideId: 'companies',
    position: { q: 0, r: 0 },
    status: 'active',
    weaponId: 'fists',
    visualKind: 'human',
  } as never);

  expect(sprite).toMatchObject({
    id: 'W01-unarmed',
    width: 1330,
    height: 1183,
    bodyHeight: 1102,
    footX: 658,
    footY: 1146,
    visibleBounds: [257, 38, 836, 1114],
  });
  expect(sprite.url).toContain('/ink-roster-2026-10-27/unarmed-ochre.png');
});

it('selects the observed fighter and equipped weapon without inferring identity from a name', () => {
  const unit = {
    id: 'company-2',
    name: 'W01',
    visualKind: 'human',
    sex: 'female',
    weaponId: 'spear',
  } as const;
  expect(spriteForUnit(unit as never).url).toContain('/female-spear-v1.png');
  expect(spriteForUnit({ ...unit, weaponId: 'bow' } as never).url).toContain('/bow-hood.png');
  expect(spriteForUnit({ ...unit, sex: 'male', profileId: 'W02' } as never).url).toMatch(
    /(pike-tall|spear-veteran)\.png/,
  );
  expect(spriteForUnit({ ...unit, visualKind: 'unknown' } as never).id).toBe('unknown-combatant');
  expect(spriteForUnit({ ...unit, weaponId: 'fists' } as never).id).toBe('W04F-unarmed');
});
