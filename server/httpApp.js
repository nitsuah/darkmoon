/**
 * HTTP side of the multiplayer server: health, status and wallet sign-in
 * routes, CORS, rate limiting, the SPA fallback and the error handler.
 *
 * Split out from `server/index.js`, which calls `app.listen` at import time and
 * so cannot be imported in a test.
 */
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { createCorsOptions, CORS_ERROR_CODE } from "./cors.js";
import { healthStatusCode } from "./health.js";
import { GAME_EVENTS } from "./logger.js";

export function createHttpApp({
  logger,
  walletAuth,
  ALLOWED_ORIGINS,
  currentHealthReport,
}) {
  // Create router (Express 5 has native async support)
  const router = express.Router();

  // Health / observability endpoint. Reports server status, uptime, active player
  // count, and active game count. Used by the Docker HEALTHCHECK, the Render
  // healthCheckPath, and any external uptime monitor.
  router.get("/health", (req, res) => {
    const report = currentHealthReport();
    res.status(healthStatusCode(report)).json(report);
  });

  // Main route for production - simple status page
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

  // Wallet sign-in. POST /auth/nonce hands out a one-time message to sign;
  // POST /auth/verify checks the signature and returns a session token that the
  // client passes in the Socket.io handshake (`auth.token`).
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

  // ...existing code...

  // Create express app and listen on specified port
  const app = express();

  // Shared CORS policy: the same allow-list guards the HTTP app and the Socket.io
  // handshake, so anything that can reach /health can also open a socket.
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

  // API routes must be mounted BEFORE the SPA fallback. `req.accepts("html")` is
  // truthy for `Accept: */*` (curl, the Docker HEALTHCHECK, and platform probes
  // all send it), so a fallback registered first would answer /health with
  // index.html and the endpoint would never run.
  app.use(router);

  // Serve index.html for all non-API, non-static routes (SPA support)
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    // If the request accepts HTML, serve index.html
    if (req.accepts("html")) {
      res.sendFile("index.html", { root: "dist" });
    } else {
      next();
    }
  });

  // Central error handler. Keeps every failure path on the structured logger
  // instead of Express's default handler, which prints an unstructured stack
  // trace to stdout and would break the "all log output is JSON" guarantee.
  // The unused `next` parameter is required: Express identifies error handlers by
  // arity, and a 3-argument function is treated as ordinary middleware.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.code === CORS_ERROR_CODE) {
      // Already logged by the CORS rejection hook; answer with a clean 403.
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

  return app;
}
