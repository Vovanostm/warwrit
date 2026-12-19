// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { FirstOrderGuide, useFirstOrderGuide } from './FirstOrderGuide.js';

const scope = { accountId: 'player-a', companyId: 'company-a' };
let root: Root | undefined;
let host: HTMLDivElement | undefined;

function Harness({ accountId = scope.accountId }: { accountId?: string }) {
  const guide = useFirstOrderGuide({ ...scope, accountId });
  return (
    <>
      <FirstOrderGuide guide={guide} legalAction="Защищаться" />
      <button type="button" onClick={guide.actorFound}>
        found actor
      </button>
      <button type="button" onClick={guide.targetInspected}>
        inspected target
      </button>
      <button type="button" onClick={guide.actionAccepted}>
        accepted action
      </button>
    </>
  );
}

function render(accountId = scope.accountId) {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(<Harness accountId={accountId} />));
}

function unmount() {
  act(() => root?.unmount());
  if (host) host.remove();
  root = undefined;
  host = undefined;
}

function click(label: string) {
  const button = [...host!.querySelectorAll('button')].find((item) => item.textContent === label);
  if (!button) throw new Error(`Missing button: ${label}`);
  act(() => button.click());
}

afterEach(() => {
  unmount();
  localStorage.clear();
});

it('keeps the first-order guide optional and resumes the saved step for the same player', () => {
  render();
  expect(host!.textContent).toContain('Подсказки первого хода');
  expect(host!.textContent).not.toContain('Нажмите на портрет в светлой рамке');

  click('Подсказки первого хода');
  expect(host!.textContent).toContain('Нажмите на портрет в светлой рамке');
  click('found actor');
  expect(host!.textContent).toContain('Нажмите на врага');
  click('inspected target');
  expect(host!.textContent).toContain('Нажмите «Защищаться»');
  click('Скрыть');
  expect(host!.textContent).toContain('Продолжить подсказку');
  click('accepted action');
  expect(host!.textContent).toContain('Продолжить подсказку');

  unmount();
  render();
  expect(host!.textContent).toContain('Продолжить подсказку');
  click('Продолжить подсказку');
  expect(host!.textContent).toContain('Нажмите «Защищаться»');
  click('accepted action');
  expect(host!.textContent).not.toContain('Подсказки первого хода');

  unmount();
  render('player-b');
  expect(host!.textContent).toContain('Подсказки первого хода');
});
it('lets the player dismiss the optional guide', () => {
  render();
  click('Подсказки первого хода');
  click('Больше не показывать');
  expect(host!.textContent).not.toContain('ПЕРВЫЙ ХОД');
  expect(host!.textContent).not.toContain('Продолжить подсказку');
});
