import type {
  FirstHuntContractViewDto,
  FirstHuntTermsDto,
  HuntHeavyOrderDto,
} from '@warwrit/protocol';
import {
  campaignDay,
  companyRenown,
  HEAVY_ORDER_DEADLINE_TICKS,
  HEAVY_ORDER_RENOWN,
  heavyOrderAdvice,
  heavyOrderId,
  heavyOrderPayQ,
  heavyOrderProfile,
  heavyOrderRefusal,
  readHeavyOrder,
  type Dealing,
  type HeavyOrder,
  type HuntProfile,
} from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import { HEAVY_ORDER_ABANDONED_EVENT } from './company-record.js';
import {
  ensureHuntGenesisInTransaction,
  huntTerms,
  huntTermsDigest,
  readHuntAgreement,
  type SignedHuntTerms,
} from './first-hunt-runtime.js';
import { countFoes } from './lairs.js';
import { recordJobExpiry } from './repeat-orders.js';
import { heavyOrdersInWar, readWar, servesOtherSide } from './war.js';

const HEAVY_ORDERS = 'ct.m1.heavy-%';

/** An empty purse marks an order as closed, as it does for repeat orders. */
function openOrders(executor: Kysely<DatabaseSchema>, worldId: string) {
  return executor
    .selectFrom('contract_instances as contract')
    .innerJoin('world_hunt_states as state', (join) =>
      join
        .onRef('state.world_id', '=', 'contract.world_id')
        .onRef('state.instance_id', '=', 'contract.instance_id'),
    )
    .leftJoin('encounter_admissions as battle', (join) =>
      join
        .onRef('battle.world_id', '=', 'contract.world_id')
        .onRef('battle.instance_id', '=', 'contract.instance_id')
        .on('battle.is_current', '=', true),
    )
    .leftJoin('world_proof_claims as trophy', (join) =>
      join
        .onRef('trophy.world_id', '=', 'contract.world_id')
        .onRef('trophy.encounter_id', '=', 'battle.encounter_id'),
    )
    .select([
      'contract.instance_id',
      'contract.terms',
      'contract.owner_company_id',
      'trophy.item_id as trophy_id',
      'trophy.redemption_receipt_id',
      sql<boolean>`battle.encounter_id is not null and battle.effects_applied_at is null`.as(
        'fighting',
      ),
      sql<boolean>`exists (
        select from company_snapshots as company
        where company.world_id = contract.world_id and company.run_over is not true
          and company.company_id in (
            contract.owner_company_id, contract.helper_company_id, trophy.custodian_company_id
          )
      )`.as('held'),
    ])
    .where('contract.world_id', '=', worldId)
    .where('contract.profile_id', 'like', HEAVY_ORDERS)
    .where('state.wallet_q', '>', '0');
}

type OpenOrder = Awaited<ReturnType<ReturnType<typeof openOrders>['execute']>>[number];

type DueChange =
  | { readonly kind: 'REPLACED' | 'CLOSED'; readonly instanceId: string }
  | { readonly kind: 'EXPIRED'; readonly instanceId: string; readonly companyId: string };

function dueChange(
  row: OpenOrder,
  tick: string,
  asked: readonly HeavyOrder[],
): readonly DueChange[] {
  const instanceId = row.instance_id;
  const order = readHeavyOrder(instanceId);
  // A later build may have left an order that this one does not know. It waits for that build.
  if (!order) return [];
  const agreement = readHuntAgreement(heavyOrderProfile(order), row.terms);
  if (!agreement) throw new TypeError('Heavy order row does not match its immutable profile');
  const { signed } = agreement;
  if (!signed) {
    const isPast = asked.some(({ day }) => order.day < day);
    // Once a garrison is beaten, nobody pays for the same work again.
    const isDone =
      order.war?.kind === 'garrison' && !asked.some((other) => heavyOrderId(other) === instanceId);
    return isPast || isDone ? [{ kind: 'REPLACED', instanceId }] : [];
  }
  if (row.fighting) return [];
  if (row.redemption_receipt_id !== null || !row.held) return [{ kind: 'CLOSED', instanceId }];
  if (row.trophy_id !== null || BigInt(tick) < BigInt(signed.deadlineAtTick)) return [];
  // A helper that was left alone with the order gave its word to nobody.
  return row.owner_company_id === signed.signedByCompanyId
    ? [{ kind: 'EXPIRED', instanceId, companyId: signed.signedByCompanyId }]
    : [{ kind: 'CLOSED', instanceId }];
}

