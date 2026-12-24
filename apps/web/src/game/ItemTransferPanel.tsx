import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { itemTitle } from './format.js';
import { useItemTransfer } from './use-item-transfer.js';
import { focusPanelTarget } from './panel-focus.js';
import './item-transfer.css';

type TransferState = ReturnType<typeof useItemTransfer>;
type TransferContainer = NonNullable<CompanyHoldingsDto['transfer']>['containers'][number];
type Selection = { itemId: string; destination: string; quantity: number; revision?: string };
const emptySelection = { itemId: '', destination: '', quantity: 1 };
export type ReviewTransfer = (itemId: string, recipientId: string) => void;

export function containerName(container: TransferContainer, company: CompanySummaryDto) {
  if (container.kind === 'GROUND_BUNDLE') return 'На земле';
  if (container.kind === 'CORPSE') return 'При погибшем';
  if (container.carrierCharacterId) {
    const carrier = company.characters.find(
      (person) => person.characterId === container.carrierCharacterId,
    );
    return `Сумка: ${carrier?.name ?? 'участник'}`;
  }
  return container.kind === 'PARTY_SUPPLY' ? 'Обоз отряда' : 'Местный контейнер';
}
function heldItemName(holdings: CompanyHoldingsDto | undefined, itemId: string) {
  const item = holdings?.items.find((entry) => entry.itemId === itemId);
  const name = item ? itemTitle(item) : '';
  return item?.slot === 'HEAD' || item?.slot === 'BODY'
    ? `${name} (${item.currentCondition}/${item.maximumCondition})`
    : name;
}

export function ItemTransferPanel(props: {
  readonly ref?: Ref<ReviewTransfer>;
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly onRefresh: () => void;
}) {
  const state = useItemTransfer(props.accountId, props.company, props.onRefresh);
  const panel = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<Selection>(emptySelection);
  const [unavailable, setUnavailable] = useState(false);
  useImperativeHandle(props.ref, () => (itemId, recipientId) => {
    const options = state.reading?.holdings.transfer;
    const bag = options?.containers.find(
      (c) => c.kind === 'CARRIED' && c.carrierCharacterId === recipientId && c.canReceive !== false,
    );
    const item = options?.items.find((entry) => entry.itemId === itemId);
    const ready =
      !state.pending &&
      !state.busy &&
      state.reading?.revision === props.company.revision &&
      item &&
      bag &&
      item.containerId !== bag.containerId;
    if (ready) state.clearMessage();
    setSelection(
      ready
        ? { itemId, destination: bag.containerId, quantity: 1, revision: props.company.revision }
        : emptySelection,
    );
    setUnavailable(!ready && !state.pending && !state.busy);
    requestAnimationFrame(() => focusPanelTarget(panel.current));
  });
  if (props.company.runStatus === 'GAME_OVER' && !state.pending)
    return state.message ? (
      <p className="state-note" role="status">
        {state.message}
      </p>
    ) : null;
  return (
    <section ref={panel} tabIndex={-1} className="item-transfer" aria-label="Передача вещей">
      <h3 className="panel-subtitle">Передать вещи</h3>
      {unavailable && !state.pending && (
        <p role="status" className="state-note">
          Не удалось выбрать оружие и сумку. Сверьте список вещей.
        </p>
      )}
      {state.pending ? (
        <PendingTransfer state={state} company={props.company} />
      ) : (
        <TransferForm
          state={state}
          company={props.company}
          selection={
            selection.revision !== undefined && selection.revision !== state.reading?.revision
              ? emptySelection
              : selection
          }
          onSelection={(next) => {
            state.clearMessage();
            setUnavailable(false);
            setSelection(next);
          }}
        />
      )}
      {state.message && (
        <p role="status" className="state-note">
          {state.message}
        </p>
      )}
      <button className="quiet-action" disabled={state.busy} onClick={() => void state.refresh()}>
        Обновить список
      </button>
    </section>
  );
}

