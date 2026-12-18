import { describe, expect, it } from 'vitest';
import {
  deriveCombatPracticeProfile,
  applyCombatCommand,
  commandId,
  initialSkillProgress,
  prepareEncounterBinding,
  createCombatReceiptJournal,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
} from '@warwrit/game-core';
import { accept, fixture, nextDefend } from './company-combat-aggregate-fixture.js';

describe('combat practice profile producer', () => {
  it('keeps one guard start after a shield brace followed by ordinary defense', () => {
    const source = fixture(100, true);
    const leader = source.root.lifecycle.characters.find(
      (c) => c.identity.characterId === 'a-leader',
    )!;
    Object.assign(leader, {
      skills: { ...leader.skills, defense: initialSkillProgress(3, 'guard-training') },
      perks: ['v3-technique-shield-brace'],
    });
    const binding = prepareEncounterBinding(source.sources, source.request, {
      ...source.evidence,
      setup: {
        ...source.evidence.setup,
        schemaVersion: 3,
        rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      },
    });
    const f = {
      ...source,
      binding,
      journal: createCombatReceiptJournal(binding, source.root.lifecycle.companyId),
    };
    const initial = accept(f, f.journal, binding.initial, null);
    const turn = binding.initial.state.activation!;
    const command = {
      type: 'use-skill',
      skillId: 'shield-brace',
      actorId: turn.unitId,
      activationId: turn.id,
      commandId: commandId('brace'),
    } as const;
    const result = applyCombatCommand(binding.initial.state, command);
    if (!result.ok) throw new Error(result.error.code);
    const braced = accept(f, initial, { state: result.state, events: result.events }, command);
    const journal = nextDefend(f, braced);
    const profile = deriveCombatPracticeProfile({
      root: f.root,
      journal,
      receiptTicks: journal.receipts.map(() => f.root.lifecycle.campaignTick),
      profileId: 'first-hunt-practice-profile-2026-10-01-v1',
      challengeLevel: 3,
    });
    expect(profile).toMatchObject({
      status: 'READY',
      profile: { actionStarts: [{ activationId: turn.id, startReceiptOrdinal: 1 }] },
    });
  });

  it('derives a replay-stable profile from the durable receipt sequence', () => {
    const source = fixture();
    const initial = accept(source, source.journal, source.binding.initial, null);
    const journal = nextDefend(source, initial);
    const receiptTicks = journal.receipts.map(() => source.root.lifecycle.campaignTick);
    const input = {
      root: source.root,
      journal,
      receiptTicks,
      profileId: 'first-hunt-practice-profile-2026-10-01-v1',
      challengeLevel: 3,
    };

    const first = deriveCombatPracticeProfile(input);
    const replay = deriveCombatPracticeProfile(input);

    expect(first.status).toBe('READY');
    expect(replay).toEqual(first);
    if (first.status === 'READY') {
      expect(first.profile.bindingId).toBe(source.binding.bindingId);
      expect(first.profile.actionStarts.every((entry) => entry.startReceiptOrdinal > 0)).toBe(true);
    }
  });

  it('names incomplete receipt-time evidence instead of inventing a tick', () => {
    const source = fixture();
    const journal = accept(source, source.journal, source.binding.initial, null);

    expect(
      deriveCombatPracticeProfile({
        root: source.root,
        journal,
        receiptTicks: [],
        profileId: 'first-hunt-practice-profile-2026-10-01-v1',
        challengeLevel: 3,
      }),
    ).toEqual({ status: 'NOT_READY', residuals: ['RECEIPT_TICK_MISSING'] });
  });
});
