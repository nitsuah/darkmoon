import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWeaponAmmo } from "../useWeaponAmmo";
import { WeaponManager } from "../../../components/combat/WeaponManager";

describe("useWeaponAmmo", () => {
  let weaponManager: WeaponManager;
  let gameManager: { updatePlayer: (id: string, data: unknown) => void };

  beforeEach(() => {
    vi.clearAllMocks();
    weaponManager = new WeaponManager();
    gameManager = { updatePlayer: vi.fn((_id: string, _data: unknown) => {}) };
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

    expect(gameManager.updatePlayer).toHaveBeenCalledWith("shooter", {
      currentAmmo: weaponManager.getAmmo("laser"),
      reloadProgress: weaponManager.getReloadProgress("laser"),
      reserveAmmo: weaponManager.getReserveAmmo("laser"),
    });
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

    expect(gameManager.updatePlayer).not.toHaveBeenCalled();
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

    expect(gameManager?.updatePlayer).not.toHaveBeenCalled();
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

    expect(gameManager.updatePlayer).toHaveBeenCalledWith("shooter", {
      currentAmmo: weaponManager.getAmmo("shotgun"),
      reloadProgress: weaponManager.getReloadProgress("shotgun"),
      reserveAmmo: weaponManager.getReserveAmmo("shotgun"),
    });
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

    expect(gameManager.updatePlayer).toHaveBeenCalledWith("shooter", {
      currentAmmo: weaponManager.getAmmo("laser"),
      reloadProgress: weaponManager.getReloadProgress("laser"),
      reserveAmmo: weaponManager.getReserveAmmo("laser"),
    });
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

    expect(gameManager.updatePlayer).toHaveBeenCalledWith("shooter", {
      currentAmmo: weaponManager.getAmmo("rocket"),
      reloadProgress: weaponManager.getReloadProgress("rocket"),
      reserveAmmo: initialReserve,
    });
  });
});
