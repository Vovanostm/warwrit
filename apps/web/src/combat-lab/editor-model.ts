import {
  isCombatLabExits,
  isCombatLabFieldRecipe,
  isCombatLabObstacle,
  type CombatLabCatalog,
  type CombatLabHex,
  type CombatLabTile,
  type CombatLabCustomUnit,
} from '@warwrit/protocol';

const EDITOR_MAP_WIDTH = 15;
const EDITOR_MAP_HEIGHT = 11;
const EDITOR_SIDE_LIMIT = 6;
const EDITOR_SEED_MAX = 0xffff_ffff;

export type TilePatch = Partial<Pick<CombatLabTile, 'height' | 'terrain' | 'blocked'>>;

const key = ({ q, r }: CombatLabHex) => `${q},${r}`;

function isEditorHex(value: unknown): value is CombatLabHex {
  if (value === null || typeof value !== 'object') return false;
  const hex = value as Record<string, unknown>;
  return (
    Number.isInteger(hex['q']) &&
    Number.isInteger(hex['r']) &&
    (hex['q'] as number) >= 0 &&
    (hex['q'] as number) < EDITOR_MAP_WIDTH &&
    (hex['r'] as number) >= 0 &&
    (hex['r'] as number) < EDITOR_MAP_HEIGHT
  );
}

export function createEmptyTiles(): CombatLabTile[] {
  return Array.from({ length: EDITOR_MAP_WIDTH * EDITOR_MAP_HEIGHT }, (_, index) => ({
    q: index % EDITOR_MAP_WIDTH,
    r: Math.floor(index / EDITOR_MAP_WIDTH),
    height: 0,
    terrain: 'plain',
    blocked: false,
  }));
}

export function paintBattleTile(
  tiles: readonly CombatLabTile[],
  hex: CombatLabHex,
  patch: TilePatch,
): CombatLabTile[] {
  if (!isEditorHex(hex)) return [...tiles];
  return tiles.map((tile) => {
    if (tile.q !== hex.q || tile.r !== hex.r) return tile;
    const { object, ...next } = { ...tile, ...patch };
    return next.blocked && object ? { ...next, object } : next;
  });
}

export function placeBattleUnit(
  units: readonly CombatLabCustomUnit[],
  profileId: string,
  sideId: CombatLabCustomUnit['sideId'],
  position: CombatLabHex,
): CombatLabCustomUnit[] | null {
  if (!isEditorHex(position) || units.some((unit) => key(unit.position) === key(position))) {
    return null;
  }
  if (units.filter((unit) => unit.sideId === sideId).length >= EDITOR_SIDE_LIMIT) return null;
  const existing = new Set(units.map(({ id }) => id));
  let suffix = 1;
  while (existing.has(`${sideId}-${suffix}`)) suffix += 1;
  return [...units, { id: `${sideId}-${suffix}`, profileId, sideId, position, skillRanks: {} }];
}

export function removeBattleUnit(
  units: readonly CombatLabCustomUnit[],
  id: string,
): CombatLabCustomUnit[] {
  return units.filter((unit) => unit.id !== id);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  return (
    Object.keys(value).length === expected.length &&
    expected.every((property) => Object.hasOwn(value, property))
  );
}

function validateTileSurface(rawTile: Record<string, unknown>, tileKey: string): string[] {
  const errors: string[] = [];
  if (![0, 1, 2].includes(rawTile['height'] as number))
    errors.push(`Высота ${tileKey}: только 0, 1 или 2.`);
  if (!['plain', 'mud', 'fire'].includes(rawTile['terrain'] as string)) {
    errors.push(`Поверхность ${tileKey}: plain, mud или fire.`);
  }
  if (typeof rawTile['blocked'] !== 'boolean')
    errors.push(`Препятствие ${tileKey}: требуется true или false.`);
  if (
    Object.hasOwn(rawTile, 'object') &&
    (rawTile['blocked'] !== true || !isCombatLabObstacle(rawTile['object']))
  )
    errors.push(`Предмет ${tileKey} должен быть известным препятствием.`);
  return errors;
}

function validateMapContents(name: unknown, tiles: unknown): string[] {
  const errors: string[] = [];
  if (typeof name !== 'string' || name.trim().length === 0 || name.length > 80) {
    errors.push('Укажите название карты длиной до 80 символов.');
  }
  if (!Array.isArray(tiles) || tiles.length !== EDITOR_MAP_WIDTH * EDITOR_MAP_HEIGHT) {
    errors.push('Карта должна содержать ровно 165 клеток.');
    return errors;
  }

  const seen = new Set<string>();
  for (const tile of tiles) {
    if (
      !isObject(tile) ||
      !hasExactKeys(tile, [
        'q',
        'r',
        'height',
        'terrain',
        'blocked',
        ...(Object.hasOwn(tile, 'object') ? ['object'] : []),
      ])
    ) {
      errors.push('Проверьте поля клетки: q, r, height, terrain, blocked и необязательный object.');
      continue;
    }
    if (!isEditorHex(tile)) {
      errors.push('Координаты каждой клетки должны быть целыми в пределах 15×11.');
      continue;
    }
    const rawTile = tile as Record<string, unknown>;
    const tileKey = key(tile);
    if (seen.has(tileKey)) errors.push(`Клетка ${tileKey} указана дважды.`);
    seen.add(tileKey);
    errors.push(...validateTileSurface(rawTile, tileKey));
  }
  if (seen.size !== EDITOR_MAP_WIDTH * EDITOR_MAP_HEIGHT) {
    errors.push('В карте должны быть все клетки поля 15×11 без пропусков.');
  }
  return [...new Set(errors)];
}

