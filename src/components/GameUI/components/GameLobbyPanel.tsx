import * as React from "react";
import { Player, StartableMode } from "../../GameManager";
import { openHelp } from "../../../lib/hooks/useDialog";

interface Props {
  players: Map<string, Player>;
  isMinimal: boolean;
  isMobile: boolean;
  botDebugMode: boolean;
  galleryDebugMode: boolean;
  onStartGame: (mode: StartableMode) => void;
  onToggleDebug?: () => void;
  onToggleGalleryDebug?: () => void;
  onHome: () => void;
}

const btn = (
  bg: string,
  border: string,
  mobile: boolean = false,
): React.CSSProperties => ({
  width: "100%",
  padding: mobile ? "10px 8px" : "6px 8px",
  background: bg,
  border: `1px solid ${border}`,
  borderRadius: mobile ? "6px" : "3px",
  color: "white",
  fontFamily: "monospace",
  fontSize: mobile ? "13px" : "11px",
  cursor: "pointer",
  textAlign: "center",
  userSelect: "none",
  minHeight: mobile ? "44px" : undefined,
});

const GameLobbyPanel: React.FC<Props> = ({
  players,
  isMinimal,
  isMobile,
  botDebugMode,
  galleryDebugMode,
  onStartGame,
  onToggleDebug,
  onToggleGalleryDebug,
  onHome,
}) => {
  const [isOpen, setIsOpen] = React.useState(true);
  // Compact screens are short: the menu goes two columns wide instead.
  const panelWidth = isMinimal ? 200 : isMobile ? 160 : 170;
  const goal = (text: string) =>
    isMinimal ? null : (
      <div style={{ color: "#bbb", fontSize: "9px", textAlign: "center" }}>
        {text}
      </div>
    );

  return (
    <div
      data-testid="mode-menu"
      style={{
        position: "fixed",
        top: isMinimal ? "8px" : "10px",
        left: isMinimal ? "8px" : "10px",
        width: panelWidth,
        // Scrolls instead of running under the touch controls.
        maxHeight: "var(--mc-panel-max-height, none)",
        overflowY: "auto",
        padding: isMinimal ? "3px 5px" : "8px 10px",
        backgroundColor: "rgba(0,0,0,0.88)",
        border: "1px solid rgba(255,255,255,0.22)",
        borderRadius: isMinimal ? "3px" : "6px",
        color: "white",
        fontFamily: "monospace",
        fontSize: isMinimal ? "8px" : "11px",
        zIndex: 1000,
        boxSizing: "border-box",
      }}
    >
      {isMinimal && (
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          style={btn("rgba(0,0,0,0)", "#555", isMobile)}
        >
          🎮 Game Modes {isOpen ? "▾" : "▸"}
        </button>
      )}
      {!isMinimal && (
        <div
          style={{
            marginBottom: "6px",
            fontSize: "12px",
            fontWeight: "bold",
            textAlign: "center",
          }}
        >
          🎮 Game Modes
        </div>
      )}
      {!isMinimal && (
        <div
          style={{
            marginBottom: "6px",
            color: "#aaa",
            fontSize: "9px",
            textAlign: "center",
          }}
        >
          You vs bots
        </div>
      )}

      <div
        style={
          isMinimal
            ? {
                display: isOpen ? "grid" : "none",
                gridTemplateColumns: "1fr 1fr",
                gap: "4px",
                marginTop: "4px",
              }
            : { display: "flex", flexDirection: "column", gap: "4px" }
        }
      >
        <button
          onClick={() => onStartGame("shooting_gallery")}
          style={btn("rgba(200,160,0,0.85)", "#ffd700", isMobile)}
        >
          {isMinimal ? "🎯 Gallery" : "🎯 Shooting Gallery"}
        </button>
        {goal("Start here: hit targets before time runs out.")}

        <button
          onClick={() => onStartGame("tag")}
          style={btn("rgba(55,120,200,0.8)", "#4a90e2", isMobile)}
        >
          {isMinimal
            ? "🏃 Tag"
            : `🏃 Tag${players.size <= 1 ? " (Practice)" : ""}`}
        </button>
        {goal("Laser tag: pass IT on to the bot.")}

        {players.size >= 2 && (
          <button
            onClick={() => onStartGame("deathmatch")}
            style={btn("rgba(180,40,40,0.8)", "#dc3545", isMobile)}
          >
            💀 Deathmatch
          </button>
        )}
        {players.size >= 2 && goal("First to 10 kills wins.")}

        {players.size >= 2 && (
          <button
            onClick={() => onStartGame("ctf")}
            style={btn("rgba(120,60,170,0.8)", "#9b59b6", isMobile)}
          >
            🚩 CTF
          </button>
        )}
        {players.size >= 2 && goal("Bring the enemy flag back to base.")}

        <div
          style={{
            gridColumn: "1 / -1",
            height: "1px",
            background: "rgba(255,255,255,0.12)",
            margin: "2px 0",
          }}
        />

        <button
          onClick={openHelp}
          style={btn("rgba(50,50,80,0.85)", "#555", isMobile)}
        >
          🕹️ Controls
        </button>

        <button
          onClick={onHome}
          style={btn("rgba(50,50,80,0.85)", "#555", isMobile)}
        >
          {isMinimal ? "🏠 Home" : "🏠 Back to home"}
        </button>

        {onToggleDebug && (
          <button
            onClick={onToggleDebug}
            style={btn(
              botDebugMode ? "rgba(180,30,30,0.8)" : "rgba(200,120,0,0.8)",
              botDebugMode ? "#dc3545" : "#ff8c00",
              isMobile,
            )}
          >
            {botDebugMode ? "⏹ Debug OFF" : "🔧 Debug Mode"}
          </button>
        )}

        {onToggleGalleryDebug && (
          <button
            onClick={onToggleGalleryDebug}
            style={btn(
              galleryDebugMode ? "rgba(180,30,30,0.8)" : "rgba(0,140,80,0.8)",
              galleryDebugMode ? "#dc3545" : "#00aa64",
              isMobile,
            )}
          >
            {galleryDebugMode ? "⏹ Gallery OFF" : "🎯 Gallery Debug"}
          </button>
        )}
      </div>
    </div>
  );
};

export default GameLobbyPanel;
