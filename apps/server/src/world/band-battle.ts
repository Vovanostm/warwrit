import {
  bandGroundAt,
  bandHunt,
  campaignDay,
  PAINTED_ATLAS_REGION,
  readBand,
  type Band,
  type CompanyCombatAggregateState,
} from '@warwrit/game-core';
import { sql, type Transaction } from 'kysely';

import {
  isAvailableHuntHostile,
  readHuntWorldState,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import type { DatabaseSchema } from '../db/database.js';
import { readHuntAttempt } from '../encounters/hunt-attempt.js';
import { prepareHuntBattle, storeHuntBattle } from '../encounters/hunt-battle.js';
import { bandCountry, readWorldBand, saveWorldBand, type WorldBand } from './band-store.js';
import { readWorldLight, type WorldClockReading } from './clock.js';
import { MovementRejection, persistSystemStop, prepareSystemStop } from './continuous-movement.js';
import type { StoredPartyRoute } from './repository.js';
import { grantTruce, isPlayerOnline, readRoadStatus, recordBandBattle } from './road-status.js';

type Tx = Transaction<DatabaseSchema>;

/** The company fights in the band's own hunt row, and holds its only seat until it is over. */
const seatCompany = (transaction: Tx, worldId: string, band: Band, companyId: string | null) =>
  transaction
    .updateTable('contract_instances')
    .set({ owner_company_id: companyId, revision: sql<string>`revision + 1` })
    .where('world_id', '=', worldId)
    .where('instance_id', '=', bandHunt(band).instanceId)
    .execute();

/**
 * The band has reached the company. Stop it on the spot and start the battle there. Everything
 * is worked out first, so a company that cannot fight walks on as if nothing had happened.
 * The caller holds the locks of the account, the company, its route, the clock and the band.
 */
export async function startBandBattle(
  transaction: Tx,
  meeting: Pick<WorldBand, 'worldId' | 'band'> & {
    readonly company: {
      readonly accountId: string;
      readonly state: CompanyCombatAggregateState;
      readonly route: StoredPartyRoute | undefined;
    };
    readonly contactMs: string;
  },
  clock: WorldClockReading,
  now: Date,
): Promise<boolean> {
  const { worldId, band, company, contactMs } = meeting;
  const { accountId, state, route } = company;
  const { companyId } = state.economy.lifecycle;
  let stop: ReturnType<typeof prepareSystemStop>;
  try {
    stop = prepareSystemStop(state, route, contactMs, clock, PAINTED_ATLAS_REGION);
  } catch (error) {
    if (error instanceof MovementRejection || error instanceof RangeError) return false;
    throw error;
  }
  const { point } = stop.response;
  const location = stop.state.economy.lifecycle.parties[0]!.location;
  if (location.kind !== 'TERRAIN') return false;

  const profile = bandHunt(band, bandGroundAt(bandCountry, point));
  const row = await selectHuntWorldRow(transaction, worldId, profile);
  if (!row) return false;
  const world = readHuntWorldState(worldId, profile, row);
  const battle = prepareHuntBattle({
    worldId,
    profile,
    world,
    attempt: await readHuntAttempt(transaction, world),
    location,
    entrants: [{ accountId, state: stop.state }],
    atTick: stop.clock.tick,
  });
  if (!battle) return false;

  await persistSystemStop(transaction, stop, accountId, {
    kind: 'SYSTEM_BAND_CONTACT',
    instanceId: profile.instanceId,
    contactMs,
  });
  await seatCompany(transaction, worldId, band, companyId);
  const status = await readRoadStatus(transaction, worldId, companyId, true);
  const encounterId = await storeHuntBattle(transaction, battle, {
    admissionLight: readWorldLight(stop.clock).phase,
    now,
    absent: !isPlayerOnline(status, clock.nowMs),
  });
  await saveWorldBand(transaction, {
    worldId,
    band,
    activity: {
      state: 'BATTLE',
      sinceMs: stop.clock.nowMs,
      point,
      targetCompanyId: companyId,
      encounterId,
    },
  });
  await recordBandBattle(transaction, worldId, companyId, profile.instanceId, point);
  return true;
}

/** The band of this battle, locked before its hunt row. Nothing for any other battle. */
export const lockBattleBand = async (transaction: Tx, worldId: string, instanceId: string) => {
  const band = readBand(instanceId);
  return band && { band, live: await readWorldBand(transaction, worldId, band.bandId, true) };
};

/**
 * What the committed battle means for the road. A beaten band is gone until the next campaign
 * day. Otherwise it walks home with its wounds, and the company gets time to get away.
 */
export async function settleBandBattle(
  transaction: Tx,
  { band, live }: NonNullable<Awaited<ReturnType<typeof lockBattleBand>>>,
  battle: {
    readonly worldId: string;
    readonly encounterId: string;
    readonly companyId: string;
    readonly won: boolean;
  },
  clock: WorldClockReading,
): Promise<void> {
  const { worldId, encounterId, companyId, won } = battle;
  await seatCompany(transaction, worldId, band, null);

  const activity = live?.activity;
  // A band whose battle waited too long for its player has already moved on.
  if (activity?.state === 'BATTLE' && activity.encounterId === encounterId) {
    const profile = bandHunt(band);
    const row = await selectHuntWorldRow(transaction, worldId, profile);
    const survived =
      row !== undefined &&
      readHuntWorldState(worldId, profile, row).hostiles.some(isAvailableHuntHostile);
    await saveWorldBand(transaction, {
      worldId,
      band,
      activity:
        won || !survived
          ? {
              state: 'BEATEN',
              sinceMs: clock.nowMs,
              backOnDay: campaignDay(clock.tick) + 1,
            }
          : { state: 'RETURN', sinceMs: clock.nowMs, point: activity.point },
    });
  }
  // The time counts from the result, not from the last blow: only now can the company walk.
  await grantTruce(transaction, worldId, companyId, won ? 'WIN' : 'RETREAT', clock.nowMs, { won });
}
