import * as combat from '@warwrit/game-core';
import { isCombatLabExits, isCombatLabFieldRecipe, isCombatLabObstacle } from '@warwrit/protocol';
import type {
  CombatLabBattleConfig,
  CombatLabBattleConfigV2,
  CombatLabCatalog,
  CombatLabHex,
  CombatLabObstacle,
} from '@warwrit/protocol';

// Provisional lab equipment/stat presets. These are not bestiary abilities or campaign balance.
const swordProfile = ['sword-shield', 80, 36, 24, 55] as const;
const spearProfile = ['spear', 75, 20, 18, 60] as const;
const bowProfile = ['bow', 65, 12, 12, 65] as const;
const profileRows = [
  ['W01', 'Меч + щит', ...swordProfile],
  ['W01F', 'Седая наёмница', ...swordProfile],
  ['W01S', 'Боец в синем кафтане', ...swordProfile],
  ['W02', 'Топор + щит', 'raider', 85, 30, 20, 53],
  ['W03', 'Двуручный топор', 'great-weapon', 100, 28, 10, 45],
  ['W04', 'Копьё', ...spearProfile],
  ['W04F', 'Копейщица', ...spearProfile],
  ['W04P', 'Копейщик в рыжем кафтане', ...spearProfile],
  ['W05', 'Рыжий лучник', ...bowProfile],
  ['W05F', 'Лучница в капюшоне', ...bowProfile],
  ['W06', 'Нож', 'raider', 60, 8, 25, 78],
  ['W07', 'Молот', 'great-weapon', 95, 42, 12, 43],
  ['W08', 'Арбалетчица с косой', 'bow', 70, 22, 13, 52],
  ['W09', 'Алебарда', 'spear', 85, 28, 14, 50],
  ['W10', 'Командир', 'sword-shield', 90, 34, 22, 62],
  ['W11', 'Булава и щит', 'sword-shield', 80, 36, 24, 55],
  ['W12', 'Фальшион', 'raider', 85, 30, 20, 53],
  ['W13', 'Наёмница в зелёном кафтане', ...swordProfile],
  ['W14', 'Наёмница с топором и щитом', 'raider', 85, 30, 20, 53],
  ['W15', 'Наёмник в сером кафтане', 'raider', 85, 30, 20, 53],
  ['W16', 'Василиса', ...spearProfile],
  ['W17', 'Мирон', ...swordProfile],
  ['B001', 'Волк', 'raider', 50, 0, 15, 67],
  ['B002', 'Бурый медведь', 'great-weapon', 145, 18, 8, 37],
  ['B003', 'Дикий вепрь', 'raider', 105, 20, 12, 54],
  ['B004', 'Лось', 'great-weapon', 145, 24, 10, 40],
  ['B007', 'Рысь', 'raider', 65, 8, 18, 72],
  ['B017', 'Могильный зверь', 'raider', 85, 12, 14, 58],
  ['B019', 'Могильный сторож', 'great-weapon', 110, 40, 10, 42],
  ['B023', 'Висельная тень', 'spear', 70, 0, 23, 63],
  ['B025', 'Камышник', 'spear', 80, 6, 18, 57],
  ['B030', 'Береговая плакальщица', 'spear', 75, 4, 20, 61],
  ['B037', 'Пустоголос', 'raider', 85, 10, 18, 59],
  ['B053', 'Мельничная тварь', 'great-weapon', 130, 24, 12, 47],
] as const;

const defaultSkillRanks: Readonly<Record<string, combat.CombatSkillRanks>> = {
  W01: { 'shield-brace': 1 },
  W01F: { 'shield-brace': 1 },
  W01S: { 'shield-brace': 1 },
  W02: { 'armor-pressure': 1 },
  W03: { 'armor-pressure': 1 },
  W04: { 'reach-thrust': 1 },
  W04F: { 'reach-thrust': 1 },
  W04P: { 'reach-thrust': 1 },
  W05: { 'aimed-shot': 1 },
  W05F: { 'aimed-shot': 1 },
  W06: { 'armor-pressure': 1 },
  W07: { 'armor-pressure': 1 },
  W08: { 'aimed-shot': 1 },
  W09: { 'reach-thrust': 1 },
  W10: { 'shield-brace': 1, rally: 1 },
  W13: { 'shield-brace': 1, 'armor-pressure': 1, 'reach-thrust': 1, rally: 1 },
  W14: { 'armor-pressure': 1, rally: 1 },
  W15: { 'armor-pressure': 1, 'aimed-shot': 1 },
  W16: { 'reach-thrust': 1 },
  W17: { 'shield-brace': 1 },
};

