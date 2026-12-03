import * as React from "react";
import * as THREE from "three";
import CollisionSystem from "../CollisionSystem";
import { GameState } from "../GameManager";

export interface PerceptionConfig {
  tagDistance: number;
  chaseRadius: number;
  fireRange: number;
}

export interface TargetInfo {
  position: THREE.Vector3;
  distance: number;
  direction: THREE.Vector3;
  inTagRange: boolean;
  inChaseRange: boolean;
  inFireRange: boolean;
  hasLineOfSight: boolean;
  isEnemy: boolean;
}

export interface BotPerceptionProps {
  botPosition: THREE.Vector3;
  targetPosition: THREE.Vector3;
  botTeam?: "a" | "b";
  targetTeam?: "a" | "b";
  gameState: GameState;
  collisionSystem: React.RefObject<CollisionSystem | null>;
  config: PerceptionConfig;
}

export function useBotPerception({
  botPosition,
  targetPosition,
  botTeam,
  targetTeam,
  gameState,
  collisionSystem,
  config,
}: BotPerceptionProps): TargetInfo {
  const diff = new THREE.Vector3().subVectors(targetPosition, botPosition);
  const distance = diff.length();
  const direction =
    distance > 0 ? diff.clone().normalize() : new THREE.Vector3(0, 0, 0);

  const inTagRange = distance <= config.tagDistance;
  const inChaseRange = distance <= config.chaseRadius;
  const inFireRange = distance <= config.fireRange;

  let hasLineOfSight = true;
  if (collisionSystem.current && gameState.isActive) {
    // Same muzzle and torso heights as the bot shot check in pages/Solo/components/Bots.tsx.
    hasLineOfSight = collisionSystem.current.hasLineOfSight(
      botPosition.clone().setY(botPosition.y + 1.2),
      targetPosition.clone().setY(targetPosition.y + 0.8),
    );
  }

  const isEnemy =
    botTeam !== undefined && targetTeam !== undefined && botTeam !== targetTeam;

  return {
    position: targetPosition.clone(),
    distance,
    direction,
    inTagRange,
    inChaseRange,
    inFireRange,
    hasLineOfSight,
    isEnemy,
  };
}
