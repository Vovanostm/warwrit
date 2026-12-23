import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  ENCOUNTER_PROTOCOL_VERSION,
  isEncounterCommandDto,
  isEncounterTacticalPreviewDto,
  isEncounterControlGrantRequestDto,
} from './encounter.js';

// Untrusted HTTP and realtime payloads pass through this guard before any
// command reaches the executor: it must accept every valid shape and nothing else.
const id = fc.string({ minLength: 1, maxLength: 128 });
const intent = fc.oneof(
  fc.record({
    type: fc.constant('move'),
    to: fc.record({ q: fc.integer(), r: fc.integer() }),
  }),
  fc.record({ type: fc.constant('attack'), targetId: id }),
  fc.record({ type: fc.constantFrom('defend', 'wait', 'retreat') }),
);
const command = fc.record({
  version: fc.constant(ENCOUNTER_PROTOCOL_VERSION),
  encounterId: fc.uuid(),
  commandId: id,
  expectedRevision: fc.nat(),
  activationId: id,
  actorId: id,
  intent,
});

const invalidValues: Record<string, readonly unknown[]> = {
  version: [0, 99, '1', undefined],
  encounterId: ['', 'not-a-uuid', '00000000-0000-0000-0000-000000000000', 7],
  commandId: ['', 'x'.repeat(129), 1, null],
  expectedRevision: [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, '1'],
  activationId: ['', 'x'.repeat(129), {}],
  actorId: ['', 'x'.repeat(129), []],
  intent: [null, [], { type: 'teleport' }, { type: 'wait', extra: true }],
};

describe('encounter command guard', () => {
  it('accepts every well-formed command', () => {
    fc.assert(fc.property(command, (value) => isEncounterCommandDto(value)));
  });

  it('rejects any additional top-level or intent field', () => {
    fc.assert(
      fc.property(command, fc.boolean(), (value, inIntent) => {
        const widened = inIntent
          ? { ...value, intent: { ...value.intent, injected: true } }
          : { ...value, injected: true };
        return !isEncounterCommandDto(widened);
      }),
    );
  });

  it.each(Object.entries(invalidValues))('rejects an invalid %s', (field, values) => {
    fc.assert(
      fc.property(command, fc.constantFrom(...values), (value, invalid) => {
        return !isEncounterCommandDto({ ...value, [field]: invalid });
      }),
    );
  });

  it('rejects malformed move coordinates', () => {
    const base = fc.sample(command, { numRuns: 1, seed: 1 })[0];
    for (const to of [{ q: 1 }, { q: 1, r: 0.5 }, { q: 1, r: 2, z: 3 }, [1, 2], null]) {
      expect(isEncounterCommandDto({ ...base, intent: { type: 'move', to } })).toBe(false);
    }
  });

  it('rejects non-object payloads', () => {
    for (const value of [null, undefined, 'command', 42, []]) {
      expect(isEncounterCommandDto(value)).toBe(false);
    }
  });
});

describe('private encounter control grant request guard', () => {
  it('accepts only the versioned empty request body', () => {
    expect(isEncounterControlGrantRequestDto({ version: 1 })).toBe(true);
    for (const value of [
      null,
      undefined,
      [],
      { version: 2 },
      { version: 1, encounterId: 'client-controlled' },
      { version: 1, companyId: 'client-controlled' },
    ])
      expect(isEncounterControlGrantRequestDto(value)).toBe(false);
  });
});

