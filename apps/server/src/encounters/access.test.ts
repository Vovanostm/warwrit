import * as combat from '@warwrit/game-core';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  FIRST_HUNT_COMBAT_MAP,
  FIRST_HUNT_HOSTILE_GENESIS,
  FIRST_HUNT_RETREAT_HEXES,
  M1_DOMAIN_BRIDGE_V2_RULESET_ID,
} from '@warwrit/game-core';
import { describe, expect, it } from 'vitest';
import { isEncounterTacticalPreviewDto } from '@warwrit/protocol';

import { toEncounterControlGrant, toEncounterPublicProjection } from './access.js';
import type { EncounterStoredRow } from './executor.js';

describe('public encounter projection', () => {
  it('publishes deterministic FIRST HUNT board geometry without private setup data', () => {
    const encounterId = 'public-projection-map';
    const alliedSide = combat.sideId('first-hunt-companies');
    const hostileSide = combat.sideId('first-hunt-hostiles');
    const hostile = FIRST_HUNT_HOSTILE_GENESIS[0];
    const alliedPosition = FIRST_HUNT_ALLIED_SLOTS[0];
    if (hostile === undefined || alliedPosition === undefined)
      throw new Error('FIRST HUNT profile units are unavailable');
    const setup: combat.BattleSetupV2 = {
      schemaVersion: combat.COMBAT_V2_SCHEMA_VERSION,
      battleId: combat.battleId(encounterId),
      rulesetId: M1_DOMAIN_BRIDGE_V2_RULESET_ID,
      seed: 7,
      map: {
        hexes: [...FIRST_HUNT_COMBAT_MAP.hexes].reverse(),
        blocked: FIRST_HUNT_COMBAT_MAP.blocked,
      },
      sides: [
        { id: alliedSide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied },
        { id: hostileSide, retreatHexes: FIRST_HUNT_RETREAT_HEXES.hostile },
      ],
      units: [
        {
          id: combat.unitId('test-company-member'),
          sideId: alliedSide,
          position: alliedPosition,
          weaponId: 'sword-shield',
          attributes: {
            health: 60,
            armor: 40,
            stamina: 80,
            initiative: 120,
            accuracy: 22,
            defense: 6,
            morale: 100,
          },
          initialPools: { health: 40, armor: 40, stamina: 80, morale: 100 },
        },
        {
          id: combat.unitId(hostile.entityId),
          sideId: hostileSide,
          position: hostile.position,
          weaponId: hostile.weaponId,
          attributes: hostile.attributes,
          initialPools: hostile.initialPools,
        },
      ],
    };
    const started = combat.startBattleV2(setup);
    const encounter: EncounterStoredRow = {
      id: encounterId,
      schema_version: combat.COMBAT_V2_SCHEMA_VERSION,
      setup,
      state: {
        ...started.state,
        units: started.state.units.map((unit) => ({ ...unit, health: 20 })),
      },
      revision: started.state.revision,
      status: started.state.status,
      activation_id: started.state.activation?.id ?? null,
      activation_epoch: 1,
      deadline_at: null,
      ai_wake_at: null,
    };

    const projection = toEncounterPublicProjection(encounter);
    expect(projection).not.toHaveProperty('admissionLight');
    expect(toEncounterPublicProjection({ ...encounter, admission_light: null })).not.toHaveProperty(
      'admissionLight',
    );

    const attack = {
      type: 'attack.resolved' as const,
      battleId: setup.battleId,
      revision: 1,
      attackerId: setup.units[0]!.id,
      targetId: setup.units[1]!.id,
      hit: false,
      roll: 99,
      hitChance: 25,
    };
    const afterAttack = toEncounterPublicProjection({ ...encounter, revision: 1 }, [
      { ...attack, revision: 0 },
      { ...attack, targetId: combat.unitId('invisible') },
      attack,
    ]);
    expect(afterAttack.motion).toEqual([
      {
        kind: 'attack',
        unitId: attack.attackerId,
        targetId: attack.targetId,
        hit: false,
      },
    ]);
    const log = afterAttack.eventLog!;
    expect(log.events.map(({ revision, ordinal }) => [revision, ordinal])).toEqual([
      [0, 0],
      [1, 1],
    ]);
    expect(log.events[1]).toMatchObject({
      unitId: attack.attackerId,
      targetId: attack.targetId,
      hit: false,
    });
    expect(log.events[1]).not.toHaveProperty('roll');
    expect(log.events[1]).not.toHaveProperty('hitChance');
    expect(JSON.stringify(log)).not.toContain('invisible');
    const rounds: combat.CombatEvent[] = Array.from({ length: 70 }, (_, revision) => ({
      type: 'round.started',
      battleId: setup.battleId,
      revision,
      round: revision + 1,
      initiativeOrder: [attack.attackerId, attack.targetId],
    }));
    const bounded = toEncounterPublicProjection({ ...encounter, revision: 69 }, rounds).eventLog!;
    expect(bounded.omittedEventPrefix).toBe(6);
    expect(bounded.events).toHaveLength(64);
    expect(bounded.events[0]?.revision).toBe(6);
    expect(bounded.events.at(-1)?.revision).toBe(69);

    expect(projection.map).toEqual({
      hexes: setup.map.hexes.toSorted(combat.compareHex),
      blocked: [...setup.map.blocked].toSorted(combat.compareHex),
    });
    expect(Object.keys(projection.map ?? {}).sort()).toEqual(['blocked', 'hexes']);
    expect(Object.keys(projection.units[0] ?? {}).sort()).toEqual([
      'armor',
      'guarding',
      'health',
      'id',
      'maximumHealth',
      'morale',
      'q',
      'r',
      'sideId',
      'stamina',
      'status',
      'weaponId',
    ]);
    expect(
      projection.units.map(({ health, maximumHealth }) => ({ health, maximumHealth })),
    ).toEqual(
      encounter.state.units.map((unit) => ({ health: 20, maximumHealth: unit.attributes.health })),
    );
    expect(projection.units[0]).toMatchObject({ health: 20, maximumHealth: 60 });
    expect(projection.units[0]).toMatchObject({ armor: 40, stamina: 80, morale: 100 });
    expect(projection.units[0]?.weaponId).toBe('sword-shield');
    expect(projection.units[0]).not.toHaveProperty('maximumArmor');
    expect(projection.units[0]).not.toHaveProperty('maximumStamina');
    expect(projection.units[0]).not.toHaveProperty('maximumMorale');
    expect(projection.units[0]).not.toBe(encounter.state.units[0]);
    expect(projection.units[0]).not.toHaveProperty('attributes');
    expect(projection).not.toHaveProperty('seed');
    expect(projection).not.toHaveProperty('sides');
    expect(projection).not.toHaveProperty('controllableUnitIds');
    expect(projection).not.toHaveProperty('setup');
    const v3Setup: combat.BattleSetupV2 = {
      ...setup,
      rulesetId: combat.M1_DOMAIN_BRIDGE_V3_RULESET_ID,
      units: setup.units.map((unit) => ({
        ...unit,
        capabilities: { move: false, attack: true, defend: true, retreat: false },
      })),
    };
    const v3 = { ...encounter, setup: v3Setup, state: combat.startBattleV2(v3Setup).state };
    const actorId = v3.state.activation!.unitId;
    const own = toEncounterControlGrant(v3, { unit_ids: [actorId] });
    expect(own?.actorActions).toEqual({
      activationId: v3.state.activation!.id,
      actorId,
      permittedIntents: ['attack', 'defend', 'wait'],
    });
    expect(toEncounterControlGrant(v3, { unit_ids: ['foreign'] })?.actorActions).toBeUndefined();
    expect(
      toEncounterControlGrant(encounter, { unit_ids: [actorId] })?.actorActions,
    ).toBeUndefined();
    for (const unit of toEncounterPublicProjection(v3).units) {
      expect(Object.keys(unit).sort()).toEqual([
        'armor',
        'guarding',
        'health',
        'id',
        'maximumHealth',
        'morale',
        'q',
        'r',
        'sideId',
        'stamina',
        'status',
        'weaponId',
      ]);
    }

    expect(() =>
      toEncounterPublicProjection({
        ...encounter,
        state: {
          ...encounter.state,
          units: encounter.state.units.map((unit) => ({ ...unit, status: 'surrendered' })),
        },
      }),
    ).toThrow('Sprite prototype status cannot enter a V1 encounter projection');
    const v4Setup: combat.BattleSetupV2 = {
      ...v3Setup,
      rulesetId: combat.M1_DOMAIN_BRIDGE_V4_RULESET_ID,
      units: v3Setup.units.map((unit) => ({ ...unit, moralePolicy: 'human', skillRanks: {} })),
    };
    const v4 = { ...encounter, setup: v4Setup, state: combat.startBattleV2(v4Setup).state };
    const v4Actor = v4.state.activation!.unitId;
    expect(toEncounterControlGrant(v4, { unit_ids: ['foreign'] })?.tactical).toBeUndefined();
    const grant4 = toEncounterControlGrant(v4, { unit_ids: [v4Actor] });
    expect(grant4?.tactical).toMatchObject({
      actorId: v4Actor,
      activationId: v4.state.activation!.id,
      actionPoints: 4,
      moves: [],
      retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied,
    });
    const v5Setup: combat.BattleSetupV2 = {
      ...v4Setup,
      rulesetId: combat.M1_DOMAIN_BRIDGE_V5_RULESET_ID,
      units: v4Setup.units.map((unit, index) =>
        index === 0 ? { ...unit, weaponId: 'bow' } : { ...unit, position: { q: -1, r: -1 } },
      ),
    };
    const v5 = { ...encounter, setup: v5Setup, state: combat.startBattleV2(v5Setup).state };
    const v5Actor = v5.state.activation!.unitId;
    const grant5 = toEncounterControlGrant(v5, { unit_ids: [v5Actor] });
    expect(grant5?.actorActions).toMatchObject({
      actorId: v5Actor,
      activationId: v5.state.activation!.id,
      permittedIntents: expect.arrayContaining(['attack', 'defend', 'wait', 'autoplay']),
    });
    expect(grant5?.actorActions?.permittedIntents).not.toContain('move');
    const defense = combat.combatRules(v5.state.rulesetId).defend;
    for (const [ap, stamina, affordable] of [
      [defense.actionPointCost, defense.staminaCost, true],
      [defense.actionPointCost - 1, defense.staminaCost, false],
      [defense.actionPointCost, defense.staminaCost - 1, false],
    ] as const) {
      const state = {
        ...v5.state,
        activation: { ...v5.state.activation!, remainingActionPoints: ap },
        units: v5.state.units.map((unit) => (unit.id === v5Actor ? { ...unit, stamina } : unit)),
      };
      const current = toEncounterControlGrant({ ...v5, state }, { unit_ids: [v5Actor] });
      expect(current?.tactical?.defendCost).toEqual({
        actionPointCost: defense.actionPointCost,
        staminaCost: defense.staminaCost,
      });
      const intents = current?.actorActions?.permittedIntents;
      expect(intents).toContain('wait');
      expect(intents?.includes('defend')).toBe(affordable);
    }
    expect(grant5?.tactical?.attacks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          targetId: v5Setup.units[1]!.id,
          actionPointCost: 3,
          staminaCost: 16,
        }),
      ]),
    );
    expect(grant5?.tactical?.retreatHexes).toEqual(FIRST_HUNT_RETREAT_HEXES.allied);
    const mobile = {
      ...v5.state,
      units: v5.state.units.map((unit) =>
        unit.id === v5Actor
          ? { ...unit, capabilities: { ...unit.capabilities!, move: true } }
          : unit,
      ),
    };
    const grant = toEncounterControlGrant({ ...v5, state: mobile }, { unit_ids: [v5Actor] });
    expect(isEncounterTacticalPreviewDto(grant?.tactical)).toBe(true);
    expect(grant?.tactical?.ordinaryAttackCost).toEqual({ actionPointCost: 3, staminaCost: 16 });
    const routes = grant?.tactical?.moves;
    const risky = routes?.find((move) => move.reactionCount > 0);
    expect(risky?.reactions).toHaveLength(1);
    expect(risky?.reactions?.[0]?.attackerId).toBe(v5Setup.units[1]!.id);
    expect(risky?.reactions).toEqual(
      combat
        .previewCombatMovementAttacks(mobile)
        .find(({ to }) => to.q === risky?.to.q && to.r === risky.to.r)?.reactions,
    );
    const safe = routes?.find((move) => move.reactionCount === 0);
    expect(safe).toBeDefined();
    expect(safe).not.toHaveProperty('reactions');
    expect(
      toEncounterControlGrant({ ...v5, state: mobile }, { unit_ids: ['foreign'] })?.tactical,
    ).toBeUndefined();
    expect(routes?.some((move) => move.attackTargetIdsAfter?.includes(v5Setup.units[1]!.id))).toBe(
      true,
    );
    expect(
      routes
        ?.filter((move) => !move.attackAffordableAfter)
        .every((move) => !move.attackTargetIdsAfter),
    ).toBe(true);
    expect(routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actionPointCost: 1, attackAffordableAfter: true }),
        expect.objectContaining({ actionPointCost: 2, attackAffordableAfter: false }),
      ]),
    );
    const tired = {
      ...mobile,
      units: mobile.units.map((unit) => (unit.id === v5Actor ? { ...unit, stamina: 19 } : unit)),
    };
    expect(
      toEncounterControlGrant({ ...v5, state: tired }, { unit_ids: [v5Actor] })?.tactical?.moves,
    ).toContainEqual(
      expect.objectContaining({ actionPointCost: 1, staminaCost: 4, attackAffordableAfter: false }),
    );
    const shared = toEncounterPublicProjection({ ...v5, state: mobile });
    expect(shared).not.toHaveProperty('tactical');
    expect(JSON.stringify(shared)).not.toMatch(
      /attackTargetIdsAfter|ordinaryAttackCost|defendCost|reactions|reactionCount/,
    );
    const panic = {
      ...v5.state,
      units: v5.state.units.map((unit) =>
        unit.id === v5Actor
          ? {
              ...unit,
              morale: 0,
              capabilities: { ...unit.capabilities!, move: true, retreat: true },
            }
          : unit,
      ),
    };
    const escape = toEncounterControlGrant({ ...v5, state: panic }, { unit_ids: [v5Actor] });
    expect(escape?.actorActions?.permittedIntents).toContain('flee');
    expect(escape?.tactical).toMatchObject({
      moves: [],
      attacks: [],
      retreatHexes: FIRST_HUNT_RETREAT_HEXES.allied,
    });
    expect(escape?.tactical).not.toHaveProperty('technique');
    expect(escape?.tactical).not.toHaveProperty('ordinaryAttackCost');
    expect(escape?.tactical).not.toHaveProperty('defendCost');
    expect(escape?.tactical).not.toHaveProperty('fleeBlocked');
    const panicActor = panic.units.find((unit) => unit.id === v5Actor)!;
    const trapped = {
      ...panic,
      map: {
        ...panic.map,
        blocked: panic.map.hexes.filter(
          (hex) => hex.q !== panicActor.position.q || hex.r !== panicActor.position.r,
        ),
      },
    };
    const blockedEscape = toEncounterControlGrant(
      { ...v5, state: trapped },
      { unit_ids: [v5Actor] },
    );
    expect(blockedEscape?.actorActions?.permittedIntents).toContain('flee');
    expect(blockedEscape?.tactical).toMatchObject({ fleeBlocked: true, moves: [], attacks: [] });
    expect(isEncounterTacticalPreviewDto(blockedEscape?.tactical)).toBe(true);
    expect(
      toEncounterControlGrant({ ...v5, state: trapped }, { unit_ids: ['foreign'] })?.tactical,
    ).toBeUndefined();

    const exit = FIRST_HUNT_RETREAT_HEXES.allied[0]!;
    const atExit = {
      ...panic,
      units: panic.units.map((unit) => (unit.id === v5Actor ? { ...unit, position: exit } : unit)),
    };
    const openExit = toEncounterControlGrant({ ...v5, state: atExit }, { unit_ids: [v5Actor] });
    expect(openExit?.actorActions?.permittedIntents).toContain('flee');
    expect(openExit?.tactical).not.toHaveProperty('fleeBlocked');

    const noFleePermission = {
      ...trapped,
      units: trapped.units.map((unit) =>
        unit.id === v5Actor
          ? { ...unit, capabilities: { ...unit.capabilities!, move: false } }
          : unit,
      ),
    };
    const noFlee = toEncounterControlGrant(
      { ...v5, state: noFleePermission },
      { unit_ids: [v5Actor] },
    );
    expect(noFlee?.actorActions?.permittedIntents).not.toContain('flee');
    expect(noFlee?.tactical).not.toHaveProperty('fleeBlocked');

    const unsafeRoute: combat.BattleState = {
      ...panic,
      map: {
        hexes: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
        blocked: [],
        tiles: [{ q: 1, r: 0, height: 0, terrain: 'fire' }],
      },
      sides: [
        { id: alliedSide, retreatHexes: [{ q: 2, r: 0 }] },
        { id: hostileSide, retreatHexes: [] },
      ],
      units: panic.units.map((unit) =>
        unit.id === v5Actor
          ? { ...unit, position: { q: 0, r: 0 } }
          : { ...unit, status: 'dead' as const },
      ),
    };
    const exposedActor = unsafeRoute.units.find((unit) => unit.id === v5Actor)!;
    expect(combat.findCombatEscapePlan(unsafeRoute, exposedActor)).toBeUndefined();
    expect(combat.findCombatEscapePlan(unsafeRoute, exposedActor, false)).toBeDefined();
    expect(
      toEncounterControlGrant({ ...v5, state: unsafeRoute }, { unit_ids: [v5Actor] })?.tactical,
    ).not.toHaveProperty('fleeBlocked');
    const unableToDefend = {
      ...mobile,
      units: mobile.units.map((unit) =>
        unit.id === v5Actor
          ? { ...unit, capabilities: { ...unit.capabilities!, defend: false } }
          : unit,
      ),
    };
    expect(
      toEncounterControlGrant({ ...v5, state: unableToDefend }, { unit_ids: [v5Actor] })?.tactical,
    ).not.toHaveProperty('defendCost');
    expect(toEncounterPublicProjection(v5)).not.toHaveProperty('retreatHexes');
    expect(toEncounterControlGrant(v5, { unit_ids: ['foreign'] })?.tactical).toBeUndefined();
    const surrendered = toEncounterPublicProjection({
      ...v4,
      state: {
        ...v4.state,
        units: v4.state.units.map((unit) => ({ ...unit, status: 'surrendered' })),
      },
    });
    expect(surrendered.units.every((unit) => unit.status === 'surrendered')).toBe(true);
    expect(surrendered).not.toHaveProperty('tactical');
  });
});
