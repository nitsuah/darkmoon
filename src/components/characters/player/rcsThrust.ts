import * as React from "react";
import * as THREE from "three";
import { W, A, S, D, Q, E } from "../../utils";
import { PHYSICS_CONSTANTS } from "../../../lib/hooks/usePlayerPhysics";
import { getSoundManager } from "../../../components/SoundManager";

interface RcsThrustFrame {
  keys: Record<string, boolean>;
  delta: number;
  now: number;
  cameraHorizontal: number;
  isUsingRCSRef: React.RefObject<boolean>;
  rcsTimeRemainingRef: React.RefObject<number>;
  horizontalMomentumRef: React.RefObject<THREE.Vector3>;
  lastRCSSoundTimeRef: React.RefObject<number>;
}

/** One airborne frame of RCS thrust: spends fuel and pushes the momentum. */
export function applyRcsThrust({
  keys,
  delta,
  now,
  cameraHorizontal,
  isUsingRCSRef,
  rcsTimeRemainingRef,
  horizontalMomentumRef,
  lastRCSSoundTimeRef,
}: RcsThrustFrame): void {
  if (!isUsingRCSRef.current) {
    isUsingRCSRef.current = true;
    rcsTimeRemainingRef.current = PHYSICS_CONSTANTS.RCS_MAX_DURATION;
  }

  if (rcsTimeRemainingRef.current <= 0) return;
  rcsTimeRemainingRef.current -= delta;

  const direction = new THREE.Vector3();
  if (keys[W]) direction.z -= 1;
  if (keys[S]) direction.z += 1;
  if (keys[A]) direction.x -= 1;
  if (keys[D]) direction.x += 1;
  if (keys[Q]) direction.y += 1;
  if (keys[E]) direction.y -= 1;

  if (direction.length() > 0) {
    direction.normalize();
    direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), -cameraHorizontal);
    horizontalMomentumRef.current.add(
      direction.multiplyScalar(PHYSICS_CONSTANTS.RCS_THRUST * delta * 10),
    );
  }

  if (now - (lastRCSSoundTimeRef.current || 0) > 200) {
    try {
      const soundMgr = getSoundManager();
      if (soundMgr) soundMgr.playRCSSound();
      lastRCSSoundTimeRef.current = now;
    } catch {
      /* Sound manager not ready */
    }
  }
}
