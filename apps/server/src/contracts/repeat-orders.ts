import {
  campaignDay,
  convoysOfDay,
  MAX_REPEAT_ORDERS,
  merchantsOfDay,
  ORDINARY_CONTRACT_PROFILES,
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractProfileVersion,
  readOrdinaryContractState,
  readRepeatOrder,
  repeatOrderId,
  repeatOrdersOfDay,
  siegeOrders,
  situationEscorts,
  situationOrder,
  type OrdinaryContractState,
  type RepeatOrder,
  type Situation,
} from '@warwrit/game-core';
import { sql, type Kysely, type Selectable, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import { readSituations } from './situations.js';

/** SQL pattern of every repeat order ID. */
export const REPEAT_ORDERS = 'ci.m1.order-%';
const AUTHORED_WITH_DEADLINE = ORDINARY_CONTRACT_PROFILES.filter(
  ({ deadlineTicks }) => deadlineTicks !== undefined,
).map(({ instanceId }) => instanceId);

/** The board asks for this many orders, far more than one company can have open. */
const RECENT_ORDERS = 40;

export const JOB_EXPIRED_EVENT = 'OrdinaryContractExpired';
const EXPIRY_EVENT_PREFIX = 'ordinary-contract-expired:';

type ContractRow = Pick<
  Selectable<DatabaseSchema['ordinary_contracts']>,
  'instance_id' | 'profile_id' | 'state'
>;

/** Nobody sets out from a besieged settlement or to it. */
const merchantsSettingOut = (today: number, situations: readonly Situation[]) =>
  [...merchantsOfDay(today), ...convoysOfDay(today)].filter(
    ({ from, to }) =>
      !situations.some(
        ({ kind, siteId }) => kind === 'SIEGE' && (siteId === from || siteId === to),
      ),
  );

/**
 * What anybody can take now: the orders of the day, those who look for an escort, and help for
 * settlements and regiments.
 */
export const offeredOrderIds = (
  today: number,
  situations: readonly Situation[],
): readonly string[] => [
  ...[
    ...repeatOrdersOfDay(today),
    ...siegeOrders(today),
    ...merchantsSettingOut(today, situations),
  ].map(repeatOrderId),
  ...situations.flatMap((situation) => {
    const order = situationOrder(situation);
    return [...(order ? [order] : []), ...situationEscorts(situation)].map(repeatOrderId);
  }),
];

export async function isOrderOffered(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  order: RepeatOrder,
  today: number,
): Promise<boolean> {
  const situations =
    order.relief || order.escort ? await readSituations(executor, worldId, today) : [];
  return offeredOrderIds(today, situations).includes(repeatOrderId(order));
}

function readState(row: ContractRow): OrdinaryContractState {
  const profile = ordinaryContractProfileVersion(row.instance_id, row.profile_id);
  if (!profile)
    throw new TypeError('Ordinary contract row has no retained immutable profile version');
  return readOrdinaryContractState(profile, row.state, row.profile_id);
}

const deadlinePassed = (state: OrdinaryContractState, tick: string) =>
  state.acceptedTerms?.deadlineAtTick !== undefined &&
  BigInt(tick) >= BigInt(state.acceptedTerms.deadlineAtTick);

/** An empty purse marks an order as closed, so past orders cost a reader nothing. */
function unsettledJobs(executor: Kysely<DatabaseSchema>, worldId: string) {
  return executor
    .selectFrom('ordinary_contracts as job')
    .select(['job.instance_id', 'job.profile_id', 'job.state'])
    .where('job.world_id', '=', worldId)
    .where(
      sql<boolean>`(
        (job.instance_id like ${REPEAT_ORDERS} and job.wallet_q > 0)
        or (
          job.instance_id in (${sql.join(AUTHORED_WITH_DEADLINE)})
          and job.state ->> 'ownerCompanyId' is not null
          and not exists (
            select from company_audit_events as event
            where event.world_id = job.world_id
              and event.company_id = job.state ->> 'ownerCompanyId'
              and event.event_id = ${EXPIRY_EVENT_PREFIX} || job.instance_id
          )
        )
      )`,
    );
}

/**
 * Records that a company missed a deadline. A command locks its company before the clock, so
 * this never waits for a busy one and returns false: the next reader tries again.
 */
export async function recordJobExpiry(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  job: { readonly instanceId: string; readonly companyId: string; readonly atTick: string },
): Promise<boolean> {
  const owner = await transaction
    .selectFrom('company_snapshots')
    .select('canonical_revision')
    .where('world_id', '=', worldId)
    .where('company_id', '=', job.companyId)
    .forKeyShare()
    .skipLocked()
    .executeTakeFirst();
  if (!owner) return false;
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: worldId,
      company_id: job.companyId,
      revision: owner.canonical_revision,
      event_id: `${EXPIRY_EVENT_PREFIX}${job.instanceId}`,
      event: {
        schemaVersion: 1,
        type: JOB_EXPIRED_EVENT,
        instanceId: job.instanceId,
        atTick: job.atTick,
      },
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id', 'event_id']).doNothing())
    .execute();
  return true;
}

type DueChange =
  | { readonly kind: 'REPLACED' | 'CLOSED'; readonly instanceId: string }
  | {
      readonly kind: 'EXPIRED';
      readonly instanceId: string;
      readonly companyId: string;
      readonly atTick: string;
    };

function dueChange(
  row: ContractRow,
  tick: string,
  offered: readonly string[],
): readonly DueChange[] {
  const instanceId = row.instance_id;
  const state = readState(row);
  if (state.ownerCompanyId !== null)
    return state.outcome?.kind !== 'SUCCESS' && deadlinePassed(state, tick)
      ? [
          {
            kind: 'EXPIRED',
            instanceId,
            companyId: state.ownerCompanyId,
            atTick: state.acceptedTerms!.deadlineAtTick!,
          },
        ]
      : [];
  const order = readRepeatOrder(instanceId);
  if (!order || offered.includes(instanceId) || order.day >= campaignDay(tick)) return [];
  return [{ kind: state.revision === '0' ? 'REPLACED' : 'CLOSED', instanceId }];
}

/**
 * Gives every settlement its order of the day and help to those that need it, takes back the
 * money of the past ones and records what expired. Returns the campaign day. The clock lock lets one reader do it at a
 * time. Commands lock a job and a company before the clock, so busy rows wait for the next
 * reader.
 */
export async function openDueOrders(
  database: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<number> {
  const now = new Date();
  const { tick } = await database
    .transaction()
    .execute((transaction) => readWorldClock(transaction, worldId, now));
  const today = campaignDay(tick);
  const seen = offeredOrderIds(today, await readSituations(database, worldId, today));
  const { opened } = await database
    .selectFrom('ordinary_contracts')
    .select(sql<number>`count(*)::integer`.as('opened'))
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', seen)
    .executeTakeFirstOrThrow();
  const jobs = await unsettledJobs(database, worldId).execute();
  if (opened === seen.length && jobs.every((job) => dueChange(job, tick, seen).length === 0))
    return today;

  await database.transaction().execute(async (transaction) => {
    await readWorldClock(transaction, worldId, now, true);
    const offered = offeredOrderIds(today, await readSituations(transaction, worldId, today));
    const locked = await unsettledJobs(transaction, worldId)
      .forUpdate('job')
      .skipLocked()
      .execute();
    for (const change of locked.flatMap((job) => dueChange(job, tick, offered)))
      await applyChange(transaction, worldId, change);
    await transaction
      .insertInto('ordinary_contracts')
      .values(
        offered.map((instanceId) => {
          const profile = ordinaryContractProfile(instanceId)!;
          return {
            world_id: worldId,
            instance_id: profile.instanceId,
            profile_id: profile.definitionId,
            revision: '0',
            wallet_id: profile.walletId,
            wallet_q: profile.genesisWalletQ,
            state: ordinaryContractGenesis(profile),
          };
        }),
      )
      .onConflict((conflict) => conflict.columns(['world_id', 'instance_id']).doNothing())
      .execute();
  });
  return today;
}

async function applyChange(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  change: DueChange,
): Promise<void> {
  if (change.kind === 'REPLACED') {
    await transaction
      .deleteFrom('ordinary_contracts')
      .where('world_id', '=', worldId)
      .where('instance_id', '=', change.instanceId)
      .execute();
    return;
  }
  if (change.kind === 'EXPIRED') {
    if (!(await recordJobExpiry(transaction, worldId, change))) return;
    if (!readRepeatOrder(change.instanceId)) return;
  }
  await transaction
    .updateTable('ordinary_contracts')
    .set({ wallet_q: '0' })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', change.instanceId)
    .execute();
}

/** The orders offered now and the recent ones that this company has dealt with. */
export function readOrderRows(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string | undefined,
  offered: readonly string[],
) {
  return transaction
    .selectFrom('ordinary_contracts')
    .select(['instance_id', 'profile_id', 'wallet_id', 'state'])
    .where('world_id', '=', worldId)
    .where(({ eb, or, selectFrom }) =>
      or([
        eb('instance_id', 'in', offered),
        ...(companyId === undefined
          ? []
          : [
              eb(
                'instance_id',
                'in',
                selectFrom('ordinary_contract_receipts as receipt')
                  .select('receipt.instance_id')
                  .where('receipt.world_id', '=', worldId)
                  .where('receipt.company_id', '=', companyId)
                  .where('receipt.instance_id', 'like', REPEAT_ORDERS),
              ),
            ]),
      ]),
    )
    .orderBy(sql`split_part(instance_id, '.', 4)::bigint`, 'desc')
    .orderBy('instance_id')
    .limit(RECENT_ORDERS)
    .execute();
}

const isHeld = (state: OrdinaryContractState, companyId: string, tick: string) =>
  state.ownerCompanyId === companyId && state.outcome === null && !deadlinePassed(state, tick);

/**
 * What one company sees of these orders, newest first: those anyone can take now, those it
 * carries, and its last result with each settlement.
 */
export function chooseOrders(
  states: readonly OrdinaryContractState[],
  viewer: {
    readonly companyId: string | undefined;
    readonly offered: readonly string[];
    readonly tick: string;
  },
): {
  readonly shown: readonly OrdinaryContractState[];
  readonly held: readonly OrdinaryContractState[];
} {
  const { companyId, offered, tick } = viewer;
  const remembered = new Set<string>();
  const shown = states.filter((state) => {
    const { from } = readRepeatOrder(state.instanceId)!;
    if (companyId !== undefined && isHeld(state, companyId, tick)) return true;
    const result =
      companyId !== undefined &&
      !remembered.has(from) &&
      (state.ownerCompanyId === companyId ||
        state.cargoCustody.some((parcel) => parcel.companyId === companyId));
    if (result) remembered.add(from);
    return result || (offered.includes(state.instanceId) && state.outcome === null);
  });
  const held = shown.filter((state) => companyId !== undefined && isHeld(state, companyId, tick));
  return { shown, held };
}

/** A company has two places for orders and leads one group of people at a time. */
export const isOrderLimitReached = (
  held: readonly OrdinaryContractState[],
  { escort }: RepeatOrder,
): boolean =>
  held.length >= MAX_REPEAT_ORDERS ||
  (escort !== undefined && held.some((state) => readRepeatOrder(state.instanceId)?.escort));

/** The caller holds the company lock, so two orders cannot take the last place together. */
export async function readHeldOrders(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  tick: string,
): Promise<readonly OrdinaryContractState[]> {
  const rows = await transaction
    .selectFrom('ordinary_contracts')
    .select(['instance_id', 'profile_id', 'state'])
    .where('world_id', '=', worldId)
    .where('instance_id', 'like', REPEAT_ORDERS)
    .where('wallet_q', '>', '0')
    .where(sql`state ->> 'ownerCompanyId'`, '=', companyId)
    .execute();
  return rows.map(readState).filter((state) => isHeld(state, companyId, tick));
}
