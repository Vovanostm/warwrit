import {
  huntProfile,
  PAINTED_ATLAS_REGION,
  PAINTED_ATLAS_SITES,
  readHeavyOrder,
  readLair,
  wildLairRoad,
  type HuntProfile,
} from '@warwrit/game-core';
import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import { PAINTED_GAME_WORLD_ID } from '../world/map-context.js';
import {
  cartographyIdentity,
  chartCoverage,
  knownSiteSnapshot,
  sightField,
} from '../world-lab/cartography-field.js';
import {
  grantCompanyMap,
  readCompanyMapGrants,
  registerCartographyMap,
} from '../world-lab/cartography-store.js';
import { readHuntAgreement } from './first-hunt-runtime.js';

export const emptyWatchFordMarkerSnapshot = () => {
  const contact = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'kamenny-brod');
  if (!contact) throw new TypeError('Empty-watch contact is missing from the painted atlas');
  return {
    siteId: 'quest.m1.empty-watch-record.old-ford',
    name: 'Старый брод у ив · примерное направление',
    icon: 'bridge',
    point: {
      xMicroFp: String(contact.anchorFp.xFp * 65_536),
      zMicroFp: String(contact.anchorFp.zFp * 65_536),
    },
  };
};

/** The testimony identifies an approximate area from its Kamenny Brod contact, not a route. */
export async function grantEmptyWatchOldFordMarker(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  grantedAt: Date,
): Promise<void> {
  if (worldId !== PAINTED_GAME_WORLD_ID) return;
  const identity = cartographyIdentity(worldId, companyId);
  const mapId = 'quest.empty-watch-record.old-ford';
  const edition = `${PAINTED_ATLAS_REGION.mapEdition}.marker-v1`;
  await registerCartographyMap(transaction, {
    mapId,
    edition,
    regionId: identity.regionId,
    gridEdition: identity.gridEdition,
    columns: sightField.columns,
    rows: sightField.rows,
    originXQ: String(sightField.origin.xFp * 65_536),
    originZQ: String(sightField.origin.zFp * 65_536),
    cellSizeFp: String(sightField.cellSizeFp),
    coverageSnapshot: new Uint8Array(Math.ceil((sightField.columns * sightField.rows) / 8)),
    siteSnapshot: [emptyWatchFordMarkerSnapshot()],
  });
  await grantCompanyMap(transaction, {
    worldId,
    companyId,
    sourceRef: 'quest.empty-watch-record.old-ford',
    mapId,
    edition,
    sourceKind: 'QUEST_MARKER',
    receiptId: null,
    grantedAt,
  });
}

/** Lairs of one place and heavy orders of one kind keep the marker of the first of them. */
const huntObjectiveSourceRef = ({ instanceId, profileId }: HuntProfile) =>
  `hunt.objective:${readLair(instanceId) || readHeavyOrder(instanceId) ? profileId : instanceId}`;

/** The accepting company learns the destination, with no current sight of it. To a far place
 *  the payer also shows the road, and only a strip along it: the rest stays in the fog. */
export async function grantHuntObjective(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  profile: HuntProfile,
  grantedAt: Date,
): Promise<void> {
  if (worldId !== PAINTED_GAME_WORLD_ID) return;
  const site = PAINTED_ATLAS_SITES.find(
    (entry) => entry.siteId === profile.objectiveLocation.siteId,
  );
  if (!site) throw new TypeError('Hunt objective is missing from the painted atlas');
  const identity = cartographyIdentity(worldId, companyId);
  const mapId = `hunt.objective.${profile.profileId}`;
  const lair = readLair(profile.instanceId);
  const road = lair && wildLairRoad(lair.place);
  const edition = `${PAINTED_ATLAS_REGION.mapEdition}.${road ? 'road' : 'marker'}-v1`;
  await registerCartographyMap(transaction, {
    mapId,
    edition,
    regionId: identity.regionId,
    gridEdition: identity.gridEdition,
    columns: sightField.columns,
    rows: sightField.rows,
    originXQ: String(sightField.origin.xFp * 65_536),
    originZQ: String(sightField.origin.zFp * 65_536),
    cellSizeFp: String(sightField.cellSizeFp),
    coverageSnapshot: chartCoverage(road ? [road] : []),
    siteSnapshot: [knownSiteSnapshot(site)],
  });
  await grantCompanyMap(transaction, {
    worldId,
    companyId,
    sourceRef: huntObjectiveSourceRef(profile),
    mapId,
    edition,
    sourceKind: 'QUEST_MARKER',
    receiptId: null,
    grantedAt,
  });
}

/** Existing saves acquire the same knowledge from their accepted, server-owned terms. */
export async function grantAcceptedHuntObjectives(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  grantedAt: Date,
): Promise<void> {
  const contracts = await transaction
    .selectFrom('contract_instances')
    .select(['instance_id', 'profile_id', 'terms'])
    .where('world_id', '=', worldId)
    .where((expression) =>
      expression.or([
        expression('owner_company_id', '=', companyId),
        expression('helper_company_id', '=', companyId),
      ]),
    )
    .execute();
  const grants = await readCompanyMapGrants(transaction, worldId, companyId);
  for (const contract of contracts) {
    const profile = huntProfile(contract.instance_id);
    if (
      profile?.profileId !== contract.profile_id ||
      profile.roaming ||
      grants.some((grant) => grant.sourceRef === huntObjectiveSourceRef(profile))
    )
      continue;
    if (readHuntAgreement(profile, contract.terms))
      await grantHuntObjective(transaction, worldId, companyId, profile, grantedAt);
  }
}
