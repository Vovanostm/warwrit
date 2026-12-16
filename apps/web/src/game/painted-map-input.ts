export interface PaintedMapPointerTarget {
  readonly clientX: number;
  readonly clientY: number;
  readonly target: Element;
}

/** Sends one map intent for a paired, stationary right-button gesture. */
export function bindPaintedMapInput(
  map: SVGSVGElement,
  onIntent: (pointer: PaintedMapPointerTarget) => void,
) {
  const view = map.ownerDocument.defaultView;
  if (!view) return { destroy() {} };
  let press: {
    readonly pointerId: number;
    readonly clientX: number;
    readonly clientY: number;
    moved: boolean;
  } | null = null;

  const clear = () => {
    press = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 2 || !event.target || !map.contains(event.target as Node)) return;
    press = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      moved: false,
    };
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!press || press.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 5)
      press.moved = true;
  };
  const onPointerUp = (event: PointerEvent) => {
    const started = press;
    press = null;
    if (
      !started ||
      started.pointerId !== event.pointerId ||
      event.button !== 2 ||
      started.moved ||
      Math.hypot(event.clientX - started.clientX, event.clientY - started.clientY) > 5
    )
      return;

    const target = map.ownerDocument.elementFromPoint?.(event.clientX, event.clientY);
    if (target && map.contains(target))
      onIntent({ clientX: event.clientX, clientY: event.clientY, target });
  };
  const onPointerCancel = (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) clear();
  };
  const onLostPointerCapture = (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) clear();
  };
  const onContextMenu = (event: MouseEvent) => event.preventDefault();

  map.addEventListener('pointerdown', onPointerDown);
  map.addEventListener('lostpointercapture', onLostPointerCapture);
  map.addEventListener('contextmenu', onContextMenu);
  view.addEventListener('pointermove', onPointerMove);
  view.addEventListener('pointerup', onPointerUp);
  view.addEventListener('pointercancel', onPointerCancel);
  view.addEventListener('blur', clear);

  return {
    destroy() {
      clear();
      map.removeEventListener('pointerdown', onPointerDown);
      map.removeEventListener('lostpointercapture', onLostPointerCapture);
      map.removeEventListener('contextmenu', onContextMenu);
      view.removeEventListener('pointermove', onPointerMove);
      view.removeEventListener('pointerup', onPointerUp);
      view.removeEventListener('pointercancel', onPointerCancel);
      view.removeEventListener('blur', clear);
    },
  };
}
