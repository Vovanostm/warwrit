import { describe, expect, it } from 'vitest';
import {
  createSocialState,
  canonicalJson,
  M1_DOMAIN_BRIDGE_V2_RULESET_ID,
  prepareConsumeCombatAggregate,
  readCompanyCombatAggregateState,
  recordLearnedFact,
  sameStateJson,
  startBattleV2,
} from '@warwrit/game-core';
import type { BattleSetupV2 } from '@warwrit/game-core';
import { createCompanyCombatAggregateFixture } from './company-combat-aggregate-fixture.js';
import { createCompanyStorageFixture } from './company-storage-fixture.js';

describe('company aggregate persisted-state reader', () => {
  it('round-trips a consumed active G10 root with its retained receipt evidence', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const consumed = prepareConsumeCombatAggregate(fixture.begun.next, {
      journal: fixture.journal,
      applications: fixture.applications,
      practiceProfile: fixture.practiceProfile,
    });
    if (consumed.kind !== 'PREPARED') throw new Error(consumed.error);

    const read = readCompanyCombatAggregateState(consumed.next);
    expect(read).toEqual(consumed.next);
    expect(read.encounter.active?.appliedReceipts).toHaveLength(fixture.journal.receipts.length);
  });

  it('round-trips an active bridge-v2 binding and rejects unknown ruleset identities', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const root = structuredClone(fixture.begun.next) as unknown as Record<string, unknown>;
    const active = activeFrom(root);
    const binding = active['binding'] as Record<string, unknown>;
    const setup = {
      ...(binding['setup'] as Record<string, unknown>),
      rulesetId: M1_DOMAIN_BRIDGE_V2_RULESET_ID,
    };
    const initial = startBattleV2(setup as BattleSetupV2);
    binding['setup'] = setup;
    binding['initial'] = initial;
    binding['lastAppliedRevision'] = initial.state.revision;
    active['bindingDigest'] = canonicalJson(binding);

    expect(readCompanyCombatAggregateState(root).encounter.active?.binding.setup.rulesetId).toBe(
      M1_DOMAIN_BRIDGE_V2_RULESET_ID,
    );

    const unknown = structuredClone(root) as unknown as Record<string, unknown>;
    const unknownActive = activeFrom(unknown);
    const unknownBinding = unknownActive['binding'] as Record<string, unknown>;
    unknownBinding['setup'] = {
      ...(unknownBinding['setup'] as Record<string, unknown>),
      rulesetId: 'm1-domain-bridge-v3',
    };
    unknownActive['bindingDigest'] = canonicalJson(unknownBinding);
    expect(() => readCompanyCombatAggregateState(unknown)).toThrow(TypeError);
  });

  it('rejects encounter presence without a valid active participant binding', () => {
    const fixture = createCompanyCombatAggregateFixture(true);
    const root = structuredClone(fixture.begun.next) as unknown as Record<string, unknown>;
    const lifecycle = (root['economy'] as Record<string, unknown>)['lifecycle'] as Record<
      string,
      unknown
    >;
    const provider = (lifecycle['characters'] as Array<Record<string, unknown>>).find(
      (character) =>
        ((character['identity'] as Record<string, unknown>)['characterId'] as string) ===
        'a-provider',
    )!;
    const presence = provider['presence'] as Record<string, unknown>;
    presence['availability'] = 'IN_ENCOUNTER';
    presence['encounterBindingId'] = (activeFrom(root)['binding'] as Record<string, unknown>)[
      'bindingId'
    ];

    expect(() => readCompanyCombatAggregateState(root)).toThrow(TypeError);

    const stale = structuredClone(fixture.begun.next) as unknown as Record<string, unknown>;
    (stale['encounter'] as Record<string, unknown>)['active'] = null;
    expect(() => readCompanyCombatAggregateState(stale)).toThrow(TypeError);
  });

  it('keeps retained learning tasks and learner references inside the company root', () => {
    const source = createCompanyStorageFixture();
    const foreignTask = structuredClone(source) as unknown as Record<string, unknown>;
    const task = (
      ((foreignTask['learning'] as Record<string, unknown>)['tasks'] as Record<string, unknown>)[
        'tasks'
      ] as Array<Record<string, unknown>>
    )[0]!;
    const start = task['start'] as Record<string, unknown>;
    const startCommand = start['command'] as Record<string, unknown>;
    const startPayload = startCommand['payload'] as Record<string, unknown>;
    const quote = start['quote'] as Record<string, unknown>;
    const coefficients = quote['coefficients'] as Record<string, unknown>;
    const stop = task['stop'] as Record<string, unknown>;
    startCommand['companyId'] = 'foreign-company';
    stop['companyId'] = 'foreign-company';
    startPayload['characterId'] = 'foreign-learner';
    coefficients['holderId'] = 'foreign-learner';
    const foreignTaskBefore = JSON.stringify(foreignTask);
    expect(() => readCompanyCombatAggregateState(foreignTask)).toThrow(TypeError);
    expect(JSON.stringify(foreignTask)).toBe(foreignTaskBefore);

    const foreignProgress = structuredClone(source) as unknown as Record<string, unknown>;
    const studyProgress = (foreignProgress['learning'] as Record<string, unknown>)[
      'studyProgress'
    ] as Array<Record<string, unknown>>;
    studyProgress[0]!['characterId'] = 'foreign-learner';
    expect(() => readCompanyCombatAggregateState(foreignProgress)).toThrow(TypeError);
  });

  it('rejects unknown, foreign-version, cross-scope and inconsistent-cursor fields without mutation', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const consumed = prepareConsumeCombatAggregate(fixture.begun.next, {
      journal: fixture.journal,
      applications: fixture.applications,
      practiceProfile: fixture.practiceProfile,
    });
    if (consumed.kind !== 'PREPARED') throw new Error(consumed.error);

    const cases: Array<[string, (root: Record<string, unknown>) => void]> = [
      [
        'unknown root field',
        (root) => {
          root['extra'] = true;
        },
      ],
      [
        'unknown binding field',
        (root) => {
          activeFrom(root)['binding'] = {
            ...(activeFrom(root)['binding'] as Record<string, unknown>),
            unowned: true,
          };
        },
      ],
      [
        'unsupported binding version',
        (root) => {
          (activeFrom(root)['binding'] as Record<string, unknown>)['version'] = 'future-version';
        },
      ],
      [
        'foreign world scope',
        (root) => {
          (activeFrom(root)['binding'] as Record<string, unknown>)['worldId'] = 'foreign-world';
        },
      ],
      [
        'incorrect binding digest',
        (root) => {
          activeFrom(root)['bindingDigest'] = 'nonempty-but-wrong';
        },
      ],
      [
        'noncontiguous earlier receipt revision',
        (root) => {
          const receipts = activeFrom(root)['appliedReceipts'] as Array<Record<string, unknown>>;
          receipts[0]!['revision'] = 40;
        },
      ],
      [
        'participant bound to another encounter',
        (root) => {
          const lifecycle = (root['economy'] as Record<string, unknown>)['lifecycle'] as Record<
            string,
            unknown
          >;
          const characters = lifecycle['characters'] as Array<Record<string, unknown>>;
          const leader = characters.find(
            (character) =>
              ((character['identity'] as Record<string, unknown>)['characterId'] as string) ===
              'a-leader',
          )!;
          (leader['presence'] as Record<string, unknown>)['encounterBindingId'] = 'other-binding';
        },
      ],
      [
        'prior presence without a matching participant',
        (root) => {
          const prior = activeFrom(root)['priorPresence'] as Array<Record<string, unknown>>;
          prior[0]!['characterId'] = 'unbound-character';
        },
      ],
      [
        'mismatched receipt cursor',
        (root) => {
          const active = activeFrom(root);
          active['lastAppliedRevision'] = (active['lastAppliedRevision'] as number) + 1;
        },
      ],
    ];
    for (const [label, mutate] of cases) {
      const root = structuredClone(consumed.next) as unknown as Record<string, unknown>;
      mutate(root);
      const before = JSON.stringify(root);
      expect(() => readCompanyCombatAggregateState(root), label).toThrow(TypeError);
      expect(JSON.stringify(root), label).toBe(before);
    }
  });

  it('keeps the long leadership proof of a drawn-out fight', () => {
    const root = structuredClone(createCompanyStorageFixture());
    const requestKey = canonicalJson({
      interactions: Array.from({ length: 40 }, (_, index) => ({
        sourceEventId: `long-fight:${index}`,
        attackerId: 'subordinate'.padEnd(100, '-'),
      })),
    });
    expect(requestKey.length).toBeGreaterThan(4096);
    const long = {
      ...root,
      economy: {
        ...root.economy,
        finance: {
          ...root.economy.finance,
          sourceEffects: [...root.economy.finance.sourceEffects, { key: 'long-fight', requestKey }],
        },
      },
    };
    expect(readCompanyCombatAggregateState(long)).toEqual(long);
  });

  it('takes a checked company as it is and checks again every part that changed', () => {
    const read = readCompanyCombatAggregateState(structuredClone(createCompanyStorageFixture()));
    expect(readCompanyCombatAggregateState(read)).toBe(read);
    const { lifecycle } = read.economy;
    const withLifecycle = (change: object) => ({
      ...read,
      economy: { ...read.economy, lifecycle: { ...lifecycle, ...change } },
    });

    const again = readCompanyCombatAggregateState(withLifecycle({}));
    expect(again).not.toBe(read);
    expect(again).toEqual(read);
    expect(again.economy.lifecycle.characters).toBe(lifecycle.characters);
    expect(sameStateJson(again, read)).toBe(true);

    const [first, ...others] = lifecycle.characters;
    const broken = (change: object) =>
      withLifecycle({ characters: [{ ...first, ...change }, ...others] });
    expect(() => readCompanyCombatAggregateState(broken({ extra: true }))).toThrow(TypeError);
    const long = { ...first!.identity, birthName: 'a'.repeat(5_000) };
    expect(() => readCompanyCombatAggregateState(broken({ identity: long }))).toThrow(TypeError);
    // Every field of the result is frozen, so nobody can change a part that is not checked again.
    const loose = (value: unknown): boolean =>
      typeof value === 'object' &&
      value !== null &&
      (!Object.isFrozen(value) || Object.values(value).some(loose));
    expect(loose(read)).toBe(false);
  });

  it('compares saved values by content, whatever the order of fields', () => {
    expect(sameStateJson({ a: 1, b: [null, { c: 'x' }] }, { b: [null, { c: 'x' }], a: 1 })).toBe(
      true,
    );
    for (const [left, right] of [
      [{ a: 1 }, { a: 2 }],
      [{ a: 1 }, { b: 1 }],
      [{ a: 1 }, { a: 1, b: 1 }],
      [
        [1, 2],
        [2, 1],
      ],
      [[], {}],
      [null, {}],
      ['1', 1],
    ])
      expect(sameStateJson(left, right)).toBe(false);
  });

  it('round-trips a growing social chronicle built by the public record producer', () => {
    const fixture = createCompanyCombatAggregateFixture();
    let social = createSocialState();
    for (let index = 0; index < 1_001; index += 1) {
      social = recordLearnedFact(social, {
        memoryId: `storage-memory-${index}`,
        personId: 'a-leader',
        factId: `storage-fact-${index}`,
        sourceEventId: `storage-event-${index}`,
        happenedAt: '1000',
        learnedAt: '1000',
        factType: 'ObservedEncounterOutcome',
        channel: 'EXPERIENCE',
        emotionalDelta: { friendship: 0, rivalry: 0, fear: 0, respect: 0 },
        decayTicks: '0',
        salience: 1,
      }).state;
    }
    const root = { ...fixture.begun.next, social };
    const read = readCompanyCombatAggregateState(root);

    expect(read).toEqual(root);
    expect(read.social.chronicle).toHaveLength(1_001);
    expect(read.social.chronicle[0]).not.toBe(root.social.chronicle[0]);
  });

  it('rejects malformed receipt digests in retained active evidence', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const consumed = prepareConsumeCombatAggregate(fixture.begun.next, {
      journal: fixture.journal,
      applications: fixture.applications,
      practiceProfile: fixture.practiceProfile,
    });
    if (consumed.kind !== 'PREPARED') throw new Error(consumed.error);

    const root = structuredClone(consumed.next) as unknown as Record<string, unknown>;
    const encounter = root['encounter'] as Record<string, unknown>;
    const active = encounter['active'] as Record<string, unknown>;
    const receipts = active['appliedReceipts'] as Array<Record<string, unknown>>;
    receipts[0]!['receiptDigest'] = 42;
    const before = JSON.stringify(root);

    expect(() => readCompanyCombatAggregateState(root)).toThrow(TypeError);
    expect(JSON.stringify(root)).toBe(before);
  });
});

function activeFrom(root: Record<string, unknown>): Record<string, unknown> {
  return (root['encounter'] as Record<string, unknown>)['active'] as Record<string, unknown>;
}