export function PendingTransfer({
  state,
  company,
}: {
  state: TransferState;
  company: CompanySummaryDto;
}) {
  const pending = state.pending!;
  const holdings = state.reading?.holdings;
  const describeContainer = (id: string) => {
    const container = holdings?.transfer?.containers.find((entry) => entry.containerId === id);
    return container ? containerName(container, company) : 'прежний контейнер';
  };
  return (
    <div className="item-transfer-pending" role="status">
      <p>
        Передача {pending.payload.quantity} × {heldItemName(holdings, pending.payload.itemId)}:{' '}
        {describeContainer(pending.payload.fromContainerId)} →{' '}
        {describeContainer(pending.payload.toContainerId)} ещё не подтверждена. Сначала повторите
        тот же приказ.
      </p>
      <button
        className="action"
        disabled={state.busy || !state.reading}
        onClick={() => void state.transfer()}
      >
        Повторить эту же передачу
      </button>
    </div>
  );
}

function TransferForm({
  state,
  company,
  selection,
  onSelection,
}: {
  state: TransferState;
  company: CompanySummaryDto;
  selection: Selection;
  onSelection: (selection: Selection) => void;
}) {
  const holdings = state.reading?.holdings;
  const options = holdings?.transfer;
  if (!options || options.items.length === 0)
    return (
      <p className="state-note">
        {state.reading ? 'Здесь нет вещей для передачи или подбора.' : 'Обновляем список вещей…'}
      </p>
    );
  const item = options.items.find((entry) => entry.itemId === selection.itemId);
  const source = options.containers.find((entry) => entry.containerId === item?.containerId);
  const weapon =
    item &&
    holdings.items.find((entry) => entry.itemId === item.itemId && entry.slot === 'MAIN_HAND');
  const donor =
    weapon?.equippedBy &&
    company.characters.find((member) => member.characterId === weapon.equippedBy);
  const recovering = source?.canReceive === false;
  const actionLabel = recovering ? 'Забрать' : 'Передать';
  const busyLabel = recovering ? 'Забираем…' : 'Передаём…';
  const targets = options.containers.filter(
    (entry) => entry.canReceive !== false && entry.containerId !== item?.containerId,
  );
  const canTransfer = Boolean(
    item &&
    targets.some((entry) => entry.containerId === selection.destination) &&
    Number.isSafeInteger(selection.quantity) &&
    selection.quantity > 0 &&
    selection.quantity <= item.quantity,
  );
  function submit() {
    if (!item) return;
    void state.transfer({
      itemId: item.itemId,
      quantity: selection.quantity,
      fromContainerId: item.containerId,
      toContainerId: selection.destination,
    });
  }
  return (
    <div className="item-transfer-fields">
      <label className="company-field">
        <span>Вещь</span>
        <select
          aria-label="Вещь для передачи"
          value={selection.itemId}
          disabled={state.busy}
          onChange={(event) =>
            onSelection({ itemId: event.target.value, quantity: 1, destination: '' })
          }
        >
          <option value="">Выберите вещь</option>
          {options.items.map((entry) => (
            <option key={entry.itemId} value={entry.itemId}>
              {heldItemName(holdings, entry.itemId)} ·{' '}
              {containerName(
                options.containers.find(
                  (container) => container.containerId === entry.containerId,
                )!,
                company,
              )}{' '}
              · {entry.quantity}
            </option>
          ))}
        </select>
      </label>
      <label className="company-field">
        <span>Количество</span>
        <input
          aria-label="Количество для передачи"
          type="number"
          min={1}
          max={item?.quantity ?? 1}
          value={selection.quantity}
          disabled={state.busy || !item}
          onChange={(event) => onSelection({ ...selection, quantity: Number(event.target.value) })}
        />
      </label>
      <label className="company-field">
        <span>Куда</span>
        <select
          aria-label="Контейнер назначения"
          value={selection.destination}
          disabled={state.busy || !item}
          onChange={(event) => onSelection({ ...selection, destination: event.target.value })}
        >
          <option value="">Выберите контейнер</option>
          {targets.map((entry) => (
            <option key={entry.containerId} value={entry.containerId}>
              {containerName(entry, company)}
            </option>
          ))}
        </select>
      </label>
      {donor && (
        <p className="person-warning">
          {donor.name} останется без оружия. Взять другое можно в поселении.
        </p>
      )}
      <button
        className="action"
        disabled={state.busy || !canTransfer || company.runStatus !== 'ACTIVE'}
        onClick={submit}
      >
        {state.busy ? busyLabel : actionLabel}
      </button>
    </div>
  );
}
