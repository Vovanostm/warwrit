import { boundedMapView, zoomMapView } from '../../../../scripts/world-map/map-camera.js';
import type { MapView } from '../../../../scripts/world-map/map-camera.js';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, PointerEvent } from 'react';
import type {
  CombatLabBattleConfig,
  CombatLabCatalog,
  CombatLabExits,
  CombatLabHex,
  CombatLabTile,
  CombatLabCustomUnit,
} from '@warwrit/protocol';
import { createEmptyTiles, removeBattleUnit, validateBattleDraft } from './editor-model.js';
import {
  applyEditorBrush,
  canDragPaint,
  editorCellCoordinates,
  parseSavedDrafts,
  prepareBattleImport,
  readEditorImportFile,
  validSavedDrafts,
} from './editor-actions.js';
import type { EditorBrush, SavedDrafts } from './editor-actions.js';
import './battle-editor.css';
import { SkillLoadout } from './SkillLoadout.js';
import { creatureArt } from './creature-art.js';

export interface BattleEditorProps {
  readonly catalog: CombatLabCatalog;
  readonly value: CombatLabBattleConfig;
  readonly onChange: (value: CombatLabBattleConfig) => void;
  readonly disabled?: boolean;
  /** Server Map Editor owns draft persistence and versioned import/export. */
  readonly managed?: boolean;
  readonly focusHex?: CombatLabHex | null;
  readonly cellMarkers?: readonly (CombatLabHex & {
    readonly label: string;
    readonly error: boolean;
  })[];
}

const storageKey = 'warwrit.combat-lab.drafts.v1';
const hexKey = ({ q, r }: CombatLabHex) => `${q},${r}`;
const center = ({ q, r }: CombatLabHex): [number, number] => [
  Math.sqrt(3) * 21 * (q + r / 2),
  31.5 * r,
];
const radius = 21;
const corners = Array.from({ length: 6 }, (_, index) => {
  const angle = ((60 * index - 30) * Math.PI) / 180;
  return `${radius * Math.cos(angle)},${radius * Math.sin(angle)}`;
}).join(' ');
const catalogueRoles = {
  bow: 'Дальний бой',
  'great-weapon': 'Тяжёлый ближний бой',
  raider: 'Лёгкий ближний бой',
  spear: 'Удар на расстоянии',
  'sword-shield': 'Меч и щит',
} as const;

function tileClass(tile: CombatLabTile): string {
  return `battle-editor-cell terrain-${tile.terrain}${tile.blocked ? ' blocked' : ''} height-${tile.height}`;
}

function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function readSavedDrafts(): SavedDrafts {
  return parseSavedDrafts(localStorage.getItem(storageKey));
}

function cellFromEvent(event: { target: EventTarget | null }): CombatLabHex | null {
  if (!(event.target instanceof Element)) return null;
  const cell = event.target.closest<SVGGElement>('[data-editor-cell]');
  if (cell === null) return null;
  return editorCellCoordinates(cell.getAttribute('data-q'), cell.getAttribute('data-r'));
}

function editorCellLabel(
  tile: CombatLabTile,
  unit: CombatLabCustomUnit | undefined,
  profile: CombatLabCatalog['profiles'][number] | undefined,
): string {
  const label = `Клетка ${tile.q}, ${tile.r}: ${tile.terrain}, высота ${tile.height}${tile.blocked ? ', препятствие' : ''}`;
  if (!unit) return label;
  const side = unit.sideId === 'human' ? 'свои' : 'противник';
  return `${label}, ${side}: ${profile?.name ?? unit.profileId}`;
}

