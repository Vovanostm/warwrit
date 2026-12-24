import { describe, expect, it } from 'vitest';
import {
  COMPANY_CATALOGUE,
  ENCOUNTER_BINDING_VERSION,
  FIRST_HUNT_WORLD_BINDING_VERSION,
  M1_DOMAIN_BRIDGE_RULESET_ID,
  M1_DOMAIN_BRIDGE_V3_RULESET_ID,
  M1_DOMAIN_BRIDGE_V4_RULESET_ID,
  M1_DOMAIN_BRIDGE_V5_RULESET_ID,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  applyCombatCommand,
  chooseAiCommand,
  applyCombatInitialReceipt,
  applyCombatPhysicalReceipt,
  prepareCombatPhysicalEffects,
  battleId,
  canonicalCombatState,
  canonicalJson,
  combatReceiptEventIds,
  commandId,
  createCombatReceiptJournal,
  createCombatEncounterApplication,
  createCompanyLearningState,
  createHexagon,
  prepareCombatReceipt,
  prepareEncounterBinding,
  prepareBeginCombatAggregate,
  readCompanyCombatAggregateState,
  replayCombat,
  startBattleV3,
  createSocialState,
  isOpposingEncounterSide,
  itemWeaponNumbers,
  sideId,
  unitId,
} from '@warwrit/game-core';
import type {
  BattleSetupV2,
  BattleSetupV3,
  CombatCommand,
  CombatReceiptContext,
  CombatReceiptJournal,
  CombatTransition,
  EncounterCompanySource,
  EncounterPositionEvidence,
} from '@warwrit/game-core';
import { command, context, economy, place } from './company-economy-fixture.js';
import {
  addContainer,
  addItem,
  addVitals,
  container,
  item,
  visibleCharacter,
  withLoadedConditions,
} from './company-physical-fixture.js';

function company(prefix: string, rates: readonly bigint[]): EncounterCompanySource {
  const ids = new Set(['company', 'party', 'leader', 'worker-0', 'provider']);
  let root = JSON.parse(
    JSON.stringify(economy(rates), (_, value) => (ids.has(value) ? `${prefix}-${value}` : value)),
  ) as ReturnType<typeof economy>;
  root = visibleCharacter(root, `${prefix}-leader`, (character) => ({
    ...character,
    perks: ['leadership-25-a'],
  }));
  const members = root.lifecycle.characters.filter((person) => person.presence.fieldPartyId);
  for (const character of members) {
    const id = character.identity.characterId;
    const wounded = id.endsWith('worker-0');
    const owner = { kind: 'CHARACTER' as const, id };
    const pack = `${id}-pack`;
    root = addContainer(root, container(pack, owner, 30000, owner), false);
    const weapons = wounded ? ['spear'] : ['sword', 'shield'];
    for (const definition of [...weapons, 'padded-coat']) {
      const gear = COMPANY_CATALOGUE.items.find((entry) => entry.id === definition)!;
      const slots = gear.hands === 2 ? (['MAIN_HAND', 'OFF_HAND'] as const) : [gear.slot!];
      root = addItem(root, {
        ...item(`${id}-${definition}`, definition, owner, pack, 1, 5000),
        ...(definition === 'padded-coat' ? { currentCondition: 20, maximumCondition: 40 } : {}),
        equipped: { characterId: id, slots },
      });
    }
    root = addVitals(root, {
      characterId: id,
      sourceId: `${id}-vitals`,
      maximumHealth: 100,
      currentHealth: 37,
      healthCarry: '0',
      maximumStamina: 100,
      currentStamina: wounded ? 0 : 100,
      staminaCarry: '0',
      morale: 98,
    });
  }
  if (rates.length)
    root = withLoadedConditions(root, { [`${prefix}-worker-0`]: ['severe-stable-wound'] }, 'old');
  const ctx = context(root, command(root, 'BeginEncounterBinding', {}, 'placement', 'SYSTEM'));
  return { root: { ...root, physical: root.physical! }, context: ctx };
}

function fixture() {
  const sources = [company('a', [1n]), company('b', [])];
  const hexes = createHexagon(2);
  const request = { bindingId: 'binding', battleId: battleId('battle') };
  const evidence: EncounterPositionEvidence = {
    id: 'placement',
    sourceEventId: 'world-contact',
    version: ENCOUNTER_BINDING_VERSION,
    bindingId: request.bindingId,
    worldId: 'world',
    atTick: sources[0]!.context.atTick,
    location: place,
    setup: {
      schemaVersion: 2,
      battleId: request.battleId,
      rulesetId: M1_DOMAIN_BRIDGE_RULESET_ID,
      seed: 23,
      map: { hexes, blocked: [] },
      sides: [
        { id: sideId('a-company'), retreatHexes: hexes.filter(({ q }) => q === -2) },
        { id: sideId('b-company'), retreatHexes: hexes.filter(({ q }) => q === 2) },
      ],
    },
    parties: sources.map(({ root }, index) => ({
      companyId: root.lifecycle.companyId,
      partyId: root.lifecycle.parties[0]!.partyId,
      revision: root.lifecycle.revision,
      sideId: sideId(root.lifecycle.companyId),
      members: root.lifecycle.characters
        .filter((character) => character.presence.fieldPartyId)
        .map((character, r) => ({
          characterId: character.identity.characterId,
          unitId: unitId(`${character.identity.characterId}-unit`),
          position: { q: index ? 1 : -1, r },
        })),
    })),
  };
  const root = sources[0]!.root;
  const party = evidence.parties[0]!;
  const member = party.members[1]!;
  const vitals = root.physical.vitals[1]!;
  const shield = root.physical.items.find((i) => i.definitionId === 'shield')!;
  const spear = root.physical.items.find((i) => i.definitionId === 'spear')!;
  return { sources, request, evidence, root, party, member, vitals, shield, spear };
}

