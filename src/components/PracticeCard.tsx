import * as React from "react";
import { Button } from "./21st.dev/Button";

interface Goal {
  id: string;
  label: string;
  /** Keys that do it. */
  keys?: string[];
  /** Touch control (or, with a mouse, the element) that does it. */
  target?: string;
  event?: "pointerdown" | "pointermove";
}

const TOUCH_GOALS: Goal[] = [
  { id: "move", label: "Move", target: ".joystick-container.left" },
  { id: "look", label: "Look", target: ".joystick-container.right" },
  { id: "fire", label: "Fire", target: "#mobile-action-button-Fire" },
  { id: "jump", label: "Jump", target: "#mobile-action-button-Jump" },
  { id: "sprint", label: "Sprint", target: "#mobile-action-button-Sprint" },
];

const DESKTOP_GOALS: Goal[] = [
  { id: "move", label: "Move (WASD)", keys: ["w", "a", "s", "d", "q", "e"] },
  { id: "look", label: "Look (mouse)", target: "canvas", event: "pointermove" },
  { id: "fire", label: "Fire (click)", target: "canvas" },
  { id: "jump", label: "Jump (SPACE)", keys: [" "] },
];

/**
 * A small card at the top of the screen that ticks off each control as the
 * player tries it. It covers none of the controls and blocks no input.
 */
const PracticeCard: React.FC<{ touch: boolean; onDone: () => void }> = ({
  touch,
  onDone,
}) => {
  const goals = touch ? TOUCH_GOALS : DESKTOP_GOALS;
  const [done, setDone] = React.useState<string[]>([]);

  React.useEffect(() => {
    const mark = (matches: (goal: Goal) => boolean) =>
      setDone((current) => {
        const added = goals.filter(
          (goal) => !current.includes(goal.id) && matches(goal),
        );
        return added.length
          ? [...current, ...added.map((goal) => goal.id)]
          : current;
      });
    const onKey = (e: KeyboardEvent) => {
      // Typing in chat does not move the player.
      if (
        e.target instanceof Element &&
        e.target.closest("input, textarea, [contenteditable]")
      )
        return;
      mark((goal) => !!goal.keys?.includes(e.key.toLowerCase()));
    };
    const onPointer = (e: Event) => {
      // The mouse only turns the camera while locked or with a button held.
      if (
        e.type === "pointermove" &&
        !document.pointerLockElement &&
        !(e as MouseEvent).buttons
      )
        return;
      mark(
        (goal) =>
          !!goal.target &&
          (goal.event ?? "pointerdown") === e.type &&
          e.target instanceof Element &&
          e.target.closest(goal.target) !== null,
      );
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("pointermove", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("pointermove", onPointer, true);
    };
  }, [goals]);

  const finished = done.length === goals.length;

  return (
    <section className="practice-card" aria-label="Practice the controls">
      <p aria-live="polite">
        {finished ? "All set. Pick a game mode!" : "Try each control:"}
      </p>
      <ul>
        {goals.map((goal) => (
          <li key={goal.id} data-done={done.includes(goal.id)}>
            {done.includes(goal.id) ? "✅" : "⬜"} {goal.label}
          </li>
        ))}
      </ul>
      <Button onClick={onDone} variant="primary" size="small">
        {finished ? "Done" : "Stop practice"}
      </Button>
    </section>
  );
};

export default PracticeCard;
