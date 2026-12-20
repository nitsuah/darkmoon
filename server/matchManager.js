// server/matchManager.js
import { gameState } from "./gameState.js";
import { logger } from "./logger.js";

const matchState = {
  isRunning: false,
  mode: "none",
  startTime: null,
  endTime: null,
  players: [], // Will be populated from gameState.clients
};

export const startMatch = (mode) => {
  if (gameState.isActive) {
    logger.warn("match.start_failed", { reason: "game_active" });
    return false;
  }

  // Validate mode
  const validModes = ["deathmatch", "tag", "ctf", "gallery"];
  if (!validModes.includes(mode)) {
    logger.error("match.start_invalid_mode", { mode });
    return false;
  }

  // Ensure minimum players
  const clientCount = Object.keys(gameState.clients || {}).length;
  if (clientCount < 2 && mode !== "solo") {
    logger.warn("match.start_rejected", {
      reason: "insufficient_players",
      playerCount: clientCount,
    });
    return false;
  }

  // Set up match state
  gameState.isActive = true;
  gameState.mode = mode;
  gameState.startTime = Date.now();
  gameState.itPlayerId = null; // Will be set in game start logic
  matchState.isRunning = true;
  matchState.mode = mode;
  matchState.startTime = gameState.startTime;
  matchState.players = Object.keys(gameState.clients || {});
  matchState.endTime = null;

  logger.gameStarted({ mode, playerCount: matchState.players.length });
  return true;
};

export const endMatch = () => {
  if (!gameState.isActive) {
    logger.warn("match.end_failed", { reason: "game_inactive" });
    return false;
  }

  const durationMs = gameState.startTime
    ? Date.now() - gameState.startTime
    : null;
  logger.gameEnded({
    mode: gameState.mode,
    durationMs,
    playerCount: matchState.players.length,
    finalScores: gameState.scores || {},
  });

  // Reset game state
  gameState.isActive = false;
  gameState.mode = "none";
  gameState.startTime = null;
  gameState.itPlayerId = null;
  gameState.scores = {};
  matchState.isRunning = false;
  matchState.endTime = Date.now();
  matchState.players = [];

  // Reset player cooldowns
  Object.values(gameState.clients || {}).forEach((p) => {
    p.lastTagTime = undefined;
    p.lastTaggedById = undefined;
  });

  ioServer.sockets.emit("game-end");
  return true;
};

export const resetMatch = () => {
  endMatch();
  // Additional reset logic if needed
};

export default {
  matchState,
  startMatch,
  endMatch,
  resetMatch,
};
