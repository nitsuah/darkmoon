import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePointerTouchInput } from "../lib/hooks/usePointerTouchInput";
import * as gameInput from "../lib/gameInput";

describe("usePointerTouchInput", () => {
  const mockSetMouseControls = vi.fn();
  const canvasRef = { current: document.createElement("canvas") };

  beforeEach(() => {
    vi.clearAllMocks();
    gameInput.mouseMovement.dx = 0;
    gameInput.mouseMovement.dy = 0;
    gameInput.cameraZoom.delta = 0;
    gameInput.weaponScrollInput.direction = 0;
  });

  it("calls setMouseControls on mousedown/mousemove/mouseup", () => {
    renderHook(() =>
      usePointerTouchInput(mockSetMouseControls, false, false, false, canvasRef),
    );

    act(() => {
      canvasRef.current?.dispatchEvent(new MouseEvent("mousedown", { button: 0, clientX: 100, clientY: 200 }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ leftClick: true }));

    act(() => {
      canvasRef.current?.dispatchEvent(new MouseEvent("mousemove", { clientX: 150, clientY: 250 }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ mouseX: 150, mouseY: 250 }));

    act(() => {
      canvasRef.current?.dispatchEvent(new MouseEvent("mouseup", { button: 0 }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ leftClick: false }));
  });

  it("calls setMouseControls on touchstart/touchmove/touchend", () => {
    renderHook(() =>
      usePointerTouchInput(mockSetMouseControls, true, false, false, canvasRef),
    );

    act(() => {
      canvasRef.current?.dispatchEvent(new TouchEvent("touchstart", {
        touches: [{ identifier: 1, clientX: 100, clientY: 200 } as Touch],
      }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ rightClick: false }));

    act(() => {
      canvasRef.current?.dispatchEvent(new TouchEvent("touchmove", {
        touches: [
          { identifier: 1, clientX: 150, clientY: 250 } as Touch,
          { identifier: 2, clientX: 200, clientY: 300 } as Touch,
        ],
      }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ mouseX: 150, mouseY: 250, rightClick: true }));

    act(() => {
      canvasRef.current?.dispatchEvent(new TouchEvent("touchend", {
        touches: [{ identifier: 1, clientX: 150, clientY: 250 } as Touch],
      }));
    });
    expect(mockSetMouseControls).toHaveBeenCalledWith(expect.objectContaining({ rightClick: false }));
  });

  it("cleans up listeners on unmount", () => {
    const { unmount } = renderHook(() =>
      usePointerTouchInput(mockSetMouseControls, false, false, false, canvasRef),
    );
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    unmount();

    expect(removeSpy).toHaveBeenCalledTimes(addSpy.mock.calls.length);
  });
});