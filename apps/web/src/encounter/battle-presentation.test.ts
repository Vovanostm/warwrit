import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EncounterControlGrantDto, EncounterPublicProjectionDto } from '@warwrit/protocol';
import { toEncounterBattlePresentation } from './battle-presentation.js';
import { readEncounterProjection, readRoomProjection } from '../renderer/projection.js';
import { fromCombatLabView } from '../combat-lab/battle-presentation.js';
import { battleMotionFrame, planBattleMotion } from '../combat-lab/battle-motion.js';
import { BattleOutcome } from '../combat-lab/BattleOutcome.js';
import { UnitCard } from '../combat-lab/BattleUnitCard.js';
import { BattleLog } from '../combat-lab/BattleLog.js';
import { UnitVitals } from '../combat-lab/UnitVitals.js';
import * as loadoutArt from '../combat-lab/fighter-loadouts.js';
import { actionLoadoutArt, loadoutFighters } from '../combat-lab/fighter-loadouts.js';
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
  expect(result).toContain('company.fists');
  expect(result).not.toContain('company.partner');
  expect(result).not.toContain(wolf!.id);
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

it('shows a deadline only for the current player’s live manual turn', () => {
  const deadlineAt = '2026-12-19T13:00:30.000Z';
  const deadline = (
    control: EncounterControlGrantDto | undefined,
    turn: Partial<EncounterPublicProjectionDto> = {},
  ) =>
    toEncounterBattlePresentation({ ...projection, deadlineAt, ...turn }, control, (u) => u.id)
      .activation?.deadlineAt;

  expect(deadline(grant())).toBe(deadlineAt);
  expect(deadline(undefined)).toBeUndefined();
  expect(deadline(grant(7))).toBeUndefined();
  expect(deadline({ ...grant(), selfAfk: true })).toBeUndefined();
  expect(deadline(grant(), { actorUnitId: 'world.wolf.leader.01' })).toBeUndefined();
  expect(deadline(grant(), { deadlineAt: null })).toBeUndefined();
  expect(deadline(grant(), { status: 'resolved' })).toBeUndefined();
});

it('keeps the AFK fighter on our side without offering a turn or tactical previews', () => {
  const control = { ...grant(), selfAfk: true };
  const skipped = toEncounterBattlePresentation(projection, control, label);
  const card = (view: typeof skipped, index: number) =>
    renderToStaticMarkup(createElement(UnitCard, { view, actor: true, unit: view.units[index] }));
  expect(skipped.controlledSideId).toBe('companies');
  expect(skipped.movementPreview).toBeUndefined();
  expect(skipped.attackPreview).toBeUndefined();
  expect(skipped.activation?.actionPoints).toBeUndefined();
  expect(card(skipped, 0)).toContain('Пропуск хода');
  expect(card(skipped, 1)).not.toContain('Пропуск хода');
  expect(card(toEncounterBattlePresentation(projection, grant(), label), 0)).toContain('Ваш ход');
});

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
  expect(html).toContain('События боя (2 из 11)');
  expect(html).toContain('Пропущено ранних событий: 9');
  expect(html).toContain('<ol start="10">');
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
  expect(view.movementPreview?.[0]).not.toHaveProperty('attackAffordableAfter');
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

it('keeps post-move reach private to the current actor and resolves only active visible enemies', () => {
  const base = grant();
  const tactical = {
    ...base.tactical!,
    ordinaryAttackCost: { actionPointCost: 3, staminaCost: 14 },
    defendCost: { actionPointCost: 2, staminaCost: 8 },
    moves: [
      {
        ...base.tactical!.moves[0]!,
        attackAffordableAfter: true,
        attackTargetIdsAfter: ['company.fists', 'world.wolf.leader.01', 'unknown'],
      },
    ],
  };
  const control = { ...base, tactical };
  const view = toEncounterBattlePresentation(projection, control, label);
  expect(view.ordinaryAttackCost).toEqual(tactical.ordinaryAttackCost);
  expect(view.defendCost).toEqual(tactical.defendCost);
  expect(view.movementPreview?.[0]?.attackTargetIdsAfter).toEqual(['world.wolf.leader.01']);
  for (const invalid of [
    { ...control, revision: projection.revision - 1 },
    { ...control, controllableUnitIds: [] },
    { ...control, tactical: { ...tactical, activationId: 'old' } },
    { ...control, tactical: { ...tactical, actorId: 'world.wolf.leader.01' } },
  ]) {
    const hidden = toEncounterBattlePresentation(projection, invalid, label);
    expect(hidden.ordinaryAttackCost).toBeUndefined();
    expect(hidden.defendCost).toBeUndefined();
    expect(hidden.movementPreview).toBeUndefined();
  }
});

