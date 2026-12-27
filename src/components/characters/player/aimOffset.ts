import * as THREE from "three";

export const AIM_SIDE = 0.6;
export const AIM_HEIGHT = 1.8;
export const AIM_DISTANCE = 3.5;

/** Camera offset from the player for a yaw, pitch and zoom distance. */
export function cameraOffset(
  out: THREE.Vector3,
  horizontal: number,
  vertical: number,
  distance: number,
  aiming: boolean,
): THREE.Vector3 {
  const dist = aiming ? AIM_DISTANCE : distance;
  const side = aiming ? AIM_SIDE : 0;
  const flat = Math.cos(vertical) * dist;
  return out.set(
    Math.sin(horizontal) * flat + Math.cos(horizontal) * side,
    Math.sin(vertical) * dist + (aiming ? AIM_HEIGHT : 3),
    Math.cos(horizontal) * flat - Math.sin(horizontal) * side,
  );
}
