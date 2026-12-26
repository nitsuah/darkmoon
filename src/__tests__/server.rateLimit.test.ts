import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "../../server/rateLimit.js";

describe("createRateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("blocks past the limit and resets after the window", () => {
    const limiter = createRateLimiter();
    expect(limiter.check("a", "chat", 2)).toBe(false);
    expect(limiter.check("a", "chat", 2)).toBe(false);
    expect(limiter.check("a", "chat", 2)).toBe(true);
    expect(limiter.check("b", "chat", 2)).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(limiter.check("a", "chat", 2)).toBe(false);
    limiter.stop();
  });

  it("forgets only the client that left", () => {
    const limiter = createRateLimiter();
    limiter.check("a", "move", 1);
    limiter.check("a", "chat", 1);
    limiter.check("ab", "move", 1);
    limiter.forget("a");
    expect(limiter.size()).toBe(1);
    limiter.stop();
  });

  it("drops stale entries on the cleanup timer and reports the count", () => {
    const onCleanup = vi.fn();
    const limiter = createRateLimiter({ onCleanup });
    limiter.check("a", "move", 1);
    vi.advanceTimersByTime(600000);
    expect(onCleanup).toHaveBeenCalledWith(1);
    expect(limiter.size()).toBe(0);
    limiter.stop();
  });
});