it('keeps only complete, current departure forecasts from visible hostile attackers', () => {
  const base = grant();
  const { damage, hitChance, targetId } = base.tactical!.attacks[0]!;
  const forecast = (ids: string[]) => ({
    ...base,
    tactical: {
      ...base.tactical!,
      moves: [
        {
          ...base.tactical!.moves[0]!,
          reactionCount: ids.length,
          reactions: ids.map((attackerId) => ({ attackerId, hitChance, damage })),
        },
      ],
    },
  });
  const read = (control: EncounterControlGrantDto) =>
    toEncounterBattlePresentation(projection, control, label).movementPreview?.[0];
  const control = forecast([targetId]);
  expect(read(control)?.reactions).toEqual([{ attackerId: targetId, hitChance, damage }]);
  for (const id of ['unknown', 'company.fists']) {
    const move = read(forecast([targetId, id]));
    expect(move?.reactionCount).toBe(2);
    expect(move?.reactions).toBeUndefined();
  }
  const fallen = {
    ...projection,
    units: projection.units.map((unit) =>
      unit.id === targetId ? { ...unit, status: 'dead' as const } : unit,
    ),
  };
  expect(
    toEncounterBattlePresentation(fallen, control, label).movementPreview?.[0]?.reactions,
  ).toBeUndefined();
  expect(read({ ...control, revision: 7 })).toBeUndefined();
  expect(read({ ...control, selfAfk: true })).toBeUndefined();
  expect(read({ ...control, controllableUnitIds: [] })).toBeUndefined();
});

it('preserves movement attack affordability only from the matching control grant', () => {
  const control = grant();
  const move = control.tactical!.moves[0]!;
  const withAffordability = (attackAffordableAfter: boolean) =>
    toEncounterBattlePresentation(
      {
        ...projection,
        revision: control.revision,
      },
      {
        ...control,
        tactical: {
          ...control.tactical!,
          moves: [{ ...move, attackAffordableAfter }],
        },
      },
      label,
    );

  expect(withAffordability(false).movementPreview?.[0]?.attackAffordableAfter).toBe(false);
  expect(withAffordability(true).movementPreview?.[0]?.attackAffordableAfter).toBe(true);
  expect(
    toEncounterBattlePresentation(projection, grant(projection.revision - 1), label)
      .movementPreview,
  ).toBeUndefined();
});

it.each([
  [
    'Old Mill raiders',
    [
      'world.raider.old-mill.front.01',
      'world.raider.old-mill.heavy.01',
      'world.raider.old-mill.bow.01',
    ],
    'mill',
  ],
  [
    'Bereznyak wolves',
    ['world.wolf.bereznyak.leader.01', 'world.wolf.bereznyak.02', 'world.wolf.bereznyak.03'],
    'wood',
  ],
  [
    'Krivonos wolves at the bank',
    ['world.wolf.krivonos.leader.01', 'world.wolf.krivonos.02', 'world.wolf.krivonos.03'],
    'gat',
  ],
  [
    'Tikhaya Gat wolves at the bank',
    [
      'world.wolf.tikhaya-gat.leader.01',
      'world.wolf.tikhaya-gat.02',
      'world.wolf.tikhaya-gat.03',
      'world.wolf.tikhaya-gat.04',
      'world.wolf.tikhaya-gat.05',
      'world.wolf.tikhaya-gat.06',
    ],
    'gat',
  ],
  ['Toll post', ['world.raider.toll-post.front.01', 'world.raider.toll-post.bow.01'], 'wood'],
  [
    'Bank raid',
    [
      'world.raider.raid-camp.front.01',
      'world.raider.raid-camp.front.02',
      'world.raider.raid-camp.heavy.01',
    ],
    'gat',
  ],
  [
    'River camp',
    [
      'world.raider.river-camp.front.01',
      'world.raider.river-camp.heavy.01',
      'world.raider.river-camp.bow.01',
      'world.raider.river-camp.bow.02',
    ],
    'gat',
  ],
  [
    'Sheepfold',
    [
      'world.wolf.sheepfold.leader.01',
      'world.wolf.sheepfold.02',
      'world.wolf.sheepfold.03',
      'world.wolf.sheepfold.04',
    ],
    'fold',
  ],
  ['Mill beast', ['world.beast.old-mill.01'], 'mill'],
  [
    'Night fold lair',
    ['world.wolf.lair-night-fold.12.1', 'world.wolf.lair-night-fold.12.4'],
    'fold',
  ],
  ['Pack lair', ['world.wolf.lair-pack.12.6'], 'gat'],
  ['Gate lair', ['world.raider.lair-gate.front.0.1', 'world.raider.lair-gate.bow.0.2'], 'wood'],
  ['Ferry lair', ['world.raider.lair-ferry.heavy.120.2'], 'gat'],
  ['Ruin lair', ['world.raider.lair-ruin.front.12.1', 'world.raider.lair-ruin.bow.12.4'], 'gat'],
  ['Graves lair', ['world.wolf.lair-graves.12.1', 'world.wolf.lair-graves.12.6'], 'gat'],
  ['Redoubt lair', ['world.raider.lair-redoubt.veteran.12.1'], 'field'],
  ['Tollhouse lair', ['world.raider.lair-tollhouse.captain.12.4'], 'field'],
  [
    'Mill lair',
    [
      'world.raider.lair-mill.deserter.0.1',
      'world.raider.lair-mill.front.0.2',
      'world.raider.lair-mill.deserter-archer.0.3',
      'world.raider.lair-mill.captain.0.4',
    ],
    'mill',
  ],
] as const)('uses public unit identities for the %s field', (_name, ids, fieldLocation) => {
  const hostileUnits = ids.map((id, index) => ({
    ...projection.units[1]!,
    id,
    q: index + 1,
  }));
  const presented = toEncounterBattlePresentation(
    { ...projection, units: [projection.units[0]!, ...hostileUnits] },
    undefined,
    label,
  );
  expect(presented.sceneEnvironment).toBe('open-field');
  expect(presented.fieldLocation).toBe(fieldLocation);
  expect(presented.units.filter((unit) => unit.packLeader).map((unit) => unit.id)).toEqual(
    ids.filter((id) => id.includes('.leader.')),
  );
  expect(presented.startsAtNight).toBe(/^(?:Sheepfold|Night fold lair|Mill beast)$/.test(_name));
});

