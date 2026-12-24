import {
  COMPANY_CATALOGUE,
  GEAR_GOOD_IDS,
  GEAR_SHOP_SITE,
  PHYSICAL_RULES,
  SUPPLY_SHOPS,
  SUPPLY_INITIAL_RATIONS,
  HERBALIST_INITIAL_MEDICAL_UNITS,
  materializeCompanyPhysicalState,
  repairUnitStock,
  supplyPriceQ,
  supplySpendableCashQ,
  wagonTakesGear,
} from '@warwrit/game-core';
import type { Kysely, Transaction } from 'kysely';
import type { CompanyCombatAggregateState } from '@warwrit/game-core';
import type { DatabaseSchema } from '../db/database.js';
import type { GearOfferDto, SupplyShopDto } from '@warwrit/protocol';
import { describeItem } from './holdings.js';
import { gearOnShelf, readMarketTrades } from './market-trades.js';
import { lockCompanyAggregate } from './repository.js';
import { readWorldClock } from '../world/clock.js';
import { readLocalPriceChange } from '../contracts/company-record.js';
import { foulWellHerbalistRemoved, readFoulWellOutcome } from '../contracts/foul-well-state.js';

export async function readSupplyShop(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  siteId: string,
  companyId: string,
  accountId: string,
): Promise<SupplyShopDto | undefined> {
  if (!SUPPLY_SHOPS.includes(siteId)) return undefined;
  await database
    .insertInto('settlement_supplies')
    .values({
      world_id: worldId,
      site_id: siteId,
      revision: '0',
      rations: SUPPLY_INITIAL_RATIONS,
      herbalist_medical_units: siteId === 'bereznyak' ? HERBALIST_INITIAL_MEDICAL_UNITS : 0,
      chapel_cash_q: '0',
      cash_q: '0',
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'site_id']).doNothing())
    .execute();
  const row = await database
    .selectFrom('settlement_supplies')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('site_id', '=', siteId)
    .executeTakeFirstOrThrow();
  return database.transaction().execute(async (transaction) => {
    const company = await lockCompanyAggregate(transaction, worldId, companyId);
    if (!company) return undefined;
    const clock = await readWorldClock(transaction, worldId);
    const outcome = await readFoulWellOutcome(transaction, worldId);
    const carriedPurse = await readCarriedSupplyPurse(transaction, worldId, companyId, accountId);
    const priceChange = await readLocalPriceChange(transaction, worldId, companyId, siteId);
    const stockRemoved = foulWellHerbalistRemoved(outcome, clock.tick);
    return {
      siteId,
      revision: String(row.revision),
      rations: row.rations,
      herbalistMedicalUnits: stockRemoved ? 0 : row.herbalist_medical_units,
      medicalUnitPriceQ: supplyPriceQ('MEDICAL_UNIT', priceChange),
      repairUnits: repairUnitStock(siteId, row.repair_units_sold, clock.tick),
      repairUnitPriceQ: supplyPriceQ('REPAIR_UNIT', priceChange),
      rationPriceQ: supplyPriceQ('RATION', priceChange),
      availableCashQ: supplySpendableCashQ(company.economy, siteId, carriedPurse),
      ...(siteId === GEAR_SHOP_SITE && {
        gear: await readGearOffers(transaction, company, clock.tick, priceChange),
      }),
    };
  });
}

async function readGearOffers(
  transaction: Transaction<DatabaseSchema>,
  company: CompanyCombatAggregateState,
  worldTick: string,
  priceChange: number,
): Promise<readonly GearOfferDto[]> {
  const root = materializeCompanyPhysicalState(company.economy);
  const shelf = gearOnShelf(
    await readMarketTrades(transaction, company.economy.lifecycle.worldId),
    worldTick,
  );
  return GEAR_GOOD_IDS.map((goodId) => {
    const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === goodId)!;
    const condition = definition.maxArmor ?? PHYSICAL_RULES.defaultConditionMaximum;
    return {
      goodId,
      priceQ: supplyPriceQ(goodId, priceChange),
      ...shelf[goodId],
      weightG: definition.weightG,
      fitsWagon: wagonTakesGear(root, goodId),
      item: {
        ...describeItem({
          definitionId: goodId,
          currentCondition: condition,
          maximumCondition: condition,
        }),
        itemId: `shelf:${goodId}`,
        quantity: 1,
        carrierCharacterId: null,
        equippedBy: null,
      },
    };
  });
}

