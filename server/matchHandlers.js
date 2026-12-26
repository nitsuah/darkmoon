/**
 * Socket handlers for the match itself: start, tag, end and the disconnect of a
 * player, along with the per-match scores.
 *
 * Split out from `server/index.js`. `clients` and `gameState` are shared with it
 * and are only ever mutated in place.
 */
import { validateGameMode } from "./validation.js";
import { GAME_EVENTS } from "./logger.js";
import { authorizeTag } from "./tagAuthorization.js";
import { resolveItHandoff } from "./itHandoff.js";

/** Returns a function that registers the match handlers on one socket. */
export function createMatchHandlers({
  ioServer,
  logger,
  clients,
  gameState,
  checkRateLimit,
  RATE_LIMITS,
  rateLimiter,
}) {
  // Per-player scores for the active match. Reset on game start and game end.
  let scores = {};

  /**
   * Award a point to a player and emit a structured score-change record.
   * @param {string} playerId - Player receiving the point.
   * @param {number} delta - Points to add.
   * @param {string} reason - Why the score changed (e.g. "tag").
   */
  const awardScore = (playerId, delta, reason) => {
    const previousScore = scores[playerId] ?? 0;
    const newScore = previousScore + delta;
    scores[playerId] = newScore;

    logger.scoreChanged({ playerId, previousScore, newScore, reason });
    return newScore;
  };

  return (client) => {
    // Handle game start
    client.on("game-start", (gameData) => {
      // Rate limit game actions
      if (checkRateLimit(client.id, "game", RATE_LIMITS.GAME_ACTION)) {
        logger.warn(GAME_EVENTS.RATE_LIMITED, {
          playerId: client.id,
          action: "game-start",
        });
        return;
      }

      // Validate game mode
      if (gameData && !validateGameMode(gameData.mode)) {
        logger.warn(GAME_EVENTS.VALIDATION_FAILED, {
          playerId: client.id,
          field: "gameMode",
        });
        client.emit("game-error", { message: "Invalid game mode" });
        return;
      }

      const playerCount = Object.keys(clients).length;
      // Support explicit solo practice mode (allow when at least 1 player exists)
      const isSoloRequest = gameData && gameData.mode === "solo";
      if (
        (isSoloRequest && playerCount >= 1) ||
        (!isSoloRequest && playerCount >= 2)
      ) {
        gameState.isActive = true;
        gameState.mode = gameData.mode;
        gameState.startTime = Date.now();
        scores = {};

        // Clear any tag cooldown/freeze state left over from a previous round
        // so it can't bleed into this one (mirrors TagMode.onStart).
        Object.values(clients).forEach((tracked) => {
          tracked.lastTagTime = undefined;
          tracked.lastTaggedById = undefined;
        });

        // Pick random 'it' player
        const playerIds = Object.keys(clients);
        gameState.itPlayerId =
          playerIds[Math.floor(Math.random() * playerIds.length)];

        logger.gameStarted({
          mode: gameState.mode,
          itPlayerId: gameState.itPlayerId,
          playerCount,
          requestedBy: client.id,
        });

        // Broadcast game start to all clients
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

    // Handle player tagging
    client.on("player-tagged", (data) => {
      // The actor is the sending socket, never the payload. Trusting
      // data.taggerId would let any connected client impersonate the IT player,
      // reassign `itPlayerId`, and award points to someone else.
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

      // Record cooldown/freeze state for this pair so the next player-tagged
      // event is evaluated against it (mirrors TagMode.applyTag).
      if (clients[taggerId]) {
        clients[taggerId].lastTagTime = now;
      }
      if (clients[taggedId]) {
        clients[taggedId].lastTagTime = now;
        clients[taggedId].lastTaggedById = taggerId;
      }

      awardScore(taggerId, 1, "tag");

      logger.playerTagged({ taggerId, taggedId, mode: gameState.mode });

      // Broadcast to all clients. `scores` is additive — existing clients ignore
      // it. taggerId is overridden with the authenticated actor so a spoofed
      // payload value is never relayed onward.
      ioServer.sockets.emit("player-tagged", {
        ...data,
        taggerId,
        taggedId,
        scores,
      });
    });

    // Handle game end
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

      // Clear tag cooldown/freeze state along with everything else the round
      // reset touches (mirrors TagMode.onEnd).
      Object.values(clients).forEach((tracked) => {
        tracked.lastTagTime = undefined;
        tracked.lastTaggedById = undefined;
      });

      ioServer.sockets.emit("game-end");
    });

    client.on("disconnect", () => {
      const wasIt = gameState.itPlayerId === client.id;

      // Delete their client from the object
      delete clients[client.id];

      logger.playerDisconnected({
        playerId: client.id,
        activePlayers: Object.keys(clients).length,
        wasIt,
      });

      // If the disconnecting player was IT, either hand IT to a remaining
      // player or end the round — otherwise itPlayerId keeps pointing at a
      // client that no longer exists, and no one can ever be tagged again
      // until the next game-start/game-end (mirrors
      // TagMode.onPlayerRemoved's zero-players branch).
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

      // Clean up rate limit tracking for this client
      rateLimiter.forget(client.id);

      ioServer.sockets.emit("move", clients);
    });
  };
}