export const combatLabProfiles = profileRows.map(([id, name, weaponId, health, armor]) => ({
  maximumPools: { health, armor, stamina: 100, morale: id === 'W10' ? 100 : 80 },
  id,
  name,
  weaponId,
  defaultSkillRanks: { ...defaultSkillRanks[id] },
  kind: id.startsWith('W') ? ('human' as const) : ('creature' as const),
}));

const millLaneRow = (q: number) => 6.5 - (3 * q) / 14 + 0.45 * Math.sin((Math.PI * q) / 14);
const fordLaneRow = (q: number) => 5.5 - (3 * q) / 14 + 3.5 * Math.sin((Math.PI * q) / 14);
const inClearLane = (q: number, r: number, center: (column: number) => number) =>
  Math.abs(r - center(q)) <= 1.1;

const burnedMillObstacles = new Map<string, CombatLabObstacle>([
  ['2,9', 'millstone'],
  ['3,9', 'timber'],
  ['9,2', 'sacks'],
  ['10,3', 'cart'],
]);

const fordObstacles = new Map<string, CombatLabObstacle>([
  ['6,3', 'boulder'],
  ['2,9', 'birch'],
  ['8,2', 'boulder'],
  ['11,9', 'stump'],
]);

export function defaultSpriteBattle(): CombatLabBattleConfig {
  return {
    version: 1,
    name: 'Старая мельница',
    seed: 20261009,
    map: {
      name: 'Развалины мельницы',
      recipe: { location: 'mill', relief: 'knolls', seed: 20261009 },
      tiles: Array.from({ length: 165 }, (_, index) => {
        const q = index % 15;
        const r = Math.floor(index / 15);
        const lane = inClearLane(q, r, millLaneRow);
        const object = burnedMillObstacles.get(`${q},${r}`);
        return {
          q,
          r,
          height:
            !lane && (Math.hypot(q - 11, r - 1) < 2.8 || Math.hypot(q - 4, r - 2) < 1.8) ? 1 : 0,
          terrain: !lane && q + (10 - r) * 2 <= 5 && r >= 8 && !object ? 'mud' : 'plain',
          blocked: !lane && object !== undefined,
          ...(!lane && object ? { object } : {}),
        };
      }),
    },
    units: [
      ...['W01', 'W04', 'W05', 'W02', 'W09', 'W10'].map((profileId, index) => ({
        id: `human-${index + 1}`,
        profileId,
        sideId: 'human' as const,
        // Two columns and three spaced ranks keep full figures readable in the fixed view.
        position: { q: 2 + (index % 2) * 2, r: 2 + Math.floor(index / 2) * 3 },
        skillRanks: { ...defaultSkillRanks[profileId] },
      })),
      ...['B001', 'B001', 'B003', 'B019', 'B053', 'B025'].map((profileId, index) => ({
        id: `opponent-${index + 1}`,
        profileId,
        sideId: 'opponent' as const,
        position: { q: 11 + (index % 2) * 2, r: 2 + Math.floor(index / 2) * 3 },
      })),
    ],
  };
}

function inkRosterBattle(): CombatLabBattleConfig {
  const mill = defaultSpriteBattle();
  const ranks = [
    ['W01', 'sword-1'],
    ['W04', 'spear-1'],
    ['W05', 'bow-1'],
    ['W02', 'axe'],
    ['W11', 'mace'],
    ['W01', 'sword-2'],
    ['W04', 'spear-2'],
    ['W05', 'bow-2'],
    ['W08', 'crossbow'],
    ['W12', 'falchion'],
  ] as const;
  return {
    ...mill,
    name: 'Два отряда у мельницы',
    units: ranks.map(([profileId, id], index) => ({
      profileId,
      id,
      sideId: index < 5 ? 'human' : 'opponent',
      position: { q: index < 5 ? 3 : 11, r: 1 + 2 * (index % 5) },
    })),
  };
}

