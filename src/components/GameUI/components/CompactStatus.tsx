import * as React from "react";
import { GameState, Player } from "../../GameManager";

interface Props {
  gameState: GameState;
  currentPlayer: Player | undefined;
  itPlayer: Player | null | undefined;
  currentPlayerId: string;
  galleryCombo: number;
  galleryMultiplier: number;
}

/** The mode's objective or score, in a line or two. */
function objective({
  gameState,
  currentPlayer,
  itPlayer,
  currentPlayerId,
  galleryCombo,
  galleryMultiplier,
}: Props): string[] {
  const score = gameState.scores[currentPlayerId] ?? 0;
  switch (gameState.mode) {
    case "tag":
      return [
        currentPlayer?.isIt ? "YOU'RE IT" : `${itPlayer?.name ?? "?"} is IT`,
        `🏷️ ${Math.floor(score)} pts`,
      ];
    case "deathmatch":
      return [
        `💀 ${score}${gameState.killLimit ? ` / ${gameState.killLimit}` : ""}`,
      ];
    case "ctf": {
      const carrying = gameState.flags?.some(
        (f) => f.carrierId === currentPlayerId,
      );
      return [
        `🔵 ${gameState.scores["a"] ?? 0} - ${gameState.scores["b"] ?? 0} 🔴`,
        carrying
          ? "🚩 RETURN IT"
          : `You: ${currentPlayer?.team === "a" ? "🔵" : "🔴"}`,
      ];
    }
    case "shooting_gallery":
      return [
        `🎯 ${score} pts`,
        ...(galleryCombo >= 3 ? [`COMBO x${galleryMultiplier}`] : []),
      ];
    default:
      return [];
  }
}

/**
 * Essential state for the compact (small landscape) status panel, which has no
 * bottom HUD to show health and ammo.
 */
const CompactStatus: React.FC<Props> = (props) => {
  const { gameState, currentPlayer } = props;
  const health = currentPlayer?.health;
  const ammo = currentPlayer?.currentAmmo;
  return (
    <div
      data-testid="compact-status"
      style={{ fontSize: "10px", lineHeight: 1.4, textAlign: "center" }}
    >
      {health !== undefined && gameState.mode !== "shooting_gallery" && (
        <div style={{ whiteSpace: "nowrap" }}>
          ❤️ {health}
          {currentPlayer?.equippedWeaponId ? ` 🔫 ${ammo ?? "∞"}` : ""}
        </div>
      )}
      {objective(props).map((line) => (
        <div
          key={line}
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {line}
        </div>
      ))}
    </div>
  );
};

export default CompactStatus;
