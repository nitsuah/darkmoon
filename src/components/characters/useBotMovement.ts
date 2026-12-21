import * as THREE from "three";
import { applyBotMove, applyBotMoveWithStuckDetection } from "./botMovement";

export interface BotMovementState {
  velocity: React.RefObject<[number, number, number]>;
  isSprinting: React.RefObject<boolean>;
}

export function useBotMovement({
  meshRef,
  targetPositionRef,
  isIt,
  targetIsIt,
  gameState,
  config,
  collisionSystem,
  isSprinting,
}: {
  meshRef: React.RefObject<THREE.Group>;
  targetPositionRef: React.RefObject<[number, number, number]>;
  isIt: boolean;
  targetIsIt: boolean;
  gameState: GameState;
  config: BotConfig;
  collisionSystem: React.RefObject<CollisionSystem | null>;
  isSprinting: React.RefObject<boolean>;
}) {
  const velocityRef = React.useRef<[number, number, number]>([0, 0, 0]);
  const isSprintingRef = isSprinting;

  // Movement state refs
  const stuckFrames = React.useRef(0);
  const steerSign = React.useRef(1);
  const steerFramesLeft = React.useRef(0);
  const strafeSign = React.useRef<1 | -1>(1);
  const nextStrafeChangeTime = React.useRef(0);
  const jumpVelocity = React.useRef(0);
  const nextJumpTime = React.useRef(0);
  const JUMP_SPEED = 6;
  const GRAVITY = 18;
  const FLEE_SPEED_MULTIPLIER = 0.7;

  // Process a frame (called by useFrame in useBotAI)
  const processFrame = (delta: number) => {
    const botPos = meshRef.current.position;
    const targetPos = new THREE.Vector3(...targetPositionRef.current);
    const distance = botPos.distanceTo(targetPos);

    let direction = new THREE.Vector3();
    let speed = 0;

    if (isIt && gameState.isActive && gameState.mode === "tag" && !context.isPausedAfterTag) {
      if (distance > config.tagDistance) {
        const currentSpeed = isSprintingRef.current ? config.sprintSpeed : config.botSpeed;
        direction = new THREE.Vector3()
          .subVectors(targetPos, botPos)
          .normalize();
        if (steerFramesLeft.current > 0) {
          steerFramesLeft.current--;
          const lateral = new THREE.Vector3(
            -direction.z * steerSign.current,
            0,
            direction.x * steerSign.current,
          );
          direction = direction.clone()
            .addScaledVector(lateral, 0.8)
            .normalize();
        }
        speed = currentSpeed;
      } else {
        // attemptTag handled elsewhere
        return;
      }
    } else if (targetIsIt && gameState.isActive && gameState.mode === "tag" && !context.isPausedAfterTag) {
      if (distance < config.chaseRadius) {
        const direction = new THREE.Vector3()
          .subVectors(botPos, targetPos)
          .normalize();
        const fleeSpeed = config.fleeSpeed * FLEE_SPEED_MULTIPLIER;
        speed = fleeSpeed;
      }
    } else if (gameState.isActive && gameState.mode === "deathmatch") {
      // facing target
      let dir = new THREE.Vector3()
        .subVectors(targetPos, botPos)
        .normalize();
      // jumping
      const groundY = config.initialPosition[1];
      if (botPos.y <= groundY + 0.05 && Date.now() >= nextJumpTime.current) {
        jumpVelocity.current = JUMP_SPEED;
        nextJumpTime.current = Date.now() + 2500 + Math.random() * 2000;
      }
      if (jumpVelocity.current !== 0 || botPos.y > groundY + 0.05) {
        jumpVelocity.current -= GRAVITY * delta;
        botPos.y = Math.max(groundY, botPos.y + jumpVelocity.current * delta);
        if (botPos.y <= groundY) {
          botPos.y = groundY;
          jumpVelocity.current = 0;
        }
      }
      const fireRange = config.fireRange ?? 10;
      if (distance > fireRange) {
        if (steerFramesLeft.current > 0) {
          steerFramesLeft.current--;
          const lateral = new THREE.Vector3(
            -dir.z * steerSign.current,
            0,
            dir.x * steerSign.current,
          );
          dir = dir.clone()
            .addScaledVector(lateral, 0.8)
            .normalize();
        }
        speed = config.botSpeed;
      } else {
        if (Date.now() >= nextStrafeChangeTime.current) {
          strafeSign.current = Math.random() < 0.5 ? 1 : -1;
          nextStrafeChangeTime.current = Date.now() + 1200 + Math.random() * 600;
        }
        const lateral = new THREE.Vector3(
          -dir.z * strafeSign.current,
          0,
          dir.x * strafeSign.current,
        );
        speed = config.botSpeed * 0.55;
      }
    } else if (gameState.isActive && gameState.mode === "ctf" && team) {
      // CTF logic (simplified)
    }

    if (speed > 0 && direction.lengthSq() > 0) {
      const newPos = new THREE.Vector3(
        botPos.x + direction.x * speed * delta,
        botPos.y,
        botPos.z + direction.z * speed * delta,
      );

      const stuck = applyBotMoveWithStuckDetection(
        botPos,
        new THREE.Vector3(...botPos),
        newPos,
        collisionSystem.current,
        stuckFrames,
      );

      // Update velocity ref
      const velocityX = direction.x * speed * delta;
      const velocityY = 0;
      const velocityZ = direction.z * speed * delta;
      velocityRef.current = [velocityX, velocityY, velocityZ];
    }

    // Rotate bot to face direction
    if (direction.lengthSq() > 0) {
      const angle = Math.atan2(direction.x, direction.z);
      meshRef.current.rotation.y = angle;
    }
  };

  return {
    velocity: velocityRef,
    isSprinting: isSprintingRef,
  };
}