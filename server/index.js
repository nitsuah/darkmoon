import { Server } from "socket.io";
import {
  validatePosition,
  validateRotation,
  validateChatMessage,
} from "./validation.js";
import { createLogger, GAME_EVENTS } from "./logger.js";
import { parseAllowedOrigins, createCorsOptions } from "./cors.js";
import { buildHealthReport } from "./health.js";
import { resolvePort } from "./port.js";
import { createWalletAuth } from "./walletAuth.js";
import { createRateLimiter } from "./rateLimit.js";
import { createHttpApp } from "./httpApp.js";
import { createMatchHandlers } from "./matchHandlers.js";

const PORT = resolvePort(process.env.PORT);
const SERVER_STARTED_AT = Date.now();
const APP_VERSION = process.env.APP_VERSION || null;

// Structured JSON logger. Every server log line is a single JSON object so log
// aggregators can index fields directly. Level is controlled by LOG_LEVEL.
const logger = createLogger({
  level: process.env.LOG_LEVEL,
  base: { service: "darkmoon-server" },
});

// Without WALLET_AUTH_SECRET the signing key is random per process: sessions are
// still safe, but they stop working after a restart or on another instance.
if (!process.env.WALLET_AUTH_SECRET) {
  logger.warn("auth.ephemeral_secret", {
    reason: "WALLET_AUTH_SECRET not set; sessions reset on restart",
  });
}
const walletAuth = createWalletAuth({
  secret: process.env.WALLET_AUTH_SECRET || undefined,
});

// A bare `*` in ALLOWED_ORIGINS is dropped by parseAllowedOrigins (see cors.js
// for why); log it so a misconfigured deploy is visible instead of silently
// falling back to the default allow-list.
const ALLOWED_ORIGINS = parseAllowedOrigins(
  process.env.ALLOWED_ORIGINS,
  ({ entry }) =>
    logger.warn(GAME_EVENTS.CORS_UNSAFE_WILDCARD_DROPPED, { entry }),
);

// Rate limiting configuration. Limits are applied per-client within a time
// window (see checkRateLimit windowMs parameter). The default window used by
// checkRateLimit is 1000ms (1 second) unless a different window is supplied
// (e.g. chat uses a 60000ms window in some callers).
const RATE_LIMITS = {
  MOVE: 100, // Max 100 move events per default window (typically 1s)
  CHAT: 10, // Max 10 chat messages per default window (override to 60000ms for per-minute checks)
  GAME_ACTION: 5, // Max 5 game actions per default window (typically 1s)
};

const rateLimiter = createRateLimiter({
  onCleanup: (removedEntries) =>
    logger.debug("ratelimit.cleanup", { removedEntries }),
});
const checkRateLimit = rateLimiter.check;

/**
 * Build the current health snapshot from live server state.
 * @returns {object} Health report.
 */
const currentHealthReport = () =>
  buildHealthReport({
    connections: ioServer ? ioServer.engine.clientsCount : 0,
    clients,
    gameState,
    startedAt: SERVER_STARTED_AT,
    version: APP_VERSION,
  });

const app = createHttpApp({
  logger,
  walletAuth,
  ALLOWED_ORIGINS,
  currentHealthReport,
});

const server = app.listen(PORT, () => {
  logger.info(GAME_EVENTS.SERVER_STARTED, {
    port: PORT,
    allowedOrigins: ALLOWED_ORIGINS,
    logLevel: process.env.LOG_LEVEL || "info",
    nodeEnv: process.env.NODE_ENV || "development",
  });
});

const ioServer = new Server(server, {
  cors: createCorsOptions(ALLOWED_ORIGINS, ({ origin }) =>
    logger.warn(GAME_EVENTS.CORS_REJECTED, { origin, transport: "websocket" }),
  ),
});

// Multiplayer requires a wallet session: refuse any socket without a valid token.
ioServer.use(walletAuth.requireSocketSession);

let clients = {};
let gameState = {
  isActive: false,
  mode: "none",
  itPlayerId: null,
  startTime: null,
};

