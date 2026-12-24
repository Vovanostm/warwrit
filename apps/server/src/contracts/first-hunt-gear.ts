import {
  COMPANY_CATALOGUE,
  canonicalJson,
  foeGear,
  foeGearConditions,
  isBattleSetupV3Ruleset,
  isEntityId,
  isRolledNamedItem,
  isContinuousRegionVersion,
  itemMaximumArmor,
  type StandingLocation,
  type FoeItem,
  type HuntProfile,
  type ItemInstance,
  type PhysicalContainer,
} from '@warwrit/game-core';

import { isRecord } from '../record-guards.js';
import type {
  FirstHuntHostileGearState,
  FirstHuntHostileState,
  FirstHuntWorldState,
} from './first-hunt-state.js';

const GEAR_SCHEMA_VERSION = 1 as const;

/**
 * Initialize canonical, world-owned physical gear only at a newly validated V6/V7 admission.
 * Existing/missing gear is retained as-is; reading or replaying an older row never backfills it.
 */
export function initializeHostileGearForAdmission(input: {
  readonly world: FirstHuntWorldState;
  readonly encounterId: string;
  readonly rulesetId: string;
  readonly location: StandingLocation;
}): readonly FirstHuntHostileState[] {
  if (
    !isBattleSetupV3Ruleset(input.rulesetId) ||
    !isEntityId(input.encounterId) ||
    !isStandingLocation(input.location)
  )
    throw new TypeError('Hostile gear requires a validated V3 combat admission');

  return input.world.hostiles.map((hostile) => {
    if (hostile.gear?.status === 'HELD' && isAvailableFoe(hostile))
      // A roaming foe carries his gear to wherever he is met again.
      return { ...hostile, gear: movedTo(hostile.gear, input.location) };
    if (hostile.gear !== undefined || hostile.currentPools['health'] === 0) return hostile;
    const gear = foeGear(input.world.worldId, hostile);
    if (!gear) return hostile;
    return {
      ...hostile,
      gear: createHostileGear({
        worldId: input.world.worldId,
        hostile,
        encounterId: input.encounterId,
        location: input.location,
        gear,
      }),
    };
  });
}

/** Reconcile terminal combat pools into the retained canonical gear instances. */
export function reconcileHostileGearPools(
  worldId: string,
  profile: HuntProfile,
  hostile: FirstHuntHostileState,
  newPools: Readonly<Record<string, number>>,
): FirstHuntHostileState {
  if (!isPool(newPools, hostile.attributes))
    throw new TypeError('Verified hostile pools are invalid');
  const next: FirstHuntHostileState = { ...hostile, currentPools: newPools };
  if (!hostile.gear) return next;

  validateFirstHuntHostileGear(worldId, profile, hostile, hostile.gear);
  const conditions = gearConditions(foeGear(worldId, hostile)!, next);
  const items = hostile.gear.items.map((item) => ({
    ...item,
    currentCondition: conditions[item.provenance.ordinal]!,
  }));
  const gear: FirstHuntHostileGearState = { ...hostile.gear, items };
  validateFirstHuntHostileGear(worldId, profile, { ...next, gear }, gear);
  return { ...next, gear };
}

