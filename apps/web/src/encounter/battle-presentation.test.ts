import { expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EncounterControlGrantDto, EncounterPublicProjectionDto } from '@warwrit/protocol';
import { toEncounterBattlePresentation } from './battle-presentation.js';
import { fromCombatLabView } from '../combat-lab/battle-presentation.js';
import { battleMotionFrame, planBattleMotion } from '../combat-lab/battle-motion.js';
import { BattleOutcome } from '../combat-lab/BattleOutcome.js';
import { UnitCard } from '../combat-lab/BattleUnitCard.js';
import { BattleLog } from '../combat-lab/BattleLog.js';
import { UnitVitals } from '../combat-lab/UnitVitals.js';
import { actionLoadoutArt } from '../combat-lab/fighter-loadouts.js';
import { portraitForUnit, spriteForUnit } from '../combat-lab/sprite-art.js';

const projection: EncounterPublicProjectionDto = {
  version: 1,
  encounterId: '9e0b0cb1-e4cb-42c3-9bba-2f10e0f2d879',
  revision: 8,
  status: 'active',
  round: 3,
  activationId: 'activation-8',
  actorUnitId: 'company.fists',
  deadlineAt: null,
  initiativeOrder: ['company.fists', 'world.wolf.leader.01'],
  turnIndex: 0,
  map: {
    hexes: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ],
    blocked: [],
    tiles: [
      { q: 0, r: 0, height: 0, terrain: 'plain' },
      { q: 1, r: 0, height: 0, terrain: 'mud' },
    ],
  },
  units: [
    {
      id: 'company.fists',
      sideId: 'companies',
      q: 0,
      r: 0,
      health: 18,
      maximumHealth: 24,
      weaponId: 'fists',
      armor: 5,
      stamina: 7,
      morale: 12,
      guarding: false,
      status: 'active',
      threat: null,
    },
    {
      id: 'world.wolf.leader.01',
      sideId: 'wolves',
      q: 1,
      r: 0,
      health: 9,
      status: 'active',
      threat: {
        targetId: 'company.fists',
        damage: { minimum: 3, maximum: 6 },
        responseReceived: false,
      },
    },
  ],
};

it('distinguishes the allied company, an own turn without a grant, and all allied losses', () => {
  const [ours, wolf] = projection.units;
  const sideId = 'first-hunt-companies';
  const ally = { ...ours!, id: 'company.partner', sideId, r: 1 };
  const joint = {
    ...projection,
    units: [{ ...ours!, sideId }, ally, wolf!],
  };
  const present = (actorUnitId: string) =>
    toEncounterBattlePresentation({ ...joint, actorUnitId }, undefined, (unit) => unit.id, [
      'company.fists',
    ]);
  for (const [actorUnitId, label] of [
    ['company.partner', 'Ход союзного отряда'],
    ['company.fists', 'Ход вашего отряда'],
    [wolf!.id, 'Ход противника'],
  ] as const) {
    const view = present(actorUnitId);
    expect(view.controlledUnitIds).toEqual([]);
    expect(
      renderToStaticMarkup(
        createElement(UnitCard, {
          view,
          unit: view.units.find(({ id }) => id === actorUnitId),
          actor: true,
        }),
      ),
    ).toContain(label);
  }

  const view = toEncounterBattlePresentation(
    {
      ...joint,
      status: 'resolved',
      units: joint.units.map((unit) =>
        unit.sideId === sideId ? { ...unit, status: 'dead' } : unit,
      ),
      outcome: { reason: 'last-side-standing', winnerSideId: wolf!.sideId },
    },
    undefined,
    (unit) => unit.id,
    ['company.fists'],
  );
  const result = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: undefined,
    }),
  );
  expect(result).toContain('Ваш отряд и союзники');
  expect(result).toContain('В вашей роте и у союзников не осталось бойцов в строю.');
});

function grant(revision = projection.revision): EncounterControlGrantDto {
  return {
    version: 1,
    encounterId: projection.encounterId,
    revision,
    controllableUnitIds: ['company.fists'],
    actorActions: {
      activationId: 'activation-8',
      actorId: 'company.fists',
      permittedIntents: ['move', 'attack', 'wait'],
    },
    tactical: {
      activationId: 'activation-8',
      actorId: 'company.fists',
      actionPoints: 2,
      stamina: 7,
      moves: [
        {
          to: { q: 1, r: 0 },
          path: [{ q: 1, r: 0 }],
          actionPointCost: 1,
          staminaCost: 2,
          fireDamage: 0,
          reactionCount: 0,
        },
      ],
      attacks: [
        {
          targetId: 'world.wolf.leader.01',
          hitChance: 40,
          actionPointCost: 1,
          staminaCost: 3,
          damage: {
            health: { minimum: 1, maximum: 4 },
            armor: { minimum: 0, maximum: 1 },
          },
        },
      ],
    },
  };
}

