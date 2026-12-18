import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as React from "react";
import { renderHook } from "@testing-library/react";
import { PlayerWeapon } from "../PlayerWeapon";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import type { CollisionSystem } from "../../../components/CollisionSystem";
import * as THREE from "three";

vi.mock("../../../lib/hooks/usePlayerWeaponFire", () => ({
  usePlayerWeaponFire: vi.fn(() => ({ fire: vi.fn() })),
}));

vi.mock("../../../lib/hooks/useWeaponSwitch", () => ({
  useWeaponSwitch: vi.fn(() => ({
    handleKeySwitch: vi.fn(),
    handleScrollSwitch: vi.fn(),
    handleProbeEquip: vi.fn(),
  })),
}));

vi.mock("../../../lib/hooks/useWeaponAmmo", () => ({
  useWeaponAmmo: vi.fn(() => ({ syncAmmo: vi.fn() })),
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: vi.fn(),
}));

describe("PlayerWeapon", () => {
  let mockMeshRef: React.RefObject<THREE.Group | null>;
  let mockGameManager: Partial<GameManager>;
  let mockWeaponManager: Partial<WeaponManager>;
  let mockCollisionSystem: Partial<CollisionSystem>;
  let mockSocketClient: { id: string; emit: vi.Mock };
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

  beforeEach(() => {
    vi.clearAllMocks();

    mockMeshRef = { current: new THREE.Group() };
    mockLaserBeamRef = { current: new THREE.Group() };
    mockLaserBeamHideAtRef = { current: 0 };
    mockBeamMeshRef = { current: new THREE.Mesh() };
    mockBeamGlowRef = { current: new THREE.Mesh() };
    mockMuzzleFlashRef = { current: new THREE.PointLight() };
    mockMuzzleFlashHideAtRef = { current: 0 };
    mockCameraShakeRef = { current: new THREE.Vector3() };

    mockGameManager = {
      getGameState: vi.fn().mockReturnValue({ mode: "deathmatch" }),
      getPlayers: vi.fn().mockReturnValue(new Map()),
      updatePlayer: vi.fn(),
    };

    mockWeaponManager = {
      getEquipped: vi.fn().mockReturnValue({ id: "laser" }),
      equip: vi.fn().mockReturnValue(true),
      getAmmo: vi.fn().mockReturnValue(10),
      isReloading: vi.fn().mockReturnValue(false),
      startReload: vi.fn(),
      completeReloadNow: vi.fn(),
    };

    mockCollisionSystem = {
      checkProjectileHit: vi.fn().mockReturnValue(null),
    };

    mockSocketClient = { id: "socket-1", emit: vi.fn() };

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
  });

  it("calls usePlayerWeaponFire with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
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
        gameManager: mockGameManager as GameManager,
        size: { width: 800, height: 600 },
        isPaused: false,
        weaponManagerRef: { current: mockWeaponManager as WeaponManager },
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
        collisionSystemRef: { current: mockCollisionSystem as CollisionSystem },
        isPlayerFrozenRef: { current: false },
      }),
    );

    expect(require("../../../lib/hooks/usePlayerWeaponFire").usePlayerWeaponFire).toHaveBeenCalled();
  });

  it("calls useWeaponSwitch with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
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
        gameManager: mockGameManager as GameManager,
        size: { width: 800, height: 600 },
        isPaused: false,
        weaponManagerRef: { current: mockWeaponManager as WeaponManager },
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
        collisionSystemRef: { current: mockCollisionSystem as CollisionSystem },
        isPlayerFrozenRef: { current: false },
      }),
    );

    expect(require("../../../lib/hooks/useWeaponSwitch").useWeaponSwitch).toHaveBeenCalled();
  });

  it("calls useWeaponAmmo with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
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
        gameManager: mockGameManager as GameManager,
        size: { width: 800, height: 600 },
        isPaused: false,
        weaponManagerRef: { current: mockWeaponManager as WeaponManager },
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
        collisionSystemRef: { current: mockCollisionSystem as CollisionSystem },
        isPlayerFrozenRef: { current: false },
      }),
    );

    expect(require("../../../lib/hooks/useWeaponAmmo").useWeaponAmmo).toHaveBeenCalled();
  });
});