it('keeps the sheepfold night on a repeat and leaves unknown or mixed rosters in daylight', () => {
  const night = (...ids: string[]) =>
    toEncounterBattlePresentation(
      { ...projection, units: ids.map((id) => ({ ...projection.units[1]!, id })) },
      undefined,
      label,
    ).startsAtNight;
  expect(night('world.wolf.sheepfold.04')).toBe(true);
  expect(night('world.wolf.sheepfold.unknown')).toBe(false);
  expect(night('world.beast.old-mill.01', 'world.raider.old-mill.front.01')).toBe(false);
  expect(night('company.fists')).toBe(false);
});

it('uses saved admission light ahead of roster heuristics and defaults old encounters by roster', () => {
  const nightBeast = {
    ...projection,
    units: [{ ...projection.units[1]!, id: 'world.beast.old-mill.01' }],
  };
  expect(
    toEncounterBattlePresentation({ ...nightBeast, admissionLight: 'DAY' }, undefined, label)
      .startsAtNight,
  ).toBe(false);
  expect(
    toEncounterBattlePresentation({ ...projection, admissionLight: 'NIGHT' }, undefined, label)
      .startsAtNight,
  ).toBe(true);
  expect(toEncounterBattlePresentation(nightBeast, undefined, label).startsAtNight).toBe(true);
  expect(toEncounterBattlePresentation(projection, undefined, label).startsAtNight).toBe(false);
});

