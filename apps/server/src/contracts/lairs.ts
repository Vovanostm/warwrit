import type { HuntLairDto } from '@warwrit/protocol';
import {
  campaignDay,
  foeKind,
  huntProfile,
  LAIR_PLACE_IDS,
  lairAdvice,
  lairBounties,
  lairCount,
  lairGrows,
  lairInstanceId,
  lairOnDay,
  lairPlacesDue,
  lairProfileId,
  lairRaidDay,
  lairRobs,
  readLair,
  successfulRaids,
  WILD_LAIR_PLACE_IDS,
  wildLairCount,
  type BandId,
  type HuntProfile,
  type Lair,
  type LairPlaceId,
} from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import { PAINTED_GAME_WORLD_ID } from '../world/map-context.js';
import { ensureHuntGenesisInTransaction, isAvailableHuntHostile } from './first-hunt-runtime.js';
import type { FirstHuntHostileState } from './first-hunt-state.js';

/** A company stays active for three real days after its last saved change. */
const ACTIVE_COMPANY_MS = 3 * 24 * 60 * 60 * 1_000;

const RIVAL_BOUNTIES = LAIR_PLACE_IDS.flatMap(lairBounties);
const VILLAGE_PLACES = LAIR_PLACE_IDS.filter((place) => !WILD_LAIR_PLACE_IDS.includes(place));

interface HuntProgress {
  /** Nobody has taken it, and no battle was ever fought there. */
  readonly untouched: boolean;
  /** A company took its order and gave it up. */
  readonly givenUp: boolean;
  /** Somebody can still win this fight or bring its trophy. */
  readonly payable: boolean;
  /** Campaign day of the last blow, once nobody is left to fight. */
  readonly clearedDay: number | undefined;
}

/** The newest lair of each place, and the bounties that share a place with one. */
async function readProgress(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  places: readonly LairPlaceId[] = LAIR_PLACE_IDS,
): Promise<ReadonlyMap<string, HuntProgress>> {
  const { rows } = await sql<{
    readonly instance_id: string;
    readonly untouched: boolean;
    readonly given_up: boolean;
    readonly paid: boolean;
    readonly settled: boolean;
    readonly trophy: boolean;
    readonly last_tick: string | null;
    readonly hostiles: readonly FirstHuntHostileState[];
  }>`
    with hunts as (
      (
        select distinct on (profile_id) instance_id, owner_company_id, helper_company_id, revision
        from contract_instances
        where world_id = ${worldId} and profile_id in (${sql.join(places.map(lairProfileId))})
        order by profile_id, split_part(instance_id, '.', 4)::bigint desc
      )
      union all
      select instance_id, owner_company_id, helper_company_id, revision
      from contract_instances
      where world_id = ${worldId} and instance_id in (${sql.join(RIVAL_BOUNTIES)})
    )
    select hunts.instance_id,
      battle.encounter_id is null
        and hunts.owner_company_id is null
        and hunts.helper_company_id is null as untouched,
      hunts.revision <> '0' as given_up,
      trophy.redemption_receipt_id is not null as paid,
      battle.effects_applied_at is not null as settled,
      trophy.item_id is not null as trophy,
      last_command.campaign_tick as last_tick,
      state.hostiles
    from hunts
    join world_hunt_states as state
      on state.world_id = ${worldId} and state.instance_id = hunts.instance_id
    left join encounter_admissions as battle
      on battle.world_id = ${worldId} and battle.instance_id = hunts.instance_id
        and battle.is_current
    left join encounter_commands as last_command
      on last_command.encounter_id = battle.encounter_id
        and last_command.revision = battle.terminal_revision
    left join world_proof_claims as trophy
      on trophy.world_id = ${worldId} and trophy.encounter_id = battle.encounter_id
  `.execute(executor);
  return new Map(
    rows.map((row) => {
      // When both sides fall together, nobody is left to fight and there is no trophy.
      const cleared = row.settled && (row.trophy || !row.hostiles.some(isAvailableHuntHostile));
      return [
        row.instance_id,
        {
          untouched: row.untouched,
          givenUp: row.given_up,
          payable: row.trophy ? !row.paid : !cleared,
          clearedDay: cleared ? campaignDay(row.last_tick!) : undefined,
        },
      ];
    }),
  );
}

