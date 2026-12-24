import {
  campaignDay,
  countSiegeDeeds,
  DEED_STEPS,
  heavyOrderId,
  heavyOrdersOnDay,
  readHeavyOrder,
  readRepeatOrder,
  repeatOrderId,
  SIEGES,
  siegeOfDay,
  siegeOrdersUntil,
  siegeWinner,
  warFightsUntil,
  warPhase,
  warSituations,
  type HeavyOrder,
  type SiegeDeeds,
  type WarDeed,
  type WarSide,
} from '@warwrit/game-core';
import type { OrdinaryContractDto, SiegeDto } from '@warwrit/protocol';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/** Parcels for the regiments. The saved orders are the only record of them. */
async function readParcelDeeds(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly WarDeed[]> {
  const delivered = await executor
    .selectFrom('ordinary_contracts')
    .select(['instance_id', sql<string>`state -> 'outcome' ->> 'atTick'`.as('at_tick')])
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
    };
  });
}

/** Paid fights that a company won. Only a won battle leaves a banner. */
async function readWonFights(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly { readonly order: HeavyOrder; readonly doneOnDay: number }[]> {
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
    .select(['battle.instance_id', 'last_command.campaign_tick'])
    .where('battle.world_id', '=', worldId)
    .where('battle.instance_id', 'in', warFightsUntil(today).map(heavyOrderId))
    .where('battle.is_current', '=', true)
    .where('battle.effects_applied_at', 'is not', null)
    .execute();
  return won.map((row) => ({
    order: readHeavyOrder(row.instance_id)!,
    doneOnDay: campaignDay(row.campaign_tick!),
  }));
}

/** How the war goes: the scales of every siege and what became of the settlements. */
interface War {
  readonly deeds: readonly SiegeDeeds[];
  readonly situations: ReturnType<typeof warSituations>;
}

export async function readWar(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<War> {
  const inSiegeOrLater = siegeOrdersUntil(today).length > 0;
  const fights = inSiegeOrLater ? await readWonFights(executor, worldId, today) : [];
  const deeds = countSiegeDeeds([
    ...(inSiegeOrLater ? await readParcelDeeds(executor, worldId, today) : []),
    ...fights.flatMap(({ order, doneOnDay }): WarDeed[] =>
      order.war!.kind === 'siege'
        ? [
            {
              side: order.war!.side,
              steps: DEED_STEPS.FIGHT,
              askedOnDay: order.day,
              doneOnDay,
            },
          ]
        : [],
    ),
  ]);
  const freed = new Set(
    fights.flatMap(({ order }) => (order.war!.kind === 'garrison' ? [order.war!.siteId] : [])),
  );
  return { deeds, situations: warSituations(today, deeds, freed) };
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
  };
}
