import { createHash } from 'node:crypto';
import type { FirstHuntTermsDto } from '@warwrit/protocol';
import { sql, type Kysely, type Transaction } from 'kysely';

import {
  canonicalJson,
  createRandomState,
  FIRST_HUNT_INSTANCE_ID,
  HUNT_PROFILES,
  RAID_CAMP_INSTANCE_ID,
  WHOSE_WOLVES_INSTANCE_ID,
  emptyWhoseWolvesQuestState,
  huntHostiles,
  huntProfile,
  isHuntPay,
  lairProfileId,
  readHeavyOrder,
  readWhoseWolvesQuestState,
  wildLairPlaceAt,
  type HuntProfile,
  type WhoseWolvesQuestState,
} from '@warwrit/game-core';
import { isRecord } from '../record-guards.js';
import type { DatabaseSchema } from '../db/database.js';
import { validateFirstHuntHostileGear } from './first-hunt-gear.js';

import type { FirstHuntWorldState, FirstHuntHostileState } from './first-hunt-state.js';
export type { FirstHuntWorldState, FirstHuntHostileState } from './first-hunt-state.js';

const FIRST_HUNT = huntProfile(FIRST_HUNT_INSTANCE_ID)!;

function genesisSourceId(profile: HuntProfile): string {
  return profile === FIRST_HUNT
    ? 'first-hunt-world-genesis-v1'
    : `hunt-world-genesis-v1:${profile.instanceId}`;
}

/** Immutable offered terms of a hunt; their digest binds every acceptance. */
export function huntTerms(profile: HuntProfile): FirstHuntTermsDto {
  return Object.freeze({
    profileId: profile.profileId,
    issuerId: profile.issuerId,
    issuerLocation: profile.issuerLocation,
    objectiveLocation: profile.objectiveLocation,
    rewardQ: profile.rewardQ,
    claimPolicy: 'UNIQUE_CURRENT_BEARER',
    maximumHelpers: 1,
  });
}

export const FIRST_HUNT_TERMS: FirstHuntTermsDto = huntTerms(FIRST_HUNT);

export const huntTermsDigest = (terms: object): Buffer =>
  createHash('sha256').update(canonicalJson(terms), 'utf8').digest();

/** What one company signed for. Its pay already includes the raise for renown. */
export interface SignedHuntTerms extends FirstHuntTermsDto {
  readonly signedByCompanyId: string;
  readonly deadlineAtTick: string;
}

export interface HuntAgreement {
  readonly terms: FirstHuntTermsDto;
  /** Only a heavy order is signed: other hunts keep the terms they were offered with. */
  readonly signed?: SignedHuntTerms;
}

/** Reads the stored terms of a contract, or nothing when they are not what the rules allow. */
export function readHuntAgreement(
  profile: HuntProfile,
  stored: unknown,
): HuntAgreement | undefined {
  const offered = huntTerms(profile);
  if (canonicalJson(stored) === canonicalJson(offered)) return { terms: offered };
  if (!readHeavyOrder(profile.instanceId) || !isRecord(stored)) return undefined;
  const { signedByCompanyId, deadlineAtTick, rewardQ } = stored;
  if (!isDecimal(rewardQ) || !isHuntPay(profile, rewardQ)) return undefined;
  const terms = { ...offered, rewardQ };
  // An offer from before pay was rounded waits for its company at today's price.
  if (canonicalJson(stored) === canonicalJson(terms)) return { terms: offered };
  if (typeof signedByCompanyId !== 'string' || !isDecimal(deadlineAtTick)) return undefined;
  const signed = { ...terms, signedByCompanyId, deadlineAtTick };
  return canonicalJson(stored) === canonicalJson(signed) ? { terms, signed } : undefined;
}

export function isAvailableHuntHostile(hostile: FirstHuntHostileState): boolean {
  return hostile.currentPools['health']! > 0 && hostile.disposition !== 'surrendered';
}

interface HostilePoolMaximums {
  readonly health: number;
  readonly armor: number;
  readonly stamina: number;
  readonly morale: number;
}

function huntSeed(worldId: string, profile: HuntProfile = FIRST_HUNT): number {
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        'warwrit:first-hunt:seed:v1',
        worldId,
        profile.profileId,
        profile.instanceId,
      ]),
      'utf8',
    )
    .digest();
  return createRandomState(digest.readUInt32BE(0)).value;
}

