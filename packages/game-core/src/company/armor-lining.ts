import { reservedQ } from './economy-state.js';
import { GEAR_SHOP_SITE } from './gear-shop.js';
import { companyMember, sameLocation } from './lifecycle-state.js';
import { LININGS, LINING_IDS, isBodyArmor } from './linings.js';
import { itemBurden, itemMaximumArmor } from './named-items.js';
import { consumePhysicalQuantity, knownItemMutation } from './physical-items.js';
import { replaceItem } from './physical-state.js';
import { findSupplyWallet, partyAtShop, spendLocalCash } from './supplies.js';
import type { CompanyCommand } from './commands.js';
import type { LiningId } from './linings.js';
import type { ItemInstance } from './physical-types.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import type { CarriedSupplyPurse, SettlementSupplies } from './supplies.js';

const CROWN_Q = 1_000_000n;

/** Why a lining and a coat do not go together, whatever the company can pay. */
export type LiningRefusal = 'SAME_LINING' | 'NO_BURDEN';

export interface LiningOffer {
  readonly liningId: LiningId;
  readonly priceQ: string;
  readonly partId: string;
  readonly needed: number;
  readonly held: number;
  /** Every coat the master can take now, as it is and as it would come back. */
  readonly coats: readonly {
    readonly coat: ItemInstance;
    readonly lined: ItemInstance | LiningRefusal;
  }[];
}

export type ArmorLining =
  | {
      readonly kind: 'REJECTED';
      readonly code:
        | 'CONTACT_OR_ACCESS_REQUIRED'
        | 'STALE_REVISION'
        | 'INSUFFICIENT_ITEMS'
        | 'INSUFFICIENT_FUNDS'
        | 'UNSUPPORTED_ACTION'
        | 'INVALID_COMMAND';
    }
  | {
      readonly kind: 'PREPARED';
      readonly next: MaterializedCompanyState;
      readonly shop: SettlementSupplies;
      readonly lined: ItemInstance;
      readonly costQ: string;
    };

/** What the company owns in the wagon or on its fighters who are here with the party. */
function itemsAtHand({ lifecycle, physical }: MaterializedCompanyState): readonly ItemInstance[] {
  const party = lifecycle.parties.length === 1 ? lifecycle.parties[0] : undefined;
  if (!party) return [];
  const here = new Set<string>(
    lifecycle.characters
      .filter(
        ({ identity, presence }) =>
          companyMember(lifecycle, identity.characterId) &&
          presence.fieldPartyId === party.partyId &&
          presence.availability === 'AVAILABLE' &&
          presence.encounterBindingId === null &&
          sameLocation(presence.location, party.location),
      )
      .map(({ identity }) => identity.characterId),
  );
  const carried = new Set<string | null>(
    physical.containers
      .filter(
        ({ closed, carrier }) =>
          closed === null &&
          (carrier?.kind === 'PARTY'
            ? carrier.id === party.partyId
            : carrier?.kind === 'CHARACTER' && here.has(carrier.id)),
      )
      .map(({ containerId }) => containerId),
  );
  return physical.items.filter(
    ({ tombstone, owner, containerId }) =>
      tombstone === null &&
      owner.kind === 'COMPANY' &&
      owner.id === lifecycle.companyId &&
      carried.has(containerId),
  );
}

/** Parts lie one by one or in a stack, so only their sum matters. */
const sumOf = (parts: readonly ItemInstance[]) =>
  parts.reduce((sum, { quantity }) => sum + quantity, 0);
const partsFor = (items: readonly ItemInstance[], liningId: LiningId) =>
  items.filter(({ definitionId }) => definitionId === LININGS[liningId].partId);

const isCoat = (item: ItemInstance) =>
  isBodyArmor(item.definitionId) && item.maximumCondition === itemMaximumArmor(item);

