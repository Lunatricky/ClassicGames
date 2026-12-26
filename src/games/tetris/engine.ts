import {
  gravityIntervalMs,
  levelFromLines,
  LINE_CLEAR_MS,
  LINE_SCORES,
  LOCK_DELAY_MS,
  MAX_LOCK_RESETS,
  PIECE_TYPES,
  PieceType,
  TETRIS_CLEAR_MS,
  TETRIS_COLS,
  TETRIS_HIDDEN_ROWS,
  TETRIS_ROWS,
  TETRIS_CONTROLS,
} from './constants';
import { occupiedCells, Rotation } from './pieces';
import { kicksFor, nextRotation } from './srs';

export type BoardCell = PieceType | null;
export type TetrisPhase = 'playing' | 'clearing' | 'paused' | 'gameover';

export type TetrisEvent =
  | { type: 'move' }
  | { type: 'rotate' }
  | { type: 'lock' }
  | { type: 'clear'; lines: number }
  | { type: 'levelup'; level: number }
  | { type: 'gameover' };

export interface ActivePiece {
  type: PieceType;
  rotation: Rotation;
  x: number;
  y: number;
}

export interface TetrisState {
  board: BoardCell[][];
  active: ActivePiece | null;
  hold: PieceType | null;
  holdAvailable: boolean;
  queue: PieceType[];
  bag: PieceType[];
  score: number;
  level: number;
  lines: number;
  phase: TetrisPhase;
  gravityAcc: number;
  lockAcc: number;
  lockResets: number;
  grounded: boolean;
  softDrop: boolean;
  clearRows: number[];
  clearAcc: number;
  pendingLevelUp: boolean;
  events: TetrisEvent[];
  rng: () => number;
}

export interface TetrisInput {
  left?: boolean;
  right?: boolean;
  rotate?: boolean;
  hold?: boolean;
  hardDrop?: boolean;
  softDrop?: boolean;
}

function emptyBoard(): BoardCell[][] {
  return Array.from({ length: TETRIS_ROWS }, () => Array.from({ length: TETRIS_COLS }, () => null as BoardCell));
}

