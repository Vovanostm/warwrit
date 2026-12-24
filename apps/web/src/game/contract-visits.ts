import type { ReactNode } from 'react';
import {
  RELIEF_ORDERS,
  SIEGE_ORDERS,
  type CompanyGoalsDto,
  type CompanyStandingDto,
  type FirstHuntReadResponseDto,
  type HuntInstanceId,
  type OrdinaryContractBoardDto,
  type OrdinaryContractDto,
  type SiegeOrderName,
  type SiegeDto,
  type WarMemoryDto,
  type SettlementSituationDto,
} from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';
import { BUILDINGS, type BuildingType } from './place-buildings.js';

type HuntSeries<Id extends string> = Id extends `ci.m1.bounty-${infer Site}.0${number}`
  ? `ci.m1.bounty-${Site}`
  : Id extends `ci.m1.lair-${infer Place}.${number}.${number}`
    ? `ci.m1.lair-${Place}`
    : Id extends `ci.m1.heavy-kamenny-brod-${string}`
      ? 'ci.m1.heavy-kamenny-brod'
      : Id extends `ci.m1.heavy-tikhaya-gat-${string}`
        ? 'ci.m1.heavy-tikhaya-gat'
        : Id extends `ci.m1.heavy-war-${string}`
          ? `ci.m1.heavy-war.${(typeof SIEGE_ORDERS)[keyof typeof SIEGE_ORDERS]['from']}`
          : Id;
export type HuntSeriesId = HuntSeries<HuntInstanceId>;

const WAR_FIGHT = /^ci\.m1\.heavy-war-([a-z]+)-(siege|garrison)-([a-z-]+)(?:\.\d+){1,2}$/;

/** Whether a duchy pays for this fight during a siege or against those who hold a settlement. */
export const warFightKind = (instanceId: string) => WAR_FIGHT.exec(instanceId)?.[2];

/**
 * Bounties of one site, lairs of one place and heavy orders of one settlement share a payer, a
 * meeting point and a trophy. A duchy pays for its fights where it hands out its parcels.
 */
export function huntSeries(instanceId: string): string {
  const [, side, , siteId] = WAR_FIGHT.exec(instanceId) ?? [];
  if (side)
    return `ci.m1.heavy-war.${SIEGE_ORDERS[`siege-${side}-${siteId}` as SiegeOrderName].from}`;
  return instanceId
    .replace(/^(ci\.m1\.(?:bounty|lair)-[a-z-]+)(?:\.\d+){1,3}$/, '$1')
    .replace(/^(ci\.m1\.heavy-[a-z-]+)-[a-z]+(?:\.\d+){1,2}$/, '$1');
}

export const isLair = (instanceId: string | undefined) =>
  instanceId?.startsWith('ci.m1.lair-') === true;

export const isHeavyOrder = (instanceId: string | undefined) =>
  instanceId?.startsWith('ci.m1.heavy-') === true;

/** Every lair of a place and every order against the same foes share a text. */
export const huntTextId = (instanceId: string) =>
  isLair(instanceId) || isHeavyOrder(instanceId) ? instanceId.replace(/[.\d]+$/, '') : instanceId;

