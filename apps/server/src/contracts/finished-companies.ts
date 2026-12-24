import {
  canonicalRevision,
  publicRevision,
  readCompanyCombatAggregateState,
  type CompanyCombatAggregateState,
  type HuntProfile,
} from '@warwrit/game-core';
import { sql, type Selectable, type Transaction } from 'kysely';

import { companyRunIsOver } from '../company/repository.js';
import type { DatabaseSchema } from '../db/database.js';
import { createGroundProof } from './executor.js';

/** Which of these companies have ended their run and are held by no battle. */
export async function readFinishedCompanies(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyIds: readonly string[],
): Promise<ReadonlySet<string>> {
  if (companyIds.length === 0) return new Set();
  const rows = await transaction
    .selectFrom('company_snapshots')
    .select('company_id')
    .where('world_id', '=', worldId)
    .where('company_id', 'in', [...new Set(companyIds)])
    .where('run_over', 'is', true)
    .execute();
  return new Set(rows.map((row) => row.company_id));
}

/** Finished companies that still hold a hunt seat or an unpaid trophy, in one read. */
export async function readFinishedHuntHolders(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
): Promise<ReadonlySet<string>> {
  const rows = await transaction
    .selectFrom('company_snapshots')
    .select('company_id')
    .where('world_id', '=', worldId)
    .where(
      sql<boolean>`company_id in (
        select owner_company_id from contract_instances where world_id = ${worldId}
        union select helper_company_id from contract_instances where world_id = ${worldId}
        union select custodian_company_id from world_proof_claims
          where world_id = ${worldId} and redemption_receipt_id is null
      )`,
    )
    .where('run_over', 'is', true)
    .execute();
  return new Set(rows.map((row) => row.company_id));
}

type HuntSeats = Pick<
  Selectable<DatabaseSchema['contract_instances']>,
  | 'owner_company_id'
  | 'helper_company_id'
  | 'owner_join'
  | 'helper_join'
  | 'owner_join_attempt_no'
  | 'helper_join_attempt_no'
>;

/** The job without anyone in it. */
export function releaseHuntSeats<T extends HuntSeats>(contract: T): T {
  return {
    ...contract,
    owner_company_id: null,
    helper_company_id: null,
    owner_join: null,
    helper_join: null,
    owner_join_attempt_no: null,
    helper_join_attempt_no: null,
  };
}

/** A finished company's seat counts as empty. A living partner keeps the job. */
export function releaseFinishedHuntSeats<T extends HuntSeats>(
  contract: T,
  finished: ReadonlySet<string>,
): T {
  const { owner_company_id: owner, helper_company_id: helper } = contract;
  const living = [owner, helper].filter((id) => id !== null && !finished.has(id));
  if (living.length === [owner, helper].filter((id) => id !== null).length) return contract;
  return { ...releaseHuntSeats(contract), owner_company_id: living[0] ?? null };
}

/**
 * Put the unpaid trophy of a finished company back where it fell.
 * The caller holds the company and contract locks. The item leaves the old
 * inventory in the same transaction, so it always has exactly one owner.
 */
export async function returnFinishedCompanyProof(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly profile: HuntProfile;
    readonly sourceId: string;
    readonly state: CompanyCombatAggregateState;
  },
): Promise<void> {
  const { worldId, profile, sourceId, state } = input;
  const { lifecycle, physical } = state.economy;
  const item = physical?.items.find((entry) => entry.itemId === profile.proofId);
  if (
    !companyRunIsOver(state) ||
    lifecycle.worldId !== worldId ||
    !physical ||
    item?.tombstone !== null ||
    item.owner.kind !== 'COMPANY' ||
    item.owner.id !== lifecycle.companyId ||
    item.provenance.sourceId !== sourceId
  )
    throw new TypeError('Finished company does not hold the unpaid hunt proof');
  const without = <T extends { readonly itemId: string }>(items: readonly T[]) =>
    items.filter((entry) => entry.itemId !== profile.proofId);
  const next = readCompanyCombatAggregateState({
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...lifecycle,
        revision: canonicalRevision((BigInt(lifecycle.revision) + 1n).toString()),
        knowledge: {
          ...lifecycle.knowledge,
          revision: publicRevision((BigInt(lifecycle.knowledge.revision) + 1n).toString()),
        },
      },
      physical: {
        ...physical,
        items: without(physical.items),
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: without(physical.knowledge.itemSnapshots),
        },
      },
    },
  });
  const updated = await transaction
    .updateTable('company_snapshots')
    .set({
      canonical_revision: next.economy.lifecycle.revision,
      public_revision: next.economy.lifecycle.knowledge.revision,
      state: next,
      updated_at: sql<Date>`now()`,
    })
    .where('world_id', '=', worldId)
    .where('company_id', '=', lifecycle.companyId)
    .where('canonical_revision', '=', lifecycle.revision)
    .where('public_revision', '=', lifecycle.knowledge.revision)
    .executeTakeFirst();
  const claim = await transaction
    .updateTable('world_proof_claims')
    .set({
      ground_item: createGroundProof(worldId, sourceId, profile),
      custodian_company_id: null,
    })
    .where('world_id', '=', worldId)
    .where('item_id', '=', profile.proofId)
    .where('source_id', '=', sourceId)
    .where('custodian_company_id', '=', lifecycle.companyId)
    .where('redemption_receipt_id', 'is', null)
    .executeTakeFirst();
  if (Number(updated.numUpdatedRows) !== 1 || Number(claim.numUpdatedRows) !== 1)
    throw new Error('Finished company proof return CAS failed');
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: worldId,
      company_id: lifecycle.companyId,
      revision: next.economy.lifecycle.revision,
      event_id: `first-hunt-proof-returned:${sourceId}`,
      event: {
        schemaVersion: 1,
        type: 'FirstHuntProofReturnedToField',
        itemId: profile.proofId,
        sourceId,
      },
    })
    .execute();
}
