import { focusPanelTarget } from './panel-focus.js';
import { WorldAmbience } from './WorldAmbience.js';
import { ReportProblem } from '../ops/ReportProblem.js';
import { ROAD_SIGHT_MAX_AGE_MS, RoadObservation } from './RoadObservation.js';
import { bandDescription, bandLabel, RoadBandPanel } from './RoadBandPanel.js';
import { standingRegiments } from './regiments.js';
import { WarNews } from './WarMemory.js';
import { refugeFrom, useRoadBand } from './road-band.js';
import { MovementTerrain } from './MovementTerrain.js';
import { ContinuousMapCanvas } from './ContinuousMapCanvas.js';
import { PaintedMapCanvas } from './PaintedMapCanvas.js';
import { useContinuousMovement } from './continuous-movement.js';
import './game.css';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import type {
  CompanyGoalsDto,
  CompanyStandingDto,
  SettlementSituationDto,
  SiegeDto,
  WarMemoryDto,
  CompanyHoldingsDto,
  CompanySummaryDto,
  OrdinaryPlayerCompanyCommandV2Dto,
  WorldAvailableDepartureDto,
  WorldFreeMovementResponseDto,
  WorldPartyReadResponseDto,
  WorldSurroundingsDto,
} from '@warwrit/protocol';

import type { WorldTravelAction } from '../world-travel-attempt.js';
import { SupplyShop } from './SupplyShop.js';
import { GearShop } from './GearShop.js';
import { ArmorLining } from './ArmorLining.js';
import { EquipmentTrader } from './EquipmentTrader.js';
import { CoursePanel } from './CoursePanel.js';
import { CompanyPanel, rosterCardId, shieldConflicts, wagonRepairStock } from './CompanyPanel.js';
import { CompanyPortrait } from './CompanyPortrait.js';
import { FirstSteps } from './FirstSteps.js';
import {
  conditionSummary,
  foodReserve,
  formatCrowns,
  formatRations,
  formatTickDuration,
  itemLabel,
  itemTitle,
  panicRisk,
  tiredness,
  rosterName,
  siteKindLabel,
} from './format.js';
import {
  estimatedLight,
  estimatedTick,
  useNow,
  useSurroundings,
  type SurroundingsReading,
} from './surroundings.js';
import { departureKey, TravelPanel } from './TravelPanel.js';
import { WorldMap, type PartyMarker } from './WorldMap.js';
import { WorldMapCanvas } from './WorldMapCanvas.js';
import { BUILDINGS, type BuildingType } from './place-buildings.js';
import { areWolves } from './lair-text.js';
import { LocalSightings, nearbyKinds } from './LocalSightings.js';
import {
  contractCardId,
  huntTextId,
  type ContractPlaceFact,
  type ContractTerrainTargetMarker,
  type ContractVisit,
  type ContractVisitProps,
  type FirstJobReading,
  type MillHuntStatus,
} from './contract-visits.js';
import { FreeMovementPanel } from './FreeMovementPanel.js';
import { StoryPanel } from './StoryPanel.js';
import { lookup } from '../i18n/index.js';
import { OutfitPartyButton, useOutfitParty } from './OutfitParty.js';
import { PlaceScene } from './PlaceScene.js';
import { SettlementNews } from './SettlementNews.js';
import { GoalReminder } from './goals.js';
import { knownCompanyName, SettlementMemory } from './standing.js';
import type { FreeMovementAction, FreeMovementScope } from '../world-free-movement-attempt.js';

function focusContract(instanceId?: string) {
  const card = instanceId ? document.getElementById(contractCardId(instanceId)) : null;
  focusPanelTarget(card ?? document.getElementById('place-contracts'));
}

type GuardCommand = Extract<
  OrdinaryPlayerCompanyCommandV2Dto,
  { type: 'AcceptSafeService' | 'AmendSafeService' | 'EndSafeService' }
>;

type Tab = 'travel' | 'place' | 'company';
const TRANSIT_REFRESH_MS = 15_000;