it('retains the identified field for moved survivors and leaves unsupported mixes generic', () => {
  const survivor = { ...projection.units[1]!, id: 'world.wolf.bereznyak.02', q: -2, r: 3 };
  const presentedSurvivor = toEncounterBattlePresentation(
    { ...projection, units: [projection.units[0]!, survivor] },
    undefined,
    label,
  );
  expect(presentedSurvivor.fieldLocation).toBe('wood');

  for (const units of [
    [projection.units[0]!, { ...survivor, id: 'world.wolf.unknown.01' }],
    [projection.units[0]!, survivor, { ...survivor, id: 'world.wolf.krivonos.02' }],
    [projection.units[0]!, { ...survivor, id: 'world.raider.unknown.01' }],
  ]) {
    const generic = toEncounterBattlePresentation({ ...projection, units }, undefined, label);
    expect(generic.sceneEnvironment).toBe('open-field');
    expect(generic).not.toHaveProperty('fieldLocation');
  }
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

it('names a fallen survivor and their injury instead of counting them dead', () => {
  const [hunter, wolf] = projection.units;
  const fallen = { ...hunter!, sideId: 'first-hunt-companies', health: 0, status: 'dead' as const };
  const terminal = {
    ...projection,
    status: 'resolved' as const,
    activationId: null,
    actorUnitId: null,
    outcome: { reason: 'last-side-standing' as const, winnerSideId: 'first-hunt-companies' },
    units: [
      { ...hunter!, sideId: 'first-hunt-companies' },
      { ...fallen, id: 'found', survived: true, injuryId: 'injury-limp' },
      { ...fallen, id: 'lost' },
      { ...wolf!, sideId: 'first-hunt-hostiles', health: 0, status: 'dead' as const },
    ],
  };
  const read = readEncounterProjection(terminal)!;
  const room = readRoomProjection(
    {
      ...terminal,
      activationId: '',
      actorUnitId: '',
      // The room always sends both fields and leaves them empty for everyone else.
      units: new Map(
        terminal.units.map((unit) => [unit.id, { survived: false, injuryId: '', ...unit }]),
      ),
    },
    terminal.encounterId,
  );
  for (const units of [read.units, room!.units]) {
    expect(units.map((unit) => unit.survived)).toEqual([undefined, true, undefined, undefined]);
    expect(units[1]!.injuryId).toBe('injury-limp');
    expect(units[2]).not.toHaveProperty('injuryId');
  }
  const view = toEncounterBattlePresentation(
    read,
    undefined,
    (unit) => unit.id,
    [hunter!.id, 'found', 'lost'],
    { found: 'female' },
  );
  const html = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: undefined,
    }),
  );
  expect(html).toContain('<span>Выжила</span><span>Увечье: хромота (инициатива −12)</span>');
  expect(html.match(/<span>Погиб<\/span>/g)).toHaveLength(1);
  expect(html).toContain('Погибли <b>1</b>');
  expect(html).toContain('Тяжело ранены <b>1</b>');
});

it('tells a battle with a band on the road from a fight for an order', () => {
  const [hunter, wolf] = projection.units;
  const units = [
    { ...hunter!, sideId: 'first-hunt-companies' },
    { ...wolf!, id: 'world.raider.band-south-road.front.4.1', sideId: 'first-hunt-hostiles' },
    { ...wolf!, id: 'world.raider.band-south-road.front.4.2', sideId: 'first-hunt-hostiles' },
  ];
  const silent = toEncounterBattlePresentation(
    { ...projection, units },
    { ...grant(), selfAfk: true },
    label,
  );
  const card = renderToStaticMarkup(
    createElement(UnitCard, { view: silent, actor: true, unit: silent.units[0] }),
  );
  expect(card).toContain('Действует без приказа');
  expect(card).not.toContain('Пропуск хода');

  const won = toEncounterBattlePresentation(
    {
      ...projection,
      status: 'resolved',
      activationId: null,
      actorUnitId: null,
      outcome: { reason: 'last-side-standing', winnerSideId: 'first-hunt-companies' },
      units: units.map((unit, index) =>
        index
          ? { ...unit, status: index === 1 ? ('dead' as const) : ('retreated' as const) }
          : unit,
      ),
    },
    undefined,
    label,
    [hunter!.id],
  );
  const html = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view: won,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: () => {},
    }),
  );
  expect(html).toContain('<h2>Победа</h2>');
  expect(html).toContain('Вещи павших лежат на месте боя. Заберите их, пока отряд не ушёл.');
  expect(html).toContain('Вернуться к отряду');
  expect(html).not.toMatch(/поручени|трофе/iu);

  // A pack leaves its hides.
  const pack = toEncounterBattlePresentation(
    {
      ...projection,
      status: 'resolved',
      activationId: null,
      actorUnitId: null,
      outcome: { reason: 'last-side-standing', winnerSideId: 'first-hunt-companies' },
      units: [
        units[0]!,
        {
          ...wolf!,
          id: 'world.wolf.band-grey-pack-pack.4.1',
          sideId: 'first-hunt-hostiles',
          status: 'dead',
        },
      ],
    },
    undefined,
    label,
    [hunter!.id],
  );
  expect(pack.roadBattle).toBe(true);
  expect(pack.outcomeNote).toBe('Шкуры лежат на месте боя. Заберите их, пока отряд не ушёл.');
});

