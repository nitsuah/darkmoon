import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWeaponAmmo } from "../useWeaponAmmo";
import { WeaponManager } from "@/components/combat/WeaponManager";
import GameManager from "@/components/GameManager";

describe("useWeaponAmmo", () => {
  let weaponManager: WeaponManager;
  let gameManager: GameManager;

  beforeEach(() => {
    vi.clearAllMocks();
    weaponManager = new WeaponManager();
    gameManager = new GameManager();

    // Add a test player
    gameManager.addPlayer({
      id: "shooter",
      name: "Shooter",
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      maxHealth: 100,
      health: 100,
    });
  });

  it("returns syncAmmo function", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    expect(result.current.syncAmmo).toBeDefined();
    expect(typeof result.current.syncAmmo).toBe("function");
  });

  it("syncs ammo when weapon is equipped", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("laser");
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("laser"));
    expect(player?.reloadProgress).toBe(weaponManager.getReloadProgress("laser"));
    expect(player?.reserveAmmo).toBe(weaponManager.getReserveAmmo("laser"));
  });

  it("does not sync when no weapon is equipped", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBeUndefined();
    expect(player?.reloadProgress).toBeUndefined();
    expect(player?.reserveAmmo).toBeUndefined();
  });

  it("does not sync when gameManager is null", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager: null,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("laser");
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    // Player should not have been updated
    expect(player?.currentAmmo).toBeUndefined();
  });

  it("syncs correct values for different weapons", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("shotgun"));
    expect(player?.reloadProgress).toBe(weaponManager.getReloadProgress("shotgun"));
    expect(player?.reserveAmmo).toBe(weaponManager.getReserveAmmo("shotgun"));
  });

  it("syncs updated ammo after firing", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("laser");
    weaponManager.fire("shooter", 1000);
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("laser"));
    expect(player?.reloadProgress).toBe(weaponManager.getReloadProgress("laser"));
    expect(player?.reserveAmmo).toBe(weaponManager.getReserveAmmo("laser"));
  });

  it("syncs reserve ammo correctly", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as any,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("rocket");
    const initialReserve = weaponManager.getReserveAmmo("rocket");
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("rocket"));
    expect(player?.reloadProgress).toBe(weaponManager.getReloadProgress("rocket"));
    expect(player?.reserveAmmo).toBe(initialReserve);
  });
});