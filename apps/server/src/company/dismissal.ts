import {
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  canonicalJson,
  parseCompanyCommand,
  prepareCompanyEconomy,
} from '@warwrit/game-core';
import type {
  CompanyCommand,
  CompanyEconomyState,
  EconomyReceipt,
  FoodFulfillmentEvidence,
} from '@warwrit/game-core';
import { currentPayrollContext, observeLocalPayees } from './payroll-observation.js';
import { payrollEvidenceId, preparePayrollAccess, type PayrollScope } from './payroll-access.js';

type Dismissal =
  | { readonly kind: 'REJECTED'; readonly error: string }
  | {
      readonly kind: 'PREPARED';
      readonly next: CompanyEconomyState;
      /** The player's own order, for the receipt. */
      readonly command: CompanyCommand;
      readonly events: EconomyReceipt['events'];
      readonly paidQ: string;
    };

/** One draft of a whole parting: the pay so far, the gear back to the wagon, the free place. */
export function prepareDismissal(
  root: CompanyEconomyState,
  input: PayrollScope & {
    readonly accountId: string;
    readonly characterId: string;
    readonly foodFacts: readonly FoodFulfillmentEvidence[];
  },
): Dismissal {
  const { accountId, characterId, foodFacts, ...scope } = input;
  const reject = (error: string) => ({ kind: 'REJECTED', error }) as const;
  const observed = observeLocalPayees(root, { ...scope, foodFacts });
  if (observed.kind !== 'PREPARED') return reject('CONTACT_OR_ACCESS_REQUIRED');
  const { lifecycle } = observed.next;
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  const member = lifecycle.memberships.find(
    (entry) =>
      entry.companyId === scope.companyId &&
      entry.characterId === characterId &&
      entry.endedAt === null,
  );
  const wagon = observed.next.physical?.containers.find(
    (entry) =>
      entry.kind === 'PARTY_SUPPLY' &&
      entry.closed === null &&
      entry.carrier?.kind === 'PARTY' &&
      entry.carrier.id === party?.partyId,
  );
  if (!member || !wagon || !observed.context.contactIds.includes(characterId))
    return reject('CONTACT_OR_ACCESS_REQUIRED');
  if (
    observed.next.finance.maintenance.some(
      (mode) =>
        mode.kind === 'SAFE_SERVICE' &&
        mode.endedAt === null &&
        mode.beneficiaryIds.includes(characterId),
    )
  )
    return reject('INCOMPATIBLE_ACTIVITY');

  let next: CompanyEconomyState = observed.next;
  const events = [...observed.events];
  let paidQ = 0n;
  let command: CompanyCommand | undefined;
  /** Either order runs on the state that the one before it left. */
  const run = (actor: 'PLAYER' | 'SYSTEM', commandId: string, intent: object) => {
    const access = preparePayrollAccess(next, scope);
    if (access.kind !== 'PREPARED') return access.reason;
    const actorRef = { kind: actor, id: actor === 'PLAYER' ? accountId : 'company-dismissal' };
    const parsed = parseCompanyCommand({
      schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
      rulesetId: COMPANY_RULESET_ID,
      commandId,
      worldId: scope.worldId,
      companyId: scope.companyId,
      campaignTick: scope.atTick,
      actorRef,
      expectedRevision:
        actor === 'PLAYER' ? next.lifecycle.knowledge.revision : next.lifecycle.revision,
      ...(actor === 'SYSTEM' && { sourceEventId: commandId }),
      ...intent,
    });
    if (!parsed.ok) return parsed.error;
    const prepared = prepareCompanyEconomy(next, parsed.command, {
      ...currentPayrollContext(next, input, access.access, access.contactIds),
      principal: actorRef,
      ...(actor === 'SYSTEM' && {
        internalGrant: {
          commandId,
          sourceEventId: commandId,
          canonicalRequest: canonicalJson(parsed.command),
        },
      }),
    });
    if (prepared.kind !== 'PREPARED') return prepared.error;
    if (prepared.receipt.requirements.length > 0) return 'INCOMPATIBLE_ACTIVITY';
    next = prepared.next;
    command ??= parsed.command;
    events.push(...prepared.receipt.events);
    for (const { amountQ } of prepared.receipt.allocations) paidQ += BigInt(amountQ);
    return undefined;
  };

  const refusal =
    run('PLAYER', scope.commandId, {
      type: 'RequestDeparture',
      payload: {
        membershipId: member.membershipId,
        reason: 'DISMISSED',
        causeId: scope.commandId,
        acknowledgedQuoteRevision: next.lifecycle.knowledge.revision,
      },
    }) ??
    run('SYSTEM', payrollEvidenceId(scope, 'departure'), {
      type: 'ExecuteDeparture',
      payload: {
        membershipId: member.membershipId,
        intentId: next.finance.departures.find(
          (entry) => entry.membershipId === member.membershipId && entry.cancelledAt === null,
        )?.intentId,
        returnContainerId: wagon.containerId,
      },
    });
  // The core would leave gear that does not fit on the ground. Refuse instead of losing it.
  const places = observed.next.physical?.containers.length;
  if (refusal === undefined && next.physical?.containers.length !== places)
    return reject('CAPACITY');
  return refusal === undefined && command
    ? { kind: 'PREPARED', next, command, events, paidQ: paidQ.toString() }
    : reject(refusal ?? 'INVALID_COMMAND');
}
