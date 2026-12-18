import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as React from "react";
import { renderHook } from "@testing-library/react";
import { PlayerWeapon } from "../PlayerWeapon";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import type { CollisionSystem } from "../../../components/CollisionSystem";
import * as THREE from "three";

vi.mock("../../../lib/hooks/usePlayerWeaponFire", () => ({
  usePlayerWeaponFire: vi.fn(),
}));
vi.mock("../../../lib/hooks/useWeaponSwitch", () => ({
  useWeaponSwitch: vi.fn(),
}));
vi.mock("../../../lib/hooks/useWeaponAmmo", () => ({
  useWeaponAmmo: vi.fn(),
}));

describe("PlayerWeapon", () => {
  let mockMeshRef: React.RefObject<THREE.Group>;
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
  let mockKeysPressedRef: React.RefObject<Record<string, boolean>>;
  let mockPrevKeyRefs: Record<string, React.RefObject<boolean>>;
  let mockCollisionSystemRef: React.RefObject<CollisionSystem>;
  let mockIsPlayerFrozenRef: React.RefObject<boolean>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockMeshRef = { current: new THREE.Group() };
    mockMeshRef.current.position.set(0, 0, 0);

    mockLaserBeamRef = { current: new THREE.Group() };
    mockLaserBeamRef.current.visible = false;
    mockLaserBeamHideAtRef = { current: 0 };

    mockBeamMeshRef = { current: new THREE.Mesh() };
    mockBeamMeshRef.current.material = new THREE.MeshBasicMaterial();

    mockBeamGlowRef = { current: new THREE.Mesh() };
    mockBeamGlowRef.current.material = new THREE.MeshBasicMaterial();

    mockMuzzleFlashRef = { current: new THREE.PointLight() };
    mockMuzzleFlashHideAtRef = { current: 0 };

    mockCameraShakeRef = { current: new THREE.Vector3() };

    mockKeysPressedRef = { current: {} };

    mockPrevKeyRefs = {
      prevKey1Ref: { current: false },
      prevKey2Ref: { current: false },
      prevKey3Ref: { current: false },
      prevKey4Ref: { current: false },
      prevKey5Ref: { current: false },
      prevKeyRRef: { current: false },
      prevKeyTabRef: { current: false },
    };

    mockCollisionSystemRef = { current: null as CollisionSystem | null };
    mockIsPlayerFrozenRef = { current: false };

    mockSocketClient = { id: "player1", emit: vi.fn() };

    mockGameManager = {
      getPlayers: vi.fn(() => new Map([["player1", { position: [0, 0, 0], respawnAt: undefined }]])),
      getGameState: vi.fn(() => ({ mode: "deathmatch", isActive: true })),
      updatePlayer: vi.fn(),
      hitPlayer: vi.fn(() => true),
    };

    mockWeaponManager = {
      getEquipped: vi.fn(() => ({ id: "laser", range: 50, damage: 10 })),
      getAmmo: vi.fn(() => 30),
      getReloadProgress: vi.fn(() => 0),
      getReserveAmmo: vi.fn(() => 90),
      isReloading: vi.fn(() => false),
      isCharging: vi.fn(() => false),
      startCharge: vi.fn(),
      stopCharge: vi.fn(() => 0),
      fire: vi.fn(() => ({ id: "laser", range: 50, damage: 10 })),
      startReload: vi.fn(),
      completeReloadNow: vi.fn(),
      equip: vi.fn(() => true),
    };

    mockCollisionSystem = {
      checkProjectileHit: vi.fn(() => ({ hitPlayerId: "target", distance: 10 })),
    };
    mockCollisionSystemRef.current = mockCollisionSystem as CollisionSystem;
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("calls usePlayerWeaponFire with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
        meshRef: mockMeshRef,
        cameraHorizontal: 0,
        mouseControls: { leftClick: false, rightClick: false, middleClick: false, mouseX: 0, mouseY: 0 },
        keysPressedRef: mockKeysPressedRef,
        socketClient: mockSocketClient,
        currentPlayerId: "player1",
        gameManager: mockGameManager as GameManager,
        isPaused: false,
        weaponManagerRef: mockWeaponManager as unknown as React.RefObject<WeaponManager>,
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
        size: { width: 800, height: 600 },
      }),
    );

    expect(usePlayerWeaponFire).toHaveBeenCalledWith(
      expect.objectContaining({
        meshRef: mockMeshRef,
        cameraHorizontal: 0,
        mouseControls: { leftClick: false, rightClick: false, middleClick: false, mouseX: 0, mouseY: 0 },
        keysPressedRef: mockKeysPressedRef,
        socketClient: mockSocketClient,
        currentPlayerId: "player1",
        gameManager: mockGameManager,
        isPaused: false,
        weaponManagerRef: mockWeaponManager,
        laserBeamRef: mockLaserBeamRef,
        laserBeamHideAtRef: mockLaserBeamHideAtRef,
        beamMeshRef: mockBeamMeshRef,
        beamGlowRef: mockBeamGlowRef,
        muzzleFlashRef: mockMuzzleFlashRef,
        muzzleFlashHideAtRef: mockMuzzleFlashHideAtRef,
        cameraShakeRef: mockCameraShakeRef,
        canAct: true,
        collisionSystemRef: mockCollisionSystemRef,
        isPlayerFrozenRef: mockIsPlayerFrozenRef,
      }),
    );
  });

  it("calls useWeaponSwitch with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
        meshRef: mockMeshRef,
        cameraHorizontal: 0,
        mouseControls: { leftClick: false, rightClick: false, middleClick: false, mouseX: 0, mouseY: 0 },
        keysPressedRef: mockKeysPressedRef,
        socketClient: mockSocketClient,
        currentPlayerId: "player1",
        gameManager: mockGameManager as GameManager,
        isPaused: false,
        weaponManagerRef: mockWeaponManager as unknown as React.RefObject<WeaponManager>,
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
        size: { width: 800, height: 600 },
      }),
    );

    expect(useWeaponSwitch).toHaveBeenCalledWith(
      expect.objectContaining({
        keysPressedRef: mockKeysPressedRef,
        socketClient: mockSocketClient,
        currentPlayerId: "player1",
        gameManager: mockGameManager,
        weaponManagerRef: mockWeaponManager,
        canAct: true,
        isPlayerFrozenRef: mockIsPlayerFrozenRef,
        prevKey1Ref: mockPrevKeyRefs.prevKey1Ref,
        prevKey2Ref: mockPrevKeyRefs.prevKey2Ref,
        prevKey3Ref: mockPrevKeyRefs.prevKey3Ref,
        prevKey4Ref: mockPrevKeyRefs.prevKey4Ref,
        prevKey5Ref: mockPrevKeyRefs.prevKey5Ref,
        prevKeyRRef: mockPrevKeyRefs.prevKeyRRef,
        prevKeyTabRef: mockPrevKeyRefs.prevKeyTabRef,
      }),
    );
  });

  it("calls useWeaponAmmo with all required props", () => {
    renderHook(() =>
      PlayerWeapon({
        meshRef: mockMeshRef,
        cameraHorizontal: 0,
        mouseControls: { leftClick: false, rightClick: false, middleClick: false, mouseX: 0, mouseY: 0 },
        keysPressedRef: mockKeysPressedRef,
        socketClient: mockSocketClient,
        currentPlayerId: "player1",
        gameManager: mockGameManager as GameManager,
        isPaused: false,
        weaponManagerRef: mockWeaponManager as unknown as React.RefObject<WeaponManager>,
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
        size: { width: 800, height: 600 },
      }),
    );

    expect(useWeaponAmmo).toHaveBeenCalledWith(
      expect.objectContaining({
        currentPlayerId: "player1",
        socketClient: mockSocketClient,
        gameManager: mockGameManager,
        weaponManagerRef: mockWeaponManager,
        canAct: true,
        isPlayerFrozenRef: mockIsPlayerFrozenRef,
      }),
    );
  });

  it("has correct displayName", () => {
    expect(PlayerWeapon.displayName).toBe("PlayerWeapon");
  });
});