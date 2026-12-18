import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import * as THREE from "three";
import { usePlayerWeaponFire } from "../usePlayerWeaponFire";
import GameManager from "../../../components/GameManager";
import { CollisionSystem } from "../../../components/CollisionSystem";
import { WeaponManager } from "../../../components/combat/WeaponManager";

const playWeaponFireSound = vi.fn();
const playHitSound = vi.fn();

vi.mock("../../../components/SoundManager", () => ({
  getSoundManager: () => ({
    playWeaponFireSound,
    playHitSound,
  }),
}));

describe("usePlayerWeaponFire", () => {
  let gameManager: GameManager;
  let collisionSystem: CollisionSystem;
  let weaponManager: WeaponManager;
  const origin = new THREE.Vector3(0, 0, 0);
  const direction = new THREE.Vector3(0, 0, -1);
  let meshRef: { current: THREE.Group | null };
  let laserBeamRef: { current: THREE.Group | null };
  let laserBeamHideAtRef: { current: number };
  let beamMeshRef: { current: THREE.Mesh | null };
  let beamGlowRef: { current: THREE.Mesh | null };
  let muzzleFlashRef: { current: THREE.PointLight | null };
  let muzzleFlashHideAtRef: { current: number };
  let cameraShakeRef: { current: THREE.Vector3 };
  let camera: THREE.Camera;
  let cameraPosition: THREE.Vector3;

  beforeEach(() => {
    vi.clearAllMocks();
    gameManager = new GameManager();
    collisionSystem = new CollisionSystem();
    weaponManager = new WeaponManager();

    // Player positions at y=1 (center of humanoid) so projectile hits register
    gameManager.addPlayer({
      id: "shooter",
      name: "Shooter",
      position: [0, 1, 0],
      rotation: [0, 0, 0],
      maxHealth: 100,
      health: 100,
    });
    gameManager.addPlayer({
      id: "target",
      name: "Target",
      position: [0, 1, -5],
      rotation: [0, 0, 0],
      maxHealth: 100,
      health: 100,
    });

    meshRef = { current: new THREE.Group() };
    meshRef.current.position.set(0, 0, 0);
    // Ensure meshRef.current is not null for type checking
    if (!meshRef.current) {
      throw new Error("meshRef.current should not be null");
    } // Mesh at ground level, fire() adds +1

    laserBeamRef = { current: new THREE.Group() };
    laserBeamHideAtRef = { current: 0 };
    beamMeshRef = { current: new THREE.Mesh() };
    beamGlowRef = { current: new THREE.Mesh() };
    // Ensure these refs are not null for type checking
    if (!beamMeshRef.current) throw new Error("beamMeshRef.current should not be null");
    if (!beamGlowRef.current) throw new Error("beamGlowRef.current should not be null");
    muzzleFlashRef = { current: new THREE.PointLight() };
    muzzleFlashHideAtRef = { current: 0 };
    cameraShakeRef = { current: new THREE.Vector3() };
    camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1, 0); // Camera at player eye level
    cameraPosition = new THREE.Vector3(0, 1, 0);
  });

  const createHookProps = (overrides: Partial<{
    canAct: boolean;
    gameManager: GameManager | null;
    leftClick: boolean;
  }> = {}) => ({
    cameraPosition,
    camera,
    meshRef,
    laserBeamRef,
    laserBeamHideAtRef,
    beamMeshRef,
    beamGlowRef,
    muzzleFlashRef,
    muzzleFlashHideAtRef,
    cameraShakeRef,
    isMobile: false,
    gameManager: overrides.gameManager ?? gameManager,
    weaponManager,
    collisionSystem,
    shooterId: "shooter",
    canAct: overrides.canAct ?? true,
    mouseControls: {
      leftClick: overrides.leftClick ?? false,
      rightClick: false,
      middleClick: false,
      mouseX: 0,
      mouseY: 0,
    },
    probeFire: false,
    probeAim: null,
    probeEquip: null,
    gameMode: "",
  });

  it("returns fire function", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    expect(result.current.fire).toBeDefined();
    expect(typeof result.current.fire).toBe("function");
  });

  it("does not fire when canAct is false", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps({ canAct: false })));

    weaponManager.equip("laser");
    act(() => {
      result.current.fire(1000);
    });

    const target = gameManager.getPlayers().get("target");
    expect(target?.health).toBe(100);
  });

  it("does not fire when gameManager is null", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps({ gameManager: null })));

    weaponManager.equip("laser");
    act(() => {
      result.current.fire(1000);
    });

    const target = gameManager.getPlayers().get("target");
    expect(target?.health).toBe(100);
  });

  it("does not fire when meshRef is null", () => {
    const { result } = renderHook(() =>
      usePlayerWeaponFire({
        ...createHookProps(),
        meshRef: { current: null },
      }),
    );

    weaponManager.equip("laser");
    act(() => {
      result.current.fire(1000);
    });

    const target = gameManager.getPlayers().get("target");
    expect(target?.health).toBe(100);
  });

  it("fires laser and damages target", () => {
    const { result } = renderHook(() =>
      usePlayerWeaponFire(createHookProps({ leftClick: true })),
    );

    weaponManager.equip("laser");
    gameManager.startDeathmatchGame(120, 5);
    act(() => {
      result.current.fire(1000);
    });

    expect(playWeaponFireSound).toHaveBeenCalled();
    expect(playHitSound).toHaveBeenCalled();

    const target = gameManager.getPlayers().get("target");
    expect(target?.maxHealth).toBe(100);
    expect(target?.health).toBe(90);
  });

  it("clamps health at 0 instead of going negative in deathmatch", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    weaponManager.equip("laser");
    gameManager.startDeathmatchGame(120, 5);
    gameManager.updatePlayer("target", { health: 5 });

    act(() => {
      result.current.fire(1000);
    });

    expect(gameManager.getPlayers().get("target")?.health).toBe(0);
  });

  it("routes hits through GameManager.hitPlayer during an active deathmatch", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    weaponManager.equip("laser");
    gameManager.startDeathmatchGame(120, 5);
    // Leave target one laser hit from elimination.
    gameManager.updatePlayer("target", { health: 10 });

    act(() => {
      result.current.fire(1000);
    });

    const target = gameManager.getPlayers().get("target");
    expect(target?.health).toBe(0);
    expect(target?.respawnAt).toBeDefined();
    expect(gameManager.getGameState().scores["shooter"]).toBe(1);
    expect(playHitSound).toHaveBeenCalled();
  });

  it("deals no damage to a downed target awaiting respawn in deathmatch", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    weaponManager.equip("laser");
    gameManager.startDeathmatchGame(120, 5);
    gameManager.hitPlayer("shooter", "target", 1000);

    act(() => {
      result.current.fire(1000);
    });

    const target = gameManager.getPlayers().get("target");
    expect(target?.health).toBe(0); // health unchanged (already 0)
  });

  it("enforces weapon cooldown across repeated calls", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    weaponManager.equip("laser");
    act(() => {
      result.current.fire(1000);
    });
    expect(playWeaponFireSound).toHaveBeenCalledTimes(1);

    // Still within laser's 500ms cooldown - no shot fired.
    act(() => {
      result.current.fire(1200);
    });
    expect(playWeaponFireSound).toHaveBeenCalledTimes(1);

    // Cooldown has elapsed - shot fires again.
    act(() => {
      result.current.fire(1600);
    });
    expect(playWeaponFireSound).toHaveBeenCalledTimes(2);
  });

  it("handles grenade charge and throw", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps({ leftClick: true })));

    weaponManager.equip("grenade");
    act(() => {
      result.current.fire(1000);
    });

    // First frame with leftClick held - starts charge, doesn't fire
    expect(weaponManager.isCharging("grenade")).toBe(true);

    // Release leftClick - should throw grenade
    const { result: result2 } = renderHook(() =>
      usePlayerWeaponFire(createHookProps({ leftClick: false })),
    );
    act(() => {
      result2.current.fire(1100);
    });

    // Grenade was thrown, no longer charging
    expect(weaponManager.isCharging("grenade")).toBe(false);
  });

  it("dispatches weapon-fired event on hit", () => {
    const { result } = renderHook(() => usePlayerWeaponFire(createHookProps()));

    weaponManager.equip("laser");
    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    act(() => {
      result.current.fire(1000);
    });

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "weapon-fired",
        detail: expect.objectContaining({ weaponId: "laser" }),
      }),
    );
  });
});