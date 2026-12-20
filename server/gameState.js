// server/gameState.js
export const startGame = (mode) => {
  const clientCount = Object.keys(gameState.clients || {}).length;
  gameState.mode = mode;
  gameState.startTime = Date.now();
  gameState.scores = {};
};

export const endGame = () => {
  const durationMs = gameState.startTime
    ? Date.now() - gameState.startTime
    : null;
  // Reset game state
  gameState.isActive = false;
  gameState.mode = "none";
  gameState.itPlayerId = null;
  gameState.startTime = null;
};
