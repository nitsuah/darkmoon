export function createRateLimiter(options?: {
  onCleanup?: (removedEntries: number) => void;
}): {
  check: (
    clientId: string,
    action: string,
    limit: number,
    windowMs?: number,
  ) => boolean;
  forget: (clientId: string) => void;
  stop: () => void;
  size: () => number;
};
