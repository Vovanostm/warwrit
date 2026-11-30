import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindPaintedMapInput } from './painted-map-input.js';

describe('painted map right-click input', () => {
  let unbind: (() => void) | undefined;

  afterEach(() => {
    unbind?.();
    unbind = undefined;
  });

  function setup() {
    const map = new EventTarget() as SVGSVGElement;
    const label = new EventTarget() as unknown as Element;
    const outside = new EventTarget() as unknown as Element;
    const view = new EventTarget() as Window;
    const hit = vi.fn<(x: number, y: number) => Element | null>(() => label);
    const document = { defaultView: view, elementFromPoint: hit } as unknown as Document;
    Object.defineProperty(map, 'ownerDocument', { value: document });
    Object.defineProperty(map, 'contains', {
      value: (target: Node) =>
        target === (map as unknown as Node) || target === (label as unknown as Node),
    });
    const onIntent = vi.fn();
    const input = bindPaintedMapInput(map, onIntent);
    unbind = input.destroy;
    const pointer = (
      target: EventTarget,
      type: string,
      pointerId: number,
      x: number,
      y: number,
      button = 2,
    ) => {
      const event = new Event(type, { cancelable: true });
      Object.defineProperties(event, {
        pointerId: { value: pointerId },
        button: { value: button },
        clientX: { value: x },
        clientY: { value: y },
      });
      target.dispatchEvent(event);
    };
    return { map, label, outside, view, onIntent, hit, pointer };
  }

  it('sends one intent for a paired right click within the five-pixel threshold', () => {
    const { map, label, onIntent, pointer } = setup();
    pointer(map, 'pointerdown', 7, 20, 30);
    pointer(map.ownerDocument.defaultView!, 'pointerup', 7, 23, 34);

    expect(onIntent).toHaveBeenCalledOnce();
    expect(onIntent).toHaveBeenCalledWith({ clientX: 23, clientY: 34, target: label });
  });

  it('suppresses a standalone context menu without sending movement', () => {
    const { map, onIntent } = setup();
    const menu = new Event('contextmenu', { cancelable: true });
    map.dispatchEvent(menu);

    expect(menu.defaultPrevented).toBe(true);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('sends nothing after a pan-sized movement or a release outside the map', () => {
    const { map, outside, onIntent, hit, pointer } = setup();
    const view = map.ownerDocument.defaultView!;
    pointer(map, 'pointerdown', 1, 10, 10);
    pointer(view, 'pointermove', 1, 16, 10);
    pointer(view, 'pointerup', 1, 16, 10);
    expect(onIntent).not.toHaveBeenCalled();

    hit.mockReturnValue(outside);
    pointer(map, 'pointerdown', 2, 20, 20);
    pointer(view, 'pointerup', 2, 20, 20);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('clears a gesture after pointer cancel, blur, lost capture, or a mismatched pointer', () => {
    const { map, onIntent, pointer } = setup();
    const view = map.ownerDocument.defaultView!;

    pointer(map, 'pointerdown', 1, 10, 10);
    pointer(view, 'pointercancel', 1, 10, 10);
    pointer(view, 'pointerup', 1, 10, 10);

    pointer(map, 'pointerdown', 2, 20, 20);
    view.dispatchEvent(new Event('blur'));
    pointer(view, 'pointerup', 2, 20, 20);

    pointer(map, 'pointerdown', 3, 30, 30);
    pointer(map, 'lostpointercapture', 3, 30, 30);
    pointer(view, 'pointerup', 3, 30, 30);

    pointer(map, 'pointerdown', 4, 40, 40);
    pointer(view, 'pointerup', 5, 40, 40);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('ignores left-button presses', () => {
    const { map, onIntent, pointer } = setup();
    const view = map.ownerDocument.defaultView!;
    pointer(map, 'pointerdown', 1, 10, 10, 0);
    pointer(view, 'pointerup', 1, 10, 10, 0);
    expect(onIntent).not.toHaveBeenCalled();
  });
});
