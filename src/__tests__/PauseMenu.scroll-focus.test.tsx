import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PauseMenu from "../components/PauseMenu";
import { usePointerTouchInput } from "../lib/hooks/usePointerTouchInput";

describe("pause menu", () => {
  it("takes keyboard focus and keeps its own wheel scrolling", () => {
    renderHook(() => usePointerTouchInput(vi.fn()));
    render(
      <PauseMenu
        isVisible
        onResume={vi.fn()}
        onRestart={vi.fn()}
        onQuit={vi.fn()}
      />,
    );

    const title = screen.getByText(/PAUSED/);
    expect(document.activeElement).toBe(title.parentElement);
    // fireEvent returns false when the default (scrolling) was cancelled.
    expect(fireEvent.wheel(title, { deltaY: 100 })).toBe(true);
    expect(fireEvent.wheel(document.body, { deltaY: 100 })).toBe(false);
  });
});