async function readMissingOffers(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  asked: readonly HeavyOrder[],
): Promise<readonly string[]> {
  const offers = asked.map(heavyOrderId);
  // The same people on the same day may still stand there for the older pay.
  const olderId = (offer: string) => offer.replace(/\.2$/, '');
  const known = await executor
    .selectFrom('contract_instances')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', [...offers, ...offers.map(olderId)])
    .execute();
  return offers.filter(
    (offer) => !known.some((row) => [offer, olderId(offer)].includes(row.instance_id)),
  );
}

/**
 * Gives both payers the heavy order they now ask for and closes the past ones. As with repeat
 * orders, the clock lock lets one reader do it at a time, and rows that a command holds wait
 * for the next reader.
 */
export async function openDueHeavyOrders(
  database: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<void> {
  const now = new Date();
  const { tick } = await database
    .transaction()
    .execute((transaction) => readWorldClock(transaction, worldId, now));
  const readAsked = async (executor: Kysely<DatabaseSchema>) => {
    const today = campaignDay(tick);
    return heavyOrdersInWar(today, await readWar(executor, worldId, today));
  };
  const open = await openOrders(database, worldId).execute();
  const wanted = await readAsked(database);
  if (
    open.every((row) => dueChange(row, tick, wanted).length === 0) &&
    (await readMissingOffers(database, worldId, wanted)).length === 0
  )
    return;

  await database.transaction().execute(async (transaction) => {
    await readWorldClock(transaction, worldId, now, true);
    const asked = await readAsked(transaction);
    const locked = await openOrders(transaction, worldId)
      .forUpdate(['contract', 'state'])
      .skipLocked()
      .execute();
    for (const change of locked.flatMap((row) => dueChange(row, tick, asked)))
      await applyChange(transaction, worldId, change, tick);
    for (const instanceId of await readMissingOffers(transaction, worldId, asked))
      await ensureHuntGenesisInTransaction(
        transaction,
        worldId,
        heavyOrderProfile(readHeavyOrder(instanceId)!),
      );
  });
}

async function applyChange(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  change: DueChange,
  atTick: string,
): Promise<void> {
  const { kind, instanceId } = change;
  if (kind === 'REPLACED') {
    for (const table of ['world_hunt_states', 'contract_instances'] as const)
      await transaction
        .deleteFrom(table)
        .where('world_id', '=', worldId)
        .where('instance_id', '=', instanceId)
        .execute();
    return;
  }
  if (kind === 'EXPIRED' && !(await recordJobExpiry(transaction, worldId, { ...change, atTick })))
    return;
  await transaction
    .updateTable('world_hunt_states')
    .set({ wallet_q: '0' })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .execute();
}

/** What this company would sign: its renown raises the pay, and the price then stays. */
export const heavyOrderOffer = (
  profile: HuntProfile,
  dealings: readonly Dealing[],
): FirstHuntTermsDto => ({
  ...huntTerms(profile),
  rewardQ: heavyOrderPayQ(profile, companyRenown(dealings).current.payRaisePercent),
});

export const signHeavyOrder = (
  offer: FirstHuntTermsDto,
  signedByCompanyId: string,
  tick: string,
): SignedHuntTerms => ({
  ...offer,
  signedByCompanyId,
  deadlineAtTick: (BigInt(tick) + BigInt(HEAVY_ORDER_DEADLINE_TICKS)).toString(),
});

/** Breaking a signed word costs the company its name, here and in renown. */
export async function recordHeavyOrderAbandoned(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly companyRevision: string;
    readonly instanceId: string;
    readonly atTick: string;
  },
): Promise<void> {
  const { worldId, companyId, companyRevision, instanceId, atTick } = input;
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: worldId,
      company_id: companyId,
      revision: companyRevision,
      event_id: `heavy-order-abandoned:${instanceId}`,
      event: { schemaVersion: 1, type: HEAVY_ORDER_ABANDONED_EVENT, instanceId, atTick },
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id', 'event_id']).doNothing())
    .execute();
}

interface HeavyOrderView {
  readonly terms: FirstHuntTermsDto;
  readonly termsDigest: string;
  readonly signedByCompanyId?: string;
  readonly heavy: HuntHeavyOrderDto;
}