/** Authored meeting points inside the existing canonical issuer areas. */
const ISSUER_BUILDINGS: Readonly<Record<string, BuildingType>> = {
  'ci.m1.road-tracks.01': 'market',
  'ci.m1.missing-herbs.01': 'herbalist',
  'ci.m1.cellar-rescue.01': 'inn',
  'ci.m1.lost-scout.01': 'watch',
  'ci.m1.mill-worker.01': 'elder',
  'ci.m1.raider-standard.01': 'watch',
  'ci.m1.wolf-trail.01': 'elder',
  'ci.m1.mill-beast.01': 'inn',
  'ci.m1.light-sack.01': 'market',
  'ci.m1.two-receipts.01': 'elder',
  'ci.m1.empty-watch-record.01': 'market',
  'ci.m1.dragged-sack.01': 'elder',
  'ci.m1.not-one-pack.01': 'elder',
  'ci.m1.tracks-over-tracks.01': 'watch',
  'ci.m1.foul-well.01': 'chapel',
  'ci.m1.stretcher-and-sword.01': 'elder',
  'ci.m1.voice-under-boards.01': 'elder',
  'ci.m1.man-by-road.01': 'herbalist',
  'ci.m1.whose-wolves.01': 'elder',
  'ci.m1.toll-post.01': 'watch',
  'ci.m1.river-camp.01': 'inn',
  'ci.m1.sheepfold.01': 'elder',
  'ci.m1.ferry-nails.01': 'market',
  'ci.m1.watch-letter.01': 'inn',
  'ci.m1.raid-camp.01': 'inn',
  'ci.m1.bounty-severny-dvor': 'elder',
  'ci.m1.bounty-bereznyak': 'elder',
  'ci.m1.bounty-tikhaya-gat': 'inn',
  'ci.m1.bounty-kamenny-brod': 'watch',
  'ci.m1.lair-fold': 'elder',
  'ci.m1.lair-meadow': 'elder',
  'ci.m1.lair-landing': 'inn',
  'ci.m1.lair-gate': 'watch',
  'ci.m1.lair-ferry': 'inn',
  'ci.m1.lair-oats': 'elder',
  'ci.m1.lair-pack': 'inn',
  'ci.m1.lair-burial': 'inn',
  'ci.m1.lair-night-fold': 'elder',
  'ci.m1.lair-hives': 'elder',
  'ci.m1.lair-stray': 'elder',
  'ci.m1.lair-mill': 'watch',
  'ci.m1.lair-bridge': 'elder',
  'ci.m1.lair-redoubt': 'elder',
  'ci.m1.lair-ruin': 'elder',
  'ci.m1.lair-graves': 'inn',
  'ci.m1.lair-tollhouse': 'watch',
  'ci.m1.lair-clay-bank': 'elder',
  'ci.m1.heavy-kamenny-brod': 'watch',
  'ci.m1.heavy-tikhaya-gat': 'inn',
  'ci.m1.heavy-war.kamenny-brod': 'watch',
  'ci.m1.heavy-war.tikhaya-gat': 'inn',
  'ci.m1.heavy-war.severny-dvor': 'elder',
  'ci.m1.heavy-war.bereznyak': 'elder',
  'ci.m1.toll-notice.01': 'watch',
  'ci.m1.river-arrows.01': 'inn',
  'ci.m1.fold-bells.01': 'elder',
};

/** People who send repeat orders and take them in, by settlement. */
const ORDER_BUILDINGS: Readonly<Record<string, BuildingType>> = {
  'severny-dvor': 'elder',
  'kamenny-brod': 'market',
  'tikhaya-gat': 'inn',
  bereznyak: 'elder',
};

export const isRepeatOrder = (instanceId: string) => instanceId.startsWith('ci.m1.order-');

/** Orders that name an event of a settlement instead of the road. */
const EVENT_ORDERS = { ...RELIEF_ORDERS, ...SIEGE_ORDERS };

/** The name of such an order, without its day. */
function eventName(instanceId: string): keyof typeof EVENT_ORDERS | undefined {
  const names = Object.keys(EVENT_ORDERS) as (keyof typeof EVENT_ORDERS)[];
  return names.find((name) => instanceId.startsWith(`ci.m1.order-${name}.`));
}

function orderSender(instanceId: string): BuildingType | undefined {
  const event = eventName(instanceId);
  const site = event
    ? EVENT_ORDERS[event].from
    : Object.keys(ORDER_BUILDINGS).find((siteId) =>
        instanceId.replace(/order-escort-[a-z]+-/u, 'order-').startsWith(`ci.m1.order-${siteId}-`),
      );
  return site === undefined ? undefined : ORDER_BUILDINGS[site];
}