export async function readCarriedSupplyPurse(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  accountId: string,
) {
  // The issued opening attests the one field purse that travels with this exact party.
  // Never use an arbitrary company wallet (e.g. a remote store) as carried money.
  const opening = await transaction
    .selectFrom('company_opening_options')
    .select('evidence')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .where('account_id', '=', accountId)
    .where('consumed_at', 'is not', null)
    .executeTakeFirst();
  return validatedCarriedPurse(opening?.evidence, worldId, companyId);
}

/** Relocate only the opening-attested company purse that still backs the local pool. */
export function locateCarriedCompanyPurse(
  state: CompanyCombatAggregateState,
  carriedPurse: { readonly walletId: string; readonly partyId: string } | undefined,
): CompanyCombatAggregateState {
  const { lifecycle, finance } = state.economy;
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  if (!carriedPurse || party?.location.kind !== 'AT' || carriedPurse.partyId !== party.partyId)
    return state;
  const location = party.location;
  const pool = finance.pools.find((entry) => entry.poolId === 'local');
  return {
    ...state,
    economy: {
      ...state.economy,
      finance: {
        ...finance,
        wallets: finance.wallets.map((wallet) =>
          wallet.walletId === carriedPurse.walletId &&
          wallet.walletId === pool?.walletId &&
          wallet.owner.kind === 'COMPANY' &&
          wallet.owner.id === lifecycle.companyId
            ? { ...wallet, location: { ...location } }
            : wallet,
        ),
      },
    },
  };
}

/** Living party members keep their own purse on them, so wages reach them wherever they stand. */
export function locateMemberPurses(
  state: CompanyCombatAggregateState,
): CompanyCombatAggregateState {
  const { lifecycle, finance } = state.economy;
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  if (party?.location.kind !== 'AT') return state;
  const location = party.location;
  const purses = new Set<string>();
  for (const { identity, presence } of lifecycle.characters) {
    if (
      presence.fieldPartyId !== party.partyId ||
      presence.availability === 'DEAD' ||
      presence.location.kind !== 'AT' ||
      presence.location.siteId !== location.siteId ||
      presence.location.areaId !== location.areaId
    )
      continue;
    const owned = finance.wallets.filter(
      (wallet) => wallet.owner.kind === 'CHARACTER' && wallet.owner.id === identity.characterId,
    );
    if (owned.length === 1) purses.add(owned[0]!.walletId);
  }
  return {
    ...state,
    economy: {
      ...state.economy,
      finance: {
        ...finance,
        wallets: finance.wallets.map((wallet) =>
          purses.has(wallet.walletId) ? { ...wallet, location: { ...location } } : wallet,
        ),
      },
    },
  };
}

function validatedCarriedPurse(value: unknown, worldId: string, companyId: string) {
  const evidence = value as
    | {
        readonly id?: string;
        readonly partyId?: string;
        readonly worldId?: string;
        readonly companyId?: string;
      }
    | undefined;
  if (!evidence) return undefined;
  if (evidence.worldId !== worldId) return undefined;
  if (evidence.companyId !== companyId) return undefined;
  return carriedPurseIdentity(evidence);
}

function carriedPurseIdentity(evidence: { readonly id?: string; readonly partyId?: string }) {
  if (typeof evidence.id !== 'string' || typeof evidence.partyId !== 'string') return undefined;
  return { walletId: `${evidence.id}:company-purse`, partyId: evidence.partyId };
}
