import type {
  CombatLabTile,
  CompanyFighterAppearanceDto,
  EncounterControlGrantDto,
  EncounterPublicProjectionDto,
} from '@warwrit/protocol';
import type { BattlePresentationView, Unit } from '../combat-lab/battle-presentation.js';
import { companyFighterSkin, readyLoadoutArt } from '../combat-lab/fighter-loadouts.js';
import { beastOf } from './beasts.js';
import { escortedLabel, raiderRole, recognizedWolfPackId } from './unit-label.js';

/** The IDs of a roaming band's people say so, whoever they are. */
export const isRoadBattle = ({ units }: Pick<EncounterPublicProjectionDto, 'units'>) =>
  units.some(({ id }) => /^world\.[a-z]+\.band-/u.test(id));

/** What the company should know about the result besides who won. */
function outcomeNote(
  projection: EncounterPublicProjectionDto,
  companySideId: string,
  escaped: EncounterPublicProjectionDto['units'],
): Pick<BattlePresentationView, 'outcomeNote' | 'huntUnfinished'> {
  if (isRoadBattle(projection)) {
    const lies = ({ status, survived }: EncounterPublicProjectionDto['units'][number]) =>
      status === 'dead' && !survived;
    // Those whom the company protects take nothing and leave nothing.
    const fighters = projection.units.filter(({ id }) => !escortedLabel(id));
    const someoneCanTake = fighters.some((unit) => unit.sideId === companySideId && !lies(unit));
    const fallen = fighters.filter(lies);
    if (!someoneCanTake || !fallen.length) return {};
    return {
      outcomeNote: fallen.every(({ id }) => beastOf(id))
        ? 'Шкуры лежат на месте боя. Заберите их, пока отряд не ушёл.'
        : 'Вещи павших лежат на месте боя. Заберите их, пока отряд не ушёл.',
    };
  }
  if (escaped.length)
    return {
      outcomeNote: `${escapeSummary(escaped)} Трофея нет. Откройте поручение и проверьте, можно ли продолжить охоту.`,
      huntUnfinished: true,
    };
  return projection.outcome?.winnerSideId === companySideId &&
    projection.units.every((unit) => unit.sideId === companySideId || unit.status === 'dead')
    ? { outcomeNote: 'Трофей можно забрать в карточке поручения после сохранения итогов боя.' }
    : {};
}

