/**
 * Keep recent development timings during a long protected battle. React 19 emits
 * component details even without a recording, and Chrome keeps their cloned
 * payloads in the User Timing timeline until they are cleared.
 */
const componentMeasureLimit = 4_096;
const reactComponentNamePrefix = '\u200b';
const reactComponentTrack = 'Components ⚛';

function onReactComponentTrack(entry: PerformanceEntry): boolean {
  const detail = (entry as PerformanceMeasure).detail as
    { readonly devtools?: { readonly track?: unknown } } | null | undefined;
  return detail?.devtools?.track === reactComponentTrack;
}

export function retainRecentSandboxComponentTimings(): (() => void) | undefined {
  if (
    !import.meta.env.DEV ||
    typeof PerformanceObserver === 'undefined' ||
    !PerformanceObserver.supportedEntryTypes?.includes('measure') ||
    typeof globalThis.performance?.clearMeasures !== 'function'
  )
    return undefined;

  let componentMeasureCount = 0;
  const componentNames = new Map<string, { first: PerformanceEntry; latest: PerformanceEntry }>();
  const otherNames = new Set<string>();
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.name.startsWith(reactComponentNamePrefix) || otherNames.has(entry.name)) continue;
      const candidates = componentNames.get(entry.name);
      if (candidates) candidates.latest = entry;
      else componentNames.set(entry.name, { first: entry, latest: entry });
      componentMeasureCount++;
    }

    if (componentMeasureCount < componentMeasureLimit) return;
    // React owns this private name prefix. Check the component track on both
    // ends of each batch so unrelated entries are not treated as React timings.
    // Reading every detail would deserialize the large payloads we are releasing.
    for (const [name, { first, latest }] of componentNames) {
      if (onReactComponentTrack(first) && onReactComponentTrack(latest))
        performance.clearMeasures(name);
      else otherNames.add(name);
    }
    componentNames.clear();
    componentMeasureCount = 0;
  });
  // Deliver to live observers and DevTools normally, then trim stored history.
  observer.observe({ type: 'measure', buffered: true });
  return () => observer.disconnect();
}
