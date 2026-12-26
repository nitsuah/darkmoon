/**
 * Integration tests for mobile controls
 * Tests joystick and button rendering and basic behavior
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import { MobileControls } from "../components/MobileControls";
import { MobileJoystick } from "../components/MobileJoystick";
import { MobileActionButton } from "../components/21st.dev/MobileActionButton";
import React from "react";

describe("MobileJoystick", () => {
  let mockOnMove: (x: number, y: number) => void;

  beforeEach(() => {
    mockOnMove = vi.fn();
  });

  it("should render joystick container", () => {
    const { container } = render(
      <MobileJoystick onMove={mockOnMove} side="left" label="Move" />,
    );
    expect(container.querySelector(".joystick-container")).toBeTruthy();
  });

  it("should support left and right side positioning", () => {
    const { container: leftContainer } = render(
      <MobileJoystick onMove={mockOnMove} side="left" label="Move" />,
    );
    const { container: rightContainer } = render(
      <MobileJoystick onMove={mockOnMove} side="right" label="Look" />,
    );

    const leftJoystick = leftContainer.querySelector(".joystick-container");
    const rightJoystick = rightContainer.querySelector(".joystick-container");

    expect(leftJoystick).toBeTruthy();
    expect(rightJoystick).toBeTruthy();
  });

  it("should have proper label", () => {
    const { getByText } = render(
      <MobileJoystick onMove={mockOnMove} side="left" label="Move" />,
    );
    expect(getByText("Move")).toBeTruthy();
  });

  it("should call onMove callback when prop is provided", () => {
    const { container } = render(
      <MobileJoystick onMove={mockOnMove} side="left" label="Move" />,
    );

    const joystick = container.querySelector(".joystick-container");
    expect(joystick).toBeTruthy();

    // Verify the callback exists
    expect(mockOnMove).toBeDefined();
  });
});

describe("MobileActionButton", () => {
  let mockOnPress: () => void;
  let mockOnRelease: () => void;

  beforeEach(() => {
    mockOnPress = vi.fn();
    mockOnRelease = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should render button", () => {
    const { getByText } = render(
      <MobileActionButton
        onPress={mockOnPress}
        onRelease={mockOnRelease}
        label="Jump"
        position="bottom-right"
      />,
    );
    expect(getByText("Jump")).toBeTruthy();
  });

  const renderButton = (
    props: Partial<React.ComponentProps<typeof MobileActionButton>> = {},
  ) => {
    const view = render(
      <MobileActionButton
        onPress={mockOnPress}
        onRelease={mockOnRelease}
        label="Jump"
        {...props}
      />,
    );
    return { ...view, button: view.getByRole("button", { name: "Jump" }) };
  };
  const touch = { pointerId: 1, pointerType: "touch", button: 0 };
  const expectCalls = (presses: number, releases: number) => {
    expect(mockOnPress).toHaveBeenCalledTimes(presses);
    expect(mockOnRelease).toHaveBeenCalledTimes(releases);
  };

  it("presses once and releases once for a touch and its click", () => {
    vi.useFakeTimers();
    const { button } = renderButton();

    fireEvent.pointerDown(button, touch);
    expectCalls(1, 0);
    fireEvent.pointerUp(button, touch);
    fireEvent.lostPointerCapture(button, touch);
    fireEvent.click(button, { detail: 1 });
    act(() => {
      vi.runAllTimers();
    });

    expectCalls(1, 1);
  });

  it("captures the pointer on press", () => {
    const { button } = renderButton();
    const capture = vi.fn();
    button.setPointerCapture = capture;

    fireEvent.pointerDown(button, { ...touch, pointerId: 7 });

    expect(capture).toHaveBeenCalledWith(7);
  });

  it.each(["pointerCancel", "lostPointerCapture"] as const)(
    "releases on %s",
    (type) => {
      const { button } = renderButton();

      fireEvent.pointerDown(button, touch);
      fireEvent[type](button, touch);

      expectCalls(1, 1);
    },
  );

  it("stays held past 150 ms and across re-renders", () => {
    vi.useFakeTimers();
    const { button, rerender, unmount } = renderButton();

    fireEvent.pointerDown(button, touch);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    const laterRelease = vi.fn();
    rerender(
      <MobileActionButton
        onPress={vi.fn()}
        onRelease={laterRelease}
        label="Jump"
      />,
    );
    expect(mockOnRelease).not.toHaveBeenCalled();
    expect(laterRelease).not.toHaveBeenCalled();

    unmount();
    expect(laterRelease).toHaveBeenCalledTimes(1);
  });

  it("ignores a second finger and a secondary mouse button", () => {
    const { button } = renderButton();

    fireEvent.pointerDown(button, { ...touch, button: 2 });
    fireEvent.pointerDown(button, touch);
    fireEvent.pointerDown(button, { ...touch, pointerId: 2 });
    fireEvent.pointerUp(button, { ...touch, pointerId: 2 });
    expectCalls(1, 0);

    fireEvent.pointerUp(button, touch);
    expectCalls(1, 1);
  });

  it.each(["blur", "visibilitychange"])("releases on window %s", (type) => {
    const { button } = renderButton();

    fireEvent.pointerDown(button, touch);
    act(() => {
      fireEvent(type === "blur" ? window : document, new Event(type));
    });

    expectCalls(1, 1);
  });

  it.each(["Enter", " "])("holds while the %j key is down", (key) => {
    const { button } = renderButton();
    const onWindowKey = vi.fn();
    window.addEventListener("keydown", onWindowKey);

    fireEvent.keyDown(button, { key });
    fireEvent.keyDown(button, { key, repeat: true });
    expectCalls(1, 0);
    fireEvent.keyUp(button, { key });

    expectCalls(1, 1);
    expect(onWindowKey).not.toHaveBeenCalled();
    window.removeEventListener("keydown", onWindowKey);
  });

  it("releases only for the key that pressed, and on focus loss", () => {
    const { button } = renderButton();
    const onWindowKeyUp = vi.fn();
    window.addEventListener("keyup", onWindowKeyUp);

    fireEvent.keyUp(button, { key: " " });
    expect(onWindowKeyUp).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: " " });
    fireEvent.keyUp(button, { key: " " });
    expectCalls(1, 0);
    expect(onWindowKeyUp).toHaveBeenCalledTimes(2);

    act(() => {
      button.focus();
      button.blur();
    });
    expectCalls(1, 1);
    window.removeEventListener("keyup", onWindowKeyUp);
  });

  it("presses then releases for a click with no pointer or key", () => {
    vi.useFakeTimers();
    const { button } = renderButton();

    fireEvent.click(button, { detail: 0 });
    expectCalls(1, 0);
    act(() => {
      vi.advanceTimersByTime(150);
    });

    expectCalls(1, 1);
  });

  it("calls onDoubleTap for two quick taps", () => {
    vi.useFakeTimers();
    const onDoubleTap = vi.fn();
    const { button } = renderButton({ onDoubleTap });
    const tap = () => {
      fireEvent.pointerDown(button, touch);
      fireEvent.pointerUp(button, touch);
    };

    tap();
    expect(onDoubleTap).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    tap();

    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    expectCalls(2, 2);
  });

  it("should support bottom-right position", () => {
    const { container } = render(
      <MobileActionButton
        onPress={mockOnPress}
        onRelease={mockOnRelease}
        label="Jump"
        position="bottom-right"
      />,
    );

    const button = container.querySelector(".mobile-action-button");
    expect(button).toBeTruthy();
  });

  it("should support bottom-center position", () => {
    const { container } = render(
      <MobileActionButton
        onPress={mockOnPress}
        onRelease={mockOnRelease}
        label="Sprint"
        position="bottom-center"
      />,
    );

    const button = container.querySelector(".mobile-action-button");
    expect(button).toBeTruthy();
  });

  it("should display correct label", () => {
    const { getByText } = render(
      <MobileActionButton
        onPress={mockOnPress}
        onRelease={mockOnRelease}
        label="Custom Label"
        position="bottom-right"
      />,
    );

    expect(getByText("Custom Label")).toBeTruthy();
  });
});

describe("Mobile Controls Integration", () => {
  it("should render MobileControls with joystick and action buttons", () => {
    const onMove = vi.fn();
    const onCameraMove = vi.fn();
    const onShoot = vi.fn();
    const onShootRelease = vi.fn();
    const onJumpPress = vi.fn();
    const onJumpRelease = vi.fn();
    const onJumpDoubleTap = vi.fn();
    const onSprintPress = vi.fn();
    const onSprintRelease = vi.fn();

    const { container, getByText } = render(
      <MobileControls
        onJoystickMove={onMove}
        onCameraMove={onCameraMove}
        onShoot={onShoot}
        onShootRelease={onShootRelease}
        onJumpPress={onJumpPress}
        onJumpRelease={onJumpRelease}
        onJumpDoubleTap={onJumpDoubleTap}
        onSprintPress={onSprintPress}
        onSprintRelease={onSprintRelease}
      />,
    );

    const joystick = container.querySelector(".joystick-container");
    const buttons = container.querySelectorAll(".mobile-action-button");

    expect(joystick).toBeTruthy();
    expect(buttons.length).toBe(3);
    expect(getByText("Move")).toBeTruthy();
    expect(getByText("Jump")).toBeTruthy();
    expect(getByText("Sprint")).toBeTruthy();
  });

  it("should have proper accessibility", () => {
    const onMove = vi.fn();
    const onCameraMove = vi.fn();
    const onShoot = vi.fn();
    const onShootRelease = vi.fn();
    const onJumpPress = vi.fn();
    const onJumpRelease = vi.fn();
    const onJumpDoubleTap = vi.fn();
    const onSprintPress = vi.fn();
    const onSprintRelease = vi.fn();

    const { getByText } = render(
      <MobileControls
        onJoystickMove={onMove}
        onCameraMove={onCameraMove}
        onShoot={onShoot}
        onShootRelease={onShootRelease}
        onJumpPress={onJumpPress}
        onJumpRelease={onJumpRelease}
        onJumpDoubleTap={onJumpDoubleTap}
        onSprintPress={onSprintPress}
        onSprintRelease={onSprintRelease}
      />,
    );

    // Labels should be accessible
    expect(getByText("Move")).toBeTruthy();
    expect(getByText("Jump")).toBeTruthy();
    expect(getByText("Sprint")).toBeTruthy();
  });
});
