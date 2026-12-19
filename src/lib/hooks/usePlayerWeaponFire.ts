import * as React from "react";
import * as THREE from "three";
import type { GameManager } from "../../components/GameManager";
import type { WeaponManager } from "../../components/combat/WeaponManager";
import type { CollisionSystem } from "../../components/CollisionSystem";
import { processFiring } from "./usePlayerWeapon";
import { shotOriginOnAimRay } from "../aimOrigin";
import * as gameInput from "../gameInput";

const LASER_BEAM_VISIBLE_MS = 250;

/**
 * Secure random utility for visual effects (non-cryptographic).
 * Uses crypto.getRandomValues() to avoid CodeQL insecure-randomness alerts.
 * These are for visual camera shake only, not security-sensitive operations.
 */
function secureRandom(): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] / 0x100000000;
}

interface UsePlayerWeaponFireParams {
  gameManager: GameManager | null;
  weaponManagerRef: React.RefObject<WeaponManager>;
  collisionSystemRef: React.RefObject<CollisionSystem>;
  myId: string;
  meshRef: React.RefObject<THREE.Group | null>;
  laserBeamRef: React.RefObject<THREE.Group>;
  laserBeamHideAtRef: React.RefObject<number>;
  beamMeshRef: React.RefObject<THREE.Mesh>;
  beamGlowRef: React.RefObject<THREE.Mesh>;
  muzzleFlashRef: React.RefObject<THREE.PointLight | null>;
  muzzleFlashHideAtRef: React.RefObject<number>;
  cameraShakeRef: React.RefObject<THREE.Vector3>;
}

/**
 * Returns the per-frame fire routine: aim resolution (reticle ray, probe aim,
 * mobile aim assist), grenade throw, standard hitscan firing, beam / muzzle /
 * shake effects and the HUD ammo sync. The caller decides *whether* to fire.
 */