it('marks a known winning hunt unfinished when some prey escaped', () => {
  const [hunter, wolf] = projection.units;
  const terminal: EncounterPublicProjectionDto = {
    ...projection,
    status: 'resolved',
    activationId: null,
    actorUnitId: null,
    outcome: { reason: 'last-side-standing', winnerSideId: 'first-hunt-companies' },
    units: [
      { ...hunter!, sideId: 'first-hunt-companies', status: 'active' },
      { ...wolf!, id: 'dead-wolf', sideId: 'first-hunt-hostiles', status: 'dead' },
      { ...wolf!, id: 'escaped-wolf', sideId: 'first-hunt-hostiles', status: 'retreated' },
    ],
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
  expect(html).toContain('<h2>Победа · охота не завершена</h2>');
  expect(html).toContain('Противник отступил. Трофея нет.');
  expect(html).toContain('проверьте, можно ли продолжить охоту');
  expect(html).toContain('Здоровье в конце боя: 18/24');
  expect(html).toContain('Остаток брони: 5');
  expect(html).toContain('Сколько очков боец потерял в бою');
  expect(html).toContain('К поручению');
  expect(html).not.toContain('Последствия боя сохранены');
  expect(html).not.toContain('Сохранённый результат');
  expect(toEncounterBattlePresentation(terminal, undefined, label).outcomeNote).toBeUndefined();
  expect(toEncounterBattlePresentation(terminal, undefined, label)).not.toHaveProperty(
    'huntUnfinished',
  );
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
  expect(victory.huntUnfinished).toBeUndefined();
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
  expect(
    toEncounterBattlePresentation(
      {
        ...terminal,
        outcome: { reason: 'last-side-standing', winnerSideId: 'first-hunt-hostiles' },
      },
      undefined,
      label,
      [terminal.units[0]!.id],
    ).huntUnfinished,
  ).toBeUndefined();
  expect(
    toEncounterBattlePresentation(
      {
        ...terminal,
        outcome: { reason: 'round-limit', winnerSideId: null },
      },
      undefined,
      label,
      [terminal.units[0]!.id],
    ).outcomeNote,
  ).toBeUndefined();
});

it('explains a full campaign withdrawal and leaves mixed casualties explicit', () => {
  const [ours, enemy] = projection.units;
  const fighter = {
    ...ours!,
    armor: 0,
    status: 'retreated' as const,
    sideId: 'first-hunt-companies',
  };
  const result = (status: 'dead' | 'retreated') => {
    const view = toEncounterBattlePresentation(
      {
        ...projection,
        status: 'resolved',
        activationId: null,
        actorUnitId: null,
        outcome: { reason: 'last-side-standing', winnerSideId: enemy!.sideId },
        units: [fighter, { ...fighter, id: 'companion', status }, enemy!],
      },
      undefined,
      (unit) => (unit.id === 'companion' ? 'Мора' : unit.id === fighter.id ? 'Борис' : 'Волк'),
      [fighter.id, 'companion'],
      { [fighter.id]: 'male', companion: 'female' },
      fighter.id,
      { companion: 'W04F' },
    );
    return renderToStaticMarkup(
      createElement(BattleOutcome, {
        view,
        busy: false,
        onRestart: undefined,
        onEditor: undefined,
        onContinue: () => {},
      }),
    );
  };
  const withdrawn = result('retreated');
  expect(withdrawn).toContain('Поражение');
  expect(withdrawn).toContain('Весь отряд отступил');
  expect(withdrawn).toContain('назначить отдых');
  expect(withdrawn).toContain('К поручению');
  expect(withdrawn).not.toContain('Трофей');
  const mixed = result('dead');
  expect(mixed).not.toContain('Весь отряд отступил');
  expect(mixed).toContain('проверьте раны выживших и жалованье погибших');
  expect(mixed).toContain('data-art="W04F"');
  expect(mixed).toContain('<strong>Мора</strong><span>Погибла</span>');
  expect(mixed).toContain('<strong>Борис</strong><span>Отступил</span>');
  expect(mixed.match(/aria-label="Остаток брони: 0"/g)).toHaveLength(1);
});

it.each([
  [['world.wolf.tikhaya-gat.05'], 'Волк ушёл.'],
  [['world.wolf.tikhaya-gat.03', 'world.wolf.tikhaya-gat.05'], 'Волки ушли.'],
  [['world.boar.lair-oats.4.1', 'world.boar.lair-oats.4.2'], 'Вепри ушли.'],
  [['world.raider.unknown.01'], 'Противник отступил.'],
] as const)('leads with the unfinished hunt when all opponents escaped (%j)', (ids, summary) => {
  const sideId = 'first-hunt-companies';
  const hunter = { ...projection.units[0]!, health: 24, sideId };
  const view = toEncounterBattlePresentation(
    {
      ...projection,
      status: 'resolved',
      activationId: null,
      actorUnitId: null,
      outcome: { reason: 'last-side-standing', winnerSideId: sideId },
      units: [
        hunter,
        ...ids.map((id) => ({
          ...projection.units[1]!,
          id,
          sideId: 'first-hunt-hostiles',
          status: 'retreated' as const,
        })),
      ],
    },
    undefined,
    label,
    [hunter.id],
  );
  const html = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: () => {},
    }),
  );
  expect(html).toContain('<h2>Охота не завершена</h2>');
  expect(html).toContain('Поле за вами.');
  expect(html).toContain(`${summary} Трофея нет.`);
  expect(html).toContain('Здоровье в конце боя: 24/24');
  expect(html).not.toContain('hunt-health-note');
  expect(html).toContain('К поручению');
});

