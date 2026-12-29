import * as React from "react";
import { Button } from "./21st.dev/Button";
import "../styles/Button.css";
import {
  isTouchDevice,
  openHelp,
  useDialogFocus,
} from "../lib/hooks/useDialog";

interface PauseMenuProps {
  isVisible: boolean;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  /** The round's scores, highest first. */
  scores?: { id: string; name: string; score: number }[];
}

const PauseMenu: React.FC<PauseMenuProps> = ({
  isVisible,
  onResume,
  onRestart,
  onQuit,
  scores = [],
}) => {
  const dialogRef = useDialogFocus(isVisible);
  if (!isVisible) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 10000,
        backdropFilter: "blur(5px)",
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-scrollable
        style={{
          // Scrolls on a short screen.
          maxHeight: "92vh",
          overflowY: "auto",
          boxSizing: "border-box",
          backgroundColor: "rgba(0, 0, 0, 0.95)",
          border: "2px solid rgba(255, 255, 255, 0.3)",
          borderRadius: "12px",
          padding: "clamp(12px, 4vh, 30px) clamp(16px, 6vw, 40px)",
          minWidth: "min(300px, 80vw)",
          textAlign: "center",
          color: "white",
          fontFamily: "monospace",
        }}
      >
        <h2
          style={{
            margin: "0 0 20px 0",
            fontSize: "28px",
            fontWeight: "bold",
            color: "#ffffff",
          }}
        >
          ⏸️ PAUSED
        </h2>

        {scores.length > 0 && (
          <div
            data-testid="pause-scores"
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "4px 14px",
              justifyContent: "center",
              maxWidth: "300px",
              margin: "0 auto",
              fontSize: "12px",
              color: "#aaa",
            }}
          >
            {scores.map((s) => (
              <span key={s.id}>
                {s.name}: {s.score}
              </span>
            ))}
          </div>
        )}

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            marginTop: "20px",
          }}
        >
          <Button onClick={onResume} variant="primary" size="large">
            ▶️ Resume
          </Button>

          <Button onClick={onRestart} variant="warning" size="large">
            🔄 Restart
          </Button>

          <Button onClick={openHelp} variant="secondary" size="large">
            🕹️ Controls
          </Button>

          <Button onClick={onQuit} variant="danger" size="large">
            🚪 Quit to Menu
          </Button>
        </div>

        <div
          style={{
            marginTop: "20px",
            fontSize: "12px",
            color: "#888",
          }}
        >
          {isTouchDevice() ? "Tap Resume to continue" : "Press ESC to resume"}
        </div>
      </div>
    </div>
  );
};

export default PauseMenu;
