import { shotOriginOnAimRay } from "../aimOrigin";
import * as React from "react";
import * as THREE from "three";
import { processFiring, type FireParams } from "./usePlayerWeapon";

const LASER_BEAM_VISIBLE_MS = 250;

export interface UsePlayerWeaponFireProps {
  /** Current camera position */
  cameraPosition: THREE.Vector3;
  /** Current camera */
  camera: THREE.Camera;
  /** Player mesh ref for fire origin */
  meshRef: React.RefObject<THREE.Group | null>;
  /** Laser beam ref for visual effect */
  laserBeamRef: React.RefObject<THREE.Group | null>;
  /** Laser beam hide timestamp ref */
  laserBeamHideAtRef: React.RefObject<number>;
  /** Beam mesh ref */
  beamMeshRef: React.RefObject<THREE.Mesh | null>;
  /** Beam glow ref */
  beamGlowRef: React.RefObject<THREE.Mesh | null>;
  /** Muzzle flash ref */
  muzzleFlashRef: React.RefObject<THREE.PointLight | null>;
  /** Muzzle flash hide timestamp ref */
  muzzleFlashHideAtRef: React.RefObject<number>;
  /** Camera shake ref */
  cameraShakeRef: React.RefObject<THREE.Vector3>;
  /** Whether player is on mobile */
  isMobile: boolean;
  /** Game manager for player state */
  gameManager: FireParams["gameManager"];
  /** Weapon manager for firing */
  weaponManager: FireParams["weaponManager"];
  /** Collision system for hit detection */
  collisionSystem: FireParams["collisionSystem"];
  /** Current player ID */
  shooterId: string;
  /** Whether player can act (not respawning, not frozen) */
  canAct: boolean;
  /** Mouse controls state */
  mouseControls: {
    leftClick: boolean;
    rightClick: boolean;
    middleClick: boolean;
    mouseX: number;
    mouseY: number;
  };
  /** Dev/e2e probe fire */
  probeFire: boolean;
  /** Dev/e2e probe aim point */
  probeAim: (() => THREE.Vector3) | null;
  /** Game state mode */
  gameMode: string;
}

/**
 * Hook handling weapon fire/reload logic and visual effects.
 * Extracted from PlayerWeapon.tsx to reduce file size.
 */