describe('G05 — whole-candidate real participant binding', () => {
  it('keeps wounded people, exact hands, old conditions and G04 pools before initiative', () => {
    const { sources, request, evidence } = fixture();
    const before = canonicalJson(sources);
    const binding = prepareEncounterBinding(sources, request, evidence);
    expect(canonicalJson(sources)).toBe(before);
    expect(binding.participants.map((p) => p.projection.characterId)).toEqual([
      'a-leader',
      'a-worker-0',
      'b-leader',
    ]);
    const leader = binding.participants[0]!;
    expect(leader.projection.weapon.requiredOffHandItemId).toBe('a-leader-shield');
    const shield = leader.equipment.find((i) => i.itemId === 'a-leader-shield')!;
    expect(shield.equipped!.slots).toEqual(['OFF_HAND']);
    expect(leader.projection.morale.persistentBefore).toBe(98);
    expect(leader.projection.morale.actualInitialTactical).toBe(100);
    const wounded = binding.participants[1]!;
    expect(wounded.vitals.maximumHealth).toBe(100);
    expect(wounded.projection.conditionIds).toEqual(['old-a-worker-0-0']);
    expect(binding.initial.state.initiativeOrder.at(-1)).toBe(wounded.unitId);
    expect(binding.initial.state.units.find((u) => u.id === wounded.unitId)).toMatchObject({
      health: 37,
      armor: 20,
      stamina: 0,
      morale: 100,
      wounds: [],
    });
    expect(Reflect.set(wounded.equipment[0]!, 'currentCondition', 0)).toBe(false);
    const serialized = JSON.stringify(binding);
    Reflect.set(sources[0]!.root.physical.vitals[0]!, 'morale', 0);
    Reflect.set(sources[0]!.root.lifecycle.characters[0]!, 'perks', []);
    Reflect.set(sources[0]!.root.physical.items.at(-1)!, 'equipped', null);
    expect(JSON.stringify(binding)).toBe(serialized);
    const reloaded = JSON.parse(serialized) as typeof binding;
    const replay = replayCombat({
      schemaVersion: 2,
      setup: reloaded.setup as BattleSetupV2,
      commands: [],
    });
    expect(canonicalCombatState(replay.state)).toBe(canonicalCombatState(binding.initial.state));
    expect(Object.hasOwn(binding, 'worldParticipants')).toBe(false);
    expect(binding.version).toBe(ENCOUNTER_BINDING_VERSION);
    expect(JSON.stringify(binding)).toBe(
      JSON.stringify({
        schemaVersion: 1,
        version: ENCOUNTER_BINDING_VERSION,
        bindingId: binding.bindingId,
        worldId: binding.worldId,
        sourceId: binding.sourceId,
        sourceEventId: binding.sourceEventId,
        atTick: binding.atTick,
        location: binding.location,
        participants: binding.participants,
        setup: binding.setup,
        initial: binding.initial,
        lastAppliedRevision: binding.lastAppliedRevision,
      }),
    );
  });

  it.each([2, 3, 4, 5] as const)(
    'binds authentic world participants and keeps legacy replay shape (projection %s)',
    (version) => {
      const f = fixture();
      const alliedSideId = sideId('companies');
      const hostileSideId = sideId('hostiles');
      const evidence: EncounterPositionEvidence = {
        ...f.evidence,
        version: FIRST_HUNT_WORLD_BINDING_VERSION,
        setup: {
          ...f.evidence.setup,
          rulesetId:
            version === 5
              ? M1_DOMAIN_BRIDGE_V5_RULESET_ID
              : version === 4
                ? M1_DOMAIN_BRIDGE_V4_RULESET_ID
                : version === 3
                  ? M1_DOMAIN_BRIDGE_V3_RULESET_ID
                  : f.evidence.setup.rulesetId,
          sides: [
            {
              id: alliedSideId,
              retreatHexes: f.evidence.setup.map.hexes.filter(({ q }) => q === -2),
            },
            {
              id: hostileSideId,
              retreatHexes: f.evidence.setup.map.hexes.filter(({ q }) => q === 2),
            },
          ],
        },
        parties: f.evidence.parties.map((party) => ({ ...party, sideId: alliedSideId })),
        worldParticipants: [
          {
            ...(version >= 4 ? { moralePolicy: 'human' as const } : {}),
            entityId: 'world-raider-front',
            sourceId: 'world-raider-genesis',
            unitId: unitId('world-raider-front'),
            sideId: hostileSideId,
            position: { q: 2, r: -1 },
            weaponId: 'raider',
            attributes: {
              accuracy: 55,
              armor: 20,
              defense: 40,
              health: 60,
              initiative: 40,
              morale: 60,
              stamina: 70,
            },
            initialPools: { health: 55, armor: 15, stamina: 60, morale: 60 },
          },
        ],
      };

      const binding = prepareEncounterBinding(f.sources, f.request, evidence);
      expect(binding.schemaVersion).toBe(1);
      expect(
        createCombatReceiptJournal(binding, f.sources[0]!.root.lifecycle.companyId).binding.version,
      ).toBe(FIRST_HUNT_WORLD_BINDING_VERSION);
      expect('worldParticipants' in binding ? binding.worldParticipants : undefined).toEqual(
        evidence.worldParticipants,
      );
      expect(
        binding.setup.units.find((unit) => unit.id === unitId('world-raider-front')),
      ).toMatchObject({
        sideId: hostileSideId,
        position: { q: 2, r: -1 },
        initialPools: { health: 55, armor: 15, stamina: 60, morale: 60 },
      });
      const replay = replayCombat({
        schemaVersion: 2,
        setup: binding.setup as BattleSetupV2,
        commands: [],
      });
      expect(canonicalCombatState(replay.state)).toBe(canonicalCombatState(binding.initial.state));
      expect(
        isOpposingEncounterSide(
          binding,
          f.sources[0]!.root.lifecycle.companyId,
          f.evidence.parties[1]!.members[0]!.unitId,
        ),
      ).toBe(false);
      expect(
        isOpposingEncounterSide(
          binding,
          f.sources[0]!.root.lifecycle.companyId,
          unitId('world-raider-front'),
        ),
      ).toBe(true);

      const legacy = prepareEncounterBinding(f.sources, f.request, f.evidence);
      expect(Object.hasOwn(legacy, 'worldParticipants')).toBe(false);
      expect(legacy.version).toBe(ENCOUNTER_BINDING_VERSION);
      const legacyReplay = replayCombat({
        schemaVersion: 2,
        setup: legacy.setup as BattleSetupV2,
        commands: [],
      });
      expect(canonicalCombatState(legacyReplay.state)).toBe(
        canonicalCombatState(legacy.initial.state),
      );

      const aggregate = {
        economy: f.sources[0]!.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      };
      const begun = prepareBeginCombatAggregate(aggregate, f.sources, f.request, evidence);
      expect(begun.kind).toBe('PREPARED');
      if (begun.kind !== 'PREPARED') return;
      const roundTrip = readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)));
      expect(roundTrip.encounter.active?.binding.version).toBe(FIRST_HUNT_WORLD_BINDING_VERSION);
      expect('worldParticipants' in roundTrip.encounter.active!.binding).toBe(true);
      if (version === 2) {
        const legacyTrait = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
        const legacyEncounter = legacyTrait['encounter'] as Record<string, unknown>;
        const legacyActive = legacyEncounter['active'] as Record<string, unknown>;
        const legacyBinding = legacyActive['binding'] as Record<string, unknown>;
        const legacyWorld = legacyBinding['worldParticipants'] as Array<Record<string, unknown>>;
        legacyWorld[0]!['threatProfile'] = 'mill-slam';
        legacyActive['bindingDigest'] = canonicalJson(legacyBinding);
        expect(() => readCompanyCombatAggregateState(legacyTrait)).toThrow(TypeError);
      }

      const malformedLegacy = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
      const encounter = malformedLegacy['encounter'] as Record<string, unknown>;
      const active = encounter['active'] as Record<string, unknown>;
      const invalidBinding = active['binding'] as Record<string, unknown>;
      invalidBinding['version'] = ENCOUNTER_BINDING_VERSION;
      active['bindingDigest'] = canonicalJson(invalidBinding);
      expect(() => readCompanyCombatAggregateState(malformedLegacy)).toThrow(TypeError);

      for (const [field, replacement] of [
        ['sideId', 'hostiles'],
        ['position', { q: -2, r: -1 }],
      ] as const) {
        const changedParticipant = JSON.parse(JSON.stringify(begun.next)) as Record<
          string,
          unknown
        >;
        const changedActive = (changedParticipant['encounter'] as Record<string, unknown>)[
          'active'
        ] as Record<string, unknown>;
        const changedBinding = changedActive['binding'] as Record<string, unknown>;
        const participants = changedBinding['participants'] as Array<Record<string, unknown>>;
        participants[0]![field] = replacement;
        changedActive['bindingDigest'] = canonicalJson(changedBinding);
        expect(() => readCompanyCombatAggregateState(changedParticipant)).toThrow(TypeError);
      }

      const missingWorldParticipants = JSON.parse(JSON.stringify(begun.next)) as Record<
        string,
        unknown
      >;
      const missingActive = (missingWorldParticipants['encounter'] as Record<string, unknown>)[
        'active'
      ] as Record<string, unknown>;
      const missingBinding = missingActive['binding'] as Record<string, unknown>;
      Reflect.deleteProperty(missingBinding, 'worldParticipants');
      missingActive['bindingDigest'] = canonicalJson(missingBinding);
      expect(() => readCompanyCombatAggregateState(missingWorldParticipants)).toThrow(TypeError);

      const mismatchedWorldUnit = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
      const mismatchedActive = (mismatchedWorldUnit['encounter'] as Record<string, unknown>)[
        'active'
      ] as Record<string, unknown>;
      const mismatchedBinding = mismatchedActive['binding'] as Record<string, unknown>;
      const mismatchedSetup = mismatchedBinding['setup'] as Record<string, unknown>;
      const units = mismatchedSetup['units'] as Array<Record<string, unknown>>;
      const worldUnit = units.find((unit) => unit['id'] === 'world-raider-front')!;
      worldUnit['sideId'] = 'companies';
      mismatchedActive['bindingDigest'] = canonicalJson(mismatchedBinding);
      expect(() => readCompanyCombatAggregateState(mismatchedWorldUnit)).toThrow(TypeError);
    },
  );

  it('derives bridge-v6 parties from company sources and round-trips the frozen binding', () => {
    const f = fixture();
    const alliedSideId = sideId('allied-side');
    const firstNpcSideId = sideId('first-npc-side');
    const secondNpcSideId = sideId('second-npc-side');
    const worldParticipants = [
      {
        moralePolicy: 'human' as const,
        threatProfile: 'mill-slam' as const,
        entityId: 'world-first-npc',
        sourceId: 'world-first-npc-source',
        unitId: unitId('world-first-npc'),
        sideId: firstNpcSideId,
        position: { q: 2, r: -1 },
        weaponId: 'raider' as const,
        attributes: {
          accuracy: 55,
          armor: 20,
          defense: 40,
          health: 60,
          initiative: 40,
          morale: 60,
          stamina: 70,
        },
        initialPools: { health: 55, armor: 15, stamina: 60, morale: 60 },
      },
      {
        moralePolicy: 'human' as const,
        entityId: 'world-second-npc',
        sourceId: 'world-second-npc-source',
        unitId: unitId('world-second-npc'),
        sideId: secondNpcSideId,
        position: { q: 0, r: 2 },
        weaponId: 'raider' as const,
        attributes: {
          accuracy: 55,
          armor: 20,
          defense: 40,
          health: 60,
          initiative: 40,
          morale: 60,
          stamina: 70,
        },
        initialPools: { health: 55, armor: 15, stamina: 60, morale: 60 },
      },
    ];
    const evidence: EncounterPositionEvidence = {
      ...f.evidence,
      version: FIRST_HUNT_WORLD_BINDING_VERSION,
      setup: {
        schemaVersion: 3,
        battleId: f.request.battleId,
        rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
        seed: 23,
        map: { hexes: f.evidence.setup.map.hexes, blocked: [] },
        sides: [
          {
            id: alliedSideId,
            retreatHexes: f.evidence.setup.map.hexes.filter(({ q }) => q === -2),
          },
          {
            id: firstNpcSideId,
            retreatHexes: f.evidence.setup.map.hexes.filter(({ q }) => q === 2),
          },
          {
            id: secondNpcSideId,
            retreatHexes: f.evidence.setup.map.hexes.filter(({ r }) => r === 2),
          },
        ],
      },
      parties: f.evidence.parties.map((party) => ({ ...party, sideId: alliedSideId })),
      worldParticipants,
    };
    const binding = prepareEncounterBinding(f.sources, f.request, evidence);
    const setup = binding.setup;
    if (setup.schemaVersion !== 3) throw new Error('Expected V3 setup');
    expect(setup.sides).toHaveLength(3);
    expect(setup.parties).toHaveLength(4);
    expect(setup.units.filter((unit) => unit.sideId === alliedSideId)).toHaveLength(3);
    expect(setup.units.filter((unit) => unit.sideId === firstNpcSideId)).toHaveLength(1);
    expect(setup.units.filter((unit) => unit.sideId === secondNpcSideId)).toHaveLength(1);
    expect(setup.units.find((unit) => unit.id === unitId('world-first-npc'))?.threatProfile).toBe(
      'mill-slam',
    );
    expect(
      setup.parties
        .filter((party) => party.kind === 'player')
        .map((party) => party.controllerId)
        .sort(),
    ).toEqual(['a-company', 'b-company']);
    const journal = createCombatReceiptJournal(binding, f.sources[0]!.root.lifecycle.companyId);
    expect(journal.binding.setup).toEqual(setup);

    const state = {
      economy: f.root,
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    };
    const begun = prepareBeginCombatAggregate(state, f.sources, f.request, evidence);
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);
    expect(readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)))).toEqual(
      begun.next,
    );
    const missingPersistedTrait = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
    const missingTraitActive = (missingPersistedTrait['encounter'] as Record<string, unknown>)[
      'active'
    ] as Record<string, unknown>;
    const missingTraitBinding = missingTraitActive['binding'] as Record<string, unknown>;
    const missingTraitParticipants = missingTraitBinding['worldParticipants'] as Array<
      Record<string, unknown>
    >;
    Reflect.deleteProperty(missingTraitParticipants[0]!, 'threatProfile');
    missingTraitActive['bindingDigest'] = canonicalJson(missingTraitBinding);
    expect(() => readCompanyCombatAggregateState(missingPersistedTrait)).toThrow(TypeError);

    const missingSetupTrait = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
    const missingSetupActive = (missingSetupTrait['encounter'] as Record<string, unknown>)[
      'active'
    ] as Record<string, unknown>;
    const missingSetupBinding = missingSetupActive['binding'] as Record<string, unknown>;
    const missingSetup = missingSetupBinding['setup'] as Record<string, unknown>;
    const missingSetupUnits = missingSetup['units'] as Array<Record<string, unknown>>;
    Reflect.deleteProperty(
      missingSetupUnits.find((unit) => unit['id'] === 'world-first-npc')!,
      'threatProfile',
    );
    missingSetupActive['bindingDigest'] = canonicalJson(missingSetupBinding);
    expect(() => readCompanyCombatAggregateState(missingSetupTrait)).toThrow(TypeError);

    const unknownCombatParty = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
    const encounter = unknownCombatParty['encounter'] as Record<string, unknown>;
    const active = encounter['active'] as Record<string, unknown>;
    const savedBinding = active['binding'] as Record<string, unknown>;
    const savedSetup = savedBinding['setup'] as Record<string, unknown>;
    const savedUnits = savedSetup['units'] as Array<Record<string, unknown>>;
    savedUnits[0]!['partyId'] = 'unknown-party';
    active['bindingDigest'] = canonicalJson(savedBinding);
    expect(() => readCompanyCombatAggregateState(unknownCombatParty)).toThrow(TypeError);

    expect(() => prepareEncounterBinding(f.sources.slice(0, 1), f.request, evidence)).toThrow();
    const duplicatedMember: EncounterPositionEvidence = {
      ...evidence,
      parties: evidence.parties.map((party, index) =>
        index === 0 ? { ...party, members: [...party.members, party.members[0]!] } : party,
      ),
    };
    expect(() => prepareEncounterBinding(f.sources, f.request, duplicatedMember)).toThrow();
  });

  it('restores V7 parties and refuses a V6 fighter projection spliced into a V7 fight', () => {
    const f = fixture();
    const begun = prepareBeginCombatAggregate(
      {
        economy: f.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      },
      f.sources,
      f.request,
      {
        ...f.evidence,
        setup: { ...f.evidence.setup, schemaVersion: 3, rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID },
      },
    );
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);
    const restored = readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)));
    expect(restored).toEqual(begun.next);
    const mixed = structuredClone(restored);
    const active = mixed.encounter.active!;
    const projection = active.binding.participants[0]!.projection;
    expect(projection).toMatchObject({
      schemaVersion: 7,
      combatRulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
    });
    Object.assign(projection, {
      schemaVersion: 6,
      combatRulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
    });
    Reflect.set(active, 'bindingDigest', canonicalJson(active.binding));
    expect(() => readCompanyCombatAggregateState(mixed)).toThrow(TypeError);
  });

  it('round-trips a V7 fight in better and named gear, and refuses changed numbers', () => {
    const f = fixture();
    const replacements = {
      sword: { definitionId: 'knight-sword' },
      'padded-coat': {
        definitionId: 'mail-coat',
        maximumCondition: 97,
        named: {
          nameId: 'seven-patches',
          bonuses: { armorPointsPercent: 15, burdenPercent: -40 },
        },
      },
    };
    for (const { root } of f.sources)
      Reflect.set(
        root.physical,
        'items',
        root.physical.items.map((entry) => ({
          ...entry,
          ...replacements[entry.definitionId as keyof typeof replacements],
        })),
      );
    const begun = prepareBeginCombatAggregate(
      {
        economy: f.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      },
      f.sources,
      f.request,
      {
        ...f.evidence,
        setup: { ...f.evidence.setup, schemaVersion: 3, rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID },
      },
    );
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);
    const leader = begun.binding.initial.state.units.find((unit) => unit.id === 'a-leader-unit')!;
    expect(leader).toMatchObject({
      weaponId: 'sword-shield',
      weapon: { baseDamage: 26, staminaCost: 12 },
      attributes: { armor: 97, stamina: 74 },
    });
    const restored = readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)));
    expect(restored).toEqual(begun.next);

    type Active = NonNullable<typeof restored.encounter.active>;
    const reading = (change: (binding: Active['binding'], state: typeof restored) => void) => {
      const saved = structuredClone(restored);
      const active = saved.encounter.active!;
      change(active.binding, saved);
      Reflect.set(active, 'bindingDigest', canonicalJson(active.binding));
      return () => readCompanyCombatAggregateState(saved);
    };
    expect(reading(() => undefined)).not.toThrow();
    // Stronger than the projection, out of bounds, or gone from the battle.
    for (const weapon of [{ ...leader.weapon, baseDamage: 40 }, { baseDamage: 26 }, undefined])
      expect(
        reading(({ setup }) => {
          const unit = setup.units.find(({ id }) => id === leader.id)!;
          if (weapon) Object.assign(unit, { weapon });
          else Reflect.deleteProperty(unit, 'weapon');
        }),
      ).toThrow(TypeError);
    expect(
      reading((_, { economy: { physical } }) => {
        const coat = physical!.items.find((entry) => entry.named)!;
        Object.assign(coat.named!.bonuses, { burdenPercent: -90 });
      }),
    ).toThrow(TypeError);

    // The fight wears down the named coat itself, never past its own maximum.
    const { companyId } = f.root.lifecycle;
    let root = applyCombatInitialReceipt(f.root, begun.binding, companyId);
    let { state } = begun.binding.initial;
    const armor = () => state.units.find((unit) => unit.id === 'a-leader-unit')!.armor;
    for (let i = 0; i < 80 && state.status === 'active' && armor() === 20; i++) {
      const result = applyCombatCommand(state, chooseAiCommand(state));
      if (!result.ok) throw new Error(result.error.code);
      root = applyCombatPhysicalReceipt(root, begun.binding, companyId, state, result.state);
      state = result.state;
    }
    expect(armor()).toBeLessThan(20);
    expect(root.physical.items.find(({ itemId }) => itemId === 'a-leader-padded-coat')).toEqual({
      ...f.root.physical.items.find(({ itemId }) => itemId === 'a-leader-padded-coat'),
      currentCondition: armor(),
    });
  });

  it('carries only actual V6 losses into a new company while old saves use absolute pools', () => {
    const f = fixture();
    const companyId = f.root.lifecycle.companyId;
    const leader = f.root.physical.vitals.find((v) => v.characterId === 'a-leader')!;
    Reflect.set(leader, 'currentHealth', 100);
    const evidence: EncounterPositionEvidence = {
      ...f.evidence,
      version: FIRST_HUNT_WORLD_BINDING_VERSION,
      setup: { ...f.evidence.setup, schemaVersion: 3, rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID },
      parties: [f.party],
      worldParticipants: [
        {
          entityId: 'world-raider',
          sourceId: 'raider-genesis',
          unitId: unitId('world-raider'),
          sideId: f.evidence.setup.sides[1]!.id,
          position: { q: 0, r: 0 },
          weaponId: 'raider',
          moralePolicy: 'human',
          attributes: {
            accuracy: 100,
            armor: 100,
            defense: 95,
            health: 100,
            initiative: 80,
            morale: 100,
            stamina: 100,
          },
          initialPools: { health: 100, armor: 100, stamina: 100, morale: 100 },
        },
      ],
    };
    const begun = prepareBeginCombatAggregate(
      {
        economy: f.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      },
      [f.sources[0]!],
      f.request,
      evidence,
    );
    if (begun.kind !== 'PREPARED' || begun.binding.version !== FIRST_HUNT_WORLD_BINDING_VERSION)
      throw new Error('Expected hunt');
    const binding = begun.binding;
    expect(binding.schemaVersion).toBe(2);
    const stored = reload(begun.next);
    const active = stored.encounter.active!;
    for (const version of [1, 2, 3]) {
      const saved = { ...binding, schemaVersion: version };
      const read = () =>
        readCompanyCombatAggregateState({
          ...stored,
          encounter: {
            ...stored.encounter,
            active: { ...active, binding: saved, bindingDigest: canonicalJson(saved) },
          },
        });
      if (version === 3) expect(read).toThrow(TypeError);
      else expect(read().encounter.active?.binding).toEqual(saved);
    }
    const legacy = applyCombatInitialReceipt(f.root, { ...binding, schemaVersion: 1 }, companyId);
    const vitals = (root: typeof f.root) =>
      root.physical.vitals.find((v) => v.characterId === 'a-leader')!;
    expect(vitals(legacy)).toMatchObject({ currentHealth: 60, currentStamina: 80 });
    let root = applyCombatInitialReceipt(f.root, binding, companyId);
    expect(vitals(root)).toEqual(leader);
    expect(root.physical.vitals.find((v) => v.characterId === 'a-worker-0')?.currentHealth).toBe(
      37,
    );
    let journal = createCombatReceiptJournal(binding, companyId);
    const append = (transition: CombatTransition, action: CombatCommand | null) => {
      const packet = receiptPacket({ ...f, binding, journal }, transition, action);
      journal = prepareCombatReceipt(journal, packet.request, packet.context).journal;
    };
    append(binding.initial, null);
    let state = binding.initial.state;
    let hit = false,
      recovered = false,
      spent = false;
    for (let i = 0; i < 60 && state.status === 'active'; i++) {
      const cmd = chooseAiCommand(state);
      const result = applyCombatCommand(state, cmd);
      if (!result.ok) throw new Error(result.error.code);
      append({ state: result.state, events: result.events }, cmd);
      const before = vitals(root);
      if (i === 0) {
        const drifted = reload(root);
        Reflect.set(vitals(drifted), 'currentHealth', 99);
        expect(() =>
          applyCombatPhysicalReceipt(drifted, binding, companyId, state, result.state),
        ).toThrow('INVALID_SOURCE');
        expect(vitals(drifted).currentHealth).toBe(99);
      }
      root = applyCombatPhysicalReceipt(root, binding, companyId, state, result.state);
      const after = vitals(root);
      const unit = result.state.units.find((u) => u.id === 'a-leader-unit')!;
      const injured = result.state.units.find((u) => u.id === 'a-worker-0-unit')!;
      expect(root.physical.vitals.find((v) => v.characterId === 'a-worker-0')?.currentHealth).toBe(
        injured.health,
      );
      if (!hit && unit.health < 60 && unit.health > 0) {
        expect(prepareCombatPhysicalEffects(f.root, reload(journal)).root.physical).toEqual(
          root.physical,
        );
      }
      expect(after.currentHealth).toBe(unit.health === 0 ? 0 : unit.health + 40);
      expect(after.currentStamina).toBe(unit.stamina + 20);
      hit ||= after.currentHealth > 0 && after.currentHealth < 100;
      spent ||= after.currentStamina < before.currentStamina;
      recovered ||= after.currentStamina > before.currentStamina;
      state = result.state;
      if (unit.health === 0) break;
    }
    expect({ hit, spent, recovered, health: vitals(root).currentHealth }).toEqual({
      hit: true,
      spent: true,
      recovered: true,
      health: 0,
    });
    expect(prepareCombatPhysicalEffects(f.root, reload(journal)).root.physical).toEqual(
      root.physical,
    );
    expect(leader.currentHealth).toBe(100);
  });

  it('reads a V6 initial transition that passes all-incapable sides to round limit', () => {
    const f = fixture();
    const evidence: EncounterPositionEvidence = {
      ...f.evidence,
      setup: {
        ...f.evidence.setup,
        schemaVersion: 3,
        rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      },
    };
    const aggregate = {
      economy: f.root,
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    };
    const begun = prepareBeginCombatAggregate(aggregate, f.sources, f.request, evidence);
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);

    const stored = JSON.parse(JSON.stringify(begun.next)) as Record<string, unknown>;
    const encounter = stored['encounter'] as Record<string, unknown>;
    const active = encounter['active'] as Record<string, unknown>;
    const binding = active['binding'] as Record<string, unknown>;
    const setup = binding['setup'] as Record<string, unknown>;
    const units = setup['units'] as Array<Record<string, unknown>>;
    const participants = binding['participants'] as Array<Record<string, unknown>>;
    for (const unit of units) {
      unit['capabilities'] = { move: false, attack: false, defend: false, retreat: false };
    }
    for (const participant of participants) {
      const projection = participant['projection'] as Record<string, unknown>;
      projection['capabilities'] = { move: false, attack: false, defend: false, retreat: false };
    }
    binding['initial'] = startBattleV3(setup as unknown as BattleSetupV3);
    active['bindingDigest'] = canonicalJson(binding);

    const roundTrip = readCompanyCombatAggregateState(stored);
    expect(roundTrip.encounter.active?.binding.initial.state).toMatchObject({
      status: 'resolved',
      activation: null,
      round: 60,
      outcome: { reason: 'round-limit' },
    });
  });

  it('freezes the numbers of a foe weapon in V7 and refuses them changed or in V6', () => {
    const f = fixture();
    const weapon = itemWeaponNumbers({ definitionId: 'war-axe' })!;
    const evidence = (rulesetId: typeof M1_DOMAIN_BRIDGE_V7_RULESET_ID | 'm1-domain-bridge-v6') =>
      ({
        ...f.evidence,
        version: FIRST_HUNT_WORLD_BINDING_VERSION,
        setup: { ...f.evidence.setup, schemaVersion: 3, rulesetId },
        worldParticipants: [
          {
            entityId: 'world-veteran',
            sourceId: 'world-veteran-genesis',
            unitId: unitId('world-veteran'),
            sideId: f.evidence.setup.sides[1]!.id,
            position: { q: 2, r: -1 },
            weaponId: 'raider',
            weapon,
            moralePolicy: 'human',
            attributes: {
              accuracy: 22,
              armor: 60,
              defense: 6,
              health: 60,
              initiative: 40,
              morale: 100,
              stamina: 80,
            },
            initialPools: { health: 60, armor: 60, stamina: 80, morale: 100 },
          },
        ],
      }) as unknown as EncounterPositionEvidence;
    const state = {
      economy: f.root,
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    };
    const begun = prepareBeginCombatAggregate(
      state,
      f.sources,
      f.request,
      evidence(M1_DOMAIN_BRIDGE_V7_RULESET_ID),
    );
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);
    expect(
      begun.binding.initial.state.units.find(({ id }) => id === 'world-veteran'),
    ).toMatchObject({ weaponId: 'raider', weapon: { baseDamage: 24, ignoresShieldGuard: true } });
    const restored = readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)));
    expect(restored).toEqual(begun.next);
    for (const changed of [{ ...weapon, baseDamage: 25 }, { baseDamage: 24 }, undefined]) {
      const saved = structuredClone(restored);
      const active = saved.encounter.active!;
      const participant = active.binding.worldParticipants![0]!;
      if (changed) Object.assign(participant, { weapon: changed });
      else Reflect.deleteProperty(participant, 'weapon');
      Reflect.set(active, 'bindingDigest', canonicalJson(active.binding));
      expect(() => readCompanyCombatAggregateState(saved)).toThrow(TypeError);
    }
    expect(() =>
      prepareEncounterBinding(f.sources, f.request, evidence(M1_DOMAIN_BRIDGE_V6_RULESET_ID)),
    ).toThrow();
  });

  it('freezes the people a company protects and refuses anybody else in their place', () => {
    const f = fixture();
    const pools = { health: 50, armor: 0, stamina: 80, morale: 60 };
    const bystander = (id: string, side: 0 | 1, r: number) => ({
      entityId: id,
      sourceId: `${id}-source`,
      unitId: unitId(id),
      sideId: f.evidence.setup.sides[side]!.id,
      position: { q: side ? 1 : -2, r },
      weaponId: side ? 'raider' : 'fists',
      moralePolicy: 'human',
      attributes: { ...pools, accuracy: 0, defense: 5, initiative: 30, morale: 100 },
      initialPools: pools,
    });
    const evidence = (
      changes: object = {},
      rulesetId: string = M1_DOMAIN_BRIDGE_V7_RULESET_ID,
    ): EncounterPositionEvidence =>
      ({
        ...f.evidence,
        version: FIRST_HUNT_WORLD_BINDING_VERSION,
        setup: { ...f.evidence.setup, schemaVersion: 3, rulesetId },
        parties: [f.party],
        worldParticipants: [
          { ...bystander('merchant', 0, 0), guarded: 'WALKING', ...changes },
          { ...bystander('wounded', 0, 1), guarded: 'CARRIED' },
          bystander('raider', 1, 0),
        ],
      }) as unknown as EncounterPositionEvidence;
    const sources = [f.sources[0]!];
    const begun = prepareBeginCombatAggregate(
      {
        economy: f.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      },
      sources,
      f.request,
      evidence(),
    );
    if (begun.kind !== 'PREPARED') throw new Error(begun.error);
    const { units } = begun.binding.setup;
    const abilities = { move: true, attack: true, defend: true, retreat: true };
    expect(units.find(({ id }) => id === 'raider')!.capabilities).toEqual(abilities);
    expect(units.find(({ id }) => id === 'merchant')!.capabilities).toEqual({
      ...abilities,
      attack: false,
    });
    expect(units.find(({ id }) => id === 'wounded')!.capabilities).toEqual({
      move: false,
      attack: false,
      defend: true,
      retreat: false,
    });
    expect(units.some((unit) => Object.hasOwn(unit, 'guarded'))).toBe(false);

    const restored = readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)));
    expect(restored).toEqual(begun.next);
    for (const [index, guarded] of [
      [0, undefined],
      [0, 'CARRIED'],
      [0, 'RUNNING'],
      [2, 'WALKING'],
    ] as const) {
      const saved = structuredClone(restored);
      const active = saved.encounter.active!;
      const participant = active.binding.worldParticipants![index]!;
      if (guarded) Object.assign(participant, { guarded });
      else Reflect.deleteProperty(participant, 'guarded');
      Reflect.set(active, 'bindingDigest', canonicalJson(active.binding));
      expect(() => readCompanyCombatAggregateState(saved)).toThrow(TypeError);
    }

    for (const changes of [
      { guarded: 'RUNNING' },
      { weaponId: 'raider' },
      { weapon: itemWeaponNumbers({ definitionId: 'war-axe' }) },
      { threatProfile: 'charge' },
      { moralePolicy: 'beast' },
      { sideId: f.evidence.setup.sides[1]!.id },
    ])
      expect(() => prepareEncounterBinding(sources, f.request, evidence(changes))).toThrow(
        'INVALID_SOURCE',
      );
    expect(() =>
      prepareEncounterBinding(sources, f.request, evidence({}, M1_DOMAIN_BRIDGE_V6_RULESET_ID)),
    ).toThrow('INVALID_SOURCE');
  });

  it('rejects a world mill-slam trait on the legacy V2 binding path', () => {
    const f = fixture();
    const evidence: EncounterPositionEvidence = {
      ...f.evidence,
      version: FIRST_HUNT_WORLD_BINDING_VERSION,
      worldParticipants: [
        {
          entityId: 'world-raider-front',
          sourceId: 'world-raider-genesis',
          unitId: unitId('world-raider-front'),
          sideId: f.evidence.setup.sides[1]!.id,
          position: { q: 2, r: -1 },
          weaponId: 'raider',
          attributes: {
            accuracy: 55,
            armor: 20,
            defense: 40,
            health: 60,
            initiative: 40,
            morale: 60,
            stamina: 70,
          },
          initialPools: { health: 55, armor: 15, stamina: 60, morale: 60 },
          threatProfile: 'mill-slam',
        },
      ],
    };
    expect(() => prepareEncounterBinding(f.sources, f.request, evidence)).toThrow();
  });

  type Fixture = ReturnType<typeof fixture>;
  const failures: readonly [string, (f: Fixture) => object, string, unknown][] = [
    ['foreign world', (f) => f.evidence, 'worldId', 'foreign'],
    ['foreign battle', (f) => f.request, 'battleId', 'other'],
    ['foreign company', (f) => f.party, 'companyId', 'foreign'],
    ['foreign party', (f) => f.party, 'partyId', 'foreign'],
    ['stale revision', (f) => f.party, 'revision', '1'],
    ['unknown version', (f) => f.evidence, 'version', 'unknown'],
    ['incomplete graph', (f) => f.sources[0]!.context, 'completeGraph', false],
    ['unsettled time', (f) => f.root.finance, 'processedTick', '0'],
    ['missing wounded', (f) => f.party.members, 'length', 1],
    ['remote reserve', (f) => f.member, 'characterId', 'a-provider'],
    ['duplicate character', (f) => f.member, 'characterId', 'a-leader'],
    ['duplicate unit', (f) => f.member, 'unitId', 'a-leader-unit'],
    ['duplicate position', (f) => f.member, 'position', { q: -1, r: 0 }],
    ['blocked position', (f) => f.evidence.setup.map, 'blocked', [{ q: -1, r: 0 }]],
    ['off-map position', (f) => f.member, 'position', { q: 99, r: 0 }],
    ['unknown morale', (f) => f.vitals, 'morale', undefined],
    ['missing shield', (f) => f.shield, 'equipped', null],
    ['false slots', (f) => f.spear.equipped!, 'slots', ['MAIN_HAND', 'OFF_HAND', 'BELT']],
    ['duplicate item', (f) => f.spear, 'itemId', 'a-leader-shield'],
  ];
  it.each(failures)('rejects %s atomically', (_, target, key, value) => {
    const f = structuredClone(fixture());
    if (value === undefined) Reflect.deleteProperty(target(f), key);
    else Reflect.set(target(f), key, value);
    const before = canonicalJson(f);
    expect(() => prepareEncounterBinding(f.sources, f.request, f.evidence)).toThrow();
    expect(canonicalJson(f)).toBe(before);
  });
  it('rejects an active binding without partially binding earlier members', () => {
    const f = fixture();
    const presence = f.root.lifecycle.characters[1]!.presence;
    Reflect.set(presence, 'availability', 'IN_ENCOUNTER');
    Reflect.set(presence, 'encounterBindingId', 'other');
    const before = canonicalJson(f);
    const prepare = () => prepareEncounterBinding(f.sources, f.request, f.evidence);
    expect(prepare).toThrow('INCOMPATIBLE_ACTIVITY');
    expect(canonicalJson(f)).toBe(before);
  });
  it('rejects an immobile actual member rather than creating a mobile V2 unit', () => {
    const f = fixture();
    const loaded = withLoadedConditions(f.root, { 'a-worker-0': ['critical-bleed'] }, 'critical');
    f.sources[0] = { ...f.sources[0]!, root: { ...loaded, physical: loaded.physical! } };
    const before = canonicalJson(f.sources);
    const prepare = () => prepareEncounterBinding(f.sources, f.request, f.evidence);
    expect(prepare).toThrow('INCOMPATIBLE_ACTIVITY');
    expect(canonicalJson(f.sources)).toBe(before);
  });
  it('does not generate an opponent to satisfy the V2 minimum', () => {
    const f = fixture();
    f.sources.pop();
    Reflect.set(f.evidence, 'parties', f.evidence.parties.slice(0, 1));
    const prepare = () => prepareEncounterBinding(f.sources, f.request, f.evidence);
    expect(prepare).toThrow('at least one unit');
  });
});