// The bank raiders only exist once the delayed raid has happened, a later bounty once it opens.
const openingHunts = HUNT_PROFILES.filter(
  (profile) =>
    profile.instanceId !== RAID_CAMP_INSTANCE_ID && Number(profile.bounty?.opensAtTick ?? 0) === 0,
);

export async function ensureFirstHuntGenesis(
  database: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<void> {
  // Established hunts need validation only. Polling must not hold hunt rows
  // while the command path acquires them under the campaign clock.
  const initialized = await database.transaction().execute(async (transaction) => {
    for (const profile of openingHunts) {
      if (!(await readHuntGenesisInTransaction(transaction, worldId, profile, false))) return false;
    }
    return true;
  });
  if (initialized) return;
  await database.transaction().execute(async (transaction) => {
    for (const profile of openingHunts)
      await ensureHuntGenesisInTransaction(transaction, worldId, profile);
  });
}

export function ensureFirstHuntGenesisInTransaction(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
): Promise<FirstHuntWorldState> {
  return ensureHuntGenesisInTransaction(transaction, worldId, FIRST_HUNT);
}

/** Raw world row of a hunt: FIRST HUNT keeps its original table, later hunts their own. */
export async function selectHuntWorldRow(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  profile: HuntProfile,
  lock = true,
): Promise<Record<string, unknown> | undefined> {
  if (profile === FIRST_HUNT) {
    let query = transaction
      .selectFrom('world_first_hunt_state')
      .selectAll()
      .where('world_id', '=', worldId);
    if (lock) query = query.forUpdate();
    return query.executeTakeFirst();
  }
  let query = transaction
    .selectFrom('world_hunt_states')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('instance_id', '=', profile.instanceId);
  if (lock) query = query.forUpdate();
  return query.executeTakeFirst();
}

/** Hunts already in the world that are fought at this site, in stable order and two reads. */
export async function readSiteHuntStates(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  siteId: string,
  includes: (profile: HuntProfile) => boolean = () => true,
): Promise<readonly FirstHuntWorldState[]> {
  const wildPlace = wildLairPlaceAt(siteId);
  if (wildPlace) {
    // Nothing else is fought at a far place, and only its newest lair can still stand.
    const newest = await transaction
      .selectFrom('world_hunt_states')
      .selectAll()
      .where('world_id', '=', worldId)
      .where('profile_id', '=', lairProfileId(wildPlace))
      .orderBy(sql`split_part(instance_id, '.', 4)::bigint`, 'desc')
      .limit(1)
      .executeTakeFirst();
    const profile = newest && huntProfile(newest.instance_id);
    return profile && includes(profile) ? [readHuntWorldState(worldId, profile, newest)] : [];
  }
  const local = HUNT_PROFILES.filter(
    (profile) => profile.objectiveLocation.siteId === siteId && includes(profile),
  );
  const later = local.filter((profile) => profile !== FIRST_HUNT);
  const rows: readonly { readonly instance_id: string }[] = later.length
    ? await transaction
        .selectFrom('world_hunt_states')
        .selectAll()
        .where('world_id', '=', worldId)
        .where(
          'instance_id',
          'in',
          later.map((profile) => profile.instanceId),
        )
        .execute()
    : [];
  const first = local.includes(FIRST_HUNT)
    ? await selectHuntWorldRow(transaction, worldId, FIRST_HUNT, false)
    : undefined;
  return local.flatMap((profile) => {
    const row =
      profile === FIRST_HUNT
        ? first
        : rows.find((entry) => entry.instance_id === profile.instanceId);
    return row ? [readHuntWorldState(worldId, profile, row)] : [];
  });
}

/** Compare-and-set the hunt's wallet and hostiles at the observed revision. */
export async function updateHuntWorldRow(
  transaction: Transaction<DatabaseSchema>,
  world: FirstHuntWorldState,
  next: {
    readonly revision: string;
    readonly walletQ?: string;
    readonly hostiles?: readonly FirstHuntHostileState[];
    readonly questState?: WhoseWolvesQuestState;
  },
): Promise<void> {
  const profile = huntProfile(world.instanceId)!;
  const values = {
    revision: next.revision,
    ...(next.walletQ === undefined ? {} : { wallet_q: next.walletQ }),
    ...(next.questState === undefined ? {} : { quest_state: next.questState }),
    ...(next.hostiles === undefined ? {} : { hostiles: canonicalJson(next.hostiles) }),
  };
  const updated =
    profile === FIRST_HUNT
      ? await transaction
          .updateTable('world_first_hunt_state')
          .set(values)
          .where('world_id', '=', world.worldId)
          .where('revision', '=', world.revision)
          .executeTakeFirst()
      : await transaction
          .updateTable('world_hunt_states')
          .set(values)
          .where('world_id', '=', world.worldId)
          .where('instance_id', '=', profile.instanceId)
          .where('revision', '=', world.revision)
          .executeTakeFirst();
  if (Number(updated.numUpdatedRows) !== 1) throw new Error('Hunt world state CAS failed');
}

export async function ensureHuntGenesisInTransaction(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  profile: HuntProfile,
): Promise<FirstHuntWorldState> {
  // contract_instances rows reference the FIRST HUNT world row, so it always exists first.
  if (profile !== FIRST_HUNT)
    await ensureHuntGenesisInTransaction(transaction, worldId, FIRST_HUNT);
  const terms = huntTerms(profile);
  const hostileGenesis = canonicalJson(
    huntHostiles(worldId, profile.hostiles).map((hostile) => ({
      ...hostile,
      currentPools: hostile.initialPools,
    })),
  );
  const genesis = {
    world_id: worldId,
    schema_version: 1,
    profile_id: profile.profileId,
    genesis_source_id: genesisSourceId(profile),
    revision: '0',
    seed: String(huntSeed(worldId, profile)),
    issuer_id: profile.issuerId,
    issuer_area_id: profile.issuerLocation.areaId,
    wallet_id: profile.walletId,
    wallet_q: profile.genesisWalletQ,
    ...(profile.instanceId === WHOSE_WOLVES_INSTANCE_ID
      ? { quest_state: emptyWhoseWolvesQuestState() }
      : {}),
    hostiles: hostileGenesis,
  };
  if (profile === FIRST_HUNT)
    await transaction
      .insertInto('world_first_hunt_state')
      .values(genesis)
      .onConflict((conflict) => conflict.column('world_id').doNothing())
      .execute();

  await transaction
    .insertInto('contract_instances')
    .values({
      world_id: worldId,
      instance_id: profile.instanceId,
      profile_id: profile.profileId,
      terms,
      terms_digest: huntTermsDigest(terms),
      revision: '0',
      owner_company_id: null,
      helper_company_id: null,
      owner_join: null,
      helper_join: null,
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'instance_id']).doNothing())
    .execute();
  if (profile !== FIRST_HUNT)
    await transaction
      .insertInto('world_hunt_states')
      .values({ ...genesis, instance_id: profile.instanceId })
      .onConflict((conflict) => conflict.columns(['world_id', 'instance_id']).doNothing())
      .execute();

  const world = await readHuntGenesisInTransaction(transaction, worldId, profile, true);
  if (!world) throw new TypeError(`Hunt world genesis is unavailable for ${profile.instanceId}`);
  return world;
}

