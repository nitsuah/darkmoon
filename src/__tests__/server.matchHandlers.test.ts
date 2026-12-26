// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMatchHandlers } from "../../server/matchHandlers.js";
import { createLogger } from "../../server/logger.js";

type Handler = (payload?: unknown) => void;

describe("createMatchHandlers", () => {
  const emit = vi.fn();
  const forget = vi.fn();
  let clients: Record<string, object>;
  let gameState = {
    isActive: false,
    mode: "none",
    itPlayerId: null as string | null,
    startTime: null as number | null,
  };
  let register: ReturnType<typeof createMatchHandlers>;

  const connect = (id: string) => {
    const handlers: Record<string, Handler> = {};
    clients[id] = {};
    register({
      id,
      on: (event: string, handler: Handler) => {
        handlers[event] = handler;
      },
      emit: vi.fn(),
    });
    return handlers;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    clients = {};
    gameState = {
      isActive: false,
      mode: "none",
      itPlayerId: null,
      startTime: null,
    };
    register = createMatchHandlers({
      ioServer: { sockets: { emit } },
      logger: createLogger({ write: vi.fn() }),
      clients,
      gameState,
      checkRateLimit: () => false,
      RATE_LIMITS: { GAME_ACTION: 5 },
      rateLimiter: { forget },
    });
  });

  it("starts a round, scores a tag and clears it on game end", () => {
    const players = { a: connect("a"), b: connect("b") };
    players.a["game-start"]({ mode: "tag" });
    expect(gameState.isActive).toBe(true);

    const it = gameState.itPlayerId as "a" | "b";
    const other = it === "a" ? "b" : "a";
    players[it]["player-tagged"]({ taggedId: other });
    expect(gameState.itPlayerId).toBe(other);
    expect(emit).toHaveBeenCalledWith(
      "player-tagged",
      expect.objectContaining({ taggerId: it, scores: { [it]: 1 } }),
    );

    players.a["game-end"]();
    expect(gameState).toMatchObject({ isActive: false, itPlayerId: null });
    expect(emit).toHaveBeenCalledWith("game-end");
  });

  it("hands IT on when the IT player disconnects", () => {
    const players = { a: connect("a"), b: connect("b") };
    players.a["game-start"]({ mode: "tag" });
    const it = gameState.itPlayerId as "a" | "b";
    const other = it === "a" ? "b" : "a";

    players[it]["disconnect"]();

    expect(clients).not.toHaveProperty(it);
    expect(gameState.itPlayerId).toBe(other);
    expect(forget).toHaveBeenCalledWith(it);
  });
});