function receiptFixture() {
  const f = fixture();
  const binding = prepareEncounterBinding(f.sources, f.request, f.evidence);
  const journal = createCombatReceiptJournal(binding, f.root.lifecycle.companyId);
  return { ...f, binding, journal };
}
function receiptPacket(
  f: ReturnType<typeof receiptFixture>,
  transition: CombatTransition,
  kernelCommand: CombatCommand | null = null,
) {
  const receiptId = `${transition.state.battleId}:${transition.state.revision}`;
  const payload = {
    bindingId: f.binding.bindingId,
    receiptId,
    revision: String(transition.state.revision),
    orderedEvents: transition.events,
  };
  const request = {
    ...command(f.root, 'ConsumeCombatReceipt', payload, receiptId, 'COMBAT_RECEIPT'),
    payload,
    sourceEventId: receiptId,
  };
  const ctx: CombatReceiptContext = {
    ...context(f.root, request),
    binding: f.binding,
    kernelCommand,
    transition,
  };
  return { request, context: ctx };
}
function nextReceipt(f: ReturnType<typeof receiptFixture>, journal: CombatReceiptJournal) {
  const state = journal.receipts.at(-1)!.transition.state;
  const kernelCommand: CombatCommand = {
    type: 'defend',
    commandId: commandId(`kernel-${state.revision + 1}`),
    activationId: state.activation!.id,
    actorId: state.activation!.unitId,
  };
  const result = applyCombatCommand(state, kernelCommand);
  if (!result.ok) throw new Error(result.error.code);
  return receiptPacket(f, { state: result.state, events: result.events }, kernelCommand);
}
function reload<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
function grant(packet: ReturnType<typeof receiptPacket>) {
  Reflect.set(packet.context, 'internalGrant', {
    commandId: packet.request.commandId,
    sourceEventId: packet.request.sourceEventId,
    canonicalRequest: canonicalJson(packet.request),
  });
}