/** The lairs of these places that nobody has cleared yet, taken or not. */
export async function readStandingLairs(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  places?: readonly LairPlaceId[],
): Promise<readonly Lair[]> {
  return [...(await readProgress(executor, worldId, places))].flatMap(([instanceId, state]) => {
    const lair = readLair(instanceId);
    return lair && state.clearedDay === undefined ? [lair] : [];
  });
}

async function countActiveCompanies(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  now: Date,
): Promise<number> {
  const { companies } = await executor
    .selectFrom('company_snapshots')
    .select(sql<number>`count(*)::integer`.as('companies'))
    .where('world_id', '=', worldId)
    .where('run_over', 'is not', true)
    .where('updated_at', '>', new Date(now.getTime() - ACTIVE_COMPANY_MS))
    .executeTakeFirstOrThrow();
  return companies;
}

type LairChange =
  | { readonly kind: 'OPENED'; readonly lair: Lair }
  | { readonly kind: 'GROWN'; readonly lair: Lair; readonly from: Lair }
  | {
      readonly kind: 'RAID';
      readonly lair: Lair;
      readonly day: number;
      readonly robbedSiteId: string | null;
    };

/** The settlement whose people ask for this lair to be cleared, and whom it robs. */
const payingSite = (lair: Lair) => huntProfile(lairInstanceId(lair))!.issuerLocation.siteId;