/** What the payer tells one company: what it can sign and what it lacks, or what was signed. */
export async function readHeavyOrderView(input: {
  readonly executor: Kysely<DatabaseSchema>;
  readonly worldId: string;
  readonly companyId: string | undefined;
  readonly readDealings: () => Promise<readonly Dealing[]>;
  readonly profile: HuntProfile;
  readonly storedTerms: unknown;
}): Promise<HeavyOrderView> {
  const { executor, worldId, companyId, readDealings, profile, storedTerms } = input;
  const agreement = readHuntAgreement(profile, storedTerms);
  if (!agreement) throw new TypeError('Heavy order row does not match its immutable profile');
  const { signed } = agreement;
  const dealings = signed || !companyId ? undefined : await readDealings();
  const terms = dealings ? heavyOrderOffer(profile, dealings) : agreement.terms;
  const raiseQ = BigInt(terms.rewardQ) - BigInt(profile.rewardQ);
  const order = readHeavyOrder(profile.instanceId)!;
  const side = order.war?.side;
  const refusal =
    side &&
    companyId &&
    (await servesOtherSide(executor, worldId, companyId, { day: order.day, side }))
      ? 'OTHER_SIDE'
      : dealings && heavyOrderRefusal(dealings, order.siteId);
  return {
    terms,
    termsDigest: huntTermsDigest(signed ?? terms).toString('hex'),
    ...(signed && { signedByCompanyId: signed.signedByCompanyId }),
    heavy: {
      foes: countFoes(profile),
      advice: heavyOrderAdvice(order),
      deadlineTicks: HEAVY_ORDER_DEADLINE_TICKS,
      ...(signed && { deadlineAtTick: signed.deadlineAtTick }),
      ...(raiseQ > 0n &&
        (!signed || signed.signedByCompanyId === companyId) && { renownRaiseQ: `${raiseQ}` }),
      ...((refusal === 'DISTRUST' || refusal === 'OTHER_SIDE') && { refusal: { kind: refusal } }),
      ...(refusal === 'RENOWN' && {
        refusal: {
          kind: refusal,
          points: companyRenown(dealings!).points,
          needed: HEAVY_ORDER_RENOWN,
        },
      }),
    },
  };
}

/**
 * Heavy orders that may concern one company: every open one, and its last result with each
 * payer. The view of each order then hides what this company may not know.
 */
export async function readHeavyBoard(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string | undefined,
): Promise<readonly string[]> {
  const rows = await transaction
    .selectFrom('contract_instances as contract')
    .innerJoin('world_hunt_states as state', (join) =>
      join
        .onRef('state.world_id', '=', 'contract.world_id')
        .onRef('state.instance_id', '=', 'contract.instance_id'),
    )
    .select(['contract.instance_id', sql<boolean>`state.wallet_q > 0`.as('open')])
    .where('contract.world_id', '=', worldId)
    .where('contract.profile_id', 'like', HEAVY_ORDERS)
    .where(({ eb, or }) =>
      or([
        eb('state.wallet_q', '>', '0'),
        ...(companyId === undefined
          ? []
          : [
              eb('contract.owner_company_id', '=', companyId),
              eb('contract.helper_company_id', '=', companyId),
            ]),
      ]),
    )
    .orderBy(sql`split_part(contract.instance_id, '.', 4)::bigint`, 'desc')
    .execute();
  const remembered = new Set<string>();
  return rows
    .filter(({ instance_id, open }) => {
      const order = readHeavyOrder(instance_id);
      if (!order) return false;
      if (open) return true;
      if (remembered.has(order.siteId)) return false;
      remembered.add(order.siteId);
      return true;
    })
    .map(({ instance_id }) => instance_id);
}

/**
 * Signed work is known only to its company and to one that can still help. Who signed it and gave
 * it up has no way back.
 */
export const isHeavyOrderShown = (
  order: FirstHuntContractViewDto,
  { signedByCompanyId }: HeavyOrderView,
  companyId: string | undefined,
) =>
  order.yourRole !== 'NONE' ||
  order.yourProof !== null ||
  order.rewardReceived === true ||
  order.startedWithoutYou === true ||
  (signedByCompanyId === undefined
    ? order.knownState === 'OFFERED'
    : order.knownState === 'ACTIVE' &&
      order.helperSlot === 'AVAILABLE' &&
      signedByCompanyId !== companyId);
