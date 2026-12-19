import * as React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { GameManager } from "../../../components/GameManager";
import type { WeaponManager } from "../../../components/combat/WeaponManager";
import { CollisionSystem } from "../../../components/CollisionSystem";
import * as gameInput from "../../../lib/gameInput";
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
  /** Socket client network updates */
  socketClient: {
    emit: (event: string, data: unknown) => void;
    id?: string;
  } | null;
  /** Current player ID */
  currentPlayerId: string;
  /** Game manager player state */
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
    const myId = socketClient?.id || currentPlayerId;

    // Listen for perfect-reload event dispatched by ReloadMeter
    React.useEffect(() => {
      const handler = () => {
        const equipped = weaponManagerRef.current?.getEquipped();
        if (equipped) weaponManagerRef.current.completeReloadNow(equipped.id);
      };
      window.addEventListener("weapon-reload-perfect", handler);
      return () => window.removeEventListener("weapon-reload-perfect", handler);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Extract hooks
    const { fire } = usePlayerWeaponFire({
      cameraPosition: new THREE.Vector3(),
      camera: new THREE.Camera(),
      meshRef,
      laserBeamRef,
      laserBeamHideAtRef,
      beamMeshRef,
      beamGlowRef,
      muzzleFlashRef,
      muzzleFlashHideAtRef,
      cameraShakeRef,
      isMobile: gameInput.isMobile,
      gameManager,
      weaponManager: weaponManagerRef.current!,
      collisionSystem: collisionSystemRef.current!,
      shooterId: myId,
      canAct,
      mouseControls,
      probeFire: false,
      probeAim: null,
      gameMode: gameManager?.getGameState().mode ?? "",
    });

    const { handleKeySwitch, handleScrollSwitch, handleProbeEquip } =
      useWeaponSwitch({
        gameManager,
        weaponManager: weaponManagerRef.current,
        shooterId: myId,
        canAct,
        keysPressedRef,
        prevKeyRefs: {
          prevKey1Ref,
          prevKey2Ref,
          prevKey3Ref,
          prevKey4Ref,
          prevKey5Ref,
          prevKeyRRef,
          prevKeyTabRef,
        },
        scrollDir: 0,
        getProbeEquip: () => gameInput.testControl.equip,
      });

    const { syncAmmo } = useWeaponAmmo({
      gameManager,
      weaponManager: weaponManagerRef.current,
      shooterId: myId,
    });

    // Main frame loop
    useFrame((state) => {
      const now = Date.now();
      if (isPaused || !meshRef.current || !gameManager) return;

      // Grenade charge management
      const equippedId = weaponManagerRef.current?.getEquipped()?.id;
      const isGrenadeEquipped = equippedId === "grenade";

      if (canAct && isGrenadeEquipped) {
        if (
          mouseControls.leftClick &&
          !weaponManagerRef.current?.isCharging("grenade")
        ) {
          weaponManagerRef.current?.startCharge("grenade", now);
        }
      } else if (weaponManagerRef.current?.isCharging("grenade")) {
        // Player can no longer act, switched off grenade mid-charge — cancel silently.
        weaponManagerRef.current?.stopCharge("grenade");
      }

      // Consume scroll input on every frame
      gameInput.weaponScrollInput.direction = 0;

      // Dev/e2e probe: publish the camera so the probe can compare the
      // firing ray with the reticle. Dev builds only; null in production.
      if (import.meta.env.DEV) gameInput.testControl.camera = state.camera;

      // Dev/e2e probe: a one-shot trigger pull, consumed every frame.
      const probeFire = gameInput.testControl.fire;
      gameInput.testControl.fire = false;
      const probeEquip = gameInput.testControl.equip;
      if (probeEquip) gameInput.testControl.equip = null;

      // Handle weapon switching
      handleKeySwitch();
      handleScrollSwitch();
      handleProbeEquip();

      // Fire equipped weapon while left-click held; grenade
      // one exception — charges while held, fires on release.
      const canActNow = canAct && !isPlayerFrozenRef.current;
      if (
        ((mouseControls.leftClick || probeFire) &&
          !isGrenadeEquipped &&
          canActNow) ||
        (isGrenadeEquipped &&
          canActNow &&
          !mouseControls.leftClick &&
          weaponManagerRef.current?.isCharging("grenade"))
      ) {
        fire(now);
      }

      // Hide laser beam after visible time
      if (laserBeamRef.current && now >= laserBeamHideAtRef.current) {
        laserBeamRef.current.visible = false;
      }
      // Hide muzzle flash
      if (
        muzzleFlashRef.current &&
        muzzleFlashHideAtRef.current > 0 &&
        now >= muzzleFlashHideAtRef.current
      ) {
        muzzleFlashRef.current.visible = false;
      }

      // Continuously sync reload progress + reserve ammo
      syncAmmo();
    });

    return null;
  },
);

PlayerWeapon.displayName = "PlayerWeapon";
