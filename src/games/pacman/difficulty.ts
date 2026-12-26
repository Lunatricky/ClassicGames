/**
 * Initial Pac-Man difficulty and timing defaults for AMSTD ClassicGames.
 * Centralized so playtesting can retune values without changing rules.
 */
export const PACMAN_DIFFICULTY = {
  cols: 28,
  rows: 31,
  startLives: 3,
  extraLifeScore: 10000,
  pelletScore: 10,
  powerScore: 50,
  ghostScores: [200, 400, 800, 1600] as const,
  fruitScoreCapLevel: 10,
  fruitLifetimeMs: 10000,
  frightenedBaseSec: 6,
  frightenedDecaySec: 0.4,
  frightenedMinSec: 2,
  frightenedSpeedFactor: 0.6,
  frightenedFlashMs: 2000,
  scatterMs: 7000,
  chaseMs: 20000,
  releaseDelaysMs: {
    red: 0,
    pink: 2000,
    cyan: 4000,
    orange: 6000,
  },
  playerBaseSpeed: 5,
  playerSpeedPerLevel: 0.2,
  playerMaxSpeed: 6.5,
  ghostBaseSpeed: 4.4,
  ghostSpeedPerLevel: 0.2,
  ghostMaxSpeed: 6.0,
  eyesSpeed: 8.5,
  houseSpeed: 3.2,
  readyMs: 2000,
  deathMs: 1400,
  levelClearMs: 1600,
  fixedStepMs: 1000 / 60,
  turnAlign: 0.04,
  collisionRadius: 0.55,
  pelletRadius: 0.45,
  orangeChaseDistance: 8,
} as const;

export function playerSpeed(level: number): number {
  return Math.min(
    PACMAN_DIFFICULTY.playerMaxSpeed,
    PACMAN_DIFFICULTY.playerBaseSpeed + PACMAN_DIFFICULTY.playerSpeedPerLevel * (level - 1),
  );
}

export function ghostSpeed(level: number): number {
  return Math.min(
    PACMAN_DIFFICULTY.ghostMaxSpeed,
    PACMAN_DIFFICULTY.ghostBaseSpeed + PACMAN_DIFFICULTY.ghostSpeedPerLevel * (level - 1),
  );
}

export function frightenedDurationMs(level: number): number {
  const seconds = Math.max(
    PACMAN_DIFFICULTY.frightenedMinSec,
    PACMAN_DIFFICULTY.frightenedBaseSec - PACMAN_DIFFICULTY.frightenedDecaySec * (level - 1),
  );
  return seconds * 1000;
}

export function fruitScore(level: number): number {
  return 100 * Math.min(level, PACMAN_DIFFICULTY.fruitScoreCapLevel);
}
