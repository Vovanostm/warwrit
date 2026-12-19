import type {
  CombatLabTile,
  CompanyFighterAppearanceDto,
  EncounterControlGrantDto,
  EncounterPublicProjectionDto,
} from '@warwrit/protocol';
import type { BattlePresentationView, Unit } from '../combat-lab/battle-presentation.js';
import { readyLoadoutArt } from '../combat-lab/fighter-loadouts.js';
import type { LoadoutFighter } from '../combat-lab/fighter-loadouts.js';
import { fighterIdentityHash } from '../combat-lab/ink-roster.js';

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
  const otherCompanyUnitIds =
    controlledSideId === 'first-hunt-companies'
      ? projection.units
          .filter(
            ({ id, sideId }) =>
              sideId === controlledSideId &&
              !controlledIds.has(id) &&
              !knownOwnUnitIds.includes(id),
          )
          .map(({ id }) => id)
      : undefined;

  const resolvedHunt =
    projection.status === 'resolved' && controlledSideId === 'first-hunt-companies';
  const preyEscaped =
    resolvedHunt &&
    projection.units.some(
      (unit) => unit.sideId !== controlledSideId && unit.status === 'retreated',
    );
  const wonHunt =
    resolvedHunt &&
    projection.outcome?.winnerSideId === controlledSideId &&
    projection.units.every((unit) => unit.sideId === controlledSideId || unit.status === 'dead');
  const tactical = matchingTacticalGrant(projection, matchingGrant, controlledIds);
  const unitsById = new Map(projection.units.map((unit) => [unit.id, unit]));
  const unitNames = numberedUnitNames(projection.units, labelForUnit);
  const fieldLocation = encounterFieldLocation(projection.units);

  return {
    sceneKey: `encounter:${projection.encounterId}`,
    label: 'Сражение',
    sceneEnvironment: 'open-field',
    ...(fieldLocation ? { fieldLocation } : {}),
    ...(preyEscaped
      ? {
          outcomeNote:
            'Противники ушли живыми. Цель охоты не выполнена. Проверьте сохранение последствий в карточке контракта.',
        }
      : wonHunt
        ? { outcomeNote: 'Трофей можно забрать в карточке поручения после сохранения итогов боя.' }
        : {}),
    ...(resolvedHunt ? { returnToHunt: true } : {}),
    controlledSideId,
    viewerSideKnown: controlledSideId !== '',
    controlledUnitIds,
    ...(otherCompanyUnitIds ? { otherCompanyUnitIds } : {}),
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
        (appearance ?? companyFighterSkin(unit.id, sex, knownFounderId));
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
          })),
        }
      : {}),
  };
}

function encounterFieldLocation(
  units: EncounterPublicProjectionDto['units'],
): BattlePresentationView['fieldLocation'] {
  const publicWorldUnits = units.filter(({ id }) => id.startsWith('world.'));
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
    id === 'world.beast.old-mill.01'
  )
    return 'mill';
  if (
    id.startsWith('world.raider.toll-post.') ||
    id === 'world.wolf.bereznyak.leader.01' ||
    id === 'world.wolf.bereznyak.02' ||
    id === 'world.wolf.bereznyak.03'
  )
    return 'wood';
  if (
    id.startsWith('world.raider.river-camp.') ||
    id.startsWith('world.raider.raid-camp.') ||
    id === 'world.wolf.krivonos.leader.01' ||
    id === 'world.wolf.krivonos.02' ||
    id === 'world.wolf.krivonos.03' ||
    id === 'world.wolf.tikhaya-gat.leader.01' ||
    /^world\.wolf\.tikhaya-gat\.0[2-6]$/.test(id)
  )
    return 'gat';
  if (id.startsWith('world.wolf.sheepfold.')) return 'fold';
  return undefined;
}

// These ordered pools bind saved character IDs to art across encounters and releases.
const maleCompanySkins = ['W01S', 'W05'] as const;
const femaleCompanySkins = ['W04F', 'W05F', 'W08'] as const;

function companyFighterSkin(
  characterId: string,
  sex: string | undefined,
  founderId: string | undefined,
): LoadoutFighter | undefined {
  if (sex !== 'male' && sex !== 'female') return undefined;
  if (characterId === founderId) return sex === 'male' ? 'W01' : 'W01F';
  const skins = sex === 'male' ? maleCompanySkins : femaleCompanySkins;
  return skins[fighterIdentityHash(characterId) % skins.length];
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

function presentationUnit(
  unit: EncounterPublicProjectionDto['units'][number],
  unitsById: ReadonlyMap<string, EncounterPublicProjectionDto['units'][number]>,
  name: string,
  controlledIds: ReadonlySet<string>,
  sex: string | undefined,
): Unit {
  const target = unit.threat ? unitsById.get(unit.threat.targetId) : undefined;
  return {
    id: unit.id,
    name,
    sideId: unit.sideId,
    ...(unit.partyId !== undefined ? { partyId: unit.partyId } : {}),
    position: { q: unit.q, r: unit.r },
    status: unit.status,
    ...(unit.incapacitated !== undefined ? { incapacitated: unit.incapacitated } : {}),
    visualKind: visualKind(unit, controlledIds),
    ...(unit.id.startsWith('world.wolf.') && { profileId: 'B001' }),
    ...(unit.id === 'world.beast.old-mill.01' && { profileId: 'B053' }),
    ...(unit.id.startsWith('world.raider.') &&
      /\.front\.\d+$/.test(unit.id) &&
      unit.weaponId !== undefined &&
      readyLoadoutArt('W15', unit.weaponId) && { fighterSkin: 'W15' as const }),
    ...(sex === undefined ? {} : { sex }),
    ...(unit.weaponId !== undefined ? { weaponId: unit.weaponId } : {}),
    ...(unit.weaponReach ? { weaponReach: unit.weaponReach } : {}),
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
  if (unit.id.startsWith('world.wolf.') || unit.id.startsWith('world.beast.')) return 'creature';
  if (
    unit.weaponId !== undefined ||
    unit.id.startsWith('world.raider.') ||
    controlledIds.has(unit.id)
  )
    return 'human';
  return 'unknown';
}
