import { describe, expect, it } from 'vitest';

import { companyFieldGuideEncounterIds, projectCompanyFieldGuide } from './field-guide.js';
import type { CompanyCombatAggregateState } from '@warwrit/game-core';

const base = {
  economy: { lifecycle: { companyId: 'company-one' } },
  encounter: {
    schemaVersion: 1,
    active: null,
    completed: [],
  },
} as unknown as CompanyCombatAggregateState;

describe('company field guide', () => {
  it('counts admitted wolf packs once per encounter and excludes unrelated admissions', () => {
    const state = {
      ...base,
      encounter: {
        ...base.encounter,
        completed: [
          { terminalSourceEventId: 'encounter:wolf-one:terminal' },
          { terminalSourceEventId: 'encounter:wolf-two:terminal' },
        ],
      },
    } as unknown as CompanyCombatAggregateState;
    expect(
      projectCompanyFieldGuide(state, [
        { encounterId: 'wolf-one', instanceId: 'ci.m1.wolf-trail.01' },
        { encounterId: 'wolf-two', instanceId: 'ci.m1.not-one-pack.01' },
        { encounterId: 'other', instanceId: 'ci.m1.whose-wolves.01' },
      ]),
    ).toEqual({
      companyId: 'company-one',
      entries: [{ speciesId: 'wolf', encounterCount: 2 }],
    });
  });

  it('returns no entries for an empty company and includes active admitted hunts', () => {
    expect(projectCompanyFieldGuide(base, [])).toEqual({ companyId: 'company-one', entries: [] });
    const state = {
      ...base,
      encounter: {
        ...base.encounter,
        active: {
          binding: {
            sourceEventId: 'first-hunt:main:ci.m1.mill-beast.01:active',
            setup: { battleId: 'active' },
          },
        },
      },
    } as CompanyCombatAggregateState;
    expect(
      projectCompanyFieldGuide(state, [
        { encounterId: 'active', instanceId: 'ci.m1.mill-beast.01' },
      ]),
    ).toEqual({
      companyId: 'company-one',
      entries: [{ speciesId: 'mill-beast', encounterCount: 1 }],
    });
  });

  it('deduplicates active and terminal encounter IDs when building the read scope', () => {
    const state = {
      ...base,
      encounter: {
        schemaVersion: 1,
        active: { binding: { setup: { battleId: 'same-encounter' } } },
        completed: [{ terminalSourceEventId: 'encounter:same-encounter:terminal' }],
      },
    } as unknown as CompanyCombatAggregateState;
    expect(companyFieldGuideEncounterIds(state)).toEqual(['same-encounter']);
  });
});
