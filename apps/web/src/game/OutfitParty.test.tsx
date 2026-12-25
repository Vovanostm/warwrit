// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { CompanyHoldingsDto } from '@warwrit/protocol';
import { afterEach, expect, it, vi } from 'vitest';
import { OutfitPartyButton, useOutfitParty } from './OutfitParty.js';

type Item = CompanyHoldingsDto['items'][number];
const item = (itemId: string, owner: string, slot: Item['slot']) =>
  ({
    itemId,
    definitionId: itemId,
    quantity: 1,
    currentCondition: 40,
    maximumCondition: 40,
    carrierCharacterId: owner,
    equippedBy: null,
    slot,
  }) as Item;
/** Mirrors the departure panel: the first unworn thing in the list comes next. */
const nextOf = (items: readonly Item[]) => {
  const item = items.find((row) => row.equippedBy === null);
  return item && { characterId: item.carrierCharacterId!, item };
};

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = undefined;
  vi.unstubAllGlobals();
});

/** Stands in for the server: it applies an order, then hands back fresh holdings. */
async function mount(start: Item[], refuse?: string) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const orders: string[] = [];
  function Harness() {
    const [items, setItems] = useState(start);
    const [busy, setBusy] = useState(false);
    const [refused, setRefused] = useState(false);
    const next = nextOf(items);
    const refusal = refused ? 'Снаряжение не изменилось.' : undefined;
    const onEquip = (characterId: string, sent: Item) => {
      orders.push(`${characterId}:${sent.itemId}`);
      setBusy(true);
      setTimeout(() => {
        setRefused(sent.itemId === refuse);
        setBusy(false);
        if (sent.itemId === refuse) return;
        // The order is confirmed a moment before the fresh roster arrives.
        setTimeout(() => {
          setItems((all) =>
            all.map((row) =>
              row.itemId === sent.itemId ? { ...row, equippedBy: characterId } : row,
            ),
          );
        }, 0);
      }, 0);
    };
    const outfit = useOutfitParty({ next, busy, refusal, onEquip });
    // The departure panel disappears while the party's location refreshes.
    if (busy) return null;
    return (
      <OutfitPartyButton
        outfit={outfit}
        offered={next !== undefined}
        busy={busy}
        refusal={refusal}
      />
    );
  }
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root?.render(<Harness />));
  await act(async () => host!.querySelector('button')!.click());
  for (let turn = 0; turn < 24; turn++)
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  return orders;
}

const kit = [
  item('sword', 'rell', 'MAIN_HAND'),
  item('shield', 'rell', 'OFF_HAND'),
  item('coat', 'rell', 'BODY'),
  item('spear', 'mora', 'MAIN_HAND'),
];

it('equips the whole party with one click', async () => {
  const orders = await mount(kit);
  expect(orders).toEqual(['rell:sword', 'rell:shield', 'rell:coat', 'mora:spear']);
  expect(host?.textContent).toBe('');
});

it('stops at the first refusal and lets the player try again', async () => {
  const orders = await mount(kit, 'shield');
  expect(orders).toEqual(['rell:sword', 'rell:shield']);
  expect(host?.querySelector('button')?.disabled).toBe(false);
  expect(host?.querySelector('[role="alert"]')?.textContent).toBe('Снаряжение не изменилось.');
});