it('omits allied readings and keeps unknown armour distinct from a broken coat', () => {
  const sideId = 'first-hunt-companies';
  const survivor = { ...projection.units[1]!, id: 'companion', sideId };
  const view = toEncounterBattlePresentation(
    {
      ...projection,
      status: 'resolved',
      activationId: null,
      actorUnitId: null,
      outcome: { reason: 'last-side-standing', winnerSideId: sideId },
      units: [survivor, { ...survivor, id: 'ally', armor: 17 }, projection.units[1]!],
    },
    undefined,
    label,
    [survivor.id],
  );
  const html = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view,
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: () => {},
    }),
  );
  expect(html).toContain('Здоровье в конце боя: 9');
  expect(html).not.toContain('Здоровье в конце боя: 9/');
  expect(html).toContain('hunt-health-note');
  expect(html).not.toContain('Остаток брони');
  const fallen = renderToStaticMarkup(
    createElement(BattleOutcome, {
      view: {
        ...view,
        units: view.units.map((unit) =>
          unit.id === survivor.id ? { ...unit, status: 'dead' as const } : unit,
        ),
      },
      busy: false,
      onRestart: undefined,
      onEditor: undefined,
      onContinue: () => {},
    }),
  );
  expect(fallen).toContain('К компании');
  expect(fallen).not.toContain('Здоровье в конце боя');
  expect(fallen).not.toContain('hunt-health-note');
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

it('uses the wolf art for the public world wolf identity regardless of its label', () => {
  const view = toEncounterBattlePresentation(projection, grant(), () => 'След в лесу');
  expect(view.units.find((unit) => unit.id.startsWith('world.wolf.'))).toMatchObject({
    profileId: 'B001',
    visualKind: 'creature',
  });
});

it.each([
  ['world.boar.lair-oats.12.1', 'B003', 'Бьёт с разбега'],
  ['world.gravebeast.lair-burial.12.1', 'B017', 'ест павших'],
  ['world.bear.lair-hives.12.1', 'B002', 'Встаёт на дыбы'],
  ['world.bones.lair-clay-bank.12.1', 'B019', 'Не боится и не бежит'],
])('shows %s with its art and its habit', (id, art, habit) => {
  const [ours, foe] = projection.units;
  const view = toEncounterBattlePresentation(
    { ...projection, units: [ours!, { ...foe!, id, threat: null }] },
    undefined,
    (unit) => unit.id,
  );
  const shown = view.units.find((unit) => unit.id === id)!;
  expect(spriteForUnit(shown).id).toBe(art);
  expect(portraitForUnit(shown).id).toBe(art);
  const card = createElement(UnitCard, { view, unit: shown, actor: false });
  expect(renderToStaticMarkup(card)).toContain(habit);
});

it('tells a fed beast, an open bear and a body that nobody will save', () => {
  const [ours, foe] = projection.units;
  const beast = { ...foe!, id: 'world.gravebeast.lair-burial.12.1', threat: null, feasts: 2 };
  const bear = { ...foe!, id: 'world.bear.lair-hives.12.1', threat: null, exposed: true };
  const body = { ...ours!, id: 'company.body', status: 'dead' as const, health: 0, eaten: true };
  const read = readEncounterProjection({ ...projection, units: [ours!, body, beast, bear] })!;
  const view = toEncounterBattlePresentation(read, undefined, (unit) => unit.id, ['company.fists']);
  const card = (id: string) =>
    renderToStaticMarkup(
      createElement(UnitCard, {
        view,
        unit: view.units.find((unit) => unit.id === id),
        actor: false,
      }),
    );
  expect(card(beast.id)).toContain('урон +40%');
  expect(card(bear.id)).toContain('Открыт');
  expect(card(body.id)).toContain('Тело съедено');
  expect(card(ours!.id)).not.toContain('Сыт');
});

