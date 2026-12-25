import { useEffect, useRef, useState } from 'react';
import type { CompanyHoldingsDto } from '@warwrit/protocol';

type HeldItem = CompanyHoldingsDto['items'][number];
const ROSTER_WAIT_MS = 5000;

/**
 * Sends ordinary equipment orders one after another and stops at the first refusal. The owner must
 * stay mounted: the departure panel disappears while the party's location refreshes.
 */
export function useOutfitParty(input: {
  /** The next thing somebody can put on from their own bag. */
  readonly next: { readonly characterId: string; readonly item: HeldItem } | undefined;
  readonly busy: boolean;
  readonly refusal: string | undefined;
  readonly onEquip: (characterId: string, item: HeldItem) => void;
}) {
  const { busy, refusal } = input;
  const [sent, setSent] = useState<readonly string[]>();
  const latest = useRef(input);
  latest.current = input;
  const nextId = input.next?.item.itemId;

  useEffect(() => {
    if (!sent || busy) return;
    const { next, onEquip } = latest.current;
    if (!next || (refusal && sent.length > 0)) {
      setSent(undefined);
      return;
    }
    if (sent.includes(next.item.itemId)) {
      // The order is confirmed a moment before the fresh roster arrives.
      const timer = setTimeout(() => setSent(undefined), ROSTER_WAIT_MS);
      return () => clearTimeout(timer);
    }
    setSent([...sent, next.item.itemId]);
    onEquip(next.characterId, next.item);
    return;
  }, [sent, busy, refusal, nextId]);

  return { running: sent !== undefined, start: () => setSent([]) };
}

export function OutfitPartyButton(props: {
  readonly outfit: ReturnType<typeof useOutfitParty>;
  /** One leftover item is as quick to put on from the fighter's card. */
  readonly offered: boolean;
  readonly busy: boolean;
  readonly refusal: string | undefined;
}) {
  const { outfit, busy, refusal } = props;
  if (!outfit.running && !props.offered) return null;
  return (
    <>
      <button
        type="button"
        className="quiet-action"
        disabled={busy || outfit.running}
        onClick={outfit.start}
      >
        {outfit.running ? 'Снаряжаем отряд…' : 'Надеть всё из сумок'}
      </button>
      {refusal && !busy && (
        <p className="travel-error" role="alert">
          {refusal}
        </p>
      )}
    </>
  );
}
