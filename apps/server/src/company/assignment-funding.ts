import type { CompanyCombatAggregateState } from '@warwrit/game-core';

/** The funding wallet used by the member's current assignment. */
export function assignmentFunding(
  state: CompanyCombatAggregateState,
  companyId: string,
  characterId: string,
  at: { readonly siteId: string; readonly areaId: string },
) {
  const { lifecycle, finance } = state.economy;
  const member = lifecycle.memberships.find(
    (entry) =>
      entry.companyId === companyId && entry.characterId === characterId && entry.endedAt === null,
  );
  const account =
    member && finance.accounts.find((entry) => entry.membershipId === member.membershipId);
  const pool = account && finance.pools.find((entry) => entry.poolId === account.poolId);
  const wallet = pool && finance.wallets.find((entry) => entry.walletId === pool.walletId);
  if (!pool || !wallet) return undefined;
  return {
    poolId: pool.poolId,
    walletId: wallet.walletId,
    walletSiteId: wallet.location.siteId,
    local: wallet.location.siteId === at.siteId && wallet.location.areaId === at.areaId,
  };
}
