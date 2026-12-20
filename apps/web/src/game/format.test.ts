import { describe, expect, it } from 'vitest';
import { conditionSummary } from './format.js';

describe('conditionSummary', () => {
  it('counts repeated wounds per person while preserving first-seen order and unknown labels', () => {
    expect(
      conditionSummary([
        'minor-field-wound',
        'severe-stable-wound',
        'minor-field-wound',
        'unknown-condition',
        'unknown-condition',
      ]),
    ).toBe('Лёгкая рана × 2, Тяжёлая рана, unknown-condition × 2');
  });

  it('keeps the existing label for one wound and the empty summary for none', () => {
    expect(conditionSummary(['minor-field-wound'])).toBe('Лёгкая рана');
    expect(conditionSummary([])).toBe('');
  });
});