export function usePlayerWeaponFire({
  gameManager,
  weaponManagerRef,
  collisionSystemRef,
  myId,
  meshRef,
  laserBeamRef,
  laserBeamHideAtRef,
  beamMeshRef,
  beamGlowRef,
  muzzleFlashRef,
  muzzleFlashHideAtRef,
  cameraShakeRef,
}: UsePlayerWeaponFireParams) {
  // Per-instance scratch objects reused per frame to avoid GC churn
  const _fireOrigin = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const _raycaster = React.useRef<THREE.Raycaster>(new THREE.Raycaster());
  const _ndc = React.useRef<THREE.Vector2>(new THREE.Vector2());
  const _fireDir = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const _tempVec = React.useRef<THREE.Vector3>(new THREE.Vector3());
  const _tempVec2 = React.useRef<THREE.Vector3>(new THREE.Vector3());

  return React.useCallback(
    (camera: THREE.Camera, now: number, isGrenadeEquipped: boolean) => {
      if (!gameManager || !meshRef.current) return;
      // Reuse scratch objects to avoid per-frame GC churn
      _fireOrigin.current.copy(meshRef.current.position);
      _fireOrigin.current.y += 1;

      // Always fire from crosshair center (NDC 0,0) for accurate aiming
      _raycaster.current.setFromCamera(_ndc.current.set(0, 0), camera);
      _fireDir.current.copy(_raycaster.current.ray.direction);

      // Dev/e2e probe (#497): aim straight from the muzzle at a world point.
      const probeAim = gameInput.testControl.aimPoint?.();
      if (probeAim) {
        _fireDir.current
          .set(probeAim.x, probeAim.y, probeAim.z)
          .sub(_fireOrigin.current)
          .normalize();
      }

      let aimAssisted = false;

      // Mobile aim assist: snap toward the nearest enemy within a 20° cone
      if (gameInput.isMobile && gameManager) {
        const AIM_CONE = Math.cos(Math.PI / 9); // cos(20°)
        let bestDistance = Infinity;
        let bestDir: THREE.Vector3 | null = null;
        gameManager.getPlayers().forEach((p, id) => {
          if (id === myId || !p.position || p.respawnAt !== undefined) return;
          const toTarget = _tempVec2.current
            .set(p.position[0], p.position[1] + 1, p.position[2])
            .sub(_fireOrigin.current);
          const dist = toTarget.length();
          toTarget.normalize();
          const dot = toTarget.dot(_fireDir.current);
          if (dot >= AIM_CONE && dist < bestDistance) {
            bestDistance = dist;
            bestDir = toTarget.clone();
          }
        });
        if (bestDir) {
          _fireDir.current.copy(bestDir);
          aimAssisted = true;
        }
      }

      // A reticle-aimed shot starts on the camera ray. Preserve muzzle starts
      // for probe aim, mobile aim assist, and grenades.
      if (!probeAim && !aimAssisted && !isGrenadeEquipped) {
        _fireOrigin.current.copy(
          shotOriginOnAimRay(
            _fireOrigin.current,
            camera.position,
            _fireDir.current,
          ),
        );
      }

      // Grenade: dispatch projectile event instead of instant raycast
      if (isGrenadeEquipped) {
        const heldMs = weaponManagerRef.current.stopCharge("grenade") ?? 0;
        const maxChargeMs =
          weaponManagerRef.current.getEquipped()?.maxChargeTimeMs ?? 1;
        const chargeProgress = Math.min(1, heldMs / maxChargeMs);
        const firedWeapon = weaponManagerRef.current.fire(myId, now);
        if (firedWeapon) {
          const flatDir = _tempVec.current
            .set(_fireDir.current.x, 0, _fireDir.current.z)
            .normalize();
          const pitchLen = Math.sqrt(
            _fireDir.current.x * _fireDir.current.x +
              _fireDir.current.z * _fireDir.current.z,
          );
          const launchAngle = Math.max(
            0.1,
            Math.atan2(_fireDir.current.y, pitchLen),
          );
          window.dispatchEvent(
            new window.CustomEvent("grenade-throw", {
              detail: {
                origin: _fireOrigin.current.clone(),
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
        // Skip standard fire path for grenade
      } else {
        const fireResult = processFiring({
          origin: _fireOrigin.current,
          direction: _fireDir.current,
          shooterId: myId,
          gameManager,
          weaponManager: weaponManagerRef.current,
          collisionSystem: collisionSystemRef.current,
          now,
        });

        // Gallery mode: dispatch hit event for shooting gallery targets
        if (
          gameManager.getGameState().mode === "shooting_gallery" &&
          fireResult
        ) {
          window.dispatchEvent(
            new window.CustomEvent("gallery-fire", {
              detail: {
                originX: camera.position.x,
                originY: camera.position.y,
                originZ: camera.position.z,
                dirX: _fireDir.current.x,
                dirY: _fireDir.current.y,
                dirZ: _fireDir.current.z,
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

          // Shotgun: dispatch cone event, skip single beam
          if (wid === "shotgun") {
            window.dispatchEvent(
              new window.CustomEvent("shotgun-pellets-fired", {
                detail: {
                  origin: _fireOrigin.current.clone(),
                  direction: _fireDir.current.clone(),
                  range: fireResult.weapon.range,
                  spreadAngle: fireResult.weapon.spreadAngle ?? 0.28,
                  pelletCount: fireResult.weapon.pelletCount ?? 6,
                },
              }),
            );
          }

          if (wid === "shotgun") {
            // Suppress single-beam for shotgun (cone VFX handles visuals)
          } else {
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
              .copy(_fireOrigin.current)
              .add(
                _tempVec.current
                  .copy(_fireDir.current)
                  .multiplyScalar(beamLength / 2),
              );
            laserBeamRef.current.rotation.y = Math.atan2(
              _fireDir.current.x,
              _fireDir.current.z,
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
          } // end else (non-shotgun beam)

          // Camera shake per weapon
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
          // Muzzle flash
          if (muzzleFlashRef.current) {
            muzzleFlashRef.current.position.copy(_fireOrigin.current);
            muzzleFlashRef.current.visible = true;
            muzzleFlashHideAtRef.current = now + 55;
          }
          // Sync ammo + reload progress to HUD
          const remainingAmmo = weaponManagerRef.current.getAmmo(wid);
          const reloadProgress =
            weaponManagerRef.current.getReloadProgress(wid);
          gameManager?.updatePlayer(myId, {
            currentAmmo: remainingAmmo,
            reloadProgress,
          });
        }
        if (fireResult && fireResult.hit && typeof window !== "undefined") {
          window.dispatchEvent(new window.Event("player-hit-landed"));
          const hitPos = _tempVec.current
            .copy(_fireOrigin.current)
            .add(
              _tempVec2.current
                .copy(_fireDir.current)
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
          // Explosion VFX for splash weapons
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
      } // end else (non-grenade weapons)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameManager, myId],
  );
}