/** Ground the stored gear after the caller verifies the terminal battle surrender. */
export function groundSurrenderedHostileGear(input: {
  readonly worldId: string;
  readonly profile: HuntProfile;
  readonly hostile: FirstHuntHostileState;
  readonly terminalSourceId: string;
  readonly terminalRevision: number;
  readonly location: StandingLocation;
}): FirstHuntHostileState {
  const { hostile } = input;
  if (
    hostile.disposition !== 'surrendered' ||
    hostile.currentPools['health']! <= 0 ||
    !isEntityId(input.terminalSourceId) ||
    !Number.isSafeInteger(input.terminalRevision) ||
    input.terminalRevision < 0 ||
    !isStandingLocation(input.location)
  )
    throw new TypeError('Only a living surrendered hostile can drop gear');
  if (!hostile.gear) return hostile;
  validateFirstHuntHostileGear(input.worldId, input.profile, hostile, hostile.gear);
  if (hostile.gear.status === 'DROPPED') {
    if (
      hostile.gear.dropSourceId !== input.terminalSourceId ||
      hostile.gear.terminalRevision !== input.terminalRevision
    )
      throw new TypeError('Hostile gear was already dropped by another terminal source');
    return hostile;
  }

  const containerId = deterministicId(hostile.gear.sourceId, input.terminalSourceId, 'ground');
  const container: PhysicalContainer = {
    containerId,
    kind: 'GROUND_BUNDLE',
    location: input.location,
    custodian: { kind: 'WORLD', id: input.worldId },
    carrier: null,
    capacityG: gearWeightG(hostile.gear.items),
    access: 'CUSTODIAN',
    closed: null,
  };
  const items = hostile.gear.items.map((item) => ({
    ...item,
    containerId,
    equipped: null,
  }));
  const gear: FirstHuntHostileGearState = {
    ...hostile.gear,
    status: 'DROPPED',
    dropSourceId: input.terminalSourceId,
    terminalSourceId: input.terminalSourceId,
    terminalRevision: input.terminalRevision,
    container,
    items,
  };
  validateFirstHuntHostileGear(input.worldId, input.profile, { ...hostile, gear }, gear);
  return { ...hostile, gear };
}

/** Attach the verified terminal boundary to retained gear, including dead-hostile gear. */
export function recordHostileGearTerminal(input: {
  readonly worldId: string;
  readonly profile: HuntProfile;
  readonly hostile: FirstHuntHostileState;
  readonly terminalSourceId: string;
  readonly terminalRevision: number;
}): FirstHuntHostileState {
  if (!input.hostile.gear) return input.hostile;
  if (
    (input.hostile.currentPools['health'] !== 0 && input.hostile.disposition !== 'surrendered') ||
    !isEntityId(input.terminalSourceId) ||
    !Number.isSafeInteger(input.terminalRevision) ||
    input.terminalRevision < 0
  )
    throw new TypeError('Hostile gear terminal identity is invalid');
  validateFirstHuntHostileGear(input.worldId, input.profile, input.hostile, input.hostile.gear);
  const gear: FirstHuntHostileGearState = {
    ...input.hostile.gear,
    terminalSourceId: input.terminalSourceId,
    terminalRevision: input.terminalRevision,
  };
  validateFirstHuntHostileGear(input.worldId, input.profile, { ...input.hostile, gear }, gear);
  return { ...input.hostile, gear };
}

/** Remove claimed physical instances from the world source while retaining their IDs. */
export function claimHostileGearItems(input: {
  readonly worldId: string;
  readonly profile: HuntProfile;
  readonly hostile: FirstHuntHostileState;
  readonly itemIds: readonly string[];
  readonly terminalSourceId: string;
  readonly terminalRevision: number;
}): FirstHuntHostileState {
  const { hostile } = input;
  const gear = hostile.gear;
  if (
    !gear ||
    (hostile.currentPools['health'] !== 0 && hostile.disposition !== 'surrendered') ||
    gear.terminalSourceId !== input.terminalSourceId ||
    gear.terminalRevision !== input.terminalRevision ||
    input.itemIds.length === 0 ||
    new Set(input.itemIds).size !== input.itemIds.length
  )
    throw new TypeError('Hostile gear is not available from this verified outcome');
  validateFirstHuntHostileGear(input.worldId, input.profile, hostile, gear);
  const selected = new Set(input.itemIds);
  if (input.itemIds.some((id) => !gear.items.some((item) => item.itemId === id)))
    throw new TypeError('Hostile gear item is already claimed or unavailable');
  const nextGear: FirstHuntHostileGearState = {
    ...gear,
    items: gear.items.filter((item) => !selected.has(item.itemId)),
    claimedItemIds: [...(gear.claimedItemIds ?? []), ...input.itemIds].toSorted(),
  };
  validateFirstHuntHostileGear(
    input.worldId,
    input.profile,
    { ...hostile, gear: nextGear },
    nextGear,
  );
  return { ...hostile, gear: nextGear };
}

