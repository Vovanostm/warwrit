import {
  campaignDay,
  countSiegeDeeds,
  DEED_STEPS,
  heavyOrderId,
  heavyOrdersOnDay,
  isWarFreshNews,
  pastSieges,
  readHeavyOrder,
  readRepeatOrder,
  REGIMENT_CAMPS,
  repeatOrderId,
  SIEGES,
  siegeOfDay,
  siegeOrdersUntil,
  siegeWinner,
  WAR_SIDES,
  warDayToRemember,
  warFightsUntil,
  warPhase,
  warSituations,
  type HeavyOrder,
  type SiegeDeeds,
  type WarDeed,
  type WarSide,
} from '@warwrit/game-core';
import type { OrdinaryContractDto, SiegeDto, WarMemoryDto } from '@warwrit/protocol';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/** A deed and who did it. */
interface CompanyDeed extends WarDeed {
  readonly companies: readonly string[];
}

/** Parcels for the regiments. The saved orders are the only record of them. */
async function readParcelDeeds(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly CompanyDeed[]> {
  const delivered = await executor
    .selectFrom('ordinary_contracts')
    .select([
      'instance_id',
      sql<string>`state -> 'outcome' ->> 'atTick'`.as('at_tick'),
      sql<string>`state ->> 'ownerCompanyId'`.as('carrier'),
    ])
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', siegeOrdersUntil(today).map(repeatOrderId))
    .where(sql`state -> 'outcome' ->> 'kind'`, '=', 'SUCCESS')
    .execute();
  return delivered.map((row) => {
    const { side, day } = readRepeatOrder(row.instance_id)!;
    return {
      side: side!,
      steps: DEED_STEPS.PARCEL,
      askedOnDay: day,
      doneOnDay: campaignDay(row.at_tick),
      companies: [row.carrier],
    };
  });
}

/** Paid fights that a company won. Only a won battle leaves a banner. */
async function readWonFights(executor: Kysely<DatabaseSchema>, worldId: string, today: number) {
  const won = await executor
    .selectFrom('encounter_admissions as battle')
    .innerJoin('world_proof_claims as trophy', (join) =>
      join
        .onRef('trophy.world_id', '=', 'battle.world_id')
        .onRef('trophy.encounter_id', '=', 'battle.encounter_id'),
    )
    .innerJoin('encounter_commands as last_command', (join) =>
      join
        .onRef('last_command.encounter_id', '=', 'battle.encounter_id')
        .onRef('last_command.revision', '=', 'battle.terminal_revision'),
    )
    .innerJoin('contract_instances as contract', (join) =>
      join
        .onRef('contract.world_id', '=', 'battle.world_id')
        .onRef('contract.instance_id', '=', 'battle.instance_id'),
    )
    .select([
      'battle.instance_id',
      'last_command.campaign_tick',
      'contract.owner_company_id',
      'contract.helper_company_id',
    ])
    .where('battle.world_id', '=', worldId)
    .where('battle.instance_id', 'in', warFightsUntil(today).map(heavyOrderId))
    .where('battle.is_current', '=', true)
    .where('battle.effects_applied_at', 'is not', null)
    .execute();
  return won.map((row) => ({
    war: readHeavyOrder(row.instance_id)!.war!,
    askedOnDay: readHeavyOrder(row.instance_id)!.day,
    doneOnDay: campaignDay(row.campaign_tick!),
    companies: [row.owner_company_id, row.helper_company_id].filter((id) => id !== null),
  }));
}

/** Everything that companies did in the war by this day. */
async function readWarWork(executor: Kysely<DatabaseSchema>, worldId: string, today: number) {
  const isSiegeOrLater = siegeOrdersUntil(today).length > 0;
  const fights = isSiegeOrLater ? await readWonFights(executor, worldId, today) : [];
  const deeds: readonly CompanyDeed[] = [
    ...(isSiegeOrLater ? await readParcelDeeds(executor, worldId, today) : []),
    ...fights.flatMap(({ war: { kind, side }, ...fight }) =>
      kind === 'siege' ? [{ ...fight, side, steps: DEED_STEPS.FIGHT }] : [],
    ),
  ];
  const freedBy: ReadonlyMap<string, readonly string[]> = new Map(
    fights.flatMap(({ war, companies }) =>
      war.kind === 'garrison' ? [[war.siteId, companies] as const] : [],
    ),
  );
  return { deeds, freedBy };
}
type WarWork = Awaited<ReturnType<typeof readWarWork>>;

/** How the war goes: the scales of every siege and what became of the settlements. */
interface War {
  readonly deeds: readonly SiegeDeeds[];
  readonly situations: ReturnType<typeof warSituations>;
}

function warAfter({ deeds: done, freedBy }: WarWork, today: number): War {
  const deeds = countSiegeDeeds(done);
  return { deeds, situations: warSituations(today, deeds, new Set(freedBy.keys())) };
}

export const readWar = async (
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<War> => warAfter(await readWarWork(executor, worldId, today), today);

/** The war of today and what is left of the sieges behind it, for one company. */
export async function readWarAndMemory(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string | undefined,
  today: number,
): Promise<{ readonly war: War; readonly warMemory: WarMemoryDto | undefined }> {
  const work = await readWarWork(executor, worldId, warDayToRemember(today));
  const war = warAfter(work, today);
  const past = pastSieges(today, war.deeds, new Set(work.freedBy.keys()));
  // A world where nobody took part has nothing to tell. It may even be older than the war.
  const hasStory = past.length > 0 && work.deeds.length + work.freedBy.size > 0;
  if (!hasStory) return { war, warMemory: undefined };
  const isYours = (companies: readonly string[]) =>
    companyId !== undefined && companies.includes(companyId);
  const yours = countSiegeDeeds(work.deeds.filter(({ companies }) => isYours(companies)));
  return {
    war,
    warMemory: {
      isFreshNews: isWarFreshNews(today),
      pastSieges: past.map(({ siteId, winner, freed }, siege) => {
        const yourSide = WAR_SIDES.find((side) => yours[siege]![side] > 0);
        return {
          siteId,
          ...(winner && { winner }),
          ...(freed && { freedBy: isYours(work.freedBy.get(siteId)!) ? 'YOU' : 'OTHERS' }),
          ...(yourSide && { yourSide, yourSteps: yours[siege]![yourSide] }),
        };
      }),
    },
  };
}

/** What the payers ask strong companies for on this day of the war. */
export const heavyOrdersInWar = (today: number, { situations }: War): readonly HeavyOrder[] =>
  heavyOrdersOnDay(
    today,
    situations.filter(({ kind }) => kind === 'OCCUPIED'),
  );

/** Fights of the war that nobody has signed yet. */
export async function readOfferedFights(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
  war: War,
): Promise<readonly HeavyOrder[]> {
  const fights = heavyOrdersInWar(today, war).filter((order) => order.war);
  if (fights.length === 0) return [];
  const offered = await executor
    .selectFrom('contract_instances')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', fights.map(heavyOrderId))
    .where(sql`terms ->> 'signedByCompanyId'`, 'is', null)
    .execute();
  return offered.map((row) => readHeavyOrder(row.instance_id)!);
}

/**
 * Whom this company serves in the siege to which this day belongs. Parcels and fights bind it
 * alike, and work given up binds nobody.
 */
export async function readServedSide(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string,
  day: number,
): Promise<WarSide | undefined> {
  const phase = warPhase(day);
  if (phase?.kind !== 'SIEGE') return undefined;
  const isOfThisSiege = (order: { readonly day: number }) => siegeOfDay(order.day) === phase.siege;
  const parcel = await executor
    .selectFrom('ordinary_contracts')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where(
      'instance_id',
      'in',
      siegeOrdersUntil(phase.lastDay).filter(isOfThisSiege).map(repeatOrderId),
    )
    .where(sql`state ->> 'ownerCompanyId'`, '=', companyId)
    .limit(1)
    .executeTakeFirst();
  if (parcel) return readRepeatOrder(parcel.instance_id)!.side;
  const fight = await executor
    .selectFrom('contract_instances')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where(
      'instance_id',
      'in',
      warFightsUntil(phase.lastDay).filter(isOfThisSiege).map(heavyOrderId),
    )
    .where(({ eb, or }) =>
      or([eb('owner_company_id', '=', companyId), eb('helper_company_id', '=', companyId)]),
    )
    .limit(1)
    .executeTakeFirst();
  return fight && readHeavyOrder(fight.instance_id)!.war!.side;
}

/** Whether this company has already taken the money of the other duchy in the same siege. */
export async function servesOtherSide(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string,
  order: { readonly day: number; readonly side?: WarSide },
): Promise<boolean> {
  if (!order.side) return false;
  const served = await readServedSide(executor, worldId, companyId, order.day);
  return served !== undefined && served !== order.side;
}

/** The scales of the siege that goes on today, as every company sees them. */
export function projectSiege(
  today: number,
  deeds: readonly SiegeDeeds[],
  yourSide: WarSide | undefined,
  contracts: readonly OrdinaryContractDto[],
  fights: readonly HeavyOrder[],
): SiegeDto | undefined {
  const siege = siegeOfDay(today);
  if (siege === undefined) return undefined;
  const winner = siegeWinner(siege, deeds[siege]!);
  const parcels = contracts.flatMap(({ instanceId, state }) => {
    const order = state === 'OFFERED' ? readRepeatOrder(instanceId) : undefined;
    return order?.side ? [[order.side, order.from] as const] : [];
  });
  const { siteId, ahead } = SIEGES[siege]!;
  return {
    siteId,
    deeds: deeds[siege]!,
    ...(ahead && { ahead }),
    ...(winner && { winner }),
    ...(yourSide && { yourSide }),
    parcelsFrom: Object.fromEntries(parcels),
    fightsFrom: Object.fromEntries(
      fights.flatMap(({ war, siteId: from }) => (war?.kind === 'siege' ? [[war.side, from]] : [])),
    ),
    camps: REGIMENT_CAMPS[siteId],
  };
}
