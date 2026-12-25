import { randomUUID } from 'node:crypto';
import {
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  companySourceKey,
  parseCompanyCommand,
  prepareRecruitTryout,
  readCompanyCombatAggregateState,
  recruitTerms,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  FoodFulfillmentEvidence,
  LifecycleCharacter,
  Wallet,
} from '@warwrit/game-core';
import type {
  CompanyCommandAcceptedDto,
  CompanyCommandRejectionDto,
  OrdinaryPlayerCompanyCommandV2Dto,
} from '@warwrit/protocol';
import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import { lockLocalRecruitOffer } from './recruitment.js';
import { updateCompanyAggregateWithReceipt } from './repository.js';
import { settleElapsedInterval } from './settled-interval.js';
import { readCarriedSupplyPurse } from './supplies.js';

/** Characters whose traits and talent this company has already paid to see. */
export async function readTriedRecruits(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
): Promise<ReadonlySet<string>> {
  const rows = await transaction
    .selectFrom('recruit_tryouts')
    .select('character_id')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .execute();
  return new Set(rows.map((row) => row.character_id));
}

/** Pay a stranger to show what they can do. Nothing changes when any step is refused. */
export async function executeRecruitTryout(input: {
  readonly transaction: Transaction<DatabaseSchema>;
  readonly accountId: string;
  readonly companyId: string;
  readonly request: Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'TryOutRecruit' }>;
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
  const { transaction, companyId, request, state } = input;
  const { worldId, knowledge } = state.economy.lifecycle;
  const offer = await lockLocalRecruitOffer(transaction, state, companyId, request.payload);
  if (!offer) return { kind: 'REFUSED', code: 'OUT_OF_STOCK' };
  const candidate = offer.candidate as LifecycleCharacter;
  const wallet = offer.wallet as Wallet;
  const tried = await readTriedRecruits(transaction, worldId, companyId);
  // Nothing more to learn: an older offer has no traits, and one tryout shows everything.
  if (candidate.traitIds === undefined || tried.has(offer.character_id))
    return { kind: 'REFUSED', code: 'UNSUPPORTED_ACTION' };
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: request.commandId,
    worldId,
    companyId,
    actorRef: { kind: 'PLAYER', id: input.accountId },
    expectedRevision: knowledge.revision,
    campaignTick: input.tick,
    rulesetId: COMPANY_RULESET_ID,
    type: 'TryOutRecruit',
    payload: { ...request.payload, characterId: offer.character_id },
  });
  if (!parsed.ok || parsed.command.type !== 'TryOutRecruit')
    return { kind: 'REFUSED', code: 'INVALID_COMMAND' };
  const settled = settleElapsedInterval(state, input.tick, input.foodFacts);
  if (!settled) return { kind: 'REFUSED', code: 'UNSUPPORTED_ACTION' };
  const priceQ = recruitTerms(candidate.identity.originId).tryoutQ;
  const paid = prepareRecruitTryout(
    settled,
    parsed.command,
    {
      walletId: wallet.walletId,
      location: { kind: 'AT', siteId: offer.site_id, areaId: offer.area_id },
      priceQ,
    },
    await readCarriedSupplyPurse(transaction, worldId, companyId, input.accountId),
  );
  if (!paid) return { kind: 'REFUSED', code: 'INSUFFICIENT_FUNDS' };

  const next = readCompanyCombatAggregateState({ ...state, economy: paid });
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
      // Who and how much. What the tryout showed is not written here.
      {
        type: 'RecruitTriedOut',
        commandId: request.commandId,
        characterId: offer.character_id,
        costQ: priceQ,
      },
    ].map((event) => ({ eventId: randomUUID(), revision, event })),
  });
  await transaction
    .insertInto('recruit_tryouts')
    .values({
      world_id: worldId,
      company_id: companyId,
      character_id: offer.character_id,
      command_id: request.commandId,
      amount_q: priceQ,
    })
    .execute();
  await transaction
    .updateTable('world_recruit_offers')
    .set({
      wallet: { ...wallet, cashQ: (BigInt(wallet.cashQ) + BigInt(priceQ)).toString() },
    })
    .where('world_id', '=', worldId)
    .where('offer_id', '=', offer.offer_id)
    .execute();
  return { kind: 'COMMITTED', response };
}
