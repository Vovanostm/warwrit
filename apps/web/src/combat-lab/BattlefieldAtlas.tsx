import { useMemo, useState } from 'react';
import type { CombatLabBattleConfig, CombatLabFieldRecipe, CombatLabHex } from '@warwrit/protocol';
import { downloadFile, downloadMapJson, FieldPicture } from './FieldPicture.js';
import { fieldObjectNames, retreatPathColors } from './battlefield-art.js';
import { planRetreatRoutes, retreatSides, type FieldDeployment } from './field-retreat.js';
import { fieldExits, isNewLocation, sitePlans } from './field-sites.js';
import {
  fieldLibrary,
  fieldLocations,
  fieldReliefs,
  fieldTitle,
  generateBattlefield,
} from './generate-battlefield.js';
import './battlefield-atlas.css';

type FieldMap = CombatLabBattleConfig['map'];
type Recipe = CombatLabFieldRecipe;
type Props = {
  readonly map: FieldMap;
  readonly reserved: readonly CombatLabHex[];
  readonly units: readonly FieldDeployment[];
  readonly disabled: boolean;
  readonly onApply: (map: FieldMap) => void;
};

const pageSize = 6;
const folio = (seed: number) => String(seed).padStart(3, '0');
const makeMap = ({ seed, location, relief }: Recipe, reserved: readonly CombatLabHex[]) =>
  generateBattlefield(seed, reserved, location, relief);
const selectionKey = ({ location, relief, seed }: Recipe) => `${location}/${relief}/${seed}`;
const searchText = (value: string) => value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
const catalogue = fieldLibrary.map((recipe) => {
  const { human, opponent } = fieldExits(recipe.location);
  return {
    recipe,
    key: selectionKey(recipe),
    search: searchText(
      `${folio(recipe.seed)} ${fieldTitle(recipe)} ${fieldLocations[recipe.location]} ${fieldReliefs[recipe.relief]} ${human.name} ${opponent.name}`,
    ),
  };
});

export function BattlefieldAtlas(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <details className="battlefield-atlas" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Атлас полей · {catalogue.length} карт</summary>
      {open && <AtlasPicker {...props} />}
    </details>
  );
}

