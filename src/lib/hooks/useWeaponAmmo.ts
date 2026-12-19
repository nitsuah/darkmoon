import * as React from "react";
import type { GameManager } from "../../components/GameManager";
import type { WeaponManager } from "../../components/combat/WeaponManager";

interface UseWeaponAmmoParams {
  gameManager: GameManager | null;
  weaponManagerRef: React.RefObject<WeaponManager>;
  myId: string;
}

/**
 * Returns a per-frame function that mirrors reload progress, current ammo and
 * reserve ammo of the equipped weapon into the game manager (HUD source).
 */
export function useWeaponAmmo({
  gameManager,
  weaponManagerRef,
  myId,
}: UseWeaponAmmoParams) {
  return React.useCallback(
    () => {
      if (!gameManager) return;
      const equipped = weaponManagerRef.current.getEquipped();
      if (equipped) {
        const rp = weaponManagerRef.current.getReloadProgress(equipped.id);
        const ammo = weaponManagerRef.current.getAmmo(equipped.id);
        const reserve = weaponManagerRef.current.getReserveAmmo(equipped.id);
        gameManager?.updatePlayer(myId, {
          currentAmmo: ammo,
          reloadProgress: rp,
          reserveAmmo: reserve,
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameManager, myId],
  );
}