/** Strict stored-data validator; absent legacy gear is handled by the caller. */
export function validateFirstHuntHostileGear(
  worldId: string,
  profile: HuntProfile,
  hostileValue: unknown,
  value: unknown,
): asserts value is FirstHuntHostileGearState {
  if (!isRecord(hostileValue) || !isRecord(value))
    throw new TypeError('Hostile gear state is invalid');
  const hostileId = hostileValue['entityId'];
  const sourceId = value['sourceId'];
  const admissionId = value['admissionId'];
  const status = value['status'];
  const dropSourceId = value['dropSourceId'];
  const terminalSourceId = value['terminalSourceId'];
  const terminalRevision = value['terminalRevision'];
  const claimedItemIds = value['claimedItemIds'] ?? [];
  const optionalKeys = [
    ...(status === 'DROPPED' ? ['dropSourceId'] : []),
    ...(terminalSourceId === undefined ? [] : ['terminalSourceId', 'terminalRevision']),
    ...(value['claimedItemIds'] === undefined ? [] : ['claimedItemIds']),
  ];
  const expectedGearKeys = [
    'schemaVersion',
    'sourceId',
    'admissionId',
    'status',
    ...optionalKeys,
    'container',
    'items',
  ];
  if (
    !exactKeys(value, expectedGearKeys) ||
    value['schemaVersion'] !== GEAR_SCHEMA_VERSION ||
    typeof hostileId !== 'string' ||
    typeof sourceId !== 'string' ||
    !isEntityId(admissionId) ||
    !['HELD', 'DROPPED'].includes(status as string) ||
    (terminalSourceId !== undefined &&
      (!isEntityId(terminalSourceId) ||
        typeof terminalRevision !== 'number' ||
        !Number.isSafeInteger(terminalRevision) ||
        terminalRevision < 0)) ||
    (terminalSourceId === undefined && terminalRevision !== undefined) ||
    sourceId !== gearSourceId(worldId, admissionId, hostileId) ||
    !validDispositionAndPool(hostileValue) ||
    (status === 'DROPPED' && hostileValue['disposition'] !== 'surrendered')
  )
    throw new TypeError('Hostile gear identity or status is invalid');
  if (typeof sourceId !== 'string' || typeof hostileId !== 'string')
    throw new TypeError('Hostile gear identity is invalid');
  if (status === 'DROPPED' && !isEntityId(dropSourceId))
    throw new TypeError('Hostile gear drop source is invalid');
  const rawItems = value['items'];
  const hostile = hostileValue as unknown as FirstHuntHostileState;
  const expectedGear = foeGear(worldId, hostile);
  if (
    !expectedGear ||
    !Array.isArray(rawItems) ||
    !Array.isArray(claimedItemIds) ||
    claimedItemIds.some((id) => typeof id !== 'string')
  )
    throw new TypeError('Hostile gear is outside the authored equipment source');

  const allItemIds = expectedGear.map(({ definitionId }) =>
    deterministicId(sourceId, hostileId, definitionId),
  );
  if (
    new Set(claimedItemIds).size !== claimedItemIds.length ||
    claimedItemIds.some((id) => !allItemIds.includes(id)) ||
    rawItems.length + claimedItemIds.length !== allItemIds.length
  )
    throw new TypeError('Hostile gear claimed-item set is invalid');

  const container = value['container'];
  if (!isRecord(container)) throw new TypeError('Hostile gear container is invalid');
  const expectedContainerId =
    status === 'HELD'
      ? deterministicId(sourceId, hostileId, 'container')
      : deterministicId(sourceId, dropSourceId as string, 'ground');
  const expectedKind = status === 'HELD' ? 'STATIC' : 'GROUND_BUNDLE';
  if (
    !exactKeys(container, [
      'containerId',
      'kind',
      'location',
      'custodian',
      'carrier',
      'capacityG',
      'access',
      'closed',
    ]) ||
    container['containerId'] !== expectedContainerId ||
    container['kind'] !== expectedKind ||
    !isGearLocation(profile, container['location']) ||
    !isWorldOwner(container['custodian'], worldId) ||
    container['carrier'] !== null ||
    container['capacityG'] !== gearWeightG(expectedGear) ||
    container['access'] !== 'CUSTODIAN' ||
    container['closed'] !== null ||
    (status === 'HELD' ? dropSourceId !== undefined : !isEntityId(dropSourceId))
  )
    throw new TypeError('Hostile gear container does not match its retained source');

  const conditions = gearConditions(expectedGear, hostile);
  const expectedItems = expectedGear.flatMap((expected, index) => {
    const itemId = allItemIds[index]!;
    if (claimedItemIds.includes(itemId)) return [];
    const item = rawItems.find((entry) => isRecord(entry) && entry['itemId'] === itemId);
    if (!isRecord(item)) throw new TypeError('Hostile gear item is invalid');
    if (
      !exactKeys(item, [
        'itemId',
        'definitionId',
        'owner',
        'containerId',
        'quantity',
        'currentCondition',
        'maximumCondition',
        'contentRevision',
        'provenance',
        'equipped',
        'tombstone',
        ...(expected.named ? ['named'] : []),
      ]) ||
      item['itemId'] !== itemId ||
      item['definitionId'] !== expected.definitionId ||
      (expected.named !== undefined &&
        !isRolledNamedItem(worldId, hostileId, item as unknown as ItemInstance)) ||
      !isWorldOwner(item['owner'], worldId) ||
      item['containerId'] !== expectedContainerId ||
      item['quantity'] !== 1 ||
      item['currentCondition'] !== conditions[index] ||
      item['maximumCondition'] !== (itemMaximumArmor(expected) ?? 10000) ||
      item['contentRevision'] !== '0' ||
      !isRecord(item['provenance']) ||
      !exactKeys(item['provenance'], ['sourceId', 'parentItemId', 'ordinal']) ||
      item['provenance']['sourceId'] !== sourceId ||
      item['provenance']['parentItemId'] !== null ||
      item['provenance']['ordinal'] !== index ||
      item['equipped'] !== null ||
      item['tombstone'] !== null
    )
      throw new TypeError('Hostile gear item does not match its retained source');
    return [item as unknown as ItemInstance];
  });
  if (
    new Set(expectedItems.map((item) => item.itemId)).size !== expectedItems.length ||
    rawItems.length !== expectedItems.length
  )
    throw new TypeError('Hostile gear item IDs are not unique');
}

