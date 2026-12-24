import { randomUUID } from 'node:crypto';
import {
  campaignTick,
  canPerform,
  COMPANY_CATALOGUE,
  firstRecruitPack,
  isStanding,
  itemMaximumArmor,
  PHYSICAL_POLICY_VERSION,
  sameLocation,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  ItemAccessEvidence,
  PhysicalContainer,
} from '@warwrit/game-core';
import type { OrdinaryPlayerCompanyCommandV2Dto } from '@warwrit/protocol';

/**
 * Only property physically accessible to the company's available local people is actionable.
 * The company may stand in a named place or on the open road where it has just fought.
 */
export function itemTransferOptions(state: CompanyCombatAggregateState) {
  const root = state.economy;
  const party = root.lifecycle.parties.length === 1 ? root.lifecycle.parties[0] : undefined;
  if (!root.physical || !party || !isStanding(party.location) || state.encounter.active)
    return undefined;
  const location = party.location;
  const members = new Set(
    root.lifecycle.memberships
      .filter((entry) => entry.companyId === root.lifecycle.companyId && entry.endedAt === null)
      .map((entry) => entry.characterId),
  );
  const people = root.lifecycle.characters.filter(
    (person) =>
      members.has(person.identity.characterId) &&
      person.presence.fieldPartyId === party.partyId &&
      person.presence.availability === 'AVAILABLE' &&
      person.presence.encounterBindingId === null &&
      sameLocation(person.presence.location, location),
  );
  const operator = people.find((person) => canPerform(person, 'basicWork'));
  if (!operator) return undefined;
  const localIds = new Set<string>(people.map((person) => person.identity.characterId));
  const owned = (owner: { readonly kind: string; readonly id: string }) =>
    (owner.kind === 'COMPANY' && owner.id === root.lifecycle.companyId) ||
    (owner.kind === 'CHARACTER' && localIds.has(owner.id));
  const containers = root.physical.containers.filter(
    (container) =>
      container.closed === null &&
      owned(container.custodian) &&
      sameLocation(container.location, location) &&
      (container.carrier === null ||
        (container.carrier.kind === 'PARTY' && container.carrier.id === party.partyId) ||
        (container.carrier.kind === 'CHARACTER' && localIds.has(container.carrier.id))),
  );
  const companyItems = root.physical.items.filter(
    (item) => item.tombstone === null && owned(item.owner),
  );
  const droppedContainers = root.physical.containers.filter(
    (container) =>
      (container.kind === 'GROUND_BUNDLE' || container.kind === 'CORPSE') &&
      container.custodian.kind === 'WORLD' &&
      container.custodian.id === root.lifecycle.worldId &&
      container.access === 'CUSTODIAN' &&
      container.closed === null &&
      container.carrier === null &&
      sameLocation(container.location, location) &&
      companyItems.some((item) => item.containerId === container.containerId),
  );
  const sources = [...containers, ...droppedContainers];
  const materialized = { ...root, physical: root.physical };
  const firstPacks = people
    .map((person) => firstRecruitPack(materialized, person.identity.characterId))
    .filter((pack) => pack !== undefined);
  const containerIds = new Set(sources.map((container) => container.containerId));
  const items = root.physical.items.filter(
    (item) =>
      item.tombstone === null &&
      owned(item.owner) &&
      item.containerId !== null &&
      containerIds.has(item.containerId),
  );
  return {
    location,
    operatorId: operator.identity.characterId,
    containers: [...sources, ...firstPacks],
    destinations: [...containers, ...firstPacks],
    firstPacks,
    items,
  };
}

export function itemTransferAccess(
  state: CompanyCombatAggregateState,
  payload: Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'TransferItem' }>['payload'],
  atTick: string,
) {
  const options = itemTransferOptions(state);
  if (
    !options ||
    payload.fromContainerId === payload.toContainerId ||
    !options.items.some(
      (item) => item.itemId === payload.itemId && item.containerId === payload.fromContainerId,
    ) ||
    !options.destinations.some((container) => container.containerId === payload.toContainerId)
  )
    return undefined;
  const access = localItemAccess(state, options, atTick, 'TRANSFER', payload.itemId, [
    payload.fromContainerId,
    payload.toContainerId,
  ]);
  const pack = options.firstPacks.find((entry) => entry.containerId === payload.toContainerId);
  return { access, state: pack ? withFirstPack(state, pack) : state };
}

/**
 * Whoever takes a thing up may reach for it in the wagon, on the ground of a lost friend or in
 * another pack, and what comes off goes to the wagon. From one's own pack nothing else is needed.
 */
export function equipAccess(
  state: CompanyCombatAggregateState,
  payload: { readonly characterId: string; readonly itemId: string },
  atTick: string,
) {
  const { lifecycle, physical } = state.economy;
  const taker = lifecycle.characters.find(
    ({ identity }) => identity.characterId === payload.characterId,
  );
  const location = taker?.presence.location;
  const item = physical?.items.find(({ itemId }) => itemId === payload.itemId);
  if (!physical || !taker || location?.kind !== 'AT' || !item || item.containerId === null)
    return undefined;
  const carriedByOwner = ({ carrier }: { readonly carrier: PhysicalContainer['carrier'] }) =>
    carrier?.kind === 'CHARACTER' && carrier.id === payload.characterId;
  const local = itemTransferOptions(state);
  const wagon = local?.destinations.find(({ carrier }) => carrier?.kind === 'PARTY');
  const inPack = physical.containers.some(
    (container) => container.containerId === item.containerId && carriedByOwner(container),
  );
  const pack = inPack ? undefined : local?.destinations.find(carriedByOwner);
  if (!inPack && (!pack || item.equipped || !local?.items.includes(item))) return undefined;
  const access = localItemAccess(
    state,
    { operatorId: taker.identity.characterId, location },
    atTick,
    'EQUIP',
    item.itemId,
    [
      ...new Set([
        item.containerId,
        ...(pack ? [pack.containerId] : []),
        ...(wagon ? [wagon.containerId] : []),
      ]),
    ],
  );
  return { access, state: pack ? withFirstPack(state, pack) : state };
}

