import { describe, it, expect, vi } from "vitest";
import * as THREE from "three";
import { applyBotMove } from "../components/characters/botMovement";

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
