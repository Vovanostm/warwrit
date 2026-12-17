import * as combat from '@warwrit/game-core';
import { expect, it } from 'vitest';
import type { CombatLabBattleConfig } from '@warwrit/protocol';
import { projectCombatLabView } from './projection.js';
import {
  combatLabCatalog,
  defaultSpriteBattle,
  createCustomBattleFixture,
  isCustomBattle,
} from './custom-battle.js';
const skillDuel = (): CombatLabBattleConfig => {
  const template = defaultSpriteBattle();
  return {
    ...template,
    map: {
      ...template.map,
      tiles: template.map.tiles.map(({ q, r }) => ({
        q,
        r,
        blocked: false,
        height: 0,
        terrain: 'plain',
      })),
    },
    units: [
      {
        id: 'fighter',
        profileId: 'W01',
        sideId: 'human',
        position: { q: 3, r: 5 },
        skillRanks: { 'shield-brace': 2, 'armor-pressure': 1 },
      },
      { id: 'enemy', profileId: 'W02', sideId: 'opponent', position: { q: 4, r: 5 } },
    ],
  };
};

it('detaches the accepted setup from an editable draft', () => {
  const template = defaultSpriteBattle();
  const draft = {
    ...template,
    map: { ...template.map, tiles: template.map.tiles.map((tile) => ({ ...tile })) },
    units: template.units.map((unit) => ({ ...unit, position: { ...unit.position } })),
  };
  const fixture = createCustomBattleFixture('detached', draft);
  const before = fixture.originalSetup();
  draft.map.tiles[0]!.terrain = 'fire';
  draft.units[0]!.position.q = 9;
  expect(fixture.originalSetup()).toEqual(before);
});

it('uses only the named exit cells and rejects a blocked named exit', () => {
  const draft = skillDuel();
  const exits = {
    human: {
      name: 'Мостки перевозчика',
      hexes: [
        { q: 0, r: 5 },
        { q: 0, r: 6 },
      ],
    },
    opponent: {
      name: 'Тропа в камышах',
      hexes: [
        { q: 14, r: 5 },
        { q: 14, r: 6 },
      ],
    },
  };
  const withGates: CombatLabBattleConfig = { ...draft, map: { ...draft.map, exits } };
  const fixture = createCustomBattleFixture('named-gates', withGates);
  expect(fixture.originalSetup().sides.map(({ retreatHexes }) => retreatHexes)).toEqual([
    exits.human.hexes,
    exits.opponent.hexes,
  ]);
  expect(
    createCustomBattleFixture('open-edges', draft).originalSetup().sides[0]?.retreatHexes,
  ).toHaveLength(11);
  const blocked: CombatLabBattleConfig = {
    ...withGates,
    map: {
      ...withGates.map,
      tiles: draft.map.tiles.map((tile) =>
        tile.q === 0 && tile.r === 5 ? { ...tile, blocked: true, object: 'skiff' } : tile,
      ),
    },
  };
  expect(isCustomBattle(blocked)).toBe(false);
});

it('allows retreat at a named gate and refuses it on the adjacent open edge', () => {
  const draft = skillDuel();
  const exits = {
    human: { name: 'Мостки', hexes: [{ q: 0, r: 5 }] },
    opponent: { name: 'Тропа', hexes: [{ q: 14, r: 5 }] },
  };
  for (const row of [4, 5]) {
    const fixture = createCustomBattleFixture(`retreat-${row}`, {
      ...draft,
      map: { ...draft.map, exits },
      units: draft.units.map((unit) => ({
        ...unit,
        position: { q: exits[unit.sideId].hexes[0]!.q, r: row },
      })),
    });
    const { state } = combat.startBattle(fixture.originalSetup());
    const activation = state.activation!;
    const result = combat.applyCombatCommand(state, {
      type: 'retreat',
      commandId: combat.commandId(`retreat-${row}`),
      actorId: activation.unitId,
      activationId: activation.id,
    });
    if (row === 4) {
      expect(result).toMatchObject({ ok: false, error: { code: 'RETREAT_NOT_AVAILABLE' } });
      expect(result.state).toBe(state);
    } else {
      expect(result.ok).toBe(true);
      expect(result.state.units.find(({ id }) => id === activation.unitId)?.status).toBe(
        'retreated',
      );
    }
  }
});

