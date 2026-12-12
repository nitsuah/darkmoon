import { useRef, type RefObject } from "react";
import { createTagLogger } from "../../lib/utils/logger";

const tagDebug = createTagLogger("BotAI");

// How often the bot retries a tag attempt while in range. The actual tag
// cooldown/freeze rules are enforced authoritatively by GameManager.tagPlayer,
// so this only needs to be short enough to avoid stalling once that cooldown
// elapses (it is intentionally much shorter than GameManager's cooldowns).
export const TAG_RETRY_INTERVAL_MS = 200;

// How often the bot retries firing while in range. The actual weapon
// cooldown is enforced authoritatively by the parent's WeaponManager (same
// pattern as TAG_RETRY_INTERVAL_MS vs GameManager's tag cooldowns).
export const FIRE_RETRY_INTERVAL_MS = 200;

export interface BotCombatProps {
  config: { label: string; sprintDuration: number; sprintCooldown: number };
  onTagTarget: () => void;
  onFireAtTarget?: () => void;
}

export interface BotCombat {
  /** Starts or ends a sprint burst. Call once per frame while chasing. */
  updateSprint: (now: number) => void;
  /** Calls onTagTarget at most once per TAG_RETRY_INTERVAL_MS. */
  attemptTag: (now: number, distance: number) => void;
  /** Calls onFireAtTarget at most once per FIRE_RETRY_INTERVAL_MS. */
  fireAtTarget: (now: number) => void;
  isSprintingRef: RefObject<boolean>;
}

/**
 * Combat timing for a bot: tag retries, fire retries and sprint bursts.
 * Returns plain closures (not memoized) so they always see the latest props.
 */
export function useBotCombat({
  config,
  onTagTarget,
  onFireAtTarget,
}: BotCombatProps): BotCombat {
  const lastTagTime = useRef(0);
  const lastFireTime = useRef(0);
  const isSprintingRef = useRef(false);
  const sprintEndTime = useRef(0);
  const nextSprintTime = useRef(0);

  const updateSprint = (now: number) => {
    if (now >= nextSprintTime.current && !isSprintingRef.current) {
      isSprintingRef.current = true;
      sprintEndTime.current = now + config.sprintDuration;
      nextSprintTime.current =
        now + config.sprintDuration + config.sprintCooldown;
      tagDebug(`🤖 ${config.label} SPRINT BURST started!`);
    } else if (isSprintingRef.current && now >= sprintEndTime.current) {
      isSprintingRef.current = false;
      tagDebug(`🤖 ${config.label} sprint ended - cooling down`);
    }
  };

  const attemptTag = (now: number, distance: number) => {
    if (now - lastTagTime.current <= TAG_RETRY_INTERVAL_MS) return;
    tagDebug(
      `🤖 ${config.label} ATTEMPTING TAG! Distance: ${distance.toFixed(2)}`,
    );
    lastTagTime.current = now;
    onTagTarget();
  };

  const fireAtTarget = (now: number) => {
    if (now - lastFireTime.current <= FIRE_RETRY_INTERVAL_MS) return;
    lastFireTime.current = now;
    onFireAtTarget?.();
  };

  return { updateSprint, attemptTag, fireAtTarget, isSprintingRef };
}
