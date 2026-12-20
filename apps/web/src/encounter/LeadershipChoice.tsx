import { useCallback, useEffect, useRef, useState } from 'react';

import type { EncounterLeadershipDto } from '@warwrit/protocol';

const apiBaseUrl = import.meta.env['VITE_API_BASE_URL'] ?? '/api';

/** After a lost leader, the owner names a successor; the server applies it with the outcome. */
export function LeadershipChoice(props: {
  readonly encounterId: string;
  readonly onClearance?: (encounterId: string | null) => void;
}) {
  const [view, setView] = useState<EncounterLeadershipDto | undefined>(undefined);
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(true);
  const [readFailed, setReadFailed] = useState(false);
  const latestRequest = useRef(0);
  const attemptedCandidate = useRef<string | null>(null);
  const { onClearance } = props;
  const url = `${apiBaseUrl}/encounters/${encodeURIComponent(props.encounterId)}/leadership`;

  const load = useCallback(async () => {
    const requestId = ++latestRequest.current;
    try {
      const response = await fetch(url, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      if (requestId !== latestRequest.current) return;
      if (response.status === 404) {
        setView(undefined);
        onClearance?.(props.encounterId);
        setPolling(false);
        return;
      }
      if (!response.ok) throw new Error('Leadership unavailable');
      const next = (await response.json()) as EncounterLeadershipDto;
      if (requestId !== latestRequest.current) return;
      setView(next);
      if (next.chosen?.candidateId === attemptedCandidate.current) setMessage(undefined);
      onClearance?.(
        next.required && next.candidates.length && !next.chosen ? null : props.encounterId,
      );
      setPolling(next.required);
    } catch {
      if (requestId === latestRequest.current) setReadFailed(true);
    }
  }, [url, props.encounterId, onClearance]);

  useEffect(() => {
    latestRequest.current += 1;
    attemptedCandidate.current = null;
    setView(undefined);
    setMessage(undefined);
    setBusy(false);
    setReadFailed(false);
    setPolling(true);
  }, [url]);

  useEffect(() => {
    if (!polling) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await load();
      if (!stopped) timer = setTimeout(() => void poll(), 5000);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      latestRequest.current += 1;
    };
  }, [load, polling]);

  if (!view && polling)
    return (
      <div className="leadership-choice" role="status">
        {readFailed
          ? 'Не удалось проверить состав отряда. Пробуем снова…'
          : 'Проверяем состав отряда…'}
      </div>
    );
  if (!view?.required) return null;
  const choose = async (candidateId: string) => {
    attemptedCandidate.current = candidateId;
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version: 1, candidateId, mode: 'PERMANENT' }),
      });
      setMessage(
        response.ok
          ? 'Выбор записан. Сервер применит последствия боя вместе с ним.'
          : 'Сервер не принял выбор. Обновите и попробуйте другого кандидата.',
      );
      await load();
    } catch {
      setMessage('Нет связи. Выбор не подтверждён — повторите.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="leadership-choice" role="alert">
      <h3>Глава компании погиб</h3>
      {view.candidates.length === 0 ? (
        <p>Принять командование некому. Путь компании окончен.</p>
      ) : (
        <>
          <p>
            {view.chosen
              ? 'Преемник выбран. Ждём итогов боя.'
              : 'Выберите, кто возглавит компанию.'}
          </p>
          <ul>
            {view.candidates.map((candidate) => (
              <li key={candidate.characterId}>
                <button
                  type="button"
                  className="action action-primary"
                  disabled={busy}
                  onClick={() => void choose(candidate.characterId)}
                >
                  {candidate.name}
                  {view.chosen?.candidateId === candidate.characterId ? ' · выбран' : ''}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {message && <p className="state-note">{message}</p>}
    </div>
  );
}