function EditorCell({
  tile,
  unit,
  profile,
  selected,
  exit,
  disabled,
  onCellKey,
}: {
  readonly tile: CombatLabTile;
  readonly unit: CombatLabCustomUnit | undefined;
  readonly profile: CombatLabCatalog['profiles'][number] | undefined;
  readonly selected: boolean;
  readonly exit: { name: string; side: keyof CombatLabExits } | undefined;
  readonly disabled: boolean;
  readonly onCellKey: (event: KeyboardEvent<SVGGElement>, hex: CombatLabHex) => void;
}) {
  const hex = { q: tile.q, r: tile.r };
  const [x, y] = center(hex);
  const label = editorCellLabel(tile, unit, profile) + (exit ? `, выход «${exit.name}»` : '');

  return (
    <g
      key={hexKey(hex)}
      data-editor-cell="true"
      data-q={tile.q}
      data-r={tile.r}
      data-selected={selected}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      onKeyDown={(event) => onCellKey(event, hex)}
    >
      <title>{label}</title>
      <polygon className={tileClass(tile)} points={corners} transform={`translate(${x} ${y})`} />
      <text className="battle-editor-coordinate" x={x} y={y + 3}>{`${tile.q},${tile.r}`}</text>
      {exit && (
        <text className="battle-editor-exit" x={x} y={y + 13} aria-hidden="true">
          {exit.side === 'human' ? '←' : '→'}
        </text>
      )}
      {unit && (
        <g className={`battle-editor-unit ${unit.sideId}`} transform={`translate(${x} ${y - 10})`}>
          <circle r="11" />
          <text y="4">{profile?.kind === 'creature' ? 'Т' : 'Б'}</text>
        </g>
      )}
    </g>
  );
}