function shuffleBag(rng: () => number): PieceType[] {
  const bag = [...PIECE_TYPES];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function refillQueue(state: TetrisState, min = 7): void {
  while (state.queue.length < min) {
    if (state.bag.length === 0) {
      state.bag = shuffleBag(state.rng);
    }
    const next = state.bag.shift();
    if (next) state.queue.push(next);
  }
}

function spawnPosition(type: PieceType): ActivePiece {
  return { type, rotation: 0, x: 3, y: 0 };
}

export function collides(board: BoardCell[][], piece: ActivePiece): boolean {
  return occupiedCells(piece.type, piece.rotation, piece.x, piece.y).some((cell) => {
    if (cell.x < 0 || cell.x >= TETRIS_COLS || cell.y >= TETRIS_ROWS) return true;
    if (cell.y < 0) return false;
    return board[cell.y][cell.x] !== null;
  });
}

export function ghostPiece(board: BoardCell[][], piece: ActivePiece): ActivePiece {
  const ghost = { ...piece };
  while (!collides(board, { ...ghost, y: ghost.y + 1 })) {
    ghost.y += 1;
  }
  return ghost;
}

function isGrounded(board: BoardCell[][], piece: ActivePiece): boolean {
  return collides(board, { ...piece, y: piece.y + 1 });
}

function emit(state: TetrisState, event: TetrisEvent): void {
  state.events.push(event);
}

function takeNext(state: TetrisState): PieceType {
  refillQueue(state);
  const next = state.queue.shift();
  refillQueue(state);
  if (!next) {
    throw new Error('Tetris queue underflow');
  }
  return next;
}

function spawn(state: TetrisState, type: PieceType): boolean {
  const piece = spawnPosition(type);
  if (collides(state.board, piece)) {
    state.active = piece;
    state.phase = 'gameover';
    emit(state, { type: 'gameover' });
    return false;
  }
  state.active = piece;
  state.holdAvailable = true;
  state.gravityAcc = 0;
  state.lockAcc = 0;
  state.lockResets = 0;
  state.grounded = isGrounded(state.board, piece);
  return true;
}

function lockPiece(state: TetrisState): void {
  const piece = state.active;
  if (!piece) return;
  const cells = occupiedCells(piece.type, piece.rotation, piece.x, piece.y);
  for (const cell of cells) {
    if (cell.y >= 0 && cell.y < TETRIS_ROWS && cell.x >= 0 && cell.x < TETRIS_COLS) {
      state.board[cell.y][cell.x] = piece.type;
    }
  }
  emit(state, { type: 'lock' });
  const lockedAbove = cells.every((cell) => cell.y < TETRIS_HIDDEN_ROWS);
  state.active = null;
  if (lockedAbove) {
    state.phase = 'gameover';
    emit(state, { type: 'gameover' });
    return;
  }
  const full: number[] = [];
  for (let y = 0; y < TETRIS_ROWS; y += 1) {
    if (state.board[y].every((cell) => cell !== null)) full.push(y);
  }
  if (full.length > 0) {
    state.clearRows = full;
    state.clearAcc = 0;
    state.phase = 'clearing';
    emit(state, { type: 'clear', lines: full.length });
    return;
  }
  spawn(state, takeNext(state));
}

function finishClear(state: TetrisState): void {
  const cleared = state.clearRows.length;
  if (cleared === 0) return;
  const remaining = state.board.filter((_, y) => !state.clearRows.includes(y));
  while (remaining.length < TETRIS_ROWS) {
    remaining.unshift(Array.from({ length: TETRIS_COLS }, () => null as BoardCell));
  }
  state.board = remaining;
  const award = LINE_SCORES[cleared] * state.level;
  state.score += award;
  state.lines += cleared;
  const nextLevel = levelFromLines(state.lines);
  if (nextLevel > state.level) {
    state.level = nextLevel;
    state.pendingLevelUp = true;
    emit(state, { type: 'levelup', level: nextLevel });
  } else {
    state.level = nextLevel;
  }
  state.clearRows = [];
  state.clearAcc = 0;
  state.phase = 'playing';
  spawn(state, takeNext(state));
}

function tryMove(state: TetrisState, dx: number, dy: number): boolean {
  if (!state.active || state.phase !== 'playing') return false;
  const next = { ...state.active, x: state.active.x + dx, y: state.active.y + dy };
  if (collides(state.board, next)) return false;
  state.active = next;
  return true;
}

function afterSuccessfulShift(state: TetrisState, wasGrounded: boolean): void {
  if (!state.active) return;
  const grounded = isGrounded(state.board, state.active);
  if (wasGrounded && state.lockResets < MAX_LOCK_RESETS) {
    state.lockAcc = 0;
    state.lockResets += 1;
  }
  state.grounded = grounded;
  if (!grounded) {
    state.lockAcc = 0;
  }
}

export function rotateClockwise(state: TetrisState): boolean {
  if (!state.active || state.phase !== 'playing') return false;
  const wasGrounded = isGrounded(state.board, state.active);
  const from = state.active.rotation;
  const to = nextRotation(from, true);
  const kicks = kicksFor(state.active.type, from, to);
  for (const kick of kicks) {
    const candidate: ActivePiece = {
      ...state.active,
      rotation: to,
      x: state.active.x + kick.x,
      y: state.active.y + kick.y,
    };
    if (!collides(state.board, candidate)) {
      state.active = candidate;
      emit(state, { type: 'rotate' });
      afterSuccessfulShift(state, wasGrounded);
      return true;
    }
  }
  return false;
}

export function holdPiece(state: TetrisState): boolean {
  if (!state.active || !state.holdAvailable || state.phase !== 'playing') return false;
  const current = state.active.type;
  const incoming = state.hold ?? takeNext(state);
  state.hold = current;
  state.holdAvailable = false;
  const spawned = spawn(state, incoming);
  state.holdAvailable = false;
  return spawned;
}

export function hardDrop(state: TetrisState): boolean {
  if (!state.active || state.phase !== 'playing') return false;
  state.active = ghostPiece(state.board, state.active);
  lockPiece(state);
  return true;
}

export function createTetrisGame(rng: () => number = Math.random): TetrisState {
  const state: TetrisState = {
    board: emptyBoard(),
    active: null,
    hold: null,
    holdAvailable: true,
    queue: [],
    bag: [],
    score: 0,
    level: 1,
    lines: 0,
    phase: 'playing',
    gravityAcc: 0,
    lockAcc: 0,
    lockResets: 0,
    grounded: false,
    softDrop: false,
    clearRows: [],
    clearAcc: 0,
    pendingLevelUp: false,
    events: [],
    rng,
  };
  refillQueue(state);
  spawn(state, takeNext(state));
  return state;
}

export function consumeEvents(state: TetrisState): TetrisEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

export function pauseTetris(state: TetrisState): void {
  if (state.phase === 'playing' || state.phase === 'clearing') {
    state.phase = 'paused';
    state.softDrop = false;
  }
}

export function resumeTetris(state: TetrisState): void {
  if (state.phase === 'paused') {
    state.phase = state.clearRows.length > 0 ? 'clearing' : 'playing';
  }
}

export function applyTetrisInput(state: TetrisState, input: TetrisInput): void {
  if (state.phase !== 'playing') return;
  if (input.hold) holdPiece(state);
  if (state.phase !== 'playing' || !state.active) return;
  if (input.rotate) rotateClockwise(state);
  if (input.left) {
    const wasGrounded = state.active ? isGrounded(state.board, state.active) : false;
    if (tryMove(state, -1, 0)) {
      emit(state, { type: 'move' });
      afterSuccessfulShift(state, wasGrounded);
    }
  }
  if (input.right) {
    const wasGrounded = state.active ? isGrounded(state.board, state.active) : false;
    if (tryMove(state, 1, 0)) {
      emit(state, { type: 'move' });
      afterSuccessfulShift(state, wasGrounded);
    }
  }
  if (input.hardDrop) {
    hardDrop(state);
    return;
  }
  state.softDrop = Boolean(input.softDrop);
}

export function tickTetris(state: TetrisState, dtMs: number): void {
  if (state.phase === 'paused' || state.phase === 'gameover') return;
  if (state.phase === 'clearing') {
    const duration = state.clearRows.length === 4 ? TETRIS_CLEAR_MS : LINE_CLEAR_MS;
    state.clearAcc += dtMs;
    if (state.clearAcc >= duration) {
      finishClear(state);
    }
    return;
  }
  if (!state.active) return;

  const gravity = state.softDrop ? TETRIS_CONTROLS.softDropMs : gravityIntervalMs(state.level);
  state.gravityAcc += dtMs;
  while (state.gravityAcc >= gravity && state.active && state.phase === 'playing') {
    state.gravityAcc -= gravity;
    if (tryMove(state, 0, 1)) {
      state.grounded = isGrounded(state.board, state.active);
      if (!state.grounded) state.lockAcc = 0;
    } else {
      state.grounded = true;
      break;
    }
  }

  if (!state.active || state.phase !== 'playing') return;
  state.grounded = isGrounded(state.board, state.active);
  if (state.grounded) {
    state.lockAcc += dtMs;
    if (state.lockAcc >= LOCK_DELAY_MS) {
      lockPiece(state);
    }
  } else {
    state.lockAcc = 0;
  }
}

export function previewQueue(state: TetrisState, count = 3): PieceType[] {
  refillQueue(state, count);
  return state.queue.slice(0, count);
}