it('shows the mill creature even when the public label omits its location', () => {
  const beast = {
    ...projection.units[0]!,
    id: 'world.beast.old-mill.01',
    weaponId: 'great-weapon' as const,
  };
  const presented = toEncounterBattlePresentation(
    { ...projection, units: [beast] },
    undefined,
    () => 'Огромный зверь',
  );
  expect(spriteForUnit(presented.units[0]!).id).toBe('B053');
  expect(portraitForUnit(presented.units[0]!).id).toBe('B053');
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

it('uses the axe loadout for both bank raiders', () => {
  const units = ['01', '02'].map((suffix, index) => ({
    ...millRaider,
    id: `world.raider.raid-camp.front.${suffix}`,
    r: -index,
  }));
  const battle = toEncounterBattlePresentation({ ...projection, units }, undefined, label);
  expect(battle.units.map((unit) => portraitForUnit(unit).id)).toEqual(['W15', 'W15']);
});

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

  const resolveReady = loadoutArt.readyLoadoutArt;
  const missingReady = vi
    .spyOn(loadoutArt, 'readyLoadoutArt')
    .mockImplementation((skin, weapon) =>
      skin === 'W15' && weapon === 'great-weapon' ? undefined : resolveReady(skin, weapon),
    );
  try {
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
  } finally {
    missingReady.mockRestore();
  }
});

const fighters = [
  ['e411628d-1ab0-4c6c-8d0d-19573dd00000', 'male', 'W01'],
  ['e411628d-1ab0-4c6c-8d0d-19573dd00002', 'male', 'W01S'],
  ['e411628d-1ab0-4c6c-8d0d-19573dd00001', 'male', 'W05'],
  ['e411628d-1ab0-4c6c-8d0d-19573dd00004', 'female', 'W04F'],
  ['e411628d-1ab0-4c6c-8d0d-19573dd00005', 'female', 'W05F'],
  ['e411628d-1ab0-4c6c-8d0d-19573dd00006', 'female', 'W08'],
] as const;
const founderId = fighters[0][0];

it.each(['sword-shield', 'spear', 'bow', 'raider', 'great-weapon', 'fists'] as const)(
  'keeps company portraits and displays the %s stance through roster changes, turns and reload',
  (weaponId) => {
    const [own, enemy] = projection.units;
    const roster = fighters.map(([id]) => ({ ...own!, id }));
    const ownIds = roster.map(({ id }) => id);
    const other = { ...own!, id: 'other.fighter' };
    const sexes = {
      ...Object.fromEntries(fighters.map(([id, sex]) => [id, sex])),
      [other.id]: 'male',
    };
    const baseline = toEncounterBattlePresentation(
      { ...projection, units: [...roster.slice(0, 5), other, enemy!] },
      undefined,
      label,
      ownIds.slice(0, 5),
      sexes,
      founderId,
    );
    const equipped = roster.map((unit) => ({ ...unit, weaponId })).reverse();
    const started = {
      ...projection,
      encounterId: '9e0b0cb1-e4cb-42c3-9bba-2f10e0f2d880',
      actorUnitId: founderId,
      units: [...equipped, other, enemy!],
    };
    const acting = toEncounterBattlePresentation(
      started,
      {
        version: 1,
        encounterId: started.encounterId,
        revision: started.revision,
        controllableUnitIds: ownIds,
      },
      label,
      [...ownIds].reverse(),
      sexes,
      founderId,
    );
    expect(acting.controlledUnitIds).toEqual(ownIds);
    const waiting = toEncounterBattlePresentation(
      { ...started, revision: started.revision + 1, actorUnitId: other.id },
      undefined,
      label,
      ownIds,
      sexes,
      founderId,
    );
    expect(waiting.controlledUnitIds).toEqual([]);
    const reloaded = toEncounterBattlePresentation(
      structuredClone(started),
      undefined,
      label,
      [...ownIds].sort(),
      { ...sexes },
      founderId,
    );

    const afterDeparture = toEncounterBattlePresentation(
      {
        ...projection,
        units: started.units.filter(({ id }) => id !== founderId),
      },
      undefined,
      label,
      ownIds.filter((id) => id !== founderId),
      sexes,
      founderId,
    );

    expect(acting.units.find(({ id }) => id === other.id)).not.toHaveProperty('fighterSkin');
    expect(acting.units.find(({ id }) => id === enemy!.id)).not.toHaveProperty('fighterSkin');
    for (const [id, , skin] of fighters) {
      const before = baseline.units.find((unit) => unit.id === id);
      const after = acting.units.find((unit) => unit.id === id)!;
      const reentered = reloaded.units.find((unit) => unit.id === id)!;
      const portrait = portraitForUnit(after);
      const stance = spriteForUnit(after);
      expect(portrait.id).toBe(skin);
      expect(stance.id).toBe(skin);
      expect(stance.url).toBeTruthy();
      if (weaponId !== loadoutFighters[skin].weapon) {
        expect(stance.url).toContain(`${skin}-${weaponId}-ready.webp`);
      }
      if (before) {
        expect(portraitForUnit(before)).toEqual(portrait);
        if (weaponId !== before.weaponId) expect(spriteForUnit(before).url).not.toBe(stance.url);
      }
      const waitingUnit = waiting.units.find((unit) => unit.id === id)!;
      expect(portraitForUnit(waitingUnit)).toEqual(portrait);
      expect(spriteForUnit(waitingUnit)).toEqual(stance);
      if (id !== founderId) {
        const survivor = afterDeparture.units.find((unit) => unit.id === id)!;
        expect(portraitForUnit(survivor)).toEqual(portrait);
        expect(spriteForUnit(survivor)).toEqual(stance);
      }
      expect(portraitForUnit(reentered)).toEqual(portrait);
      expect(spriteForUnit(reentered)).toEqual(stance);
    }
  },
);