const WAITS: Readonly<Record<string, string>> = {
  robbed: 'Заказ ждёт, пока люди не оправятся от набега.',
  plague: 'Заказ ждёт, пока болеет скот.',
  recruiters: 'Заказ ждёт, пока не уедут вербовщики.',
  fair: 'Заказ ждёт, пока идёт ярмарка.',
  leaving: 'Заказ ждёт, пока полк не уйдёт сам.',
  merchant: 'Купец ждёт до конца игрового дня.',
  convoy: 'Купец ждёт до конца игрового дня.',
  refugees: 'Люди ждут, пока здесь не станет тише.',
  wounded: 'Раненые ждут, пока здесь не станет тише.',
};

/** How long an order waits for somebody to take it. */
export const orderWaits = (instanceId: string) =>
  WAITS[
    /order-escort-([a-z]+)-/u.exec(instanceId)?.[1] ?? eventName(instanceId)?.split('-')[0] ?? ''
  ] ?? 'Заказ ждёт до конца игрового дня. Потом здесь появится другой.';

export const contractCardId = (instanceId: string) => `contract-card-${instanceId}`;

export interface ContractVisit {
  readonly instanceId?: string;
  readonly siteId: string;
  readonly building: BuildingType;
}

export function localHuntNews(
  hunts: readonly FirstHuntReadResponseDto[],
  visit: ContractVisit | null,
  location: string | null,
) {
  if (location !== 'bereznyak' || visit?.siteId !== location || visit.building !== 'elder')
    return undefined;
  const settledByOthers = (id: string) =>
    hunts.some(
      ({ contract }) =>
        contract?.instanceId === id &&
        contract.knownState === 'SETTLED' &&
        contract.yourRole === 'NONE',
    );
  const tikhon = settledByOthers('ci.m1.wolf-trail.01');
  const savva = settledByOthers('ci.m1.not-one-pack.01');
  if (tikhon && savva)
    return 'Тихону и Савве уже принесли по волчьей шкуре. Оба расплатились с охотниками.';
  if (tikhon) return 'Тихон уже заплатил за шкуру вожака с деревенского луга.';
  if (savva) return 'Савве принесли шкуру вожака с рваным ухом. За неё он уже заплатил.';
  return undefined;
}

export interface ContractPlaceFact {
  readonly instanceId: string;
  readonly siteId: string;
  readonly text: string;
  readonly closedBuilding?: BuildingType;
  readonly herbsRemoved?: true;
}

export interface ContractTerrainTargetMarker {
  readonly instanceId?: string;
  readonly atTarget?: boolean;
  readonly label: string;
  readonly mapEdition: string;
  readonly xFp: number;
  readonly zFp: number;
}

export function knowsMillDirections(board: OrdinaryContractBoardDto | undefined) {
  return (
    board?.contracts.some(
      (contract) =>
        contract.instanceId === 'ci.m1.mill-worker.01' &&
        contract.state === 'ACTIVE' &&
        contract.yourRole !== 'NONE' &&
        contract.steps.some((step) => step.stepId === 'ask-keeper' && step.doneByYou),
    ) ?? false
  );
}

export function contractTerrainTargetMarkers(
  board: OrdinaryContractBoardDto | undefined,
): ContractTerrainTargetMarker[] {
  const markers = new Map<string, ContractTerrainTargetMarker>();
  for (const contract of board?.contracts ?? []) {
    if (
      (contract.yourRole === 'NONE' && !contract.yourCustody.length) ||
      contract.state === 'COMPLETED'
    )
      continue;
    for (const step of contract.steps) {
      const target = step.terrainTarget;
      if (
        !target ||
        step.doneByYou ||
        (step.blocker !== null &&
          step.blocker !== 'WRONG_PLACE' &&
          step.blocker !== 'CONDITION_NOT_MET')
      )
        continue;
      markers.set(`${target.mapEdition}:${target.xFp}:${target.zFp}`, {
        instanceId: contract.instanceId,
        atTarget: step.blocker !== 'WRONG_PLACE',
        label: lookup(`contract.${contract.instanceId}.title`) ?? contract.instanceId,
        mapEdition: target.mapEdition,
        xFp: target.xFp,
        zFp: target.zFp,
      });
    }
  }
  return [...markers.values()];
}