function variedHeightBattle(): CombatLabBattleConfig {
  const battle = defaultSpriteBattle();
  const ridgeHeights = new Map<string, 0 | 1 | 2>([
    ['5,4', 1],
    ['6,4', 1],
    ['7,4', 2],
    ['8,4', 1],
    ['9,4', 1],
    ['5,3', 1],
    ['6,3', 1],
    ['7,3', 2],
    ['8,3', 1],
    ['7,2', 1],
    ['6,5', 1],
    ['7,5', 1],
    ['8,5', 1],
    ['6,6', 1],
    ['7,6', 1],
  ]);
  return {
    ...battle,
    name: 'Бой за гребень',
    map: {
      ...battle.map,
      name: 'Гребень у брода',
      recipe: { location: 'ford', relief: 'ridge', seed: battle.seed },
      exits: {
        human: {
          name: 'Тропа вдоль реки',
          hexes: [
            { q: 0, r: 5 },
            { q: 0, r: 6 },
          ],
        },
        opponent: {
          name: 'Сухой берег',
          hexes: [
            { q: 14, r: 2 },
            { q: 14, r: 3 },
          ],
        },
      },
      tiles: battle.map.tiles.map(({ q, r }) => {
        const lane = inClearLane(q, r, fordLaneRow);
        const object = fordObstacles.get(`${q},${r}`);
        return {
          q,
          r,
          height: lane ? 0 : (ridgeHeights.get(`${q},${r}`) ?? 0),
          terrain: !lane && q + (10 - r) * 2 <= 4 && r >= 8 && !object ? 'mud' : 'plain',
          blocked: object !== undefined,
          ...(object ? { object } : {}),
        };
      }),
    },
    units: [
      { id: 'vasilisa', profileId: 'W16', sideId: 'human', position: { q: 2, r: 3 } },
      { id: 'miron', profileId: 'W17', sideId: 'human', position: { q: 3, r: 7 } },
      { id: 'archer', profileId: 'W05F', sideId: 'human', position: { q: 2, r: 5 } },
      { id: 'moose', profileId: 'B004', sideId: 'opponent', position: { q: 11, r: 3 } },
      { id: 'lynx', profileId: 'B007', sideId: 'opponent', position: { q: 12, r: 5 } },
      { id: 'wolf', profileId: 'B001', sideId: 'opponent', position: { q: 11, r: 7 } },
    ],
  };
}

export function combatLabCatalog(): CombatLabCatalog {
  const deserters = defaultSpriteBattle();
  const opponentProfiles = ['W01', 'W04', 'W05', 'W01', 'W04'];
  const deserterBattle: CombatLabBattleConfig = {
    ...deserters,
    name: 'Банда дезертиров',
    units: [
      ...deserters.units.filter((unit) => unit.sideId === 'human'),
      ...deserters.units
        .filter((unit) => unit.sideId === 'opponent')
        .slice(0, opponentProfiles.length)
        .map((unit, index) => ({
          ...unit,
          profileId: opponentProfiles[index]!,
          skillRanks: { ...defaultSkillRanks[opponentProfiles[index]!] },
        })),
    ],
  };
  return {
    profiles: combatLabProfiles,
    skills: combat.COMBAT_SKILLS,
    defaultBattle: defaultSpriteBattle(),
    presets: [
      { id: 'ruined-mill', battle: defaultSpriteBattle() },
      { id: 'deserter-band', battle: deserterBattle },
      { id: 'ink-roster', battle: inkRosterBattle() },
      { id: 'varied-height', battle: variedHeightBattle() },
    ],
  };
}
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value: Record<string, unknown>, expected: readonly string[]) =>
  Object.keys(value).length === expected.length &&
  expected.every((key) => Object.hasOwn(value, key));
const text = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
const coordinate = (q: unknown, r: unknown) =>
  Number.isSafeInteger(q) &&
  Number.isSafeInteger(r) &&
  (q as number) >= 0 &&
  (q as number) < 15 &&
  (r as number) >= 0 &&
  (r as number) < 11;

function validateBattleTiles(tiles: readonly unknown[]): Set<string> | null {
  const tileKeys = new Set<string>();
  const blocked = new Set<string>();
  for (const tile of tiles) {
    if (
      !object(tile) ||
      !keys(tile, [
        'q',
        'r',
        'height',
        'terrain',
        'blocked',
        ...(Object.hasOwn(tile, 'object') ? ['object'] : []),
      ]) ||
      (Object.hasOwn(tile, 'object') &&
        (tile['blocked'] !== true || !isCombatLabObstacle(tile['object']))) ||
      !coordinate(tile['q'], tile['r']) ||
      ![0, 1, 2].includes(tile['height'] as number) ||
      !['plain', 'mud', 'fire'].includes(tile['terrain'] as string) ||
      typeof tile['blocked'] !== 'boolean'
    )
      return null;
    const key = `${tile['q']},${tile['r']}`;
    if (tileKeys.has(key)) return null;
    tileKeys.add(key);
    if (tile['blocked']) blocked.add(key);
  }
  return blocked;
}

