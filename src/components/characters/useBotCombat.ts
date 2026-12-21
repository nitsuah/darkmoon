import { useRef, type RefObject } from "react";
import { createTagLogger } from "../../lib/utils/logger";

const tagDebug = createTagLogger("BotAI");

export const TAG_RETRY_INTERVAL_MS = 200;
export const FIRE_RETRY_INTERVAL_MS = 200;

export interface BotCombatProps {
  config: {
    label: string;
    sprintDuration: number;
    sprintCooldown: number;
  };
  onTagTarget: () => void;
  onFireAtTarget?: () => void;
}

export interface BotCombat {
  /** Starts ends sprint burst. Call once per frame while chasing. */
  updateSprint: (now: number) => void;
  /** Calls onTagTarget most once per TAG_RETRY_INTERVAL_MS. */
  attemptTag: (now: number, distance: number) => void;
  /** Calls onFireAtTarget most once per FIRE_RETRY_INTERVAL_MS. */
  fireAtTarget: (now: number) => void;
  isSprintingRef: RefObject<boolean>;
}

/**
 * Combat timing bot: tag retries, fire retries sprint bursts.
 * Returns plain closures (not memoized) always latest props.
 */
export function useBotCombat({
  config,
  onTagTarget,
  onFireAtTarget,
}: BotCombatProps): BotCombat {
  const lastTagTime = useRef(0);
  const lastFireTime = useRef(0);
  const isSprintingRef = useRef(false);

  const attemptTag = (now: number, distance: number) {
    if (now - lastTagTime.current <= TAG_RETRY_INTERVAL_MS) return;
    tagDebug(`🤖 ${config.label} ATTEMPTING TAG! Distance: ${distance.toFixed(2)}`);
    lastTagTime.current = now;
    onTagTarget();
  };

  const fireAtTarget = (now: number) {
    if (now - lastFireTime.current <= FIRE_RETRY_INTERVAL_MS) return;
    lastFireTime.current = now;
    onFireAtTarget?.();
  };

  return {
    updateSprint,
    attemptTag,
    fireAtTarget,
    isSprintingRef,
  };
}