it('renders a combatant, target and both losses in the same action order', () => {
  const [actor, target] = projection.units;
  const otherWolf = { ...target!, id: 'world.wolf.other' };
  const attack = {
    id: '8:0',
    revision: 8,
    ordinal: 0,
    type: 'attack.resolved',
    unitId: actor!.id,
    targetId: target!.id,
    hit: true,
    armorDamage: null,
    healthDamage: null,
  } as const;
  const view = toEncounterBattlePresentation(
    {
      ...projection,
      units: [...projection.units, otherWolf],
      eventLog: {
        events: [
          attack,
          {
            id: '8:1',
            revision: 8,
            ordinal: 1,
            type: 'unit.damaged',
            unitId: target!.id,
            targetId: null,
            hit: null,
            armorDamage: 4,
            healthDamage: 7,
          },
        ],
        omittedEventPrefix: 9,
      },
    },
    undefined,
    (unit) => (unit.id === actor!.id ? 'Релл' : 'Волк'),
  );
  expect(view.units.map(({ name }) => name)).toEqual(['Релл', 'Волк 1', 'Волк 2']);
  const html = renderToStaticMarkup(
    createElement(BattleLog, { view, status: '', selectedUnitId: null, onSelectUnit: () => {} }),
  );
  expect(html).toContain('События боя (2)');
  const attackText = 'Атака · Релл → Волк 1 · попадание';
  const damageText = 'Получен урон · Волк 1 · здоровье −7 · броня −4';
  expect(html).toContain(attackText);
  expect(html).toContain(damageText);
  expect(html.indexOf(attackText)).toBeLessThan(html.indexOf(damageText));
});

const label = (unit: EncounterPublicProjectionDto['units'][number]) => unit.id;

it('keeps public observations honest and links only a matching owned quote', () => {
  const view = toEncounterBattlePresentation(projection, grant(), label);
  expect(view.sceneEnvironment).toBe('open-field');
  expect(view.initiativeOrder).toEqual(projection.initiativeOrder);
  expect(view.controlledUnitIds).toEqual(['company.fists']);
  expect(view.activation).toEqual({
    id: 'activation-8',
    actorId: 'company.fists',
    actionPoints: { current: 2 },
  });
  expect(view.movementPreview?.[0]).toMatchObject({ actionPointCost: 1, reactionCount: 0 });
  expect(view.attackPreview?.[0]?.targetId).toBe('world.wolf.leader.01');
  expect(view.units[0]).toMatchObject({
    weaponId: 'fists',
    visualKind: 'human',
    pools: {
      health: { current: 18, maximum: 24 },
      armor: { current: 5 },
      stamina: { current: 7 },
      morale: { current: 12 },
    },
  });
  expect(view.units[0]?.pools.armor).not.toHaveProperty('maximum');
  expect(view.units[1]).toMatchObject({
    visualKind: 'creature',
    threat: { targetId: 'company.fists', targetHex: { q: 0, r: 0 } },
  });
  expect(view.events).toBeUndefined();
});

it('retains the public actor identity but removes private quotes from stale grants', () => {
  const view = toEncounterBattlePresentation(projection, grant(projection.revision - 1), label);
  expect(view.activation).toEqual({ id: 'activation-8', actorId: 'company.fists' });
  expect(view.controlledUnitIds).toEqual([]);
  expect(view.attackPreview).toBeUndefined();
  expect(view.movementPreview).toBeUndefined();
});

it('keeps the company side on a resolved snapshot after the revision grant is gone', () => {
  const resolved = {
    ...projection,
    status: 'resolved' as const,
    activationId: null,
    actorUnitId: null,
    outcome: { reason: 'last-side-standing' as const, winnerSideId: 'companies' },
  };
  const view = toEncounterBattlePresentation(resolved, undefined, label, ['company.fists']);

  expect(view.controlledSideId).toBe('companies');
  expect(view.viewerSideKnown).toBe(true);
  expect(view.controlledUnitIds).toEqual([]);
  expect(view.attackPreview).toBeUndefined();
});

it('renders the persistent health bar from its observed maximum and preserves unknown caps', () => {
  const renderHealth = (maximumHealth: number | undefined) => {
    const observed = {
      ...projection,
      units: projection.units.map((unit) =>
        unit.id === 'company.fists'
          ? (() => {
              const observedUnit = { ...unit, health: 20 };
              if (maximumHealth === undefined) delete observedUnit.maximumHealth;
              else observedUnit.maximumHealth = maximumHealth;
              return observedUnit;
            })()
          : unit,
      ),
    };
    const view = toEncounterBattlePresentation(observed, undefined, label);
    const html = renderToStaticMarkup(createElement(UnitVitals, { unit: view.units[0]! }));
    const percent = html.match(/style="width:([\d.]+)%"/);
    return { html, percent: Number(percent?.[1]) };
  };

  expect(renderHealth(60).percent).toBeCloseTo(100 / 3);
  expect(renderHealth(80).percent).toBe(25);
  const unknown = renderHealth(undefined);
  expect(unknown.html).toContain('Здоровье: 20 · максимум неизвестен');
  expect(unknown.percent).toBe(0);
  expect(renderHealth(60).percent).toBeCloseTo(100 / 3);
});

