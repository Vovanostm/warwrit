import { huntProfile, isRoadFight } from '@warwrit/game-core';
import type { BattleState, CompanyCombatAggregateState } from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { lockCompanyAggregate } from '../company/repository.js';
import {
  applyTerminalResilientNicknameEffects,
  observeFieldPartyAfterBattle,
} from '../company/observation.js';
import {
  applyFirstHuntTerminalEffectsInTransaction,
  COMPANY_SIDE_ID,
} from '../contracts/executor.js';
import { lockLedOrders } from '../contracts/escorts.js';
import { selectHuntWorldRow } from '../contracts/first-hunt-runtime.js';
import { readFirstHuntTerminalLockSet } from '../contracts/repository.js';
import { TerminalAwaitingLeadershipChoice } from '../contracts/terminal-evidence-types.js';
import {
  lockRoadBattle,
  lockSentBand,
  settleLairBattle,
  settleRoadBattle,
} from '../world/band-battle.js';
import { readWorldClock } from '../world/clock.js';
import { prepareCompanyTerminalEvidence } from './executor.js';

interface PendingTerminal {
  readonly encounterId: string;
  readonly worldId: string;
  readonly terminalRevision: number;
}

async function readPendingTerminals(
  database: Kysely<DatabaseSchema>,
  limit: number,
  skip: readonly string[],
): Promise<readonly PendingTerminal[]> {
  const result = await sql<{
    readonly encounter_id: string;
    readonly world_id: string;
    readonly terminal_revision: number;
  }>`
    select admission.encounter_id, admission.world_id, admission.terminal_revision
    from encounter_admissions as admission
    join encounters as encounter on encounter.id = admission.encounter_id
    where encounter.status = 'resolved'
      and admission.terminal_revision = encounter.revision
      and admission.effects_applied_at is null
      and admission.effects_source_id is null
      and admission.encounter_id::text <> all(${[...skip]}::text[])
    order by encounter.created_at asc, admission.encounter_id asc
    limit ${limit}
  `.execute(database);
  return result.rows.map((row) => ({
    encounterId: row.encounter_id,
    worldId: row.world_id,
    terminalRevision: row.terminal_revision,
  }));
}

