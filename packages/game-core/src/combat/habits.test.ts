import { describe, expect, it } from 'vitest';
import {
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  applyCombatCommand,
  battleId,
  beast,
  beastInBattle,
  chooseTacticalCombatCommand,
  combatGuardedDamage,
  combatHitChance,
  combatRules,
  commandId,
  createHexagon,
  previewCombatAttacks,
  previewCombatFeeds,
  previewCombatMovement,
  replayCombat,
  sideId,
  startBattleV3,
  unitId,
  type BattleSetupV3,
  type BattleState,
  type BeastKind,
  type CombatCommand,
  type CombatEvent,
  type Hex,
} from '../index.js';

const allied = sideId('allied');
const hostile = sideId('hostile');
const capabilities = { move: true, attack: true, defend: true, retreat: true };

type Unit = BattleSetupV3['units'][number];

const fighter = (id: string, position: Hex, weaponId: Unit['weaponId'] = 'sword-shield'): Unit => {
  const attributes = {
    health: 60,
    armor: 40,
    stamina: 80,
    initiative: 1,
    accuracy: 20,
    defense: 5,
    morale: 100,
  };
  return {
    id: unitId(id),
    partyId: 'company',
    sideId: allied,
    position,
    weaponId,
    attributes,
    initialPools: { health: 60, armor: 40, stamina: 80, morale: 50 },
    capabilities,
    skillRanks: {},
    moralePolicy: 'human',
  };
};

const foe = (kind: BeastKind, position: Hex, number = 1): Unit => {
  const { attributes, initialPools, weaponId, weaponItemId } = beast(kind, position);
  const { weapon, moralePolicy, threatProfile } = beastInBattle(weaponItemId)!;
  return {
    id: unitId(`${kind}-${number}`),
    partyId: 'foes',
    sideId: hostile,
    position,
    weaponId,
    weapon,
    attributes: { ...attributes, accuracy: 95, initiative: 50 },
    initialPools,
    capabilities,
    skillRanks: {},
    moralePolicy,
    threatProfile,
  };
};

const arena = (...units: Unit[]): BattleSetupV3 => ({
  schemaVersion: 3,
  battleId: battleId('habits'),
  rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  seed: 11,
  map: { hexes: createHexagon(4), blocked: [], tiles: [] },
  sides: [
    { id: allied, retreatHexes: [{ q: -4, r: 0 }] },
    { id: hostile, retreatHexes: [{ q: 4, r: 0 }] },
  ],
  parties: [
    { id: 'company', sideId: allied, kind: 'player', controllerId: 'company' },
    { id: 'foes', sideId: hostile, kind: 'npc' },
  ],
  units,
});

const fight = (...units: Unit[]) => startBattleV3(arena(...units)).state;
const unit = (state: BattleState, id: string) => state.units.find((entry) => entry.id === id)!;

type Order = Partial<CombatCommand> & Pick<CombatCommand, 'type'>;

