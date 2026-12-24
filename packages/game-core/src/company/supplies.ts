import { COMPANY_CATALOGUE, COMPANY_RULES } from './definitions.js';
import { reservedQ } from './economy-state.js';
import { requirePartyTransportCapacity } from './physical-items.js';
import { availableContainerG, validatePhysicalState } from './physical-state.js';
import { moneyQ, canonicalRevision, publicRevision } from './values.js';
import type { CompanyCommand } from './commands.js';
import type { CashMovement } from './economy-types.js';
import type { AtLocation } from './lifecycle-types.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import { PHYSICAL_RULES, type CompanyPhysicalState, type ItemInstance } from './physical-types.js';
import { GEAR_SHOP_SITE, gearPriceQ, isGearGoodId, type GearGoodId } from './gear-shop.js';
import { localPrices, type LocalPrices } from '../contracts/situations.js';
import { localPriceQ } from '../contracts/standing.js';

/** Every shelf is finite and gets new goods each campaign day, so no company can empty a town. */
export const SUPPLY_SHOPS = Object.freeze([
  'kamenny-brod',
  'bereznyak',
  'severny-dvor',
  'tikhaya-gat',
]);
export const SUPPLY_PRICE_Q = '4000000';
const RATION_SHELF = 300;
const RATIONS_PER_DAY = 60;
/** Dressings are gathered at Березняк and carried to the large market, where they cost more. */
const MEDICAL_UNIT_PRICES: Readonly<Record<string, string>> = {
  bereznyak: '5000000',
  [GEAR_SHOP_SITE]: '8000000',
};
const MEDICAL_UNIT_SHELF = 12;
const MEDICAL_UNITS_PER_DAY = 6;
export const REPAIR_UNIT_PRICE_Q = '2000000';
/** Two fighting companies bought sixteen kits a day and ran short; this is seven times as many. */
const REPAIR_UNIT_SHELF = 240;
const REPAIR_UNITS_PER_DAY = 120;

export interface SettlementShelves {
  readonly rations: number;
  readonly herbalistMedicalUnits: number;
}

/** What lies on the shelves now: what was left at the last trade and the deliveries since then. */
export function settlementShelves(
  siteId: string,
  left: (SettlementShelves & { readonly atTick: string }) | undefined,
  worldTick: string,
): SettlementShelves {
  const day = (tick: string) => Number(BigInt(tick) / BigInt(COMPANY_RULES.ticksPerDay));
  const days = left ? Math.max(0, day(worldTick) - day(left.atTick)) : 0;
  const filled = (rest: number | undefined, shelf: number, perDay: number) =>
    rest === undefined ? shelf : Math.max(rest, Math.min(shelf, rest + perDay * days));
  return {
    rations: filled(left?.rations, RATION_SHELF, RATIONS_PER_DAY),
    herbalistMedicalUnits: MEDICAL_UNIT_PRICES[siteId]
      ? filled(left?.herbalistMedicalUnits, MEDICAL_UNIT_SHELF, MEDICAL_UNITS_PER_DAY)
      : 0,
  };
}

/** A full shelf plus each day's new kits, less those sold; no other place trades them. */
export function repairUnitStock(siteId: string, sold: number, worldTick: string): number {
  if (siteId !== GEAR_SHOP_SITE) return 0;
  const made = REPAIR_UNITS_PER_DAY * Number(BigInt(worldTick) / BigInt(COMPANY_RULES.ticksPerDay));
  return Math.min(REPAIR_UNIT_SHELF, Math.max(0, REPAIR_UNIT_SHELF + made - sold));
}

/** One row per thing a settlement sells: where it is kept, its price and its ledger purpose. */
const SUPPLY_GOODS = {
  RATION: { unit: 'ration', stock: 'rations', priceQ: SUPPLY_PRICE_Q, purpose: 'FOOD' },
  MEDICAL_UNIT: {
    unit: 'medical-unit',
    stock: 'herbalistMedicalUnits',
    priceQ: MEDICAL_UNIT_PRICES['bereznyak']!,
    purpose: 'CARE',
  },
  REPAIR_UNIT: {
    unit: 'repair-unit',
    stock: 'repairUnits',
    priceQ: REPAIR_UNIT_PRICE_Q,
    purpose: 'REPAIR',
  },
} as const;
type SupplyGoodId = keyof typeof SUPPLY_GOODS | GearGoodId;

