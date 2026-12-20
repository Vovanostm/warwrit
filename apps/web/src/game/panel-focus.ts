export function focusPanelTarget(target: HTMLElement | null) {
  if (!target || target.closest('[hidden]')) return;
  // Keep the map and clocks in view when the sidebar scrolls independently.
  const side = target.closest('.game-side');
  const options = side && side.scrollHeight > side.clientHeight ? { container: 'nearest' } : {};
  target.scrollIntoView({ block: 'start', ...options });
  target.focus({ preventScroll: true });
}
