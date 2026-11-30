import { act, render, screen } from "@testing-library/react";
import { lazy, Suspense, type ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "../components/ErrorBoundary";
import LoadingSpinner from "../components/LoadingSpinner";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

afterEach(() => vi.restoreAllMocks());

describe("startup loading transitions", () => {
  it("stays loading while the scene dependency is pending, then becomes ready", async () => {
    const scene = deferred<{ default: ComponentType }>();
    const Scene = lazy(() => scene.promise);

    render(
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner />}>
          <Scene />
        </Suspense>
      </ErrorBoundary>,
    );

    expect(screen.getByText("Loading DARKMOON...")).toBeInTheDocument();
    expect(screen.queryByText("Game ready")).not.toBeInTheDocument();

    await act(async () => {
      scene.resolve({ default: () => <div>Game ready</div> });
    });

    expect(await screen.findByText("Game ready")).toBeInTheDocument();
    expect(screen.queryByText("Loading DARKMOON...")).not.toBeInTheDocument();
  });

  it("replaces the loading state with an actionable error when the scene import rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Scene = lazy(() => Promise.reject(new Error("3D scene chunk failed")));

    render(
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner />}>
          <Scene />
        </Suspense>
      </ErrorBoundary>,
    );

    expect(await screen.findByText("3D scene chunk failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reload page/i })).toBeInTheDocument();
    expect(screen.queryByText("Loading DARKMOON...")).not.toBeInTheDocument();
  });
});