const USUAL_PRICES: LocalPrices = localPrices(0, []);

/** What one company pays for one unit. The shop's quote and the purchase both ask this. */
export const supplyPriceQ = (goodId: SupplyGoodId, siteId: string, prices = USUAL_PRICES) =>
  localPriceQ(
    isGearGoodId(goodId)
      ? gearPriceQ(goodId)
      : (goodId === 'MEDICAL_UNIT' && MEDICAL_UNIT_PRICES[siteId]) || SUPPLY_GOODS[goodId].priceQ,
    goodId === 'RATION' ? prices.rations : prices.goods,
  );

export interface SettlementSupplies {
  readonly worldId: string;
  readonly siteId: string;
  readonly revision: string;
  readonly rations: number;
  readonly herbalistMedicalUnits: number;
  readonly repairUnits: number;
  /** What is left of each weapon and armour. Only a purchase of gear needs it. */
  readonly gear?: Readonly<Partial<Record<GearGoodId, number>>>;
  readonly chapelCashQ: string;
  readonly cashQ: string;
}
export type SupplyPurchase =
  | {
      readonly kind: 'REJECTED';
      readonly code:
        | 'CONTACT_OR_ACCESS_REQUIRED'
        | 'STALE_REVISION'
        | 'INSUFFICIENT_FUNDS'
        | 'CAPACITY'
        | 'OUT_OF_STOCK'
        | 'INVALID_COMMAND';
    }
  | {
      readonly kind: 'PREPARED';
      readonly next: MaterializedCompanyState;
      readonly shop: SettlementSupplies;
      readonly costQ: string;
    };

type SupplyFunds = Pick<MaterializedCompanyState, 'lifecycle' | 'finance'>;
export type CarriedSupplyPurse = { readonly walletId: string; readonly partyId: string };

/** The company's money at this counter: a local wallet or the purse that travels with the party. */
export function findSupplyWallet(
  root: SupplyFunds,
  siteId: string,
  carriedPurse?: CarriedSupplyPurse,
) {
  const party = root.lifecycle.parties.length === 1 ? root.lifecycle.parties[0] : undefined;
  if (!party || party.location.kind !== 'AT' || party.location.siteId !== siteId) return undefined;
  const location = party.location;
  return root.finance.wallets.find(
    (entry) =>
      entry.owner.kind === 'COMPANY' &&
      entry.owner.id === root.lifecycle.companyId &&
      ((entry.location.siteId === siteId && entry.location.areaId === location.areaId) ||
        (entry.walletId === carriedPurse?.walletId && carriedPurse.partyId === party.partyId)),
  );
}

/** Pay from the local purse to somebody outside the company, as one new revision. */
export function spendLocalCash(
  root: MaterializedCompanyState,
  payment: {
    readonly walletId: string;
    readonly location: AtLocation;
    readonly costQ: bigint;
    readonly to: string;
    readonly purpose: CashMovement['purpose'];
    readonly movementId: string;
  },
): MaterializedCompanyState {
  const { walletId, location, costQ } = payment;
  return {
    ...root,
    lifecycle: {
      ...root.lifecycle,
      revision: canonicalRevision((BigInt(root.lifecycle.revision) + 1n).toString()),
      knowledge: {
        ...root.lifecycle.knowledge,
        revision: publicRevision((BigInt(root.lifecycle.knowledge.revision) + 1n).toString()),
      },
    },
    finance: {
      ...root.finance,
      wallets: root.finance.wallets.map((entry) =>
        entry.walletId === walletId
          ? { ...entry, location, cashQ: moneyQ((BigInt(entry.cashQ) - costQ).toString()) }
          : entry,
      ),
      movements: [
        ...root.finance.movements,
        {
          movementId: payment.movementId,
          from: walletId,
          to: payment.to,
          amountQ: moneyQ(costQ.toString()),
          purpose: payment.purpose,
          atTick: root.lifecycle.campaignTick,
        },
      ],
    },
  };
}

