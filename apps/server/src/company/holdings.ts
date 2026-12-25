import {
  COMPANY_CATALOGUE,
  COMPANY_RULES,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  PHYSICAL_RULES,
  combatAttackDamage,
  combatRules,
  itemBurden,
  itemDefense,
  itemWeaponNumbers,
  remainingRecoveryTicks,
  unitWeapon,
} from '@warwrit/game-core';
import type { CompanyCombatAggregateState, ItemInstance } from '@warwrit/game-core';
import type { CompanyHoldingsDto } from '@warwrit/protocol';
import { projectPayroll } from './payroll-view.js';
import { itemTransferOptions, repairOptions } from './item-transfer.js';
import { companyCareOptions } from './care.js';
import { assignmentFunding } from './assignment-funding.js';
import { recoveryFoodForecast } from './recovery-forecast.js';

const ordinaryWeaponRules = combatRules(M1_DOMAIN_BRIDGE_V7_RULESET_ID);

function ordinaryAttack(unit: Parameters<typeof unitWeapon>[1]) {
  const weapon = unitWeapon(ordinaryWeaponRules, unit);
  const minimumDamage = Math.max(1, weapon.baseDamage - weapon.damageVariance);
  const maximumDamage = weapon.baseDamage + weapon.damageVariance;
  const againstArmorMinimum = combatAttackDamage(minimumDamage, 40, weapon);
  const againstArmorMaximum = combatAttackDamage(maximumDamage, 40, weapon);
  return {
    minimumRange: weapon.minimumRange,
    maximumRange: weapon.maximumRange,
    actionPointCost: weapon.actionPointCost,
    staminaCost: weapon.staminaCost,
    minimumDamage,
    maximumDamage,
    accuracyModifier: weapon.accuracyModifier,
    defenseModifier: weapon.defenseModifier,
    ...(weapon.ignoresShieldGuard ? { ignoresShieldGuard: true as const } : {}),
    actionPointsPerActivation: ordinaryWeaponRules.actionPointsPerActivation,
    againstArmor: {
      armor: 40,
      minimumHealthDamage: againstArmorMinimum.healthDamage,
      maximumHealthDamage: againstArmorMaximum.healthDamage,
      minimumArmorDamage: againstArmorMinimum.armorDamage,
      maximumArmorDamage: againstArmorMaximum.armorDamage,
    },
  };
}

/** What a thing is and does, whoever holds it. */
export function describeItem(
  item: Pick<
    ItemInstance,
    'definitionId' | 'named' | 'lining' | 'currentCondition' | 'maximumCondition'
  >,
) {
  const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === item.definitionId);
  const numbers = itemWeaponNumbers(item);
  const burden = itemBurden(item);
  const defense = itemDefense(item);
  const attack =
    definition?.kind === 'weapon' &&
    definition.slot === 'MAIN_HAND' &&
    definition.weaponProfile !== undefined
      ? ordinaryAttack({
          weaponId: definition.weaponProfile,
          ...(numbers ? { weapon: numbers } : {}),
        })
      : undefined;
  return {
    definitionId: item.definitionId,
    ...(item.named ? { nameId: item.named.nameId } : {}),
    ...(item.lining ? { liningId: item.lining } : {}),
    ...(definition?.tier ? { tier: definition.tier } : {}),
    ...(burden > 0 ? { burden } : {}),
    ...(defense > 0 ? { defense } : {}),
    currentCondition: item.currentCondition,
    maximumCondition: item.maximumCondition,
    slot: definition?.slot ?? null,
    ...(definition?.requiresOffHand ? { requiresOffHand: definition.requiresOffHand } : {}),
    ...(definition?.hands !== undefined ? { hands: definition.hands } : {}),
    ...(attack ? { ordinaryAttack: attack } : {}),
  };
}

/** Longest unfed stretch that is still open for someone in the party. */
function hungryTicksOf(state: CompanyCombatAggregateState, characterIds: readonly string[]) {
  const meals = state.economy.physical?.food ?? [];
  return Math.max(
    0,
    ...characterIds.map((characterId) => {
      const membership = state.economy.lifecycle.memberships.find(
        (entry) => entry.characterId === characterId && entry.endedAt === null,
      );
      let end = BigInt(state.economy.lifecycle.campaignTick);
      let hungry = 0n;
      for (const meal of meals
        .filter((entry) => entry.membershipId === membership?.membershipId)
        .toReversed()) {
        const uncovered = BigInt(meal.uncoveredTickUnits ?? '0');
        if (BigInt(meal.toTick) !== end || uncovered === 0n) break;
        hungry += uncovered;
        end = BigInt(meal.fromTick);
        if (uncovered < BigInt(meal.toTick) - end) break;
      }
      return Number(hungry);
    }),
  );
}