function AtlasPicker({ map, reserved, units, disabled, onApply }: Props) {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState<Recipe['location'] | ''>('');
  const [relief, setRelief] = useState<Recipe['relief'] | ''>('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Recipe>(map.recipe ?? fieldLibrary[0]!);
  const [generator, setGenerator] = useState<Recipe>(selected);
  const [seed, setSeed] = useState(String(selected.seed));
  const [seedError, setSeedError] = useState('');
  const [notice, setNotice] = useState('');
  const [packing, setPacking] = useState(false);
  const [packError, setPackError] = useState('');
  const [cells, setCells] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const [showDraft, setShowDraft] = useState(false);
  const matching = useMemo(() => {
    const words = searchText(query).trim().split(/\s+/);
    return catalogue.filter(
      ({ recipe, search }) =>
        (!location || recipe.location === location) &&
        (!relief || recipe.relief === relief) &&
        words.every((word) => search.includes(word)),
    );
  }, [location, query, relief]);
  const pages = Math.ceil(matching.length / pageSize);
  const visible = useMemo(
    () =>
      matching
        .slice(page * pageSize, (page + 1) * pageSize)
        .map((item) => ({ ...item, map: makeMap(item.recipe, reserved) })),
    [matching, page, reserved],
  );
  const candidate = useMemo(() => makeMap(selected, reserved), [selected, reserved]);
  const previewMap = showDraft ? map : candidate;
  const routes = useMemo(
    () =>
      showRoutes && previewMap.exits
        ? planRetreatRoutes(previewMap.tiles, previewMap.exits, units)
        : undefined,
    [showRoutes, previewMap, units],
  );
  const selectedKey = selectionKey(selected);
  const objects = [
    ...new Set(
      previewMap.tiles.flatMap(({ object }) => (object ? [fieldObjectNames[object]] : [])),
    ),
  ];

  function choose(recipe: Recipe) {
    setSelected(recipe);
    setShowDraft(false);
    setGenerator(recipe);
    setSeed(String(recipe.seed));
    setSeedError('');
    setNotice('');
  }

  function generate() {
    const number = Number(seed);
    if (!/^\d+$/.test(seed.trim()) || !Number.isSafeInteger(number) || number > 0xffff_ffff) {
      setSeedError('Введите целое число от 0 до 4294967295.');
      return;
    }
    choose({ ...generator, seed: number });
  }

  async function exportSelection() {
    setPacking(true);
    setPackError('');
    try {
      const { strToU8, zipSync } = await import('fflate');
      const files = Object.fromEntries(
        matching.map(({ recipe }) => [
          folio(recipe.seed) + '.json',
          strToU8(JSON.stringify({ version: 1, ...makeMap(recipe, reserved) })),
        ]),
      );
      const data = zipSync(files, { level: 1 });
      downloadFile(
        new Blob([new Uint8Array(data)], { type: 'application/zip' }),
        `warwrit-maps-${matching.length}.zip`,
      );
    } catch {
      setPackError('Архив не собрался. Попробуйте ещё раз.');
    } finally {
      setPacking(false);
    }
  }

  return (
    <div className="battlefield-atlas-layout">
      <div>
        <div className="battlefield-atlas-tools">
          <label>
            Поиск карты
            <input
              type="search"
              placeholder="Название, номер или выход"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
              }}
            />
          </label>
          <label>
            Место
            <select
              value={location}
              onChange={(event) => {
                setLocation(event.target.value as typeof location);
                setPage(0);
              }}
            >
              <option value="">Все места</option>
              {Object.entries(fieldLocations).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Рельеф
            <select
              value={relief}
              onChange={(event) => {
                setRelief(event.target.value as typeof relief);
                setPage(0);
              }}
            >
              <option value="">Любой рельеф</option>
              {Object.entries(fieldReliefs).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <details className="battlefield-atlas-generator">
          <summary>Создать поле</summary>
          <div className="battlefield-atlas-tools">
            <label>
              Место нового поля
              <select
                value={generator.location}
                onChange={(event) =>
                  setGenerator({ ...generator, location: event.target.value as Recipe['location'] })
                }
              >
                {Object.entries(fieldLocations).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Рельеф нового поля
              <select
                value={generator.relief}
                onChange={(event) =>
                  setGenerator({ ...generator, relief: event.target.value as Recipe['relief'] })
                }
              >
                {Object.entries(fieldReliefs).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Зерно генерации
              <input
                inputMode="numeric"
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
              />
            </label>
            <button type="button" onClick={generate}>
              Показать новое поле
            </button>
          </div>
          {seedError && <p role="alert">{seedError}</p>}
        </details>
        <div className="battlefield-atlas-cards">
          {visible.map(({ recipe, key, map }) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === selectedKey}
              onClick={() => choose(recipe)}
            >
              <FieldPicture map={map} thumbnail />
              <strong>{fieldTitle(recipe)}</strong>
              <span>
                {fieldLocations[recipe.location]} · № {folio(recipe.seed)}
              </span>
            </button>
          ))}
        </div>
        {!matching.length && <p>По этим условиям карт нет.</p>}
        <div className="battlefield-atlas-tools">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Назад
          </button>
          <span aria-live="polite">
            {pages > 0 ? `${page + 1} / ${pages} · ` : ''}Карт: {matching.length}
          </span>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
            Далее
          </button>
          <button
            type="button"
            disabled={packing || !matching.length}
            onClick={() => void exportSelection()}
          >
            {packing ? 'Собираем архив…' : 'Скачать подборку ZIP'}
          </button>
        </div>
        {packError && <p role="alert">{packError}</p>}
      </div>
      <section className="battlefield-atlas-preview" aria-label="Предпросмотр поля">
        <h3>{showDraft ? previewMap.name : fieldTitle(selected)}</h3>
        {showDraft ? (
          <p>Текущий черновик</p>
        ) : (
          <p>
            {fieldLocations[selected.location]} · {fieldReliefs[selected.relief]} · №{' '}
            {folio(selected.seed)}
          </p>
        )}
        {previewMap.exits && (
          <dl className="battlefield-atlas-exits">
            {retreatSides.map((side) => {
              const route = routes?.[side];
              const count = route ? route.paths.length + route.unreachable.length : 0;
              return (
                <div key={side}>
                  <dt style={{ color: retreatPathColors[side] }}>
                    {side === 'human' ? 'Ваш выход' : 'Выход противника'}
                  </dt>
                  <dd>
                    {previewMap.exits![side].name}
                    {route && (
                      <small>
                        {count
                          ? `Путь есть у ${route.paths.length} из ${count}`
                          : 'Бойцы не расставлены'}
                        {route.unreachable.length > 0 &&
                          ` · нет пути из ${route.unreachable.length === 1 ? 'клетки' : 'клеток'} ${route.unreachable.map(({ q, r }) => `${q},${r}`).join(' · ')}`}
                      </small>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
        <FieldPicture
          map={previewMap}
          cells={cells}
          routes={routes}
          controls={
            <>
              <button type="button" aria-pressed={cells} onClick={() => setCells(!cells)}>
                Высоты и клетки
              </button>
              {previewMap.exits && (
                <button
                  type="button"
                  aria-pressed={showRoutes}
                  onClick={() => setShowRoutes(!showRoutes)}
                >
                  Пути к выходам
                </button>
              )}
              <button type="button" onClick={() => downloadMapJson(previewMap)}>
                Скачать JSON
              </button>
            </>
          }
        />
        {routes && (
          <p>
            Кратчайшие пути по клеткам в обход огня и препятствий. Крест отмечает бойца без выхода.
            Грязь и подъёмы требуют больше очков действия, а бойцы могут перекрыть путь.
          </p>
        )}
        {!showDraft && isNewLocation(selected.location) && (
          <p>{sitePlans[selected.location].route}</p>
        )}
        {objects.length > 0 && <p>Препятствия: {objects.join(', ')}</p>}
        <div className="battlefield-atlas-tools">
          <button type="button" onClick={() => setShowDraft(!showDraft)}>
            {showDraft ? 'К выбранной карте' : 'Показать черновик'}
          </button>
        </div>
        {!showDraft && <p>В черновике: {map.name}</p>}
        {!showDraft && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onApply(candidate);
              setNotice(`Поле «${candidate.name}» применено к черновику.`);
            }}
          >
            Применить к черновику
          </button>
        )}
        <p role="status">{notice}</p>
      </section>
    </div>
  );
}
