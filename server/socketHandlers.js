// server/socketHandlers.js
import { ioServer } from "./index.js";
import { registerPlayer, unregisterPlayer } from "./playerManager.js";
import {
  validatePosition,
  validateRotation,
  validateChatMessage,
  validateGameMode,
} from "./validation.js";
import { resolveItHandoff } from "./itHandoff.js";
import { gameState } from "./gameState.js";
import { logger } from "./logger.js";

// Rate limit constants
const RATE_LIMITS = {
  MOVE: 5,
  CHAT: 10,
};

// Simple rate limit check (mirrors checkRateLimit)
const isRateLimited = (clientId, action, limit, windowMs = 1000) => {
  const now = Date.now();
  const key = `${clientId}:${action}`;
  const tracker = gameState.rateLimitTrackers?.get(key);
  if (!tracker) {
    gameState.rateLimitTrackers.set(key, {
      count: 1,
      resetTime: now + windowMs,
    });
    return false;
  }
  tracker.count += 1;
  return tracker.count > limit;
};

// Broadcast current client positions to all sockets
const broadcastClients = () => {
  const clients = gameState.clients || {};
  ioServer.sockets.emit("move", clients);
};

// Connection handler
export function onConnection(client) {
  // Register player
  registerPlayer(client);

  // Game start logic if conditions met
  const clientCount = Object.keys(gameState.clients || {}).length;
  if (clientCount >= 2 || (clientCount >= 1 && gameState.mode === "solo")) {
    gameState.isActive = true;
    gameState.mode = gameState.mode || "deathmatch";
    gameState.startTime = Date.now();
    gameState.itPlayerId = Math.floor(Math.random() * clientCount);
    logger.gameStarted({
      mode: gameState.mode,
      itPlayerId,
      playerCount: clientCount,
    });
    ioServer.sockets.emit("game-start", {
      mode: gameState.mode,
      itPlayerId: gameState.itPlayerId,
      startTime: gameState.startTime,
    });
  }

  // Event listeners
  client.on("move", (data) => handleMove(client, data));
  client.on("chat-message", (msg) => handleChatMessage(client, msg));
  client.on("player-tagged", (data) => handlePlayerTagged(client, data));
  client.on("game-end", () => handleGameEnd());
  client.on("disconnect", () => handleDisconnect(client));
}

// Move handler
function handleMove(client, data) {
  if (isRateLimited(client.id, "move", RATE_LIMITS.MOVE)) {
    client.emit("error", { message: "Too fast" });
    return;
  }
  const { position, rotation } = data;
  if (validatePosition(position) && validateRotation(rotation)) {
    const clients = gameState.clients;
    if (clients[client.id]) {
      clients[client.id].position = position;
      clients[client.id].rotation = rotation;
      broadcastClients();
    }
  } else {
    client.emit("error", { message: "Invalid move data" });
  }
}

// Chat handler
function handleChatMessage(client, msg) {
  if (isRateLimited(client.id, "chat", RATE_LIMITS.CHAT, 60000)) {
    client.emit("error", { message: "Slow down! Too many messages." });
    return;
  }
  if (!validateChatMessage(msg)) {
    logger.warn("VALIDATION_FAILED", {
      playerId: client.id,
      field: "chatMessage",
    });
    client.emit("error", { message: "Invalid message format" });
    return;
  }
  logger.info("CHAT_MESSAGE", {
    playerId: client.id,
    messageLength: msg.length,
  });
  ioServer.sockets.emit("chat-message", { playerId: client.id, message: msg });
}

// Player tagged handler
function handlePlayerTagged(client, data) {
  const { taggedId } = data;
  if (!taggedId) return;
  ioServer.sockets.emit("player-tagged", { ...data, taggerId: client.id });
}

// Game end handler
export function handleGameEnd() {
  const durationMs = gameState.startTime
    ? Date.now() - gameState.startTime
    : null;
  logger.gameEnded({
    mode: gameState.mode,
    durationMs,
    playerCount: Object.keys(gameState.clients || {}).length,
    finalScores: gameState.scores || {},
  });
  // Reset game state
  gameState.isActive = false;
  gameState.mode = "none";
  gameState.itPlayerId = null;
  gameState.startTime = null;
  gameState.scores = {};
  // Reset player cooldowns
  Object.values(gameState.clients || {}).forEach((p) => {
    p.lastTagTime = undefined;
    p.lastTaggedById = undefined;
  });
  ioServer.sockets.emit("game-end");
}

// Disconnect handler
export function handleDisconnect(client) {
  const wasIt = gameState.itPlayerId === client.id;
  const clients = gameState.clients;
  if (clients[client.id]) {
    delete clients[client.id];
    logger.playerDisconnected({
      playerId: client.id,
      activePlayers: Object.keys(clients).length,
      wasIt,
    });
  }

  // If IT player disconnects, end the game
  if (wasIt) {
    gameState.isActive = false;
    gameState.mode = "none";
    gameState.itPlayerId = null;
    gameState.startTime = null;
    gameState.scores = {};
    Object.values(clients || {}).forEach((p) => {
      p.lastTagTime = undefined;
      p.lastTaggedById = undefined;
    });
    ioServer.sockets.emit("game-end");
  }

  // Clean up rate limit entries for this client
  const keysToDelete = [];
  for (const key of Object.keys(gameState.rateLimitTrackers || {})) {
    if (key.startsWith(`${client.id}:`)) {
      keysToDelete.push(key);
    }
  }
  keysToDelete.forEach((key) => {
    gameState.rateLimitTrackers.delete(key);
  });

  broadcastClients();
}

// Export default for convenience
export default {
  onConnection,
  handleMove,
  handleChatMessage,
  handlePlayerTagged,
  handleGameEnd,
  handleDisconnect,
};