/**
 * Pay a stranger for a tryout before hiring. The candidate stays outside the company, so the
 * adapter credits the wallet and records who paid. Undefined when the purse here is too light.
 */
export function prepareRecruitTryout(
  root: MaterializedCompanyState,
  command: Extract<CompanyCommand, { type: 'TryOutRecruit' }>,
  candidate: { readonly walletId: string; readonly location: AtLocation; readonly priceQ: string },
  carriedPurse?: CarriedSupplyPurse,
): MaterializedCompanyState | undefined {
  const { siteId } = candidate.location;
  const wallet = findSupplyWallet(root, siteId, carriedPurse);
  if (
    !wallet ||
    BigInt(supplySpendableCashQ(root, siteId, carriedPurse)) < BigInt(candidate.priceQ)
  )
    return undefined;
  return spendLocalCash(root, {
    walletId: wallet.walletId,
    location: candidate.location,
    costQ: BigInt(candidate.priceQ),
    to: candidate.walletId,
    purpose: 'SIGNING',
    movementId: command.commandId,
  });
}

/** Same actual wallet and reservations as the exchange, for the owning player's quote. */
export function supplySpendableCashQ(
  root: SupplyFunds,
  siteId: string,
  carriedPurse?: CarriedSupplyPurse,
): string {
  const wallet = findSupplyWallet(root, siteId, carriedPurse);
  if (!wallet) return '0';
  const free = BigInt(wallet.cashQ) - reservedQ(root.finance, wallet.walletId);
  return (free > 0n ? free : 0n).toString();
}

/** Put one new thing into the party's wagon, or nothing when it or its bearers cannot take it. */
function loadWagon(
  root: MaterializedCompanyState,
  partyId: string,
  bought: Pick<ItemInstance, 'itemId' | 'definitionId' | 'quantity'> & {
    readonly sourceId: string;
  },
): CompanyPhysicalState | undefined {
  const { itemId, definitionId, quantity, sourceId } = bought;
  const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === definitionId)!;
  const container = root.physical.containers.find(
    (entry) =>
      entry.kind === 'PARTY_SUPPLY' &&
      entry.closed === null &&
      entry.carrier?.kind === 'PARTY' &&
      entry.carrier.id === partyId,
  );
  if (
    !container ||
    availableContainerG(root.physical, container.containerId) < quantity * definition.weightG
  )
    return undefined;
  const condition =
    definition.kind === 'consumable'
      ? 100
      : (definition.maxArmor ?? PHYSICAL_RULES.defaultConditionMaximum);
  const physical = {
    ...root.physical,
    items: [
      ...root.physical.items,
      {
        itemId,
        definitionId,
        owner: { kind: 'COMPANY' as const, id: root.lifecycle.companyId },
        containerId: container.containerId,
        quantity,
        currentCondition: condition,
        maximumCondition: condition,
        contentRevision: '1',
        provenance: { sourceId, parentItemId: null, ordinal: 0 },
        equipped: null,
        tombstone: null,
      },
    ],
  };
  try {
    requirePartyTransportCapacity(root, physical);
    validatePhysicalState({ lifecycle: root.lifecycle, physical });
  } catch {
    return undefined;
  }
  return physical;
}

/** Whether the party could drive away with one more of these, by the rule of the purchase. */
export function wagonTakesGear(root: MaterializedCompanyState, goodId: GearGoodId): boolean {
  const partyId = root.lifecycle.parties[0]?.partyId;
  const tried = { itemId: 'on-the-shelf', definitionId: goodId, quantity: 1, sourceId: 'shelf' };
  return partyId !== undefined && loadWagon(root, partyId, tried) !== undefined;
}

