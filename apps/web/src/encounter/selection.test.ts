import { expect, it } from 'vitest';
import { inspectEncounterUnit } from './selection.js';

it('pins an inspected enemy without changing the authorized actor selection', () => {
  expect(inspectEncounterUnit('enemy', 'company-unit')).toEqual({
    inspectedUnitId: 'enemy',
    commandUnitId: undefined,
  });
});

it('updates command selection only for a controllable owned unit', () => {
  expect(inspectEncounterUnit('company-unit', 'company-unit')).toEqual({
    inspectedUnitId: 'company-unit',
    commandUnitId: 'company-unit',
  });
});

it('does not replace the active actor when another owned unit is inspected', () => {
  expect(inspectEncounterUnit('other-company-unit', 'active-company-unit')).toEqual({
    inspectedUnitId: 'other-company-unit',
    commandUnitId: undefined,
  });
});