it('validates technique quotes without changing old tactical grants', () => {
  const grant = {
    actorId: 'hero',
    activationId: 'turn',
    actionPoints: 4,
    stamina: 50,
    moves: [],
    attacks: [],
  };
  const technique = {
    skillId: 'aimed-shot',
    actionPointCost: 4,
    staminaCost: 24,
    targets: [{ targetId: 'wolf', hitChance: 75 }],
  };
  expect(isEncounterTacticalPreviewDto(grant)).toBe(true);
  const rally = { skillId: 'rally', actionPointCost: 2, staminaCost: 14, targets: [] };
  const second = { ...rally, refusal: 'NO_TARGET' };
  expect(isEncounterTacticalPreviewDto({ ...grant, techniques: [technique] })).toBe(true);
  expect(isEncounterTacticalPreviewDto({ ...grant, techniques: [technique, second] })).toBe(true);
  for (const techniques of [[], [technique, technique], [rally], [{ ...rally, refusal: 'other' }]])
    expect(isEncounterTacticalPreviewDto({ ...grant, techniques })).toBe(false);
  expect(isEncounterTacticalPreviewDto({ ...grant, fleeBlocked: true })).toBe(true);
  for (const fleeBlocked of [undefined, null, false, 1, 'true']) {
    expect(isEncounterTacticalPreviewDto({ ...grant, fleeBlocked })).toBe(false);
  }
  for (const invalid of [
    { skillId: 'other' },
    { staminaCost: -1 },
    { targets: [{ targetId: 'wolf', hitChance: 101 }] },
    { targets: [{ targetId: 'wolf', roll: 7 }] },
    { refusal: 'NO_TARGET' },
  ])
    expect(
      isEncounterTacticalPreviewDto({ ...grant, techniques: [{ ...technique, ...invalid }] }),
    ).toBe(false);
});

it('allows strict v2 tactical intents while preserving the v1 guard', () => {
  const base = fc.sample(command, { numRuns: 1, seed: 1 })[0]!;
  for (const intent of [
    { type: 'autoplay' },
    { type: 'flee' },
    { type: 'surrender' },
    { type: 'use-skill', skillId: 'rally', targetId: 'ally' },
    { type: 'prepare-threat', targetId: 'enemy' },
  ]) {
    expect(isEncounterCommandDto({ ...base, version: 2, intent })).toBe(true);
    expect(isEncounterCommandDto({ ...base, version: 1, intent })).toBe(false);
    expect(isEncounterCommandDto({ ...base, version: 2, intent: { ...intent, rank: 3 } })).toBe(
      false,
    );
  }
  expect(
    isEncounterCommandDto({
      ...base,
      version: 2,
      intent: { type: 'use-skill', skillId: 'unknown' },
    }),
  ).toBe(false);
});

it('rejects coerced or missing tactical skill identifiers', () => {
  const base = fc.sample(command, { numRuns: 1, seed: 1 })[0]!;
  for (const skillId of [['shield-brace'], {}, null, undefined, 3])
    expect(
      isEncounterCommandDto({ ...base, version: 2, intent: { type: 'use-skill', skillId } }),
    ).toBe(false);
});

it('preserves the optional movement attack affordability flag and rejects malformed values', () => {
  const move = {
    to: { q: 1, r: 0 },
    path: [{ q: 1, r: 0 }],
    actionPointCost: 1,
    staminaCost: 2,
    fireDamage: 0,
    reactionCount: 0,
  };
  const grant = {
    actorId: 'hero',
    activationId: 'turn',
    actionPoints: 4,
    stamina: 50,
    moves: [move],
    attacks: [],
  };

  expect(isEncounterTacticalPreviewDto(grant)).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({ ...grant, moves: [{ ...move, attackAffordableAfter: false }] }),
  ).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({ ...grant, moves: [{ ...move, attackAffordableAfter: true }] }),
  ).toBe(true);
  for (const invalid of [undefined, null, 0, 'true', {}])
    expect(
      isEncounterTacticalPreviewDto({
        ...grant,
        moves: [{ ...move, attackAffordableAfter: invalid }],
      }),
    ).toBe(false);
  expect(isEncounterTacticalPreviewDto({ ...grant, moves: [{ ...move, hiddenCost: 1 }] })).toBe(
    false,
  );
});