it('serves canonical technique metadata and isolated profile defaults without changing battle version', () => {
  const catalog = combatLabCatalog();
  expect(catalog.skills).toEqual(combat.COMBAT_SKILLS);
  expect(catalog.defaultBattle.version).toBe(1);
  expect(catalog.profiles.find(({ id }) => id === 'W10')?.defaultSkillRanks).toEqual({
    'shield-brace': 1,
    rally: 1,
  });
  const profile = catalog.profiles.find(({ id }) => id === 'W10')!;
  expect(profile.defaultSkillRanks).not.toBe(
    catalog.defaultBattle.units.find(({ profileId }) => profileId === 'W10')?.skillRanks,
  );
});

it('adds the grey-coated mercenary as a raider with lab skills for both loadouts', () => {
  const profile = combatLabCatalog().profiles.find(({ id }) => id === 'W15');
  expect(profile).toMatchObject({
    name: 'Наёмник в сером кафтане',
    weaponId: 'raider',
    maximumPools: { health: 85, armor: 30, stamina: 100, morale: 80 },
    defaultSkillRanks: { 'armor-pressure': 1, 'aimed-shot': 1 },
  });

  const template = defaultSpriteBattle();
  const defaultFixture = createCustomBattleFixture('w15-default', {
    ...template,
    units: [
      { id: 'mercenary', profileId: 'W15', sideId: 'human', position: { q: 3, r: 5 } },
      template.units.find(({ sideId }) => sideId === 'opponent')!,
    ],
  });
  expect(defaultFixture.originalSetup().units[0]).toMatchObject({
    weaponId: 'raider',
    skillRanks: { 'armor-pressure': 1, 'aimed-shot': 1 },
  });

  const explicitEmptyRanks = createCustomBattleFixture('w15-legacy', {
    ...template,
    units: [
      {
        id: 'mercenary',
        profileId: 'W15',
        sideId: 'human',
        position: { q: 3, r: 5 },
        skillRanks: {},
      },
      template.units.find(({ sideId }) => sideId === 'opponent')!,
    ],
  });
  expect(explicitEmptyRanks.originalSetup().units[0]?.skillRanks).toEqual({});
});

it('offers the two new human presets and the moose and lynx with existing melee rules', () => {
  const catalog = combatLabCatalog();
  expect(catalog.profiles.filter(({ kind }) => kind === 'creature').map(({ id }) => id)).toEqual([
    'B001',
    'B002',
    'B003',
    'B004',
    'B007',
    'B017',
    'B019',
    'B023',
    'B025',
    'B030',
    'B037',
    'B053',
  ]);
  expect(catalog.profiles.find(({ id }) => id === 'W16')).toMatchObject({
    name: 'Василиса',
    weaponId: 'spear',
    defaultSkillRanks: { 'reach-thrust': 1 },
  });
  expect(catalog.profiles.find(({ id }) => id === 'W17')).toMatchObject({
    name: 'Мирон',
    weaponId: 'sword-shield',
    defaultSkillRanks: { 'shield-brace': 1 },
  });
  expect(catalog.profiles.find(({ id }) => id === 'B004')).toMatchObject({
    name: 'Лось',
    kind: 'creature',
    weaponId: 'great-weapon',
  });
  expect(catalog.profiles.find(({ id }) => id === 'B007')).toMatchObject({
    name: 'Рысь',
    kind: 'creature',
    weaponId: 'raider',
  });

  const heightPreset = catalog.presets?.find(({ id }) => id === 'varied-height')?.battle;
  expect(heightPreset?.map.recipe).toEqual({
    location: 'ford',
    relief: 'ridge',
    seed: heightPreset!.seed,
  });
  expect(heightPreset?.map.tiles.map(({ height }) => height)).toContain(2);
  expect(heightPreset?.units.map(({ profileId }) => profileId)).toEqual([
    'W16',
    'W17',
    'W05F',
    'B004',
    'B007',
    'B001',
  ]);
  const fordTiles = heightPreset!.map.tiles;
  const fordLaneRow = (q: number) => 5.5 - (3 * q) / 14 + 3.5 * Math.sin((Math.PI * q) / 14);
  for (let q = 0; q <= 14; q++) {
    for (let r = 0; r <= 10; r++) {
      const tile = fordTiles.find((candidate) => candidate.q === q && candidate.r === r)!;
      if (Math.abs(r - fordLaneRow(q)) <= 1.1) {
        expect(tile).toMatchObject({ height: 0, terrain: 'plain', blocked: false });
        expect(tile.object).toBeUndefined();
      }
    }
  }
  expect(heightPreset?.map.exits?.human.hexes).toEqual([
    { q: 0, r: 5 },
    { q: 0, r: 6 },
  ]);
  expect(heightPreset?.map.exits?.opponent.hexes).toEqual([
    { q: 14, r: 2 },
    { q: 14, r: 3 },
  ]);
  for (const tile of heightPreset!.map.tiles) expect(tile.terrain).not.toBe('fire');
  const bank = fordTiles.filter(({ terrain }) => terrain === 'mud');
  expect(bank.length).toBeGreaterThan(0);
  expect(bank.every((t) => t.q <= 4 && t.r >= 8 && !t.blocked && !t.height)).toBe(true);
  expect(heightPreset?.map.tiles.find(({ q, r }) => q === 7 && r === 4)?.height).toBe(2);
  expect(heightPreset?.map.tiles.find(({ q, r }) => q === 7 && r === 3)?.height).toBe(2);
  expect(
    heightPreset?.map.tiles
      .filter(({ object }) => object !== undefined)
      .map(({ q, r, object }) => [q, r, object] as const)
      .sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]!),
  ).toEqual([
    [8, 2, 'boulder'],
    [6, 3, 'boulder'],
    [2, 9, 'birch'],
    [11, 9, 'stump'],
  ]);
  const fixture = createCustomBattleFixture('height-catalogue', heightPreset!);
  expect(
    fixture
      .originalSetup()
      .units.filter((unit) => unit.sideId === 'opponent')
      .map((unit) => unit.moralePolicy),
  ).toEqual(['beast', 'beast', 'beast']);
  const { state } = fixture.start();
  expect(combat.prototypeLineOfSight(state, { q: 5, r: 4 }, { q: 9, r: 4 })).toBe(false);
  expect(combat.prototypeLineOfSight(state, { q: 5, r: 9 }, { q: 9, r: 9 })).toBe(true);
  expect(state.map.tiles).toEqual(
    heightPreset?.map.tiles.map(({ q, r, height, terrain }) => ({ q, r, height, terrain })),
  );
  expect(fixture.originalSetup().units.map(({ id, weaponId }) => [id, weaponId])).toContainEqual([
    'moose',
    'great-weapon',
  ]);
  expect(fixture.originalSetup().units.map(({ id, weaponId }) => [id, weaponId])).toContainEqual([
    'lynx',
    'raider',
  ]);
});

