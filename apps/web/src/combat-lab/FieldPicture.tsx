import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CombatLabBattleConfig } from '@warwrit/protocol';
import {
  FIELD_WIDTH,
  FIELD_HEIGHT,
  loadFieldImages,
  paintBattlefield,
  paintFieldSurvey,
} from './battlefield-art.js';

type FieldMap = CombatLabBattleConfig['map'];

export function downloadMapJson(map: FieldMap) {
  const blob = new Blob([JSON.stringify({ version: 1, ...map }, null, 2) + '\n'], {
    type: 'application/json',
  });
  downloadFile(blob, map.name + '.json');
}
export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Thumbnails, the full illustration and the survey share the atlas projection. */
export function FieldPicture({
  map,
  thumbnail = false,
  cells = false,
  controls,
}: {
  map: FieldMap;
  thumbnail?: boolean;
  cells?: boolean;
  controls?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [painted, setPainted] = useState<{ map: FieldMap; cells: boolean } | null>(null);
  const width = thumbnail ? 320 : FIELD_WIDTH;
  useEffect(() => {
    let current = true;
    setFailed(false);
    void loadFieldImages(map.recipe?.location)
      .then((images) => {
        if (!current) return;
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        paintBattlefield(ctx, map.tiles, images, true, thumbnail ? undefined : map.exits);
        if (cells) paintFieldSurvey(ctx, map.tiles);
        setPainted({ map, cells });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [map, cells, attempt, thumbnail]);
  const ready = painted?.map === map && painted.cells === cells && !failed;
  return (
    <div
      className={'battlefield-editor-picture' + (thumbnail ? ' field-thumbnail' : '')}
      aria-busy={!ready && !failed}
    >
      <canvas
        ref={canvas}
        width={width}
        height={Math.round((width * FIELD_HEIGHT) / FIELD_WIDTH)}
        role={thumbnail ? 'presentation' : 'img'}
        aria-label={thumbnail ? undefined : 'Рисунок поля «' + map.name + '»'}
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
      {!thumbnail && (
        <div className="field-picture-tools">
          {controls}
          <button
            type="button"
            disabled={!ready}
            onClick={() =>
              canvas.current?.toBlob((blob) => {
                if (blob) downloadFile(blob, map.name + (cells ? ' — высоты' : '') + '.png');
                else setFailed(true);
              }, 'image/png')
            }
          >
            Скачать PNG
          </button>
        </div>
      )}
      {failed && !thumbnail && (
        <div className="field-picture-error" role="alert">
          Не удалось открыть рисунок.{' '}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Повторить
          </button>
        </div>
      )}
    </div>
  );
}
