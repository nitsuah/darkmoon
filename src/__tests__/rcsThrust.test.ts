import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyRcsThrust } from "../components/characters/player/rcsThrust";
import { W } from "../components/utils";
import { PHYSICS_CONSTANTS } from "../lib/hooks/usePlayerPhysics";

const playRCSSound = vi.fn();
vi.mock("../components/SoundManager", () => ({
  getSoundManager: () => ({ playRCSSound }),
}));

const frame = (keys: Record<string, boolean>) => ({
  keys,
  delta: 0.1,
  now: 1000,
  cameraHorizontal: 0,
  isUsingRCSRef: { current: false },
  rcsTimeRemainingRef: { current: 0 },
  horizontalMomentumRef: { current: new THREE.Vector3() },
  lastRCSSoundTimeRef: { current: 0 },
});

describe("applyRcsThrust", () => {
  beforeEach(() => {
    playRCSSound.mockClear();
  });

  it("starts with full fuel, spends it and pushes forward", () => {
    const state = frame({ [W]: true });
    applyRcsThrust(state);
    expect(state.isUsingRCSRef.current).toBe(true);
    expect(state.rcsTimeRemainingRef.current).toBeCloseTo(
      PHYSICS_CONSTANTS.RCS_MAX_DURATION - 0.1,
    );
    expect(state.horizontalMomentumRef.current.z).toBeCloseTo(
      -PHYSICS_CONSTANTS.RCS_THRUST,
    );
    expect(playRCSSound).toHaveBeenCalledTimes(1);
  });

  it("does nothing once the fuel is gone", () => {
    const state = frame({ [W]: true });
    state.isUsingRCSRef.current = true;
    applyRcsThrust(state);
    expect(state.horizontalMomentumRef.current.length()).toBe(0);
    expect(playRCSSound).not.toHaveBeenCalled();
  });
});
