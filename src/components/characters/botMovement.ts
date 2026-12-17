import * as THREE from "three";
import CollisionSystem from "../CollisionSystem";

type CollisionChecker = Pick<CollisionSystem, "checkCollision"> | null;

/**
 * Moves a bot from `from` towards `to`. With a collision system, the
 * resolved x and z are used; without one, `to` is used. Only x and z
 * change. y is never touched. Returns botPos, which now holds the position.
 */
export function applyBotMove(
  botPos: THREE.Vector3,
  from: THREE.Vector3,
  to: THREE.Vector3,
  collisionSystem: CollisionChecker,
): THREE.Vector3 {
  const target = collisionSystem ? collisionSystem.checkCollision(from, to) : to;
  botPos.x = target.x;
  botPos.z = target.z;
  return botPos;
}

/**
 * Detects if a bot is stuck by comparing intended vs actual movement.
 * Returns updated stuckFrames count and whether the bot is stuck (>=3 frames).
 *
 * @param from - The starting position
 * @param to - The intended destination
 * @param resolved - The collision-resolved position
 * @param stuckFrames - Current consecutive stuck frame count
 * @returns Object with stuckFrames (updated) and stuck (boolean, true if >= 3)
 */
export function detectStuck(
  from: THREE.Vector3,
  to: THREE.Vector3,
  resolved: THREE.Vector3,
  stuckFrames: number,
): { stuck: boolean; stuckFrames: number } {
  const actualMove = Math.abs(resolved.x - from.x) + Math.abs(resolved.z - from.z);
  const intendedMove = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);

  if (intendedMove > 0.01 && actualMove < intendedMove * 0.15) {
    stuckFrames++;
  } else {
    stuckFrames = 0;
  }

  return { stuck: stuckFrames >= 3, stuckFrames };
}

/**
 * Applies bot movement with collision resolution and stuck detection.
 * Updates botPos with the resolved position, updates stuckFramesRef,
 * and returns whether the bot is stuck (triggering steering behavior).
 *
 * The random steering direction (steerSign) is chosen by the caller using secureRandom.
 *
 * @param botPos - The bot's position to update (mutated)
 * @param from - Current position before movement
 * @param to - Intended destination
 * @param collisionSystem - Collision system for resolution, or null
 * @param stuckFramesRef - Ref holding consecutive stuck frame count
 * @returns True if stuck (>=3 frames), false otherwise
 */
export function applyBotMoveWithStuckDetection(
  botPos: THREE.Vector3,
  from: THREE.Vector3,
  to: THREE.Vector3,
  collisionSystem: CollisionChecker,
  stuckFramesRef: { current: number },
): boolean {
  const resolved = collisionSystem
    ? collisionSystem.checkCollision(from, to)
    : to;

  const { stuck, stuckFrames } = detectStuck(from, to, resolved, stuckFramesRef.current);
  stuckFramesRef.current = stuckFrames;

  botPos.x = resolved.x;
  botPos.z = resolved.z;

  return stuck;
}