/** Project public encounter facts into the renderer contract, adding quotes only from its matching private grant. */
export function toEncounterBattlePresentation(
  projection: EncounterPublicProjectionDto,
  grant: EncounterControlGrantDto | undefined,
  labelForUnit: (unit: EncounterPublicProjectionDto['units'][number]) => string,
  knownOwnUnitIds: readonly string[] = [],
  knownOwnUnitSexes: Readonly<Record<string, string>> = {},
  knownFounderId?: string,
  knownOwnAppearances: Readonly<Record<string, CompanyFighterAppearanceDto>> = {},
): BattlePresentationView {
  const matchingGrant = matchingEncounterGrant(projection, grant);
  const visibleIds = new Set(projection.units.map(({ id }) => id));
  const controlledUnitIds = (matchingGrant?.controllableUnitIds ?? []).filter((id) =>
    visibleIds.has(id),
  );
  const controlledIds = new Set(controlledUnitIds);
  const controlledSideId = controlledSide(projection, controlledIds, knownOwnUnitIds);
  const escortedUnitIds = projection.units.flatMap(({ id }) => (escortedLabel(id) ? [id] : []));
  const otherCompanyUnitIds =
    controlledSideId === 'first-hunt-companies'
      ? projection.units
          .filter(
            ({ id, sideId }) =>
              sideId === controlledSideId &&
              !controlledIds.has(id) &&
              !escortedUnitIds.includes(id) &&
              !knownOwnUnitIds.includes(id),
          )
          .map(({ id }) => id)
      : undefined;

  const resolvedHunt =
    projection.status === 'resolved' && controlledSideId === 'first-hunt-companies';
  const wonHunt = resolvedHunt && projection.outcome?.winnerSideId === controlledSideId;
  const escaped = wonHunt
    ? projection.units.filter(
        (unit) => unit.sideId !== controlledSideId && unit.status === 'retreated',
      )
    : [];
  const tactical = matchingGrant?.selfAfk
    ? undefined
    : matchingTacticalGrant(projection, matchingGrant, controlledIds);
  const unitsById = new Map(projection.units.map((unit) => [unit.id, unit]));
  const activeEnemy = (id: string) => {
    const unit = unitsById.get(id);
    return unit?.status === 'active' && unit.sideId !== controlledSideId;
  };
  const unitNames = numberedUnitNames(projection.units, labelForUnit);
  const worldUnits = projection.units.filter(({ id }) => id.startsWith('world.'));
  const fieldLocation = encounterFieldLocation(worldUnits);
  // Only these two campaign rosters require night at admission.
  const startsAtNight =
    projection.admissionLight !== undefined
      ? projection.admissionLight === 'NIGHT'
      : (fieldLocation === 'mill' &&
          worldUnits.every(({ id }) => id === 'world.beast.old-mill.01')) ||
        (fieldLocation === 'fold' &&
          worldUnits.every(({ id }) => recognizedWolfPackId(id) === 'sheepfold'));

  return {
    sceneKey: `encounter:${projection.encounterId}`,
    label: 'Сражение',
    sceneEnvironment: 'open-field',
    startsAtNight,
    ...(fieldLocation ? { fieldLocation } : {}),
    ...(resolvedHunt ? { returnToHunt: true } : {}),
    ...(resolvedHunt && outcomeNote(projection, controlledSideId, escaped)),
    ...(isRoadBattle(projection) && { roadBattle: true as const }),
    controlledSideId,
    viewerSideKnown: controlledSideId !== '',
    controlledUnitIds,
    ...(matchingGrant?.selfAfk && { skippingTurns: true }),
    ...(otherCompanyUnitIds ? { otherCompanyUnitIds } : {}),
    ...(escortedUnitIds.length > 0 && { escortedUnitIds }),
    viewRevision: projection.revision,
    ...(projection.motion ? { motion: projection.motion } : {}),
    ...(projection.eventLog ? { eventLog: projection.eventLog } : {}),
    status: projection.status === 'active' ? 'active' : 'resolved',
    round: projection.round,
    map: {
      ...presentationMap(projection),
    },
    ...(projection.nextRoundInitiative
      ? { nextRoundInitiative: projection.nextRoundInitiative }
      : {}),
    ...(projection.initiativeOrder ? { initiativeOrder: projection.initiativeOrder } : {}),
    ...(projection.turnIndex !== undefined ? { turnIndex: projection.turnIndex } : {}),
    ...(projection.outcome !== undefined ? { outcome: projection.outcome } : {}),
    units: projection.units.map((unit) => {
      const sex =
        knownOwnUnitIds.includes(unit.id) && Object.hasOwn(knownOwnUnitSexes, unit.id)
          ? knownOwnUnitSexes[unit.id]
          : undefined;
      const base = presentationUnit(unit, unitsById, unitNames.get(unit.id)!, controlledIds, sex);
      const appearance =
        knownOwnUnitIds.includes(unit.id) && Object.hasOwn(knownOwnAppearances, unit.id)
          ? knownOwnAppearances[unit.id]
          : undefined;
      const fighterSkin =
        unit.weaponId !== undefined &&
        base.visualKind === 'human' &&
        companyFighterSkin({ characterId: unit.id, sex, appearance }, unit.id === knownFounderId);
      return { ...base, ...(fighterSkin && { fighterSkin }) };
    }),
    sides: encounterSides(projection),
    ...(projection.parties ? { parties: projection.parties.map((party) => ({ ...party })) } : {}),
    activation:
      projection.activationId !== null && projection.actorUnitId !== null
        ? {
            id: projection.activationId,
            actorId: projection.actorUnitId,
            ...(projection.status === 'active' &&
              controlledIds.has(projection.actorUnitId) &&
              !matchingGrant?.selfAfk &&
              projection.deadlineAt && { deadlineAt: projection.deadlineAt }),
            ...(tactical ? { actionPoints: { current: tactical.actionPoints } } : {}),
          }
        : null,
    ...(tactical
      ? {
          ...(tactical.ordinaryAttackCost && { ordinaryAttackCost: tactical.ordinaryAttackCost }),
          ...(tactical.defendCost && { defendCost: tactical.defendCost }),
          attackPreview: tactical.attacks.map((attack) => ({
            targetId: attack.targetId,
            hitChance: attack.hitChance,
            actionPointCost: attack.actionPointCost,
            staminaCost: attack.staminaCost,
            damage: attack.damage,
          })),
          movementPreview: tactical.moves.map((move) => ({
            to: move.to,
            path: move.path,
            actionPointCost: move.actionPointCost,
            staminaCost: move.staminaCost,
            fireDamage: move.fireDamage,
            reactionCount: move.reactionCount,
            ...(move.reactions?.every(({ attackerId }) => activeEnemy(attackerId)) && {
              reactions: move.reactions,
            }),
            ...(move.attackAffordableAfter === undefined
              ? {}
              : { attackAffordableAfter: move.attackAffordableAfter }),
            ...(move.attackTargetIdsAfter && {
              attackTargetIdsAfter: move.attackTargetIdsAfter.filter(activeEnemy),
            }),
          })),
        }
      : {}),
  };
}

