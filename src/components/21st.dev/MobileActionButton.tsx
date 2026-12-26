import React, { useRef, useCallback, useEffect, useState } from "react";
import { Button } from "./Button";
import "../../styles/MobileActionButton.css";

interface MobileActionButtonProps {
  label: string;
  icon?: string;
  onPress: () => void;
  onRelease: () => void;
  onDoubleTap?: () => void;
  position?: "bottom-center" | "bottom-right" | "fire" | "jump-right";
}

/** What is holding the button: a pointer id, a key, or a click with neither. */
type PressSource = number | `key:${string}` | "click";

const DOUBLE_TAP_WINDOW = 300;
// Only for clicks that have no "up" event (screen readers, element.click()).
// The game samples input once per frame, so the press has to last a few frames.
const CLICK_HOLD_MS = 150;

const isActivationKey = (key: string) => key === "Enter" || key === " ";

export const MobileActionButton: React.FC<MobileActionButtonProps> = ({
  label,
  icon,
  onPress,
  onRelease,
  onDoubleTap,
  position = "bottom-center",
}) => {
  const [pressed, setPressed] = useState(false);
  const sourceRef = useRef<PressSource | null>(null);
  const lastTapTimeRef = useRef(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The parent passes new callbacks on each render. Reading them through a ref
  // keeps a held button held across renders.
  const callbacksRef = useRef({ onPress, onRelease, onDoubleTap });
  useEffect(() => {
    callbacksRef.current = { onPress, onRelease, onDoubleTap };
  });

  const press = useCallback((source: PressSource) => {
    if (sourceRef.current !== null) return;
    sourceRef.current = source;
    setPressed(true);

    const { onPress, onDoubleTap } = callbacksRef.current;
    const now = Date.now();
    const sinceLastTap = now - lastTapTimeRef.current;
    if (onDoubleTap && sinceLastTap > 0 && sinceLastTap < DOUBLE_TAP_WINDOW) {
      onDoubleTap();
    }
    lastTapTimeRef.current = now;
    onPress();
  }, []);

  /** Release if `source` holds the button; with no source, release anyway. */
  const release = useCallback((source?: PressSource) => {
    if (sourceRef.current === null) return;
    if (source !== undefined && source !== sourceRef.current) return;
    sourceRef.current = null;
    if (clickTimerRef.current !== null) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    setPressed(false);
    callbacksRef.current.onRelease();
  }, []);

  // The browser may not send an "up" event when the app is interrupted.
  useEffect(() => {
    const releaseAll = () => release();
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", releaseAll);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", releaseAll);
      release();
    };
  }, [release]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    // Stops the compatibility mouse events, which the game reads as firing.
    e.preventDefault();
    // Capture delivers the "up" here even if the finger slides off the button.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone, or capture is unsupported. Press anyway.
    }
    press(e.pointerId);
  };

  const handlePointerEnd = (e: React.PointerEvent) => release(e.pointerId);

  // Keys are stopped here so Space on a focused button does not also jump.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isActivationKey(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) press(`key:${e.key}`);
  };

  const handleKeyUp = (e: React.KeyboardEvent) => {
    // Only the key that pressed the button releases it. Any other keyup goes on
    // to the game, which may still think that key is down.
    if (sourceRef.current !== `key:${e.key}`) return;
    e.preventDefault();
    e.stopPropagation();
    release(sourceRef.current);
  };

  const handleClick = (e: React.MouseEvent) => {
    // A click that follows a touch or mouse press has detail >= 1.
    if (e.detail !== 0 || sourceRef.current !== null) return;
    press("click");
    clickTimerRef.current = setTimeout(() => release("click"), CLICK_HOLD_MS);
  };

  return (
    <Button
      id={`mobile-action-button-${label}`}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={() => {
        // The keyup will go elsewhere once focus has moved.
        if (typeof sourceRef.current === "string") release();
      }}
      className={`mobile-action-button ${position}${pressed ? " pressed" : ""}`}
      style={{ WebkitTouchCallout: "none" }}
      variant="primary"
      size="large"
    >
      {icon && (
        <span className="mobile-button-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="mobile-button-label">{label}</span>
    </Button>
  );
};