function EditorMessages({
  errors,
  importErrors,
  notice,
}: {
  readonly errors: readonly string[];
  readonly importErrors: readonly string[];
  readonly notice: string;
}) {
  return (
    <>
      {errors.length > 0 && (
        <section className="battle-editor-errors" role="alert" aria-label="Ошибки перед запуском">
          <h3>Нельзя запустить этот черновик</h3>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </section>
      )}
      {errors.length === 0 && (
        <p className="battle-editor-ready" role="status">
          Можно начинать бой.
        </p>
      )}
      {importErrors.length > 0 && (
        <section className="battle-editor-errors" role="alert" aria-label="Ошибки загрузки">
          <h3>Черновик не заменён</h3>
          <ul>
            {importErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </section>
      )}
      {notice && (
        <p className="battle-editor-notice" role="status">
          {notice}
        </p>
      )}
    </>
  );
}

function initialEditorTool(catalog: CombatLabCatalog) {
  return {
    brush: 'plain' as EditorBrush,
    sideId: 'human' as CombatLabCustomUnit['sideId'],
    profileId: catalog.profiles[0]?.id ?? '',
  };
}

function PresetPicker({
  catalog,
  presetId,
  disabled,
  onSelect,
  onLoad,
}: {
  readonly catalog: CombatLabCatalog;
  readonly presetId: string;
  readonly disabled: boolean;
  readonly onSelect: (id: string) => void;
  readonly onLoad: (battle: CombatLabBattleConfig) => void;
}) {
  const presets = catalog.presets ?? [];
  if (presets.length === 0) return null;
  const selectedPreset = presets.find(({ id }) => id === presetId);
  return (
    <>
      <section className="battle-editor-meta" aria-label="Сценарии из каталога">
        <label>
          Сценарий для загрузки
          <select
            value={presetId}
            disabled={disabled}
            onChange={(event) => onSelect(event.target.value)}
          >
            <option value="">Выберите сценарий</option>
            {presets.map(({ id, battle }) => (
              <option key={id} value={id}>
                {battle.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={disabled || selectedPreset === undefined}
          onClick={() => {
            if (!disabled && selectedPreset !== undefined) onLoad(selectedPreset.battle);
          }}
        >
          Загрузить сценарий
        </button>
      </section>
      <p className="battle-editor-local-note">
        Загрузка заменит текущий черновик состава и карты. Бой начнётся по кнопке «Начать бой».
      </p>
    </>
  );
}

/** Local battle and map draft editor; all imports are validated before onChange. */
export function BattleEditor({
  catalog,
  value,
  onChange,
  disabled = false,
  managed = false,
  focusHex,
  cellMarkers = [],
}: BattleEditorProps) {
  const [inspectedHex, setInspectedHex] = useState<CombatLabHex | null>(null);
  const board = useRef<SVGSVGElement>(null);
  const [camera, setCamera] = useState<MapView | null>(null);
  const pan = useRef<{ x: number; y: number; view: MapView } | null>(null);

  useEffect(() => {
    if (focusHex) {
      setInspectedHex(focusHex);
      setCamera(null);
    }
  }, [focusHex]);
  const [tool, setTool] = useState(initialEditorTool(catalog));
  const { brush, sideId, profileId } = tool;
  const setBrush = (brush: EditorBrush) => setTool((current) => ({ ...current, brush }));
  const setSideId = (sideId: CombatLabCustomUnit['sideId']) =>
    setTool((current) => ({ ...current, sideId }));
  const setProfileId = (profileId: string) => setTool((current) => ({ ...current, profileId }));
  const [savedDrafts, setSavedDrafts] = useState<SavedDrafts>({});
  const [savedName, setSavedName] = useState('');
  const [presetId, setPresetId] = useState('');
  const [notice, setNotice] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const battleInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (managed) return;
    try {
      const drafts = readSavedDrafts();
      const valid = validSavedDrafts(drafts, catalog);
      setSavedDrafts(valid);
      if (Object.keys(drafts).length !== Object.keys(valid).length) {
        localStorage.setItem(storageKey, JSON.stringify(valid));
      }
    } catch (error) {
      setNotice(`Не удалось прочитать локальные черновики: ${errorMessage(error)}`);
    }
  }, [catalog, managed]);

  const errors = validateBattleDraft(value, catalog);
  const sortedTiles = [...value.map.tiles].sort((a, b) => a.r - b.r || a.q - b.q);
  const points = sortedTiles.map(center);
  const left = Math.min(0, ...points.map(([x]) => x)) - 25;
  const top = Math.min(0, ...points.map(([, y]) => y)) - 25;
  const width = Math.max(0, ...points.map(([x]) => x)) + 25 - left;
  const height = Math.max(0, ...points.map(([, y]) => y)) + 25 - top;
  useEffect(() => {
    const canvas = board.current;
    if (!canvas || !managed) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = canvas.getBoundingClientRect();
      setCamera((v) =>
        zoomMapView(
          v ?? { x: 0, y: 0, width, height },
          [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height],
          event.deltaY,
          { width, height },
        ),
      );
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => canvas.removeEventListener('wheel', wheel);
  }, [managed, width, height]);

  const exits = value.map.exits;
  const exitAt = new Map(
    (['human', 'opponent'] as const).flatMap(
      (side) =>
        exits?.[side].hexes.map(
          (hex) => [hexKey(hex), { name: exits[side].name, side }] as const,
        ) ?? [],
    ),
  );
  const unitsAt = new Map(value.units.map((unit) => [hexKey(unit.position), unit]));

  function change(patch: Partial<CombatLabBattleConfig>): void {
    onChange({ ...value, ...patch });
    setImportErrors([]);
  }

  function setTile(hex: CombatLabHex): void {
    const result = applyEditorBrush(value, hex, brush, profileId, sideId);
    if (result === null) return;
    setInspectedHex(hex);
    if (result.patch !== undefined) change(result.patch);
    if (result.notice !== undefined) setNotice(result.notice);
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>): void {
    if (managed && (event.button === 1 || (event.button === 0 && event.altKey))) {
      pan.current = {
        x: event.clientX,
        y: event.clientY,
        view: camera ?? { x: 0, y: 0, width, height },
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;

    const hex = cellFromEvent(event);
    if (hex === null || disabled) return;
    event.preventDefault();
    setTile(hex);
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>): void {
    const drag = pan.current;
    if (drag) {
      const box = event.currentTarget.getBoundingClientRect();
      setCamera(
        boundedMapView(
          {
            ...drag.view,
            x: drag.view.x - ((event.clientX - drag.x) * drag.view.width) / box.width,
            y: drag.view.y - ((event.clientY - drag.y) * drag.view.height) / box.height,
          },
          { width, height },
        ),
      );
      return;
    }

    if (!canDragPaint(event.buttons, brush, disabled)) return;
    const hex = cellFromEvent(event);
    if (hex !== null) setTile(hex);
  }

  function handleCellKey(event: KeyboardEvent<SVGGElement>, hex: CombatLabHex): void {
    if (disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setTile(hex);
    }
  }

  function saveDraft(): void {
    const validation = validateBattleDraft(value, catalog);
    if (validation.length > 0) {
      setImportErrors(validation);
      setNotice('Сохранение недоступно: исправьте ошибки состава и карты.');
      return;
    }
    const name = value.name.trim();
    try {
      const next = { ...readSavedDrafts(), [name]: value };
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSavedDrafts(next);
      setSavedName(name);
      setNotice(`Черновик «${name}» сохранён только в этом браузере.`);
    } catch (error) {
      setNotice(`Не удалось сохранить черновик в браузере: ${errorMessage(error)}`);
    }
  }

  function loadDraft(name: string): void {
    const draft = savedDrafts[name];
    if (draft === undefined) return;
    const validation = validateBattleDraft(draft, catalog);
    if (validation.length > 0) {
      setImportErrors(validation);
      setNotice('Сохранённый черновик повреждён и не загружен.');
      return;
    }
    onChange(draft);
    setSavedName(name);
    setImportErrors([]);
    setNotice(`Загружен локальный черновик «${name}».`);
  }

  function deleteDraft(): void {
    if (!savedName || !(savedName in savedDrafts)) return;
    try {
      const next = { ...savedDrafts };
      delete next[savedName];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSavedDrafts(next);
      setSavedName('');
      setNotice(`Локальный черновик «${savedName}» удалён.`);
    } catch (error) {
      setNotice(`Не удалось удалить локальный черновик: ${errorMessage(error)}`);
    }
  }

  async function importFile(
    event: ChangeEvent<HTMLInputElement>,
    kind: 'battle' | 'map',
  ): Promise<void> {
    try {
      const data = await readEditorImportFile(event.target);
      if (data === undefined) return;
      const result = prepareBattleImport(data, kind, value, catalog);
      setNotice(result.notice);
      if (result.status === 'rejected') {
        setImportErrors([...result.errors]);
        return;
      }
      onChange(result.battle);
      setImportErrors([]);
    } catch (error) {
      setNotice(`Не удалось прочитать JSON: ${errorMessage(error)}`);
    }
  }

  function clearMap(): void {
    const tiles = createEmptyTiles();
    change({ map: { name: 'Чистое поле', tiles } });
    setNotice('Карта очищена; состав боя оставлен.');
  }

  function resetDefault(): void {
    onChange(structuredClone(catalog.defaultBattle));
    setInspectedHex(null);
    setPresetId('');
    setImportErrors([]);
    setNotice(`Восстановлен сценарий «${catalog.defaultBattle.name}».`);
  }

  function loadPreset(battle: CombatLabBattleConfig): void {
    const validation = validateBattleDraft(battle, catalog);
    if (validation.length > 0) {
      setImportErrors(validation);
      setNotice('Сценарий не загружен: данные каталога не прошли проверку.');
      return;
    }
    onChange(structuredClone(battle));
    setInspectedHex(null);
    setImportErrors([]);
    setNotice(`Сценарий «${battle.name}» загружен в черновик. Можно изменить его и начать бой.`);
  }

  return (
    <section className="battle-editor" aria-label="Редактор черновика боя">
      <header className="battle-editor-heading">
        <div>
          <h2>Черновик боя</h2>
          <p>Измените состав и карту перед запуском.</p>
        </div>
        {!managed && (
          <div className="battle-editor-files">
            <button
              type="button"
              disabled={disabled}
              onClick={() => downloadJson('warwrit-battle.json', value)}
            >
              Экспорт боя
            </button>
            <button type="button" disabled={disabled} onClick={() => battleInput.current?.click()}>
              Импорт боя
            </button>
            <a href="/dev/playground/maps">Карты: Map Editor</a>
            <input
              ref={battleInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => void importFile(event, 'battle')}
            />
          </div>
        )}
      </header>

      <PresetPicker
        catalog={catalog}
        presetId={presetId}
        disabled={disabled}
        onSelect={setPresetId}
        onLoad={loadPreset}
      />

      <details
        className="battle-editor-bestiary"
        aria-label="Иллюстрированный каталог существ редактора"
      >
        <summary>Каталог существ</summary>
        <p>
          Выберите существо и укажите свободную клетку противника. Записи редактора не открывают
          сведения компании.
        </p>
        <ul>
          {catalog.profiles
            .filter(({ kind }) => kind === 'creature')
            .map((profile) => {
              const art = creatureArt[profile.id as keyof typeof creatureArt];
              return (
                <li key={profile.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={
                      brush === 'place' && sideId === 'opponent' && profileId === profile.id
                    }
                    onClick={() =>
                      setTool({ brush: 'place', sideId: 'opponent', profileId: profile.id })
                    }
                  >
                    {art && <img src={art.url} alt="" loading="lazy" />}
                    <span>
                      <b>{profile.name}</b>
                      <small>
                        {catalogueRoles[profile.weaponId]} · {profile.maximumPools?.health ?? '—'}{' '}
                        здоровья · {profile.maximumPools?.armor ?? '—'} брони
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      </details>
      <div className="battle-editor-layout">
        <section className="battle-editor-board-panel" aria-label="Поле боя 15 на 11">
          <div className="battle-editor-board-title">
            <label>
              Карта
              <input
                value={value.map.name}
                maxLength={80}
                disabled={disabled}
                onChange={(event) => change({ map: { ...value.map, name: event.target.value } })}
              />
            </label>
            <span>15 × 11 · нажмите или ведите кистью</span>
            {managed && (
              <>
                <span>Колесо — масштаб · Alt + перетаскивание — панорама</span>
                <button onClick={() => setCamera(null)}>Всё поле</button>
              </>
            )}
          </div>
          <svg
            ref={board}
            className="battle-editor-board"
            viewBox={`${left + (camera?.x ?? 0)} ${top + (camera?.y ?? 0)} ${camera?.width ?? width} ${camera?.height ?? height}`}
            onPointerUp={() => {
              pan.current = null;
            }}
            onPointerCancel={() => {
              pan.current = null;
            }}
            role="group"
            aria-label="Поле для рисования и размещения бойцов"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
          >
            {sortedTiles.map((tile) => (
              <EditorCell
                key={hexKey(tile)}
                tile={tile}
                unit={unitsAt.get(hexKey(tile))}
                profile={catalog.profiles.find(
                  ({ id }) => id === unitsAt.get(hexKey(tile))?.profileId,
                )}
                exit={exitAt.get(hexKey(tile))}
                selected={inspectedHex?.q === tile.q && inspectedHex.r === tile.r}
                disabled={disabled}
                onCellKey={handleCellKey}
              />
            ))}
            {cellMarkers.map((marker, index) => {
              const [x, y] = center(marker);
              return (
                <polygon
                  key={`marker-${index}`}
                  className={`map-cell-marker${marker.error ? ' error' : ''}`}
                  points={corners}
                  transform={`translate(${x} ${y})`}
                >
                  <title>{marker.label}</title>
                </polygon>
              );
            })}
          </svg>
          {inspectedHex && (
            <p className="battle-editor-inspector" role="status">
              Выбрана клетка {inspectedHex.q}, {inspectedHex.r} · высота{' '}
              {
                value.map.tiles.find(
                  (tile) => tile.q === inspectedHex.q && tile.r === inspectedHex.r,
                )?.height
              }
            </p>
          )}
          <div className="battle-editor-legend" aria-label="Условные обозначения">
            <span>
              <i className="legend-plain" />
              Ровное поле
            </span>
            <span>
              <i className="legend-mud" />
              Грязь
            </span>
            <span>
              <i className="legend-fire" />
              Огонь
            </span>
            <span>
              <i className="legend-blocked" />
              Препятствие
            </span>
            <span>
              <i className="legend-height" />
              Высота 1 / 2
            </span>
            <span>
              <i className="legend-human" />
              Свои
            </span>
            <span>
              <i className="legend-opponent" />
              Противник
            </span>
          </div>
        </section>

        <aside className="battle-editor-controls">
          <fieldset disabled={disabled}>
            <legend>Кисть карты</legend>
            <div className="battle-editor-brushes">
              {(
                [
                  ['plain', 'Ровное поле'],
                  ['mud', 'Грязь'],
                  ['fire', 'Огонь'],
                  ['blocked', 'Препятствие'],
                  ['clear-blocked', 'Убрать препятствие'],
                  ['height-0', 'Высота 0'],
                  ['height-1', 'Высота 1'],
                  ['height-2', 'Высота 2'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={brush === id}
                  onClick={() => setBrush(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p>Кисти задают или снимают препятствие; рисование можно вести удержанием кнопки.</p>
          </fieldset>

          {exits && (
            <fieldset disabled={disabled}>
              <legend>Пути отхода</legend>
              {(['human', 'opponent'] as const).map((side) => (
                <label key={side}>
                  {side === 'human' ? 'Название левого выхода' : 'Название правого выхода'}
                  <input
                    key={exits[side].name}
                    defaultValue={exits[side].name}
                    maxLength={48}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur();
                    }}
                    onBlur={(event) => {
                      const name = event.currentTarget.value.trim();
                      event.currentTarget.value = name || exits[side].name;
                      if (!name) {
                        setNotice('Укажите название выхода.');
                      } else if (name !== exits[side].name) {
                        change({
                          map: {
                            ...value.map,
                            exits: { ...exits, [side]: { ...exits[side], name } },
                          },
                        });
                        setNotice('Название выхода изменено.');
                      }
                    }}
                  />
                </label>
              ))}
              <div className="battle-editor-brushes">
                {(
                  [
                    ['add-exit', 'Отметить выход'],
                    ['remove-exit', 'Снять отметку'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={brush === id}
                    onClick={() => setBrush(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p>
                Свои отходят через левый край, противник — через правый. Стрелки отмечают выходы.
              </p>
            </fieldset>
          )}

          <fieldset disabled={disabled}>
            <legend>Расстановка</legend>
            <label>
              Сторона
              <select
                value={sideId}
                onChange={(event) => setSideId(event.target.value as CombatLabCustomUnit['sideId'])}
              >
                <option value="human">Свои</option>
                <option value="opponent">Противник</option>
              </select>
            </label>
            <label>
              Боец из каталога
              <select value={profileId} onChange={(event) => setProfileId(event.target.value)}>
                {catalog.profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              aria-pressed={brush === 'place'}
              onClick={() => setBrush(brush === 'place' ? 'plain' : 'place')}
            >
              {brush === 'place' ? 'Выберите клетку для бойца…' : 'Режим размещения бойца'}
            </button>
            <p>
              {value.units.filter((unit) => unit.sideId === sideId).length} / 6 на выбранной
              стороне. Чтобы снять бойца с поля, нажмите «Убрать».
            </p>
            <ul className="battle-editor-unit-list">
              {value.units.map((unit) => {
                const profile = catalog.profiles.find(({ id }) => id === unit.profileId);
                return (
                  <li key={unit.id}>
                    <span>
                      <b>{unit.sideId === 'human' ? 'Свои' : 'Противник'}</b> ·{' '}
                      {profile?.name ?? unit.profileId} · {hexKey(unit.position)}
                    </span>
                    <SkillLoadout
                      unit={unit}
                      catalog={catalog}
                      onChange={(skillRanks) =>
                        change({
                          units: value.units.map((candidate) =>
                            candidate.id === unit.id ? { ...candidate, skillRanks } : candidate,
                          ),
                        })
                      }
                    />
                    <button
                      type="button"
                      aria-label={`Убрать ${profile?.name ?? unit.id}`}
                      onClick={() => change({ units: removeBattleUnit(value.units, unit.id) })}
                    >
                      Убрать
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        </aside>
      </div>

      <section className="battle-editor-meta" aria-label="Параметры и локальные черновики">
        <label>
          Название боя
          <input
            value={value.name}
            maxLength={80}
            disabled={disabled}
            onChange={(event) => change({ name: event.target.value })}
          />
        </label>
        <label>
          Seed
          <input
            type="number"
            min={0}
            max={4294967295}
            step={1}
            value={value.seed}
            disabled={disabled}
            onChange={(event) => change({ seed: Number(event.target.value) })}
          />
        </label>
        {!managed && (
          <>
            <button type="button" disabled={disabled} onClick={saveDraft}>
              Сохранить локально
            </button>
            <label>
              Мои черновики
              <select
                disabled={disabled || Object.keys(savedDrafts).length === 0}
                value={savedName}
                onChange={(event) => loadDraft(event.target.value)}
              >
                <option value="">Выберите сохранение</option>
                {Object.keys(savedDrafts)
                  .sort()
                  .map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
            <button
              type="button"
              disabled={disabled || !savedName}
              onClick={() => loadDraft(savedName)}
            >
              Загрузить черновик
            </button>
            <button type="button" disabled={disabled || !savedName} onClick={deleteDraft}>
              Удалить сохранение
            </button>
          </>
        )}
        <button type="button" disabled={disabled} onClick={clearMap}>
          Очистить карту
        </button>
        <button type="button" disabled={disabled} onClick={resetDefault}>
          Сбросить на сценарий мельницы
        </button>
      </section>
      {!managed && (
        <p className="battle-editor-local-note">
          Сохранения остаются в этом браузере и на этом устройстве; в кампанию они не попадают.
        </p>
      )}
      <EditorMessages errors={errors} importErrors={importErrors} notice={notice} />
    </section>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'неизвестная ошибка хранилища';
}
