/*
 * Fixed-window rate limiter kept in server memory. Enough to stop one
 * visitor hammering the assistant from a single server process; a
 * multi-instance deployment needs a shared store (sub-project 3).
 */

type Window = { start: number; count: number };

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const windows = new Map<string, Window>();
  return function allow(key: string): boolean {
    const now = Date.now();
    const current = windows.get(key);
    if (!current || now - current.start >= windowMs) {
      if (windows.size > 10_000) windows.clear();
      windows.set(key, { start: now, count: 1 });
      return true;
    }
    current.count++;
    return current.count <= limit;
  };
}