const registerMatchHandlers = createMatchHandlers({
  ioServer,
  logger,
  clients,
  gameState,
  checkRateLimit,
  RATE_LIMITS,
  rateLimiter,
});

// Socket app msgs
ioServer.on("connection", (client) => {
  //Add a new client indexed by their id
  clients[client.id] = {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  };

  // Count from the tracked map rather than engine.clientsCount: the engine
  // counter has not yet been decremented inside a `disconnect` handler, so the
  // map is the only source that is accurate on both edges.
  logger.playerConnected({
    playerId: client.id,
    activePlayers: Object.keys(clients).length,
  });

  ioServer.sockets.emit("move", clients);

  // Use client.id from Socket instance to prevent position spoofing
  client.on("move", ({ rotation, position }) => {
    // Rate limit check
    if (checkRateLimit(client.id, "move", RATE_LIMITS.MOVE)) {
      logger.warn(GAME_EVENTS.RATE_LIMITED, {
        playerId: client.id,
        action: "move",
      });
      return;
    }

    // Validate input
    if (!validatePosition(position)) {
      logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
        playerId: client.id,
        field: "position",
      });
      client.emit("error", { message: "Invalid position data" });
      return;
    }

    if (!validateRotation(rotation)) {
      logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
        playerId: client.id,
        field: "rotation",
      });
      client.emit("error", { message: "Invalid rotation data" });
      return;
    }

    if (clients[client.id]) {
      clients[client.id].position = position;
      clients[client.id].rotation = rotation;

      ioServer.sockets.emit("move", clients);
    }
  });

  // Handle chat messages
  client.on("chat-message", async (message) => {
    // Rate limit check (10 messages per minute)
    if (checkRateLimit(client.id, "chat", RATE_LIMITS.CHAT, 60000)) {
      logger.warn(GAME_EVENTS.RATE_LIMITED, {
        playerId: client.id,
        action: "chat",
      });
      client.emit("error", { message: "Slow down! Too many messages." });
      return;
    }

    // Validate message
    if (!validateChatMessage(message)) {
      logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
        playerId: client.id,
        field: "chatMessage",
      });
      client.emit("error", { message: "Invalid message format" });
      return;
    }

    // Message bodies are user content and are intentionally not logged; only
    // metadata is recorded.
    logger.info(GAME_EVENTS.CHAT_MESSAGE, {
      playerId: client.id,
      messageLength: message.message.length,
    });

    // Basic profanity filter (configurable in CHAT_PROFANITY) - use helper
    const defaultBadWords = [
      "fuck",
      "shit",
      "damn",
      "bitch",
      "asshole",
      "bastard",
      "crap",
      "piss",
      "dick",
      "cock",
      "pussy",
      "fag",
      "faggot",
      "nigger",
      "nigga",
      "retard",
      "whore",
      "slut",
      "cunt",
      "motherfucker",
      "fucker",
      "dipshit",
      "dumbass",
      "jackass",
    ];
    const { getBadWordsFromEnv, filterText } = await import("./profanity.js");
    const envList = getBadWordsFromEnv(process.env.CHAT_PROFANITY);
    const badWords = envList && envList.length > 0 ? envList : defaultBadWords;

    const filteredMessage = {
      ...message,
      message: filterText(message.message, badWords),
      timestamp: Date.now(),
    };

    // Broadcast to all clients
    ioServer.sockets.emit("chat-message", filteredMessage);
  });

  registerMatchHandlers(client);
});

/**
 * Graceful shutdown: stop accepting new connections, close open sockets, and
 * clear timers so the process can exit cleanly when the platform sends SIGTERM
 * (Render/Docker deploy or scale-down).
 *
 * @param {string} signal - The signal that triggered shutdown.
 */
const shutdown = (signal) => {
  logger.info(GAME_EVENTS.SERVER_SHUTDOWN, {
    signal,
    activePlayers: ioServer ? ioServer.engine.clientsCount : 0,
    uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
  });

  rateLimiter.stop();

  ioServer.close(() => {
    server.close(() => {
      process.exit(0);
    });
  });

  // Failsafe: force exit if connections do not drain within 10 seconds.
  setTimeout(() => process.exit(0), 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