async function applyOne(
  transaction: Transaction<DatabaseSchema>,
  terminal: PendingTerminal,
): Promise<boolean> {
  const lockSet = await readFirstHuntTerminalLockSet(transaction, {
    worldId: terminal.worldId,
    encounterId: terminal.encounterId,
  });
  if (lockSet === undefined || lockSet.companyIds.length !== lockSet.accountIds.length)
    return false;

  const lockedAccounts = await transaction
    .selectFrom('identity_accounts')
    .select('id')
    .where('id', 'in', [...lockSet.accountIds])
    .orderBy('id', 'asc')
    .forUpdate()
    .execute();
  if (lockedAccounts.length !== lockSet.accountIds.length) return false;

  const ownedCompanies = await transaction
    .selectFrom('company_account_owners')
    .select(['company_id', 'account_id'])
    .where('world_id', '=', lockSet.worldId)
    .where('company_id', 'in', [...lockSet.companyIds])
    .orderBy('company_id', 'asc')
    .forUpdate()
    .execute();
  if (
    ownedCompanies.length !== lockSet.companyIds.length ||
    lockSet.companyIds.some(
      (companyId) => !ownedCompanies.some((owner) => owner.company_id === companyId),
    ) ||
    lockSet.accountIds.some(
      (accountId) => !ownedCompanies.some((owner) => owner.account_id === accountId),
    )
  )
    return false;

  if (isRoadFight(lockSet.instanceId))
    await lockLedOrders(transaction, lockSet.worldId, lockSet.companyIds);
  const beforeByCompany = new Map<string, CompanyCombatAggregateState>();
  for (const companyId of lockSet.companyIds) {
    const state = await lockCompanyAggregate(transaction, lockSet.worldId, companyId);
    if (!state) return false;
    beforeByCompany.set(companyId, state);
  }
  await transaction
    .selectFrom('world_party_routes')
    .select('party_id')
    .where('world_id', '=', lockSet.worldId)
    .where('company_id', 'in', [...lockSet.companyIds])
    .orderBy('party_id', 'asc')
    .forUpdate()
    .execute();
  const clock = await readWorldClock(transaction, lockSet.worldId, new Date(), true);
  const onRoad = await lockRoadBattle(transaction, lockSet.worldId, lockSet.instanceId);
  const sent = await lockSentBand(transaction, lockSet.worldId, lockSet.instanceId);

  const hunt = huntProfile(lockSet.instanceId);
  const world = hunt ? await selectHuntWorldRow(transaction, lockSet.worldId, hunt) : undefined;
  if (world === undefined) return false;

  const contract = await transaction
    .selectFrom('contract_instances')
    .select('instance_id')
    .where('world_id', '=', lockSet.worldId)
    .where('instance_id', '=', lockSet.instanceId)
    .forUpdate()
    .executeTakeFirst();
  if (contract === undefined) return false;

  const rechecked = await readFirstHuntTerminalLockSet(transaction, {
    worldId: terminal.worldId,
    encounterId: terminal.encounterId,
  });
  if (
    rechecked === undefined ||
    rechecked.companyIds.join('\0') !== lockSet.companyIds.join('\0') ||
    rechecked.accountIds.join('\0') !== lockSet.accountIds.join('\0')
  )
    return false;

  await applyFirstHuntTerminalEffectsInTransaction(transaction, {
    worldId: terminal.worldId,
    encounterId: terminal.encounterId,
    terminalRevision: terminal.terminalRevision,
    prepareCompanyTerminalEvidence,
  });
  // Another worker may have settled this encounter after the pending batch was read.
  if (
    ![...beforeByCompany.values()].some(
      (state) => state.encounter.active?.binding.setup.battleId === terminal.encounterId,
    )
  )
    return false;
  const encounter = await transaction
    .selectFrom('encounters')
    .select(['state', 'status', 'revision'])
    .where('world_id', '=', terminal.worldId)
    .where('id', '=', terminal.encounterId)
    .forUpdate()
    .executeTakeFirst();
  if (
    !encounter ||
    encounter.status !== 'resolved' ||
    encounter.revision !== terminal.terminalRevision
  )
    throw new Error('Terminal battle changed during company settlement');
  const finalState = encounter.state as BattleState;
  for (const companyId of lockSet.companyIds) {
    const before = beforeByCompany.get(companyId);
    const after = await lockCompanyAggregate(transaction, lockSet.worldId, companyId);
    const binding = before?.encounter.active?.binding;
    if (!before || !after || !binding)
      throw new Error('Bound company changed during terminal settlement');
    const witnessCharacterIds = binding.participants
      .filter((participant) => {
        if (participant.companyId !== companyId) return false;
        const character = after.economy.lifecycle.characters.find(
          (entry) => entry.identity.characterId === participant.projection.characterId,
        );
        return character !== undefined && character.presence.availability !== 'DEAD';
      })
      .map((participant) => participant.projection.characterId);
    const told = await applyTerminalResilientNicknameEffects({
      transaction,
      before,
      after,
      finalState,
      atTick: after.economy.lifecycle.campaignTick,
      witnessCharacterIds,
    });
    if (onRoad) {
      await observeFieldPartyAfterBattle(transaction, told);
      await settleRoadBattle(
        transaction,
        onRoad,
        {
          worldId: terminal.worldId,
          encounterId: terminal.encounterId,
          companyId,
          companyRevision: told.economy.lifecycle.revision,
          won: finalState.outcome?.winnerSideId === COMPANY_SIDE_ID,
          units: finalState.units,
        },
        clock,
      );
    }
  }
  if (sent) await settleLairBattle(transaction, sent, clock);
  return true;
}

/**
 * Recover and apply committed V2 terminal outcomes, including after a process restart.
 * With `onFailure`, an outcome that cannot settle is reported and the rest still apply.
 */
export async function applyPendingFirstHuntTerminalEffects(
  database: Kysely<DatabaseSchema>,
  limit = 16,
  options: {
    readonly skip?: readonly string[];
    readonly onFailure?: (encounterId: string, error: unknown) => void;
  } = {},
): Promise<readonly string[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new TypeError('Terminal effects batch size is outside its bound');
  const pending = await readPendingTerminals(database, limit, options.skip ?? []);
  const applied: string[] = [];
  for (const terminal of pending) {
    let acknowledged: boolean;
    try {
      acknowledged = await database
        .transaction()
        .execute((transaction) => applyOne(transaction, terminal));
    } catch (error) {
      // Rolled back unchanged; retried once the owner records a successor.
      if (error instanceof TerminalAwaitingLeadershipChoice) continue;
      if (!options.onFailure) throw error;
      options.onFailure(terminal.encounterId, error);
      continue;
    }
    if (acknowledged) applied.push(terminal.encounterId);
  }
  return applied;
}
