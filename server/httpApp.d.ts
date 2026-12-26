import type { Express } from "express";
import type { HealthReport } from "./health.js";
import type { Logger } from "./logger.js";
import type { WalletAuth } from "./walletAuth.js";

export function createHttpApp(options: {
  logger: Logger;
  walletAuth: WalletAuth;
  ALLOWED_ORIGINS: string[];
  currentHealthReport: () => HealthReport;
}): Express;