export function validateMapDraft(value: unknown): string[] {
  if (!isObject(value)) return ['Карта должна быть JSON-объектом.'];
  const { version, ...map } = value;
  const errors = validateMapProperties(map);
  if (version !== 1) errors.push('Версия карты должна быть 1.');
  return errors;
}

function validateMapProperties(value: Record<string, unknown>): string[] {
  const errors = hasExactKeys(value, [
    'name',
    'tiles',
    ...(Object.hasOwn(value, 'recipe') ? ['recipe'] : []),
    ...(Object.hasOwn(value, 'exits') ? ['exits'] : []),
  ])
    ? []
    : ['Проверьте поля карты: name, tiles и необязательные recipe и exits.'];
  if (Object.hasOwn(value, 'recipe') && !isCombatLabFieldRecipe(value['recipe']))
    errors.push('Проверьте место, рельеф и номер карты.');
  if (Object.hasOwn(value, 'exits') && !isCombatLabExits(value['exits']))
    errors.push('Выходы должны быть подписаны и находиться на краях своих сторон.');
  return [...errors, ...validateMapContents(value['name'], value['tiles'])];
}

function validateUnitSkills(rawUnit: Record<string, unknown>, catalog: CombatLabCatalog): string[] {
  const errors: string[] = [];
  if (Object.hasOwn(rawUnit, 'skillRanks')) {
    const ranks = rawUnit['skillRanks'];
    if (
      !isObject(ranks) ||
      Object.entries(ranks).some(
        ([id, rank]) =>
          !(
            catalog.skills?.map(({ skillId }) => skillId) ?? [
              'shield-brace',
              'armor-pressure',
              'reach-thrust',
              'aimed-shot',
              'rally',
            ]
          ).includes(id as never) || ![1, 2, 3].includes(rank as number),
      )
    )
      errors.push(
        `Приёмы бойца ${String(rawUnit['id'])}: допустимы изученные ранги 1–3 известных приёмов.`,
      );
  }
  return errors;
}

function validateUnitIdentity(
  rawUnit: Record<string, unknown>,
  allowedProfiles: ReadonlySet<string>,
  ids: Set<string>,
): string[] {
  const errors: string[] = [];
  if (
    typeof rawUnit['id'] !== 'string' ||
    rawUnit['id'].trim().length === 0 ||
    rawUnit['id'].length > 64
  ) {
    errors.push('У каждого бойца должен быть уникальный ID длиной до 64 символов.');
  } else if (ids.has(rawUnit['id'])) errors.push(`ID бойца ${rawUnit['id']} повторяется.`);
  else ids.add(rawUnit['id']);
  if (typeof rawUnit['profileId'] !== 'string' || !allowedProfiles.has(rawUnit['profileId'])) {
    errors.push(`Профиль бойца ${String(rawUnit['id'])} отсутствует в каталоге.`);
  }
  return errors;
}

function validateUnitPosition(
  rawUnit: Record<string, unknown>,
  occupied: Set<string>,
  blocked: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  if (!isObject(rawUnit['position']) || !hasExactKeys(rawUnit['position'], ['q', 'r'])) {
    errors.push(`Позиция бойца ${String(rawUnit['id'])} должна содержать только q и r.`);
    return errors;
  }
  if (!isEditorHex(rawUnit['position'])) {
    errors.push(`Позиция бойца ${String(rawUnit['id'])} должна быть целой внутри поля 15×11.`);
    return errors;
  }
  const positionKey = key(rawUnit['position']);
  if (occupied.has(positionKey)) errors.push(`Клетка ${positionKey} занята несколькими бойцами.`);
  occupied.add(positionKey);
  if (blocked.has(positionKey))
    errors.push(`Боец ${String(rawUnit['id'])} стоит на препятствии ${positionKey}.`);
  return errors;
}