function encounterFieldLocation(
  publicWorldUnits: EncounterPublicProjectionDto['units'],
): BattlePresentationView['fieldLocation'] {
  if (publicWorldUnits.length === 0) return undefined;

  let location: BattlePresentationView['fieldLocation'];
  for (const { id } of publicWorldUnits) {
    const unitLocation = campaignUnitFieldLocation(id);
    if (!unitLocation || (location !== undefined && location !== unitLocation)) return undefined;
    location = unitLocation;
  }
  return location;
}

function campaignUnitFieldLocation(
  id: string,
): BattlePresentationView['fieldLocation'] | undefined {
  if (
    id === 'world.raider.old-mill.front.01' ||
    id === 'world.raider.old-mill.heavy.01' ||
    id === 'world.raider.old-mill.bow.01' ||
    id === 'world.beast.old-mill.01' ||
    id.startsWith('world.raider.lair-mill.')
  )
    return 'mill';
  const pack = recognizedWolfPackId(id);
  if (
    /^world\.raider\.(?:toll-post|lair-gate|heavy-brod|war-[zp]-brod)\./.test(id) ||
    id.startsWith('world.boar.lair-oats.') ||
    pack === 'bereznyak'
  )
    return 'wood';
  if (/^world\.raider\.lair-(?:redoubt|tollhouse)\./.test(id)) return 'field';
  if (
    /^world\.raider\.(?:river-camp|raid-camp|lair-(?:ferry|landing|bridge|ruin)|heavy-gat|war-[zp]-gat)\./.test(
      id,
    ) ||
    /^world\.(?:gravebeast\.lair-burial|bones\.lair-clay-bank)\./.test(id) ||
    pack === 'krivonos' ||
    pack === 'tikhaya-gat'
  )
    return 'gat';
  if (
    /^world\.raider\.war-[zp]-dvor\./.test(id) ||
    id.startsWith('world.bear.lair-hives.') ||
    pack === 'sheepfold'
  )
    return 'fold';
  return undefined;
}

function numberedUnitNames(
  units: EncounterPublicProjectionDto['units'],
  labelForUnit: (unit: EncounterPublicProjectionDto['units'][number]) => string,
): ReadonlyMap<string, string> {
  const names = new Map(units.map((unit) => [unit.id, labelForUnit(unit)]));
  const totals = new Map<string, number>();
  const positions = new Map<string, number>();
  for (const name of names.values()) totals.set(name, (totals.get(name) ?? 0) + 1);
  for (const [id, name] of names) {
    if (totals.get(name) === 1) continue;
    const number = (positions.get(name) ?? 0) + 1;
    positions.set(name, number);
    names.set(id, `${name} ${number}`);
  }
  return names;
}

function matchingEncounterGrant(
  projection: EncounterPublicProjectionDto,
  grant: EncounterControlGrantDto | undefined,
) {
  return grant?.encounterId === projection.encounterId && grant.revision === projection.revision
    ? grant
    : undefined;
}

function controlledSide(
  projection: EncounterPublicProjectionDto,
  controlledIds: ReadonlySet<string>,
  knownOwnUnitIds: readonly string[],
) {
  return (
    projection.units.find(({ id }) => controlledIds.has(id))?.sideId ??
    projection.units.find(({ id }) => knownOwnUnitIds.includes(id))?.sideId ??
    ''
  );
}

function matchingTacticalGrant(
  projection: EncounterPublicProjectionDto,
  grant: EncounterControlGrantDto | undefined,
  controlledIds: ReadonlySet<string>,
) {
  const tactical = grant?.tactical;
  return tactical?.activationId === projection.activationId &&
    tactical.actorId === projection.actorUnitId &&
    projection.actorUnitId !== null &&
    controlledIds.has(projection.actorUnitId)
    ? tactical
    : undefined;
}

function presentationMap(projection: EncounterPublicProjectionDto) {
  const map = projection.map;
  return {
    hexes: map?.hexes ?? [],
    blocked: map?.blocked ?? [],
    ...(map?.tiles
      ? {
          tiles: map.tiles.map<CombatLabTile>((tile) => ({
            ...tile,
            blocked: map.blocked.some(({ q, r }) => q === tile.q && r === tile.r),
          })),
        }
      : {}),
  };
}

