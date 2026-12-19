import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as React from "react";
import { render, act } from "@testing-library/react";
import { PlayerWeapon } from "../PlayerWeapon";
import GameManager from "@/components/GameManager";
import WeaponManager from "@/components/combat/WeaponManager";
import CollisionSystem from "@/components/CollisionSystem";
import * as THREE from "three";

import { usePlayerWeaponFire } from "@/lib/hooks/usePlayerWeaponFire";
import { useWeaponSwitch } from "@/lib/hooks/useWeaponSwitch";
import { useWeaponAmmo } from "@/lib/hooks/useWeaponAmmo";

vi.mock("@/lib/hooks/usePlayerWeaponFire", () => ({
  usePlayerWeaponFire: vi.fn(() => ({ fire: vi.fn() })),
}));

vi.mock("@/lib/hooks/useWeaponSwitch", () => ({
  useWeaponSwitch: vi.fn(() => ({
    handleKeySwitch: vi.fn(),
    handleScrollSwitch: vi.fn(),
    handleProbeEquip: vi.fn(),
  })),
}));

vi.mock("@/lib/hooks/useWeaponAmmo", () => ({
  useWeaponAmmo: vi.fn(() => ({ syncAmmo: vi.fn() })),
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: vi.fn(),
}));

describe("PlayerWeapon", () => {
  let mockMeshRef: React.RefObject<THREE.Group | null>;
  let mockGameManager: GameManager;
  let mockWeaponManager: WeaponManager;
  let mockCollisionSystem: CollisionSystem;
  let mockSocketClient: {
    id: string;
    emit: (event: string, data: unknown) => void;
  };
  let mockLaserBeamRef: React.RefObject<THREE.Group>;
  let mockLaserBeamHideAtRef: React.RefObject<number>;
  let mockBeamMeshRef: React.RefObject<THREE.Mesh>;
  let mockBeamGlowRef: React.RefObject<THREE.Mesh>;
  let mockMuzzleFlashRef: React.RefObject<THREE.PointLight | null>;
  let mockMuzzleFlashHideAtRef: React.RefObject<number>;
  let mockCameraShakeRef: React.RefObject<THREE.Vector3>;
  let mockPrevKeyRefs: {
    prevKey1Ref: React.RefObject<boolean>;
    prevKey2Ref: React.RefObject<boolean>;
    prevKey3Ref: React.RefObject<boolean>;
    prevKey4Ref: React.RefObject<boolean>;
    prevKey5Ref: React.RefObject<boolean>;
    prevKeyRRef: React.RefObject<boolean>;
    prevKeyTabRef: React.RefObject<boolean>;
  };
  let mockKeysPressedRef: React.RefObject<Record<string, boolean>>;
  let mockCollisionSystemRef: React.RefObject<CollisionSystem>;
  let mockIsPlayerFrozenRef: React.RefObject<boolean>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockMeshRef = { current: new THREE.Group() };
    mockGameManager = new GameManager();
    mockWeaponManager = new WeaponManager();
    mockCollisionSystem = new CollisionSystem();
    mockSocketClient = { id: "player-1", emit: vi.fn() };

    mockLaserBeamRef = { current: new THREE.Group() };
    mockLaserBeamHideAtRef = { current: 0 };
    mockBeamMeshRef = { current: new THREE.Mesh() };
    mockBeamGlowRef = { current: new THREE.Mesh() };
    mockMuzzleFlashRef = { current: new THREE.PointLight() };
    mockMuzzleFlashHideAtRef = { current: 0 };
    mockCameraShakeRef = { current: new THREE.Vector3() };

    mockPrevKeyRefs = {
      prevKey1Ref: { current: false },
      prevKey2Ref: { current: false },
      prevKey3Ref: { current: false },
      prevKey4Ref: { current: false },
      prevKey5Ref: { current: false },
      prevKeyRRef: { current: false },
      prevKeyTabRef: { current: false },
    };

    mockKeysPressedRef = { current: {} };
    mockCollisionSystemRef = { current: mockCollisionSystem };
    mockIsPlayerFrozenRef = { current: false };

    mockGameManager.addPlayer({
      id: "player-1",
      name: "Test Player",
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      maxHealth: 100,
      health: 100,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  const makeBaseProps = () => ({
    meshRef: mockMeshRef,
    cameraHorizontal: 0,
    mouseControls: {
      leftClick: false,
      rightClick: false,
      middleClick: false,
      mouseX: 0,
      mouseY: 0,
    },
    keysPressedRef: mockKeysPressedRef,
    socketClient: mockSocketClient,
    currentPlayerId: "player-1",
    gameManager: mockGameManager,
    size: { width: 800, height: 600 },
    isPaused: false,
    weaponManagerRef: { current: mockWeaponManager },
    laserBeamRef: mockLaserBeamRef,
    laserBeamHideAtRef: mockLaserBeamHideAtRef,
    beamMeshRef: mockBeamMeshRef,
    beamGlowRef: mockBeamGlowRef,
    muzzleFlashRef: mockMuzzleFlashRef,
    muzzleFlashHideAtRef: mockMuzzleFlashHideAtRef,
    cameraShakeRef: mockCameraShakeRef,
    prevKey1Ref: mockPrevKeyRefs.prevKey1Ref,
    prevKey2Ref: mockPrevKeyRefs.prevKey2Ref,
    prevKey3Ref: mockPrevKeyRefs.prevKey3Ref,
    prevKey4Ref: mockPrevKeyRefs.prevKey4Ref,
    prevKey5Ref: mockPrevKeyRefs.prevKey5Ref,
    prevKeyRRef: mockPrevKeyRefs.prevKeyRRef,
    prevKeyTabRef: mockPrevKeyRefs.prevKeyTabRef,
    canAct: true,
    collisionSystemRef: mockCollisionSystemRef,
    isPlayerFrozenRef: mockIsPlayerFrozenRef,
  });

  it("calls usePlayerWeaponFire with all required props", () => {
    act(() => {
      render(<PlayerWeapon {...makeBaseProps()} />);
    });

    expect(usePlayerWeaponFire).toHaveBeenCalled();
    const callArgs = (
      usePlayerWeaponFire as unknown as { mock: { calls: unknown[][] } }
    ).mock.calls[0][0];
    expect(callArgs).toMatchObject({
      cameraPosition: expect.any(THREE.Vector3),
      camera: expect.any(THREE.Camera),
      meshRef: mockMeshRef,
      laserBeamRef: mockLaserBeamRef,
      laserBeamHideAtRef: mockLaserBeamHideAtRef,
      beamMeshRef: mockBeamMeshRef,
      beamGlowRef: mockBeamGlowRef,
      muzzleFlashRef: mockMuzzleFlashRef,
      muzzleFlashHideAtRef: mockMuzzleFlashHideAtRef,
      cameraShakeRef: mockCameraShakeRef,
      isMobile: expect.any(Boolean),
      gameManager: mockGameManager,
      weaponManager: mockWeaponManager,
      collisionSystem: mockCollisionSystem,
      shooterId: "player-1",
      canAct: true,
      mouseControls: makeBaseProps().mouseControls,
      probeFire: false,
      probeAim: null,
      gameMode: "none",
    });
  });

  it("calls useWeaponSwitch with all required props", () => {
    act(() => {
      render(<PlayerWeapon {...makeBaseProps()} />);
    });

    expect(useWeaponSwitch).toHaveBeenCalled();
    const callArgs = (
      useWeaponSwitch as unknown as { mock: { calls: unknown[][] } }
    ).mock.calls[0][0];
    expect(callArgs).toMatchObject({
      gameManager: mockGameManager,
      weaponManager: expect.any(Object),
      shooterId: "player-1",
      canAct: true,
      keysPressedRef: mockKeysPressedRef,
      prevKeyRefs: mockPrevKeyRefs,
      scrollDir: 0,
      getProbeEquip: expect.any(Function),
    });
  });

  it("calls useWeaponAmmo with all required props", () => {
    act(() => {
      render(<PlayerWeapon {...makeBaseProps()} />);
    });

    expect(useWeaponAmmo).toHaveBeenCalled();
    const callArgs = (
      useWeaponAmmo as unknown as { mock: { calls: unknown[][] } }
    ).mock.calls[0][0];
    expect(callArgs).toMatchObject({
      gameManager: mockGameManager,
      weaponManager: expect.any(Object),
      shooterId: "player-1",
    });
  });
});
