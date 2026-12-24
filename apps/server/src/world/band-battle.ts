import {
  bandGroundAt,
  bandHunt,
  bandSentFrom,
  hasSent,
  huntProfile,
  lairInstanceId,
  PAINTED_ATLAS_REGION,
  readBand,
  readLair,
  type Band,
  type BattleState,
  type CompanyCombatAggregateState,
} from '@warwrit/game-core';
import { sql, type Transaction } from 'kysely';

import {
  isAvailableHuntHostile,
  readHuntWorldState,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import { grantHuntObjective } from '../contracts/cartography.js';
import { readLedGroup, settleEscortedPeople } from '../contracts/escorts.js';
import { readStandingLairs } from '../contracts/lairs.js';
import type { DatabaseSchema } from '../db/database.js';
import { readHuntAttempt } from '../encounters/hunt-attempt.js';
import { prepareHuntBattle, storeHuntBattle } from '../encounters/hunt-battle.js';
import {
  bandCountry,
  beaten,
  homeless,
  readWorldBand,
  saveWorldBand,
  sentHome,
  type WorldBand,
} from './band-store.js';
import { readWorldLight, type WorldClockReading } from './clock.js';
import { MovementRejection, persistSystemStop, prepareSystemStop } from './continuous-movement.js';
import type { StoredPartyRoute } from './repository.js';
import { recordRoadEvent } from './road-events.js';
import {
  grantTruce,
  isPlayerOnline,
  oweOnward,
  readRoadStatus,
  recordBandBattle,
} from './road-status.js';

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
  meeting: {
    /** Read under the lock of the band. */
    readonly live: WorldBand;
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
  const { live, company, contactMs } = meeting;
  const { worldId, band } = live;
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
  const led = await readLedGroup(transaction, worldId, companyId, stop.clock.tick);
  const battle = prepareHuntBattle({
    worldId,
    profile,
    world,
    attempt: await readHuntAttempt(transaction, world),
    location,
    entrants: [{ accountId, state: stop.state }],
    ...(led && { led }),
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
    ...live,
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

/** The lair that sent this band, unless it has been cleared since. */
export async function readLairBehind(transaction: Tx, worldId: string, band: Band) {
  if (!band.place) return undefined;
  const lairs = await readStandingLairs(transaction, worldId, [band.place]);
  return lairs.find((lair) => hasSent(lair, band));
}

/**
 * What the committed battle means for the road. A beaten band is gone, and the company learns
 * which lair it came from. Otherwise the band walks home with its wounds, and the company gets
 * time to get away. Without its player it will be led on.
 */
export async function settleBandBattle(
  transaction: Tx,
  { band, live }: NonNullable<Awaited<ReturnType<typeof lockBattleBand>>>,
  battle: {
    readonly worldId: string;
    readonly encounterId: string;
    readonly companyId: string;
    readonly companyRevision: string;
    readonly won: boolean;
    readonly units: BattleState['units'];
  },
  clock: WorldClockReading,
): Promise<void> {
  const { worldId, encounterId, companyId, companyRevision, won } = battle;
  await seatCompany(transaction, worldId, band, null);

  const activity = live?.activity;
  // A band whose battle waited too long for its player has already moved on.
  if (live && activity?.state === 'BATTLE' && activity.encounterId === encounterId) {
    const profile = bandHunt(band);
    const row = await selectHuntWorldRow(transaction, worldId, profile);
    const survived =
      row !== undefined &&
      readHuntWorldState(worldId, profile, row).hostiles.some(isAvailableHuntHostile);
    await saveWorldBand(
      transaction,
      won || !survived ? beaten(live, clock) : sentHome(live, activity.point, clock.nowMs),
    );
  }
  const lair = won ? await readLairBehind(transaction, worldId, band) : undefined;
  if (lair) {
    const profile = huntProfile(lairInstanceId(lair))!;
    await grantHuntObjective(transaction, worldId, companyId, profile, new Date());
  }
  // The time counts from the result, not from the last blow: only now can the company walk.
  const status = await grantTruce(transaction, worldId, companyId, {
    reason: won ? 'WIN' : 'RETREAT',
    fromMs: clock.nowMs,
    bandId: band.bandId,
    won,
  });
  const lostPeople = await settleEscortedPeople(transaction, { ...battle, atTick: clock.tick });
  if (isPlayerOnline(status, clock.nowMs)) return;
  await oweOnward(transaction, worldId, companyId, encounterId);
  await recordRoadEvent(
    transaction,
    { worldId, companyId, revision: companyRevision },
    {
      type: 'RoadBattleWithoutPlayer',
      encounterId,
      instanceId: bandHunt(band).instanceId,
      won,
      atTick: clock.tick,
      ...(lostPeople.length > 0 && { lostPeople }),
    },
  );
}

/** The band that this lair may have sent out, locked before the hunt row of the lair. */
export const lockSentBand = async (transaction: Tx, worldId: string, instanceId: string) => {
  const lair = readLair(instanceId);
  const bandId = lair && bandSentFrom(lair.place);
  const live = bandId && (await readWorldBand(transaction, worldId, bandId, true));
  return live && hasSent(lair, live.band) ? { lair, live } : undefined;
};

/** Once their lair has been cleared, its people leave the road. Survivors keep it. */
export async function settleLairBattle(
  transaction: Tx,
  { lair, live }: NonNullable<Awaited<ReturnType<typeof lockSentBand>>>,
  clock: WorldClockReading,
): Promise<void> {
  const standing = await readStandingLairs(transaction, live.worldId, [lair.place]);
  if (standing.some(({ birthDay }) => birthDay === lair.birthDay)) return;
  await saveWorldBand(transaction, homeless(live, clock));
}
