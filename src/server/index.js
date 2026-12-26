import express from "express";
import { Server } from "socket.io";
import cors from "cors";
import rateLimit from "express-rate-limit";
import {
  validatePosition,
  validateRotation,
  validateChatMessage,
  validateGameMode,
} from "./validation.js";
import { createLogger, GAME_EVENTS } from "./logger.js";
import {
  parseAllowedOrigins,
  createCorsOptions,
  CORS_ERROR_CODE,
} from "./cors.js";
import { buildHealthReport, healthStatusCode } from "./health.js";
import { authorizeTag } from "./tagAuthorization.js";
import { resolveItHandoff } from "./itHandoff.js";
import { resolvePort } from "./port.js";
import { createWalletAuth } from "./walletAuth.js";

const PORT = resolvePort(process.env.PORT);
const SERVER_STARTED_AT = Date.now();
const APP_VERSION = process.env.APP_VERSION || null;

const logger = createLogger({
  level: process.env.LOG_LEVEL,
  base: { service: "darkmoon-server" },
});

if (!process.env.WALLET_AUTH_SECRET) {
  logger.warn("auth.ephemeral_secret", {
    reason: "WALLET_AUTH_SECRET not set; sessions reset on restart",
  });
}
const walletAuth = createWalletAuth({
  secret: process.env.WALLET_AUTH_SECRET || undefined,
});

const ALLOWED_ORIGINS = parseAllowedOrigins(
  process.env.ALLOWED_ORIGINS,
  ({ entry }) => logger.warn(GAME_EVENTS.CORS_UNSAFE_WILDCARD_DROPPED, { entry }),
);

const RATE_LIMITS = {
  MOVE: 100,
  CHAT: 10,
  GAME_ACTION: 5,
};

const rateLimitTrackers = new Map();

const rateLimitCleanupTimer = setInterval(() => {
  const now = Date.now();
  const keysToDelete = [];

  for (const [key, tracker] of rateLimitTrackers.entries()) {
    if (now > tracker.resetTime + 300000) {
      keysToDelete.push(key);
    }
  }

  keysToDelete.forEach((key) => rateLimitTrackers.delete(key));

  if (keysToDelete.length > 0) {
    logger.debug("ratelimit.cleanup", { removedEntries: keysToDelete.length });
  }
}, 300000);

const checkRateLimit = (clientId, action, limit, windowMs = 1000) => {
  const now = Date.now();
  const key = `${clientId}:${action}`;

  if (!rateLimitTrackers.has(key)) {
    rateLimitTrackers.set(key, { count: 1, resetTime: now + windowMs });
    return false;
  }

  const tracker = rateLimitTrackers.get(key);

  if (now > tracker.resetTime) {
    tracker.count = 1;
    tracker.resetTime = now + windowMs;
    return false;
  }

  tracker.count++;
  return tracker.count > limit;
};

const router = express.Router();

const currentHealthReport = () => buildHealthReport({
  connections: ioServer ? ioServer.engine.clientsCount : 0,
  clients,
  gameState,
  startedAt: SERVER_STARTED_AT,
  version: APP_VERSION,
});

router.get("/health", (req, res) => {
  const report = currentHealthReport();
  res.status(healthStatusCode(report)).json(report);
});

router.get("/", async (req, res) => {
  const report = currentHealthReport();
  res.json({
    service: "Multi WebSocket Server",
    status: "running",
    connections: report.activePlayers,
    activePlayers: report.activePlayers,
    activeGames: report.activeGames,
    uptimeSeconds: report.uptimeSeconds,
    timestamp: report.timestamp,
  });
});

router.post("/auth/nonce", (req, res) => {
  const challenge = walletAuth.issueNonce();
  if (!challenge) {
    res.status(503).json({ error: "nonce_capacity_exceeded" });
    return;
  }
  res.json(challenge);
});

router.post(
  "/auth/verify",
  express.json({ limit: "4kb" }),
  async (req, res) => {
    const result = await walletAuth.verifySignIn(req.body ?? {});
    if (!result.ok) {
      logger.warn("auth.sign_in_rejected", { reason: result.reason });
      res.status(401).json({ error: result.reason });
      return;
    }
    logger.info("auth.sign_in", { address: result.address });
    res.json({ address: result.address, token: result.token });
  },
);

const app = express();

