import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePointerTouchInput } from "../lib/hooks/usePointerTouchInput";
import Tutorial from "../components/Tutorial";

const next = (times: number) => {
  for (let i = 0; i < times; i++) fireEvent.click(screen.getByText("Next"));
};

describe("Tutorial onboarding", () => {
  beforeEach(() => window.localStorage.clear());

  it("resumes an unfinished tutorial and can go back", () => {
    const first = render(<Tutorial />);
    next(2);
    first.unmount();

    render(<Tutorial />);
    expect(screen.getByText("Step 3 of 5")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Back"));
    expect(screen.getByText("Step 2 of 5")).toBeInTheDocument();
  });

  it("ticks off practice controls and closes", () => {
    render(<Tutorial />);
    next(4);
    fireEvent.click(screen.getByText("Practice first"));
    expect(window.localStorage.getItem("darkmoon-tutorial-complete")).toBe(
      "true",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "w" });
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByText(/✅ Move/)).toBeInTheDocument();
    expect(screen.getByText(/✅ Jump/)).toBeInTheDocument();
    expect(screen.getByText(/⬜ Fire/)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText(/Try each control/)).not.toBeInTheDocument();
  });
});

describe("pointer lock", () => {
  it("is requested for a press on the game, not on a button", () => {
    const canvas = document.body.appendChild(document.createElement("canvas"));
    const button = document.body.appendChild(document.createElement("button"));
    const request = vi.fn();
    canvas.requestPointerLock = request;
    const hook = renderHook(() => usePointerTouchInput(vi.fn()));

    fireEvent.mouseDown(button);
    expect(request).not.toHaveBeenCalled();
    fireEvent.mouseDown(canvas);
    expect(request).toHaveBeenCalledTimes(1);

    hook.unmount();
    canvas.remove();
    button.remove();
  });
});
