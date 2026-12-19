import * as React from "react";
import type { GameManager } from "@/components/GameManager";

export interface UseWeaponAmmoProps {
  /** Game manager for player state updates */
  gameManager: GameManager | null;
  /** Weapon manager for ammo/reserve queries */
  weaponManager: {
    getEquipped: () => { id: string } | null;
    getAmmo: (id: string) => number | null;
    getReloadProgress: (id: string) => number | null;
    getReserveAmmo: (id: string) => number | null | undefined;
  };
  /** Current player ID */
  shooterId: string;
}

/**
 * Hook handling ammo/reserve management and continuous sync.
 * Extracted from PlayerWeapon.tsx to reduce file size.
 */
export function useWeaponAmmo({
  gameManager,
  weaponManager,
  shooterId,
}: UseWeaponAmmoProps) {
  const syncAmmo = React.useCallback(() => {
    const equipped = weaponManager.getEquipped();
    if (equipped && gameManager) {
      const rp = weaponManager.getReloadProgress(equipped.id);
      const ammo = weaponManager.getAmmo(equipped.id);
      const reserve = weaponManager.getReserveAmmo(equipped.id);
      gameManager.updatePlayer(shooterId, {
        currentAmmo: ammo,
        reloadProgress: rp,
        reserveAmmo: reserve,
      });
    }
  }, [gameManager, weaponManager, shooterId]);

  return { syncAmmo };
}

export default useWeaponAmmo;
