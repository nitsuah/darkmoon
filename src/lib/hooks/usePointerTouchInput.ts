import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { MouseControls } from "./useMouseControls";
import * as gameInput from "../gameInput";
import { createTagLogger } from "../utils/logger";

const tagDebug = createTagLogger("PointerTouch");

export function usePointerTouchInput(
  setMouseControls: Dispatch<SetStateAction<MouseControls>>,
) {
  useEffect(() => {
    let lastMouseUpdate = 0;
    let activeTouches: { [key: number]: { x: number; y: number } } = {};
    let lastTouchUpdate = 0;
    const INTERVAL = 16;

    const onMouseUp = (e: MouseEvent) =>
      setMouseControls((prev) => ({
        ...prev,
        leftClick: e.button === 0 ? false : prev.leftClick,
        rightClick: e.button === 2 ? false : prev.rightClick,
        middleClick: e.button === 1 ? false : prev.middleClick,
      }));

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        gameInput.mouseMovement.dx += e.movementX;
        gameInput.mouseMovement.dy += e.movementY;
      }
      const now = Date.now();
      if (now - lastMouseUpdate < INTERVAL) return;
      lastMouseUpdate = now;
      setMouseControls((prev) => ({
        ...prev,
        mouseX: e.clientX,
        mouseY: e.clientY,
      }));
    };

    const onWheel = (e: WheelEvent) => {
      // Dialogs that scroll keep their wheel.
      if (e.target instanceof Element && e.target.closest("[data-scrollable]"))
        return;
      e.preventDefault();
      if (e.altKey) {
        gameInput.cameraZoom.delta += e.deltaY > 0 ? 0.5 : -0.5;
      } else {
        gameInput.weaponScrollInput.direction = e.deltaY > 0 ? 1 : -1;
      }
    };

    const onPointerLockChange = () => {
      gameInput.setPointerLocked(document.pointerLockElement != null);
    };

    const onMouseDownWithLock = (e: MouseEvent) => {
      setMouseControls((prev) => ({
        ...prev,
        leftClick: e.button === 0 ? true : prev.leftClick,
        rightClick: e.button === 2 ? true : prev.rightClick,
        middleClick: e.button === 1 ? true : prev.middleClick,
      }));
      // Only a press on the game captures the mouse: one on a menu or dialog
      // must leave the pointer free for the next button.
      const canvas = document.querySelector("canvas");
      if (!document.pointerLockElement && e.target === canvas) {
        Promise.resolve(canvas?.requestPointerLock()).catch((error) =>
          tagDebug(`Pointer lock refused: ${String(error)}`),
        );
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const isOnJoystick = (
      touches: ArrayLike<{ clientX: number; clientY: number }>,
    ) =>
      Array.from(touches).some((t) =>
        document
          .elementFromPoint(t.clientX, t.clientY)
          ?.closest(".joystick-container"),
      );

    const onTouchStart = (e: globalThis.TouchEvent) => {
      if (isOnJoystick(e.touches)) return;
      Array.from(e.touches).forEach((t) => {
        activeTouches[t.identifier] = { x: t.clientX, y: t.clientY };
      });
      if (Object.keys(activeTouches).length >= 2) {
        setMouseControls((prev) => ({ ...prev, rightClick: true }));
      }
    };

    const onTouchMove = (e: globalThis.TouchEvent) => {
      const now = Date.now();
      if (now - lastTouchUpdate < INTERVAL) return;
      lastTouchUpdate = now;
      if (isOnJoystick(e.touches)) return;
      Array.from(e.touches).forEach((t) => {
        activeTouches[t.identifier] = { x: t.clientX, y: t.clientY };
      });
      if (Object.keys(activeTouches).length >= 2) {
        const first = e.touches[0];
        setMouseControls((prev) => ({
          ...prev,
          mouseX: first.clientX,
          mouseY: first.clientY,
          rightClick: true,
        }));
      }
    };

    const onTouchEnd = (e: globalThis.TouchEvent) => {
      const ids = Array.from(e.touches).map((t) => t.identifier);
      const next: typeof activeTouches = {};
      ids.forEach((id) => {
        if (activeTouches[id]) next[id] = activeTouches[id];
      });
      activeTouches = next;
      if (Object.keys(activeTouches).length < 2) {
        setMouseControls((prev) => ({ ...prev, rightClick: false }));
      }
    };

    window.addEventListener("mousedown", onMouseDownWithLock);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    document.addEventListener("pointerlockchange", onPointerLockChange);

    return () => {
      window.removeEventListener("mousedown", onMouseDownWithLock);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      if (document.pointerLockElement) document.exitPointerLock();
      gameInput.resetTransientInput();
    };
  }, [setMouseControls]);
}
