import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { cameraOffset } from "../components/characters/player/aimOffset";

describe("cameraOffset", () => {
  it("gives x 0, y 3, z 3 when not aiming", () => {
    const result = new THREE.Vector3();
    cameraOffset(result, 0, 0, 3, false);
    expect(result.x).toBeCloseTo(0);
    expect(result.y).toBeCloseTo(3);
    expect(result.z).toBeCloseTo(3);
  });

  it("gives x 0.6, y 1.8, z 3.5 when aiming", () => {
    const result = new THREE.Vector3();
    cameraOffset(result, 0, 0, 3, true);
    expect(result.x).toBeCloseTo(0.6);
    expect(result.y).toBeCloseTo(1.8);
    expect(result.z).toBeCloseTo(3.5);
  });

  it("gives x 3.5, y 1.8, z -0.6 when aiming at Math.PI / 2", () => {
    const result = new THREE.Vector3();
    cameraOffset(result, Math.PI / 2, 0, 3, true);
    expect(result.x).toBeCloseTo(3.5);
    expect(result.y).toBeCloseTo(1.8);
    expect(result.z).toBeCloseTo(-0.6);
  });

  it("gives x 3, y 3, z 0 when not aiming at Math.PI / 2", () => {
    const result = new THREE.Vector3();
    cameraOffset(result, Math.PI / 2, 0, 3, false);
    expect(result.x).toBeCloseTo(3);
    expect(result.y).toBeCloseTo(3);
    expect(result.z).toBeCloseTo(0);
  });

  it("gives x 0.6, y 3.55, z 3.0311 when aiming at Math.PI / 6", () => {
    const result = new THREE.Vector3();
    cameraOffset(result, 0, Math.PI / 6, 3, true);
    expect(result.x).toBeCloseTo(0.6);
    expect(result.y).toBeCloseTo(3.55);
    expect(result.z).toBeCloseTo(3.0311);
  });
});