it('keeps the burned mill lane clear for its human deserter encounter', () => {
  const catalog = combatLabCatalog();
  const mill = catalog.defaultBattle;
  const deserters = catalog.presets?.find(({ id }) => id === 'deserter-band')?.battle;
  expect(deserters).toBeDefined();
  expect(deserters?.map.tiles).toEqual(mill.map.tiles);
  expect(deserters?.units.filter(({ sideId }) => sideId === 'human')).toHaveLength(6);
  const opposingUnits = deserters?.units.filter(({ sideId }) => sideId === 'opponent') ?? [];
  expect(opposingUnits.map(({ profileId }) => profileId)).toEqual([
    'W01',
    'W04',
    'W05',
    'W01',
    'W04',
  ]);
  expect(
    opposingUnits.every(
      ({ profileId }) => catalog.profiles.find(({ id }) => id === profileId)?.kind === 'human',
    ),
  ).toBe(true);

  const laneRow = (q: number) => 6.5 - (3 * q) / 14 + 0.45 * Math.sin((Math.PI * q) / 14);
  for (let q = 0; q <= 14; q++) {
    for (let r = 0; r <= 10; r++) {
      const tile = mill.map.tiles.find((candidate) => candidate.q === q && candidate.r === r)!;
      if (Math.abs(r - laneRow(q)) <= 1.1) {
        expect(tile).toMatchObject({ height: 0, terrain: 'plain', blocked: false });
        expect(tile.object).toBeUndefined();
      }
      expect(tile.terrain).not.toBe('fire');
    }
  }
  expect(mill.map.recipe).toEqual({ location: 'mill', relief: 'knolls', seed: mill.seed });
  expect(
    mill.map.tiles
      .filter(({ object }) => object !== undefined)
      .map(({ q, r, object }) => [q, r, object] as const)
      .sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]!),
  ).toEqual([
    [9, 2, 'sacks'],
    [10, 3, 'cart'],
    [2, 9, 'foundation'],
    [3, 9, 'truss'],
  ]);
  const occupied = new Set(mill.units.map(({ position }) => `${position.q},${position.r}`));
  expect(
    mill.map.tiles
      .filter(({ object }) => object !== undefined)
      .every(({ q, r }) => !occupied.has(`${q},${r}`)),
  ).toBe(true);
  createCustomBattleFixture('deserter-mill', deserters!);
});