/** A recruit's first pack appears with the first thing put into it. Rejected drafts are not stored. */
function withFirstPack(state: CompanyCombatAggregateState, pack: PhysicalContainer) {
  const physical = state.economy.physical!;
  if (physical.containers.some(({ containerId }) => containerId === pack.containerId)) return state;
  return {
    ...state,
    economy: {
      ...state.economy,
      physical: { ...physical, containers: [...physical.containers, pack] },
    },
  };
}

type LocalItems = NonNullable<ReturnType<typeof itemTransferOptions>>;

/** Match the core's container-wide consumption. Never spend another owner's kit. */
export function repairOptions(state: CompanyCombatAggregateState, local: LocalItems | undefined) {
  const { lifecycle, physical } = state.economy;
  // Repairs need a named place; on the road things only change hands.
  if (local?.location.kind !== 'AT' || !physical || lifecycle.company?.runStatus !== 'ACTIVE')
    return;
  const wagon = local.destinations.find(
    (bin) =>
      bin.kind === 'PARTY_SUPPLY' &&
      bin.carrier?.kind === 'PARTY' &&
      bin.custodian.kind === 'COMPANY' &&
      bin.access === 'COMPANY',
  );
  if (!wagon) return;
  const definition = (id: string) => COMPANY_CATALOGUE.items.find((entry) => entry.id === id);
  const kits = physical.items.filter(
    (item) =>
      item.containerId === wagon.containerId &&
      item.tombstone === null &&
      definition(item.definitionId)?.repairArmorPoints !== undefined,
  );
  if (
    !kits.length ||
    kits.some(
      (kit) =>
        kit.owner.kind !== 'COMPANY' ||
        kit.owner.id !== lifecycle.companyId ||
        kit.definitionId !== 'repair-unit',
    )
  )
    return;
  const points = definition('repair-unit')?.repairArmorPoints;
  if (!points) return;
  const stock = kits.reduce((sum, kit) => sum + kit.quantity, 0);
  const targets = new Map<
    string,
    { containerId: string; kits: number; repairTo: (kits: number) => number }
  >();
  for (const item of local.items) {
    if (
      item.owner.kind !== 'COMPANY' ||
      item.owner.id !== lifecycle.companyId ||
      item.currentCondition >= item.maximumCondition ||
      itemMaximumArmor(item) !== item.maximumCondition
    )
      continue;
    const pack = local.destinations.find((bin) => bin.containerId === item.containerId);
    if (
      pack?.kind !== 'CARRIED' ||
      pack.carrier?.kind !== 'CHARACTER' ||
      pack.custodian.kind !== 'CHARACTER' ||
      pack.carrier.id !== pack.custodian.id ||
      (item.equipped && item.equipped.characterId !== pack.carrier.id)
    )
      continue;
    targets.set(item.itemId, {
      containerId: pack.containerId,
      kits: Math.min(stock, Math.ceil((item.maximumCondition - item.currentCondition) / points)),
      repairTo: (used) => Math.min(item.maximumCondition, item.currentCondition + used * points),
    });
  }
  return { targets, materialsContainerId: wagon.containerId };
}

export function prepareItemRepair(
  state: CompanyCombatAggregateState,
  {
    itemId,
    kits = 1,
  }: Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'RepairItem' }>['payload'],
  atTick: string,
) {
  const local = itemTransferOptions(state);
  if (!local) return;
  const options = repairOptions(state, local);
  const target = options?.targets.get(itemId);
  if (!options || !target || kits > target.kits) return;
  return {
    materialsContainerId: options.materialsContainerId,
    kits,
    repairTo: target.repairTo(kits),
    access: localItemAccess(state, local, atTick, 'REPAIR', itemId, [
      options.materialsContainerId,
      target.containerId,
    ]),
  };
}

function localItemAccess(
  state: CompanyCombatAggregateState,
  options: Pick<LocalItems, 'operatorId' | 'location'>,
  atTick: string,
  purpose: 'EQUIP' | 'TRANSFER' | 'REPAIR',
  itemId: string,
  containerIds: string[],
): ItemAccessEvidence {
  return {
    kind: 'ITEM_ACCESS',
    id: randomUUID(),
    worldId: state.economy.lifecycle.worldId,
    companyId: state.economy.lifecycle.companyId,
    revision: state.economy.lifecycle.revision,
    sourceEventId: randomUUID(),
    atTick: campaignTick(atTick),
    ordinal: 0,
    version: PHYSICAL_POLICY_VERSION,
    operatorId: options.operatorId,
    location: options.location,
    containerIds,
    itemIds: [itemId],
    purpose,
  };
}