const corsOptions = createCorsOptions(ALLOWED_ORIGINS, ({ origin }) =>
  logger.warn(GAME_EVENTS.CORS_REJECTED, { origin, transport: "http" }),
);
app.use(cors(corsOptions));
app.use(express.static("dist"));

const httpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(httpLimiter);

app.use(router);

app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  if (req.accepts("html")) {
    res.sendFile("index.html", { root: "dist" });
  } else {
    next();
  }
});

app.use((err, req, res, next) => {
  if (err?.code === CORS_ERROR_CODE) {
    res.status(403).json({ error: "Origin not allowed" });
    return;
  }

  logger.error("http.request_failed", {
    method: req.method,
    path: req.path,
    message: err?.message,
    code: err?.code,
  });

  res.status(err?.statusCode || 500).json({ error: "Internal server error" });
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
});

ioServer.use(walletAuth.requireSocketSession);

let clients = {};
let gameState = {
  isActive: false,
  mode: "none",
  itPlayerId: null,
  startTime: null,
};

let scores = {};

const awardScore = (playerId, delta, reason) => {
  const previousScore = scores[playerId] ?? 0;
  const newScore = previousScore + delta;
  scores[playerId] = newScore;

  logger.scoreChanged({ playerId, previousScore, newScore, reason });
  return newScore;
};