async function readHuntGenesisInTransaction(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  profile: HuntProfile,
  lock: boolean,
): Promise<FirstHuntWorldState | undefined> {
  const world = await selectHuntWorldRow(transaction, worldId, profile, lock);
  if (!world) return undefined;
  let query = transaction
    .selectFrom('contract_instances')
    .select(['profile_id', 'terms', 'terms_digest'])
    .where('world_id', '=', worldId)
    .where('instance_id', '=', profile.instanceId);
  if (lock) query = query.forUpdate();
  const contract = await query.executeTakeFirst();
  if (!contract) return undefined;
  const terms = huntTerms(profile);
  if (
    contract.profile_id !== profile.profileId ||
    canonicalJson(contract.terms) !== canonicalJson(terms) ||
    !contract.terms_digest.equals(huntTermsDigest(terms))
  )
    throw new TypeError('Hunt immutable contract terms do not match the runtime profile');
  return readHuntWorldState(worldId, profile, world);
}

export function readHuntWorldState(
  worldId: string,
  profile: HuntProfile,
  value: unknown,
): FirstHuntWorldState {
  if (!isRecord(value)) throw new TypeError('Hunt world state is invalid');
  const hostiles = readHostiles(value['hostiles'], profile, worldId);
  const questState =
    profile.instanceId === WHOSE_WOLVES_INSTANCE_ID
      ? readWhoseWolvesQuestState(value['quest_state'] ?? emptyWhoseWolvesQuestState())
      : undefined;
  const seed = Number(value['seed']);
  if (
    value['world_id'] !== worldId ||
    (profile !== FIRST_HUNT && value['instance_id'] !== profile.instanceId) ||
    value['schema_version'] !== 1 ||
    value['profile_id'] !== profile.profileId ||
    value['genesis_source_id'] !== genesisSourceId(profile) ||
    !isDecimal(value['revision']) ||
    !Number.isSafeInteger(seed) ||
    seed < 1 ||
    seed > 0xffff_ffff ||
    value['issuer_id'] !== profile.issuerId ||
    value['issuer_area_id'] !== profile.issuerLocation.areaId ||
    value['wallet_id'] !== profile.walletId ||
    !isDecimal(value['wallet_q'])
  )
    throw new TypeError('Hunt world state is outside the accepted runtime profile');
  return {
    worldId,
    instanceId: profile.instanceId,
    profileId: profile.profileId,
    revision: value['revision'],
    seed,
    issuerId: profile.issuerId,
    issuerAreaId: profile.issuerLocation.areaId,
    walletId: profile.walletId,
    walletQ: value['wallet_q'],
    hostiles,
    ...(questState === undefined ? {} : { questState }),
  };
}