function createHostileGear(input: {
  readonly worldId: string;
  readonly hostile: FirstHuntHostileState;
  readonly encounterId: string;
  readonly location: StandingLocation;
  readonly gear: readonly FoeItem[];
}): FirstHuntHostileGearState {
  const sourceId = gearSourceId(input.worldId, input.encounterId, input.hostile.entityId);
  const containerId = deterministicId(sourceId, input.hostile.entityId, 'container');
  const container: PhysicalContainer = {
    containerId,
    kind: 'STATIC',
    location: input.location,
    custodian: { kind: 'WORLD', id: input.worldId },
    carrier: null,
    capacityG: gearWeightG(input.gear),
    access: 'CUSTODIAN',
    closed: null,
  };
  const conditions = gearConditions(input.gear, input.hostile);
  const items: ItemInstance[] = input.gear.map((item, ordinal) => ({
    ...item,
    itemId: deterministicId(sourceId, input.hostile.entityId, item.definitionId),
    owner: { kind: 'WORLD', id: input.worldId },
    containerId,
    quantity: 1,
    currentCondition: conditions[ordinal]!,
    maximumCondition: itemMaximumArmor(item) ?? 10000,
    contentRevision: '0',
    provenance: { sourceId, parentItemId: null, ordinal },
    equipped: null,
    tombstone: null,
  }));
  return {
    schemaVersion: GEAR_SCHEMA_VERSION,
    sourceId,
    admissionId: input.encounterId,
    status: 'HELD',
    container,
    items,
  };
}