/** Both sides of one exchange. The adapter authenticates, settles elapsed time, locks and receipts it. */
export function prepareSupplyPurchase(
  root: MaterializedCompanyState,
  command: Extract<CompanyCommand, { type: 'BuySupplies' }>,
  shop: SettlementSupplies,
  carriedPurse?: { readonly walletId: string; readonly partyId: string },
  /** What this company pays here now, and the unit price that the player saw. */
  price: { readonly local?: LocalPrices; readonly quotedQ?: string | undefined } = {},
): SupplyPurchase {
  const { siteId, quantity, shopRevision } = command.payload;
  const goodId = command.payload.goodId ?? 'RATION';
  const isGear = isGearGoodId(goodId);
  const good = isGear ? { unit: goodId, purpose: 'SALE' as const } : SUPPLY_GOODS[goodId];
  const reject = (code: Extract<SupplyPurchase, { kind: 'REJECTED' }>['code']): SupplyPurchase => ({
    kind: 'REJECTED',
    code,
  });
  const party = partyAtShop(root, command, shop);
  if (!party) return reject('CONTACT_OR_ACCESS_REQUIRED');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > (isGear ? 1 : 100))
    return reject('INVALID_COMMAND');
  const unitPriceQ = supplyPriceQ(goodId, siteId, price.local);
  if (shopRevision !== shop.revision || (price.quotedQ ?? unitPriceQ) !== unitPriceQ)
    return reject('STALE_REVISION');
  const stock = 'stock' in good ? shop[good.stock] : (shop.gear?.[good.unit] ?? 0);
  if (!Number.isSafeInteger(stock) || stock < quantity) return reject('OUT_OF_STOCK');
  const location = party.location;
  const wallet = findSupplyWallet(root, siteId, carriedPurse);
  if (goodId === 'MEDICAL_UNIT' && !MEDICAL_UNIT_PRICES[siteId]) return reject('INVALID_COMMAND');
  if ((goodId === 'REPAIR_UNIT' || isGear) && siteId !== GEAR_SHOP_SITE)
    return reject('INVALID_COMMAND');
  const cost = BigInt(unitPriceQ) * BigInt(quantity);
  if (!wallet || BigInt(wallet.cashQ) - reservedQ(root.finance, wallet.walletId) < cost)
    return reject('INSUFFICIENT_FUNDS');
  if (root.physical.items.some((item) => item.itemId === command.commandId))
    return reject('INVALID_COMMAND');
  const seller = goodId === 'MEDICAL_UNIT' ? 'herbalist' : 'supplies';
  const physical = loadWagon(root, party.partyId, {
    itemId: command.commandId,
    definitionId: good.unit,
    quantity,
    sourceId: `${seller}:${shop.worldId}:${siteId}`,
  });
  if (!physical) return reject('CAPACITY');
  return {
    kind: 'PREPARED',
    costQ: cost.toString(),
    shop: {
      ...shop,
      revision: (BigInt(shop.revision) + 1n).toString(),
      ...('stock' in good
        ? { [good.stock]: stock - quantity }
        : { gear: { ...shop.gear, [good.unit]: stock - quantity } }),
      cashQ: (BigInt(shop.cashQ) + cost).toString(),
    },
    next: spendLocalCash(
      { ...root, physical },
      {
        walletId: wallet.walletId,
        location,
        costQ: cost,
        to: `supplies:${shop.worldId}:${siteId}`,
        purpose: good.purpose,
        movementId: command.commandId,
      },
    ),
  };
}

/** The party when it stands at this very counter and nobody of it is in a fight. */
export function partyAtShop(
  root: MaterializedCompanyState,
  command: Extract<CompanyCommand, { type: 'BuySupplies' | 'LineArmor' }>,
  shop: SettlementSupplies,
) {
  const { siteId } = command.payload;
  const party = root.lifecycle.parties.length === 1 ? root.lifecycle.parties[0] : undefined;
  if (
    command.companyId !== root.lifecycle.companyId ||
    command.worldId !== root.lifecycle.worldId ||
    command.worldId !== shop.worldId ||
    siteId !== shop.siteId ||
    !SUPPLY_SHOPS.includes(siteId) ||
    !party ||
    party.location.kind !== 'AT' ||
    party.location.siteId !== siteId ||
    root.lifecycle.company?.runStatus !== 'ACTIVE' ||
    root.lifecycle.characters.some((person) => person.presence.encounterBindingId !== null)
  )
    return undefined;
  return { ...party, location: party.location };
}
