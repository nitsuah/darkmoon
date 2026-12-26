const CLEANUP_INTERVAL_MS = 300000;

/**
 * In-memory rate limiting, counted per client and action inside a time window.
 * Entries 5 minutes past their reset time are dropped every 5 minutes.
 *
 * @param {{ onCleanup?: (removedEntries: number) => void }} [options]
 */
export function createRateLimiter({ onCleanup } = {}) {
  const trackers = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    let removed = 0;
    for (const [key, tracker] of trackers.entries()) {
      if (now > tracker.resetTime + CLEANUP_INTERVAL_MS) {
        trackers.delete(key);
        removed++;
      }
    }
    if (removed > 0) onCleanup?.(removed);
  }, CLEANUP_INTERVAL_MS);

  /** True when the client is over the limit and the action should be blocked. */
  const check = (clientId, action, limit, windowMs = 1000) => {
    const now = Date.now();
    const key = `${clientId}:${action}`;
    const tracker = trackers.get(key);

    if (!tracker || now > tracker.resetTime) {
      trackers.set(key, { count: 1, resetTime: now + windowMs });
      return false;
    }

    tracker.count++;
    return tracker.count > limit;
  };

  /** Drop every entry held for a client that left. */
  const forget = (clientId) => {
    for (const key of trackers.keys()) {
      if (key.startsWith(`${clientId}:`)) trackers.delete(key);
    }
  };

  const stop = () => clearInterval(cleanupTimer);

  return { check, forget, stop, size: () => trackers.size };
}
