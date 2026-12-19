import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import { useWeaponAmmo } from "../useWeaponAmmo";

describe("useWeaponAmmo", () => {
  it("mirrors ammo, reload progress and reserve into the game manager", () => {
    const gameManager = { updatePlayer: vi.fn() };
    const weaponManager = {
      getEquipped: vi.fn(() => ({ id: "smg" })),
      getReloadProgress: vi.fn(() => 0.5),
      getAmmo: vi.fn(() => 12),
      getReserveAmmo: vi.fn(() => 90),
    };
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager: gameManager as unknown as GameManager,
        weaponManagerRef: {
          current: weaponManager as unknown as WeaponManager,
        },
        myId: "me",
      }),
    );
    result.current();
    expect(gameManager.updatePlayer).toHaveBeenCalledWith("me", {
      currentAmmo: 12,
      reloadProgress: 0.5,
      reserveAmmo: 90,
    });
  });

  it("does nothing when no weapon is equipped or no game manager", () => {
    const gameManager = { updatePlayer: vi.fn() };
    const weaponManager = { getEquipped: vi.fn(() => undefined) };
    const { result } = renderHook(() =>
      useWeaponAmmo({
        gameManager: gameManager as unknown as GameManager,
        weaponManagerRef: {
          current: weaponManager as unknown as WeaponManager,
        },
        myId: "me",
      }),
    );
    result.current();
    expect(gameManager.updatePlayer).not.toHaveBeenCalled();

    const none = renderHook(() =>
      useWeaponAmmo({
        gameManager: null,
        weaponManagerRef: {
          current: weaponManager as unknown as WeaponManager,
        },
        myId: "me",
      }),
    );
    expect(() => none.result.current()).not.toThrow();
  });
});