function validateBattleUnits(units: readonly unknown[], blocked: ReadonlySet<string>) {
  const ids = new Set<string>();
  const positions = new Set<string>();
  const counts = { human: 0, opponent: 0 };
  for (const unit of units) {
    if (
      !object(unit) ||
      !keys(unit, [
        'id',
        'profileId',
        'sideId',
        'position',
        ...(Object.hasOwn(unit, 'skillRanks') ? ['skillRanks'] : []),
      ]) ||
      (Object.hasOwn(unit, 'skillRanks') &&
        (!object(unit['skillRanks']) ||
          !combat.validateCombatSkillRanks(unit['skillRanks'] as combat.CombatSkillRanks))) ||
      !text(unit['id']) ||
      (unit['id'] as string).length > 64 ||
      ids.has(unit['id'] as string) ||
      !combatLabProfiles.some((profile) => profile.id === unit['profileId']) ||
      (unit['sideId'] !== 'human' && unit['sideId'] !== 'opponent') ||
      !object(unit['position']) ||
      !keys(unit['position'], ['q', 'r']) ||
      !coordinate(unit['position']['q'], unit['position']['r'])
    )
      return null;
    const key = `${unit['position']['q']},${unit['position']['r']}`;
    if (positions.has(key) || blocked.has(key)) return null;
    positions.add(key);
    ids.add(unit['id'] as string);
    counts[unit['sideId']] += 1;
  }
  return counts;
}

/** Validate the shared atlas payload before either version allocates a combat setup. */
export function validateBattleMap(value: unknown): {
  map: CombatLabBattleConfig['map'];
  blocked: ReadonlySet<string>;
  exits: readonly CombatLabHex[];
} | null {
  if (
    !object(value) ||
    !keys(value, [
      'name',
      'tiles',
      ...(Object.hasOwn(value, 'recipe') ? ['recipe'] : []),
      ...(Object.hasOwn(value, 'exits') ? ['exits'] : []),
    ]) ||
    (Object.hasOwn(value, 'recipe') && !isCombatLabFieldRecipe(value['recipe'])) ||
    (Object.hasOwn(value, 'exits') && !isCombatLabExits(value['exits'])) ||
    !text(value['name']) ||
    !Array.isArray(value['tiles']) ||
    value['tiles'].length !== 165
  )
    return null;
  const blocked = validateBattleTiles(value['tiles']);
  if (blocked === null) return null;
  const exits = isCombatLabExits(value['exits'])
    ? [...value['exits'].human.hexes, ...value['exits'].opponent.hexes]
    : [];
  if (exits.some(({ q, r }) => blocked.has(`${q},${r}`))) return null;
  return { map: value as unknown as CombatLabBattleConfig['map'], blocked, exits };
}

/** Exact bounded transport validation before setup allocation or combat mutation. */
export function isCustomBattle(value: unknown): value is CombatLabBattleConfig {
  if (
    !object(value) ||
    !keys(value, ['version', 'name', 'seed', 'map', 'units']) ||
    value['version'] !== 1 ||
    !text(value['name']) ||
    !Number.isSafeInteger(value['seed']) ||
    (value['seed'] as number) < 0 ||
    (value['seed'] as number) > 0xffffffff ||
    !Array.isArray(value['units']) ||
    value['units'].length < 2 ||
    value['units'].length > 12
  )
    return false;
  const field = validateBattleMap(value['map']);
  if (!field) return false;
  const {
    blocked,
    exits,
    map: { tiles },
  } = field;
  if (
    ![0, 14].every((q) =>
      Array.from({ length: 11 }, (_, r) => `${q},${r}`).some((key) => !blocked.has(key)),
    )
  )
    return false;
  const counts = validateBattleUnits(value['units'], blocked);
  if (counts === null) return false;
  return (
    counts.human >= 1 &&
    counts.human <= 6 &&
    counts.opponent >= 1 &&
    counts.opponent <= 6 &&
    combat.areBattleSpawnsConnected(
      {
        hexes: tiles,
        blocked: tiles.filter((tile) => tile.blocked),
      },
      [
        ...(value['units'] as CombatLabBattleConfig['units']).map((unit) => unit.position),
        ...exits,
      ],
    )
  );
}

