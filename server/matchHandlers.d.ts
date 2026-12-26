import type { Logger } from "./logger.js";

export interface MatchSocket {
  id: string;
  on: (event: string, handler: (payload?: unknown) => void) => unknown;
  emit: (event: string, payload?: unknown) => unknown;
}

export interface MatchGameState {
  isActive: boolean;
  mode: string;
  itPlayerId: string | null;
  startTime: number | null;
}

export function createMatchHandlers(options: {
  ioServer: {
    sockets: { emit: (event: string, payload?: unknown) => unknown };
  };
  logger: Logger;
  clients: Record<string, object>;
  gameState: MatchGameState;
  checkRateLimit: (clientId: string, action: string, limit: number) => boolean;
  RATE_LIMITS: { GAME_ACTION: number };
  rateLimiter: { forget: (clientId: string) => void };
}): (client: MatchSocket) => void;
