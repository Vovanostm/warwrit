// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { afterEach, expect, it, vi } from 'vitest';
import { PartingAction } from './PartingAction.js';
import { payrollPayeeName } from './payroll-presentation.js';

let root: Root | undefined;
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = undefined;
  vi.unstubAllGlobals();
});

it('asks before a fighter leaves and says what a short purse leaves as a debt', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  root = createRoot(host);
  const onDismiss = vi.fn();
  const claim = (id: string, unsecuredQ: string) => ({
    payee: { kind: 'CHARACTER', id },
    pendingQ: '0',
    unsecuredQ,
  });
  const holdings = {
    payroll: {
      claims: [claim('ksenia', '5000000'), claim('mora', '9000000')],
      pools: [{ spendableQ: '2000000' }],
    },
  } as unknown as CompanyHoldingsDto;
  await act(async () =>
    root!.render(
      createElement(PartingAction, {
        characterId: 'ksenia',
        name: 'Ксения',
        holdings,
        busy: false,
        onDismiss,
      }),
    ),
  );
  const press = (text: string) =>
    act(async () =>
      [...host.querySelectorAll('button')].find((entry) => entry.textContent === text)!.click(),
    );

  await press('Расстаться');
  expect(onDismiss).not.toHaveBeenCalled();
  expect(host.textContent).toContain('не выдано: 5 кр.');
  expect(host.textContent).toContain('только 2 кр.');
  await press('Отмена');
  await press('Расстаться');
  await press('Расстаться навсегда');
  expect(onDismiss.mock.calls).toEqual([['ksenia']]);
});

it('names a person who left in the wage book', () => {
  const company = {
    characters: [],
    former: [{ characterId: 'ksenia', name: 'Ксения' }],
  } as unknown as CompanySummaryDto;
  expect(payrollPayeeName('ksenia', 'CHARACTER', company)).toBe('Ксения');
});
