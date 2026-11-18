/** Fire-and-forget error report to the API. Sends only technical details: no user data, no query strings. */
const recent = new Map<string, number>();
const DEDUPE_MS = 30_000;

export interface ErrorReport {
  message: string;
  stack?: string;
  page: string;
}

/** The API address from the build settings, or undefined when none is configured. */
function apiBaseUrl(): string | undefined {
  const value: unknown = import.meta.env.VITE_API_URL;
  return typeof value === 'string' && value !== '' ? value : undefined;
}

export function buildReport(error: unknown, pathname: string): ErrorReport {
  const e = error instanceof Error ? error : new Error(String(error));
  return {
    message: e.message.slice(0, 500) || 'Unknown error',
    ...(e.stack ? { stack: e.stack.slice(0, 4000) } : {}),
    page: pathname.slice(0, 200),
  };
}

export async function reportError(
  error: unknown,
  pathname: string,
  fetcher: typeof fetch = fetch,
  baseUrl: string | undefined = apiBaseUrl(),
): Promise<boolean> {
  if (!baseUrl) return false;
  const report = buildReport(error, pathname);
  const key = `${report.page}|${report.message}`;
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < DEDUPE_MS) return false; // same error on the same page: report once
  recent.set(key, now);
  try {
    await fetcher(`${baseUrl}/api/errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
      keepalive: true,
    });
    return true;
  } catch {
    return false; // reporting must never cause another error
  }
}

export function resetReportDedupe(): void {
  recent.clear();
}
