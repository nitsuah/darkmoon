import * as THREE from "three";
import CollisionSystem from "../CollisionSystem";

/**
 * Moves a bot from `from` towards `to`. With a collision system, the
 * resolved x and z are used; without one, `to` is used. Only x and z
 * change. y is never touched. Returns botPos, which now holds the position.
 */
export function applyBotMove(
  botPos: THREE.Vector3,
  from: THREE.Vector3,
  to: THREE.Vector3,
  collisionSystem: CollisionSystem | null,
): THREE.Vector3 {
  const target = collisionSystem ? collisionSystem.checkCollision(from, to) : to;
  botPos.x = target.x;
  botPos.z = target.z;
  return botPos;
}
