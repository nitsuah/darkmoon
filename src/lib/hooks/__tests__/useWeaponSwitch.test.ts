import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import * as gameInput from "../../gameInput";
import { useWeaponSwitch } from "../useWeaponSwitch";

function setup(keys: Record<string, boolean> = {}) {
  let equipped = "laser";
  const weaponManager = {
    equip: vi.fn((id: string) => {
      equipped = id;
      return true;
    }),
    getEquipped: vi.fn(() => ({ id: equipped })),
    getAmmo: vi.fn(() => 7),
    isReloading: vi.fn(() => false),
    startReload: vi.fn(),
  };
  const gameManager = { updatePlayer: vi.fn() };
  const prev = {
    prevKey1Ref: { current: false },
    prevKey2Ref: { current: false },
    prevKey3Ref: { current: false },
    prevKey4Ref: { current: false },
    prevKey5Ref: { current: false },
    prevKeyRRef: { current: false },
    prevKeyTabRef: { current: false },
  };
  const keysPressedRef = { current: keys };
  const { result } = renderHook(() =>
    useWeaponSwitch({
      gameManager: gameManager as unknown as GameManager,
      weaponManagerRef: {
        current: weaponManager as unknown as WeaponManager,
      },
      myId: "me",
      keysPressedRef,
      ...prev,
    }),
  );
  return { result, weaponManager, gameManager, prev, keysPressedRef };
}

describe("useWeaponSwitch", () => {
  beforeEach(() => {
    gameInput.weaponScrollInput.direction = 0;
    gameInput.testControl.equip = null;
  });

  it("equips on the rising edge of a number key only", () => {
    const { result, weaponManager, gameManager, prev } = setup({ "2": true });
    result.current(true);
    expect(weaponManager.equip).toHaveBeenCalledWith("shotgun");
    expect(gameManager.updatePlayer).toHaveBeenCalledWith("me", {
      equippedWeaponId: "shotgun",
      currentAmmo: 7,
    });
    expect(prev.prevKey2Ref.current).toBe(true);

    weaponManager.equip.mockClear();
    result.current(true);
    expect(weaponManager.equip).not.toHaveBeenCalled();
  });

  it("does not switch when the player cannot act but still tracks keys", () => {
    const { result, weaponManager, prev } = setup({ "1": true });
    result.current(false);
    expect(weaponManager.equip).not.toHaveBeenCalled();
    expect(prev.prevKey1Ref.current).toBe(true);
  });

  it("cycles with Tab and wraps around", () => {
    const { result, weaponManager } = setup({ tab: true });
    result.current(true);
    expect(weaponManager.equip).toHaveBeenCalledWith("shotgun");
  });

  it("consumes scroll input every frame and cycles when allowed", () => {
    const { result, weaponManager } = setup();
    gameInput.weaponScrollInput.direction = -1;
    result.current(true);
    expect(weaponManager.equip).toHaveBeenCalledWith("grenade");
    expect(gameInput.weaponScrollInput.direction).toBe(0);

    weaponManager.equip.mockClear();
    gameInput.weaponScrollInput.direction = 1;
    result.current(false);
    expect(weaponManager.equip).not.toHaveBeenCalled();
    expect(gameInput.weaponScrollInput.direction).toBe(0);
  });

  it("applies and clears the one-shot probe equip", () => {
    const { result, weaponManager } = setup();
    gameInput.testControl.equip = "smg";
    result.current(true);
    expect(weaponManager.equip).toHaveBeenCalledWith("smg");
    expect(gameInput.testControl.equip).toBeNull();
  });
});
