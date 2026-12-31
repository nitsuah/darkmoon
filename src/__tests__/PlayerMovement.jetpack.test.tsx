// @vitest-environment jsdom
import { render } from "@testing-library/react";
import * as React from "react";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { PlayerMovement } from "../components/characters/player/PlayerMovement";
import { SPACE } from "../components/utils";

const frame = vi.hoisted(() => ({
  run: null as null | ((state: unknown, delta: number) => void),
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: unknown, delta: number) => void) => {
    frame.run = callback;
  },
}));
vi.mock("../components/SoundManager", () => ({ getSoundManager: () => null }));

describe("mobile double tap on Jump", () => {
  it("takes off once, with no second launch on landing", () => {
    const mesh = new THREE.Group();
    const keys = { current: {} as Record<string, boolean> };
    const trigger = { current: false };
    render(
      <PlayerMovement
        meshRef={{ current: mesh }}
        cameraHorizontal={0}
        bothMouseButtons={false}
        joystickMove={{ x: 0, y: 0 }}
        keysPressedRef={keys}
        isPlayerFrozenRef={{ current: false }}
        playerFreezeEndTimeRef={{ current: 0 }}
        mobileJetpackTriggerRef={trigger}
        currentPlayerId="me"
        isPaused={false}
        lastWalkSoundTimeRef={{ current: 0 }}
        clients={{}}
        collisionSystemRef={{
          current: {
            checkCollision: (_from, to) => to,
            checkPlayerCollision: () => false,
          },
        }}
        setShowJetpackFlame={() => {}}
      />,
    );
    let takeOffs = 0;
    const step = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        const grounded = mesh.position.y <= 0.01;
        frame.run!({}, 1 / 60);
        if (grounded && mesh.position.y > 0.01) takeOffs++;
      }
    };

    // First tap jumps; the second arrives in mid-air and starts the jetpack.
    keys.current[SPACE] = true;
    step(3);
    keys.current[SPACE] = false;
    step(3);
    trigger.current = true;
    keys.current[SPACE] = true;
    step(3);
    keys.current[SPACE] = false;
    step(600);

    expect(takeOffs).toBe(1);
    expect(mesh.position.y).toBeLessThanOrEqual(0.01);
  });
});