describe('G06 — trusted sequential receipt preparation, not applied effects', () => {
  it('follows real G05/kernel revisions through JSON without changing the binding or companies', () => {
    const f = receiptFixture();
    const before = JSON.stringify(f.sources);
    let journal: CombatReceiptJournal = f.journal;
    let restored: CombatReceiptJournal = reload(journal);
    expect(f.binding.initial.state).toMatchObject({ schemaVersion: 1, revision: 0 });
    expect(f.binding.setup.schemaVersion).toBe(2);
    expect(f.binding.initial.events).toHaveLength(3);
    for (let index = 0; index < 5; index++) {
      const packet = index ? nextReceipt(f, journal) : receiptPacket(f, f.binding.initial);
      const unchanged = JSON.stringify(journal);
      const result = prepareCombatReceipt(journal, packet.request, packet.context);
      const wire = reload(packet);
      restored = prepareCombatReceipt(reload(restored), wire.request, wire.context).journal;
      expect(JSON.stringify(journal)).toBe(unchanged);
      expect(result.receipt.status).toBe('PREPARED');
      expect(result.receipt.sourceEventIds).toEqual(
        packet.context.transition.events.map((_, i) => `${packet.request.sourceEventId}:${i}`),
      );
      journal = result.journal;
    }
    expect(restored).toEqual(journal);
    expect(journal.proposedLastAppliedRevision).toBe(4);
    expect(journal.binding.lastAppliedRevision).toBe(f.binding.initial.state.revision);
    expect(JSON.stringify(f.sources)).toBe(before);
    const commands = journal.receipts.flatMap((r) => (r.kernelCommand ? [r.kernelCommand] : []));
    const replay = replayCombat({
      schemaVersion: 2,
      setup: f.binding.setup as BattleSetupV2,
      commands,
    });
    expect(replay.state).toEqual(journal.receipts.at(-1)!.transition.state);
  });

  it('returns the original authorized receipt after later preparations and owns every snapshot', () => {
    const f = receiptFixture();
    const packet = reload(receiptPacket(f, f.binding.initial));
    const initial = prepareCombatReceipt(f.journal, packet.request, packet.context);
    const next = nextReceipt(f, initial.journal);
    const later = prepareCombatReceipt(initial.journal, next.request, next.context);
    const exact = prepareCombatReceipt(reload(later.journal), packet.request, packet.context);
    expect(exact.receipt).toEqual(initial.receipt);
    expect(exact.journal).toEqual(later.journal);
    const retry = reload(packet);
    retry.request.commandId = 'new-transport-id';
    Reflect.set(retry.request, 'expectedRevision', '999');
    grant(retry);
    const repeated = prepareCombatReceipt(reload(later.journal), retry.request, retry.context);
    expect(repeated.receipt).toEqual(initial.receipt);
    expect(repeated.journal).toEqual(later.journal);
    const saved = JSON.stringify(initial);
    Reflect.set(packet.context.transition.state.units[0]!, 'health', 1);
    Reflect.set(packet.request, 'sourceEventId', 'changed');
    expect(JSON.stringify(initial)).toBe(saved);
    expect(Reflect.set(initial.receipt.transition.state, 'revision', 99)).toBe(false);
  });

  it('retains ordinal identity even for two identical-looking actual event values', () => {
    const f = receiptFixture();
    const event = f.binding.initial.events[0]!;
    expect(combatReceiptEventIds('battle:0', [event, reload(event)])).toEqual([
      'battle:0:0',
      'battle:0:1',
    ]);
    expect(() => combatReceiptEventIds('x'.repeat(256), [event])).toThrow();
  });

  function failureInput() {
    const f = receiptFixture();
    const start = receiptPacket(f, f.binding.initial);
    const initial = prepareCombatReceipt(f.journal, start.request, start.context);
    return reload({ journal: initial.journal, ...nextReceipt(f, initial.journal) });
  }
  type FailureInput = ReturnType<typeof failureInput>;
  const failures: readonly [string, (f: FailureInput) => object, string, unknown][] = [
    ['no adapter grant', (f) => f.context, 'internalGrant', undefined],
    ['player principal', (f) => f.context.principal, 'kind', 'PLAYER'],
    ['client verification flag', (f) => f.request, 'verified', true],
    ['foreign world', (f) => f.context.binding, 'worldId', 'foreign'],
    ['foreign binding', (f) => f.context.binding, 'bindingId', 'foreign'],
    ['foreign participant', (f) => f.context.binding.participants[0]!, 'unitId', 'foreign'],
    ['unknown binding version', (f) => f.context.binding, 'version', 'unknown'],
    ['wrong envelope binding', (f) => f.request.payload, 'bindingId', 'foreign'],
    ['noncanonical receipt key', (f) => f.request.payload, 'receiptId', 'battle:01'],
    ['wrong source key', (f) => f.request, 'sourceEventId', 'foreign'],
    ['stale company revision', (f) => f.request, 'expectedRevision', '999'],
    ['contradictory envelope revision', (f) => f.request.payload, 'revision', '2'],
    ['V2 is not state schema', (f) => f.context.transition.state, 'schemaVersion', 2],
    ['foreign battle', (f) => f.context.transition.state, 'battleId', 'foreign'],
    ['wrong event revision', (f) => f.context.transition.events[0]!, 'revision', 2],
    ['unknown event unit', (f) => f.context.transition.events[0]!, 'unitId', 'foreign'],
    ['unknown state unit', (f) => f.context.transition.state.units[0]!, 'id', 'foreign'],
    ['invalid kernel identity', (f) => f.context.kernelCommand!, 'commandId', ''],
    ['invalid activation', (f) => f.context.kernelCommand!, 'activationId', 'old'],
    ['missing historical body', (f) => f.journal.receipts[0]!.request, 'payload', {}],
    ['contradictory offset', (f) => f.journal, 'proposedLastAppliedRevision', 9],
  ];
  it.each(failures)('rejects %s without touching any input', (_, target, key, value) => {
    const f = failureInput();
    if (value === undefined) Reflect.deleteProperty(target(f), key);
    else Reflect.set(target(f), key, value);
    Reflect.set(f.request.payload, 'orderedEvents', f.context.transition.events);
    if (f.context.internalGrant) grant(f);
    const before = JSON.stringify(f);
    expect(() => prepareCombatReceipt(f.journal, f.request, f.context)).toThrow();
    expect(JSON.stringify(f)).toBe(before);
  });

  it('rejects gaps and changed authorized replays, including after reload', () => {
    const f = receiptFixture();
    const first = receiptPacket(f, f.binding.initial);
    const initial = prepareCombatReceipt(f.journal, first.request, first.context);
    const next = nextReceipt(f, initial.journal);
    expect(() => prepareCombatReceipt(f.journal, next.request, next.context)).toThrow(
      'STALE_REVISION',
    );
    const changed = reload(first);
    changed.request.commandId = 'changed-retry';
    Reflect.set(changed.context.transition.events[0]!, 'seed', 999);
    Reflect.set(changed.request.payload, 'orderedEvents', changed.context.transition.events);
    grant(changed);
    expect(() =>
      prepareCombatReceipt(reload(initial.journal), changed.request, changed.context),
    ).toThrow('IDEMPOTENCY_CONFLICT');
    const reordered = reload(first);
    const events = [...reordered.context.transition.events].reverse();
    Reflect.set(reordered.context.transition, 'events', events);
    Reflect.set(reordered.request.payload, 'orderedEvents', reordered.context.transition.events);
    grant(reordered);
    expect(() =>
      prepareCombatReceipt(initial.journal, reordered.request, reordered.context),
    ).toThrow('IDEMPOTENCY_CONFLICT');
    const concealed = reload(changed);
    Reflect.deleteProperty(concealed.context, 'internalGrant');
    expect(() =>
      prepareCombatReceipt(initial.journal, concealed.request, concealed.context),
    ).toThrow('INVALID_SOURCE');
    expect(initial.journal.binding.lastAppliedRevision).toBe(0);
  });
});

