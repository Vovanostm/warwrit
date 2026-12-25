import {
  companyRenown,
  goalPoints,
  HUNT_PROFILES,
  huntProfile,
  isGoalId,
  localPrices,
  ordinaryContractProfile,
  settlementMemory,
  SUPPLY_SHOPS,
  type Dealing,
  type LocalPrices,
} from '@warwrit/game-core';
import type { CompanyStandingDto } from '@warwrit/protocol';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { JOB_EXPIRED_EVENT } from './repeat-orders.js';
import { readLocalSituations } from './situations.js';

export const HEAVY_ORDER_ABANDONED_EVENT = 'HeavyOrderAbandoned';

/** The best name takes 120 points, so older dealings than these change nothing worth showing. */
const NEWEST_DEALINGS = 500;

interface StoredDealing {
  readonly company_id: string;
  readonly kind: Dealing['kind'];
  /** The job, the trophy of a paid hunt, or the goal. */
  readonly source: string;
  readonly reward_q: string | null;
  readonly people_lost: number | null;
}

/** The job behind a paid ID, which is the job itself or the trophy of a hunt. */
export function paidJob(source: string): { instanceId: string; siteId: string | null } {
  const hunt =
    HUNT_PROFILES.find(({ proofId }) => proofId === source) ??
    // A lair and a heavy order name their trophies after themselves.
    huntProfile(source.replace(/^proof\./, 'ci.m1.'));
  const job = hunt ? undefined : ordinaryContractProfile(source);
  return {
    instanceId: hunt?.instanceId ?? source,
    siteId:
      hunt?.issuerLocation.siteId ?? job?.rememberedAtSiteId ?? job?.issuerPlace.siteId ?? null,
  };
}

/**
 * Paid, abandoned and expired work of these companies and the goals they reached, oldest
 * first, from the receipts the server keeps anyway. Leaving a job counts only for the company that had signed for it.
 */
export async function readCompanyRecords(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyIds: readonly string[],
): Promise<ReadonlyMap<string, readonly Dealing[]>> {
  const records = new Map<string, Dealing[]>(companyIds.map((companyId) => [companyId, []]));
  if (companyIds.length === 0) return records;
  const { rows } = await sql<StoredDealing>`
    select company.id as company_id, dealing.kind, dealing.source, dealing.reward_q,
      dealing.people_lost
    from unnest(${sql.val(companyIds)}::text[]) as company(id)
    cross join lateral (
      select * from (
        (
          select created_at,
            case event ->> 'type'
              when ${JOB_EXPIRED_EVENT} then 'EXPIRED'
              when ${HEAVY_ORDER_ABANDONED_EVENT} then 'ABANDONED'
              else 'PAID'
            end as kind,
            coalesce(event ->> 'instanceId', event ->> 'itemId') as source,
            event ->> 'rewardQ' as reward_q,
            (event ->> 'peopleLost')::integer as people_lost
          from company_audit_events
          where world_id = ${worldId} and company_id = company.id
            and event ->> 'type' in (
              'ContractRewardPaid', 'FirstHuntProofPresented',
              ${JOB_EXPIRED_EVENT}, ${HEAVY_ORDER_ABANDONED_EVENT}
            )
          order by sequence desc
          limit ${NEWEST_DEALINGS}
        )
        union all
        (
          select created_at, 'ABANDONED', instance_id, null, null
          from (
            select created_at, instance_id, request_key,
              lag(request_key) over (partition by instance_id order by created_at) as before
            from ordinary_contract_receipts
            where world_id = ${worldId} and company_id = company.id
              and request_key not like '%"type":"STEP"%'
          ) as decision
          where request_key like '%"type":"WITHDRAW"%' and before like '%"type":"ACCEPT"%'
          order by created_at desc
          limit ${NEWEST_DEALINGS}
        )
        union all
        (
          select reached_at, 'GOAL', goal_id, null, null
          from company_goals
          where world_id = ${worldId} and company_id = company.id and reached_at is not null
        )
      ) as every_dealing
      order by created_at desc
      limit ${NEWEST_DEALINGS}
    ) as dealing
    order by dealing.created_at
  `.execute(executor);
  for (const row of rows)
    records.get(row.company_id)!.push({
      kind: row.kind,
      siteId: row.kind === 'GOAL' ? null : paidJob(row.source).siteId,
      ...(row.kind === 'GOAL' && { points: isGoalId(row.source) ? goalPoints(row.source) : 0 }),
      ...(row.reward_q !== null && { rewardQ: row.reward_q }),
      ...(row.people_lost !== null && { peopleLost: row.people_lost }),
    });
  return records;
}

export async function readCompanyRecord(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string,
): Promise<readonly Dealing[]> {
  return (await readCompanyRecords(executor, worldId, [companyId])).get(companyId)!;
}

export function projectStanding(record: readonly Dealing[]): CompanyStandingDto {
  const { points, current, next } = companyRenown(record);
  return {
    schemaVersion: 1,
    points,
    name: current.name,
    payRaisePercent: current.payRaisePercent,
    ...(next && { next: { ...next } }),
    settlements: SUPPLY_SHOPS.map((siteId) => ({ siteId, ...settlementMemory(record, siteId) })),
  };
}

/** The one price change that both the quote and the charge of a settlement use. */
export async function readLocalPrices(
  executor: Kysely<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly siteId: string;
    readonly today: number;
  },
): Promise<LocalPrices> {
  const { worldId, companyId, siteId, today } = input;
  const { priceChangePercent } = settlementMemory(
    await readCompanyRecord(executor, worldId, companyId),
    siteId,
  );
  return localPrices(
    priceChangePercent,
    await readLocalSituations(executor, worldId, siteId, today),
  );
}