/** The last campaign day on which people left each place for a raid. */
async function readLastRaids(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<ReadonlyMap<LairPlaceId, number>> {
  const { rows } = await sql<{ readonly place: LairPlaceId; readonly day: number }>`
    select substring(split_part(instance_id, '.', 3) from 6) as place, max(campaign_day) as day
    from settlement_raids
    where world_id = ${worldId}
    group by place
  `.execute(executor);
  return new Map(rows.map(({ place, day }) => [place, day]));
}

/** Settlements robbed since this campaign day, each with the day of its last raid. */
export async function readRobbedSites(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  sinceDay = 0,
): Promise<readonly { readonly siteId: string; readonly day: number }[]> {
  const rows = await executor
    .selectFrom('settlement_raids')
    .select(({ fn }) => ['robbed_site_id', fn.max('campaign_day').as('day')])
    .where('world_id', '=', worldId)
    .where('robbed_site_id', 'is not', null)
    .where('campaign_day', '>=', sinceDay)
    .groupBy('robbed_site_id')
    .orderBy('robbed_site_id')
    .execute();
  return rows.map((row) => ({ siteId: row.robbed_site_id!, day: row.day }));
}

/** Settlements that see a lair near them get ready to raid tomorrow. */
export async function readSitesBeforeRaid(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly string[]> {
  const sites = [...(await readProgress(executor, worldId, VILLAGE_PLACES))].flatMap(
    ([instanceId, { untouched }]) => {
      const lair = readLair(instanceId);
      return lair && untouched && lairRaidDay(lair) === today + 1 ? [payingSite(lair)] : [];
    },
  );
  return [...new Set(sites)].toSorted();
}

async function readDueChanges(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
  now: Date,
): Promise<readonly LairChange[]> {
  const progress = await readProgress(executor, worldId);
  const newest = new Map(
    [...progress].flatMap(([instanceId, state]) => {
      const lair = readLair(instanceId);
      return lair ? [[lair.place, { lair, state }] as const] : [];
    }),
  );
  const waiting = [...newest.values()].filter(({ state }) => state.untouched);
  const raids = waiting.flatMap(({ lair, state }) => {
    const day = lairRaidDay(lair) ?? Infinity;
    // A company that took the order and gave it up held them back until now.
    return day > today
      ? []
      : [{ lair, siteId: payingSite(lair), day: state.givenUp ? today : day }];
  });
  const successful = successfulRaids(
    raids.filter(({ lair }) => lairRobs(lair)),
    raids.length ? await readRobbedSites(executor, worldId) : [],
  );
  const leftOn = new Map(await readLastRaids(executor, worldId));
  for (const { lair, day } of raids) {
    newest.delete(lair.place);
    leftOn.set(lair.place, day);
  }
  const moved = [
    ...raids.map((raid): LairChange => ({
      kind: 'RAID',
      lair: raid.lair,
      day: raid.day,
      robbedSiteId: successful.has(raid) ? raid.siteId : null,
    })),
    ...waiting.flatMap(({ lair }): LairChange[] => {
      const next = lairOnDay(lair, today);
      return newest.has(lair.place) && next.step > lair.step
        ? [{ kind: 'GROWN', lair: next, from: lair }]
        : [];
    }),
  ];
  /** The day on which a place was last left empty, or that its lair still stands. */
  const stateOf = (place: LairPlaceId) => {
    const current = newest.get(place);
    if (current && current.state.clearedDay === undefined) return 'STANDING';
    const days = [current?.state.clearedDay, leftOn.get(place)].filter((day) => day !== undefined);
    return days.length ? Math.max(...days) : undefined;
  };
  const opened = (places: readonly LairPlaceId[], count: number) => {
    const free = new Map(
      places
        // People who left for a raid today make room for others elsewhere at once.
        .filter((place) => leftOn.get(place) !== today)
        .filter((place) => !lairBounties(place).some((bounty) => progress.get(bounty)?.payable))
        .map((place) => [place, stateOf(place)] as const),
    );
    return lairPlacesDue(free, count, today).map((place): LairChange => ({
      kind: 'OPENED',
      lair: { place, birthDay: today, step: 1, paysDouble: true },
    }));
  };
  const companies = await countActiveCompanies(executor, worldId, now);
  return [
    ...moved,
    ...opened(VILLAGE_PLACES, lairCount(companies)),
    // The old test map has no far places.
    ...(worldId === PAINTED_GAME_WORLD_ID
      ? opened(WILD_LAIR_PLACE_IDS, wildLairCount(companies))
      : []),
  ];
}

/**
 * Opens, grows and empties the lairs that are due and returns the campaign day. IDs follow from the
 * day, and the clock lock lets one reader change them at a time, as it does with commands.
 */
export async function openDueLairs(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  now = new Date(),
): Promise<number> {
  const clock = await database
    .transaction()
    .execute((transaction) => readWorldClock(transaction, worldId, now));
  const today = campaignDay(clock.tick);
  if ((await readDueChanges(database, worldId, today, now)).length === 0) return today;
  await database.transaction().execute(async (transaction) => {
    await readWorldClock(transaction, worldId, now, true);
    for (const change of await readDueChanges(transaction, worldId, today, now)) {
      if (change.kind === 'GROWN') await removeUntouchedLair(transaction, worldId, change.from);
      if (change.kind === 'RAID') await recordRaid(transaction, worldId, change);
      else
        await ensureHuntGenesisInTransaction(
          transaction,
          worldId,
          huntProfile(lairInstanceId(change.lair))!,
        );
    }
  });
  return today;
}

/** The reward leaves the world with the lair, because nobody can earn it any more. */
async function recordRaid(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  { lair, day, robbedSiteId }: Extract<LairChange, { kind: 'RAID' }>,
): Promise<void> {
  await removeUntouchedLair(transaction, worldId, lair);
  await transaction
    .insertInto('settlement_raids')
    .values({
      world_id: worldId,
      instance_id: lairInstanceId(lair),
      robbed_site_id: robbedSiteId,
      campaign_day: day,
    })
    .execute();
}

async function removeUntouchedLair(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  lair: Lair,
): Promise<void> {
  const instanceId = lairInstanceId(lair);
  await transaction
    .deleteFrom('world_hunt_states')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .execute();
  const removed = await transaction
    .deleteFrom('contract_instances')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .where('owner_company_id', 'is', null)
    .where('helper_company_id', 'is', null)
    .executeTakeFirst();
  if (Number(removed.numDeletedRows) !== 1)
    throw new Error('A lair changed without its untouched row');
}

/**
 * Lairs on the board of one company: all that can still be fought, the trophies it can bring,
 * and its last victory at each place. A trophy kept by another company is that company's affair.
 */
export async function readLairBoard(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string | undefined,
  finishedCompanies: ReadonlySet<string>,
): Promise<readonly string[]> {
  const board = (await readStandingLairs(transaction, worldId)).map(lairInstanceId);
  if (companyId === undefined) return board;
  const trophies = await transaction
    .selectFrom('world_proof_claims as trophy')
    .innerJoin('encounter_admissions as battle', 'battle.encounter_id', 'trophy.encounter_id')
    .innerJoin('contract_instances as contract', (join) =>
      join
        .onRef('contract.world_id', '=', 'battle.world_id')
        .onRef('contract.instance_id', '=', 'battle.instance_id'),
    )
    .select([
      'contract.instance_id',
      'contract.owner_company_id',
      'contract.helper_company_id',
      'trophy.custodian_company_id',
      'trophy.redemption_receipt_id',
    ])
    .where('trophy.world_id', '=', worldId)
    .where('contract.profile_id', 'like', 'ct.m1.lair-%')
    .where(({ eb, or }) =>
      or([
        eb('trophy.redemption_receipt_id', 'is', null),
        eb('contract.owner_company_id', '=', companyId),
        eb('contract.helper_company_id', '=', companyId),
        eb('trophy.custodian_company_id', '=', companyId),
      ]),
    )
    .orderBy(sql`split_part(contract.instance_id, '.', 4)::bigint`, 'desc')
    .execute();
  const living = (id: string | null): id is string => id !== null && !finishedCompanies.has(id);
  const remembered = new Set<string>();
  for (const trophy of trophies) {
    // A later build may have left a trophy from a place that this one does not know.
    const lair = readLair(trophy.instance_id);
    if (!lair) continue;
    const seats = [trophy.owner_company_id, trophy.helper_company_id].filter(living);
    const bearer = living(trophy.custodian_company_id) ? trophy.custodian_company_id : undefined;
    const claimable =
      trophy.redemption_receipt_id === null &&
      (bearer ? bearer === companyId : seats.length === 0 || seats.includes(companyId));
    const last = !remembered.has(lair.place) && (seats.includes(companyId) || bearer === companyId);
    if (last) remembered.add(lair.place);
    if (claimable || last) board.push(trophy.instance_id);
  }
  return board;
}

const FOE_KINDS: Readonly<Record<string, HuntLairDto['foes'][number]['kind']>> = {
  'wolf-fangs': 'WOLF',
  'boar-tusks': 'BOAR',
  'grave-claws': 'GRAVE_BEAST',
  'bear-claws': 'BEAR',
  'bare-bones': 'BONES',
  'raider-weapon': 'AXEMAN',
  'great-weapon': 'HEAVY',
  bow: 'ARCHER',
  veteran: 'VETERAN',
  deserter: 'DESERTER',
  'deserter-archer': 'DESERTER_ARCHER',
  captain: 'CAPTAIN',
};

/** The public profile it reads knows nothing of a named item. */
export function countFoes({ hostiles }: Pick<HuntProfile, 'hostiles'>): HuntLairDto['foes'] {
  const counts = new Map<HuntLairDto['foes'][number]['kind'], number>();
  for (const foe of hostiles) {
    const kind = FOE_KINDS[foeKind(foe)]!;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return [...counts].map(([kind, count]) => ({ kind, count }));
}

/** What the village tells about its lair. Wounds of the foes are for scouts to learn. */
export function projectLair(
  lair: Lair,
  today: number,
  state: {
    readonly untouched: boolean;
    readonly takenOver: boolean;
    /** Those of its people who walk outside now. */
    readonly band: BandId | undefined;
  },
): HuntLairDto {
  const growing = state.untouched && lairGrows(lair);
  const raidDay = state.untouched && !growing ? lairRaidDay(lair) : undefined;
  return {
    foes: countFoes(huntProfile(lairInstanceId(lair))!),
    // Another reader may have opened it after this one read the clock.
    days: Math.max(0, today - lair.birthDay),
    growing,
    ...(raidDay !== undefined && { raidsTomorrow: raidDay <= today + 1 }),
    advice: lairAdvice(lair),
    ...(state.takenOver ? { takenOver: true as const } : {}),
    ...(state.band && state.band !== 'south-road' ? { watches: state.band } : {}),
  };
}

const takeoverEventId = (instanceId: string) => `lair-taken-over:${instanceId}`;

/** Tells a company that lost its order why the lair is on its board again. */
export async function recordLairTakeover(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly companyRevision: string;
    readonly instanceId: string;
  },
): Promise<void> {
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: input.worldId,
      company_id: input.companyId,
      revision: input.companyRevision,
      event_id: takeoverEventId(input.instanceId),
      event: { schemaVersion: 1, type: 'LairTakenOver', instanceId: input.instanceId },
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id', 'event_id']).doNothing())
    .execute();
}

export async function readLairTakeover(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  instanceId: string,
): Promise<boolean> {
  const event = await transaction
    .selectFrom('company_audit_events')
    .select('event_id')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .where('event_id', '=', takeoverEventId(instanceId))
    .executeTakeFirst();
  return event !== undefined;
}