export function GameShell(props: {
  readonly company: CompanySummaryDto;
  readonly initialTab?: 'place';
  readonly holdings: CompanyHoldingsDto | undefined;
  readonly world: WorldPartyReadResponseDto;
  readonly freeMovement: WorldFreeMovementResponseDto | null;
  readonly freeMovementScope: FreeMovementScope;
  readonly freeMovementPending: boolean;
  readonly freeMovementMessage?: string;
  readonly travelBusy: boolean;
  readonly travelPending: boolean;
  readonly returnWindowOpen: boolean;
  readonly travelMessage?: string;
  readonly onTravel: (action: WorldTravelAction) => void;
  readonly onRetryTravel: () => void;
  readonly onRefreshWorld: () => void;
  readonly onRefreshCompany: () => void;
  readonly companyReadBusy: boolean;
  readonly companyReadMessage?: string;
  readonly companyReadFailed?: boolean;
  readonly onRefreshFreeMovement: () => void;
  readonly onFreeMovement: (action: FreeMovementAction) => void;
  readonly onRetryFreeMovement: () => void;
  readonly onSignOut: () => void;
  readonly companyActionPending: boolean;
  readonly companyActionBusy: boolean;
  readonly companyActionMessage?: string;
  readonly onRetryCompanyAction: () => void;
  readonly onGuardServiceCommand: (request: GuardCommand) => Promise<unknown>;
  readonly equipBusy: boolean;
  readonly equipMessage?: string;
  readonly onEquip: (characterId: string, item: CompanyHoldingsDto['items'][number]) => void;
  readonly onRepairItem: (itemId: string, kits?: number) => void;
  readonly onJoinFieldParty: (characterId: string) => void;
  readonly onDismiss?: (characterId: string) => void;
  readonly joinAttemptPending: boolean;
  readonly joinAttemptMessage?: string;
  readonly onRetryJoinFieldParty: () => void;
  readonly onToggleCamp: (pitch: boolean) => void;
  readonly placeSlot: (context: ContractVisitProps) => ReactNode;
  readonly battleSlot: ReactNode;
  /** No while a battle runs that this page has lost: the company then fights without its player. */
  readonly battleLinked?: boolean;
  /** What lies on the ground after a battle with a band. */
  readonly bandLoot?: (instanceId: string) => ReactNode;
  readonly onBandBattle?: (encounterId: string) => void;
}) {
  const surroundings = useSurroundings(
    `${props.world.publicRevision}:${props.world.party?.routeEpoch ?? ''}:${props.world.party?.location ?? ''}`,
  );
  const cartography =
    surroundings.status === 'ready' ? surroundings.reading.dto.map.cartography : undefined;
  const movement = useContinuousMovement(
    props.freeMovementScope,
    props.onRefreshWorld,
    props.world.party?.movementVersion !== 1 &&
      (props.world.schemaVersion === 1
        ? !props.world.route
        : !props.world.execution || props.world.execution.phase === 'COMPLETE') &&
      (Boolean(cartography) ||
        (surroundings.status === 'ready' && Boolean(surroundings.reading.dto.map.continuous))),
  );
  const party = props.world.party;
  const now = useNow(1000);
  const road = useRoadBand(
    props.company.companyId,
    Boolean(cartography) && props.company.runStatus !== 'GAME_OVER' && props.battleLinked !== false,
    props.onBandBattle,
  );
  const soundPoint = useRef<{ xFp: number; zFp: number } | null>(null);
  const archived = props.company.runStatus === 'GAME_OVER';
  const [tab, selectTab] = useState<Tab>(archived ? 'company' : (props.initialTab ?? 'travel'));
  const [returnHunt, setReturnHunt] = useState<string>();
  const [firstJob, setFirstJob] = useState<FirstJobReading>('loading');
  const [lesson, setLesson] = useState<{ characterId: string; itemId: string }>();
  const sidebar = useRef<HTMLElement>(null);
  const setTab = (next: Tab) => {
    setLesson(undefined);
    if (sidebar.current) sidebar.current.scrollTop = 0;
    if (next !== 'company') setReturnHunt(undefined);
    selectTab(next);
  };
  useEffect(() => {
    if (archived) setTab('company');
  }, [archived]);
  const [selected, setSelected] = useState<WorldAvailableDepartureDto | null>(null);
  const [selectedHex, setSelectedHex] = useState<{ readonly q: number; readonly r: number } | null>(
    null,
  );
  const [selectedHexPath, setSelectedHexPath] = useState<
    readonly { readonly q: number; readonly r: number }[] | undefined
  >();
  const [freeSiteTargeting, setFreeSiteTargeting] = useState(false);
  const [focusSiteId, setFocusSiteId] = useState<string | null>(null);
  const [placeFacts, setPlaceFacts] = useState<readonly ContractPlaceFact[]>([]);
  const [standing, setStanding] = useState<CompanyStandingDto>();
  const [situations, setSituations] = useState<readonly SettlementSituationDto[]>([]);
  const [siege, setSiege] = useState<SiegeDto>();
  const [warMemory, setWarMemory] = useState<WarMemoryDto>();
  const [companyGoals, setCompanyGoals] = useState<CompanyGoalsDto>();
  const [localHunts, setLocalHunts] = useState<ReadonlySet<string>>(new Set());
  const onLocalHunt = useCallback((instanceId: string, visible: boolean) => {
    setLocalHunts((previous) => {
      if (previous.has(instanceId) === visible) return previous;
      const next = new Set(previous);
      if (visible) next.add(instanceId);
      else next.delete(instanceId);
      return next;
    });
  }, []);
  const [millHunt, setMillHunt] = useState<MillHuntStatus>('absent');
  const [hasMillDirections, setHasMillDirections] = useState(false);
  const [terrainQuestTargets, setTerrainQuestTargets] = useState<
    readonly ContractTerrainTargetMarker[]
  >([]);
  const [buildingVisit, setBuildingVisit] = useState<ContractVisit | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  useEffect(() => {
    setPlaceFacts([]);
  }, [props.company.companyId]);

  const execution = props.world.schemaVersion === 2 ? props.world.execution : null;
  const legacyRoute = props.world.schemaVersion === 1 ? props.world.route : null;
  const freeMovement = props.freeMovement;
  const freeRoute = freeMovement?.movement?.status === 'MOVING' ? freeMovement.movement : null;
  const travelling = movement.current
    ? movement.current.mode === 'MOVING'
    : legacyRoute !== null ||
      (execution !== null && execution.phase !== 'COMPLETE') ||
      freeRoute !== null;

  useEffect(() => {
    setBuildingVisit(null);
    setReturnHunt(undefined);
  }, [party?.location, travelling, movement.current?.mode]);

  const placeRefreshRequired =
    movement.current?.mode === 'STATIONARY_SITE' &&
    movement.current.publicRevision !== props.world.publicRevision;
  // Any order of the company changes its revision. While it has not marched since both readings
  // agreed, it is still at the same place, and the open building must not be rebuilt.
  const settledAt = useRef<string>(undefined);
  const stand =
    movement.current?.mode === 'STATIONARY_SITE'
      ? `${movement.current.movementEpoch}:${party?.location ?? ''}`
      : undefined;
  if (stand && !placeRefreshRequired) settledAt.current = stand;
  const placeUncertain = placeRefreshRequired && settledAt.current !== stand;

  // A selection that the server no longer offers is dropped.
  const departures = props.world.availableDepartures ?? [];
  const selectedKey = selected ? departureKey(selected) : null;
  useEffect(() => {
    if (selectedKey && !departures.some((entry) => departureKey(entry) === selectedKey))
      setSelected(null);
  }, [departures, selectedKey]);

  // While on the road, the server worker advances the route; re-read it periodically.
  const { onRefreshWorld, onRefreshFreeMovement, travelBusy } = props;
  useEffect(() => {
    if (!placeRefreshRequired) return;
    const refresh = () => {
      if (!travelBusy) onRefreshWorld();
    };
    refresh();
    const id = setInterval(refresh, TRANSIT_REFRESH_MS);
    return () => clearInterval(id);
  }, [placeRefreshRequired, onRefreshWorld, travelBusy]);

  useEffect(() => {
    if (!travelling) return;
    const id = setInterval(() => {
      if (travelBusy) return;
      if (freeRoute) onRefreshFreeMovement();
      else onRefreshWorld();
    }, TRANSIT_REFRESH_MS);
    return () => clearInterval(id);
  }, [travelling, travelBusy, freeRoute, onRefreshFreeMovement, onRefreshWorld]);

  const atChapel = buildingVisit?.siteId === 'kamenny-brod' && buildingVisit.building === 'chapel';
  const { onRefreshCompany } = props;
  useEffect(() => {
    if (atChapel) onRefreshCompany();
  }, [atChapel, onRefreshCompany]);

  const field = props.company.characters.filter(
    ({ characterId, inFieldParty, knownStatus }) =>
      inFieldParty &&
      knownStatus === 'AVAILABLE' &&
      props.holdings?.people.some((person) => person.characterId === characterId && !person.fallen),
  );
  const kits = field.map((member) => departureKit(member, props.holdings?.items ?? []));
  const wearNext = nextToWear(kits);
  const outfit = useOutfitParty({
    next: wearNext,
    busy: props.equipBusy,
    refusal: props.equipMessage,
    onEquip: props.onEquip,
  });

  if (surroundings.status === 'loading') {
    return <div className="game-loading">Разворачиваем карту…</div>;
  }
  if (surroundings.status === 'unavailable') {
    return (
      <div className="game-loading" role="alert">
        Карта мира недоступна: нет связи с сервером. Повторим автоматически.
      </div>
    );
  }
  const reading = surroundings.reading;
  const map = reading.dto.map;
  const paintedPlayable =
    Boolean(cartography) &&
    props.world.party?.movementVersion !== 1 &&
    !legacyRoute &&
    (!execution || execution.phase === 'COMPLETE');
  const continuousPlayable =
    Boolean(map.continuous) &&
    props.world.party?.movementVersion !== 1 &&
    !legacyRoute &&
    (!execution || execution.phase === 'COMPLETE');
  // Positions are observations, never extrapolate them along a hidden path.
  const sightElapsed = Math.max(0, now - (reading.requestedAt ?? reading.receivedAt));
  const sightAge = Math.floor(sightElapsed / 1000);
  const freshSight = !surroundings.stale && sightElapsed < ROAD_SIGHT_MAX_AGE_MS;
  const watching = paintedPlayable && !archived;
  // The bands have their own fresher answer, so the slower survey of the road speaks of others only.
  const band = watching && road.isFresh(now) ? road.reading : undefined;
  const peopleInSight = band?.dto.bands.some(({ foes }) => !areWolves(foes));
  const roadSightings =
    watching && freshSight
      ? (reading.dto.roadSightings ?? []).filter(({ kind }) => !band || kind !== 'ARMED_GROUP')
      : [];
  // A slow request can make live orders unsafe, but the server may have sampled it just before receipt.
  const sightTime = Number(reading.dto.serverTimeMs) + Math.max(0, now - reading.receivedAt);
  const memories = watching
    ? (reading.dto.lastRoadSightings ?? []).filter(
        (record) =>
          Number(record.observedAtMs) <= sightTime &&
          sightTime < Number(record.expiresAtMs) &&
          !roadSightings.some(({ kind }) => kind === record.kind) &&
          // Whoever is in sight or beaten is no memory.
          !(record.kind === 'ARMED_GROUP' && (peopleInSight || band?.dto.truce?.reason === 'WIN')),
      )
    : [];
  const tick = estimatedTick(reading, now);
  const light = estimatedLight(reading, now);
  const msPerTick = Number(reading.dto.campaign.msPerTick);
  const ticksPerDay = Number(reading.dto.campaign.ticksPerDay);
  const siteName = (siteId: string) =>
    map.sites.find((site) => site.siteId === siteId)?.name ?? siteId;
  const approach =
    paintedPlayable &&
    movement.approach?.mapEdition === cartography?.mapEdition &&
    (!focusSiteId || focusSiteId === movement.approach?.siteId)
      ? movement.approach
      : undefined;
  const approachSite = approach && map.sites.find((site) => site.siteId === approach.siteId);
  const scouting =
    paintedPlayable && movement.scouting?.mapEdition === cartography?.mapEdition
      ? movement.scouting
      : undefined;
  const scoutSite = scouting && map.sites.find((site) => site.siteId === scouting.siteId);
  const stop = approachSite ? approach : scoutSite ? scouting : undefined;
  const markedTargets =
    stop &&
    !terrainQuestTargets.some(
      (target) =>
        target.mapEdition === stop.mapEdition && target.xFp === stop.xFp && target.zFp === stop.zFp,
    )
      ? [
          ...terrainQuestTargets,
          {
            label: 'Место остановки',
            mapEdition: stop.mapEdition,
            xFp: stop.xFp,
            zFp: stop.zFp,
          },
        ]
      : terrainQuestTargets;
  const travelTimeMs =
    movement.clock.current.serverMs + performance.now() - movement.clock.current.receivedAt;
  const secondsRemaining = Math.ceil(
    (Number(movement.current?.plan?.arrivesAtMs ?? 0) - travelTimeMs) / 1000,
  );
  const remaining = secondsRemaining > 0 ? formatTickDuration(secondsRemaining, 1000) : null;
  const goal = movement.current?.mode === 'MOVING' ? movement.current.plan?.goal : undefined;
  const acceptedDestination = goal && namedSiteAtPoint(map, goal);
  const confirmedMovement = !movement.unknown && !movement.busy ? movement.current : null;
  const travelFoodPersons =
    confirmedMovement?.mode === 'MOVING'
      ? confirmedMovement.plan?.travelModifiers?.additionalFoodPersons
      : confirmedMovement && typeof firstJob === 'object'
        ? firstJob.travelFoodPersons
        : undefined;
  const guestFood =
    confirmedMovement?.mode === 'MOVING' && travelFoodPersons
      ? `В пути на спасённых уходит ещё ${formatRations(travelFoodPersons)} в день.`
      : undefined;
  const journalSite = scoutSite ?? acceptedDestination;
  const questDestination =
    goal &&
    terrainQuestTargets.find(
      (target) =>
        target.mapEdition === cartography?.mapEdition &&
        String(target.xFp * 65_536) === goal.xMicroFp &&
        String(target.zFp * 65_536) === goal.zMicroFp,
    );
  const roadside =
    movement.current?.mode === 'STATIONARY_TERRAIN' &&
    terrainQuestTargets.find(
      (target) => target.atTarget && target.mapEdition === cartography?.mapEdition,
    );

  const halt =
    paintedPlayable && movement.current?.mode === 'STATIONARY_TERRAIN'
      ? movement.current.haltedJourney
      : undefined;
  const resumeSite = halt && map.sites.find((site) => site.siteId === halt.siteId);
  const reachable = new Set(travelling ? [] : departures.map((departure) => departure.toSiteId));
  const plannedEdgeIds = travelling
    ? (execution?.edgeIds ?? legacyRoute?.edgeIds ?? [])
    : (selected?.edgeIds ?? []);
  const plannedHexPath = selectedHex ? selectedHexPath : freeRoute?.path;
  const freePosition = freeRoute
    ? freePositionAt(freeRoute.path, freeRoute.startedAt, tick, freeRoute.ticksPerHex)
    : freeMovement?.party?.position.kind === 'TERRAIN'
      ? freeMovement.party.position
      : undefined;
  const marker = freePosition
    ? {
        at: { kind: 'TERRAIN' as const, ...freePosition },
        label: props.company.companyPresentation?.name ?? 'Ваш отряд',
      }
    : partyMarker(props.world, map, tick, props.company);
  const canVisit =
    !archived &&
    !travelling &&
    Boolean(party) &&
    (paintedPlayable || continuousPlayable
      ? movement.current?.mode === 'STATIONARY_SITE' && !placeUncertain
      : !movement.current || movement.current.mode === 'STATIONARY_SITE');
  const currentSite = canVisit
    ? map.sites.find((site) => site.siteId === party?.location)
    : undefined;
  // The request may straddle dawn. Wait for a new observation before showing the yard again.
  const localSight =
    freshSight &&
    currentSite &&
    reading.dto.observerSiteId === currentSite.siteId &&
    sightElapsed < Number(reading.dto.light.phaseMs) - Number(reading.dto.light.msIntoPhase);
  const observedHostiles = localSight
    ? (reading.dto.observedHostiles ?? []).filter((entry) => entry.siteId === currentSite.siteId)
    : [];
  const observedCompanies = localSight
    ? reading.dto.observedCompanies.filter((entry) => entry.siteId === currentSite.siteId)
    : [];
  const hostileSiteIds = new Set(observedHostiles.map((entry) => entry.siteId));
  const mill = cartography?.sites.find((site) => site.siteId === 'staraya-melnitsa');
  const showMillBearing =
    (hasMillDirections || millHunt === 'directions') &&
    paintedPlayable &&
    cartography?.mapEdition === 'porechye-atlas-lab-v1' &&
    currentSite?.siteId !== 'staraya-melnitsa' &&
    acceptedDestination?.siteId !== 'staraya-melnitsa' &&
    (!mill || (mill.source === 'CHART' && mill.questMarker && !mill.visited));
  const selectedSite = map.sites.find((site) => site.siteId === focusSiteId);
  // A place in the wilds has no scene to walk through: its look is told, and the map stays open.
  const wildLook = currentSite && lookup(`place.${currentSite.siteId}.look`);
  const visiting = tab === 'place' && currentSite && !wildLook;
  // By day nobody is seen where a pack comes at night. The open hunt here tells of it.
  const nightDanger =
    currentSite && localHunts.size > 0 && lookup(`place.${currentSite.siteId}.night`);
  const canEnter = Boolean(currentSite);
  const contractVisit =
    canEnter && buildingVisit?.siteId === currentSite?.siteId ? buildingVisit : null;
  const supplyBuilding: BuildingType = party?.location === 'severny-dvor' ? 'granary' : 'market';
  const supplyVenueName = BUILDINGS[supplyBuilding].name;
  const visitIssuer = (siteId: string, building: BuildingType, instanceId?: string) => {
    if (!canVisit || party?.location !== siteId) return;
    setFocusSiteId(siteId);
    setBuildingVisit({ siteId, building, ...(instanceId && { instanceId }) });
    setTab('place');
    requestAnimationFrame(() => focusContract(instanceId));
  };
  const canBuySupplies =
    props.company.runStatus === 'ACTIVE' &&
    Boolean(currentSite) &&
    ['kamenny-brod', 'bereznyak', 'severny-dvor', 'tikhaya-gat'].includes(party?.location ?? '');
  const openSupplies = () => {
    if (canBuySupplies && currentSite) visitIssuer(currentSite.siteId, supplyBuilding);
  };
  const firstKit =
    kits.find((kit) => kit.lessonItem?.slot === 'MAIN_HAND') ??
    kits.find((kit) => kit.lessonItem?.slot === 'OFF_HAND') ??
    kits.find((kit) => kit.lessonItem);
  const firstItem = firstKit?.lessonItem;
  const kitWarnings = kits
    .map((kit) => {
      const person = props.holdings?.people.find(
        ({ characterId }) => characterId === kit.member.characterId,
      );
      return { ...kit, risk: panicRisk(person), tired: tiredness(person) };
    })
    .filter(
      (kit) =>
        kit.risk ||
        kit.tired ||
        !kit.weapon ||
        kit.missing ||
        kit.conflict ||
        kit.unprotected ||
        kit.packed.length,
    );
  const damaged = kits.flatMap(({ armor }) =>
    armor.filter((item) => item.currentCondition < item.maximumCondition),
  );
  const openEquipment = (characterId?: string) => {
    const next =
      kits.find((kit) => !kit.weapon) ??
      kits.find((kit) => kit.missing || kit.conflict) ??
      kits.find((kit) => kit.packed.length) ??
      kits[0];
    const id = characterId ?? next?.member.characterId;
    setTab('company');
    requestAnimationFrame(() => {
      const card = id ? document.getElementById(rosterCardId(id)) : null;
      focusPanelTarget(card ?? document.getElementById('company-roster'));
    });
  };
  const openJournal = (instanceId?: string) => {
    setTab('place');
    setBuildingVisit(null);
    requestAnimationFrame(() => focusContract(instanceId));
  };
  const objectiveMap = paintedPlayable ? cartography : continuousPlayable ? map.continuous : null;
  const objectiveTravel =
    !archived && objectiveMap && movement.current && !movement.busy && !movement.unknown
      ? {
          mapEdition: objectiveMap.mapEdition,
          sites: new Set(map.sites.map(({ siteId }) => siteId)),
          ...(questDestination?.instanceId && {
            terrainDestination: {
              instanceId: questDestination.instanceId,
              progress: remaining ? `В пути ещё ${remaining}` : 'Прибываем…',
            },
          }),
          startTerrain: (xFp: number, zFp: number) => {
            setBuildingVisit(null);
            setFocusSiteId(null);
            setTab('travel');
            movement.send({
              kind: 'MOVE_TO',
              mapEdition: objectiveMap.mapEdition,
              target: { kind: 'TERRAIN', xFp, zFp },
            });
          },
          ...(journalSite && {
            destination: {
              siteId: journalSite.siteId,
              progress: scoutSite
                ? `${scoutSite.name} · ${remaining ? `до отметки ещё ${remaining}` : 'у отметки'}`
                : `${journalSite.name} · ${remaining ? `в пути ещё ${remaining}` : 'прибываем'}`,
            },
          }),
          start: (siteId: string) => {
            setBuildingVisit(null);
            setFocusSiteId(siteId);
            setTab('travel');
            movement.send({
              kind: 'MOVE_TO',
              mapEdition: objectiveMap.mapEdition,
              target: { kind: 'SITE', siteId },
            });
          },
        }
      : undefined;

  const nearestRefuge = () => {
    const from = movement.current?.point;
    if (!from || !cartography) return undefined;
    const known = map.sites
      .filter(({ kind }) => kind !== 'LANDMARK')
      .flatMap((site) => {
        const place = cartography.sites.find(({ siteId }) => siteId === site.siteId);
        return place ? [{ site, point: place.point }] : [];
      });
    const enemies = band?.dto.bands.map(({ point }) => point) ?? [];
    return refugeFrom(from, enemies, known)?.site;
  };
  const canAttack = objectiveTravel !== undefined && movement.current?.mode !== 'STATIONARY_SITE';
  const attackBand = async (bandId: string) => {
    const point = await road.attack(bandId);
    if (point)
      objectiveTravel?.startTerrain(
        Math.round(Number(point.xMicroFp) / 65_536),
        Math.round(Number(point.zMicroFp) / 65_536),
      );
  };

  const selectSite = (siteId: string) => {
    if (archived) return;
    if (movement.approach && movement.approach.siteId !== siteId) movement.cancelApproach();
    setBuildingVisit(null);
    if (freeSiteTargeting) {
      const site = map.sites.find((entry) => entry.siteId === siteId);
      if (site) {
        setSelectedHex({ q: site.q, r: site.r });
        setSelectedHexPath(undefined);
        setSelected(null);
        setFreeSiteTargeting(false);
        setTab('travel');
        return;
      }
    }
    setSelectedHex(null);
    setSelectedHexPath(undefined);
    setFocusSiteId(siteId);
    const options = departures.filter((departure) => departure.toSiteId === siteId);
    if (!travelling && options.length > 0) {
      const preferred = options.find((option) => option.purpose === 'NEW') ?? options[0]!;
      setSelected(preferred);
      setTab('travel');
    } else {
      setSelected(null);
      setTab(currentSite?.siteId === siteId ? 'place' : 'travel');
    }
  };

  return (
    <div
      className={`game-shell${light.phase === 'NIGHT' ? ' game-night' : ''}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        if (storyOpen) {
          event.stopPropagation();
          setStoryOpen(false);
          requestAnimationFrame(() => document.getElementById('story-entry')?.focus());
          return;
        }
        if (!contractVisit) return;
        event.stopPropagation();
        const building = contractVisit.building;
        setBuildingVisit(null);
        requestAnimationFrame(() =>
          document.querySelector<HTMLButtonElement>(`[data-building="${building}"]`)?.focus(),
        );
      }}
    >
      <div className="game-header">
        <header className="game-topbar">
          <a className="wordmark" href="/" aria-label="Warwrit">
            <span className="sigil" aria-hidden="true">
              <span>W</span>
            </span>
            <span className="wordmark-text">Warwrit</span>
          </a>
          <div className="topbar-company">
            <span className="topbar-name">
              {props.company.companyPresentation?.name ?? 'Компания без имени'}
            </span>
            {props.holdings && (
              <span className="topbar-money" title="Казна компании">
                {formatCrowns(props.holdings.cashQ)} кр.
              </span>
            )}
          </div>
          <WorldAmbience
            region={map.continuous}
            point={soundPoint}
            night={light.phase === 'NIGHT'}
            siteId={currentSite?.siteId ?? null}
          />
          <Clocks
            tick={tick}
            ticksPerDay={ticksPerDay}
            msPerTick={msPerTick}
            light={light}
            stale={surroundings.stale}
          />
          <ReportProblem screen={tab} />
          <button className="action action-quiet" type="button" onClick={props.onSignOut}>
            Выйти
          </button>
        </header>
        {props.companyActionMessage && (
          <div className="company-action-recovery" role="status">
            <span>{props.companyActionMessage}</span>{' '}
            {props.companyActionPending && (
              <button
                type="button"
                className="action"
                disabled={props.companyActionBusy}
                onClick={props.onRetryCompanyAction}
              >
                Повторить сохранённый приказ
              </button>
            )}
          </div>
        )}
        <section className="game-battle">{props.battleSlot}</section>
      </div>
      <div className="game-main">
        <div inert={archived} className={`map-frame${visiting ? ' map-frame-visiting' : ''}`}>
          {visiting && (
            <PlaceScene
              key={`${currentSite.siteId}:${travelling}:${party?.location ?? ''}`}
              siteId={currentSite.siteId}
              name={currentSite.name}
              facts={placeFacts.filter((fact) => fact.siteId === currentSite.siteId)}
              kind={currentSite.kind}
              night={light.phase === 'NIGHT'}
              canEnter={canEnter}
              inside={contractVisit?.building ?? null}
              onInside={(building) =>
                setBuildingVisit(building ? { siteId: currentSite.siteId, building } : null)
              }
              onMap={() => {
                setBuildingVisit(null);
                setTab('travel');
              }}
              onContracts={() => focusContract()}
              {...(atChapel &&
                props.holdings?.care?.chapelService &&
                !props.companyReadBusy && {
                  chapel: {
                    priceQ: props.holdings.care.chapelService.priceQ,
                    onCare: () => {
                      setTab('company');
                      requestAnimationFrame(() =>
                        focusPanelTarget(document.getElementById('company-care')),
                      );
                    },
                  },
                })}
              onEquipment={() => {
                const piece = damaged.find((item) => item.currentCondition === 0) ?? damaged[0];
                openEquipment(piece?.equippedBy ?? undefined);
              }}
            />
          )}
          {paintedPlayable ? (
            <PaintedMapCanvas
              key={`${props.company.companyId}:${cartography!.mapEdition}`}
              companyId={props.company.companyId}
              cartography={cartography!}
              onRefreshCartography={surroundings.refresh}
              sites={map.sites}
              selectedSiteId={focusSiteId}
              questTargets={archived ? [] : markedTargets}
              roadSightings={roadSightings}
              roadMemories={memories}
              regiments={archived ? [] : standingRegiments(situations, siege, cartography!.sites)}
              bands={(band?.dto.bands ?? []).map((seen) => ({
                bandId: seen.bandId,
                track: band!.tracks.get(seen.bandId)!,
                icon: areWolves(seen.foes) ? 'wildlife' : 'bandits',
                label: bandLabel(seen),
                description: bandDescription(seen),
                chasing: seen.pursuing,
                ...(canAttack && !seen.busy && { onAttack: () => void attackBand(seen.bandId) }),
              }))}
              current={movement.current}
              clock={movement.clock.current}
              night={light.phase === 'NIGHT'}
              onPosition={(point) => {
                soundPoint.current = point;
              }}
              onMove={(action) => {
                if (archived) return;
                if (action.kind === 'MOVE_TO') {
                  setFocusSiteId(action.target.kind === 'SITE' ? action.target.siteId : null);
                  setTab('travel');
                }
                movement.send(action);
              }}
              onSelectSite={selectSite}
            />
          ) : continuousPlayable && map.continuous ? (
            <ContinuousMapCanvas
              key={map.continuous.mapEdition}
              region={map.continuous}
              sites={map.sites}
              selectedSiteId={focusSiteId}
              current={movement.current}
              clock={movement.clock.current}
              night={light.phase === 'NIGHT'}
              onPosition={(point) => {
                soundPoint.current = point;
              }}
              observations={
                localSight ? { ...reading.dto, observedHostiles, observedCompanies } : null
              }
              onMove={(action) => {
                if (!archived) movement.send(action);
              }}
              onSelectSite={selectSite}
            />
          ) : (
            <>
              {' '}
              <WorldMapCanvas
                map={map}
                night={light.phase === 'NIGHT'}
                party={marker}
                observed={observedCompanies}
                hostileSiteIds={hostileSiteIds}
                reachableSiteIds={reachable}
                selectedSiteId={selected?.toSiteId ?? focusSiteId}
                plannedEdgeIds={plannedEdgeIds}
                selectedHex={selectedHex}
                {...(plannedHexPath === undefined ? {} : { plannedHexPath })}
                onSelectSite={selectSite}
                onSelectTerrain={(position) => {
                  setSelectedHex(position);
                  setSelectedHexPath(undefined);
                  setSelected(null);
                  setFocusSiteId(null);
                  setTab('travel');
                }}
                fallback={
                  <WorldMap
                    map={map}
                    night={light.phase === 'NIGHT'}
                    party={marker}
                    moving={travelling}
                    observed={observedCompanies}
                    hostileSiteIds={hostileSiteIds}
                    reachableSiteIds={reachable}
                    selectedSiteId={selected?.toSiteId ?? focusSiteId}
                    plannedEdgeIds={plannedEdgeIds}
                    {...(plannedHexPath === undefined ? {} : { plannedHexPath })}
                    onSelectSite={selectSite}
                  />
                }
              />
            </>
          )}
          <p className="map-legend" hidden={archived || Boolean(visiting)}>
            {map.regionName} ·{' '}
            {paintedPlayable || continuousPlayable
              ? `ПКМ — идти · ${paintedPlayable ? 'S или пробел' : 'S'} — остановиться · колесо — масштаб · ЛКМ — двигать карту`
              : 'Выберите поселение, чтобы проложить путь.'}
          </p>
        </div>

        <aside className="game-side" ref={sidebar}>
          <nav className="tabs" aria-label="Разделы">
            {!archived && (
              <TabButton tab="travel" current={tab} onSelect={setTab}>
                Путь
              </TabButton>
            )}
            <TabButton tab="place" current={tab} onSelect={setTab}>
              {archived ? 'Журнал' : 'Место'}
            </TabButton>
            <TabButton tab="company" current={tab} onSelect={setTab}>
              Отряд
            </TabButton>
            {returnHunt && tab === 'company' && currentSite && localHunts.has(returnHunt) && (
              <button
                type="button"
                className="tab return-hunt"
                title={lookup(`contract.${huntTextId(returnHunt)}.title`)}
                onClick={() => openJournal(returnHunt)}
              >
                ← К поручению
              </button>
            )}
          </nav>
          {band && (
            <RoadBandPanel
              road={band.dto}
              nowMs={Number(band.dto.serverTimeMs) + Math.max(0, now - band.receivedAt)}
              movement={movement.current}
              canOrder={objectiveTravel !== undefined}
              refuge={nearestRefuge()}
              message={road.message}
              unready={<UnreadyFighters kits={kitWarnings} />}
              onRefuge={(siteId) => objectiveTravel?.start(siteId)}
              onAttack={(bandId) => void attackBand(bandId)}
              loot={(instanceId) => props.bandLoot?.(instanceId)}
            />
          )}
          <div hidden={tab !== 'travel'}>
            {archived ? null : paintedPlayable || (continuousPlayable && map.continuous) ? (
              <section className="panel travel-panel" aria-label="Путешествие">
                <h2 className="panel-title">Путь</h2>
                {selectedSite &&
                  selectedSite.siteId !== currentSite?.siteId &&
                  selectedSite.siteId !== journalSite?.siteId &&
                  selectedSite.siteId !== resumeSite?.siteId &&
                  selectedSite.siteId !== approachSite?.siteId && (
                    <>
                      <p className="state-note">На карте выбрано: {selectedSite.name}</p>
                      <button
                        type="button"
                        className="action action-primary"
                        disabled={
                          !objectiveTravel ||
                          surroundings.stale ||
                          placeRefreshRequired ||
                          props.company.runStatus !== 'ACTIVE'
                        }
                        onClick={() => objectiveTravel?.start(selectedSite.siteId)}
                      >
                        {travelling ? 'Сменить цель' : 'Выступить'} · {selectedSite.name}
                      </button>
                    </>
                  )}
                <p className="travel-status">
                  {movement.current?.mode === 'MOVING'
                    ? remaining
                      ? `Отряд движется. Осталось ${remaining}.`
                      : 'Прибываем…'
                    : movement.current?.mode === 'STATIONARY_SITE'
                      ? currentSite
                        ? `Вы здесь — ${currentSite.name}.`
                        : 'Отряд в поселении.'
                      : movement.current
                        ? 'Отряд остановился.'
                        : 'Сверяем положение отряда…'}
                </p>
                {movement.current?.mode === 'MOVING' && movement.current.plan && (
                  <p className="state-note">
                    {scoutSite
                      ? `Разведываем путь. Цель — ${scoutSite.name}. У отметки отряд остановится и будет ждать приказа.`
                      : `Цель перехода — ${acceptedDestination?.name ?? questDestination?.label ?? 'точка на местности'}.`}
                    {guestFood && ` ${guestFood}`}
                    {
                      ' Если закроете игру, отряд продолжит путь. Нападут в дороге — бойцы будут драться без вас, а потом пойдут дальше.'
                    }
                  </p>
                )}
                {movement.current?.mode === 'STATIONARY_TERRAIN' && (
                  <p className="state-note">
                    Если закроете игру здесь, на отряд могут напасть. В поселении его не тронут.
                  </p>
                )}
                <RoadObservation
                  key={props.company.companyId}
                  sightings={roadSightings}
                  age={sightAge}
                  observedAt={Number(reading.dto.serverTimeMs)}
                  movement={movement.current}
                  canOrder={
                    !movement.busy && !movement.unknown && props.company.runStatus === 'ACTIVE'
                  }
                  onWalk={(xFp, zFp) => objectiveTravel?.startTerrain(xFp, zFp)}
                />
                {memories.map(({ kind, observedAtMs }) => (
                  <p className="road-memory" key={kind}>
                    {kind === 'PATROL' ? 'Дозор видели' : 'Вооружённый отряд видели'}{' '}
                    {formatTickDuration(sightTime - Number(observedAtMs), 1)} назад.
                  </p>
                ))}
                {halt && !roadSightings.length && !memories.length && !peopleInSight && (
                  <p className="state-note">
                    {!freshSight
                      ? 'Пока не удалось осмотреть дорогу.'
                      : 'Дозора и вооружённых людей не видно.'}
                  </p>
                )}
                {halt && resumeSite && (
                  <section aria-label="Прерванный переход">
                    <p className="state-note">
                      По прежнему пути ещё около {formatTickDuration(Number(halt.remainingMs), 1)}.{' '}
                      {freshSight && lightMargin(Number(halt.remainingMs), light)}
                    </p>
                    <button
                      type="button"
                      className="action"
                      disabled={!objectiveTravel || props.company.runStatus !== 'ACTIVE'}
                      onClick={() => objectiveTravel?.start(resumeSite.siteId)}
                    >
                      Продолжить путь · {resumeSite.name} →
                    </button>
                  </section>
                )}
                {map.continuous && (
                  <MovementTerrain
                    current={movement.current}
                    region={map.continuous}
                    serverMs={travelTimeMs}
                  />
                )}
                {movement.current?.mode === 'MOVING' && (
                  <button
                    className="action"
                    disabled={movement.busy || movement.unknown}
                    onClick={() => movement.send({ kind: 'STOP' })}
                  >
                    {roadSightings.length ? 'Остановиться и понаблюдать' : 'Остановиться'}
                  </button>
                )}
                {movement.busy && <p role="status">Отправляем приказ…</p>}
                {movement.unknown && (
                  <button className="action" onClick={movement.retry}>
                    Повторить сохранённый приказ
                  </button>
                )}
                {approachSite && (
                  <div className="travel-approach" role="group" aria-label="Разведка пути">
                    <p role="status">
                      Цель перехода — {approachSite.name}. Путь до цели не разведан. До отметки
                      можно дойти, но оттуда может не быть прохода.
                    </p>
                    <button
                      className="action"
                      disabled={movement.busy || movement.unknown}
                      onClick={movement.confirmApproach}
                    >
                      Идти до отметки
                    </button>
                    <button className="action" onClick={movement.cancelApproach}>
                      Отмена
                    </button>
                  </div>
                )}
                {movement.message && (
                  <p className="travel-error" role="alert">
                    {movement.message}
                  </p>
                )}
                {paintedPlayable && props.company.runStatus === 'ACTIVE' && (
                  <FirstSteps
                    key={JSON.stringify([
                      props.freeMovementScope.accountId,
                      props.company.companyId,
                    ])}
                    accountId={props.freeMovementScope.accountId}
                    companyId={props.company.companyId}
                    siteId={currentSite?.siteId}
                    travelling={travelling}
                    destinationSiteId={scoutSite ? undefined : objectiveTravel?.destination?.siteId}
                    job={firstJob}
                    onJournal={openJournal}
                    onVisitIssuer={visitIssuer}
                    retryEquipment={
                      currentSite && props.companyReadFailed ? props.onRefreshCompany : undefined
                    }
                    equipment={
                      currentSite &&
                      !props.equipBusy &&
                      !props.companyReadBusy &&
                      firstKit &&
                      firstItem
                        ? {
                            name: rosterName(firstKit.member),
                            item: itemTitle(firstItem),
                            open: () => {
                              const characterId = firstKit.member.characterId;
                              openEquipment(characterId);
                              setLesson({ characterId, itemId: firstItem.itemId });
                            },
                          }
                        : undefined
                    }
                  />
                )}
                {showMillBearing && (
                  <aside className="travel-bearing" aria-label="Дорога к Старой мельнице">
                    {lookup('contract.ci.m1.mill-worker.01.directions')}
                  </aside>
                )}
                {roadside && (
                  <button
                    type="button"
                    className="action"
                    onClick={() => openJournal(roadside.instanceId)}
                  >
                    К поручению «{roadside.label}» →
                  </button>
                )}
                {observedHostiles.length > 0 && currentSite && (
                  <div className="local-look">
                    <p>
                      {currentSite.name} · {nearbyKinds(observedHostiles)}
                    </p>
                    <button
                      type="button"
                      className="quiet-action"
                      onClick={() => {
                        setBuildingVisit(null);
                        setTab('place');
                        requestAnimationFrame(() =>
                          focusPanelTarget(document.getElementById('local-sightings')),
                        );
                      }}
                    >
                      Осмотреть окрестности
                    </button>
                  </div>
                )}
                {currentSite && (
                  <button
                    type="button"
                    className="action"
                    onClick={() =>
                      currentSite.kind === 'LANDMARK' && !observedHostiles.length
                        ? setTab('place')
                        : openJournal()
                    }
                  >
                    {currentSite.kind === 'LANDMARK'
                      ? observedHostiles.length
                        ? 'Журнал отряда'
                        : 'Осмотреть место'
                      : 'Поручения и услуги'}
                  </button>
                )}
                {paintedPlayable &&
                  currentSite &&
                  props.holdings &&
                  props.company.runStatus === 'ACTIVE' && (
                    <DepartureReview
                      company={props.company}
                      travelFoodPersons={travelFoodPersons}
                      holdings={props.holdings}
                      kits={kits}
                      repairStock={damaged.length ? wagonRepairStock(props.holdings) : undefined}
                      onRoster={openEquipment}
                      outfit={
                        <OutfitPartyButton
                          outfit={outfit}
                          offered={
                            wearNext !== undefined &&
                            kits.reduce((sum, kit) => sum + kit.packed.length, 0) > 1
                          }
                          busy={props.equipBusy}
                          refusal={props.equipMessage}
                        />
                      }
                      {...(canBuySupplies && { onSupplies: openSupplies, venue: supplyVenueName })}
                    />
                  )}
                <p className="state-note">
                  {travelling
                    ? 'Чтобы свернуть с пути, выберите другое место и нажмите «Сменить цель».'
                    : 'Выберите место и нажмите «Выступить». В пути можно сменить цель.'}
                </p>
              </section>
            ) : (
              <>
                {' '}
                <TravelPanel
                  world={props.world}
                  map={map}
                  currentTick={tick}
                  msPerTick={msPerTick}
                  selected={selected}
                  busy={props.travelBusy}
                  pendingAttempt={props.travelPending}
                  returnWindowOpen={props.returnWindowOpen}
                  {...(props.travelMessage === undefined ? {} : { message: props.travelMessage })}
                  onSelect={(departure) => {
                    setSelected(departure);
                    if (departure) setFocusSiteId(departure.toSiteId);
                  }}
                  onTravel={(action) => {
                    props.onTravel(action);
                    setSelected(null);
                  }}
                  onRetry={props.onRetryTravel}
                  onRefresh={props.onRefreshWorld}
                />
                <FreeMovementPanel
                  map={map}
                  current={props.freeMovement}
                  destination={selectedHex}
                  scope={props.freeMovementScope}
                  msPerTick={msPerTick}
                  busy={props.travelBusy}
                  pending={props.freeMovementPending}
                  {...(props.freeMovementMessage === undefined
                    ? {}
                    : { message: props.freeMovementMessage })}
                  onDestination={setSelectedHex}
                  onPreviewPath={setSelectedHexPath}
                  siteTargeting={freeSiteTargeting}
                  onSiteTargeting={setFreeSiteTargeting}
                  onMove={(action) => {
                    props.onFreeMovement(action);
                    setSelectedHex(null);
                    setSelectedHexPath(undefined);
                  }}
                  onRetry={props.onRetryFreeMovement}
                />
              </>
            )}
          </div>
          <div hidden={tab !== 'place'}>
            <section
              className="panel place-panel"
              aria-label="Место"
              hidden={archived || Boolean(contractVisit)}
            >
              {currentSite ? (
                <>
                  <h2 className="panel-title">{currentSite.name}</h2>
                  <p className="place-kind">
                    {siteKindLabel(currentSite.kind, currentSite.danger === 'DANGEROUS')}
                  </p>
                  {wildLook && <p>{wildLook}</p>}
                  <p className="state-note">Ваш отряд здесь.</p>
                  {currentSite.siteId === 'severny-dvor' &&
                    canVisit &&
                    !contractVisit &&
                    party?.location === 'severny-dvor' && (
                      <>
                        <button
                          id="story-entry"
                          aria-describedby={storyOpen ? undefined : 'story-sequence'}
                          className="quiet-action story-entry"
                          type="button"
                          aria-expanded={storyOpen}
                          aria-controls="cache-disclosure-story"
                          onClick={() => {
                            setStoryOpen(!storyOpen);
                            if (!storyOpen)
                              requestAnimationFrame(() => {
                                const panel = document.getElementById('cache-disclosure-story');
                                panel?.scrollIntoView({ block: 'start' });
                                panel?.focus({ preventScroll: true });
                              });
                          }}
                        >
                          {lookup(
                            `story.sm.m1.cache-disclosure.01.ui.${storyOpen ? 'hide' : 'open'}`,
                          )}
                        </button>
                        {!storyOpen && (
                          <p id="story-sequence" className="state-note">
                            {lookup('story.sm.m1.cache-disclosure.01.ui.sequence')}
                          </p>
                        )}
                      </>
                    )}
                  {storyOpen &&
                    currentSite?.siteId === 'severny-dvor' &&
                    canVisit &&
                    !contractVisit &&
                    party?.location === 'severny-dvor' && (
                      <div id="cache-disclosure-story" tabIndex={-1}>
                        <StoryPanel
                          key={`${props.freeMovementScope.accountId}:${props.freeMovementScope.companyId}`}
                          scope={props.freeMovementScope}
                          lightPhase={light.phase}
                          onRefreshCompany={props.onRefreshCompany}
                          onVisitElder={() => {
                            setStoryOpen(false);
                            visitIssuer(currentSite.siteId, 'elder', 'ci.m1.mill-worker.01');
                          }}
                          onClose={() => {
                            setStoryOpen(false);
                            requestAnimationFrame(() =>
                              document.getElementById('story-entry')?.focus(),
                            );
                          }}
                        />
                      </div>
                    )}
                  {!travelling && party?.location === currentSite.siteId && (
                    <div className="camp-row">
                      {props.holdings?.fieldCamp ? (
                        <>
                          <p className="state-note">
                            Отряд стоит лагерем: еду добывают на месте, пайки не тратятся. Чтобы
                            выступить, сверните лагерь.
                          </p>
                          <button
                            type="button"
                            className="quiet-action"
                            disabled={props.equipBusy}
                            onClick={() => props.onToggleCamp(false)}
                          >
                            Свернуть лагерь
                          </button>
                        </>
                      ) : !localSight ? null : observedHostiles.length ? (
                        <p className="state-note">Враги рядом. Здесь нельзя разбить лагерь.</p>
                      ) : nightDanger ? (
                        <p className="state-note">{nightDanger}</p>
                      ) : (
                        <button
                          type="button"
                          className="quiet-action"
                          disabled={props.equipBusy}
                          onClick={() => props.onToggleCamp(true)}
                        >
                          Разбить лагерь
                        </button>
                      )}
                    </div>
                  )}
                  {localSight ? (
                    <>
                      <LocalSightings
                        observed={observedHostiles}
                        localHunts={localHunts}
                        onOpen={focusContract}
                      />
                      {wildLook && !observedHostiles.length && (
                        <p className="state-note">Врагов сейчас не видно.</p>
                      )}
                      <ObservedCompanies observed={observedCompanies} />
                    </>
                  ) : (
                    <p className="state-note">
                      {surroundings.stale
                        ? 'Не удалось осмотреть окрестности. Попробуем ещё раз.'
                        : 'Осматриваем окрестности…'}
                    </p>
                  )}
                  <SettlementNews
                    situations={situations}
                    siege={siege}
                    siteId={currentSite.siteId}
                  />
                  <WarNews memory={warMemory} />
                  <SettlementMemory standing={standing} siteId={currentSite.siteId} />
                  {!archived && (
                    <GoalReminder
                      goals={companyGoals}
                      onOpen={() => {
                        setTab('company');
                        requestAnimationFrame(() =>
                          focusPanelTarget(document.getElementById('company-goals')),
                        );
                      }}
                    />
                  )}
                </>
              ) : (
                <>
                  <h2 className="panel-title">Текущее место</h2>
                  <p className="state-note">
                    {travelling
                      ? 'Отряд в пути. Поселение можно открыть после прибытия.'
                      : (paintedPlayable || continuousPlayable) &&
                          (!movement.current || placeUncertain)
                        ? 'Сверяем положение отряда…'
                        : 'Отряд вне поселения. Здания и услуги доступны после прибытия.'}
                  </p>
                </>
              )}
            </section>
            <div id="place-contracts" tabIndex={-1}>
              <p className="state-note">
                {archived
                  ? 'Журнал компании'
                  : contractVisit
                    ? placeFacts.some(
                        (fact) =>
                          fact.siteId === contractVisit.siteId &&
                          fact.closedBuilding === contractVisit.building,
                      )
                      ? `${BUILDINGS[contractVisit.building].name} · закрыто`
                      : contractVisit.siteId === 'staraya-melnitsa'
                        ? 'Двор мельницы'
                        : `Разговоры · ${BUILDINGS[contractVisit.building].name}`
                    : `Наводки и журнал отряда · ${currentSite?.name ?? (travelling ? 'в пути' : 'на местности')}`}
              </p>
              {contractVisit && (
                <button type="button" className="quiet-action" onClick={() => openJournal()}>
                  Журнал отряда →
                </button>
              )}
              {contractVisit?.building === supplyBuilding && (
                <SupplyShop
                  key={`${props.company.companyId}:${contractVisit.siteId}`}
                  travelFoodPersons={travelFoodPersons}
                  company={props.company}
                  holdings={props.holdings}
                  siteId={contractVisit.siteId}
                  herbsRemoved={placeFacts.some(
                    (fact) => fact.siteId === contractVisit.siteId && fact.herbsRemoved,
                  )}
                  venueName={supplyVenueName}
                  onPurchased={props.onRefreshWorld}
                />
              )}
              {contractVisit?.building === 'market' && contractVisit.siteId === 'kamenny-brod' && (
                <>
                  <GearShop
                    key={`gear:${props.company.companyId}`}
                    company={props.company}
                    holdings={props.holdings}
                    campaignClock={{ tick, msPerTick }}
                    onPurchased={props.onRefreshWorld}
                    equipBusy={props.equipBusy}
                    equipMessage={props.equipMessage}
                    onEquip={props.onEquip}
                  />
                  <ArmorLining
                    key={`lining:${props.company.companyId}`}
                    company={props.company}
                    holdings={props.holdings}
                    onLined={props.onRefreshWorld}
                  />
                  <EquipmentTrader
                    key={`${props.freeMovementScope.accountId}:${props.freeMovementScope.companyId}:kamenny-brod`}
                    scope={props.freeMovementScope}
                    companyRevision={props.company.revision}
                    onRefreshCompany={props.onRefreshCompany}
                  />
                </>
              )}
              {contractVisit?.building === 'watch' && contractVisit.siteId === 'kamenny-brod' && (
                <CoursePanel
                  key={`${props.freeMovementScope.accountId}:${props.company.companyId}:kamenny-brod-course`}
                  accountId={props.freeMovementScope.accountId}
                  company={props.company}
                  holdings={props.holdings}
                  onRefresh={props.onRefreshCompany}
                />
              )}
              {props.placeSlot({
                ...(movement.current?.mode === 'STATIONARY_TERRAIN' && {
                  terrainStopEpoch: movement.current.movementEpoch,
                }),
                campaignClock: { tick, msPerTick },
                companyRunEnded: archived,
                millHuntInJournal: millHunt !== 'absent',
                onMillHuntChange: setMillHunt,
                onLocalHunt,
                renderHuntEquipment: (instanceId) =>
                  props.companyReadFailed ? (
                    <button className="quiet-action" type="button" onClick={props.onRefreshCompany}>
                      Не удалось проверить снаряжение. Повторить
                    </button>
                  ) : currentSite &&
                    !props.companyReadBusy &&
                    !props.equipBusy &&
                    kitWarnings.length > 0 ? (
                    <div className="hunt-equipment">
                      <h3 className="panel-subtitle">Перед боем</h3>
                      {kitWarnings.some((kit) => kit.risk) && (
                        <p className="person-warning">
                          В панике боец не может атаковать или применять приёмы.
                        </p>
                      )}
                      <ArmorAdvice kits={kitWarnings} />
                      {kitWarnings.map(
                        ({
                          member,
                          weapon,
                          shield,
                          missing,
                          conflict,
                          unprotected,
                          packed,
                          risk,
                          tired,
                        }) => (
                          <button
                            className="departure-fighter"
                            type="button"
                            key={member.characterId}
                            onClick={() => {
                              setBuildingVisit(null);
                              setReturnHunt(instanceId);
                              openEquipment(member.characterId);
                            }}
                          >
                            <CompanyPortrait
                              member={member}
                              founder={member.characterId === props.company.founderId}
                            />
                            <span>
                              <strong>{rosterName(member)}</strong>
                              {risk && <span className="person-warning"> · {risk}</span>}
                              {tired && <span className="person-warning"> · {tired}</span>}
                              {!weapon && (
                                <span className="person-warning">
                                  {shield
                                    ? ' · с одним щитом в бой не пустят'
                                    : ' · будет драться кулаками'}
                                </span>
                              )}
                              {conflict && (
                                <span className="person-warning">
                                  {' '}
                                  · с этим оружием и щитом в бой не пустят
                                </span>
                              )}
                              {missing && (
                                <span className="person-warning">
                                  {' '}
                                  · для боя возьмите {missing}
                                </span>
                              )}
                              {unprotected && (
                                <span className="person-warning"> · доспех не защищает</span>
                              )}
                              {packed.length > 0 && <span> · В сумке: {packed.join(', ')}</span>}
                            </span>
                          </button>
                        ),
                      )}
                    </div>
                  ) : null,
                onMillDirections: setHasMillDirections,
                lightPhase: light.phase,
                restingFighters: field
                  .filter(({ characterId }) =>
                    props.holdings?.people.some(
                      (person) =>
                        person.characterId === characterId &&
                        person.recovery?.assignment === 'RECOVERY',
                    ),
                  )
                  .map((member) => member.name),
                visit: contractVisit,
                onPlaceFacts: setPlaceFacts,
                onStanding: setStanding,
                onSituations: setSituations,
                onSiege: setSiege,
                onWarMemory: setWarMemory,
                onGoals: setCompanyGoals,
                onFirstJob: setFirstJob,
                onTerrainTargets: setTerrainQuestTargets,
                canVisit,
                onVisitIssuer: visitIssuer,
                onJournal: openJournal,
                ...(objectiveTravel && { objectiveTravel }),
              })}
            </div>
          </div>
          <div hidden={tab !== 'company'}>
            {archived && movement.unknown && (
              <button
                type="button"
                className="action"
                disabled={movement.busy}
                onClick={movement.retry}
              >
                Повторить сохранённый приказ о движении
              </button>
            )}
            {archived && props.travelPending && (
              <button
                type="button"
                className="action"
                disabled={props.travelBusy}
                onClick={props.onRetryTravel}
              >
                Повторить сохранённый приказ о переходе
              </button>
            )}
            {archived && props.freeMovementPending && (
              <button
                type="button"
                className="action"
                disabled={props.travelBusy}
                onClick={props.onRetryFreeMovement}
              >
                Повторить сохранённый приказ на местности
              </button>
            )}
            {props.joinAttemptPending && (
              <div role="status" className="travel-error">
                <p>
                  {props.joinAttemptMessage ??
                    'Результат присоединения неизвестен. Повторите тот же приказ.'}
                </p>
                <button
                  type="button"
                  className="action action-quiet"
                  disabled={props.equipBusy}
                  onClick={props.onRetryJoinFieldParty}
                >
                  Повторить тот же приказ
                </button>
              </div>
            )}
            {!props.joinAttemptPending && props.joinAttemptMessage && (
              <p role="status" className="travel-error">
                {props.joinAttemptMessage}
              </p>
            )}
            <CompanyPanel
              accountId={props.freeMovementScope.accountId}
              guestFood={guestFood}
              travelFoodPersons={travelFoodPersons}
              {...(lesson &&
                !archived &&
                currentSite &&
                !props.companyReadFailed && {
                  lesson: {
                    ...lesson,
                    onBack: () => {
                      setTab('travel');
                      requestAnimationFrame(() =>
                        focusPanelTarget(document.getElementById('first-steps-toggle')),
                      );
                    },
                  },
                })}
              onRefreshItems={props.onRefreshCompany}
              refreshBusy={props.companyReadBusy}
              {...(props.companyReadMessage === undefined
                ? {}
                : { refreshMessage: props.companyReadMessage })}
              company={props.company}
              standing={standing}
              goals={companyGoals}
              onGoals={setCompanyGoals}
              warMemory={warMemory}
              holdings={props.holdings}
              ticksPerDay={ticksPerDay}
              msPerTick={msPerTick}
              supplyVenueName={supplyVenueName}
              payrollSiteId={currentSite?.siteId ?? null}
              {...(currentSite &&
                objectiveTravel &&
                !travelBusy &&
                !props.companyActionPending &&
                !props.equipBusy && { objectiveTravel })}
              canBuySupplies={canBuySupplies}
              {...(currentSite?.siteId === 'kamenny-brod' && {
                onVisitWatch: () => visitIssuer('kamenny-brod', 'watch'),
              })}
              onBuySupplies={openSupplies}
              equipBusy={props.equipBusy}
              equipmentLocation={
                travelling
                  ? 'moving'
                  : movement.current?.mode === 'STATIONARY_TERRAIN'
                    ? 'terrain'
                    : canVisit
                      ? 'site'
                      : 'checking'
              }
              companyActionPending={props.companyActionPending}
              {...(props.companyActionMessage === undefined
                ? {}
                : { companyActionMessage: props.companyActionMessage })}
              onRetryCompanyAction={props.onRetryCompanyAction}
              onGuardServiceCommand={props.onGuardServiceCommand}
              {...(props.equipMessage === undefined ? {} : { equipMessage: props.equipMessage })}
              onEquip={props.onEquip}
              onRepairItem={props.onRepairItem}
              onJoinFieldParty={props.onJoinFieldParty}
              onDismiss={props.onDismiss}
            />
          </div>
        </aside>
      </div>

      <footer className="game-footer">
        Локальная альфа ·{' '}
        {archived
          ? 'путь компании завершён'
          : movement.current
            ? movement.current.mode === 'MOVING'
              ? 'отряд в пути'
              : movement.current.mode === 'STATIONARY_TERRAIN'
                ? 'отряд в местности'
                : currentSite
                  ? `стоянка: ${currentSite.name}`
                  : 'отряд остановился'
            : travelling && marker?.at.kind === 'ROAD'
              ? `в пути к ${siteName(marker.at.toSiteId)}`
              : party
                ? `стоянка: ${siteName(party.location)}`
                : 'без партии'}
      </footer>
    </div>
  );
}

function TabButton(props: {
  readonly tab: Tab;
  readonly current: Tab;
  readonly onSelect: (tab: Tab) => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tab${props.current === props.tab ? ' tab-active' : ''}`}
      aria-pressed={props.current === props.tab}
      onClick={() => props.onSelect(props.tab)}
    >
      {props.children}
    </button>
  );
}