function order(state: BattleState, ...orders: Order[]) {
  const events: CombatEvent[] = [];
  for (const given of orders) {
    const result = applyCombatCommand(state, {
      commandId: commandId(`c${state.revision}`),
      actorId: state.activation!.unitId,
      activationId: state.activation!.id,
      ...given,
    } as CombatCommand);
    if (!result.ok) throw new Error(result.error.code);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

/** Lets everyone stand still until this unit may act. */
function waitFor(state: BattleState, id: string): BattleState {
  while (state.activation!.unitId !== id) state = order(state, { type: 'wait' }).state;
  return state;
}

const withFallen = (state: BattleState, id: string): BattleState => ({
  ...state,
  units: state.units.map((entry) =>
    entry.id === id ? { ...entry, status: 'dead', health: 0 } : entry,
  ),
});

const types = (events: readonly CombatEvent[]) => events.map(({ type }) => type);

describe('a boar that charges', () => {
  const run = (length: number, weaponId?: Unit['weaponId']) =>
    fight(fighter('target', { q: -1, r: 0 }, weaponId), foe('boar', { q: length, r: 0 }));

  it('hits harder after a longer straight run and throws the target back', () => {
    const near = previewCombatAttacks(run(0))[0]!;
    const state = run(2);
    const arrived = order(state, { type: 'move', to: { q: 0, r: 0 } }).state;
    const charge = previewCombatAttacks(arrived)[0]!;
    expect(charge.damage.armor.maximum).toBeGreaterThan(near.damage.armor.maximum);

    const struck = order(arrived, { type: 'attack', targetId: unitId('target') });
    expect(struck.events).toContainEqual(
      expect.objectContaining({ type: 'unit.pushed', unitId: 'target', to: { q: -2, r: 0 } }),
    );
    expect(unit(struck.state, 'target').position).toEqual({ q: -2, r: 0 });
    // One blow is all it has, and afterwards it stands still.
    expect(struck.state.activation!.unitId).toBe('target');
    expect(unit(struck.state, 'boar-1').run).toBeUndefined();
  });

  it('strikes at one who walks away without the weight of its old run', () => {
    const blow = (state: BattleState) => {
      const [strike] = previewCombatMovement(waitFor(state, 'target')).flatMap(
        ({ reactions }) => reactions ?? [],
      );
      return strike!.damage;
    };
    const arrived = order(run(3), { type: 'move', to: { q: 0, r: 0 } }).state;
    expect(blow(order(arrived, { type: 'wait' }).state)).toEqual(blow(run(0)));
  });

  it('gains nothing from a run that turns before the target', () => {
    const state = fight(fighter('target', { q: 0, r: -1 }), foe('boar', { q: 2, r: 0 }));
    const arrived = order(state, { type: 'move', to: { q: 0, r: 0 } }).state;
    expect(unit(arrived, 'boar-1').run).toEqual({ q: -1, r: 0, hexes: 2 });
    const { events } = order(arrived, { type: 'attack', targetId: unitId('target') });
    expect(types(events)).not.toContain('unit.pushed');
  });

  it('runs onto a spear that strikes first', () => {
    const arrived = order(run(2, 'spear'), { type: 'move', to: { q: 0, r: 0 } }).state;
    const { events } = order(arrived, { type: 'attack', targetId: unitId('target') });
    const strikes = events.filter(({ type }) => type.startsWith('attack.'));
    expect(strikes[0]).toMatchObject({ attackerId: 'target', targetId: 'boar-1' });
  });

  it('leaves its target in place when somebody stands behind it', () => {
    const state = fight(
      fighter('target', { q: -1, r: 0 }),
      fighter('friend', { q: -2, r: 0 }),
      foe('boar', { q: 2, r: 0 }),
    );
    const arrived = order(state, { type: 'move', to: { q: 0, r: 0 } }).state;
    const struck = order(arrived, { type: 'attack', targetId: unitId('target') }).state;
    expect(unit(struck, 'target').position).toEqual({ q: -1, r: 0 });
  });
});

describe('a grave beast that eats', () => {
  const beside = (...others: Unit[]) =>
    withFallen(
      fight(fighter('fallen', { q: 0, r: 0 }), foe('grave-beast', { q: 1, r: 0 }), ...others),
      'fallen',
    );

  it('heals, grows stronger and leaves nobody to save', () => {
    const watcher = fighter('watcher', { q: -3, r: 0 });
    const hungry = beside(watcher);
    const wounded: BattleState = {
      ...hungry,
      units: hungry.units.map((entry) =>
        entry.id === 'grave-beast-1' ? { ...entry, health: 10 } : entry,
      ),
    };
    expect(chooseTacticalCombatCommand(wounded)).toMatchObject({
      type: 'feed',
      targetId: 'fallen',
    });
    const { state, events } = order(wounded, { type: 'feed', targetId: unitId('fallen') });
    expect(events).toContainEqual(expect.objectContaining({ type: 'unit.fed', healthGain: 32 }));
    expect(unit(state, 'fallen').eaten).toBe(true);
    expect(unit(state, 'grave-beast-1')).toMatchObject({ health: 42, feasts: 1 });
    expect(previewCombatFeeds(waitFor(state, 'grave-beast-1'))).toEqual([]);
  });

  it('is full after three bodies, even when it is wounded', () => {
    const state = beside(fighter('watcher', { q: -3, r: 0 }));
    const fed = (feasts: 2 | 3): BattleState => ({
      ...state,
      units: state.units.map((entry) =>
        entry.id === 'grave-beast-1' ? { ...entry, health: 10, feasts } : entry,
      ),
    });
    expect(previewCombatFeeds(fed(2))).toEqual(['fallen']);
    expect(previewCombatFeeds(fed(3))).toEqual([]);
    expect(chooseTacticalCombatCommand(fed(3)).type).not.toBe('feed');
  });

  it('cannot reach a body that a friend stands on', () => {
    const guarded = beside(fighter('guard', { q: 0, r: 1 }));
    const covered: BattleState = {
      ...guarded,
      units: guarded.units.map((entry) =>
        entry.id === 'guard' ? { ...entry, position: { q: 0, r: 0 } } : entry,
      ),
    };
    expect(previewCombatFeeds(covered)).toEqual([]);
    const refused = applyCombatCommand(covered, {
      type: 'feed',
      targetId: unitId('fallen'),
      commandId: commandId('covered'),
      actorId: covered.activation!.unitId,
      activationId: covered.activation!.id,
    });
    expect(refused).toMatchObject({ ok: false, error: { code: 'INVALID_TARGET' } });
  });
});

describe('dry bones', () => {
  it('break under a heavy blade and let points through', () => {
    const state = fight(fighter('me', { q: -1, r: 0 }), foe('bones', { q: 0, r: 0 }));
    const rules = combatRules(state.rulesetId);
    const dealt = (weapon: Unit['weaponId'], target = unit(state, 'bones-1')) =>
      combatGuardedDamage(
        100,
        target,
        rules,
        rules.weapons.find(({ id }) => id === weapon),
      );
    expect(dealt('bow')).toBeLessThan(dealt('spear'));
    expect(dealt('spear')).toBeLessThan(dealt('sword-shield'));
    expect(dealt('sword-shield')).toBeLessThan(dealt('great-weapon'));
    expect(dealt('bow', unit(state, 'me'))).toBe(100);
  });
});

describe('a bear that rears up', () => {
  const near = () => fight(fighter('target', { q: 0, r: 0 }), foe('bear', { q: 1, r: 0 }));

  it('announces the blow, strikes through armour and stands open afterwards', () => {
    const raised = order(near(), chooseTacticalCombatCommand(near()));
    expect(types(raised.events)).toContain('threat.prepared');
    const ready = waitFor(raised.state, 'bear-1');
    const { state } = order(ready, chooseTacticalCombatCommand(ready));
    expect(unit(state, 'target').health).toBeLessThan(40);
    const open = unit(state, 'bear-1');
    expect(open.exposed).toBe(true);
    const rules = combatRules(state.rulesetId);
    const { exposed: _exposed, ...closed } = open;
    const chance = (bear: typeof closed) =>
      combatHitChance({ ...unit(state, 'target'), morale: 100 }, bear, rules);
    // A bear has little defence to lose, and still it must be easier to hit.
    expect(chance(open) - chance(closed)).toBeGreaterThanOrEqual(15);
    expect(unit(waitFor(state, 'bear-1'), 'bear-1').exposed).toBeUndefined();
  });

  it('loses the blow when the target steps away and turns on somebody near', () => {
    const raised = order(near(), chooseTacticalCombatCommand(near())).state;
    const away = waitFor(order(raised, { type: 'move', to: { q: -2, r: 0 } }).state, 'bear-1');
    const dropped = order(away, chooseTacticalCombatCommand(away));
    expect(types(dropped.events)).toEqual(['threat.cancelled']);
    expect(dropped.state.activation!.unitId).toBe('bear-1');
  });
});

it('replays a battle with every habit to the same end', () => {
  const setup = arena(
    fighter('sword', { q: -2, r: 0 }),
    fighter('spear', { q: -2, r: 1 }, 'spear'),
    fighter('great', { q: -1, r: -1 }, 'great-weapon'),
    fighter('bow', { q: -3, r: 1 }, 'bow'),
    foe('boar', { q: 2, r: 0 }),
    foe('grave-beast', { q: 2, r: -1 }),
    foe('bear', { q: 3, r: -1 }),
    foe('bones', { q: 1, r: 1 }),
  );
  let { state } = startBattleV3(setup);
  const commands: CombatCommand[] = [];
  while (state.status === 'active') {
    const command = chooseTacticalCombatCommand(state);
    commands.push(command);
    state = order(state, command).state;
  }
  expect(replayCombat({ schemaVersion: 3, setup, commands }).state).toEqual(state);
});