function profileMorale(profileId: string) {
  if (profileId.startsWith('W')) return 'human';
  return ['B001', 'B002', 'B003', 'B004', 'B007'].includes(profileId) ? 'beast' : 'steady';
}

export function createCombatLabProfiledUnitSetup(
  unit: CombatLabBattleConfigV2['units'][number],
  npcParty = false,
): Omit<combat.CombatUnitSetupV3, 'partyId'> {
  const profile = combatLabProfiles.find((row) => row.id === unit.profileId);
  combat.invariant(profile !== undefined, 'Unknown prototype profile');
  const row = profileRows.find((item) => item[0] === unit.profileId);
  combat.invariant(row !== undefined, 'Unknown prototype profile');
  const pools = profile.maximumPools!;
  return {
    id: combat.unitId(unit.id),
    sideId: combat.sideId(unit.sideId),
    position: combat.hex(unit.position.q, unit.position.r),
    weaponId: row[2],
    skillRanks: {},
    ...(npcParty && unit.profileId === 'B053' ? { threatProfile: 'mill-slam' as const } : {}),
    moralePolicy: profileMorale(unit.profileId),
    capabilities: { move: true, attack: true, defend: true, retreat: true },
    attributes: {
      health: pools.health,
      armor: pools.armor,
      defense: row[5],
      initiative: row[6],
      accuracy: unit.profileId === 'W08' ? 38 : row[2] === 'bow' ? 30 : 25,
      stamina: pools.stamina,
      morale: pools.morale,
    },
    initialPools: { ...pools },
  };
}

export function createCustomBattleFixture(id: string, config: CombatLabBattleConfig) {
  combat.invariant(isCustomBattle(config), 'Invalid custom battle');
  const saved = structuredClone(config);
  const input: CombatLabBattleConfig = {
    ...saved,
    units: saved.units.map((unit) => ({
      ...unit,
      skillRanks: { ...(unit.skillRanks ?? defaultSkillRanks[unit.profileId] ?? {}) },
    })),
  };
  const { tiles } = input.map;
  const setup: combat.BattleSetup = {
    schemaVersion: 1,
    rulesetId: 'sprite-prototype-v4',
    battleId: combat.battleId(id),
    seed: input.seed,
    map: {
      hexes: tiles.map(({ q, r }) => combat.hex(q, r)),
      blocked: tiles.filter((tile) => tile.blocked).map(({ q, r }) => combat.hex(q, r)),
      tiles: tiles.map(({ q, r, height, terrain }) => ({ q, r, height, terrain })),
    },
    sides: [
      {
        id: combat.sideId('human'),
        retreatHexes: (
          input.map.exits?.human.hexes ?? tiles.filter((tile) => tile.q === 0 && !tile.blocked)
        ).map(({ q, r }) => combat.hex(q, r)),
      },
      {
        id: combat.sideId('opponent'),
        retreatHexes: (
          input.map.exits?.opponent.hexes ?? tiles.filter((tile) => tile.q === 14 && !tile.blocked)
        ).map(({ q, r }) => combat.hex(q, r)),
      },
    ],
    units: input.units.map((unit) => {
      const pools = combatLabProfiles.find(
        (profile) => profile.id === unit.profileId,
      )!.maximumPools;
      const row = profileRows.find((row) => row[0] === unit.profileId);
      combat.invariant(row !== undefined, 'Unknown prototype profile');
      return {
        id: combat.unitId(unit.id),
        sideId: combat.sideId(unit.sideId),
        position: combat.hex(unit.position.q, unit.position.r),
        weaponId: row[2],
        skillRanks: { ...unit.skillRanks },
        trainedMelee: unit.profileId.startsWith('W'),
        moralePolicy: profileMorale(unit.profileId),
        ...(unit.profileId === 'B053' ? { threatProfile: 'mill-slam' as const } : {}),
        attributes: {
          health: pools.health,
          armor: pools.armor,
          defense: row[5],
          initiative: row[6],
          accuracy: unit.profileId === 'W08' ? 38 : row[2] === 'bow' ? 30 : 25,
          stamina: pools.stamina,
          morale: pools.morale,
        },
      };
    }),
  };
  return {
    controlledSideId: 'human',
    originalSetup: () => structuredClone(setup),
    start: () => combat.startBattle(setup),
    battle: input,
  };
}
