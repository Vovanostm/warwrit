import { useState } from 'react';
import type { CompanySummaryDto } from '@warwrit/protocol';

import { itemTitle } from './format.js';
import { containerName, PendingTransfer } from './ItemTransferPanel.js';
import { useItemTransfer } from './use-item-transfer.js';
import './hostile-loot.css';

/** The company's own things that lie with the fallen or on the ground where it now stands. */
export function FallenGearPanel(props: {
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly onRefresh: () => void;
}) {
  const { company } = props;
  const state = useItemTransfer(props.accountId, company, props.onRefresh);
  const [destinations, setDestinations] = useState<Readonly<Record<string, string>>>({});
  const holdings = state.reading?.holdings;
  const containers = holdings?.transfer?.containers ?? [];
  const left = (holdings?.transfer?.items ?? []).flatMap((entry) => {
    const source = containers.find(({ containerId }) => containerId === entry.containerId);
    const item = holdings?.items.find(({ itemId }) => itemId === entry.itemId);
    return source?.canReceive === false && item ? [{ ...entry, source, item }] : [];
  });
  const targets = containers.filter(({ canReceive }) => canReceive !== false);
  if (company.runStatus !== 'ACTIVE' || (!left.length && !state.pending && !state.message))
    return null;
  /** With a single place to put things there is nothing to choose. */
  const destinationOf = (itemId: string) =>
    destinations[itemId] ?? (targets.length === 1 ? targets[0]!.containerId : '');

  return (
    <section className="hostile-loot" aria-label="Вещи ваших людей">
      <h3 className="panel-subtitle">Вещи ваших людей</h3>
      {left.length > 0 && (
        <p>Они остались на месте боя. Уйдёте без них — вернуться за ними не выйдет.</p>
      )}
      {state.pending ? (
        <PendingTransfer state={state} company={company} />
      ) : (
        <div className="hostile-loot-source">
          <ul>
            {left.map(({ item, itemId, quantity, containerId, source }) => {
              const title = itemTitle(item);
              const destination = destinationOf(itemId);
              return (
                <li key={itemId}>
                  <div>
                    <strong>{title}</strong>
                    <span className="state-note">
                      {' '}
                      · {containerName(source, company)}
                      {quantity > 1 && ` · ${quantity}`}
                    </span>
                  </div>
                  <label className="company-field">
                    <span>Куда забрать</span>
                    <select
                      aria-label={`Куда забрать: ${title}`}
                      disabled={state.busy || targets.length === 0}
                      value={destination}
                      onChange={(event) => {
                        const { value } = event.currentTarget;
                        setDestinations((current) => ({ ...current, [itemId]: value }));
                      }}
                    >
                      <option value="">Выберите контейнер</option>
                      {targets.map((target) => (
                        <option key={target.containerId} value={target.containerId}>
                          {containerName(target, company)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="gear-action"
                    disabled={
                      state.busy || !targets.some((target) => target.containerId === destination)
                    }
                    onClick={() =>
                      void state.transfer({
                        itemId,
                        quantity,
                        fromContainerId: containerId,
                        toContainerId: destination,
                      })
                    }
                  >
                    {state.busy ? 'Забираем…' : 'Забрать'}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {state.message && (
        <p role="status" className="state-note">
          {state.message}
        </p>
      )}
    </section>
  );
}