/** Owner-private read model of money, carried items and bodily state; never sent to other accounts. */
export function projectCompanyHoldings(
  state: CompanyCombatAggregateState,
  companyId: string,
  memberIds: readonly string[],
  care: NonNullable<CompanyHoldingsDto['care']> = companyCareOptions(state),
): CompanyHoldingsDto {
  const characterIds = new Set<string>(memberIds);
  const ownedByCompany = (owner: { readonly kind: string; readonly id: string }) =>
    (owner.kind === 'COMPANY' && owner.id === companyId) ||
    (owner.kind === 'CHARACTER' && characterIds.has(owner.id));

  const wallets = state.economy.finance.wallets
    .filter((wallet) => ownedByCompany(wallet.owner))
    .map((wallet) => ({
      walletId: wallet.walletId,
      siteId: wallet.location.siteId,
      ownerCharacterId: wallet.owner.kind === 'CHARACTER' ? wallet.owner.id : null,
      cashQ: String(wallet.cashQ),
    }));
  const cashQ = wallets
    .filter((wallet) => wallet.ownerCharacterId === null)
    .reduce((sum, wallet) => sum + BigInt(wallet.cashQ), 0n)
    .toString();

  const physical = state.economy.physical;
  const payroll = projectPayroll(state.economy, companyId);
  if (!payroll) throw new Error('Company payroll observation unavailable');
  const party = state.economy.lifecycle.parties[0];
  const containers = new Map(
    (physical?.containers ?? []).map((container) => [container.containerId, container]),
  );
  const accessible = itemTransferOptions(state);
  const repairs = repairOptions(state, accessible);
  const items = (physical?.items ?? [])
    .filter((item) => item.tombstone === null && ownedByCompany(item.owner))
    .map((item) => {
      const container = item.containerId === null ? undefined : containers.get(item.containerId);
      const repair = repairs?.targets.get(item.itemId);
      return {
        ...describeItem(item),
        itemId: item.itemId,
        quantity: item.quantity,
        ...(repair && { repairTo: repair.repairTo(1) }),
        ...(repair &&
          repair.kits > 1 && {
            repairAll: { kits: repair.kits, repairTo: repair.repairTo(repair.kits) },
          }),
        carrierCharacterId: container?.carrier?.kind === 'CHARACTER' ? container.carrier.id : null,
        inPartySupply:
          container?.kind === 'PARTY_SUPPLY' &&
          container.closed === null &&
          container.carrier?.kind === 'PARTY' &&
          container.carrier.id === party?.partyId,
        equippedBy: item.equipped?.characterId ?? null,
      };
    });

  // Deaths the company witnessed in its own resolved encounters; lifecycle knowledge is only
  // refreshed by later observations, so the roster would otherwise show the fallen as present.
  const fallen = new Set(
    state.encounter.completed.flatMap((record) =>
      record.dispositions
        .filter((disposition) => disposition.status === 'DEAD')
        .map((disposition) => disposition.characterId as string),
    ),
  );
  const site = party?.location;
  const knownPeople = new Map(
    state.economy.lifecycle.knowledge.characters.map(
      (person) => [person.identity.characterId as string, person] as const,
    ),
  );
  const locallyObserved = (characterId: string) => {
    const presence = knownPeople.get(characterId)?.presence;
    return (
      site?.kind === 'AT' &&
      presence?.location.kind === 'AT' &&
      presence.fieldPartyId === party?.partyId &&
      presence.location.siteId === site.siteId &&
      presence.location.areaId === site.areaId &&
      presence.availability === 'AVAILABLE' &&
      presence.encounterBindingId === null
    );
  };
  const allHere = memberIds.every(
    (id) =>
      fallen.has(id) ||
      knownPeople.get(id)?.presence.availability === 'DEAD' ||
      locallyObserved(id),
  );
  const people = [...characterIds].map((characterId) => {
    const vitals = physical?.knowledge.vitalSnapshots.find(
      (entry) => entry.characterId === characterId,
    );
    const known = knownPeople.get(characterId);
    const knownAssignment = known?.presence.assignment;
    const knownLocalAvailability =
      !fallen.has(characterId) &&
      known?.presence.availability === 'AVAILABLE' &&
      known.presence.encounterBindingId === null &&
      known.presence.fieldPartyId !== null &&
      known.presence.location.kind === 'AT';
    const knownLocation = known?.presence.location;
    const funding =
      knownLocalAvailability && knownLocation?.kind === 'AT'
        ? assignmentFunding(state, companyId, characterId, knownLocation)
        : undefined;
    const recoveryAssignment: 'FIELD' | 'RECOVERY' | 'OTHER' =
      knownAssignment === 'FIELD' || knownAssignment === 'RECOVERY' ? knownAssignment : 'OTHER';
    const conditions = (physical?.knowledge.conditionSnapshots ?? []).filter(
      (condition) => condition.characterId === characterId && condition.resolvedAt === null,
    );
    const remaining =
      vitals &&
      recoveryAssignment !== 'OTHER' &&
      locallyObserved(characterId) &&
      !state.encounter.active &&
      !fallen.has(characterId)
        ? remainingRecoveryTicks(vitals, conditions)
        : undefined;
    const restTicks = Number(remaining ?? 0n);
    const forecast = Number.isSafeInteger(restTicks) && restTicks > 0;
    const food =
      forecast && allHere && funding?.local ? recoveryFoodForecast(state, restTicks) : undefined;
    return {
      characterId,
      fallen: fallen.has(characterId),
      currentHealth: fallen.has(characterId) ? 0 : (vitals?.currentHealth ?? null),
      maximumHealth: vitals?.maximumHealth ?? null,
      currentStamina: vitals?.currentStamina ?? null,
      maximumStamina: vitals?.maximumStamina ?? null,
      currentMorale: vitals?.morale ?? null,
      maximumMorale: vitals?.morale === undefined ? null : PHYSICAL_RULES.maximumMorale,
      conditions: conditions.map((condition) => condition.definitionId),
      recovery: {
        assignment: recoveryAssignment,
        canRest: funding?.local === true && knownAssignment === 'FIELD',
        canReturnToField: funding?.local === true && knownAssignment === 'RECOVERY',
        ...(forecast ? { forecast: { ticks: restTicks, ...(food && { food }) } } : {}),
        ...(funding &&
        !funding.local &&
        recoveryAssignment !== 'OTHER' &&
        wallets.some((wallet) => wallet.walletId === funding.walletId)
          ? { requiredWalletSiteId: funding.walletSiteId }
          : {}),
      },
    };
  });

  const fieldCamp = state.economy.finance.maintenance.some(
    (mode) => mode.kind === 'FIELD_CAMP' && mode.endedAt === null,
  );
  const partyMembers = state.economy.lifecycle.characters.filter(
    (person) =>
      person.presence.fieldPartyId === party?.partyId && person.presence.availability !== 'DEAD',
  );
  const partyCarriers = new Set(
    partyMembers.map((person) => `CHARACTER:${person.identity.characterId}`),
  );
  if (party) partyCarriers.add(`PARTY:${party.partyId}`);
  const carriedContainers = new Set(
    (physical?.containers ?? [])
      .filter(
        (container) =>
          container.closed === null &&
          container.carrier !== null &&
          partyCarriers.has(`${container.carrier.kind}:${container.carrier.id}`),
      )
      .map((container) => container.containerId),
  );
  const rations = (physical?.items ?? [])
    .filter((item) => carriedContainers.has(item.containerId ?? ''))
    .filter(
      (item) =>
        item.tombstone === null &&
        item.definitionId === 'ration' &&
        item.owner.kind === 'COMPANY' &&
        item.owner.id === companyId,
    )
    .reduce((sum, item) => sum + item.quantity, 0);
  // Food already opened for today's partial interval still feeds the person.
  const dayTicks = Number(COMPANY_RULES.ticksPerDay);
  const openedFood = partyMembers.reduce((sum, person) => {
    const membership = state.economy.lifecycle.memberships.find(
      (entry) => entry.characterId === person.identity.characterId && entry.endedAt === null,
    );
    const usedTicks = Number(
      physical?.foodCarry.find((entry) => entry.membershipId === membership?.membershipId)
        ?.tickUnits ?? '0',
    );
    return sum + (usedTicks > 0 ? (dayTicks - usedTicks) / dayTicks : 0);
  }, 0);
  const hungryTicks = hungryTicksOf(
    state,
    partyMembers.map((person) => person.identity.characterId),
  );
  const supplies = {
    ...(hungryTicks > 0 && { hungryDays: hungryTicks / dayTicks }),
    rations,
    people: partyMembers.length,
    days: partyMembers.length ? (rations + openedFood) / partyMembers.length : 0,
  };
  const destinationIds = new Set(
    accessible?.destinations.map((container) => container.containerId) ?? [],
  );
  return {
    care,
    ...(accessible
      ? {
          transfer: {
            containers: accessible.containers.map((container) => ({
              containerId: container.containerId,
              kind: container.kind,
              carrierCharacterId:
                container.carrier?.kind === 'CHARACTER' ? container.carrier.id : null,
              canReceive: destinationIds.has(container.containerId),
            })),
            items: accessible.items.map((item) => ({
              itemId: item.itemId,
              containerId: item.containerId!,
              quantity: item.quantity,
            })),
          },
        }
      : {}),
    cashQ,
    wallets,
    items,
    people,
    fieldCamp,
    wagesOwedQ: payroll.owedQ,
    wagesDueQ: payroll.dueQ,
    payroll,
    supplies,
  };
}
