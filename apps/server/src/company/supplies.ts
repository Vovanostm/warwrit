import {
  COMPANY_CATALOGUE,
  GEAR_GOOD_IDS,
  GEAR_SHOP_SITE,
  PHYSICAL_RULES,
  SUPPLY_SHOPS,
  campaignDay,
  liningOffers,
  marketPurseQ,
  materializeCompanyPhysicalState,
  repairUnitStock,
  settlementShelves,
  supplyPriceQ,
  supplySpendableCashQ,
  wagonTakesGear,
} from '@warwrit/game-core';
import type { Kysely, Selectable, Transaction } from 'kysely';
import type {
  CompanyCombatAggregateState,
  LocalPrices,
  MaterializedCompanyState,
  SettlementShelves,
  SettlementSupplies,
} from '@warwrit/game-core';
import type { DatabaseSchema } from '../db/database.js';
import type { GearOfferDto, LiningOfferDto, SupplyShopDto } from '@warwrit/protocol';
import { describeItem } from './holdings.js';
import { readGearShelf, readLastMarketTradeTick } from './market-trades.js';
import { lockCompanyAggregate } from './repository.js';
import { readWorldClock } from '../world/clock.js';
import { readLocalPrices } from '../contracts/company-record.js';
import { foulWellHerbalistRemoved, readFoulWellOutcome } from '../contracts/foul-well-state.js';

type StoredShelves = Pick<
  Selectable<DatabaseSchema['settlement_supplies']>,
  'rations' | 'herbalist_medical_units' | 'stocked_at_tick'
>;

/** The shelves of a settlement now. A shop that nobody opened yet has full ones. */
export const readShelves = (siteId: string, row: StoredShelves | undefined, worldTick: string) =>
  settlementShelves(
    siteId,
    row && {
      rations: row.rations,
      herbalistMedicalUnits: row.herbalist_medical_units,
      atTick: String(row.stocked_at_tick),
    },
    worldTick,
  );

/** The next delivery counts from this moment, so every trade writes both shelves and the tick. */
export const storedShelves = (shelves: SettlementShelves, worldTick: string) => ({
  rations: shelves.rations,
  herbalist_medical_units: shelves.herbalistMedicalUnits,
  stocked_at_tick: worldTick,
});

/**
 * The counter of a settlement, held until this transaction ends. A shop that nobody used yet has
 * no row: the locked world clock keeps others out until the first accepted trade writes one.
 */
export async function lockSettlementShop(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  siteId: string,
  worldTick: string,
): Promise<{ readonly shop: SettlementSupplies; readonly repairUnitsSold: number }> {
  const row = await transaction
    .selectFrom('settlement_supplies')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('site_id', '=', siteId)
    .forUpdate()
    .executeTakeFirst();
  const repairUnitsSold = row?.repair_units_sold ?? 0;
  const cashQ = row ? String(row.cash_q) : '0';
  return {
    repairUnitsSold,
    shop: {
      worldId,
      siteId,
      revision: row ? String(row.revision) : '0',
      ...readShelves(siteId, row, worldTick),
      repairUnits: repairUnitStock(siteId, repairUnitsSold, worldTick),
      chapelCashQ: row ? String(row.chapel_cash_q) : '0',
      cashQ:
        siteId === GEAR_SHOP_SITE
          ? marketPurseQ(cashQ, await readLastMarketTradeTick(transaction, worldId), worldTick)
          : cashQ,
    },
  };
}

/** Write the counter as an accepted trade leaves it. */
export async function saveSettlementShop(
  transaction: Transaction<DatabaseSchema>,
  shop: SettlementSupplies,
  repairUnitsSold: number,
  worldTick: string,
): Promise<void> {
  const counter = {
    revision: shop.revision,
    ...storedShelves(shop, worldTick),
    repair_units_sold: repairUnitsSold,
    chapel_cash_q: shop.chapelCashQ,
    cash_q: shop.cashQ,
  };
  await transaction
    .insertInto('settlement_supplies')
    .values({ world_id: shop.worldId, site_id: shop.siteId, ...counter })
    .onConflict((conflict) => conflict.columns(['world_id', 'site_id']).doUpdateSet(counter))
    .execute();
}

export async function readSupplyShop(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  siteId: string,
  companyId: string,
  accountId: string,
): Promise<SupplyShopDto | undefined> {
  if (!SUPPLY_SHOPS.includes(siteId)) return undefined;
  const row = await database
    .selectFrom('settlement_supplies')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('site_id', '=', siteId)
    .executeTakeFirst();
  return database.transaction().execute(async (transaction) => {
    const company = await lockCompanyAggregate(transaction, worldId, companyId);
    if (!company) return undefined;
    const clock = await readWorldClock(transaction, worldId);
    const shelves = readShelves(siteId, row, clock.tick);
    const outcome = await readFoulWellOutcome(transaction, worldId);
    const carriedPurse = await readCarriedSupplyPurse(transaction, worldId, companyId, accountId);
    const prices = await readLocalPrices(transaction, {
      worldId,
      companyId,
      siteId,
      today: campaignDay(clock.tick),
    });
    const root = materializeCompanyPhysicalState(company.economy);
    const stockRemoved = siteId === 'bereznyak' && foulWellHerbalistRemoved(outcome, clock.tick);
    return {
      siteId,
      revision: row ? String(row.revision) : '0',
      rations: shelves.rations,
      herbalistMedicalUnits: stockRemoved ? 0 : shelves.herbalistMedicalUnits,
      medicalUnitPriceQ: supplyPriceQ('MEDICAL_UNIT', siteId, prices),
      repairUnits: repairUnitStock(siteId, row?.repair_units_sold ?? 0, clock.tick),
      repairUnitPriceQ: supplyPriceQ('REPAIR_UNIT', siteId, prices),
      rationPriceQ: supplyPriceQ('RATION', siteId, prices),
      availableCashQ: supplySpendableCashQ(company.economy, siteId, carriedPurse),
      ...(siteId === GEAR_SHOP_SITE && {
        gear: await readGearOffers(transaction, root, clock.tick, prices),
        linings: readLiningOffers(root),
      }),
    };
  });
}

async function readGearOffers(
  transaction: Transaction<DatabaseSchema>,
  root: MaterializedCompanyState,
  worldTick: string,
  prices: LocalPrices,
): Promise<readonly GearOfferDto[]> {
  const { worldId } = root.lifecycle;
  const shelf = await readGearShelf(transaction, worldId, GEAR_GOOD_IDS, worldTick);
  return GEAR_GOOD_IDS.map((goodId) => {
    const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === goodId)!;
    const condition = definition.maxArmor ?? PHYSICAL_RULES.defaultConditionMaximum;
    return {
      goodId,
      priceQ: supplyPriceQ(goodId, GEAR_SHOP_SITE, prices),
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

const readLiningOffers = (root: MaterializedCompanyState): readonly LiningOfferDto[] =>
  liningOffers(root).map(({ liningId, priceQ, partId, needed, held, coats }) => ({
    liningId,
    priceQ,
    part: { definitionId: partId, needed, held },
    coats: coats.map(({ coat: { itemId }, lined }) => {
      if (typeof lined === 'string') return { itemId, refusal: lined };
      const { currentCondition, maximumCondition, burden, defense } = describeItem(lined);
      return {
        itemId,
        after: {
          currentCondition,
          maximumCondition,
          ...(burden !== undefined && { burden }),
          ...(defense !== undefined && { defense }),
        },
      };
    }),
  }));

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