function readHostiles(
  value: unknown,
  profile: HuntProfile = FIRST_HUNT,
  worldId: string,
): readonly FirstHuntHostileState[] {
  if (!Array.isArray(value) || value.length !== profile.hostiles.length)
    throw new TypeError('Hunt hostile state is invalid');
  const expected = huntHostiles(worldId, profile.hostiles);
  const byId = new Map<string, FirstHuntHostileState>();
  for (const hostile of value) {
    if (!isRecord(hostile)) throw new TypeError('Hunt hostile state is invalid');
    const entityId = hostile['entityId'];
    if (typeof entityId !== 'string') throw new TypeError('Hunt hostile state is invalid');
    const genesis = expected.find((entry) => entry.entityId === entityId);
    if (
      !genesis ||
      byId.has(entityId) ||
      hostile['role'] !== genesis.role ||
      hostile['helmetItemId'] !== genesis.helmetItemId ||
      canonicalJson({
        entityId,
        weaponItemId: hostile['weaponItemId'],
        weaponId: hostile['weaponId'],
        armorItemId: hostile['armorItemId'],
        position: hostile['position'],
        attributes: hostile['attributes'],
        initialPools: hostile['initialPools'],
        armorCondition: hostile['armorCondition'],
        weaponCondition: hostile['weaponCondition'],
        doctrine: hostile['doctrine'],
      }) !==
        canonicalJson({
          entityId: genesis.entityId,
          weaponItemId: genesis.weaponItemId,
          weaponId: genesis.weaponId,
          armorItemId: genesis.armorItemId,
          position: genesis.position,
          attributes: genesis.attributes,
          initialPools: genesis.initialPools,
          armorCondition: genesis.armorCondition,
          weaponCondition: genesis.weaponCondition,
          doctrine: genesis.doctrine,
        }) ||
      !isPool(hostile['currentPools'], genesis.attributes)
    )
      throw new TypeError('Hunt hostile state does not match its retained genesis');
    const disposition = hostile['disposition'];
    if (
      (disposition !== undefined && disposition !== 'surrendered') ||
      (disposition === 'surrendered' &&
        hostile['currentPools'] &&
        (hostile['currentPools'] as Record<string, unknown>)['health'] === 0)
    )
      throw new TypeError('Hunt hostile disposition is invalid');
    const gear = hostile['gear'];
    if (gear !== undefined) validateFirstHuntHostileGear(worldId, profile, hostile, gear);
    byId.set(entityId, hostile as unknown as FirstHuntHostileState);
  }
  return profile.hostiles.map((entry) => byId.get(entry.entityId)!);
}

function isPool(value: unknown, maximums: HostilePoolMaximums): boolean {
  if (!isRecord(value)) return false;
  const keys = ['armor', 'health', 'morale', 'stamina'] as const;
  return (
    Object.keys(value).toSorted().join('\0') === keys.toSorted().join('\0') &&
    keys.every(
      (key) =>
        typeof value[key] === 'number' &&
        Number.isSafeInteger(value[key]) &&
        Number(value[key]) >= 0 &&
        Number(value[key]) <= maximums[key]!,
    )
  );
}

function isDecimal(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value);
}