/** In older saves another company could carry Nastya on this same job. */
export function separateLukaHandover(contract: OrdinaryContractDto) {
  return (
    contract.instanceId === 'ci.m1.stretcher-and-sword.01' &&
    contract.yourCustody.includes('person.luka.01') &&
    (contract.state === 'COMPLETED' ||
      (contract.steps.some(
        (step) =>
          step.stepId === 'deliver-luka' &&
          (step.blocker === null || step.blocker === 'WRONG_PLACE'),
      ) &&
        !contract.steps.some((step) => step.stepId === 'deliver-nastya' && step.doneByYou)))
  );
}

/** A company may still return a person or cargo after giving up its fee. */
export function hasCompanyRecord(contract: OrdinaryContractDto) {
  return (
    contract.yourRole !== 'NONE' ||
    (contract.terminalPayout === 'NO_PAYOUT' && contract.yourCompletionTick !== undefined) ||
    (contract.template === 'RESCUE' &&
      contract.state === 'COMPLETED' &&
      contract.steps.some((step) => step.completes && step.doneByYou))
  );
}

function completedFact(contract: OrdinaryContractDto) {
  const { instanceId, steps } = contract;
  if (instanceId === 'ci.m1.foul-well.01' || instanceId === 'ci.m1.two-receipts.01') {
    const report = steps.find((step) => step.completes && step.doneByYou);
    return report && lookup(`contract.${instanceId}.done.${report.stepId}`);
  }
  if (instanceId === 'ci.m1.man-by-road.01' && contract.terminalPayout === 'NO_PAYOUT')
    return lookup(`contract.${instanceId}.done.unpaid`);
  return lookup(`contract.${instanceId}.done`);
}

