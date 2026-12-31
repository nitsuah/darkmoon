import React from "react";
import Tutorial from "../../../components/Tutorial";
import HelpModal from "../../../components/HelpModal";
import { MobileControls } from "../../../components/MobileControls";
import GameUI from "../../../components/GameUI";
import PerformanceMonitor from "../../../components/PerformanceMonitor";
import UtilityMenu from "../../../components/UtilityMenu";
import PauseMenu from "../../../components/PauseMenu";
import ChatBox from "../../../components/ChatBox";
import { Notification } from "../../../components/21st.dev/Notification";
import type { ChatMessage } from "../../../lib/hooks/useChatMessages";
import type {
  StartableMode,
  GameState,
  Player,
} from "../../../components/GameManager";
import type { QualityLevel } from "../../../components/QualitySettings";
import "../../../styles/Notification.css";

interface SoloHUDProps {
  isMobileDevice: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onCameraMove: (x: number, y: number) => void;
  onShoot: () => void;
  onShootRelease: () => void;
  onJumpPress: () => void;
  onJumpRelease: () => void;
  onJumpDoubleTap: () => void;
  onSprintPress: () => void;
  onSprintRelease: () => void;
  gameState: GameState;
  players: Map<string, Player>;
  currentPlayerId: string;
  onStartGame: (mode: StartableMode) => void;
  onEndGame: () => void;
  onMainMenu: () => void;
  onHome: () => void;
  showDebug?: boolean;
  botDebugMode: boolean;
  onToggleDebug: () => void;
  galleryDebugMode?: boolean;
  onToggleGalleryDebug?: () => void;
  autoRestartSecondsLeft?: number | null;
  notifications: Array<{
    id: string;
    message: string;
    type: "success" | "warning" | "error" | "info";
  }>;
  addNotification?: (
    message: string,
    type?: "success" | "warning" | "error" | "info",
  ) => void;
  currentFPS: number;
  setQuality: React.Dispatch<React.SetStateAction<QualityLevel>>;
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  chatVisible: boolean;
  setChatVisible: (v: boolean) => void;
  chatMessages: ChatMessage[];
  onSendMessage: (message: string) => void;
  onPerformanceChange: (fps: number) => void;
}

const SoloHUD: React.FC<SoloHUDProps> = ({
  isMobileDevice,
  onJoystickMove,
  onCameraMove,
  onShoot,
  onShootRelease,
  onJumpPress,
  onJumpRelease,
  onJumpDoubleTap,
  onSprintPress,
  onSprintRelease,
  gameState,
  players,
  currentPlayerId,
  onStartGame,
  onEndGame,
  onMainMenu,
  onHome,
  showDebug = false,
  botDebugMode,
  onToggleDebug,
  galleryDebugMode,
  onToggleGalleryDebug,
  autoRestartSecondsLeft,
  notifications,
  currentFPS,
  setQuality,
  isPaused,
  onPause,
  onResume,
  onRestart,
  onQuit,
  chatVisible,
  setChatVisible,
  chatMessages,
  onSendMessage,
  onPerformanceChange,
}) => {
  return (
    <>
      <Tutorial />
      <HelpModal />

      {/* Mobile Controls */}
      {isMobileDevice && (
        <MobileControls
          onJoystickMove={onJoystickMove}
          onCameraMove={onCameraMove}
          onShoot={onShoot}
          onShootRelease={onShootRelease}
          onJumpPress={onJumpPress}
          onJumpRelease={onJumpRelease}
          onJumpDoubleTap={onJumpDoubleTap}
          onSprintPress={onSprintPress}
          onSprintRelease={onSprintRelease}
        />
      )}

      {/* Game UI Overlay */}
      <GameUI
        gameState={gameState}
        players={players}
        currentPlayerId={currentPlayerId}
        onStartGame={onStartGame}
        onEndGame={onEndGame}
        onMainMenu={onMainMenu}
        onHome={onHome}
        botDebugMode={botDebugMode}
        onToggleDebug={showDebug ? onToggleDebug : undefined}
        galleryDebugMode={galleryDebugMode}
        onToggleGalleryDebug={showDebug ? onToggleGalleryDebug : undefined}
        autoRestartSecondsLeft={autoRestartSecondsLeft}
      />

      {/* Notifications */}
      <div
        className="game-notices"
        style={{
          position: "fixed",
          top: "var(--mc-notice-top, 180px)",
          right: "var(--mc-notice-right, 10px)",
          zIndex: 2000,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          pointerEvents: "none", // Default to none, components can override
          maxWidth: "300px",
        }}
      >
        {notifications.map((notification) => (
          <Notification
            key={notification.id}
            id={notification.id}
            message={notification.message}
            type={notification.type}
            style={{ pointerEvents: "auto" }}
          />
        ))}
      </div>

      {/* Performance Monitor */}
      <PerformanceMonitor
        onPerformanceChange={onPerformanceChange}
        hidden={!showDebug}
      />

      {/* Utility Menu (Mute, Quality Settings). Solo has nobody to chat with,
          so there is no chat button until multiplayer is playable. */}
      <div style={{ display: isPaused ? "none" : "contents" }}>
        <UtilityMenu
          currentFPS={currentFPS}
          showFps={showDebug}
          onQualityChange={setQuality}
          onPause={gameState.isActive ? onPause : undefined}
        />
      </div>

      {/* Pause Menu */}
      <PauseMenu
        isVisible={isPaused}
        scores={
          gameState.isActive
            ? Array.from(players.values(), (p) => ({
                id: p.id,
                name: p.name,
                // Capture the flag keeps its score per team.
                score: Math.floor(
                  gameState.scores[
                    (gameState.mode === "ctf" && p.team) || p.id
                  ] ?? 0,
                ),
              })).sort((a, b) => b.score - a.score)
            : []
        }
        onResume={onResume}
        onRestart={onRestart}
        onQuit={onQuit}
      />

      {/* Chat Box */}
      <ChatBox
        isVisible={chatVisible}
        onToggle={() => setChatVisible(!chatVisible)}
        messages={chatMessages}
        onSendMessage={onSendMessage}
        currentPlayerId={currentPlayerId}
      />
    </>
  );
};

export default SoloHUD;
