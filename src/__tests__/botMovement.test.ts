import { describe, it, expect, vi } from "vitest";
import * as THREE from "three";
import { applyBotMove, detectStuck, applyBotMoveWithStuckDetection } from "../components/characters/botMovement";
import CollisionSystem from "../components/CollisionSystem";

type MockCollisionSystem = Pick<CollisionSystem, "checkCollision">;

describe("applyBotMove", () => {
  it("no collision system: botPos gets target x and z, y unchanged", () => {
    const botPos = new THREE.Vector3(0, 2, 0);
    const from = new THREE.Vector3(0, 2, 0);
    const to = new THREE.Vector3(3, 5, 4);

    applyBotMove(botPos, from, to, null);

    expect(botPos.x).toBe(3);
    expect(botPos.z).toBe(4);
    expect(botPos.y).toBe(2);
  });

  it("collision clamps: resolved x and z used, y ignored", () => {
    const botPos = new THREE.Vector3(0, 2, 0);
    const from = new THREE.Vector3(0, 2, 0);
    const to = new THREE.Vector3(3, 5, 4);
    const stub = {
      checkCollision: () => new THREE.Vector3(1, 0, 2),
    } as unknown as Parameters<typeof applyBotMove>[3];

    applyBotMove(botPos, from, to, stub);

    expect(botPos.x).toBe(1);
    expect(botPos.z).toBe(2);
    expect(botPos.y).toBe(2);
  });

  it("checkCollision receives the arguments", () => {
    const botPos = new THREE.Vector3(0, 2, 0);
    const from = new THREE.Vector3(0, 2, 0);
    const to = new THREE.Vector3(3, 5, 4);
    const checkCollision = vi.fn(() => to);
    const stub = { checkCollision } as unknown as Parameters<typeof applyBotMove>[3];

    applyBotMove(botPos, from, to, stub);

    expect(checkCollision).toHaveBeenCalledTimes(1);
    expect(checkCollision).toHaveBeenCalledWith(from, to);
  });

  it("returns botPos: same object", () => {
    const botPos = new THREE.Vector3(0, 2, 0);
    const from = new THREE.Vector3(0, 2, 0);
    const to = new THREE.Vector3(3, 5, 4);

    const result = applyBotMove(botPos, from, to, null);

    expect(result).toBe(botPos);
  });
});

describe("detectStuck", () => {
  it("not stuck when move is resolved fully", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(5, 0, 5);
    const resolved = new THREE.Vector3(5, 0, 5);

    const result = detectStuck(from, to, resolved, 0);

    expect(result.stuckFrames).toBe(0);
    expect(result.stuck).toBe(false);
  });

  it("counts up on blocked move", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(10, 0, 0); // intendedMove = 10
    const resolved = new THREE.Vector3(1, 0, 0); // Blocked: actualMove = 1 < 1.5

    const result = detectStuck(from, to, resolved, 0);

    expect(result.stuckFrames).toBe(1);
    expect(result.stuck).toBe(false);
  });

  it("reports stuck on the 3rd blocked frame and resets", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(10, 0, 0);
    const resolved = new THREE.Vector3(1, 0, 0); // Blocked: intendedMove=10, actualMove=1 < 1.5

    let result = detectStuck(from, to, resolved, 0);
    expect(result.stuckFrames).toBe(1);
    expect(result.stuck).toBe(false);

    result = detectStuck(from, to, resolved, result.stuckFrames);
    expect(result.stuckFrames).toBe(2);
    expect(result.stuck).toBe(false);

    result = detectStuck(from, to, resolved, result.stuckFrames);
    expect(result.stuckFrames).toBe(3);
    expect(result.stuck).toBe(true);

    // Next frame not blocked - should reset
    const resolvedFree = new THREE.Vector3(10, 0, 0);
    result = detectStuck(from, to, resolvedFree, result.stuckFrames);
    expect(result.stuckFrames).toBe(0);
    expect(result.stuck).toBe(false);
  });

  it("ignores tiny intended moves (<= 0.01)", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(0.005, 0, 0); // Tiny intended move
    const resolved = new THREE.Vector3(0, 0, 0); // Not moved at all

    const result = detectStuck(from, to, resolved, 0);

    expect(result.stuckFrames).toBe(0);
    expect(result.stuck).toBe(false);
  });

  it("does not increment stuckFrames when actualMove >= 0.15 * intendedMove", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(10, 0, 10); // intendedMove = 20
    // actualMove = 4 (>= 20 * 0.15 = 3)
    const resolved = new THREE.Vector3(2, 0, 2);

    const result = detectStuck(from, to, resolved, 0);

    expect(result.stuckFrames).toBe(0);
    expect(result.stuck).toBe(false);
  });
});

