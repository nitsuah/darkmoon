import { useCallback, useRef } from "react";
import * as THREE from "three";
import type { SoloSceneProps } from "./SoloScene.types";
import type { BotConfig as FullBotConfig } from "../../../components/characters/useBotAI";
import { WeaponManager } from "../../../components/combat/WeaponManager";
import { getSoundManager } from "../../../components/SoundManager";

type UseBotWeaponsOptions = Pick<
  SoloSceneProps,
  "gameManager" | "gameState" | "currentPlayerId" | "collisionSystemRef"
> & {
  effectiveBot1Config: FullBotConfig;
  effectiveBot2Config: FullBotConfig;
  effectiveBot3Config: FullBotConfig;
  effectiveBot4Config: FullBotConfig;
};

/** Weapons for the four Solo bots: returns the callback that fires one bot's weapon at a target. */
export function useBotWeapons({
  gameManager,
  gameState,
  currentPlayerId,
  collisionSystemRef,
  effectiveBot1Config,
  effectiveBot2Config,
  effectiveBot3Config,
  effectiveBot4Config,
}: UseBotWeaponsOptions) {
  // Each bot gets its own WeaponManager so they can use different weapons.
  // Bot-1: SMG (rapid-fire spray), Bot-2: Rocket Launcher, Bot-3: Frag Grenade, Bot-4: Laser.
  const bot1WeaponsRef = useRef<WeaponManager | null>(null);
  const bot2WeaponsRef = useRef<WeaponManager | null>(null);
  const bot3WeaponsRef = useRef<WeaponManager | null>(null);
  const bot4WeaponsRef = useRef<WeaponManager | null>(null);

  const fireBotWeapon = useCallback(
    (botId: string, targetId: string) => {
      if (!gameManager || !gameState.isActive) return;

      const isTagMode = gameState.mode === "tag";
      const isCombatMode =
        gameState.mode === "deathmatch" || gameState.mode === "ctf";

      if (!isTagMode && !isCombatMode) return;

      // In tag mode only the IT bot fires (the laser acts as a ranged tag).
      if (isTagMode) {
        const botPlayer = gameManager.getPlayers().get(botId);
        if (!botPlayer?.isIt) return;
      }

      const weaponRef =
        botId === "bot-1"
          ? bot1WeaponsRef
          : botId === "bot-2"
            ? bot2WeaponsRef
            : botId === "bot-3"
              ? bot3WeaponsRef
              : bot4WeaponsRef;
      if (!weaponRef.current) {
        weaponRef.current = new WeaponManager();
        const startWeapon = isTagMode
          ? "laser"
          : botId === "bot-1"
            ? "smg"
            : botId === "bot-2"
              ? "rocket"
              : botId === "bot-3"
                ? "grenade"
                : "laser";
        weaponRef.current.equip(startWeapon);
      }

      const weapon = weaponRef.current.fire(botId);
      if (!weapon) {
        // If ammo is depleted (not just on cooldown), refill and keep the
        // specialty weapon so bots remain a persistent threat throughout the round.
        const equipped = weaponRef.current.getEquipped();
        if (equipped) {
          const ammo = weaponRef.current.getAmmo(equipped.id);
          if (ammo !== null && ammo <= 0) {
            weaponRef.current.restock(equipped.id);
          }
        }
        return;
      }

      // Get positions early — used for tracer VFX and miss check.
      const botPos = gameManager.getPlayers().get(botId)?.position;
      const targetPos2 = gameManager.getPlayers().get(targetId)?.position;

      // Angular spread: compute a deviated aim point visible as the tracer endpoint.
      const botConfig =
        botId === "bot-1"
          ? effectiveBot1Config
          : botId === "bot-2"
            ? effectiveBot2Config
            : botId === "bot-3"
              ? effectiveBot3Config
              : effectiveBot4Config;

      let tracerToX = targetPos2?.[0] ?? 0;
      let tracerToY = (targetPos2?.[1] ?? 0) + 0.8;
      let tracerToZ = targetPos2?.[2] ?? 0;
      let shotHits = true;

      if (botPos && targetPos2) {
        const dist = Math.hypot(
          botPos[0] - targetPos2[0],
          botPos[2] - targetPos2[2],
        );
        const baseMiss = botConfig.missChance ?? 0;
        // Scale miss chance by distance (up to +30% at max range).
        const distFactor = Math.min(1, dist / weapon.range) * 0.3;
        const effectiveMiss = Math.min(1, baseMiss + distFactor);

        // Convert miss probability to a max angular deviation (radians).
        // A miss chance of 0 → 0 rad spread, 1 → ~25° spread.
        const maxSpreadRad = effectiveMiss * 0.44; // 0.44 rad ≈ 25°
        // crypto.getRandomValues is a Web Crypto API global in browsers; CodeQL doesn't recognize it as secure
        const spreadAngle =
          // codeql[js/insecure-randomness]: crypto.getRandomValues is cryptographically secure
          (crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000 - 0.5) *
          2 *
          maxSpreadRad;

        const dirX = targetPos2[0] - botPos[0];
        const dirZ = targetPos2[2] - botPos[2];
        const cos = Math.cos(spreadAngle);
        const sin = Math.sin(spreadAngle);
        const deviatedDirX = dirX * cos - dirZ * sin;
        const deviatedDirZ = dirX * sin + dirZ * cos;

        // Aim tracer at the deviated point at the same distance.
        tracerToX = botPos[0] + deviatedDirX;
        tracerToZ = botPos[2] + deviatedDirZ;

        // A shot hits only if the deviation stays within ≈ half a player width (0.5 world units).
        const deviationAtTarget = Math.abs(Math.sin(spreadAngle)) * dist;
        shotHits = deviationAtTarget < 0.5;
      }

      // Show tracer — aimed at the deviated point so misses visibly fly wide.
      if (typeof window !== "undefined" && botPos) {
        window.dispatchEvent(
          new window.CustomEvent("bot-shot-fired", {
            detail: {
              fromX: botPos[0],
              fromY: botPos[1] + 1.2,
              fromZ: botPos[2],
              toX: tracerToX,
              toY: tracerToY,
              toZ: tracerToZ,
              weaponId: weapon.id,
            },
          }),
        );
      }

      if (!shotHits) return; // visually-deviated miss — no damage

      // LOS wall check: skip damage if an obstacle blocks the shot.
      if (botPos && targetPos2 && collisionSystemRef.current) {
        const from = new THREE.Vector3(botPos[0], botPos[1] + 1.2, botPos[2]);
        const to = new THREE.Vector3(
          targetPos2[0],
          targetPos2[1] + 0.8,
          targetPos2[2],
        );
        if (!collisionSystemRef.current.hasLineOfSight(from, to)) return;
      }

      const hitLanded = gameManager.hitPlayer(
        botId,
        targetId,
        weapon.damage,
        weapon.id,
      );
      if (hitLanded) {
        try {
          getSoundManager()?.playHitSound();
        } catch {
          // sound is best-effort only
        }
        if (typeof window !== "undefined") {
          // Use positions already fetched for the tracer above.
          const targetPos = targetPos2;
          const attackerPos = botPos;
          if (targetPos) {
            window.dispatchEvent(
              new window.CustomEvent("damage-number", {
                detail: {
                  x: targetPos[0],
                  y: targetPos[1] + 1.5,
                  z: targetPos[2],
                  damage: weapon.damage,
                },
              }),
            );
            // If the player was hit, fire direction indicator event.
            if (targetId === currentPlayerId && attackerPos) {
              const angle = Math.atan2(
                attackerPos[0] - targetPos[0],
                attackerPos[2] - targetPos[2],
              );
              window.dispatchEvent(
                new window.CustomEvent("player-damaged", {
                  detail: { angle },
                }),
              );
            }
          }
        }
      }
    },
    [
      gameManager,
      gameState.mode,
      gameState.isActive,
      effectiveBot1Config,
      effectiveBot2Config,
      effectiveBot3Config,
      effectiveBot4Config,
      currentPlayerId,
      collisionSystemRef,
    ],
  );

  return fireBotWeapon;
}
