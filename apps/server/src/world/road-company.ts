import type { Transaction } from 'kysely';

import { findOwnedCompanyId, lockCompanyAggregate } from '../company/repository.js';
import type { DatabaseSchema } from '../db/database.js';
import { readPartyRoute } from './repository.js';

/** Account, company and route, in the order that every other command takes them. */
export async function lockCompany(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
) {
  const owner = await transaction
    .selectFrom('company_account_owners')
    .select('account_id')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .executeTakeFirst();
  if (!owner) return undefined;
  const accountId = owner.account_id;
  await transaction
    .selectFrom('identity_accounts')
    .select('id')
    .where('id', '=', accountId)
    .forUpdate()
    .execute();
  if ((await findOwnedCompanyId(transaction, worldId, accountId)) !== companyId) return undefined;
  const state = await lockCompanyAggregate(transaction, worldId, companyId);
  const party = state?.economy.lifecycle.parties[0];
  if (!state || !party) return undefined;
  const route = await readPartyRoute(transaction, worldId, companyId, party.partyId, true);
  return { accountId, state, route };
}