it('uses the female founder portrait and handles absent older founder and sex data', () => {
  const own = projection.units[0]!;
  const ids = [own.id];
  const sexes = { [own.id]: 'female' };
  const founder = toEncounterBattlePresentation(projection, undefined, label, ids, sexes, own.id);
  expect(portraitForUnit(founder.units[0]!).id).toBe('W01F');
  const legacy = toEncounterBattlePresentation(projection, undefined, label, ids, sexes);
  expect(spriteForUnit(legacy.units[0]!).url).toMatch(/W(?:04F|05F|08)-fists-ready\.webp$/);
  const unknown = toEncounterBattlePresentation(projection, undefined, label, ids, {}, own.id);
  expect(unknown.units[0]).not.toHaveProperty('fighterSkin');
});

it.each([
  ['world.raider.lair-gate.veteran.0.3', 'raider', 'W15-raider-ready.webp'],
  ['world.raider.lair-mill.deserter.0.1', 'sword-shield', 'W10-sword-shield-ready.webp'],
  ['world.raider.lair-mill.captain.0.4', 'great-weapon', 'W15-great-weapon-ready.webp'],
  ['world.raider.lair-mill.deserter-archer.0.3', 'bow', 'bow'],
] as const)('draws %s with the weapon he fights with', (id, weaponId, drawing) => {
  const [unit] = toEncounterBattlePresentation(
    { ...projection, units: [{ ...projection.units[1]!, id, weaponId }] },
    undefined,
    label,
  ).units;
  expect(spriteForUnit(unit!).url).toContain(drawing);
});

it.each(['W01S', 'W04F', 'W13', 'W15', 'W16', 'W17'] as const)(
  'keeps %s across weapon changes only for the owner',
  (skin) => {
    const own = projection.units[0]!;
    const foreignId = 'other-company.fighter';
    const unknownId = 'unknown.fighter';
    const appearances = { [own.id]: skin, [foreignId]: skin, [unknownId]: skin } as const;
    for (const weaponId of loadoutArt.loadoutWeapons) {
      const battlefield = {
        ...projection,
        units: [
          { ...own, weaponId },
          { ...own, id: foreignId, weaponId },
          { id: unknownId, sideId: own.sideId, q: 1, r: 0, health: 9, status: 'active' as const },
        ],
      };
      const { units } = toEncounterBattlePresentation(
        battlefield,
        undefined,
        label,
        [own.id, unknownId],
        {},
        undefined,
        appearances,
      );
      expect(portraitForUnit(units[0]!).id).toBe(skin);
      const expected =
        skin === 'W01S' && weaponId === 'sword-shield'
          ? 'portraits/slate.webp'
          : skin === 'W04F' && weaponId === 'spear'
            ? 'female-spear-v1.webp'
            : `${skin}-${weaponId}-ready.webp`;
      expect(spriteForUnit(units[0]!).url.endsWith(expected)).toBe(true);
      expect(units[1]).not.toHaveProperty('fighterSkin');
      expect(units[2]).not.toHaveProperty('fighterSkin');
    }
  },
);

it('shows no reach for people under protection, who never strike', () => {
  const [fighter] = projection.units;
  const weaponReach = { minimumRange: 1, maximumRange: 1, cells: [{ q: 1, r: 0 }] };
  const id = 'escort.driver.merchant-severny-dvor-kamenny-brod.12.2';
  const view = toEncounterBattlePresentation(
    {
      ...projection,
      units: [
        { ...fighter!, weaponReach },
        { ...fighter!, id, weaponReach },
      ],
    },
    undefined,
    (unit) => unit.id,
  );
  expect(view.escortedUnitIds).toEqual([id]);
  expect(view.units.map((unit) => unit.weaponReach)).toEqual([weaponReach, undefined]);
});
