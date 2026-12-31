import * as React from "react";
import { GameState } from "../../GameManager";

const VISIBLE_MS = 5000;

function objective(gameState: GameState): string | null {
  switch (gameState.mode) {
    case "deathmatch":
      return `Goal: first to ${gameState.killLimit ?? 10} kills wins`;
    case "ctf":
      return "Goal: take the enemy flag back to your base";
    case "tag":
      return "Goal: fire your laser to pass IT on";
    case "shooting_gallery":
      return "Goal: look around for targets and hit them before time runs out";
    default:
      return null;
  }
}

/** The round's goal, shown for a few seconds when it starts. */
const ObjectiveBanner: React.FC<{ gameState: GameState }> = ({ gameState }) => {
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const id = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => clearTimeout(id);
  }, []);
  const text = objective(gameState);
  if (!visible || !text) return null;
  return (
    <div
      role="status"
      data-testid="objective-banner"
      style={{
        position: "fixed",
        // With touch controls on screen, MobileControls.css moves this.
        top: "var(--mc-banner-top, 30%)",
        left: "var(--mc-banner-left, 50%)",
        right: "var(--mc-banner-right, auto)",
        transform: "var(--mc-banner-shift, translateX(-50%))",
        maxWidth: "var(--mc-banner-max-width, 90vw)",
        padding: "8px 14px",
        boxSizing: "border-box",
        background: "rgba(0,0,0,0.75)",
        borderRadius: "6px",
        color: "#fff",
        fontFamily: "monospace",
        fontSize: "var(--mc-banner-font, 14px)",
        textAlign: "center",
        pointerEvents: "none",
        // Above the minimap, which it may cover while it shows.
        zIndex: 999,
      }}
    >
      {text}
    </div>
  );
};

export default ObjectiveBanner;
