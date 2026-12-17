import * as React from "react";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { type Socket } from "socket.io-client";
import type { Clients } from "../types/socket";
import CollisionSystem from "../components/CollisionSystem";
import SoloHUD from "./Solo/components/SoloHUD";
import GameManager, { GameState, Player } from "../components/GameManager";
import type { PlayerCharacterHandle } from "../components/characters/PlayerCharacter";
import "../styles/App.css";
import { useNavigate } from "react-router-dom";
import { filterProfanity } from "../lib/constants/profanity";
import { createTagLogger } from "../lib/utils/logger";
import { useSoloGame } from "../lib/hooks/useSoloGame";

/**
 * Secure random utility for game mechanics (non-cryptographic).
 * Uses crypto.getRandomValues() to avoid CodeQL insecure-randomness alerts.
 * These are for gameplay randomness only, not security-sensitive operations.
 */
function secureRandom(): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] / 0x100000000;
}
import {
  BOT1_CONFIG,
  BOT2_CONFIG,
  BOT3_CONFIG,
  BOT4_CONFIG,
} from "../lib/constants/botConfigs";
import SoloScene from "./Solo/components/SoloScene";
import {
  W,
  A,
  S,
  D,
  Q,
  E,
  SHIFT,
  SPACE,
  KEY_1,
  KEY_2,
  KEY_3,
  KEY_4,
  KEY_5,
  KEY_R,
  KEY_TAB,
} from "../components/utils";
import { useNotifications } from "../lib/hooks/useNotifications";
import { useMobileDetection } from "../lib/hooks/useMobileDetection";
import { useRockPositions } from "../lib/hooks/useRockPositions";
import { useQualitySettings } from "../lib/hooks/useQualitySettings";
import { useMouseControls } from "../lib/hooks/useMouseControls";
import { usePointerTouchInput } from "../lib/hooks/usePointerTouchInput";
import * as gameInput from "../lib/gameInput";
import {
  useChatMessages,
  type ChatMessage,
} from "../lib/hooks/useChatMessages";
import { useGameStart } from "../lib/hooks/useGameStart";
import { useBotPositionHandlers } from "../lib/hooks/useBotPositionHandlers";
import {
  useBotDebugMode,
  useGalleryDebugMode,
  useAutoRestart,
} from "../lib/hooks/useDebugModes";
import { installTestProbe } from "../lib/testProbe";
import { createSoloProbeSnapshot } from "../lib/soloProbeSnapshot";

const tagDebug = createTagLogger("Solo");

// Keys captured for gameplay — defined once to avoid rebuilding per event.
// Tab is in this list only when not paused (see handleKeyDown below).
const GAMEPLAY_KEYS = Object.freeze([
  W,
  A,
  S,
  D,
  Q,
  E,
  SHIFT,
  SPACE,
  KEY_1,
  KEY_2,
  KEY_3,
  KEY_4,
  KEY_5,
  KEY_R,
  KEY_TAB,
]);