export function usePlayerWeaponFire({
  cameraPosition,
  camera,
  meshRef,
  laserBeamRef,
  laserBeamHideAtRef,
  beamMeshRef,
  beamGlowRef,
  muzzleFlashRef,
  muzzleFlashHideAtRef,
  cameraShakeRef,
  isMobile,
  gameManager,
  weaponManager,
  collisionSystem,
  shooterId,
  canAct,
  mouseControls,
  probeFire,
  probeAim,
  gameMode,
}: UsePlayerWeaponFireProps) {
  // Per-instance scratch objects reused per frame to avoid GC churn
  const fireOrigin = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const raycaster = React.useRef<THREE.Raycaster>(new THREE.Raycaster());
  const ndc = React.useRef<THREE.Vector2>(new THREE.Vector2());
  const fireDir = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const tempVec = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const tempVec2 = React.useRef<THREE.Vector3>(new THREE.Vector3());

  // Secure random for camera shake (non-cryptographic)
  function secureRandom(): number {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] / 0x100000000;
  }

  const fire = React.useCallback(
    (now: number) => {
      if (!canAct || !meshRef.current || !gameManager) return;

      const equipped = weaponManager.getEquipped();
      const isGrenadeEquipped = equipped?.id === "grenade";

      // Grenade charge management: hold LMB to charge, release LMB to throw
      if (isGrenadeEquipped && canAct) {
        if (mouseControls.leftClick && !weaponManager.isCharging("grenade")) {
          weaponManager.startCharge("grenade", now);
        }
      } else if (weaponManager.isCharging("grenade")) {
        weaponManager.stopCharge("grenade");
      }

      const grenadeReleaseFire =
        isGrenadeEquipped &&
        canAct &&
        !mouseControls.leftClick &&
        weaponManager.isCharging("grenade");

      if (
        ((mouseControls.leftClick || probeFire) &&
          !isGrenadeEquipped &&
          canAct) ||
        grenadeReleaseFire
      ) {
        fireOrigin.current.copy(meshRef.current.position);
        fireOrigin.current.y += 1;

        raycaster.current.setFromCamera(ndc.current.set(0, 0), camera);
        fireDir.current.copy(raycaster.current.ray.direction);

        if (probeAim) {
          const aimPoint = probeAim();
          fireDir.current
            .set(aimPoint.x, aimPoint.y, aimPoint.z)
            .sub(fireOrigin.current)
            .normalize();
        }

        let aimAssisted = false;

        if (isMobile && gameManager) {
          const AIM_CONE = Math.cos(Math.PI / 9);
          let bestDistance = Infinity;
          let bestDir: THREE.Vector3 | null = null;
          gameManager.getPlayers().forEach((p, id) => {
            if (id === shooterId || !p.position || p.respawnAt !== undefined)
              return;
            const toTarget = tempVec2.current
              .set(p.position[0], p.position[1] + 1, p.position[2])
              .sub(fireOrigin.current);
            const dist = toTarget.length();
            toTarget.normalize();
            const dot = toTarget.dot(fireDir.current);
            if (dot >= AIM_CONE && dist < bestDistance) {
              bestDistance = dist;
              bestDir = toTarget.clone();
            }
          });
          if (bestDir) {
            fireDir.current.copy(bestDir);
            aimAssisted = true;
          }
        }

        if (!probeAim && !aimAssisted && !isGrenadeEquipped) {
          fireOrigin.current.copy(
            shotOriginOnAimRay(
              fireOrigin.current,
              cameraPosition,
              fireDir.current,
            ),
          );
        }

        if (isGrenadeEquipped) {
          const heldMs = weaponManager.stopCharge("grenade") ?? 0;
          const maxChargeMs = equipped?.maxChargeTimeMs ?? 1;
          const chargeProgress = Math.min(1, heldMs / maxChargeMs);
          const firedWeapon = weaponManager.fire(shooterId, now);
          if (firedWeapon) {
            const flatDir = tempVec.current
              .set(fireDir.current.x, 0, fireDir.current.z)
              .normalize();
            const pitchLen = Math.sqrt(
              fireDir.current.x * fireDir.current.x +
                fireDir.current.z * fireDir.current.z,
            );
            const launchAngle = Math.max(
              0.1,
              Math.atan2(fireDir.current.y, pitchLen),
            );
            window.dispatchEvent(
              new window.CustomEvent("grenade-throw", {
                detail: {
                  origin: fireOrigin.current.clone(),
                  direction: flatDir.clone(),
                  launchAngle,
                  chargeProgress: Math.max(0.35, chargeProgress),
                },
              }),
            );
            window.dispatchEvent(
              new window.CustomEvent("weapon-fired", {
                detail: { weaponId: "grenade" },
              }),
            );
          }
        } else {
          const fireResult = processFiring({
            origin: fireOrigin.current,
            direction: fireDir.current,
            shooterId,
            gameManager,
            weaponManager,
            collisionSystem,
            now,
          });

          if (gameMode === "shooting_gallery" && fireResult) {
            window.dispatchEvent(
              new window.CustomEvent("gallery-fire", {
                detail: {
                  originX: cameraPosition.x,
                  originY: cameraPosition.y,
                  originZ: cameraPosition.z,
                  dirX: fireDir.current.x,
                  dirY: fireDir.current.y,
                  dirZ: fireDir.current.z,
                  range: 80,
                },
              }),
            );
          }

          if (fireResult && typeof window !== "undefined") {
            window.dispatchEvent(
              new window.CustomEvent("weapon-fired", {
                detail: { weaponId: fireResult.weapon.id },
              }),
            );
          }

          if (fireResult && laserBeamRef.current) {
            const beamLength =
              fireResult.hit?.distance ?? fireResult.weapon.range;
            const wid = fireResult.weapon.id;

            if (wid === "shotgun") {
              window.dispatchEvent(
                new window.CustomEvent("shotgun-pellets-fired", {
                  detail: {
                    origin: fireOrigin.current.clone(),
                    direction: fireDir.current.clone(),
                    range: fireResult.weapon.range,
                    spreadAngle: fireResult.weapon.spreadAngle ?? 0.28,
                    pelletCount: fireResult.weapon.pelletCount ?? 6,
                  },
                }),
              );
            }

            if (wid !== "shotgun") {
              const beamHalfWidth =
                wid === "rocket" || wid === "grenade"
                  ? 0.2
                  : wid === "smg"
                    ? 0.04
                    : 0.04;
              const beamColor =
                wid === "rocket"
                  ? "#ff1100"
                  : wid === "grenade"
                    ? "#44ff00"
                    : wid === "smg"
                      ? "#ff44cc"
                      : "#33ffe6";
              laserBeamRef.current.visible = true;
              laserBeamRef.current.position
                .copy(fireOrigin.current)
                .add(
                  tempVec.current
                    .copy(fireDir.current)
                    .multiplyScalar(beamLength / 2),
                );
              laserBeamRef.current.rotation.y = Math.atan2(
                fireDir.current.x,
                fireDir.current.z,
              );
              laserBeamRef.current.scale.set(
                beamHalfWidth / 0.04,
                beamHalfWidth / 0.04,
                beamLength,
              );
              laserBeamHideAtRef.current = now + LASER_BEAM_VISIBLE_MS;
              if (beamMeshRef.current) {
                (
                  beamMeshRef.current.material as THREE.MeshBasicMaterial
                ).color.set(beamColor);
              }
              if (beamGlowRef.current) {
                (
                  beamGlowRef.current.material as THREE.MeshBasicMaterial
                ).color.set(beamColor);
              }
            }

            const shakeAmt =
              wid === "shotgun"
                ? 0.11
                : wid === "rocket"
                  ? 0.09
                  : wid === "grenade"
                    ? 0.07
                    : wid === "smg"
                      ? 0.03
                      : 0.04;
            cameraShakeRef.current.set(
              (secureRandom() - 0.5) * shakeAmt,
              (0.3 + secureRandom() * 0.5) * shakeAmt,
              (secureRandom() - 0.5) * shakeAmt * 0.3,
            );
            if (muzzleFlashRef.current) {
              muzzleFlashRef.current.position.copy(fireOrigin.current);
              muzzleFlashRef.current.visible = true;
              muzzleFlashHideAtRef.current = now + 55;
            }
            const remainingAmmo = weaponManager.getAmmo(wid);
            const reloadProgress = weaponManager.getReloadProgress(wid);
            gameManager.updatePlayer(shooterId, {
              currentAmmo: remainingAmmo,
              reloadProgress,
            });
          }
          if (fireResult && fireResult.hit && typeof window !== "undefined") {
            window.dispatchEvent(new window.Event("player-hit-landed"));
            const hitPos = tempVec.current
              .copy(fireOrigin.current)
              .add(
                tempVec2.current
                  .copy(fireDir.current)
                  .multiplyScalar(fireResult.hit.distance),
              );
            window.dispatchEvent(
              new window.CustomEvent("damage-number", {
                detail: {
                  x: hitPos.x,
                  y: hitPos.y + 1.0,
                  z: hitPos.z,
                  damage: fireResult.weapon.damage,
                },
              }),
            );
            if (fireResult.weapon.splashRadius) {
              window.dispatchEvent(
                new window.CustomEvent("weapon-explosion", {
                  detail: {
                    x: hitPos.x,
                    y: hitPos.y,
                    z: hitPos.z,
                    radius: fireResult.weapon.splashRadius,
                  },
                }),
              );
            }
          }
        }
      }
    },
    [
      canAct,
      meshRef,
      gameManager,
      weaponManager,
      collisionSystem,
      shooterId,
      mouseControls,
      probeFire,
      probeAim,
      camera,
      cameraPosition,
      isMobile,
      laserBeamRef,
      laserBeamHideAtRef,
      beamMeshRef,
      beamGlowRef,
      muzzleFlashRef,
      muzzleFlashHideAtRef,
      cameraShakeRef,
      gameMode,
    ],
  );

  return { fire };
}

export default usePlayerWeaponFire;
