import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { issueOpeningOption, openingOptionView } from './opening.js';

it('scopes new companions to their company and keeps old opening IDs and appearance fallback', () => {
  const first = issueOpeningOption().evidence;
  const second = issueOpeningOption().evidence;
  expect(new Set([...first.candidates, ...second.candidates].map((c) => c.characterId)).size).toBe(
    6,
  );
  const old = first.candidates.map((c) => ({ ...c, characterId: randomUUID() }));
  const shown = openingOptionView({ ...first, candidates: old }).opening.candidates;
  expect(shown.map((c) => c.characterId)).toEqual(old.map((c) => c.characterId));
  for (const candidate of shown) expect(candidate).not.toHaveProperty('appearance');
});
