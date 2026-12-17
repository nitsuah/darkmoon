import { describe, it, expect } from "vitest";
import {
  TARGET_DEFS,
  FIRST_TARGET_ID,
  computeGalleryAward,
  pickTargetToRaise,
  makeTargetState,
  secureRandom,
} from "../galleryTargets";

describe("galleryTargets (pure helpers)", () => {
  it("builds TARGET_DEFS with the expected count and unique IDs", () => {
    expect(TARGET_DEFS.length).toBe(15);
    const ids = TARGET_DEFS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("FIRST_TARGET_ID exists in TARGET_DEFS", () => {
    expect(TARGET_DEFS.some((t) => t.id === FIRST_TARGET_ID)).toBe(true);
  });

  it("computeGalleryAward returns correct awarded points and multiplier", () => {
    // base hit, no combo, no bonus
    expect(computeGalleryAward(10, 1, false)).toEqual({
      awardedPts: 10,
      multiplier: 1,
    });
    // combo >= 3 gives 2x
    expect(computeGalleryAward(25, 3, false)).toEqual({
      awardedPts: 50,
      multiplier: 2,
    });
    // combo >= 5 gives 3x, bonus round doubles it
    expect(computeGalleryAward(50, 5, true)).toEqual({
      awardedPts: 300,
      multiplier: 3,
    });
    // combo >= 7 gives 4x, bonus round doubles it
    expect(computeGalleryAward(10, 7, true)).toEqual({
      awardedPts: 80,
      multiplier: 4,
    });
  });

  it("pickTargetToRaise returns opening target when provided", () => {
    const down = [
      { def: { id: "r0c0" } },
      { def: { id: "r0c1" } },
      { def: { id: "r1c2" } },
      { def: { id: "r2c0" } },
    ];
    expect(pickTargetToRaise(down, "r1c2", 0.5).def.id).toBe("r1c2");
    expect(pickTargetToRaise(down, "r0c0", 0.9).def.id).toBe("r0c0");
  });

  it("pickTargetToRaise picks by random index when no opening target", () => {
    const down = [
      { def: { id: "r0c0" } },
      { def: { id: "r0c1" } },
      { def: { id: "r1c2" } },
      { def: { id: "r2c0" } },
    ];
    // random=0 picks first
    expect(pickTargetToRaise(down, null, 0).def.id).toBe("r0c0");
    // random near 1 picks last (floor)
    expect(pickTargetToRaise(down, null, 0.99).def.id).toBe("r2c0");
    // random=0.5 picks middle
    expect(pickTargetToRaise(down, null, 0.5).def.id).toBe("r1c2");
  });

  it("makeTargetState creates initial state with correct down/up positions", () => {
    const def = TARGET_DEFS[0]; // r0c0: counterY=1.6, targetH=0.7
    const now = 100_000;
    const state = makeTargetState(def, now);

    expect(state.def).toBe(def);
    expect(state.phase).toBe("down");
    expect(state.y).toBe(def.counterY - def.targetH - 0.02); // 1.6 - 0.7 - 0.02 = 0.88
    expect(state.yDown).toBe(def.counterY - def.targetH - 0.02);
    expect(state.yUp).toBe(def.counterY + def.targetH + 0.05); // 1.6 + 0.7 + 0.05 = 2.35
    expect(state.phaseStartTime).toBe(now);
    expect(state.upDuration).toBe(2500);
    expect(state.hitFlashUntil).toBeUndefined();
  });

  it("secureRandom returns a number in [0, 1)", () => {
    for (let i = 0; i < 100; i++) {
      const r = secureRandom();
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
    }
  });
});