/** Only established, company-known completion; never general prosperity or a new witness. */
export function contractPlaceFacts(contracts: readonly OrdinaryContractDto[]): ContractPlaceFact[] {
  return contracts.flatMap((contract) => {
    const facts: ContractPlaceFact[] = [];
    const completion = completedFact(contract);
    if (
      hasCompanyRecord(contract) &&
      contract.state === 'COMPLETED' &&
      !(
        contract.instanceId === 'ci.m1.stretcher-and-sword.01' &&
        contract.terminalPayout === 'NO_PAYOUT'
      ) &&
      completion !== undefined
    ) {
      facts.push({
        instanceId: contract.instanceId,
        siteId: contract.issuerLocation.siteId,
        text: completion,
      });
    }
    if (contract.publicConsequences?.kind === 'EMPTY_WATCH_RECORD') {
      const { refugeeCamp, watchman } = contract.publicConsequences;
      const campKey =
        refugeeCamp === 'REMOVED'
          ? 'contract.ci.m1.empty-watch-record.01.world.camp-removed'
          : 'contract.ci.m1.empty-watch-record.01.world.camp-present';
      const watchmanKey =
        watchman === 'IN_CUSTODY'
          ? 'contract.ci.m1.empty-watch-record.01.world.watchman-in-custody'
          : 'contract.ci.m1.empty-watch-record.01.world.watchman-on-duty';
      const camp = lookup(campKey);
      const watchmanText = lookup(watchmanKey);
      if (camp !== undefined)
        facts.push({
          instanceId: `${contract.instanceId}:camp`,
          siteId: contract.issuerLocation.siteId,
          text: camp,
        });
      if (watchmanText !== undefined)
        facts.push({
          instanceId: `${contract.instanceId}:watchman`,
          siteId: contract.issuerLocation.siteId,
          text: watchmanText,
        });
    }
    if (contract.publicConsequences?.kind === 'FOUL_WELL') {
      const { herbalist, chapelCarePriceMultiplier, herbsAtTrader } = contract.publicConsequences;
      const factsToShow = [
        ['herbalist', herbalist === 'IN_VILLAGE' ? 'herbalist-stays' : 'herbalist-exiled'],
        ...(chapelCarePriceMultiplier === undefined
          ? []
          : [
              [
                'chapel-care',
                chapelCarePriceMultiplier === 2 ? 'care-price-doubled' : 'care-price-normal',
              ] as const,
            ]),
        ['trader-herbs', herbsAtTrader === 'AVAILABLE' ? 'herbs-available' : 'herbs-removed'],
      ] as const;
      for (const [suffix, textKey] of factsToShow) {
        const text = lookup(`contract.ci.m1.foul-well.01.world.${textKey}`);
        if (text !== undefined)
          facts.push({
            instanceId: `${contract.instanceId}:${suffix}`,
            siteId: suffix === 'chapel-care' ? contract.issuerLocation.siteId : 'bereznyak',
            text,
            ...(textKey === 'herbalist-exiled' && { closedBuilding: 'herbalist' as const }),
            ...(textKey === 'herbs-removed' && { herbsRemoved: true as const }),
          });
      }
    }
    if (contract.publicConsequences?.kind === 'DRAGGED_SACK') {
      const grainText = lookup(
        contract.publicConsequences.northernDvorGrain === 'FULL_SACK'
          ? 'contract.ci.m1.dragged-sack.01.world.grain-full'
          : 'contract.ci.m1.dragged-sack.01.world.grain-short',
      );
      if (grainText !== undefined)
        facts.push({
          instanceId: `${contract.instanceId}:grain`,
          siteId: 'severny-dvor',
          text: grainText,
        });
      if (contract.publicConsequences.yourCompanyKnowsYeremaSlept) {
        const sleepText = lookup('contract.ci.m1.dragged-sack.01.world.yerema-slept');
        if (sleepText !== undefined)
          facts.push({
            instanceId: `${contract.instanceId}:sleep`,
            siteId: 'severny-dvor',
            text: sleepText,
          });
      }
    }
    return facts;
  });
}

export type MillHuntStatus = 'absent' | 'journal' | 'directions';

export type FirstJobReading =
  | 'loading'
  | 'retry'
  | 'pending'
  | {
      readonly active?: OrdinaryContractDto;
      readonly offer?: OrdinaryContractDto;
      readonly completed?: OrdinaryContractDto;
      readonly travelFoodPersons?: number;
    };

export interface ContractVisitProps {
  readonly terrainStopEpoch?: string;
  readonly campaignClock?: { readonly tick: number; readonly msPerTick: number };
  readonly companyRunEnded?: boolean;
  readonly millHuntInJournal?: boolean;
  readonly onMillHuntChange?: (status: MillHuntStatus) => void;
  readonly onMillDirections?: (knows: boolean) => void;
  readonly lightPhase?: 'DAY' | 'NIGHT';
  readonly restingFighters?: readonly string[];
  readonly onPlaceFacts?: (facts: readonly ContractPlaceFact[]) => void;
  readonly onStanding?: (standing: CompanyStandingDto | undefined) => void;
  readonly onSituations?: (situations: readonly SettlementSituationDto[]) => void;
  readonly onSiege?: (siege: SiegeDto | undefined) => void;
  readonly onWarMemory?: (memory: WarMemoryDto | undefined) => void;
  readonly onGoals?: (goals: CompanyGoalsDto | undefined) => void;
  readonly onTerrainTargets?: (targets: readonly ContractTerrainTargetMarker[]) => void;
  readonly visit: ContractVisit | null;
  readonly canVisit: boolean;
  readonly onLocalHunt?: (instanceId: string, visible: boolean) => void;
  readonly renderHuntEquipment?: (instanceId: string) => ReactNode;
  readonly onFirstJob?: (reading: FirstJobReading) => void;
  readonly onVisitIssuer: (siteId: string, building: BuildingType, instanceId: string) => void;
  readonly onJournal: (instanceId?: string) => void;
  readonly objectiveTravel?: {
    readonly mapEdition?: string;
    readonly sites: ReadonlySet<string>;
    readonly destination?: { readonly siteId: string; readonly progress: string };
    readonly start: (siteId: string) => void;
    readonly startTerrain?: (xFp: number, zFp: number) => void;
    readonly terrainDestination?: { readonly instanceId: string; readonly progress: string };
  };
}