it.each([
  ['W01F', 'W01'],
  ['W01S', 'W01'],
  ['W04F', 'W04'],
  ['W04P', 'W04'],
  ['W05F', 'W05'],
])('saves %s as a separate fighter with the mechanics of %s', (illustrated, original) => {
  const template = skillDuel();
  const withProfile = (profileId: string) => ({
    ...template,
    units: [{ ...template.units[0]!, profileId, skillRanks: {} }, template.units[1]!],
  });
  const illustratedFixture = createCustomBattleFixture('variant', withProfile(illustrated));
  expect(illustratedFixture.battle.units[0]?.profileId).toBe(illustrated);
  expect(illustratedFixture.originalSetup()).toEqual(
    createCustomBattleFixture('variant', withProfile(original)).originalSetup(),
  );
});

function expectReadOnlySkillReach(replay: combat.VersionedCombatReplay) {
  const saved = JSON.stringify(replay);
  const reconstructed = combat.replayCombat(JSON.parse(saved) as combat.VersionedCombatReplay);
  const before = structuredClone(reconstructed);
  const canonical = combat.canonicalCombatState(reconstructed.state);
  for (let read = 0; read < 2; read++) {
    for (const unit of reconstructed.state.units)
      combat.previewCombatSkillReach(reconstructed.state, unit.id);
    if (combat.isSpritePrototypeRuleset(reconstructed.state.rulesetId)) {
      const state = reconstructed.state;
      const view = projectCombatLabView('replay', state.sides[0].id, state, reconstructed.events);
      const actor = state.units.find((unit) => unit.id === state.activation?.unitId);
      expect(view.skillReach).toEqual(
        actor?.sideId === state.sides[0].id ? combat.previewCombatSkillReach(state, actor.id) : [],
      );
    }
  }
  expect(reconstructed).toEqual(before);
  expect(combat.canonicalCombatState(reconstructed.state)).toBe(canonical);
  expect(JSON.stringify(replay)).toBe(saved);
  expect(combat.replayCombat(JSON.parse(saved) as combat.VersionedCombatReplay)).toEqual(before);
  expect(reconstructed.commandsApplied).toBe(replay.commands.length);
  return reconstructed;
}

it.each(['sprite-prototype-v1', 'sprite-prototype-v2'] as const)(
  'preserves complete saved %s replay results while deriving empty skill geometry',
  (rulesetId) => {
    const base = createCustomBattleFixture('legacy-reach', skillDuel()).originalSetup();
    const setup: combat.BattleSetup = {
      ...base,
      rulesetId,
      units: base.units.map(({ skillRanks: _skills, moralePolicy: _morale, ...unit }) => unit),
    };
    const state = combat.startBattle(setup).state;
    const replay: combat.CombatReplay = {
      schemaVersion: 1,
      setup,
      commands: [
        {
          type: 'wait',
          commandId: combat.commandId('saved-wait'),
          actorId: state.activation!.unitId,
          activationId: state.activation!.id,
        },
      ],
    };
    const reproduced = expectReadOnlySkillReach(replay);
    expect(
      combat.previewCombatSkillReach(reproduced.state, reproduced.state.activation!.unitId),
    ).toEqual([]);
  },
);

it('preserves supported schema2 bridge replay without inventing a sprite schema3', () => {
  const base = createCustomBattleFixture('schema2-reach', skillDuel()).originalSetup();
  const setup: combat.BattleSetupV2 = {
    ...base,
    schemaVersion: 2,
    rulesetId: 'm1-domain-bridge-v2',
    units: base.units.map(
      ({ skillRanks: _skills, moralePolicy: _morale, trainedMelee: _trained, ...unit }) => ({
        ...unit,
        weaponId: 'spear',
        initialPools: {
          health: unit.attributes.health,
          armor: unit.attributes.armor,
          stamina: unit.attributes.stamina,
          morale: unit.attributes.morale,
        },
      }),
    ),
  };
  const state = combat.startBattleV2(setup).state;
  expectReadOnlySkillReach({
    schemaVersion: 2,
    setup,
    commands: [
      {
        type: 'wait',
        commandId: combat.commandId('bridge-wait'),
        actorId: state.activation!.unitId,
        activationId: state.activation!.id,
      },
    ],
  });
});
