import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWeaponAmmo } from "../useWeaponAmmo";
import { WeaponManager } from "@/components/combat/WeaponManager";
import GameManager from "@/components/GameManager";
import type { UseWeaponAmmoProps } from "../useWeaponAmmo";

type TestWeaponManager = UseWeaponAmmoProps["weaponManager"];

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

  // Helper to set ammo for testing (simulate firing)
  const setAmmo = (weaponId: string, ammo: number) => {
    (weaponManager as unknown as { ammoMap: Map<string, number> }).ammoMap.set(
      weaponId,
      ammo,
    );
  };

  // Helper to set reserve ammo for testing
  const setReserveAmmo = (weaponId: string, reserve: number) => {
    (
      weaponManager as unknown as { reserveAmmoMap: Map<string, number> }
    ).reserveAmmoMap.set(weaponId, reserve);
  };

  it("returns syncAmmo function", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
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
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("shotgun"));
    expect(player?.reloadProgress).toBe(
      weaponManager.getReloadProgress("shotgun"),
    );
    expect(player?.reserveAmmo).toBe(weaponManager.getReserveAmmo("shotgun"));
  });

  it("does not sync when no weapon is equipped", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBeUndefined();
  });

  it("does not sync when gameManager is null", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager: null,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBeUndefined();
  });

  it("syncs updated ammo after firing", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(3);
  });

  it("syncs reserve ammo when available", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");
    setReserveAmmo("shotgun", 15);

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.reserveAmmo).toBe(15);
  });

  it("syncs reload progress", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);
    weaponManager.startReload("shotgun");

    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    const rp = player?.reloadProgress;
    expect(rp).toBeDefined();
    expect(typeof rp).toBe("number");
  });

  it("handles multiple sync calls", () => {
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager,
        weaponManager: weaponManager as TestWeaponManager,
        shooterId: "shooter",
      }),
    );

    weaponManager.equip("shotgun");

    act(() => {
      result.current.syncAmmo();
    });
    act(() => {
      result.current.syncAmmo();
    });

    const player = gameManager.getPlayers().get("shooter");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("shotgun"));
  });
});
