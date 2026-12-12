import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import {
  useBotCombat,
  TAG_RETRY_INTERVAL_MS,
  FIRE_RETRY_INTERVAL_MS,
  type BotCombatProps,
} from "../components/characters/useBotCombat";

const config = { label: "TestBot", sprintDuration: 100, sprintCooldown: 300 };

function setup(overrides: Partial<BotCombatProps> = {}) {
  const onTagTarget = vi.fn();
  const onFireAtTarget = vi.fn();
  const initialProps: BotCombatProps = {
    config,
    onTagTarget,
    onFireAtTarget,
    ...overrides,
  };
  const hook = renderHook((props: BotCombatProps) => useBotCombat(props), {
    initialProps,
  });
  return { ...hook, onTagTarget, onFireAtTarget };
}

describe("useBotCombat", () => {
  it("attemptTag retries only after TAG_RETRY_INTERVAL_MS", () => {
    const { result, onTagTarget } = setup();
    result.current.attemptTag(1000, 1.5);
    result.current.attemptTag(1000 + TAG_RETRY_INTERVAL_MS, 1.5);
    expect(onTagTarget).toHaveBeenCalledTimes(1);
    result.current.attemptTag(1000 + TAG_RETRY_INTERVAL_MS + 1, 1.5);
    expect(onTagTarget).toHaveBeenCalledTimes(2);
  });

  it("fireAtTarget retries only after FIRE_RETRY_INTERVAL_MS", () => {
    const { result, onFireAtTarget } = setup();
    result.current.fireAtTarget(1000);
    result.current.fireAtTarget(1000 + FIRE_RETRY_INTERVAL_MS);
    expect(onFireAtTarget).toHaveBeenCalledTimes(1);
    result.current.fireAtTarget(1000 + FIRE_RETRY_INTERVAL_MS + 1);
    expect(onFireAtTarget).toHaveBeenCalledTimes(2);
  });

  it("fireAtTarget does not throw without an onFireAtTarget callback", () => {
    const { result } = setup({ onFireAtTarget: undefined });
    expect(() => result.current.fireAtTarget(1000)).not.toThrow();
  });

  it("updateSprint starts a burst, ends it, then waits out the cooldown", () => {
    const { result } = setup();
    const { isSprintingRef, updateSprint } = result.current;
    updateSprint(1000);
    expect(isSprintingRef.current).toBe(true);
    updateSprint(1050);
    expect(isSprintingRef.current).toBe(true);
    updateSprint(1100);
    expect(isSprintingRef.current).toBe(false);
    updateSprint(1399);
    expect(isSprintingRef.current).toBe(false);
    updateSprint(1400);
    expect(isSprintingRef.current).toBe(true);
  });

  it("calls the latest callbacks after a re-render", () => {
    const { result, rerender, onTagTarget } = setup();
    const nextOnTag = vi.fn();
    rerender({ config, onTagTarget: nextOnTag });
    result.current.attemptTag(1000, 1);
    expect(nextOnTag).toHaveBeenCalledTimes(1);
    expect(onTagTarget).not.toHaveBeenCalled();
  });
});
