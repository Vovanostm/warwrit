import { createHash } from 'node:crypto';

import {
  chooseUnattendedCommand,
  commandId,
  readBand,
  type BattleState,
  type CombatCommand,
} from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { PLAYER_ONLINE_MS } from '../world/road-status.js';

/**
 * Did a roaming band start this battle? Nobody chose such a fight, so the rules play every turn
 * that its player lets pass. In a fight for an order the people of a silent player wait.
 */
export async function isBandBattle(
  executor: Kysely<DatabaseSchema> | Transaction<DatabaseSchema>,
  encounterId: string,
): Promise<boolean> {
  const admission = await executor
    .selectFrom('encounter_admissions')
    .select('instance_id')
    .where('encounter_id', '=', encounterId)
    .executeTakeFirst();
  return admission !== undefined && readBand(admission.instance_id) !== undefined;
}

/**
 * Has this player left the game while a roaming band fights his company? The game itself reports
 * every few seconds, so silence means a closed tab or a lost connection. Whoever is back plays
 * at once, while a silent player who is here has to take his people back.
 */
export async function isAbsentFromBandBattle(
  transaction: Transaction<DatabaseSchema>,
  encounterId: string,
  accountId: string,
  now = new Date(),
): Promise<boolean> {
  const { rows } = await sql<{ readonly instance_id: string; readonly silent_ms: string }>`
    select admission.instance_id,
      (${now.getTime()}::bigint + clock.qa_offset_ms - status.online_at_ms)::text as silent_ms
    from encounter_admissions as admission
    join company_account_owners as owner
      on owner.world_id = admission.world_id and owner.account_id = ${accountId}
    join company_road_status as status
      on status.world_id = owner.world_id and status.company_id = owner.company_id
    join world_campaign_clocks as clock on clock.world_id = admission.world_id
    where admission.encounter_id = ${encounterId}
  `.execute(transaction);
  const row = rows[0];
  return (
    row !== undefined &&
    readBand(row.instance_id) !== undefined &&
    Number(row.silent_ms) > PLAYER_ONLINE_MS
  );
}

/** One activation may take several commands, so the ID counts the turns of the whole battle. */
export function absentCommandFor(encounterId: string, state: BattleState): CombatCommand {
  const digest = createHash('sha256')
    .update(JSON.stringify(['warwrit:band-absent-player:v1', encounterId, state.revision]), 'utf8')
    .digest('hex');
  return { ...chooseUnattendedCommand(state), commandId: commandId(`absent-${digest}`) };
}
