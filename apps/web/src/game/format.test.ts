import { describe, expect, it } from 'vitest';
import { armorGrade, conditionSummary, itemTitle, wornBurden } from './format.js';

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

describe('better and named gear', () => {
  it('names a trophy, and falls back to its kind when the name is unknown', () => {
    expect(itemTitle({ definitionId: 'war-axe' })).toBe('Боевой топор');
    expect(itemTitle({ definitionId: 'war-axe', nameId: 'old-debt' })).toBe(
      'Боевой топор «Старый долг»',
    );
    expect(itemTitle({ definitionId: 'war-axe', nameId: 'later-name' })).toBe('Боевой топор');
    expect(itemTitle({ definitionId: 'leather-coat', liningId: 'wolf-fur' })).toBe(
      'Кожаный доспех на волчьем меху',
    );
  });

  it('shows the burden only for gear that has them', () => {
    expect(armorGrade({})).toBe('');
    expect(armorGrade({ burden: 10 })).toBe('выносливость −10');
    expect(armorGrade({ burden: 1, defense: 3 })).toBe('выносливость −1 · защита +3');
    expect(wornBurden([{}, {}])).toBeUndefined();
    expect(wornBurden([{ burden: 1 }])).toBe('Доспех в бою: выносливость −1');
    expect(wornBurden([{ burden: 10 }, { burden: 3 }])).toBe(
      'Доспех в бою: выносливость −13, инициатива −6',
    );
  });
});
