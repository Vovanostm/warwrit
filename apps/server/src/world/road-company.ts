import { PAINTED_ATLAS_REGION, type CompanyCombatAggregateState } from '@warwrit/game-core';
import type { Transaction } from 'kysely';

import { findOwnedCompanyId, lockCompanyAggregate } from '../company/repository.js';
import type { DatabaseSchema } from '../db/database.js';
import { companyRoutePosition } from './continuous-movement.js';
import { fieldPartySize } from './map-context.js';
import { readPartyRoute, type StoredPartyRoute } from './repository.js';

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

/** A company outside every place, with nobody fighting it. It walks or stands. */
function isOutside(state: CompanyCombatAggregateState): boolean {
  const { lifecycle } = state.economy;
  const party = lifecycle.parties[0];
  return (
    party !== undefined &&
    fieldPartySize(lifecycle, party.partyId) > 0 &&
    state.encounter.active === null &&
    (party.location.kind === 'MOVING' || party.location.kind === 'TERRAIN')
  );
}

export const hasCamp = (state: CompanyCombatAggregateState) =>
  state.economy.finance.maintenance.some(
    ({ kind, endedAt }) => kind === 'FIELD_CAMP' && endedAt === null,
  );

/** Where such a company is at any moment of its way. */
export const companyPosition = (
  state: CompanyCombatAggregateState,
  route: StoredPartyRoute | undefined,
) => (isOutside(state) ? companyRoutePosition(state, route, PAINTED_ATLAS_REGION) : undefined);
