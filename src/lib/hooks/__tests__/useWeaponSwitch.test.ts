import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWeaponSwitch, WEAPON_CYCLE_ORDER } from "../useWeaponSwitch";
import { WeaponManager } from "@/components/combat/WeaponManager";
import GameManager from "@/components/GameManager";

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
      probeEquip: string | null;
    }> = {},
  ) => ({
    gameManager,
    weaponManager: weaponManager as any,
    shooterId: "shooter",
    canAct: overrides.canAct ?? true,
    keysPressedRef,
    prevKeyRefs,
    scrollDir: overrides.scrollDir ?? 0,
    probeEquip: overrides.probeEquip ?? null,
  });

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

    weaponManager.equip("laser");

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

    weaponManager.equip("laser");

    keysPressedRef.current = { "tab": true };
    prevKeyRefs.prevKeyTabRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("shotgun");
    const player = gameManager.getPlayers().get("shooter");
    expect(player?.equippedWeaponId).toBe("shotgun");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("shotgun"));
  });

  it("handles scroll wheel weapon switching", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ scrollDir: 1 })));

    weaponManager.equip("laser");
    act(() => {
      result.current.handleScrollSwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("shotgun");
  });

  it("handles negative scroll direction", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ scrollDir: -1 })));

    weaponManager.equip("shotgun");
    act(() => {
      result.current.handleScrollSwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
  });

  it("does nothing when canAct is false", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ canAct: false })));

    keysPressedRef.current = { "1": true };
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()).toBeNull();
    const player = gameManager.getPlayers().get("shooter");
    expect(player?.equippedWeaponId).toBeUndefined();
  });

  it("handles probe equip", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps({ probeEquip: "rocket" })));

    act(() => {
      result.current.handleProbeEquip();
    });

    expect(weaponManager.getEquipped()?.id).toBe("rocket");
    const player = gameManager.getPlayers().get("shooter");
    expect(player?.equippedWeaponId).toBe("rocket");
    expect(player?.currentAmmo).toBe(weaponManager.getAmmo("rocket"));
  });

  it("handles reload key press", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("laser");

    keysPressedRef.current = { "r": true };
    prevKeyRefs.prevKeyRRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.isReloading("laser")).toBe(true);
  });

  it("starts reload when not reloading", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("laser");

    keysPressedRef.current = { "r": true };
    prevKeyRefs.prevKeyRRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.isReloading("laser")).toBe(true);
  });

  it("wraps around weapon cycle at end", () => {
    const { result } = renderHook(() => useWeaponSwitch(createHookProps()));

    weaponManager.equip("grenade");

    keysPressedRef.current = { "tab": true };
    prevKeyRefs.prevKeyTabRef.current = false;
    act(() => {
      result.current.handleKeySwitch();
    });

    expect(weaponManager.getEquipped()?.id).toBe("laser");
  });
});