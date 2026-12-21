import * as THREE from "three";
import { GameState } from "../../components/GameManager";
import { BotConfig } from "./useBotAI";

export interface PerceptionState {
  distance: number;
  isInTagRange: boolean;
  isInFireRange: boolean;
  isFleeing: boolean;
  isChasing: boolean;
  direction: THREE.Vector3;
}

export function useBotPerception({
  meshRef,
  targetPositionRef,
  isIt,
  targetIsIt,
  gameState,
  config,
}: {
  meshRef: React.RefObject<THREE.Group>;
  targetPositionRef: React.RefObject<[number, number, number]>;
  isIt: boolean;
  targetIsIt: boolean;
  gameState: GameState;
  config: BotConfig;
}): PerceptionState {
  const botPos = meshRef.current?.position;
  if (!botPos) {
    return {
      distance: 0,
      isInTagRange: false,
      isInFireRange: false,
      isFleeing: false,
      isChasing: false,
      direction: new THREE.Vector3(),
    };
  }

  const targetPos = new THREE.Vector3(...targetPositionRef.current);
  const distance = botPos.distanceTo(targetPos);
  const isInTagRange = distance <= config.tagDistance;
  const isInFireRange = distance <= (config.fireRange ?? 10);
  const isFleeing = targetIsIt && gameState.mode === "tag" && distance < config.chaseRadius;
  const isChasing = isIt && gameState.mode === "tag" && distance > 0;

  const direction = new THREE.Vector3();
  if (distance > 0) {
    direction.subVectors(targetPos, botPos).normalize();
  }

  return {
    distance,
    isInTagRange,
    isInFireRange,
    isFleeing,
    isChasing,
    direction,
  };
}