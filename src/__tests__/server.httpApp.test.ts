// @vitest-environment node
/* global fetch */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createHttpApp } from "../../server/httpApp.js";
import { createLogger } from "../../server/logger.js";
import { buildHealthReport } from "../../server/health.js";
import { createWalletAuth } from "../../server/walletAuth.js";

describe("createHttpApp", () => {
  let server: Server;
  let base: string;
  const walletAuth = createWalletAuth();

  beforeAll(async () => {
    const app = createHttpApp({
      logger: createLogger({ write: vi.fn() }),
      walletAuth,
      ALLOWED_ORIGINS: ["https://allowed.example"],
      currentHealthReport: () => buildHealthReport({ connections: 2 }),
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  it("answers the health and status routes from the report", async () => {
    const health = await fetch(`${base}/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ activePlayers: 2 });

    const root = await fetch(`${base}/`, {
      headers: { Accept: "application/json" },
    });
    expect(await root.json()).toMatchObject({
      status: "running",
      connections: 2,
    });
  });

  it("issues a nonce and rejects a bad sign-in", async () => {
    const nonce = await fetch(`${base}/auth/nonce`, { method: "POST" });
    expect(await nonce.json()).toHaveProperty("message");

    const verify = await fetch(`${base}/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(verify.status).toBe(401);
  });

  it("answers 403 to an origin outside the allow-list", async () => {
    const res = await fetch(`${base}/health`, {
      headers: { Origin: "https://other.example" },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Origin not allowed" });
  });
});
