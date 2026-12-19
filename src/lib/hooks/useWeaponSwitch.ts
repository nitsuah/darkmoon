import * as React from "react";
import type { GameManager } from "../../components/GameManager";
import type { WeaponManager } from "../../components/combat/WeaponManager";
import {
  KEY_1,
  KEY_2,
  KEY_3,
  KEY_4,
  KEY_5,
  KEY_R,
  KEY_TAB,
} from "../../components/utils";
import * as gameInput from "../gameInput";

export const WEAPON_CYCLE_ORDER = [
  "laser",
  "shotgun",
  "smg",
  "rocket",
  "grenade",
] as const;

interface UseWeaponSwitchParams {
  gameManager: GameManager | null;
  weaponManagerRef: React.RefObject<WeaponManager>;
  myId: string;
  keysPressedRef: React.RefObject<Record<string, boolean>>;
  prevKey1Ref: React.RefObject<boolean>;
  prevKey2Ref: React.RefObject<boolean>;
  prevKey3Ref: React.RefObject<boolean>;
  prevKey4Ref: React.RefObject<boolean>;
  prevKey5Ref: React.RefObject<boolean>;
  prevKeyRRef: React.RefObject<boolean>;
  prevKeyTabRef: React.RefObject<boolean>;
}

/**
 * Per-frame weapon switching: number-key equips, R reload/precision snap, Tab
 * and scroll-wheel cycling, plus the dev/e2e one-shot equip probe. Call the
 * returned function once per frame with the live `canActNow` value.
 */
export function useWeaponSwitch({
  gameManager,
  weaponManagerRef,
  myId,
  keysPressedRef,
  prevKey1Ref,
  prevKey2Ref,
  prevKey3Ref,
  prevKey4Ref,
  prevKey5Ref,
  prevKeyRRef,
  prevKeyTabRef,
}: UseWeaponSwitchParams) {
  return React.useCallback(
    (canActNow: boolean) => {
      if (!gameManager) return;
      // Weapon switching: rising-edge detection, gated by canActNow
      const key1 = keysPressedRef.current[KEY_1] ?? false;
      const key2 = keysPressedRef.current[KEY_2] ?? false;
      const key3 = keysPressedRef.current[KEY_3] ?? false;
      const key4 = keysPressedRef.current[KEY_4] ?? false;
      const key5 = keysPressedRef.current[KEY_5] ?? false;
      const keyR = keysPressedRef.current[KEY_R] ?? false;
      const keyTab = keysPressedRef.current[KEY_TAB] ?? false;

      // Consume scroll input on every frame so stale input never carries over
      const scrollDir = gameInput.weaponScrollInput.direction;
      gameInput.weaponScrollInput.direction = 0;

      if (canActNow) {
        if (key1 && !prevKey1Ref.current) {
          weaponManagerRef.current.equip("laser");
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: "laser",
            currentAmmo: weaponManagerRef.current.getAmmo("laser"),
          });
        }
        if (key2 && !prevKey2Ref.current) {
          weaponManagerRef.current.equip("shotgun");
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: "shotgun",
            currentAmmo: weaponManagerRef.current.getAmmo("shotgun"),
          });
        }
        if (key3 && !prevKey3Ref.current) {
          weaponManagerRef.current.equip("rocket");
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: "rocket",
            currentAmmo: weaponManagerRef.current.getAmmo("rocket"),
          });
        }
        if (key4 && !prevKey4Ref.current) {
          weaponManagerRef.current.equip("grenade");
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: "grenade",
            currentAmmo: weaponManagerRef.current.getAmmo("grenade"),
          });
        }
        if (key5 && !prevKey5Ref.current) {
          weaponManagerRef.current.equip("smg");
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: "smg",
            currentAmmo: weaponManagerRef.current.getAmmo("smg"),
          });
        }
        // Dev/e2e probe (#497): one-shot equip request
        const probeEquip = gameInput.testControl.equip;
        if (probeEquip) {
          gameInput.testControl.equip = null;
          if (weaponManagerRef.current.equip(probeEquip)) {
            gameManager?.updatePlayer(myId, {
              equippedWeaponId: probeEquip,
              currentAmmo: weaponManagerRef.current.getAmmo(probeEquip),
            });
          }
        }
        // R key: reload or precision snap
        if (keyR && !prevKeyRRef.current) {
          const equipped = weaponManagerRef.current.getEquipped();
          if (equipped) {
            if (weaponManagerRef.current.isReloading(equipped.id)) {
              // Precision reload: snap attempt dispatched; ReloadMeter handles perfect check
              window.dispatchEvent(new CustomEvent("weapon-reload-snap"));
            } else {
              weaponManagerRef.current.startReload(equipped.id);
            }
          }
        }
        // Tab key: cycle to next weapon
        if (keyTab && !prevKeyTabRef.current) {
          const currentId = weaponManagerRef.current.getEquipped()?.id;
          const idx = currentId
            ? WEAPON_CYCLE_ORDER.indexOf(
                currentId as (typeof WEAPON_CYCLE_ORDER)[number],
              )
            : -1;
          const nextId =
            WEAPON_CYCLE_ORDER[(idx + 1) % WEAPON_CYCLE_ORDER.length];
          weaponManagerRef.current.equip(nextId);
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: nextId,
            currentAmmo: weaponManagerRef.current.getAmmo(nextId),
          });
        }
        // Scroll wheel: cycle weapons
        if (scrollDir !== 0) {
          const currentId = weaponManagerRef.current.getEquipped()?.id;
          const idx = currentId
            ? WEAPON_CYCLE_ORDER.indexOf(
                currentId as (typeof WEAPON_CYCLE_ORDER)[number],
              )
            : -1;
          const len = WEAPON_CYCLE_ORDER.length;
          const nextIdx =
            scrollDir > 0 ? (idx + 1) % len : (idx - 1 + len) % len;
          const nextId = WEAPON_CYCLE_ORDER[nextIdx];
          weaponManagerRef.current.equip(nextId);
          gameManager?.updatePlayer(myId, {
            equippedWeaponId: nextId,
            currentAmmo: weaponManagerRef.current.getAmmo(nextId),
          });
        }
      }
      prevKey1Ref.current = key1;
      prevKey2Ref.current = key2;
      prevKey3Ref.current = key3;
      prevKey4Ref.current = key4;
      prevKey5Ref.current = key5;
      prevKeyRRef.current = keyR;
      prevKeyTabRef.current = keyTab;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameManager, myId],
  );
}
