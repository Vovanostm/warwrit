import { observeRoad } from './road-sightings.js';
import { readPaintedCartography } from './cartography.js';
import { PAINTED_GAME_WORLD_ID, fieldPartySize, stationarySite } from './map-context.js';
import {
  companyRenown,
  compareNavigationOverlays,
  CONTINUOUS_WORLD_REGION,
  FREE_MOVEMENT_V2_PROFILE,
  PAINTED_ATLAS_SITES,
  wildLairPlaceAt,
} from '@warwrit/game-core';
import { projectCompanyLifecycle, SEROE_PORECHYE } from '@warwrit/game-core';
import type { CompanyCombatAggregateState } from '@warwrit/game-core';
import type { CompanyGoalId, RenownName, WorldSurroundingsDto } from '@warwrit/protocol';
import type { FastifyInstance } from 'fastify';
import { sql, type Kysely, type Transaction } from 'kysely';

import { resolveSessionAccount } from '../auth/session.js';
import type { DatabaseSchema } from '../db/database.js';
import { findOwnedCompanyId, loadCompanyAggregate } from '../company/repository.js';
import { readLastGoals } from '../company/goals.js';
import { readCompanyRecords } from '../contracts/company-record.js';
import { isAvailableHuntHostile, readSiteHuntStates } from '../contracts/first-hunt-runtime.js';
import { readWorldClock, readWorldLight, type WorldClockReading } from './clock.js';

const MS_PER_TICK = '21600';
const PUBLIC_CONTINUOUS_MAP = {
  ...CONTINUOUS_WORLD_REGION,
  navigationOverlayOrder: [
    ...new Set(CONTINUOUS_WORLD_REGION.overlayShapes.map((shape) => shape.overlayId)),
  ].toSorted((a, b) =>
    compareNavigationOverlays(
      a,
      b,
      CONTINUOUS_WORLD_REGION.speedProfileId ?? FREE_MOVEMENT_V2_PROFILE,
    ),
  ),
};
const PUBLIC_MAP: WorldSurroundingsDto['map'] = {
  regionVersion: SEROE_PORECHYE.version,
  regionName: SEROE_PORECHYE.name,
  sites: SEROE_PORECHYE.sites.map((site) => ({
    siteId: site.siteId,
    name: site.name,
    kind: site.kind,
    q: site.coordinate.q,
    r: site.coordinate.r,
    danger: site.areas.some((area) => area.danger === 'DANGEROUS') ? 'DANGEROUS' : 'SAFE',
  })),
  edges: SEROE_PORECHYE.edges.map((edge) => ({
    edgeId: edge.edgeId,
    fromSiteId: edge.fromSiteId,
    toSiteId: edge.toSiteId,
    travelTicks: edge.provisionalTravelTicks,
    danger: edge.danger,
  })),
  walkBounds: SEROE_PORECHYE.walkBounds,
  terrainRows: SEROE_PORECHYE.terrainRows,
  blockedHexes: SEROE_PORECHYE.blockedHexes,
};
/** Places of the painted world that a company can enter: the authored five and the far lairs. */
const PAINTED_SITES: WorldSurroundingsDto['map']['sites'] = [
  ...PUBLIC_MAP.sites,
  ...PAINTED_ATLAS_SITES.filter(({ siteId }) => wildLairPlaceAt(siteId)).map((site) => ({
    siteId: site.siteId,
    // A map label may add the state of the place after a dot. A sentence needs the name alone.
    name: site.name.split(' · ')[0]!,
    kind: 'LANDMARK' as const,
    // Hexes belong to the old map. Here the marker of the known site gives the position.
    q: 0,
    r: 0,
    danger: 'DANGEROUS' as const,
  })),
];
const TICKS_PER_DAY = '1000';

/**
 * Observer-lawful surroundings: a stationary party sees other companies whose
 * stationary parties stand at the same site at the same moment. Travelling
 * parties see none; no last-known or hidden position is ever disclosed.
 */