it('keeps lab-only provenance on lab views while persistent views use their own label', () => {
  const lab = fromCombatLabView({
    sessionId: 'session',
    battleId: 'battle',
    scenarioId: 'combat-lab',
    map: { name: 'Test field', hexes: [], blocked: [] },
    controlledSideId: 'human',
    viewRevision: 1,
    status: 'active',
    round: 1,
    units: [],
    activation: null,
    events: [],
  } as never);
  expect(lab.sourceNote).toContain('без сохранения кампании');
  expect(toEncounterBattlePresentation(projection, undefined, label)).not.toHaveProperty(
    'sourceNote',
  );
});

it('shows escaped living objectives in the persistent battle result without claiming saved effects', () => {
  const terminal: EncounterPublicProjectionDto = {
    ...projection,
    status: 'resolved',
    activationId: null,
    actorUnitId: null,
    outcome: { reason: 'last-side-standing', winnerSideId: 'first-hunt-companies' },
    units: projection.units.map((unit, i) => ({
      ...unit,
      sideId: i === 0 ? 'first-hunt-companies' : 'first-hunt-hostiles',
      status: i === 0 ? 'active' : 'retreated',
    })),
  };
  const view = toEncounterBattlePresentation(terminal, undefined, label, [terminal.units[0]!.id]);
  const html = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: () => {},
    }),
  );
  expect(html).toContain('Цель охоты не выполнена');
  expect(html).toContain('К поручению');
  expect(html).not.toContain('Последствия боя сохранены');
  expect(html).not.toContain('Сохранённый результат');
  expect(toEncounterBattlePresentation(terminal, undefined, label).outcomeNote).toBeUndefined();
  const victory = toEncounterBattlePresentation(
    {
      ...terminal,
      units: terminal.units.map((unit) =>
        unit.status === 'retreated' ? { ...unit, status: 'dead' as const } : unit,
      ),
    },
    undefined,
    label,
    [terminal.units[0]!.id],
  );
  expect(victory.returnToHunt).toBe(true);
  expect(victory.outcomeNote).toContain('после сохранения итогов боя');
  expect(
    toEncounterBattlePresentation(
      {
        ...terminal,
        units: terminal.units.map((unit) => ({
          ...unit,
          status: unit.sideId === 'first-hunt-companies' ? 'retreated' : 'active',
        })),
      },
      undefined,
      label,
      [terminal.units[0]!.id],
    ).outcomeNote,
  ).toBeUndefined();
});

it('carries observed identity only for known members of the viewer’s company', () => {
  const own = projection.units[0]!.id;
  const other = projection.units[1]!.id;
  const view = toEncounterBattlePresentation(projection, grant(), label, [own], {
    [own]: 'female',
    [other]: 'male',
  });
  expect(view.units[0]?.sex).toBe('female');
  expect(view.units[1]).not.toHaveProperty('sex');
  expect(
    toEncounterBattlePresentation(projection, undefined, label, [own]).units[0],
  ).not.toHaveProperty('sex');
});

it('keeps the second female fighter’s identity across equipment and projection order', () => {
  const [first, enemy] = projection.units;
  const scout = { ...first!, id: 'company.scout', weaponId: 'spear' } as const;
  const ids = [scout.id, first!.id];
  const sexes = { [scout.id]: 'female', [first!.id]: 'female' };
  const before = toEncounterBattlePresentation(
    { ...projection, units: [scout, enemy!, first!] },
    undefined,
    label,
    ids,
    sexes,
  );
  const after = toEncounterBattlePresentation(
    { ...projection, units: [first!, { ...scout, weaponId: 'bow' }, enemy!] },
    undefined,
    label,
    [...ids].reverse(),
    sexes,
  );
  expect(before.units.find(({ id }) => id === scout.id)?.fighterSkin).toBe('W04F');
  expect(after.units.find(({ id }) => id === scout.id)).toMatchObject({
    fighterSkin: 'W04F',
    weaponId: 'bow',
  });
  expect(after.units.find(({ id }) => id === enemy!.id)?.fighterSkin).toBeUndefined();
});

it('uses the wolf art for the public world wolf identity regardless of its label', () => {
  const view = toEncounterBattlePresentation(projection, grant(), () => 'След в лесу');
  expect(view.units.find((unit) => unit.id.startsWith('world.wolf.'))).toMatchObject({
    profileId: 'B001',
    visualKind: 'creature',
  });
});