ioServer.on("connection", (client) => {
  clients[client.id] = {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  };

  logger.playerConnected({
    playerId: client.id,
    activePlayers: Object.keys(clients).length,
  });

  ioServer.sockets.emit("move", clients);

  client.on("move", ({ rotation, position }) => {
    if (checkRateLimit(client.id, "move", RATE_LIMITS.MOVE)) {
      logger.warn(GAME_EVENTS.RATE_LIMITED, {
        playerId: client.id,
        action: "move",
      });
      return;
    }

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

  client.on("chat-message", async (message) => {
    if (checkRateLimit(client.id, "chat", RATE_LIMITS.CHAT, 60000)) {
      logger.warn(GAME_EVENTS.RATE_LIMITED, {
        playerId: client.id,
        action: "chat",
      });
      client.emit("error", { message: "Slow down! Too many messages." });
      return;
    }

    if (!validateChatMessage(message)) {
      logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
        playerId: client.id,
        field: "chatMessage",
      });
      client.emit("error", { message: "Invalid message format" });
      return;
    }

    const { getBadWordsFromEnv, filterText } = await import("./profanity.js");
    const envList = getBadWordsFromEnv(process.env.CHAT_PROFANITY);
    const badWords = envList && envList.length > 0 ? envList : [
      "fuck", "shit", "damn", "bitch", "asshole", "bastard", "crap", "piss", "dick", "cock", "pussy", "fag", "faggot", "nigger", "nigga", "retard", "whore", "slut", "cunt", "motherfucker", "fucker", "dipshit", "dumbass", "jackass",
    ];
    const filteredMessage = {
      ...message,
      message: filterText(message.message, badWords),
      timestamp: Date.now(),
    };

    ioServer.sockets.emit("chat-message", filteredMessage);
  });

  client.on("game-start", (gameData) => {
    if (checkRateLimit(client.id, "game", RATE_LIMITS.GAME_ACTION)) {
      logger.warn(GAME_EVENTS.RATE_LIMITED, {
        playerId: client.id,
        action: "game-start",
      });
      return;
    }

    if (gameData && !validateGameMode(gameData.mode)) {
      logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
        playerId: client.id,
        field: "gameMode",
      });
      client.emit("game-error", { message: "Invalid game mode" });
      return;
    }

    const playerCount = Object.keys(clients).length;
    const isSoloRequest = gameData && gameData.mode === "solo";
    if ((isSoloRequest && playerCount >= 1) || (!isSoloRequest && playerCount >= 2)) {
      gameState.isActive = true;
      gameState.mode = gameData.mode;
      gameState.startTime = Date.now();
      scores = {};

      Object.values(clients).forEach((tracked) => {
        tracked.lastTagTime = undefined;
        tracked.lastTaggedById = undefined;
      });

      const playerIds = Object.keys(clients);
      gameState.itPlayerId = playerIds[Math.floor(Math.random() * playerIds.length)];

      logger.gameStarted({
        mode: gameState.mode,
        itPlayerId: gameState.itPlayerId,
        playerCount,
        requestedBy: client.id,
      });

      ioServer.sockets.emit("game-start", {
        ...gameData,
        itPlayerId: gameState.itPlayerId,
        startTime: gameState.startTime,
      });
    } else {
      logger.warn("game.start_rejected", {
        playerId: client.id,
        playerCount,
        reason: "insufficient_players",
      });
      client.emit("game-error", {
        message: "Need at least 2 players to start",
      });
    }
  });

  client.on("player-tagged", (data) => {
    const taggerId = client.id;
    const taggedId = data?.taggedId;
    const now = Date.now();

    const decision = authorizeTag({
      taggerId,
      taggedId,
      gameState,
      clients,
      now,
    });

    if (!decision.ok) {
      logger.tagRejected({ taggerId, taggedId, reason: decision.reason });
      return;
    }

    gameState.itPlayerId = taggedId;

    if (clients[taggerId]) {
      clients[taggerId].lastTagTime = now;
    }
    if (clients[taggedId]) {
      clients[taggedId].lastTagTime = now;
      clients[taggedId].lastTaggedById = taggerId;
    }

    awardScore(taggerId, 1, "tag");

    ioServer.sockets.emit("player-tagged", {
      ...data,
      taggerId,
      taggedId,
      scores,
    });
  });

  client.on("game-end", () => {
    const durationMs = gameState.startTime
      ? Date.now() - gameState.startTime
      : null;

    logger.gameEnded({
      mode: gameState.mode,
      durationMs,
      playerCount: Object.keys(clients).length,
      requestedBy: client.id,
      finalScores: scores,
    });

    gameState.isActive = false;
    gameState.mode = "none";
    gameState.itPlayerId = null;
    gameState.startTime = null;
    scores = {};

    Object.values(clients).forEach((tracked) => {
      tracked.lastTagTime = undefined;
      tracked.lastTaggedById = undefined;
    });

    ioServer.sockets.emit("game-end");
  });

  client.on("disconnect", () => {
    const wasIt = gameState.itPlayerId === client.id;

    delete clients[client.id];

    logger.playerDisconnected({
      playerId: client.id,
      activePlayers: Object.keys(clients).length,
      wasIt,
    });

    if (wasIt) {
      const handoff = resolveItHandoff({
        disconnectingId: client.id,
        gameState,
        remainingClients: clients,
      });

      if (handoff.action === "end") {
        gameState.isActive = false;
        gameState.mode = "none";
        gameState.itPlayerId = null;
        gameState.startTime = null;
        scores = {};

        logger.itReassigned({
          previousItPlayerId: client.id,
          newItPlayerId: null,
          reason: "disconnect_no_players_remaining",
        });

        ioServer.sockets.emit("game-end");
      } else if (handoff.action === "reassign") {
        gameState.itPlayerId = handoff.itPlayerId;

        logger.itReassigned({
          previousItPlayerId: client.id,
          newItPlayerId: handoff.itPlayerId,
          reason: "disconnect",
        });

        ioServer.sockets.emit("it-player-changed", {
          itPlayerId: handoff.itPlayerId,
          reason: "disconnect",
        });
      }
    }

    const keysToDelete = [];
    for (const key of checkRateLimitTrackers.keys()) {
      if (key.startsWith(`${client.id}:`)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach((key) => checkRateLimitTrackers.delete(key));

    ioServer.sockets.emit("move", clients);
  });
});

process.on("SIGTERM", () => {
  const shutdown = () => {
    logger.info(GAME_EVENTS.SERVER_SHUTDOWN, {
      signal: "SIGTERM",
      activePlayers: ioServer ? ioServer.engine.clientsCount : 0,
      uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
    });

    clearInterval(rateLimitCleanupTimer);

    ioServer.close(() => {
      server.close(() => {
        process.exit(0);
      });
    });
  };
  shutdown();
});

process.on("SIGINT", () => {
  const shutdown = () => {
    logger.info(GAME_EVENTS.SERVER_SHUTDOWN, {
      signal: "SIGINT",
      activePlayers: ioServer ? ioServer.engine.clientsCount : 0,
      uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
    });

    clearInterval(rateLimitCleanupTimer);

    ioServer.close(() => {
      server.close(() => {
        process.exit(0);
      });
    });
  };
  shutdown();
});