export function registerWorldSurroundingsRoute(
  app: FastifyInstance,
  options: { readonly database: Kysely<DatabaseSchema>; readonly worldId: string },
): void {
  const { database, worldId } = options;
  app.get('/world/surroundings', async (request, reply) => {
    const accountId = await resolveSessionAccount(request, database);
    if (accountId === undefined) return reply.code(401).send({ error: 'authentication required' });
    const body = await database.transaction().execute(async (transaction) => {
      const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
      if (worldId === PAINTED_GAME_WORLD_ID && companyId === undefined) return null;
      const painted =
        worldId === PAINTED_GAME_WORLD_ID && companyId !== undefined
          ? await readPaintedCartography(transaction, worldId, accountId, companyId)
          : undefined;
      const clock = painted?.clock ?? (await readWorldClock(transaction, worldId));
      const observerSiteId = painted
        ? painted.observerSiteId
        : companyId === undefined
          ? null
          : stationarySite(
              (await loadCompanyAggregate(transaction, worldId, companyId))?.economy.lifecycle,
            );
      const observedCompanies = await readObservedCompanies(
        transaction,
        worldId,
        companyId,
        observerSiteId,
        (unreadableCompanyId, error) =>
          request.log.error(
            { err: error, companyId: unreadableCompanyId, event: 'company.snapshot.unreadable' },
            'Skipped an unreadable company at an observed place',
          ),
      );
      const observedHostiles = await readObservedHostiles(
        transaction,
        worldId,
        observerSiteId,
        clock,
      );
      const response: WorldSurroundingsDto = {
        schemaVersion: 1,
        serverTimeMs: clock.nowMs,
        campaign: { tick: clock.tick, msPerTick: MS_PER_TICK, ticksPerDay: TICKS_PER_DAY },
        light: readWorldLight(clock),
        map: painted
          ? {
              regionVersion: painted.cartography.mapEdition,
              regionName: SEROE_PORECHYE.name,
              sites: PAINTED_SITES.filter((site) =>
                painted.cartography.sites.some((known) => known.siteId === site.siteId),
              ),
              edges: [],
              cartography: painted.cartography,
            }
          : { ...PUBLIC_MAP, continuous: PUBLIC_CONTINUOUS_MAP },
        observerSiteId,
        observedCompanies,
        observedHostiles,
        ...(painted && (await observeRoad(transaction, worldId, painted))),
      };
      return response;
    });
    if (body === null) return reply.code(403).send({ error: 'company required' });
    reply.header('cache-control', 'no-store');
    return body;
  });
}

async function readObservedCompanies(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string | undefined,
  observerSiteId: string | null,
  onUnreadable: (companyId: string, error: TypeError) => void,
) {
  const observedCompanies: {
    readonly companyName: string;
    readonly renown: RenownName;
    readonly goalId?: CompanyGoalId;
    readonly siteId: string;
    readonly memberCount: number;
  }[] = [];
  if (observerSiteId !== null) {
    const others = await transaction
      .selectFrom('company_snapshots')
      .select('company_id')
      .where('world_id', '=', worldId)
      .where('company_id', '!=', companyId ?? '')
      .where(
        sql<boolean>`jsonb_path_exists(state,
          '$.economy.lifecycle.parties[*].location ? (@.kind == "AT" && @.siteId == $site)',
          jsonb_build_object('site', ${observerSiteId}::text))`,
      )
      .orderBy('company_id')
      .execute();
    const records = await readCompanyRecords(
      transaction,
      worldId,
      others.map(({ company_id }) => company_id),
    );
    const lastGoals = await readLastGoals(
      transaction,
      worldId,
      others.map(({ company_id }) => company_id),
    );
    for (const { company_id: otherId } of others) {
      let state: CompanyCombatAggregateState | undefined;
      try {
        state = await loadCompanyAggregate(transaction, worldId, otherId);
      } catch (error) {
        // Another company's unreadable save must not close this place to everyone.
        if (!(error instanceof TypeError)) throw error;
        onUnreadable(otherId, error);
      }
      if (state === undefined) continue;
      const party = state.economy.lifecycle.parties.find(
        (entry) => entry.location.kind === 'AT' && entry.location.siteId === observerSiteId,
      );
      if (party === undefined) continue;
      const memberCount = fieldPartySize(state.economy.lifecycle, party.partyId);
      if (!memberCount) continue;
      const view = projectCompanyLifecycle(state.economy.lifecycle, otherId);
      const lastGoal = lastGoals.get(otherId);
      observedCompanies.push({
        companyName: view?.companyPresentation?.name ?? 'Неизвестная компания',
        renown: companyRenown(records.get(otherId)!).current.name,
        ...(lastGoal && { goalId: lastGoal }),
        siteId: observerSiteId,
        memberCount,
      });
    }
  }
  return observedCompanies;
}

async function readObservedHostiles(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  observerSiteId: string | null,
  clock: WorldClockReading,
) {
  const observedHostiles: WorldSurroundingsDto['observedHostiles'][number][] = [];
  const night = readWorldLight(clock).phase === 'NIGHT';
  if (observerSiteId === null) return observedHostiles;
  // A night threat is seen only by a party standing there at night.
  const hunts = await readSiteHuntStates(
    transaction,
    worldId,
    observerSiteId,
    (hunt) => night || !hunt.nightOnly,
  );
  for (const hunt of hunts) {
    for (const hostile of hunt.hostiles) {
      if (!isAvailableHuntHostile(hostile)) continue;
      const health = hostile.currentPools['health'] ?? 0;
      observedHostiles.push({
        entityId: hostile.entityId,
        siteId: observerSiteId,
        weaponItemId: hostile.weaponItemId,
        wounded: health < (hostile.initialPools['health'] ?? health),
      });
    }
  }
  return observedHostiles;
}
