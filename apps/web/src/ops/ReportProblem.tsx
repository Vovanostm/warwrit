import { useEffect, useRef, useState, type FormEvent } from 'react';

import { sendFeedback, setReportedScreen, type FeedbackResult } from './player-reports.js';
import './report-problem.css';

const maxLength = 2000;
const messages: Readonly<Record<FeedbackResult, string>> = {
  sent: 'Сообщение отправлено. Спасибо.',
  'signed-out': 'Сеанс завершился. Скопируйте текст, войдите снова и отправьте его.',
  'too-many': 'Слишком много сообщений подряд. Подождите минуту и отправьте снова.',
  failed: 'Сообщение не отправлено. Текст остался в поле, попробуйте ещё раз.',
};

export function ReportProblem(props: { readonly screen: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FeedbackResult>();
  useEffect(() => {
    setReportedScreen(props.screen);
    return () => setReportedScreen('start');
  }, [props.screen]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const report = text.trim();
    if (busy || report === '') return;
    setBusy(true);
    const outcome = await sendFeedback(report);
    setBusy(false);
    setResult(outcome);
    if (outcome === 'sent') setText('');
  }

  return (
    <>
      <button
        className="action action-quiet"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setResult(undefined);
          dialog.current?.showModal();
        }}
      >
        Сообщить о проблеме
      </button>
      <dialog
        ref={dialog}
        className="report-problem"
        aria-label="Сообщить о проблеме"
        // The shell also handles Escape and would close the place behind this window.
        onKeyDown={(event) => event.stopPropagation()}
      >
        <form onSubmit={(event) => void submit(event)}>
          <h2>Сообщить о проблеме</h2>
          <label htmlFor="report-problem-text">Что вы делали и что пошло не так?</label>
          <textarea
            id="report-problem-text"
            value={text}
            maxLength={maxLength}
            onChange={(event) => setText(event.target.value)}
          />
          <p>
            Вместе с текстом мы получим номер компании, открытый экран и номер сборки. Не указывайте
            пароли и личные данные.
          </p>
          {result && <p role="status">{messages[result]}</p>}
          <div className="action-row">
            <button
              type="submit"
              className="action action-primary"
              disabled={busy || text.trim() === ''}
            >
              {busy ? 'Отправляем…' : 'Отправить'}
            </button>
            <button type="button" className="action" onClick={() => dialog.current?.close()}>
              Закрыть
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
