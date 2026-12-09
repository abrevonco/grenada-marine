import { ProviderError } from "../domain/errors";

/**
 * JSON POST with timeout and uniform ProviderError mapping. Provider responses
 * are never forwarded to clients verbatim; only the code and a short message
 * are recorded.
 */
export async function postJson<T>(opts: {
  provider: string;
  model: string;
  url: string;
  body: unknown;
  headers?: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<T> {
  const signals = [AbortSignal.timeout(opts.timeoutMs)];
  if (opts.signal) signals.push(opts.signal);
  let res: Response;
  try {
    res = await fetch(opts.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...opts.headers },
      body: JSON.stringify(opts.body),
      signal: AbortSignal.any(signals),
    });
  } catch (err) {
    const e = err as Error;
    const timeout = e.name === "TimeoutError" || e.name === "AbortError";
    throw new ProviderError({
      provider: opts.provider,
      model: opts.model,
      code: timeout ? "timeout" : "unreachable",
      message: timeout
        ? `${opts.provider} did not respond within ${Math.round(opts.timeoutMs / 1000)}s.`
        : `Could not reach ${opts.provider} (${(e.cause as Error | undefined)?.message ?? e.message}).`,
      retryable: true,
    });
  }
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 300);
    try {
      const j = JSON.parse(text);
      detail = j?.error?.message ?? j?.error ?? j?.message ?? detail;
    } catch {
      /* not JSON */
    }
    throw new ProviderError({
      provider: opts.provider,
      model: opts.model,
      code: res.status === 429 ? "rate_limited" : res.status === 401 || res.status === 403 ? "auth" : `http_${res.status}`,
      message: `${opts.provider} returned ${res.status}: ${String(detail)}`,
      retryable: res.status === 429 || res.status >= 500,
    });
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ProviderError({ provider: opts.provider, model: opts.model, code: "bad_response", message: `${opts.provider} returned invalid JSON.` });
  }
}