/** What the fight has left of each item. A coat may have been worn before the first battle. */
function gearConditions(
  gear: readonly FoeItem[],
  hostile: Pick<FirstHuntHostileState, 'armorCondition' | 'currentPools' | 'weaponCondition'>,
): readonly number[] {
  return foeGearConditions(
    gear,
    hostile,
    Math.min(hostile.armorCondition, hostile.currentPools['armor']!),
  );
}

function gearWeightG(gear: readonly FoeItem[]): number {
  return gear.reduce((weight, { definitionId }) => {
    const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === definitionId);
    if (!definition?.enabled) throw new TypeError('Hostile gear definition is unavailable');
    return weight + definition.weightG;
  }, 0);
}

function gearSourceId(worldId: string, admissionId: string, hostileId: string): string {
  return deterministicId('first-hunt-hostile-gear-v1', worldId, admissionId, hostileId, 'source');
}

function deterministicId(...parts: readonly string[]): string {
  return JSON.stringify(parts);
}

const isAvailableFoe = ({ currentPools, disposition }: FirstHuntHostileState) =>
  currentPools['health']! > 0 && disposition !== 'surrendered';

const movedTo = (gear: FirstHuntHostileGearState, location: StandingLocation) => ({
  ...gear,
  container: { ...gear.container, location },
});

/** Gear lies where its owner fights: at the objective, or wherever a roaming foe was met. */
function isGearLocation(profile: HuntProfile, value: unknown): boolean {
  return profile.roaming
    ? isStandingLocation(value) && value.kind === 'TERRAIN'
    : canonicalJson(value) === canonicalJson({ kind: 'AT', ...profile.objectiveLocation });
}

function isStandingLocation(value: unknown): value is StandingLocation {
  if (!isRecord(value)) return false;
  if (value['kind'] === 'AT')
    return (
      exactKeys(value, ['kind', 'siteId', 'areaId']) &&
      typeof value['siteId'] === 'string' &&
      typeof value['areaId'] === 'string'
    );
  return (
    exactKeys(value, ['kind', 'regionVersion', 'q', 'r']) &&
    value['kind'] === 'TERRAIN' &&
    typeof value['regionVersion'] === 'string' &&
    isContinuousRegionVersion(value['regionVersion']) &&
    [value['q'], value['r']].every(
      (entry) => typeof entry === 'string' && /^(0|-?[1-9]\d*)$/u.test(entry),
    )
  );
}

function isWorldOwner(value: unknown, worldId: string): boolean {
  return (
    isRecord(value) &&
    exactKeys(value, ['kind', 'id']) &&
    value['kind'] === 'WORLD' &&
    value['id'] === worldId
  );
}

function validDispositionAndPool(value: Record<string, unknown>): boolean {
  return (
    (value['disposition'] === undefined || value['disposition'] === 'surrendered') &&
    isRecord(value['currentPools']) &&
    Number.isSafeInteger(value['currentPools']['health']) &&
    (value['disposition'] !== 'surrendered' || Number(value['currentPools']['health']) > 0)
  );
}

function isPool(
  value: Readonly<Record<string, number>>,
  maximums: Readonly<Record<string, number>>,
): boolean {
  const keys = ['armor', 'health', 'morale', 'stamina'];
  return (
    Object.keys(value).toSorted().join('\0') === keys.join('\0') &&
    keys.every(
      (key) =>
        Number.isSafeInteger(value[key]) &&
        Number.isSafeInteger(maximums[key]) &&
        value[key]! >= 0 &&
        value[key]! <= maximums[key]!,
    )
  );
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).toSorted().join('\0') === [...keys].toSorted().join('\0');
}
