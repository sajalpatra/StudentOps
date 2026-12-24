// A small fixed-window rate limiter kept in memory. It suits one server process:
// counts reset on restart and are not shared between several instances.

export type RateLimit = { limit: number; windowMs: number };

type Counter = { count: number; resetsAt: number };

const counters = new Map<string, Counter>();

// Stops random emails or IPs from growing the map without end.
const MAX_KEYS = 10_000;

function makeRoom(now: number) {
  for (const [key, counter] of counters) {
    if (counter.resetsAt <= now) counters.delete(key);
  }

  // A Map remembers insertion order, so the first key is the oldest one.
  const oldest = counters.keys().next().value;
  if (counters.size >= MAX_KEYS && oldest !== undefined) counters.delete(oldest);
}

/**
 * Counts one attempt for this key.
 * Returns 0 if it is allowed, otherwise the number of seconds to wait.
 */
export function hitRateLimit(
  key: string,
  { limit, windowMs }: RateLimit,
  now = Date.now(),
): number {
  let counter = counters.get(key);

  if (!counter || counter.resetsAt <= now) {
    if (counters.size >= MAX_KEYS) makeRoom(now);
    counter = { count: 0, resetsAt: now + windowMs };
    counters.set(key, counter);
  }

  if (counter.count >= limit) {
    return Math.ceil((counter.resetsAt - now) / 1000);
  }

  counter.count += 1;
  return 0;
}

/** Takes one attempt back, e.g. after a successful login from a shared IP. */
export function refundRateLimit(key: string): void {
  const counter = counters.get(key);
  if (counter && counter.count > 0) counter.count -= 1;
}

export function resetRateLimit(key: string): void {
  counters.delete(key);
}

/**
 * The caller's IP address. It is only trustworthy behind a proxy that sets
 * x-forwarded-for, so never use it as the only limit on something sensitive.
 */
export function clientIp(request: Request): string {
  // The last entry was added by the nearest proxy; earlier ones can be faked.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",");

  return forwarded?.at(-1)?.trim() || "unknown";
}
