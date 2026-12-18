import * as React from "react";
import * as THREE from "three";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import { CollisionSystem } from "../../../components/CollisionSystem";
import { usePlayerWeaponFire } from "../../../lib/hooks/usePlayerWeaponFire";
import { useWeaponSwitch } from "../../../lib/hooks/useWeaponSwitch";
import { useWeaponAmmo } from "../../../lib/hooks/useWeaponAmmo";

interface PlayerWeaponProps {
  /** Player mesh ref */
  meshRef: React.RefObject<THREE.Group | null>;
  /** Camera horizontal rotation (yaw) */
  cameraHorizontal: number;
  /** Mouse controls state */
  mouseControls: {
    leftClick: boolean;
    rightClick: boolean;
    middleClick: boolean;
    mouseX: number;
    mouseY: number;
  };
  /** Key press state */
  keysPressedRef: React.RefObject<Record<string, boolean>>;
  /** Socket client for network updates */
  socketClient: {
    emit: (event: string, data: unknown) => void;
    id?: string;
  } | null;
  /** Current player ID */
  currentPlayerId: string;
  /** Game manager for player state */
  gameManager: GameManager | null;
  /** Viewport size */
  size: { width: number; height: number };
  /** Whether game is paused */
  isPaused: boolean;
  /** Weapon manager ref */
  weaponManagerRef: React.RefObject<WeaponManager>;
  /** Laser beam ref for visual effect */
  laserBeamRef: React.RefObject<THREE.Group>;
  /** Laser beam hide timestamp ref */
  laserBeamHideAtRef: React.RefObject<number>;
  /** Beam mesh ref */
  beamMeshRef: React.RefObject<THREE.Mesh>;
  /** Beam glow ref */
  beamGlowRef: React.RefObject<THREE.Mesh>;
  /** Muzzle flash ref */
  muzzleFlashRef: React.RefObject<THREE.PointLight | null>;
  /** Muzzle flash hide timestamp ref */
  muzzleFlashHideAtRef: React.RefObject<number>;
  /** Camera shake ref */
  cameraShakeRef: React.RefObject<THREE.Vector3>;
  /** Previous key state refs */
  prevKey1Ref: React.RefObject<boolean>;
  prevKey2Ref: React.RefObject<boolean>;
  prevKey3Ref: React.RefObject<boolean>;
  prevKey4Ref: React.RefObject<boolean>;
  prevKey5Ref: React.RefObject<boolean>;
  prevKeyRRef: React.RefObject<boolean>;
  prevKeyTabRef: React.RefObject<boolean>;
  /** Whether player can act (not respawning, not frozen) */
  canAct: boolean;
  /** Collision system ref for hit detection */
  collisionSystemRef: React.RefObject<CollisionSystem>;
  /** Player frozen ref */
  isPlayerFrozenRef: React.RefObject<boolean>;
}

export const PlayerWeapon = React.memo(
  ({
    meshRef,
    mouseControls,
    keysPressedRef,
    socketClient,
    currentPlayerId,
    gameManager,
    isPaused,
    weaponManagerRef,
    laserBeamRef,
    laserBeamHideAtRef,
    beamMeshRef,
    beamGlowRef,
    muzzleFlashRef,
    muzzleFlashHideAtRef,
    cameraShakeRef,
    prevKey1Ref,
    prevKey2Ref,
    prevKey3Ref,
    prevKey4Ref,
    prevKey5Ref,
    prevKeyRRef,
    prevKeyTabRef,
    canAct,
    collisionSystemRef,
    isPlayerFrozenRef,
  }: PlayerWeaponProps) => {
    // Weapon fire/reload logic (laser, shotgun, smg, rocket, grenade, camera shake, muzzle flash, laser beam VFX)
    usePlayerWeaponFire({
      meshRef,
      cameraHorizontal,
      mouseControls,
      keysPressedRef,
      socketClient,
      currentPlayerId,
      gameManager,
      isPaused,
      weaponManagerRef,
      laserBeamRef,
      laserBeamHideAtRef,
      beamMeshRef,
      beamGlowRef,
      muzzleFlashRef,
      muzzleFlashHideAtRef,
      cameraShakeRef,
      canAct,
      collisionSystemRef,
      isPlayerFrozenRef,
    });

    // Weapon switching/selection logic (KEY_1-5, KEY_TAB, scroll wheel, WEAPON_CYCLE_ORDER)
    useWeaponSwitch({
      keysPressedRef,
      socketClient,
      currentPlayerId,
      gameManager,
      weaponManagerRef,
      canAct,
      isPlayerFrozenRef,
      prevKey1Ref,
      prevKey2Ref,
      prevKey3Ref,
      prevKey4Ref,
      prevKey5Ref,
      prevKeyRRef,
      prevKeyTabRef,
    });

    // Ammo/reserve management (continuous sync to gameManager)
    useWeaponAmmo({
      currentPlayerId,
      socketClient,
      gameManager,
      weaponManagerRef,
      canAct,
      isPlayerFrozenRef,
    });

    return null;
  },
);

PlayerWeapon.displayName = "PlayerWeapon";