function freePositionAt(
  path: readonly { readonly q: number; readonly r: number }[],
  startedAt: string,
  tick: number,
  ticksPerHex: number,
): { readonly q: number; readonly r: number } {
  const index = Math.min(
    path.length - 1,
    Math.max(0, Math.floor((tick - Number(startedAt)) / ticksPerHex)),
  );
  return path[index] ?? path[0] ?? { q: 0, r: 0 };
}

function ObservedCompanies(props: {
  readonly observed: WorldSurroundingsDto['observedCompanies'];
}) {
  if (props.observed.length === 0)
    return <p className="state-note">Других компаний здесь не видно.</p>;
  return (
    <>
      <h3 className="panel-subtitle">Здесь же стоят</h3>
      <ul className="supplies">
        {props.observed.map((entry, index) => (
          <li key={`${entry.companyName}:${index}`}>
            <span>{knownCompanyName(entry)}</span>
            <span>{entry.memberCount} чел.</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Clocks(props: {
  readonly tick: number;
  readonly ticksPerDay: number;
  readonly msPerTick: number;
  readonly light: ReturnType<typeof estimatedLight>;
  readonly stale: boolean;
}) {
  const day = Math.floor(props.tick / props.ticksPerDay) + 1;
  const dayLeft = day * props.ticksPerDay - props.tick;
  const left = Math.ceil(props.light.msLeft / 1000);
  const minutes = Math.floor(left / 60);
  const seconds = (left % 60).toString().padStart(2, '0');
  return (
    <div className="clocks" aria-label="Время мира">
      <span className="clock" title="День кампании длится 6 часов">
        День {day} · ещё {formatTickDuration(dayLeft, props.msPerTick)}
      </span>
      <span
        className={`clock clock-light clock-${props.light.phase.toLowerCase()}`}
        title="Свет: 10 минут дня и 5 минут ночи, отдельно от дня кампании"
      >
        {props.light.phase === 'DAY' ? '☀ Светло' : '☾ Темно'} · ещё {minutes}:{seconds}
      </span>
      {props.stale && (
        <span className="clock clock-stale" role="status">
          нет связи
        </span>
      )}
    </div>
  );
}

function partyMarker(
  world: WorldPartyReadResponseDto,
  map: SurroundingsReading['dto']['map'],
  tick: number,
  company: CompanySummaryDto,
): PartyMarker | null {
  const party = world.party;
  if (!party) return null;
  const label = company.companyPresentation?.name ?? 'Ваш отряд';
  const ticksOf = (edgeId: string) =>
    map.edges.find((edge) => edge.edgeId === edgeId)?.travelTicks ?? 1;
  const otherEnd = (edgeId: string, from: string) => {
    const edge = map.edges.find((entry) => entry.edgeId === edgeId);
    if (!edge) return from;
    return edge.fromSiteId === from ? edge.toSiteId : edge.fromSiteId;
  };

  if (world.schemaVersion === 2 && world.execution && world.execution.phase !== 'COMPLETE') {
    const execution = world.execution;
    const edgeId = execution.edgeIds[execution.nextEdgeIndex];
    if (execution.phase !== 'IN_TRANSIT' || !edgeId || !execution.activeSegment)
      return { at: { kind: 'SITE', siteId: execution.currentSiteId }, label };
    const length = ticksOf(edgeId);
    const left = Number(execution.activeSegment.dueTick) - tick;
    return {
      at: {
        kind: 'ROAD',
        fromSiteId: execution.currentSiteId,
        toSiteId: otherEnd(edgeId, execution.currentSiteId),
        progress: 1 - left / length,
      },
      label,
    };
  }
  if (world.schemaVersion === 1 && world.route) {
    const route = world.route;
    const started = Number(route.startedAt);
    const total = Math.max(1, Number(route.dueTick) - started);
    let travelled = Math.min(total, Math.max(0, tick - started));
    let at = party.location;
    for (const edgeId of route.edgeIds) {
      const length = ticksOf(edgeId);
      const next = otherEnd(edgeId, at);
      if (travelled < length)
        return {
          at: { kind: 'ROAD', fromSiteId: at, toSiteId: next, progress: travelled / length },
          label,
        };
      travelled -= length;
      at = next;
    }
    return { at: { kind: 'SITE', siteId: at }, label };
  }
  return { at: { kind: 'SITE', siteId: party.location }, label };
}

function lightMargin(remainingMs: number, light: ReturnType<typeof estimatedLight>) {
  const spareSeconds = Math.floor((light.msLeft - remainingMs) / 1000);
  if (light.phase === 'NIGHT')
    return spareSeconds > 0 ? 'Пока успеваете до рассвета.' : 'В пути рассветёт.';
  return spareSeconds > 0
    ? `Чтобы прийти засветло, можно ждать ещё ${formatTickDuration(spareSeconds, 1000)}.`
    : 'В пути вас застанет ночь.';
}

function namedSiteAtPoint(
  map: WorldSurroundingsDto['map'],
  point: { readonly xMicroFp: string; readonly zMicroFp: string },
) {
  const continuous = map.continuous?.sites.find(
    ({ anchorFp }) =>
      String(anchorFp.xFp * 65_536) === point.xMicroFp &&
      String(anchorFp.zFp * 65_536) === point.zMicroFp,
  );
  const charted = map.cartography?.sites.find(
    ({ point: sitePoint }) =>
      sitePoint.xMicroFp === point.xMicroFp && sitePoint.zMicroFp === point.zMicroFp,
  );
  const siteId = continuous?.siteId ?? charted?.siteId;
  return map.sites.find((site) => site.siteId === siteId);
}

function departureKit(
  member: CompanySummaryDto['characters'][number],
  items: CompanyHoldingsDto['items'],
) {
  const gear = items.filter((item) => item.equippedBy === member.characterId);
  const armor = gear.filter((item) => item.slot === 'HEAD' || item.slot === 'BODY');
  const weapon = gear.find((item) => item.slot === 'MAIN_HAND');
  const shield = gear.find((item) => item.slot === 'OFF_HAND');
  const conflict = shieldConflicts(weapon, shield);
  const missing =
    weapon?.requiresOffHand && shield?.definitionId !== weapon.requiresOffHand
      ? itemLabel(weapon.requiresOffHand).toLowerCase()
      : undefined;
  const carried = items.filter(
    (item) => item.carrierCharacterId === member.characterId && item.equippedBy === null,
  );
  const packed = new Set<string>();
  let lessonItem = missing
    ? carried.find(
        (item) => item.slot === 'OFF_HAND' && item.definitionId === weapon?.requiresOffHand,
      )
    : undefined;
  if (!weapon || conflict) {
    for (const item of carried) {
      if (item.slot !== 'MAIN_HAND') continue;
      packed.add(itemTitle(item));
      const paired =
        !shield &&
        item.requiresOffHand &&
        carried.some(
          (other) => other.slot === 'OFF_HAND' && other.definitionId === item.requiresOffHand,
        );
      if (paired && item.requiresOffHand) packed.add(itemLabel(item.requiresOffHand));
      if (item.hands === 2 || paired || shield?.definitionId === item.requiresOffHand)
        lessonItem ??= item;
    }
  }
  for (const item of carried) {
    if (
      (item.slot === 'HEAD' || item.slot === 'BODY') &&
      item.currentCondition > 0 &&
      !armor.some((worn) => worn.slot === item.slot)
    ) {
      packed.add(itemTitle(item));
      lessonItem ??= item;
    }
  }
  // A whole coat in the bag is a matter of putting it on.
  const unprotected = ![...armor, ...carried].some(
    (item) => item.slot === 'BODY' && item.currentCondition * 4 > item.maximumCondition,
  );
  return {
    member,
    armor,
    weapon,
    shield,
    missing,
    conflict,
    unprotected,
    packed: [...packed],
    lessonItem,
  };
}

/** Two broken coats among three or four people halve the wins that the advice promises. */
function ArmorAdvice({ kits }: { kits: readonly ReturnType<typeof departureKit>[] }) {
  const names = kits.filter((kit) => kit.unprotected).map((kit) => rosterName(kit.member));
  return names.length === 0 ? null : (
    <p className="person-warning">
      Почти без защиты: {names.join(', ')}. Число бойцов в заказах рассчитано на крепкие доспехи.
      Почините доспехи, выдайте другие или возьмите больше людей.
    </p>
  );
}

/** The advice about a band on the road counts on armed and rested fighters in whole coats too. */
function UnreadyFighters({
  kits,
}: {
  kits: readonly (ReturnType<typeof departureKit> & { readonly tired: string | undefined })[];
}) {
  const names = (unready: typeof kits) => unready.map((kit) => rosterName(kit.member)).join(', ');
  const unarmed = names(kits.filter((kit) => !kit.weapon));
  const unprotected = names(kits.filter((kit) => kit.unprotected));
  const tired = names(kits.filter((kit) => kit.tired));
  return unarmed || unprotected || tired ? (
    <p className="person-warning">
      {unarmed && `Без оружия: ${unarmed}. `}
      {unprotected && `Почти без защиты: ${unprotected}. `}
      {tired && `Мало сил: ${tired}. `}
      Число бойцов рассчитано на отдохнувших людей с оружием и в крепких доспехах.
    </p>
  ) : null;
}

/** A weapon and shield that conflict are the player's choice to sort out. */
function nextToWear(kits: readonly ReturnType<typeof departureKit>[]) {
  for (const { member, conflict, lessonItem } of kits)
    if (lessonItem && !conflict) return { characterId: member.characterId, item: lessonItem };
  return undefined;
}

function DepartureReview({
  company,
  outfit,
  travelFoodPersons,
  holdings,
  kits,
  repairStock,
  onRoster,
  onSupplies,
  venue,
}: {
  company: CompanySummaryDto;
  outfit: ReactNode;
  travelFoodPersons: number | undefined;
  holdings: CompanyHoldingsDto;
  kits: readonly ReturnType<typeof departureKit>[];
  repairStock: string | undefined;
  onRoster: (characterId?: string) => void;
  onSupplies?: () => void;
  venue?: string;
}) {
  if (!kits.length) return null;
  const { supplies, transfer } = holdings;
  const canRecoverGear = transfer?.containers.some(
    (source) =>
      (source.kind === 'CORPSE' || source.kind === 'GROUND_BUNDLE') &&
      source.canReceive === false &&
      transfer.items.some((item) => item.containerId === source.containerId),
  );
  return (
    <section className="departure-review" aria-label="Перед выходом">
      <h3 className="panel-subtitle">Перед выходом</h3>
      {kits.map(({ member, armor, weapon, shield, missing, conflict, packed }) => {
        const { characterId } = member;
        const name = rosterName(member);
        const person = holdings.people.find((entry) => entry.characterId === characterId)!;
        const resting = person.recovery?.assignment === 'RECOVERY';
        const risk = panicRisk(person);
        const tired = tiredness(person);
        return (
          <button
            type="button"
            key={characterId}
            className="departure-fighter"
            aria-label={`Снаряжение: ${name}`}
            aria-describedby={`departure-kit-${characterId}`}
            onClick={() => onRoster(characterId)}
          >
            <CompanyPortrait member={member} founder={characterId === company.founderId} />
            <span id={`departure-kit-${characterId}`}>
              <strong>{name}</strong>
              {risk && <span className="person-warning"> · {risk}</span>}
              {tired && <span className="person-warning"> · {tired}</span>}
              {resting && <span className="person-warning"> · на восстановлении</span>} ·{' '}
              {weapon ? itemTitle(weapon) : <span className="person-warning">без оружия</span>}
              {shield && <> · {itemLabel(shield.definitionId)}</>}
              {conflict && (
                <span className="person-warning"> · с этим оружием и щитом в бой не пустят</span>
              )}
              {missing && <span className="person-warning"> · возьмите {missing}</span>}
              {armor.map((item) => (
                <span
                  key={item.itemId}
                  className={
                    item.currentCondition < item.maximumCondition ? 'person-warning' : undefined
                  }
                >
                  {' '}
                  · {itemTitle(item)} · Броня {item.currentCondition}/{item.maximumCondition}
                  {item.currentCondition === 0 && ' · не защищает'}
                </span>
              ))}
              {person.currentHealth !== null &&
                person.maximumHealth !== null &&
                person.currentHealth < person.maximumHealth && (
                  <span className="person-warning">
                    {' '}
                    · Здоровье {person.currentHealth}/{person.maximumHealth}
                  </span>
                )}
              {person.conditions.length > 0 && (
                <span className="person-warning"> · {conditionSummary(person.conditions)}</span>
              )}
              {packed.length > 0 && (
                <span className="person-warning"> · В сумке: {packed.join(', ')}</span>
              )}
            </span>
          </button>
        );
      })}
      <ArmorAdvice kits={kits} />
      {repairStock && <p className="repair-stock">{repairStock}</p>}
      {canRecoverGear && (
        <p className="person-warning">
          Здесь остались ваши вещи. Чтобы забрать их, откройте «Отряд» → «Передать вещи».
        </p>
      )}
      {supplies && <p>{foodReserve(supplies, travelFoodPersons)}</p>}
      <div>
        {outfit}
        <button type="button" className="quiet-action" onClick={() => onRoster()}>
          Снарядить отряд
        </button>
        {onSupplies && (
          <button type="button" className="quiet-action" onClick={onSupplies}>
            Цена пайков · {venue}
          </button>
        )}
      </div>
    </section>
  );
}
