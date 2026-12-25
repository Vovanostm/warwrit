import { describe, expect, it } from 'vitest';
import {
  canonicalJson,
  RETIRED_PERK_IDS,
  entityId,
  fighterPerkTree,
  prepareCompanyEconomy,
  prepareCompanyLifecycle,
  projectCompanyLifecycle,
} from '@warwrit/game-core';
import type { CompanyEconomyState, LifecycleState } from '@warwrit/game-core';
import { command, context, economy, prepared, tick } from './company-economy-fixture.js';

function character(state: CompanyEconomyState, characterId = 'worker-0') {
  return state.lifecycle.characters.find((entry) => entry.identity.characterId === characterId)!;
}

function setSkills(
  state: CompanyEconomyState,
  values: Readonly<Record<string, number>>,
  characterId = 'worker-0',
) {
  const target = character(state, characterId);
  Object.assign(target, { skills: { ...target.skills, ...values } });
  return state;
}

function choose(
  state: CompanyEconomyState,
  perkId: string,
  milestone: 3 | 5 | 10 | 15 | 25 | 60,
  characterId = 'worker-0',
  id = `choose-${perkId}`,
) {
  const cmd = command(state, 'ChoosePerk', { characterId, perkId, milestone }, id);
  return { cmd, ctx: context(state, cmd) };
}

function rejectUnchanged(
  state: CompanyEconomyState,
  cmd: unknown,
  ctx: ReturnType<typeof context>,
  error: string,
) {
  const before = canonicalJson(state);
  expect(prepareCompanyEconomy(state, cmd, ctx)).toMatchObject({
    kind: 'REJECTED',
    state,
    error,
  });
  expect(canonicalJson(state)).toBe(before);
}