/** The same coat with a new lining. The old one is lost, the wear stays. */
function lineCoat(coat: ItemInstance, liningId: LiningId): ItemInstance | LiningRefusal {
  const { lining, ...bare } = coat;
  if (lining === liningId) return 'SAME_LINING';
  const { armor, defense } = LININGS[liningId];
  // A lining that only makes a coat lighter gives nothing to one that weighs on nobody.
  if (!armor && !defense && itemBurden(bare) === 0) return 'NO_BURDEN';
  const lined = { ...bare, lining: liningId };
  const maximumCondition = itemMaximumArmor(lined)!;
  return {
    ...lined,
    maximumCondition,
    currentCondition: Math.max(0, coat.currentCondition + maximumCondition - coat.maximumCondition),
  };
}

const liningPriceQ = (liningId: LiningId) =>
  (BigInt(LININGS[liningId].crowns) * CROWN_Q).toString();

/** What the master would do for this company now. The order asks the same questions again. */
export function liningOffers(root: MaterializedCompanyState): readonly LiningOffer[] {
  const items = itemsAtHand(root);
  const coats = items.filter(isCoat);
  return LINING_IDS.map((liningId) => ({
    liningId,
    priceQ: liningPriceQ(liningId),
    partId: LININGS[liningId].partId,
    needed: LININGS[liningId].parts,
    held: sumOf(partsFor(items, liningId)),
    coats: coats.map((coat) => ({ coat, lined: lineCoat(coat, liningId) })),
  }));
}

/** Parts and money for one lined coat. The adapter authenticates, settles time, locks and receipts it. */
export function prepareArmorLining(
  root: MaterializedCompanyState,
  command: Extract<CompanyCommand, { type: 'LineArmor' }>,
  shop: SettlementSupplies,
  carriedPurse?: CarriedSupplyPurse,
): ArmorLining {
  const { commandId } = command;
  const { itemId, liningId, siteId, shopRevision } = command.payload;
  const reject = (code: Extract<ArmorLining, { kind: 'REJECTED' }>['code']): ArmorLining => ({
    kind: 'REJECTED',
    code,
  });
  const party = partyAtShop(root, command, shop);
  if (!party || siteId !== GEAR_SHOP_SITE) return reject('CONTACT_OR_ACCESS_REQUIRED');
  if (root.finance.movements.some(({ movementId }) => movementId === commandId))
    return reject('INVALID_COMMAND');
  if (shopRevision !== shop.revision) return reject('STALE_REVISION');
  const items = itemsAtHand(root);
  const coat = items.find((item) => item.itemId === itemId && isCoat(item));
  if (!coat) return reject('CONTACT_OR_ACCESS_REQUIRED');
  const lined = lineCoat(coat, liningId);
  if (typeof lined === 'string') return reject('UNSUPPORTED_ACTION');
  const parts = partsFor(items, liningId);
  let needed = LININGS[liningId].parts;
  if (sumOf(parts) < needed) return reject('INSUFFICIENT_ITEMS');
  const wallet = findSupplyWallet(root, siteId, carriedPurse);
  const cost = BigInt(liningPriceQ(liningId));
  if (!wallet || BigInt(wallet.cashQ) - reservedQ(root.finance, wallet.walletId) < cost)
    return reject('INSUFFICIENT_FUNDS');

  let physical = replaceItem(root.physical, lined);
  const touched = [itemId];
  for (const part of parts) {
    const take = Math.min(needed, part.quantity);
    if (take === 0) break;
    physical = consumePhysicalQuantity(
      physical,
      part.itemId,
      take,
      commandId,
      'LINING_MATERIAL',
      root.lifecycle.campaignTick,
    );
    touched.push(part.itemId);
    needed -= take;
  }
  return {
    kind: 'PREPARED',
    lined,
    costQ: cost.toString(),
    shop: {
      ...shop,
      revision: (BigInt(shop.revision) + 1n).toString(),
      cashQ: (BigInt(shop.cashQ) + cost).toString(),
    },
    next: spendLocalCash(
      { ...root, physical: knownItemMutation(physical, touched, []) },
      {
        walletId: wallet.walletId,
        location: party.location,
        costQ: cost,
        to: `supplies:${shop.worldId}:${siteId}`,
        purpose: 'SALE',
        movementId: commandId,
      },
    ),
  };
}
