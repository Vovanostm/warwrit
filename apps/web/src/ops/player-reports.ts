const apiBaseUrl = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const buildId = import.meta.env['VITE_BUILD_ID'] ?? 'dev';
const storageKey = 'warwrit:reported-errors:v1';
const maxErrorsPerSession = 10;

let currentScreen = 'start';
export function setReportedScreen(screen: string): void {
  currentScreen = screen;
}

/** A battle covers the whole shell and hides its header. */
function openScreen(): string {
  return document.querySelector('.encounter-panel--fullscreen') ? 'battle' : currentScreen;
}

function send(path: string, body: Readonly<Record<string, unknown>>): Promise<Response> {
  return fetch(`${apiBaseUrl}${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, screen: openScreen(), buildId }),
    // Reloading right after a failure must not cancel its report.
    keepalive: true,
  });
}

export type FeedbackResult = 'sent' | 'signed-out' | 'too-many' | 'failed';

export async function sendFeedback(text: string): Promise<FeedbackResult> {
  try {
    const { ok, status } = await send('/feedback', { text });
    if (ok) return 'sent';
    return status === 401 ? 'signed-out' : status === 429 ? 'too-many' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Session storage survives a reload, so a page that fails on every load reports once. */
function firstReport(key: string): boolean {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
    const reported = Array.isArray(stored) ? stored : [];
    if (reported.includes(key) || reported.length >= maxErrorsPerSession) return false;
    sessionStorage.setItem(storageKey, JSON.stringify([...reported, key]));
    return true;
  } catch {
    return false;
  }
}

export function reportClientError(kind: 'render' | 'error' | 'rejection', reason: unknown): void {
  // Leaving a screen cancels its requests; that is not a failure.
  if ((reason as { readonly name?: unknown } | null | undefined)?.name === 'AbortError') return;
  const message =
    (reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason)).slice(
      0,
      500,
    ) || 'Unknown error';
  // Browsers report this when a layout settles one frame later. Nothing is broken.
  if (message.includes('ResizeObserver loop')) return;
  const stack = reason instanceof Error ? reason.stack?.slice(0, 3000) : undefined;
  // One failure can reach both the error boundary and the window.
  if (!firstReport(message)) return;
  void send('/client-errors', { kind, message, ...(stack ? { stack } : {}) }).catch(() => {});
}

export function installClientErrorReports(): void {
  window.addEventListener('error', (event) => {
    // Browser extensions share the window. Their scripts have another origin.
    if (event.filename && !event.filename.startsWith(window.location.origin)) return;
    reportClientError('error', event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', (event) =>
    reportClientError('rejection', event.reason),
  );
}