it('validates optional action costs and retains older grants', () => {
  const move = {
    to: { q: 1, r: 0 },
    path: [{ q: 1, r: 0 }],
    actionPointCost: 1,
    staminaCost: 2,
    fireDamage: 0,
    reactionCount: 0,
  };
  const grant = {
    actorId: 'hero',
    activationId: 'turn',
    actionPoints: 4,
    stamina: 50,
    moves: [move],
    attacks: [],
  };

  expect(isEncounterTacticalPreviewDto(grant)).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({
      ...grant,
      ordinaryAttackCost: { actionPointCost: 3, staminaCost: 18 },
      moves: [{ ...move, attackAffordableAfter: true, attackTargetIdsAfter: ['wolf-1', 'wolf-2'] }],
    }),
  ).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({
      ...grant,
      ordinaryAttackCost: { actionPointCost: 0, staminaCost: 0 },
      moves: [{ ...move, attackAffordableAfter: false }],
    }),
  ).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({
      ...grant,
      defendCost: { actionPointCost: 2, staminaCost: 12 },
    }),
  ).toBe(true);

  for (const key of ['ordinaryAttackCost', 'defendCost'] as const)
    for (const invalid of [
      { actionPointCost: -1, staminaCost: 18 },
      { actionPointCost: 1.5, staminaCost: 18 },
      { actionPointCost: 3, staminaCost: Number.MAX_SAFE_INTEGER + 1 },
      { actionPointCost: 3, staminaCost: 18, extra: true },
      { actionPointCost: 3 },
    ])
      expect(isEncounterTacticalPreviewDto({ ...grant, [key]: invalid })).toBe(false);

  for (const [attackAffordableAfter, attackTargetIdsAfter] of [
    [false, ['wolf-1']],
    [undefined, ['wolf-1']],
    [true, ['wolf-1', 'wolf-1']],
    [true, ['']],
    [true, [1]],
    [true, null],
  ])
    expect(
      isEncounterTacticalPreviewDto({
        ...grant,
        moves: [{ ...move, attackAffordableAfter, attackTargetIdsAfter }],
      }),
    ).toBe(false);
});

it('validates ordered movement reactions and retains count-only grants', () => {
  const move = {
    to: { q: 1, r: 0 },
    path: [{ q: 1, r: 0 }],
    actionPointCost: 1,
    staminaCost: 2,
    fireDamage: 0,
    reactionCount: 2,
  };
  const grant = {
    actorId: 'hero',
    activationId: 'turn',
    actionPoints: 4,
    stamina: 50,
    moves: [move],
    attacks: [],
  };
  const firstReaction = {
    attackerId: 'wolf-1',
    hitChance: 45,
    damage: { health: { minimum: 0, maximum: 8 }, armor: { minimum: 0, maximum: 5 } },
  };
  const secondReaction = {
    attackerId: 'wolf-2',
    hitChance: 75,
    damage: { health: { minimum: 3, maximum: 11 }, armor: { minimum: 0, maximum: 4 } },
  };

  expect(isEncounterTacticalPreviewDto(grant)).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({
      ...grant,
      moves: [{ ...move, reactions: [firstReaction, secondReaction] }],
    }),
  ).toBe(true);
  expect(
    isEncounterTacticalPreviewDto({
      ...grant,
      moves: [{ ...move, reactionCount: 0, reactions: [] }],
    }),
  ).toBe(true);

  for (const reactions of [
    [firstReaction],
    [firstReaction, { ...secondReaction, attackerId: firstReaction.attackerId }],
    [{ ...firstReaction, hitChance: 101 }, secondReaction],
    [
      { ...firstReaction, damage: { ...firstReaction.damage, health: { minimum: 9, maximum: 8 } } },
      secondReaction,
    ],
    [
      { ...firstReaction, damage: { ...firstReaction.damage, armor: { minimum: 0 } } },
      secondReaction,
    ],
    [{ ...firstReaction, hidden: true }, secondReaction],
    [{ ...firstReaction, attackerId: '' }, secondReaction],
  ])
    expect(isEncounterTacticalPreviewDto({ ...grant, moves: [{ ...move, reactions }] })).toBe(
      false,
    );
});