function encounterSides(projection: EncounterPublicProjectionDto) {
  const supplied = new Map((projection.sides ?? []).map((side) => [side.id, side]));
  const ids = new Set([...supplied.keys(), ...projection.units.map(({ sideId }) => sideId)]);
  return [...ids].map((id) => {
    const side = supplied.get(id);
    return side
      ? { id: side.id, retreatHexes: side.retreatHexes.map((hex) => ({ ...hex })) }
      : { id };
  });
}

function escapeSummary(escaped: EncounterPublicProjectionDto['units']) {
  const [first] = escaped;
  const beast = first && beastOf(first.id);
  if (beast && escaped.every(({ id }) => beastOf(id) === beast))
    return escaped.length === 1 ? `${beast.one} ушёл.` : `${beast.plural} ушли.`;
  return 'Противник отступил.';
}

/** Existing figures that already hold the weapon of this foe. Others keep the class figure. */
const RAIDER_SKINS: Readonly<Record<string, 'W10' | 'W15'>> = {
  front: 'W15',
  veteran: 'W15',
  deserter: 'W10',
  captain: 'W15',
};

function presentationUnit(
  unit: EncounterPublicProjectionDto['units'][number],
  unitsById: ReadonlyMap<string, EncounterPublicProjectionDto['units'][number]>,
  name: string,
  controlledIds: ReadonlySet<string>,
  sex: string | undefined,
): Unit {
  const target = unit.threat ? unitsById.get(unit.threat.targetId) : undefined;
  const raiderSkin = RAIDER_SKINS[raiderRole(unit.id) ?? ''];
  const beast = beastOf(unit.id);
  return {
    id: unit.id,
    name,
    sideId: unit.sideId,
    ...(unit.partyId !== undefined ? { partyId: unit.partyId } : {}),
    position: { q: unit.q, r: unit.r },
    status: unit.status,
    ...(unit.survived ? { survived: true } : {}),
    ...(unit.injuryId !== undefined ? { injuryId: unit.injuryId } : {}),
    ...(unit.incapacitated !== undefined ? { incapacitated: unit.incapacitated } : {}),
    ...(unit.feasts && { feasts: unit.feasts }),
    ...(unit.eaten && { eaten: true }),
    ...(unit.exposed && { exposed: true }),
    visualKind: visualKind(unit, controlledIds),
    ...(beast && { profileId: beast.art, ...(beast.habit && { habit: beast.habit }) }),
    ...(unit.id.endsWith('.leader.01') &&
      recognizedWolfPackId(unit.id) && {
        packLeader: true,
      }),
    ...(unit.id === 'world.beast.old-mill.01' && { profileId: 'B053' }),
    ...(raiderSkin &&
      unit.weaponId !== undefined &&
      readyLoadoutArt(raiderSkin, unit.weaponId) && { fighterSkin: raiderSkin }),
    ...(sex === undefined ? {} : { sex }),
    ...(unit.weaponId !== undefined ? { weaponId: unit.weaponId } : {}),
    ...(unit.weaponReach && !escortedLabel(unit.id) ? { weaponReach: unit.weaponReach } : {}),
    ...(unit.guarding !== undefined ? { guarding: unit.guarding } : {}),
    ...(unit.panicking !== undefined ? { panicking: unit.panicking } : {}),
    pools: {
      health: {
        current: unit.health,
        ...(unit.maximumHealth !== undefined ? { maximum: unit.maximumHealth } : {}),
      },
      ...(unit.armor !== undefined ? { armor: { current: unit.armor } } : {}),
      ...(unit.stamina !== undefined ? { stamina: { current: unit.stamina } } : {}),
      ...(unit.morale !== undefined ? { morale: { current: unit.morale } } : {}),
    },
    ...(unit.threat
      ? {
          threat: {
            targetId: unit.threat.targetId,
            damage: unit.threat.damage,
            responseReceived: unit.threat.responseReceived,
            ...(target ? { targetHex: { q: target.q, r: target.r } } : {}),
          },
        }
      : {}),
  };
}

function visualKind(
  unit: EncounterPublicProjectionDto['units'][number],
  controlledIds: ReadonlySet<string>,
): NonNullable<Unit['visualKind']> {
  if (beastOf(unit.id) || unit.id.startsWith('world.beast.')) return 'creature';
  if (
    unit.weaponId !== undefined ||
    unit.id.startsWith('world.raider.') ||
    controlledIds.has(unit.id)
  )
    return 'human';
  return 'unknown';
}