describe("applyBotMoveWithStuckDetection", () => {
  it("not stuck when move is resolved fully", () => {
    const botPos = new THREE.Vector3(0, 0, 0);
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(5, 0, 5);
    const stuckFrames = { current: 0 };

    const stuck = applyBotMoveWithStuckDetection(botPos, from, to, null, stuckFrames);

    expect(stuck).toBe(false);
    expect(botPos.x).toBe(5);
    expect(botPos.z).toBe(5);
    expect(stuckFrames.current).toBe(0);
  });

  it("counts up on blocked move", () => {
    const botPos = new THREE.Vector3(0, 0, 0);
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(10, 0, 0); // intendedMove = 10
    const collisionSystem = {
      checkCollision: () => new THREE.Vector3(1, 0, 0), // Blocked: actualMove = 1 < 1.5
    } as MockCollisionSystem;
    const stuckFrames = { current: 0 };

    const stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);

    expect(stuck).toBe(false);
    expect(botPos.x).toBe(1);
    expect(botPos.z).toBe(0);
    expect(stuckFrames.current).toBe(1);
  });

  it("reports stuck on 3rd blocked frame", () => {
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(10, 0, 0); // intendedMove = 10
    const collisionSystem = {
      checkCollision: () => new THREE.Vector3(1, 0, 0), // Blocked
    } as MockCollisionSystem;
    const stuckFrames = { current: 0 };

    // Frame 1
    let botPos = new THREE.Vector3(0, 0, 0);
    let stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);
    expect(stuck).toBe(false);
    expect(stuckFrames.current).toBe(1);

    // Frame 2
    botPos = new THREE.Vector3(0, 0, 0);
    stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);
    expect(stuck).toBe(false);
    expect(stuckFrames.current).toBe(2);

    // Frame 3 - should report stuck
    botPos = new THREE.Vector3(0, 0, 0);
    stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);
    expect(stuck).toBe(true);
    expect(stuckFrames.current).toBe(3);
  });

  it("ignores tiny intended moves (<= 0.01)", () => {
    const botPos = new THREE.Vector3(0, 0, 0);
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(0.005, 0, 0); // Tiny intended move
    const collisionSystem = {
      checkCollision: () => new THREE.Vector3(0, 0, 0), // No movement
    } as MockCollisionSystem;
    const stuckFrames = { current: 0 };

    const stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);

    expect(stuck).toBe(false);
    expect(stuckFrames.current).toBe(0);
  });

  it("uses collision system resolved position", () => {
    const botPos = new THREE.Vector3(0, 0, 0);
    const from = new THREE.Vector3(0, 0, 0);
    const to = new THREE.Vector3(5, 0, 5);
    const collisionSystem = {
      checkCollision: () => new THREE.Vector3(2, 0, 3), // Resolved position
    } as MockCollisionSystem;
    const stuckFrames = { current: 0 };

    const stuck = applyBotMoveWithStuckDetection(botPos, from, to, collisionSystem, stuckFrames);

    expect(stuck).toBe(false);
    expect(botPos.x).toBe(2);
    expect(botPos.z).toBe(3);
  });
});