const Solo: React.FC = () => {
  const navigate = useNavigate();
  // Solo runs offline and never opens a multiplayer socket (the server only
  // accepts wallet-authenticated players), so there is no socket client here.
  const socketClient = null as Socket | null;
  const clients = useMemo<Clients>(() => ({}), []);
  const clientsRef = useRef<Clients>(clients);
  const [currentFPS, setCurrentFPS] = useState(60);
  const { setQuality, qualitySettings } = useQualitySettings(currentFPS);
  const [isPaused, setIsPaused] = useState(false);
  const [keysPressed, setKeysPressed] = useState<{ [key: string]: boolean }>({
    [W]: false,
    [A]: false,
    [S]: false,
    [D]: false,
    [Q]: false,
    [E]: false,
    [SHIFT]: false,
    [SPACE]: false,
    [KEY_1]: false,
    [KEY_2]: false,
    [KEY_3]: false,
    [KEY_4]: false,
    [KEY_5]: false,
    [KEY_R]: false,
    [KEY_TAB]: false,
  });
  const { chatMessages, chatVisible, setChatVisible, addChatMessage } =
    useChatMessages();
  const { mouseControls, setMouseControls } = useMouseControls();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { notifications, addNotification } = useNotifications();
  const [gameState, setGameState] = useState<GameState>({
    mode: "none",
    isActive: false,
    timeRemaining: 0,
    scores: {},
  });
  const [gamePlayers, setGamePlayers] = useState<Map<string, Player>>(
    new Map(),
  );
  const [localPlayerId] = useState(
    () => `local-${secureRandom().toString(36).slice(2, 8)}`,
  );
  const currentPlayerId = socketClient?.id || localPlayerId;
  const [joystickMove, setJoystickMove] = useState({ x: 0, y: 0 });
  const [joystickCamera, setJoystickCamera] = useState({ x: 0, y: 0 });

  const playerPositionRef = useRef<[number, number, number]>([0, 0.5, 0]);
  const bot1PositionRef = useRef<[number, number, number]>([-5, 0.5, -5]);
  const bot2PositionRef = useRef<[number, number, number]>([8, 0.5, -8]);
  const bot3PositionRef = useRef<[number, number, number]>([-8, 0.5, 8]);
  const bot4PositionRef = useRef<[number, number, number]>([8, 0.5, 8]);

  const [playerIsIt, setPlayerIsIt] = useState(true);
  const [bot1GotTagged, setBot1GotTagged] = useState(0);
  const [bot2GotTagged, setBot2GotTagged] = useState(0);
  const [bot3GotTagged] = useState(0);
  const [bot4GotTagged] = useState(0);

  const [botDebugMode, setBotDebugMode] = useState(false);
  const debugRestartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [galleryDebugMode, setGalleryDebugMode] = useState(false);
  const galleryDebugRestartRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [autoRestartSecondsLeft, setAutoRestartSecondsLeft] = useState<
    number | null
  >(null);
  const autoRestartIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const mobileJetpackTrigger = useRef(false);
  const isMobileDevice = useMobileDetection();

  // Sync mobile flag to gameInput singleton so aim assist can read it
  useEffect(() => {
    gameInput.setIsMobile(isMobileDevice);
  }, [isMobileDevice]);

  const gameManager = useRef<GameManager | null>(null);
  const [gameManagerState, setGameManagerState] = useState<GameManager | null>(
    null,
  );
  const lastWalkSoundTime = useRef(0);
  const isPausedRef = useRef(isPaused);
  const chatVisibleRef = useRef(chatVisible);
  const keysPressedRef = useRef(keysPressed);
  const collisionSystemRef = useRef<CollisionSystem>(new CollisionSystem());
  const playerCharacterRef = useRef<PlayerCharacterHandle>(null);

  // Keep refs in sync
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    chatVisibleRef.current = chatVisible;
  }, [chatVisible]);
  useEffect(() => {
    keysPressedRef.current = keysPressed;
  }, [keysPressed]);

  const setKeyState = useCallback((key: string, pressed: boolean) => {
    setKeysPressed((prev) => ({ ...prev, [key]: pressed }));
  }, []);

  const syncGameState = useCallback(() => {
    if (gameManager.current) {
      setGameState(gameManager.current.getGameState());
    }
  }, []);

  // Game timer
  useEffect(() => {
    if (!gameState.isActive || !gameManager.current) return;
    const id = setInterval(() => {
      if (gameManager.current && gameState.isActive) {
        gameManager.current.updateGameTimer(1);
        syncGameState();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [gameState.isActive, syncGameState]);

  const rockPositions = useRockPositions();
  const { initializeForSocket } = useSoloGame();
  // GameManager initialization for offline solo play
  useEffect(() => {
    try {
      const mgr = initializeForSocket(
        { id: localPlayerId },
        { setGamePlayers, setGameState, setPlayerIsIt },
        botDebugMode ? BOT2_CONFIG : BOT1_CONFIG,
      );
      if (mgr) {
        gameManager.current = mgr;
        setGameManagerState(mgr);
      }
    } catch {
      // ignore init errors in tests / non-browser envs
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (chatVisibleRef.current) return;

      if (e.ctrlKey && e.shiftKey && e.key === "D") {
        setBotDebugMode((prev) => !prev);
        tagDebug(`Bot debug mode: ${!botDebugMode ? "ENABLED" : "DISABLED"}`);
        return;
      }
      if (e.key === "Escape") {
        setIsPaused((prev) => !prev);
        return;
      }
      const key = e.key.toLowerCase();
      // Don't capture Tab during pause so HUD controls remain keyboard-navigable
      if (key === KEY_TAB && isPausedRef.current) return;
      if (GAMEPLAY_KEYS.includes(key)) {
        e.preventDefault();
        setKeyState(key, true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === KEY_TAB && isPausedRef.current) return;
      if (GAMEPLAY_KEYS.includes(key)) {
        e.preventDefault();
        setKeyState(key, false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [chatVisible, botDebugMode, setChatVisible, setKeyState]);

  // Mouse + touch controls (extracted hook)
  usePointerTouchInput(setMouseControls, isMobileDevice, chatVisible, isPaused, canvasRef);

  // --- Extracted hooks ---

  const handleStartGame = useGameStart({
    gameManagerRef: gameManager,
    setGameState,
    syncGameState,
    addNotification,
    currentPlayerId,
    BOT2_CONFIG,
    BOT3_CONFIG,
    BOT4_CONFIG,
  });

  const {
    handleBot1PositionUpdate,
    handleBot2PositionUpdate,
    handleBot3PositionUpdate,
    handleBot4PositionUpdate,
  } = useBotPositionHandlers(
    { gameManagerRef: gameManager, clientsRef, addNotification },
    bot1PositionRef,
    bot2PositionRef,
    bot3PositionRef,
    bot4PositionRef,
  );

  useBotDebugMode({
    botDebugMode,
    gameState,
    gameManagerRef: gameManager,
    currentPlayerId,
    setGameState,
    setPlayerIsIt,
    syncGameState,
    addNotification,
    debugRestartTimeoutRef,
  });

  useGalleryDebugMode({
    galleryDebugMode,
    gameState,
    gameManagerRef: gameManager,
    syncGameState,
    galleryDebugRestartRef,
  });

  useAutoRestart({
    gameState,
    autoRestartIntervalRef,
    setAutoRestartSecondsLeft,
    onRestart: handleStartGame,
  });

  // --- Test probe (dev only) ---
  useEffect(() => {
    return installTestProbe(
      () =>
        createSoloProbeSnapshot(
          playerPositionRef.current,
          currentPlayerId,
          gameManager.current ?? null,
        ),
      undefined,
      {
        // Moves the target's hitbox only; pair with freezeBots(true) so the
        // bot AI does not write its own position back on the next frame.
        placeTarget: (targetId, { x, y, z }) => {
          const mgr = gameManager.current;
          if (!mgr?.getPlayers().has(targetId)) return false;
          mgr.updatePlayerPosition(targetId, [x, y, z]);
          return true;
        },
      },
    );
  }, [currentPlayerId]);

  // --- Handlers ---

  const handlePlayerPositionUpdate = useCallback(
    (position: [number, number, number]) => {
      playerPositionRef.current = position;
      gameManager.current?.updatePlayerPosition(currentPlayerId, position);

      if (
        gameState.mode === "ctf" &&
        gameState.isActive &&
        gameManager.current
      ) {
        if (gameManager.current.pickupFlag(currentPlayerId)) {
          addNotification(
            "You grabbed the enemy flag! Get it to your base!",
            "warning",
          );
        } else if (gameManager.current.captureFlag(currentPlayerId)) {
          addNotification("Flag captured! Your team scores!", "success");
        }
      }
    },
    [currentPlayerId, gameState.mode, gameState.isActive, addNotification],
  );

  const handleEndGame = useCallback(() => {
    if (!gameManager.current) return;
    const wasMode = gameManager.current.getGameState().mode;
    gameManager.current.endGame();
    if (!botDebugMode) {
      if (wasMode === "deathmatch" || wasMode === "ctf" || wasMode === "tag") {
        gameManager.current.removePlayer("bot-2");
      }
      if (wasMode === "deathmatch" || wasMode === "ctf") {
        gameManager.current.removePlayer("bot-3");
        gameManager.current.removePlayer("bot-4");
      }
    }
    syncGameState();
    addNotification("Game ended", "info");
  }, [botDebugMode, syncGameState, addNotification]);

  const showModeMenu = useCallback(() => {
    const manager = gameManager.current;
    if (!manager) return;
    if (manager.getGameState().isActive) handleEndGame();
    manager.returnToLobby();
    // A round that ended on its own still has its extra bots in the roster.
    if (!botDebugMode) {
      ["bot-2", "bot-3", "bot-4"].forEach((id) => manager.removePlayer(id));
    }
    // Gallery debug would start a new round as soon as the menu appeared.
    setGalleryDebugMode(false);
    syncGameState();
    setIsPaused(false);
  }, [botDebugMode, handleEndGame, syncGameState]);

  // Debug buttons and the FPS counter only show with ?debug=1.
  const showDebug =
    new window.URLSearchParams(window.location.search).get("debug") === "1";

  const handleSendMessage = (message: string) => {
    const filtered = filterProfanity(message);
    const chatMessage: ChatMessage = {
      id: `${Date.now()}-${secureRandom().toString(36).slice(2, 8)}`,
      playerId: socketClient?.id || localPlayerId,
      playerName: "You",
      message: filtered,
      timestamp: Date.now(),
    };
    addChatMessage(chatMessage);
    // Offline solo has no socket, so the message stays local.
    socketClient?.emit("chat-message", { message: filtered });
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      <SoloScene
        qualitySettings={qualitySettings}
        rockPositions={rockPositions}
        playerCharacterRef={playerCharacterRef}
        keysPressedRef={keysPressedRef}
        socketClient={socketClient}
        mouseControls={mouseControls}
        clients={clients}
        gameManager={gameManagerState}
        currentPlayerId={currentPlayerId}
        joystickMove={joystickMove}
        joystickCamera={joystickCamera}
        mobileJetpackTrigger={mobileJetpackTrigger}
        lastWalkSoundTimeRef={lastWalkSoundTime}
        isPaused={isPaused}
        onPositionUpdate={handlePlayerPositionUpdate}
        playerIsIt={playerIsIt}
        setPlayerIsIt={setPlayerIsIt}
        setBot1GotTagged={setBot1GotTagged}
        setBot2GotTagged={setBot2GotTagged}
        gameState={gameState}
        setGameState={setGameState}
        botDebugMode={botDebugMode}
        galleryDebugMode={galleryDebugMode}
        playerPositionRef={playerPositionRef}
        bot1PositionRef={bot1PositionRef}
        bot2PositionRef={bot2PositionRef}
        collisionSystemRef={collisionSystemRef}
        handleBot1PositionUpdate={handleBot1PositionUpdate}
        handleBot2PositionUpdate={handleBot2PositionUpdate}
        handleBot3PositionUpdate={handleBot3PositionUpdate}
        handleBot4PositionUpdate={handleBot4PositionUpdate}
        bot1GotTagged={bot1GotTagged}
        bot2GotTagged={bot2GotTagged}
        bot3GotTagged={bot3GotTagged}
        bot4GotTagged={bot4GotTagged}
        BOT1_CONFIG={BOT1_CONFIG}
        BOT2_CONFIG={BOT2_CONFIG}
        canvasRef={canvasRef}
        BOT3_CONFIG={BOT3_CONFIG}
        BOT4_CONFIG={BOT4_CONFIG}
      />
      <SoloHUD
        isMobileDevice={isMobileDevice}
        onJoystickMove={(x, y) => setJoystickMove({ x, y })}
        onCameraMove={(x, y) => setJoystickCamera({ x, y })}
        onShoot={() =>
          setMouseControls((prev) => ({ ...prev, leftClick: true }))
        }
        onShootRelease={() =>
          setMouseControls((prev) => ({ ...prev, leftClick: false }))
        }
        onJumpPress={() => setKeyState(SPACE, true)}
        onJumpRelease={() => setKeyState(SPACE, false)}
        onJumpDoubleTap={() => {
          mobileJetpackTrigger.current = true;
          setKeyState(SPACE, true);
        }}
        onSprintPress={() => setKeyState(SHIFT, true)}
        onSprintRelease={() => setKeyState(SHIFT, false)}
        gameState={gameState}
        players={gamePlayers}
        currentPlayerId={currentPlayerId}
        onStartGame={handleStartGame}
        onEndGame={handleEndGame}
        onMainMenu={showModeMenu}
        onHome={() => navigate("/")}
        showDebug={showDebug}
        botDebugMode={botDebugMode}
        onToggleDebug={() => setBotDebugMode((prev) => !prev)}
        galleryDebugMode={galleryDebugMode}
        onToggleGalleryDebug={() => setGalleryDebugMode((prev) => !prev)}
        autoRestartSecondsLeft={autoRestartSecondsLeft}
        notifications={notifications}
        currentFPS={currentFPS}
        setQuality={setQuality}
        isPaused={isPaused}
        onResume={() => setIsPaused(false)}
        onRestart={() => {
          const mode = gameManager.current?.getGameState().mode;
          if (
            mode === "tag" ||
            mode === "deathmatch" ||
            mode === "ctf" ||
            mode === "shooting_gallery"
          ) {
            handleEndGame();
            handleStartGame(mode);
          }
          setIsPaused(false);
        }}
        onQuit={showModeMenu}
        chatVisible={chatVisible}
        setChatVisible={setChatVisible}
        chatMessages={chatMessages}
        onSendMessage={handleSendMessage}
        onPerformanceChange={setCurrentFPS}
      />
    </div>
  );
};

export default Solo;
