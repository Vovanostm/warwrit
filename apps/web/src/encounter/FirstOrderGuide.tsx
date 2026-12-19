import { useState } from 'react';
import type { EncounterScope } from './connection.js';

type Step = 0 | 1 | 2;
type Progress =
  | { readonly status: 'new' }
  | { readonly status: 'active'; readonly step: Step; readonly hidden: boolean }
  | { readonly status: 'complete' };

const empty: Progress = { status: 'new' };
const keyFor = (scope: EncounterScope) =>
  `warwrit:first-order-guide:v1:${encodeURIComponent(scope.accountId)}:${encodeURIComponent(scope.companyId)}`;

function readProgress(key: string): Progress {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return empty;
    const record = value as Record<string, unknown>;
    if (record['version'] !== 1) return empty;
    if (record['status'] === 'complete') return { status: 'complete' };
    if (
      record['status'] === 'active' &&
      (record['step'] === 0 || record['step'] === 1 || record['step'] === 2) &&
      typeof record['hidden'] === 'boolean'
    )
      return {
        status: 'active',
        step: record['step'],
        hidden: record['hidden'],
      };
    return empty;
  } catch {
    return empty;
  }
}

export function useFirstOrderGuide(scope: EncounterScope) {
  const key = keyFor(scope);
  const [stored, setStored] = useState(() => ({ key, progress: readProgress(key) }));
  const progress = stored.key === key ? stored.progress : readProgress(key);

  const save = (next: Progress) => {
    try {
      if (next.status === 'new') localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({ version: 1, ...next }));
    } catch {
      // Coaching remains optional if browser storage is unavailable.
    }
    setStored({ key, progress: next });
  };
  const advance = (from: Step, to: Step) => {
    if (progress.status !== 'active' || progress.hidden || progress.step !== from) return;
    save({ status: 'active', step: to, hidden: false });
  };

  return {
    progress,
    start: () => save({ status: 'active', step: 0, hidden: false }),
    hide: () => {
      if (progress.status === 'active')
        save({ status: 'active', step: progress.step, hidden: true });
    },
    resume: () => {
      if (progress.status === 'active')
        save({ status: 'active', step: progress.step, hidden: false });
    },
    dismiss: () => save({ status: 'complete' }),
    actorFound: () => advance(0, 1),
    targetInspected: () => advance(1, 2),
    actionAccepted: () => {
      if (progress.status === 'active' && !progress.hidden && progress.step === 2)
        save({ status: 'complete' });
    },
  };
}

export function FirstOrderGuide({
  guide,
  legalAction,
}: {
  readonly guide: ReturnType<typeof useFirstOrderGuide>;
  readonly legalAction: string;
}) {
  const { progress } = guide;
  if (progress.status === 'complete') return null;

  return (
    <div className="encounter-live-lane first-order-guide">
      {progress.status === 'new' ? (
        <button type="button" className="battle-control" onClick={guide.start}>
          Подсказки первого хода
        </button>
      ) : progress.hidden ? (
        <button type="button" className="battle-control" onClick={guide.resume}>
          Продолжить подсказку
        </button>
      ) : (
        <>
          <small>ПЕРВЫЙ ХОД · {progress.step + 1}/3</small>
          <p role="status">
            {progress.step === 2
              ? `Наведите на «${legalAction}» внизу. Проверьте цену и выберите приказ.`
              : steps[progress.step]}
          </p>
          <button type="button" className="battle-control" onClick={guide.hide}>
            Скрыть
          </button>
          <button type="button" className="battle-control" onClick={guide.dismiss}>
            Больше не показывать
          </button>
        </>
      )}
    </div>
  );
}

const steps = [
  'Нажмите на портрет в светлой рамке. Камера покажет, чей сейчас ход.',
  'Наведите на противника, чтобы увидеть прогноз. Нажмите на него для осмотра.',
] as const;
