import { useEffect, useRef, useState } from 'react';
import type { CombatLabFieldRecipe, CombatLabHex } from '@warwrit/protocol';
import {
  collectionImageHeight,
  collectionImageWidth,
  downloadFile,
  makeFieldArchive,
} from './field-downloads.js';

export function FieldCollectionExport({
  recipes,
  reserved,
}: {
  readonly recipes: readonly CombatLabFieldRecipe[];
  readonly reserved: readonly CombatLabHex[];
}) {
  const running = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [result, setResult] = useState<'downloaded' | 'cancelled' | 'failed'>();
  const [cells, setCells] = useState(false);
  useEffect(
    () => () => {
      const job = running.current;
      running.current = null;
      job?.abort();
    },
    [],
  );

  async function start(withPictures: boolean) {
    if (running.current || recipes.length === 0) return;
    const job = new AbortController();
    running.current = job;
    const total = recipes.length;
    setResult(undefined);
    setProgress({ done: 0, total });
    try {
      const archive = await makeFieldArchive(recipes, reserved, {
        ...(withPictures && { pictures: { cells } }),
        signal: job.signal,
        onProgress: (done) => setProgress({ done, total }),
      });
      job.signal.throwIfAborted();
      downloadFile(archive, `warwrit-maps-${total}${withPictures ? '-webp' : ''}.zip`);
      setResult('downloaded');
    } catch {
      if (running.current === job) setResult(job.signal.aborted ? 'cancelled' : 'failed');
    } finally {
      if (running.current === job) {
        setProgress(undefined);
        running.current = null;
      }
    }
  }

  const unavailable = !!progress || recipes.length === 0;
  return (
    <fieldset className="battlefield-atlas-export">
      <legend>Скачать подборку по фильтрам</legend>
      <p>
        У карты JSON и её рисунка WebP один номер. Размер рисунка {collectionImageWidth} ×{' '}
        {collectionImageHeight}.
      </p>
      <label>
        <input
          type="checkbox"
          checked={cells}
          disabled={unavailable}
          onChange={(event) => setCells(event.target.checked)}
        />{' '}
        Высоты и клетки на рисунках
      </label>
      <div className="battlefield-atlas-tools">
        <button type="button" disabled={unavailable} onClick={() => void start(false)}>
          ZIP с картами
        </button>
        <button type="button" disabled={unavailable} onClick={() => void start(true)}>
          ZIP с картами и рисунками
        </button>
        {progress && (
          <button type="button" onClick={() => running.current?.abort()}>
            Отменить сборку
          </button>
        )}
      </div>
      {progress && (
        <label className="battlefield-atlas-progress">
          Готово {progress.done} из {progress.total}
          <progress value={progress.done} max={progress.total} />
        </label>
      )}
      {result === 'downloaded' && <p role="status">Архив готов. Проверьте загрузки браузера.</p>}
      {result === 'cancelled' && <p role="status">Сборка отменена.</p>}
      {result === 'failed' && <p role="alert">Не удалось собрать архив. Попробуйте ещё раз.</p>}
    </fieldset>
  );
}
