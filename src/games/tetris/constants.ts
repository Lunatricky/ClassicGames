export const TETRIS_COLS = 10;
export const TETRIS_VISIBLE_ROWS = 20;
export const TETRIS_HIDDEN_ROWS = 2;
export const TETRIS_ROWS = TETRIS_VISIBLE_ROWS + TETRIS_HIDDEN_ROWS;

export const LOCK_DELAY_MS = 500;
export const MAX_LOCK_RESETS = 15;
export const LINE_CLEAR_MS = 280;
export const TETRIS_CLEAR_MS = 420;

export const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type PieceType = (typeof PIECE_TYPES)[number];

export const PIECE_COLORS: Record<PieceType, string> = {
  I: '#00E5FF',
  O: '#FFE600',
  T: '#B24CFF',
  S: '#76FF03',
  Z: '#FF2D95',
  J: '#3478FF',
  L: '#FF8C1A',
};

export const LINE_SCORES = [0, 100, 300, 500, 800] as const;

export function gravityIntervalMs(level: number): number {
  return Math.max(100, 1000 - 80 * (level - 1));
}

export function levelFromLines(totalLines: number): number {
  return Math.floor(totalLines / 10) + 1;
}

export const TETRIS_CONTROLS = {
  tapMaxDistance: 14,
  swipeMinDistance: 18,
  dasMs: 170,
  arrMs: 45,
  softDropMs: 40,
};
