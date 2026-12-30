// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render } from "@testing-library/react";
import * as THREE from "three";
import type { RootState } from "@react-three/fiber";
import { PlayerCamera } from "../components/characters/player/PlayerCamera";
import * as gameInput from "../lib/gameInput";

let frame: (state: RootState, delta: number) => void;
vi.mock("@react-three/fiber", () => ({
  useFrame: (cb: typeof frame) => {
    frame = cb;
  },
}));

function setup() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 3);
  const mouseControls = {
    leftClick: false,
    rightClick: false,
    middleClick: false,
    mouseX: 0,
    mouseY: 0,
  };
  const skycamRef = { current: false };
  render(
    <PlayerCamera
      meshRef={{ current: new THREE.Group() }}
      mouseControls={mouseControls}
      joystickCamera={{ x: 0, y: 0 }}
      keysPressedRef={{ current: {} }}
      size={{ width: 800, height: 600 }}
      isPlayerFrozenRef={{ current: false }}
      cameraRotationRef={{ current: { horizontal: 0, vertical: 0 } }}
      skycamRef={skycamRef}
      previousMouseRef={{ current: { x: 0, y: 0 } }}
      isFirstMouseRef={{ current: true }}
      cameraOffsetRef={{ current: new THREE.Vector3() }}
      idealCameraPositionRef={{ current: new THREE.Vector3() }}
      skyTargetRef={{ current: new THREE.Vector3() }}
      playerFreezeEndTimeRef={{ current: 0 }}
      cameraShakeRef={{ current: new THREE.Vector3() }}
      isPaused={false}
    />,
  );
  const run = (frames: number) => {
    for (let i = 0; i < frames; i++)
      frame({ camera } as unknown as RootState, 1 / 60);
  };
  return { camera, mouseControls, skycamRef, run };
}

describe("PlayerCamera aim mode", () => {
  afterEach(() => gameInput.setPointerLocked(false));

  it("eases 15% of the way to the shoulder offset each frame while aiming", () => {
    const { camera, mouseControls, run } = setup();
    gameInput.setPointerLocked(true);
    mouseControls.rightClick = true;
    run(1);
    expect(camera.position.x).toBeCloseTo(0.6 * 0.15);
    expect(camera.position.y).toBeCloseTo(3 + (1.8 - 3) * 0.15);
    expect(camera.position.z).toBeCloseTo(3 + (3.5 - 3) * 0.15);
    run(120);
    expect(camera.position.x).toBeCloseTo(0.6);
    expect(camera.position.y).toBeCloseTo(1.8);
    expect(camera.position.z).toBeCloseTo(3.5);
  });

  it("returns to the third-person offset on release", () => {
    const { camera, mouseControls, run } = setup();
    gameInput.setPointerLocked(true);
    mouseControls.rightClick = true;
    run(120);
    mouseControls.rightClick = false;
    run(150);
    expect(camera.position.x).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(3);
    expect(camera.position.z).toBeCloseTo(3);
  });

  it("does not aim while the skycam is on", () => {
    const { camera, mouseControls, skycamRef, run } = setup();
    gameInput.setPointerLocked(true);
    mouseControls.rightClick = true;
    skycamRef.current = true;
    run(300);
    expect(camera.position.x).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(15);
  });
});
