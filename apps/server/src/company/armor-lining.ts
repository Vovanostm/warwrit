import { randomUUID } from 'node:crypto';
import {
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  companySourceKey,
  parseCompanyCommand,
  prepareArmorLining,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState, FoodFulfillmentEvidence } from '@warwrit/game-core';
import type {
  CompanyCommandAcceptedDto,
  CompanyCommandRejectionDto,
  OrdinaryPlayerCompanyCommandV2Dto,
} from '@warwrit/protocol';
import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import { updateCompanyAggregateWithReceipt } from './repository.js';
import { settleElapsedInterval } from './settled-interval.js';
import { lockSettlementShop, readCarriedSupplyPurse, saveSettlementShop } from './supplies.js';

/** Have a coat lined at the market. Nothing changes when any step is refused. */
export async function executeArmorLining(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly companyId: string;
  readonly request: Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'LineArmor' }>;
  readonly requestKey: string;
  readonly previousRevision: string;
  readonly state: CompanyCombatAggregateState;
  readonly tick: string;
  readonly foodFacts: readonly FoodFulfillmentEvidence[];
  readonly priorEvents: readonly Readonly<object>[];
}): Promise<
  | { readonly kind: 'COMMITTED'; readonly response: CompanyCommandAcceptedDto }
  | { readonly kind: 'REFUSED'; readonly code: CompanyCommandRejectionDto['code'] }
> {
  const { transaction, companyId, request, state, tick } = input;
  const { worldId, knowledge } = state.economy.lifecycle;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: request.commandId,
    worldId,
    companyId,
    actorRef: { kind: 'PLAYER', id: input.accountId },
    expectedRevision: knowledge.revision,
    campaignTick: tick,
    rulesetId: COMPANY_RULESET_ID,
    type: 'LineArmor',
    payload: request.payload,
  });
  if (!parsed.ok || parsed.command.type !== 'LineArmor')
    return { kind: 'REFUSED', code: 'INVALID_COMMAND' };
  const settled = settleElapsedInterval(state, tick, input.foodFacts);
  if (!settled) return { kind: 'REFUSED', code: 'UNSUPPORTED_ACTION' };
  const { itemId, liningId, siteId } = request.payload;
  const { shop, repairUnitsSold } = await lockSettlementShop(transaction, worldId, siteId, tick);
  const lining = prepareArmorLining(
    settled,
    parsed.command,
    shop,
    await readCarriedSupplyPurse(transaction, worldId, companyId, input.accountId),
  );
  if (lining.kind !== 'PREPARED') return { kind: 'REFUSED', code: lining.code };

  const next = readCompanyCombatAggregateState({ ...state, economy: lining.next });
  const { revision } = next.economy.lifecycle;
  const response: CompanyCommandAcceptedDto = {
    commandId: request.commandId,
    ok: true,
    publicRevision: next.economy.lifecycle.knowledge.revision,
  };
  await updateCompanyAggregateWithReceipt(transaction, input.previousRevision, revision, next, {
    command: parsed.command,
    receipt: {
      receiptId: randomUUID(),
      commandId: request.commandId,
      sourceKey: companySourceKey(parsed.command),
      requestKey: input.requestKey,
      response,
      resultingRevision: revision,
    },
    auditEvents: [
      ...input.priorEvents,
      {
        type: 'ArmorLined',
        commandId: request.commandId,
        itemId,
        definitionId: lining.lined.definitionId,
        liningId,
        siteId,
        costQ: lining.costQ,
        shopRevision: lining.shop.revision,
        atTick: tick,
      },
    ].map((event) => ({ eventId: randomUUID(), revision, event })),
  });
  await saveSettlementShop(transaction, lining.shop, repairUnitsSold, tick);
  return { kind: 'COMMITTED', response };
}
