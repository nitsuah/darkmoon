import * as React from "react";
import { KEY_1, KEY_2, KEY_3, KEY_4, KEY_5, KEY_R, KEY_TAB } from "../../components/utils";
import type { GameManager } from "../../../components/GameManager";

export const WEAPON_CYCLE_ORDER = [
  "laser",
  "shotgun",
  "smg",
  "rocket",
  "grenade",
] as const;

export interface UseWeaponSwitchProps {
  /** Game manager for player state updates */
  gameManager: GameManager | null;
  /** Weapon manager for equip/reload operations */
  weaponManager: {
    equip: (id: string) => boolean;
    getEquipped: () => { id: string } | null;
    getAmmo: (id: string) => number;
    isReloading: (id: string) => boolean;
    startReload: (id: string) => void;
  };
  /** Current player ID */
  shooterId: string;
  /** Whether player can act */
  canAct: boolean;
  /** Key press state ref */
  keysPressedRef: React.RefObject<Record<string, boolean>>;
  /** Previous key state refs */
  prevKeyRefs: {
    prevKey1Ref: React.RefObject<boolean>;
    prevKey2Ref: React.RefObject<boolean>;
    prevKey3Ref: React.RefObject<boolean>;
    prevKey4Ref: React.RefObject<boolean>;
    prevKey5Ref: React.RefObject<boolean>;
    prevKeyRRef: React.RefObject<boolean>;
    prevKeyTabRef: React.RefObject<boolean>;
  };
  /** Scroll input direction */
  scrollDir: number;
  /** Dev/e2e probe equip */
  probeEquip: string | null;
}

/**
 * Hook handling weapon switching/selection logic.
 * Extracted from PlayerWeapon.tsx to reduce file size.
 */
export function useWeaponSwitch({
  gameManager,
  weaponManager,
  shooterId,
  canAct,
  keysPressedRef,
  prevKeyRefs,
  scrollDir,
  probeEquip,
}: UseWeaponSwitchProps) {
  const updateWeapon = React.useCallback(
    (weaponId: string) => {
      weaponManager.equip(weaponId);
      gameManager?.updatePlayer(shooterId, {
        equippedWeaponId: weaponId,
        currentAmmo: weaponManager.getAmmo(weaponId),
      });
    },
    [gameManager, weaponManager, shooterId],
  );

  const handleKeySwitch = React.useCallback(() => {
    if (!canAct) return;

    const key1 = keysPressedRef.current[KEY_1] ?? false;
    const key2 = keysPressedRef.current[KEY_2] ?? false;
    const key3 = keysPressedRef.current[KEY_3] ?? false;
    const key4 = keysPressedRef.current[KEY_4] ?? false;
    const key5 = keysPressedRef.current[KEY_5] ?? false;
    const keyR = keysPressedRef.current[KEY_R] ?? false;
    const keyTab = keysPressedRef.current[KEY_TAB] ?? false;

    if (key1 && !prevKeyRefs.prevKey1Ref.current) updateWeapon("laser");
    if (key2 && !prevKeyRefs.prevKey2Ref.current) updateWeapon("shotgun");
    if (key3 && !prevKeyRefs.prevKey3Ref.current) updateWeapon("rocket");
    if (key4 && !prevKeyRefs.prevKey4Ref.current) updateWeapon("grenade");
    if (key5 && !prevKeyRefs.prevKey5Ref.current) updateWeapon("smg");

    if (keyR && !prevKeyRefs.prevKeyRRef.current) {
      const equipped = weaponManager.getEquipped();
      if (equipped) {
        if (weaponManager.isReloading(equipped.id)) {
          window.dispatchEvent(new CustomEvent("weapon-reload-snap"));
        } else {
          weaponManager.startReload(equipped.id);
        }
      }
    }

    if (keyTab && !prevKeyRefs.prevKeyTabRef.current) {
      const currentId = weaponManager.getEquipped()?.id;
      const idx = currentId
        ? WEAPON_CYCLE_ORDER.indexOf(
            currentId as (typeof WEAPON_CYCLE_ORDER)[number],
          )
        : -1;
      const nextId = WEAPON_CYCLE_ORDER[(idx + 1) % WEAPON_CYCLE_ORDER.length];
      updateWeapon(nextId);
    }

    // Update prev key refs (mutating refs is expected here, matches original behavior)
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKey1Ref.current = key1;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKey2Ref.current = key2;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKey3Ref.current = key3;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKey4Ref.current = key4;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKey5Ref.current = key5;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKeyRRef.current = keyR;
    // eslint-disable-next-line react-hooks/immutability
    prevKeyRefs.prevKeyTabRef.current = keyTab;
  }, [canAct, keysPressedRef, prevKeyRefs, weaponManager, updateWeapon]);

  const handleScrollSwitch = React.useCallback(() => {
    if (!canAct || scrollDir === 0) return;

    const currentId = weaponManager.getEquipped()?.id;
    const idx = currentId
      ? WEAPON_CYCLE_ORDER.indexOf(currentId as (typeof WEAPON_CYCLE_ORDER)[number])
      : -1;
    const len = WEAPON_CYCLE_ORDER.length;
    const nextIdx = scrollDir > 0 ? (idx + 1) % len : (idx - 1 + len) % len;
    const nextId = WEAPON_CYCLE_ORDER[nextIdx];
    updateWeapon(nextId);
  }, [canAct, scrollDir, weaponManager, updateWeapon]);

  const handleProbeEquip = React.useCallback(() => {
    if (probeEquip && weaponManager.equip(probeEquip)) {
      gameManager?.updatePlayer(shooterId, {
        equippedWeaponId: probeEquip,
        currentAmmo: weaponManager.getAmmo(probeEquip),
      });
    }
  }, [probeEquip, gameManager, weaponManager, shooterId]);

  return { handleKeySwitch, handleScrollSwitch, handleProbeEquip, WEAPON_CYCLE_ORDER };
}

export default useWeaponSwitch;