export function issuerBuilding(instanceId: string): BuildingType | undefined {
  return ISSUER_BUILDINGS[huntSeries(instanceId)] ?? orderSender(instanceId);
}

export function issuerVenue(instanceId: string): string {
  const building = issuerBuilding(instanceId);
  return building ? meetingVenue(building) : 'Заказчик';
}

export function meetingVenue(building: BuildingType): string {
  return building === 'market' ? 'Доска заказов на базаре' : BUILDINGS[building].name;
}

export function visitingIssuer(visit: ContractVisit | null, instanceId: string, siteId: string) {
  return visit?.siteId === siteId && visit.building === issuerBuilding(instanceId);
}

export function oldMillVisit(visit: ContractVisit, objectiveSiteId: string) {
  if (objectiveSiteId !== 'staraya-melnitsa') return false;
  return visit.siteId === objectiveSiteId && visit.building === 'mill';
}

/** Conversations and hand-ins use a meeting point; field work stays at its real site. */
export function ordinaryStepVenue(instanceId: string, step: OrdinaryContractDto['steps'][number]) {
  if (step.terrainTarget || step.venue === 'OUTDOORS') return 'OUTDOORS';
  const { action, stepId } = step;
  if (stepId === 'ask-keeper') return 'inn';
  if (instanceId === 'ci.m1.two-receipts.01') {
    if (stepId === 'inspect-receipt') return 'elder';
    if (stepId === 'ask-ledger') return 'market';
    if (stepId === 'ask-gordey') return 'watch';
  }
  if (instanceId === 'ci.m1.foul-well.01' && stepId === 'ask-aghafya') return 'herbalist';
  if (instanceId === 'ci.m1.foul-well.01' && stepId === 'ask-frol') return 'elder';
  if (instanceId === 'ci.m1.empty-watch-record.01' && stepId === 'read-watch-log') return 'market';
  if (
    instanceId === 'ci.m1.foul-well.01' &&
    ['tell-nikon-about-ravine', 'name-aghafya'].includes(stepId)
  )
    return 'chapel';
  if (
    instanceId === 'ci.m1.empty-watch-record.01' &&
    [
      'ask-bridge-watchman',
      'find-camp',
      'inspect-sack',
      'ask-prokop',
      'throw-sack-in-river',
    ].includes(stepId)
  )
    return 'watch';
  if (instanceId === 'ci.m1.light-sack.01' && stepId === 'inspect-granary') return 'granary';
  if (instanceId === 'ci.m1.light-sack.01' && stepId === 'ask-gate') return 'watch';
  if (stepId === 'bring-people') return ORDER_BUILDINGS[step.location.siteId];
  if (stepId === 'deliver-parcel') {
    if (isRepeatOrder(instanceId)) return ORDER_BUILDINGS[step.location.siteId];
    if (instanceId === 'ci.m1.ferry-nails.01') return 'inn';
    if (instanceId === 'ci.m1.watch-letter.01' || instanceId === 'ci.m1.river-arrows.01')
      return 'watch';
    if (instanceId === 'ci.m1.toll-notice.01') return 'elder';
    if (instanceId === 'ci.m1.fold-bells.01') return 'market';
  }
  if (action === 'ASK' || action === 'REPORT' || action === 'DELIVER' || action === 'BUY')
    return issuerBuilding(instanceId);
  return undefined;
}