const millRaider = {
  id: 'world.raider.old-mill.front.01',
  sideId: 'first-hunt-hostiles',
  q: 2,
  r: 0,
  health: 60,
  status: 'active',
  weaponId: 'raider',
} as const satisfies EncounterPublicProjectionDto['units'][number];

it('uses the Old Mill axeman’s W15 portrait and strides through a committed campaign move', () => {
  const battle = { ...projection, units: [...projection.units, millRaider] };
  const before = toEncounterBattlePresentation(battle, undefined, label);
  const unitBefore = before.units.find(({ id }) => id === millRaider.id)!;
  expect(unitBefore).toMatchObject({ visualKind: 'human', fighterSkin: 'W15', weaponId: 'raider' });
  expect(spriteForUnit(unitBefore).url).toContain('W15-raider-ready.webp');
  expect(portraitForUnit(unitBefore).id).toBe('W15');
  expect(before.controlledUnitIds).toEqual([]);

  const moved = { ...millRaider, q: 1 };
  const after = toEncounterBattlePresentation(
    {
      ...battle,
      revision: battle.revision + 1,
      units: [moved, ...projection.units],
      motion: [
        {
          kind: 'move',
          unitId: moved.id,
          path: [
            { q: millRaider.q, r: millRaider.r },
            { q: moved.q, r: moved.r },
          ],
        },
      ],
    },
    undefined,
    label,
  );
  const unitAfter = after.units[0]!;
  expect(unitAfter).toMatchObject({ fighterSkin: 'W15', position: { q: 1, r: 0 } });
  const clip = planBattleMotion(before, after, ({ q, r }) => ({ x: q, y: 0, z: r }))!;
  const stance = spriteForUnit(unitAfter);
  for (const [fraction, stride] of [
    [0.25, 'stride-a'],
    [0.75, 'stride-b'],
  ] as const) {
    const drawing = battleMotionFrame(clip, clip.duration * fraction).poses.get(moved.id)?.drawing;
    expect(drawing).toBe(stride);
    expect(actionLoadoutArt(stance.id, unitAfter.weaponId!, drawing!)?.url).toContain(
      `W15-raider-${stride}.webp`,
    );
  }

  const reloaded = toEncounterBattlePresentation(
    { ...battle, revision: after.viewRevision, units: [...projection.units, moved] },
    undefined,
    label,
  );
  expect(reloaded.units.find(({ id }) => id === moved.id)).toEqual(unitAfter);
});

it('chooses W15 only for the named raider with a public weapon supported by its art', () => {
  const { weaponId, ...redacted } = millRaider;
  const wolf = { ...projection.units[1]!, weaponId };
  const bow = { ...millRaider, weaponId: 'bow' } as const;
  const knownBow = toEncounterBattlePresentation({ ...projection, units: [bow] }, undefined, label)
    .units[0]!;
  expect(spriteForUnit(knownBow).url).toContain('W15-bow-ready.webp');

  for (const unit of [
    redacted,
    { ...redacted, weaponId: 'great-weapon' },
    { ...millRaider, id: 'world.raider.another.01' },
    { ...bow, id: 'world.raider.old-mill.bow.01' },
    wolf,
  ] as const) {
    const presented = toEncounterBattlePresentation(
      { ...projection, units: [unit] },
      undefined,
      label,
    ).units[0]!;
    expect(presented).not.toHaveProperty('fighterSkin');
    if (unit === redacted) expect(presented).not.toHaveProperty('weaponId');
  }
});

it.each([
  ['sword-shield', 'W01', 'W01S'],
  ['fists', 'W01', 'W01S'],
] as const)(
  'keeps allied %s fighters distinct across order changes and casualties',
  (weaponId, first, second) => {
    const fighters = ['company.captain', 'company.rell', 'other.fighter'].map((id) => ({
      ...projection.units[0]!,
      id,
      weaponId,
    }));
    const ownIds = ['company.captain', 'company.rell'];
    const observedSexes = {
      'company.captain': 'male',
      'company.rell': 'male',
      'other.fighter': 'male',
    };
    const lookByUnit = (units: EncounterPublicProjectionDto['units']) =>
      Object.fromEntries(
        toEncounterBattlePresentation(
          { ...projection, units },
          undefined,
          label,
          ownIds,
          observedSexes,
        ).units.map((unit) => [unit.id, spriteForUnit(unit).id]),
      );

    const looks = lookByUnit(fighters);
    expect(looks['company.captain']).toBe(first);
    expect(looks['company.rell']).toBe(second);
    expect(looks['other.fighter']).not.toBe(second);
    expect(lookByUnit([fighters[2]!, fighters[1]!, { ...fighters[0]!, status: 'dead' }])).toEqual(
      looks,
    );
  },
);
