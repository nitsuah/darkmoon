import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePointerTouchInput } from "../lib/hooks/usePointerTouchInput";
import type { MouseControls } from "../lib/hooks/useMouseControls";

const baseControls = {
  leftClick: true,
  rightClick: true,
  middleClick: true,
} as MouseControls;

describe("usePointerTouchInput", () => {
  it("clears only the released button on mouseup", () => {
    const setMouseControls = vi.fn();
    renderHook(() => usePointerTouchInput(setMouseControls, false, false, false));

    window.dispatchEvent(new MouseEvent("mouseup", { button: 0 }));

    const updater = setMouseControls.mock.calls[0][0] as (
      prev: MouseControls,
    ) => MouseControls;
    const next = updater(baseControls);
    expect(next.leftClick).toBe(false);
    expect(next.rightClick).toBe(true);
    expect(next.middleClick).toBe(true);
  });

  it("removes its mouseup listener on unmount", () => {
    const setMouseControls = vi.fn();
    const { unmount } = renderHook(() =>
      usePointerTouchInput(setMouseControls, false, false, false),
    );
    unmount();

    window.dispatchEvent(new MouseEvent("mouseup", { button: 0 }));
    expect(setMouseControls).not.toHaveBeenCalled();
  });
});