describe('B01 — profile perk selection', () => {
  it('lets a non-leader learn one technique at defense 3, independent of passive slots', () => {
    const low = setSkills(economy([1n, 1n]), { defense: 2 });
    const id = 'v3-technique-rally';
    const blocked = choose(low, id, 3);
    rejectUnchanged(low, blocked.cmd, blocked.ctx, 'INVALID_ARGUMENT');
    const state = setSkills(economy([1n, 1n]), { defense: 3 });
    const known = state.lifecycle.knowledge.characters.find(
      (c) => c.identity.characterId === 'worker-0',
    )!;
    Object.assign(known, { skills: { ...known.skills, defense: 3 } });
    const { cmd, ctx } = choose(state, id, 3);
    const { next } = prepared(prepareCompanyEconomy(state, cmd, ctx));
    expect(character(next).perks).toEqual([id]);
    expect(prepared(prepareCompanyEconomy(next, cmd, context(next, cmd))).replayed).toBe(true);
    const second = choose(next, 'v3-technique-aimed-shot', 3);
    rejectUnchanged(next, second.cmd, second.ctx, 'INVALID_ARGUMENT');
  });

  it.each([
    ['defense', 3, 'v3-technique-rally', 'v3-technique-shield-brace'],
    ['blades', 5, 'v4-blades-5-armor-pressure', 'v2-blades-5-b'],
    ['polearms', 5, 'v4-polearms-5-reach-thrust', 'v4-polearms-5-accuracy'],
    ['archery', 5, 'v4-archery-5-aimed-shot', 'v4-archery-5-accuracy'],
    ['heavy', 5, 'v2-heavy-5-a', 'v2-heavy-5-b'],
    ['defense', 5, 'v4-defense-5-initiative', 'v2-defense-5-b'],
    ['polearms', 15, 'v4-polearms-15-accuracy', 'v4-polearms-15-reach-thrust'],
  ] as const)(
    'awards one side of the %s pair at %i and retains it on replay',
    (skill, level, id, sibling) => {
      const low = setSkills(economy([1n, 1n]), { [skill]: level - 1 });
      const rejected = choose(low, id, level);
      rejectUnchanged(low, rejected.cmd, rejected.ctx, 'INVALID_ARGUMENT');
      const state = setSkills(economy([1n, 1n]), { [skill]: level });
      const known = state.lifecycle.knowledge.characters.find(
        (c) => c.identity.characterId === 'worker-0',
      )!;
      Object.assign(known, { skills: { ...known.skills, [skill]: level } });
      const { cmd, ctx } = choose(state, id, level);
      const { next } = prepared(prepareCompanyEconomy(state, cmd, ctx));
      expect(character(next).perks).toEqual([id]);
      expect(prepared(prepareCompanyEconomy(next, cmd, context(next, cmd))).replayed).toBe(true);
      const other = choose(next, sibling, level);
      rejectUnchanged(next, other.cmd, other.ctx, 'INVALID_ARGUMENT');
    },
  );

  it.each([
    ['a retired option', 'v2-blades-15-a', 15, []],
    ['a retired order', 'v3-technique-reach-thrust', 3, []],
    [
      'an order already known from Defense',
      'v4-polearms-5-reach-thrust',
      5,
      ['v3-technique-reach-thrust'],
    ],
    ['the level 5 lesson again at level 15', 'v4-blades-15-initiative', 15, ['v2-blades-5-b']],
  ] as const)('refuses %s', (_, perkId, level, held) => {
    const state = setSkills(economy([1n, 1n]), { defense: 15, blades: 15, polearms: 15 });
    Object.assign(character(state), { perks: [...held] });
    const refused = choose(state, perkId, level);
    rejectUnchanged(state, refused.cmd, refused.ctx, 'INVALID_ARGUMENT');
  });

  it('offers the passed-over lesson at level 15 and only the held side of a retired tier', () => {
    const tier = (held: string[], prefix: RegExp) =>
      fighterPerkTree(held)
        .map(({ id }) => id)
        .filter((id) => prefix.test(id));
    expect(tier(['v2-blades-5-b'], /-blades-15-/u)).toEqual(['v4-blades-15-armor-pressure']);
    expect(tier(['v2-blades-15-a'], /-blades-15-/u)).toEqual(['v2-blades-15-a']);
    expect(tier([], /-(5|10|15)-/u).some((id) => RETIRED_PERK_IDS.has(id))).toBe(false);
  });
  it('selects at the exact target-skill milestone, records history, and replays once', () => {
    const state = economy([1n, 1n]);
    const input = choose(state, 'leadership-25-a', 25);
    const result = prepared(prepareCompanyEconomy(state, input.cmd, input.ctx));

    expect(character(result.next).perks).toEqual(['leadership-25-a']);
    const publicView = projectCompanyLifecycle(result.next.lifecycle, 'company')!;
    expect(publicView.revision).toBe('1');
    expect(
      publicView.characters.find((entry) => entry.characterId === 'worker-0')?.perkIds,
    ).toEqual(['leadership-25-a']);
    expect(result.receipt.lifecycleReceipt?.events).toEqual([
      expect.objectContaining({
        type: 'PerkChosen',
        subjectIds: ['worker-0', 'leadership-25-a', 'leadership:25'],
      }),
    ]);
    expect(result.next.lifecycle.company?.chronicleIds).toContain(
      result.receipt.lifecycleReceipt?.events[0]?.id,
    );

    const replay = prepared(
      prepareCompanyEconomy(result.next, input.cmd, context(result.next, input.cmd)),
    );
    expect(replay.replayed).toBe(true);
    expect(canonicalJson(replay.next)).toBe(canonicalJson(result.next));
  });

  it('rejects a second option for the same skill milestone without mutation', () => {
    const state = economy([1n, 1n]);
    const first = choose(state, 'leadership-25-a', 25, 'worker-0', 'perk-first');
    const selected = prepared(prepareCompanyEconomy(state, first.cmd, first.ctx)).next;
    const second = choose(selected, 'leadership-25-b', 25, 'worker-0', 'perk-second');

    rejectUnchanged(selected, second.cmd, second.ctx, 'INVALID_ARGUMENT');
  });

  it('requires mastery in the perk discipline rather than a foreign high skill', () => {
    const state = setSkills(economy([1n, 1n]), { leadership: 24, archery: 60 });
    const input = choose(state, 'leadership-25-a', 25);

    rejectUnchanged(state, input.cmd, input.ctx, 'INVALID_ARGUMENT');
  });

  it('requires an active company membership', () => {
    const state = economy([1n, 1n]);
    const input = choose(state, 'leadership-25-a', 25, 'provider');

    rejectUnchanged(state, input.cmd, input.ctx, 'CONTACT_OR_ACCESS_REQUIRED');
  });

  it('requires an existing owner observation before a perk can be published', () => {
    const state = economy([1n, 1n]);
    const input = choose(state, 'leadership-25-a', 25);
    const withoutOwnerObservation = {
      ...state,
      lifecycle: {
        ...state.lifecycle,
        knowledge: {
          ...state.lifecycle.knowledge,
          characters: state.lifecycle.knowledge.characters.filter(
            (entry) => entry.identity.characterId !== 'worker-0',
          ),
        },
      },
    };
    const cmd = command(
      withoutOwnerObservation,
      'ChoosePerk',
      input.cmd.payload,
      input.cmd.commandId,
    );

    expect(
      prepareCompanyEconomy(withoutOwnerObservation, cmd, context(withoutOwnerObservation, cmd)),
    ).toMatchObject({
      kind: 'REJECTED',
      state: withoutOwnerObservation,
      error: 'CONTACT_OR_ACCESS_REQUIRED',
    });
  });

  it('keeps the used milestone on the character across leave and re-hire', () => {
    const state = economy([1n, 1n]);
    const first = choose(state, 'leadership-25-a', 25, 'worker-0', 'before-rehire');
    const selected = prepared(prepareCompanyEconomy(state, first.cmd, first.ctx)).next;
    const previous = selected.lifecycle.memberships.find(
      (entry) => entry.characterId === 'worker-0' && entry.endedAt === null,
    )!;
    const rehired: LifecycleState = {
      ...selected.lifecycle,
      memberships: [
        ...selected.lifecycle.memberships.map((entry) =>
          entry.membershipId === previous.membershipId ? { ...entry, endedAt: tick(1000) } : entry,
        ),
        {
          membershipId: entityId<'Membership'>('service-worker-0-rehire'),
          characterId: previous.characterId,
          companyId: previous.companyId,
          basis: 'FAMILY',
          startedAt: tick(1000),
          endedAt: null,
          wageScheduleId: null,
        },
      ],
    };
    const shell = { ...selected, lifecycle: rehired };
    const second = choose(shell, 'leadership-25-b', 25, 'worker-0', 'after-rehire');
    const result = prepareCompanyLifecycle(rehired, second.cmd, context(shell, second.cmd));

    expect(result).toMatchObject({ kind: 'REJECTED', state: rehired, error: 'INVALID_ARGUMENT' });
    expect(character(shell).perks).toEqual(['leadership-25-a']);
  });

  it('rejects a loaded graph with two choices in one discipline milestone', () => {
    const state = economy([1n, 1n]);
    Object.assign(character(state), {
      perks: ['leadership-25-a', 'leadership-25-b'],
    });
    const cmd = command(
      state,
      'RenameCompany',
      { companyId: state.lifecycle.companyId, name: 'Still Invalid', bannerId: 'banner' },
      'validate-loaded-perks',
    );

    expect(prepareCompanyLifecycle(state.lifecycle, cmd, context(state, cmd))).toMatchObject({
      kind: 'REJECTED',
      state: state.lifecycle,
      error: 'INVALID_STATE',
    });
  });
});
