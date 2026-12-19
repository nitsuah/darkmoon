import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWeaponSwitch, WEAPON_CYCLE_ORDER } from "../useWeaponSwitch";
import { WeaponManager } from "@/components/combat/WeaponManager";
import GameManager from "@/components/GameManager";
import type { UseWeaponSwitchProps } from "../useWeaponSwitch";

type TestWeaponManager = UseWeaponSwitchProps["weaponManager"];

describe("useWeaponSwitch", () => {
  let weaponManager: WeaponManager;
  let gameManager: GameManager;
  let keysPressedRef: { current: Record<string, boolean> };
  let prevKeyRefs: {
    prevKey1Ref: { current: boolean };
    prevKey2Ref: { current: boolean };
    prevKey3Ref: { current: boolean };
    prevKey4Ref: { current: boolean };
    prevKey5Ref: { current: boolean };
    prevKeyRRef: { current: boolean };
    prevKeyTabRef: { current: boolean };
  };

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

    keysPressedRef = { current: {} };
    prevKeyRefs = {
      prevKey1Ref: { current: false },
      prevKey2Ref: { current: false },
      prevKey3Ref: { current: false },
      prevKey4Ref: { current: false },
      prevKey5Ref: { current: false },
      prevKeyRRef: { current: false },
      prevKeyTabRef: { current: false },
    };
  });

  const createHookProps = (
    overrides: Partial<{
      canAct: boolean;
      scrollDir: number;
      getProbeEquip: () => string | null;
    }> = {},
  ) => ({
    gameManager,
    weaponManager: weaponManager as TestWeaponManager,
    shooterId: "shooter",
    canAct: overrides.canAct ?? true,
    keysPressedRef,
    prevKeyRefs,
    scrollDir: overrides.scrollDir ?? 0,
    getProbeEquip: overrides.getProbeEquip ?? (() => null),
  });

  // Helper to set ammo for testing (simulate firing)
  const setAmmo = (weaponId: string, ammo: number) => {
    // Access private ammoMap for testing
    (weaponManager as unknown as { ammoMap: Map<string, number> }).ammoMap.set(
      weaponId,
      ammo,
    );
  };

  it("returns handler functions", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    expect(result.current.handleKeySwitch).toBeDefined();
    expect(result.current.handleScrollSwitch).toBeDefined();
    expect(result.current.handleProbeEquip).toBeDefined();
  });

  it("exports WEAPON_CYCLE_ORDER constant", () => {
    expect(WEAPON_CYCLE_ORDER).toEqual([
      "laser",
      "shotgun",
      "smg",
      "rocket",
      "grenade",
    ]);
  });

  it("equips weapon on key press", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    keysPressedRef.current = { "1": true };
    prevKeyRefs.prevKey1Ref.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
    const player = gameManager.getPlayers().get("shooter");
    expect(player?.equippedWeaponId).toBe("laser");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("laser"));
  });

  it("cycles through weapons with Tab", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    keysPressedRef.current = { "tab": true };
    prevKeyRefs.prevKeyTabRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("smg");
    const player = gameManager.getPlayers().get("shooter");
    expect(player?.equippedWeaponId).toBe("smg");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("smg"));
  });

  it("wraps around weapon cycle at end", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("grenade");
    setAmmo("grenade", 3);

    keysPressedRef.current = { "tab": true };
    prevKeyRefs.prevKeyTabRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
  });

  it("handles scroll wheel weapon switching", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ scrollDir: 1 })));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);
    act(() => {
      result.current.handleScrollSwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("smg");
  });

  it("handles negative scroll direction", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ scrollDir: -1 })));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);
    act(() => {
      result.current.handleScrollSwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
  });

  it("does not switch weapon when canAct is false", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ canAct: false })));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    keysPressedRef.current = { "1": true };
    prevKeyRefs.prevKey1Ref.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    // Weapon should remain unchanged when canAct is false
    expect(weaponManager.getEquipped()?.id).toBe("shotgun");
  });

  it("handles reload key press", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    keysPressedRef.current = { "r": true };
    prevKeyRefs.prevKeyRRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.isReloading("shotgun")).toBe(true);
  });

  it("starts reload when not reloading", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);

    keysPressedRef.current = { "r": true };
    prevKeyRefs.prevKeyRRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.isReloading("shotgun")).toBe(true);
  });

  it("snaps reload when already reloading", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("shotgun");
    setAmmo("shotgun", 3);
    weaponManager.startReload("shotgun");

    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    keysPressedRef.current = { "r": true };
    prevKeyRefs.prevKeyRRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "weapon-reload-snap" }),
    );
  });

  it("handles probe equip", () => {
    renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("laser");

    const { result: result2 } = renderHook(() =>
      useWeaponSwitch(createHookProps({ getProbeEquip: () => "rocket" })),
    );

    act(() => {
      result2.current.handleProbeEquip();
    });

    expect(weaponManager.getEquipped()?.id).toBe("rocket");
  });

  it("ignores probe equip when getProbeEquip returns null", () => {
    renderHook(() => useWeaponSwitch(createHookProps({ getProbeEquip: () => null })));

    weaponManager.equip("laser");

    const { result: result2 } = renderHook(() =>
      useWeaponSwitch(createHookProps({ getProbeEquip: () => null })),
    );

    act(() => {
      result2.current.handleProbeEquip();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
  });
});