it.each([3, 4, 5] as const)(
  'binds the entire mixed v%s party and reloads its strict aggregate without invented gear',
  (version) => {
    const f = fixture();
    const first = f.sources[0]!;
    const unarmed = first.root.lifecycle.characters.find(
      (entry) => entry.identity.characterId === 'a-worker-0',
    )!;
    let root = {
      ...first.root,
      physical: {
        ...first.root.physical,
        items: first.root.physical.items.map((item) =>
          item.equipped?.characterId === unarmed.identity.characterId &&
          item.equipped.slots.includes('MAIN_HAND')
            ? { ...item, equipped: null }
            : item,
        ),
      },
    };
    root = withLoadedConditions(
      root,
      { 'a-worker-0': ['critical-bleed'] },
      'critical',
    ) as typeof root;
    f.sources[0] = { ...first, root };
    const evidence = {
      ...f.evidence,
      setup: {
        ...f.evidence.setup,
        rulesetId:
          version === 5
            ? M1_DOMAIN_BRIDGE_V5_RULESET_ID
            : version === 4
              ? M1_DOMAIN_BRIDGE_V4_RULESET_ID
              : M1_DOMAIN_BRIDGE_V3_RULESET_ID,
        map: {
          ...f.evidence.setup.map,
          ...(version >= 4
            ? {
                tiles: [
                  {
                    ...f.evidence.setup.map.hexes[0]!,
                    height: 1 as const,
                    terrain: 'mud' as const,
                  },
                ],
              }
            : {}),
        },
      },
    };
    const binding = prepareEncounterBinding(f.sources, f.request, evidence);
    if (version >= 4)
      expect(
        binding.participants.every(
          (entry) =>
            (entry.projection.schemaVersion === 4 || entry.projection.schemaVersion === 5) &&
            entry.projection.schemaVersion === version &&
            entry.projection.combatRulesetId === evidence.setup.rulesetId &&
            JSON.stringify(entry.projection.skillRanks) === '{}',
        ),
      ).toBe(true);
    expect(binding.participants).toHaveLength(
      f.evidence.parties.flatMap((entry) => entry.members).length,
    );
    expect(
      binding.participants.find((entry) => entry.projection.characterId === 'a-worker-0')!
        .projection,
    ).toMatchObject({
      weapon: { profileId: 'fists', skillId: null },
      capabilities: { move: false, retreat: false },
    });
    const aggregate = {
      economy: root,
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    };
    const begun = prepareBeginCombatAggregate(aggregate, f.sources, f.request, evidence);
    expect(begun.kind).toBe('PREPARED');
    if (begun.kind !== 'PREPARED') throw new Error('begin rejected');
    expect(readCompanyCombatAggregateState(JSON.parse(JSON.stringify(begun.next)))).toEqual(
      begun.next,
    );
    if (version >= 4) {
      expect(begun.binding.setup.map.tiles).toEqual(evidence.setup.map.tiles);
      for (const patch of [
        { q: 0.5 },
        { r: '0' },
        { height: 3 },
        { terrain: 'water' },
        { extra: true },
      ]) {
        const malformed = JSON.parse(JSON.stringify(begun.next));
        Object.assign(malformed.encounter.active.binding.setup.map.tiles[0], patch);
        expect(() => readCompanyCombatAggregateState(malformed)).toThrow(TypeError);
      }
    }
  },
);
