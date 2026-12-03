import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { useBotPerception } from "../components/characters/useBotPerception";
import * as THREE from "three";
import type CollisionSystem from "../components/CollisionSystem";
import type { GameState } from "../components/GameManager";

const fakeCollision: React.RefObject<CollisionSystem> = {
  current: {
    hasLineOfSight: () => true,
    checkCollision: (from: THREE.Vector3, to: THREE.Vector3) => ({
      x: to.x,
      y: to.y,
      z: to.z,
    }),
    checkPlayerCollision: () => false,
  } as unknown as CollisionSystem,
};

const blockingCollision: React.RefObject<CollisionSystem> = {
  current: {
    hasLineOfSight: () => false,
    checkCollision: (from: THREE.Vector3, to: THREE.Vector3) => ({
      x: to.x,
      y: to.y,
      z: to.z,
    }),
    checkPlayerCollision: () => false,
  } as unknown as CollisionSystem,
};

const baseGameState: GameState = {
  mode: "tag",
  isActive: true,
  timeRemaining: 0,
  scores: {},
};

function mountHook(props: {
  botPosition: [number, number, number];
  targetPosition: [number, number, number];
  botTeam?: "a" | "b";
  targetTeam?: "a" | "b";
  gameState?: GameState;
  collisionSystem?: React.RefObject<CollisionSystem>;
  config: {
    tagDistance?: number;
    chaseRadius?: number;
    fireRange?: number;
  };
}): ReturnType<typeof useBotPerception> {
  let result: ReturnType<typeof useBotPerception> | null = null;

  function HookHarness() {
    result = useBotPerception({
      botPosition: new THREE.Vector3(...props.botPosition),
      targetPosition: new THREE.Vector3(...props.targetPosition),
      botTeam: props.botTeam,
      targetTeam: props.targetTeam,
      gameState: props.gameState ?? baseGameState,
      collisionSystem: props.collisionSystem ?? fakeCollision,
      config: {
        tagDistance: props.config.tagDistance ?? 0,
        chaseRadius: props.config.chaseRadius ?? 0,
        fireRange: props.config.fireRange ?? 0,
      },
    });
    return null;
  }

  render(<HookHarness />);
  return result!;
}

describe("useBotPerception", () => {
  it("calculates distance and direction correctly", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [3, 0, 4],
      config: { tagDistance: 0.5, chaseRadius: 5, fireRange: 10 },
    });
    expect(result.distance).toBeCloseTo(5);
    expect(result.direction.x).toBeCloseTo(0.6);
    expect(result.direction.y).toBeCloseTo(0);
    expect(result.direction.z).toBeCloseTo(0.8);
  });

  it("returns inTagRange true when within tagDistance", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [0.3, 0, 0],
      config: { tagDistance: 0.5 },
    });
    expect(result.inTagRange).toBe(true);
  });

  it("returns inTagRange false when outside tagDistance", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [1, 0, 0],
      config: { tagDistance: 0.5 },
    });
    expect(result.inTagRange).toBe(false);
  });

  it("returns inChaseRange true when within chaseRadius", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [4, 0, 0],
      config: { chaseRadius: 5 },
    });
    expect(result.inChaseRange).toBe(true);
  });

  it("returns inFireRange true when within fireRange", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [8, 0, 0],
      config: { fireRange: 10 },
    });
    expect(result.inFireRange).toBe(true);
  });

  it("returns hasLineOfSight false when collision system blocks", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [5, 0, 0],
      config: {},
      collisionSystem: blockingCollision,
    });
    expect(result.hasLineOfSight).toBe(false);
  });

  it("returns isEnemy true when teams differ", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [5, 0, 0],
      botTeam: "a",
      targetTeam: "b",
      config: {},
    });
    expect(result.isEnemy).toBe(true);
  });

  it("returns direction zero vector when distance is zero", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [0, 0, 0],
      config: {},
    });
    expect(result.direction.x).toBe(0);
    expect(result.direction.y).toBe(0);
    expect(result.direction.z).toBe(0);
  });

  it("returns isEnemy false when teams are same", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [5, 0, 0],
      botTeam: "a",
      targetTeam: "a",
      config: {},
    });
    expect(result.isEnemy).toBe(false);
  });

  it.each([
    ["target team missing", "a", undefined],
    ["bot team missing", undefined, "b"],
    ["both teams missing", undefined, undefined],
  ] as const)(
    "returns isEnemy false with %s",
    (_label, botTeam, targetTeam) => {
      const result = mountHook({
        botPosition: [0, 0, 0],
        targetPosition: [5, 0, 0],
        botTeam,
        targetTeam,
        config: {},
      });
      expect(result.isEnemy).toBe(false);
    },
  );

  it("checks line of sight from muzzle height to torso height", () => {
    const heights: number[] = [];
    mountHook({
      botPosition: [0, 1, 0],
      targetPosition: [0, 1, 16],
      config: {},
      collisionSystem: {
        current: {
          hasLineOfSight: (from: THREE.Vector3, to: THREE.Vector3) => {
            heights.push(from.y, to.y);
            return true;
          },
        },
      } as unknown as React.RefObject<CollisionSystem>,
    });
    expect(heights[0]).toBeCloseTo(2.2);
    expect(heights[1]).toBeCloseTo(1.8);
  });

  it("returns hasLineOfSight true when gameState is inactive", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [5, 0, 0],
      config: {},
      gameState: { ...baseGameState, isActive: false },
    });
    expect(result.hasLineOfSight).toBe(true);
  });

  it("returns hasLineOfSight true when collisionSystem is null", () => {
    const result = mountHook({
      botPosition: [0, 0, 0],
      targetPosition: [5, 0, 0],
      config: {},
      collisionSystem: {
        current: null,
      } as unknown as React.RefObject<CollisionSystem>,
    });
    expect(result.hasLineOfSight).toBe(true);
  });
});
