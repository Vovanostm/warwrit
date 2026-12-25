export function focusPanelTarget(target: HTMLElement | null) {
  if (!target || target.closest('[hidden]')) return;
  // Keep the map and clocks in view when the sidebar scrolls independently.
  const side = target.closest('.game-side');
  const independent = side && side.scrollHeight > side.clientHeight;
  const shell = independent && side.closest('.game-shell');
  if (shell && shell.getBoundingClientRect().top < 0) shell.scrollIntoView({ block: 'start' });
  const options = independent ? { container: 'nearest' } : {};
  target.scrollIntoView({ block: 'start', ...options });
  target.focus({ preventScroll: true });
}