function validateRetreatEdges(rawMap: Record<string, unknown> | null): string[] {
  if (rawMap === null || !Array.isArray(rawMap['tiles'])) return [];
  if (isCombatLabExits(rawMap['exits'])) {
    const blocked = blockedMapCells(rawMap);
    return Object.values(rawMap['exits']).flatMap((gate) =>
      gate.hexes.some((hex) => blocked.has(key(hex)))
        ? [`Освободите клетки выхода «${gate.name}».`]
        : [],
    );
  }
  const openEdges = new Set(rawMap['tiles'].filter(isOpenRetreatTile).map((tile) => tile.q));
  return [0, EDITOR_MAP_WIDTH - 1].flatMap((q) =>
    openEdges.has(q) ? [] : [`На краю q=${q} нужна хотя бы одна свободная клетка для отхода.`],
  );
}

function isOpenRetreatTile(tile: unknown): tile is CombatLabTile {
  if (!isObject(tile) || !isEditorHex(tile)) return false;
  return (
    (tile as Record<string, unknown>)['blocked'] !== true &&
    (tile.q === 0 || tile.q === EDITOR_MAP_WIDTH - 1)
  );
}

function blockedMapCells(rawMap: Record<string, unknown> | null): Set<string> {
  const blocked = new Set<string>();
  if (rawMap !== null && Array.isArray(rawMap['tiles'])) {
    for (const tile of rawMap['tiles']) {
      if (
        isObject(tile) &&
        isEditorHex(tile) &&
        (tile as Record<string, unknown>)['blocked'] === true
      )
        blocked.add(key(tile));
    }
  }
  return blocked;
}

function hasUnitShape(unit: unknown): unit is Record<string, unknown> {
  return !(
    !isObject(unit) ||
    !hasExactKeys(unit, [
      'id',
      'profileId',
      'sideId',
      'position',
      ...(Object.hasOwn(unit, 'skillRanks') ? ['skillRanks'] : []),
    ])
  );
}

function validateBattleUnits(
  units: readonly unknown[],
  rawMap: Record<string, unknown> | null,
  catalog: CombatLabCatalog,
): string[] {
  const errors: string[] = [];
  const allowedProfiles = new Set(catalog.profiles.map(({ id }) => id));
  const ids = new Set<string>();
  const occupied = new Set<string>();
  const counts = { human: 0, opponent: 0 };
  const blocked = blockedMapCells(rawMap);
  for (const unit of units) {
    if (!hasUnitShape(unit)) {
      errors.push(
        'Боец должен содержать id, profileId, sideId, position и необязательные skillRanks.',
      );
      continue;
    }
    const rawUnit = unit as Record<string, unknown>;
    errors.push(...validateUnitSkills(rawUnit, catalog));

    errors.push(...validateUnitIdentity(rawUnit, allowedProfiles, ids));
    if (rawUnit['sideId'] !== 'human' && rawUnit['sideId'] !== 'opponent') {
      errors.push(`Сторона бойца ${String(rawUnit['id'])} должна быть human или opponent.`);
    } else counts[rawUnit['sideId']] += 1;
    errors.push(...validateUnitPosition(rawUnit, occupied, blocked));
  }
  if (counts.human < 1 || counts.human > EDITOR_SIDE_LIMIT) {
    errors.push(`Стороне human нужно от 1 до ${EDITOR_SIDE_LIMIT} бойцов.`);
  }
  if (counts.opponent < 1 || counts.opponent > EDITOR_SIDE_LIMIT) {
    errors.push(`Стороне opponent нужно от 1 до ${EDITOR_SIDE_LIMIT} бойцов.`);
  }
  errors.push(...validateRetreatEdges(rawMap));
  return errors;
}

export function validateBattleDraft(value: unknown, catalog: CombatLabCatalog): string[] {
  const errors: string[] = [];
  if (!isObject(value)) return ['Черновик боя должен быть JSON-объектом.'];
  if (!hasExactKeys(value, ['version', 'name', 'seed', 'map', 'units'])) {
    errors.push('Бой должен содержать только version, name, seed, map и units.');
  }
  if (value['version'] !== 1) errors.push('Версия боя должна быть 1.');
  if (
    typeof value['name'] !== 'string' ||
    value['name'].trim().length === 0 ||
    value['name'].length > 80
  ) {
    errors.push('Укажите название боя длиной до 80 символов.');
  }
  if (
    !Number.isSafeInteger(value['seed']) ||
    (value['seed'] as number) < 0 ||
    (value['seed'] as number) > EDITOR_SEED_MAX
  ) {
    errors.push(`Seed должен быть целым числом от 0 до ${EDITOR_SEED_MAX}.`);
  }
  const rawMap = isObject(value['map']) ? value['map'] : null;
  if (rawMap === null) errors.push('Не задана карта боя.');
  else errors.push(...validateMapProperties(rawMap));

  if (!Array.isArray(value['units'])) {
    errors.push('Состав боя должен быть списком бойцов.');
    return [...new Set(errors)];
  }
  errors.push(...validateBattleUnits(value['units'], rawMap, catalog));
  // Connectivity and combat admission are validated by the server's canonical core.
  return [...new Set(errors)];
}
