import { useCallback, useEffect, useState } from 'react';
import type { CompanyFieldGuideResponseDto } from '@warwrit/protocol';
import { creatureArt } from '../combat-lab/creature-art.js';
import './company-field-guide.css';

const api = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');

type Reading =
  | { readonly scope: string; readonly status: 'loading' }
  | { readonly scope: string; readonly status: 'error' }
  | {
      readonly scope: string;
      readonly status: 'ready';
      readonly data: CompanyFieldGuideResponseDto;
    };

const species = {
  wolf: {
    title: 'Волк',
    art: creatureArt.B001,
    profile: 'B001',
    note: 'Прежде чем гнаться за одним волком, проверьте, кто ещё успеет подойти сбоку.',
  },
  boar: {
    title: 'Вепрь',
    art: creatureArt.B003,
    profile: 'B003',
    note: 'Не давайте вепрю разбежаться. Кто стоит вплотную, того он с места не собьёт.',
  },
  'grave-beast': {
    title: 'Могильный зверь',
    art: creatureArt.B017,
    profile: 'B017',
    note: 'Павшего закройте собой. Пока на его клетке стоит боец, зверь к телу не подойдёт.',
  },
  bear: {
    title: 'Медведь',
    art: creatureArt.B002,
    profile: 'B002',
    note: 'Медведь поднялся на дыбы, значит следующий удар будет тяжёлым. Уйдите из-под него.',
  },
  bones: {
    title: 'Костяной сторож',
    art: creatureArt.B019,
    profile: 'B019',
    note: 'Лучника против костей лучше оставить дома. Тяжёлый клинок ломает их быстрее всего.',
  },
  'mill-beast': {
    title: 'Мельничная тварь',
    art: creatureArt.B053,
    profile: 'B053',
    note: 'При замахе следите, на кого нацелилась тварь. До удара у отряда есть ход.',
  },
} as const;

export function CompanyFieldGuide(props: {
  readonly accountId: string;
  readonly companyId: string;
}) {
  const scope = `${props.accountId}:${props.companyId}`;
  const [reading, setReading] = useState<Reading>({ scope, status: 'loading' });
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setReading({ scope, status: 'loading' });
    void fetch(`${api}/company/field-guide`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Field guide unavailable');
        return (await response.json()) as CompanyFieldGuideResponseDto;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (
          data.companyId !== props.companyId ||
          !Array.isArray(data.entries) ||
          !data.entries.every(
            (entry) =>
              entry &&
              Object.hasOwn(species, entry.speciesId) &&
              Number.isSafeInteger(entry.encounterCount) &&
              entry.encounterCount > 0,
          )
        )
          throw new Error('Invalid field guide');
        setReading({ scope, status: 'ready', data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setReading({ scope, status: 'error' });
      });
    return () => controller.abort();
  }, [scope, props.companyId, refreshKey]);

  const current = reading.scope === scope ? reading : undefined;
  return (
    <section className="company-field-guide" aria-labelledby="company-field-guide-title">
      <div className="company-guide-heading">
        <h3 id="company-field-guide-title">Полевой справочник</h3>
        {current?.status === 'ready' && (
          <button type="button" className="action action-quiet" onClick={refresh}>
            Обновить
          </button>
        )}
      </div>
      {(!current || current.status === 'loading') && <p role="status">Сверяем записи…</p>}
      {current?.status === 'error' && (
        <div role="alert">
          <p>Не удалось открыть справочник.</p>
          <button type="button" className="action" onClick={refresh}>
            Повторить
          </button>
        </div>
      )}
      {current?.status === 'ready' && current.data.entries.length === 0 && (
        <p>Пока нет записей о встречах. Сведения появятся после участия в охоте.</p>
      )}
      {current?.status === 'ready' && current.data.entries.length > 0 && (
        <ul className="company-field-guide-list">
          {current.data.entries.map((entry) => {
            const item = species[entry.speciesId];
            return (
              <li key={entry.speciesId}>
                <img
                  src={item.art.url}
                  alt=""
                  aria-hidden="true"
                  data-creature-profile={item.profile}
                />
                <div>
                  <strong>{item.title}</strong>
                  <small>Встреч на охоте: {entry.encounterCount}</small>
                  <p>{item.note}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
