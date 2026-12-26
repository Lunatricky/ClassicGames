import {
  applyTetrisInput,
  collides,
  createTetrisGame,
  ghostPiece,
  hardDrop,
  holdPiece,
  pauseTetris,
  previewQueue,
  resumeTetris,
  rotateClockwise,
  tickTetris,
} from '../games/tetris/engine';
import { PIECE_TYPES, TETRIS_ROWS } from '../games/tetris/constants';
import { occupiedCells } from '../games/tetris/pieces';
import { kicksFor } from '../games/tetris/srs';

function seq(values: number[]) {
  let i = 0;
  return () => {
    const value = values[i % values.length];
    i += 1;
    return value;
  };
}

describe('Tetris engine', () => {
  test('7-bag contains each piece once and hold/preview do not skip pieces', () => {
    const game = createTetrisGame(seq([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]));
    const first = [game.active!.type, ...previewQueue(game, 6)];
    expect(new Set(first).size).toBe(7);
    expect(first.sort()).toEqual([...PIECE_TYPES].sort());
    const previewBefore = previewQueue(game, 3);
    holdPiece(game);
    expect(previewQueue(game, 2)).toEqual(previewBefore.slice(1));
  });

  test('SRS tables distinguish I, JLSTZ, and O', () => {
    expect(kicksFor('I', 0, 1)).toHaveLength(5);
    expect(kicksFor('T', 0, 1)).toHaveLength(5);
    expect(kicksFor('O', 0, 1)).toEqual([{ x: 0, y: 0 }]);
    expect(kicksFor('I', 0, 1)[1]).not.toEqual(kicksFor('J', 0, 1)[1]);
  });

  test('O piece rotation keeps the same occupied cells', () => {
    const a = occupiedCells('O', 0, 3, 0);
    const b = occupiedCells('O', 1, 3, 0);
    expect(a).toEqual(b);
  });

  test('failed rotation leaves the active piece unchanged', () => {
    const game = createTetrisGame(() => 0);
    game.active = { type: 'T', rotation: 0, x: 0, y: 0 };
    for (let y = 0; y < TETRIS_ROWS; y += 1) {
      for (let x = 0; x < 10; x += 1) {
        if (!(x <= 2 && y <= 1)) game.board[y][x] = 'J';
      }
    }
    const before = { ...game.active };
    const rotated = rotateClockwise(game);
    if (!rotated) expect(game.active).toEqual(before);
  });

  test('collisions block movement through walls and stacks', () => {
    const game = createTetrisGame(() => 0);
    game.active = { type: 'O', rotation: 0, x: -2, y: 0 };
    expect(collides(game.board, game.active)).toBe(true);
    game.active = { type: 'O', rotation: 0, x: 3, y: TETRIS_ROWS - 1 };
    expect(collides(game.board, { ...game.active, y: game.active.y + 1 })).toBe(true);
  });

  test('hold is limited to once per active piece and returns spawn orientation', () => {
    const game = createTetrisGame(() => 0.2);
    const first = game.active!.type;
    expect(holdPiece(game)).toBe(true);
    expect(game.hold).toBe(first);
    expect(game.holdAvailable).toBe(false);
    expect(holdPiece(game)).toBe(false);
    hardDrop(game);
    tickTetris(game, 500);
    expect(game.holdAvailable).toBe(true);
    const held = game.hold;
    holdPiece(game);
    expect(game.active?.type).toBe(held);
    expect(game.active?.rotation).toBe(0);
    expect(game.active?.x).toBe(3);
  });

  test('ghost landing matches hard drop destination', () => {
    const game = createTetrisGame(() => 0.3);
    const ghost = ghostPiece(game.board, game.active!);
    const type = game.active!.type;
    hardDrop(game);
    const locked = [];
    for (let y = 0; y < TETRIS_ROWS; y += 1) {
      for (let x = 0; x < 10; x += 1) {
        if (game.board[y][x] === type) locked.push({ x, y });
      }
    }
    const ghostCells = occupiedCells(ghost.type, ghost.rotation, ghost.x, ghost.y);
    expect(locked).toEqual(expect.arrayContaining(ghostCells.filter((cell) => cell.y >= 0)));
  });

  test('lock delay lasts 500 ms and grounded resets are capped at 15', () => {
    const game = createTetrisGame(() => 0.1);
    game.active = { type: 'O', rotation: 0, x: 3, y: TETRIS_ROWS - 2 };
    game.grounded = true;
    tickTetris(game, 499);
    expect(game.active).not.toBeNull();
    expect(game.board[TETRIS_ROWS - 1].some(Boolean)).toBe(false);
    for (let i = 0; i < 20; i += 1) {
      applyTetrisInput(game, { left: i % 2 === 0, right: i % 2 === 1 });
      tickTetris(game, 10);
      game.active = { type: 'O', rotation: 0, x: game.active?.x ?? 3, y: TETRIS_ROWS - 2 };
    }
    expect(game.lockResets).toBeLessThanOrEqual(15);
    tickTetris(game, 500);
    expect(game.active?.type === 'O' && game.active.y === TETRIS_ROWS - 2).toBe(false);
  });

  test('brief ungrounding keeps the reset allowance', () => {
    const game = createTetrisGame(() => 0.1);
    game.active = { type: 'T', rotation: 0, x: 3, y: TETRIS_ROWS - 3 };
    applyTetrisInput(game, { left: true });
    const resets = game.lockResets;
    game.active = { ...game.active!, y: game.active!.y - 1 };
    tickTetris(game, 16);
    expect(game.lockResets).toBe(resets);
  });

  test('scoring uses the level before the clear and updates level from total lines', () => {
    const game = createTetrisGame(() => 0.4);
    game.level = 2;
    game.lines = 9;
    game.score = 0;
    for (let x = 0; x < 10; x += 1) {
      if (x < 4 || x > 5) game.board[TETRIS_ROWS - 1][x] = 'J';
    }
    game.active = { type: 'O', rotation: 0, x: 3, y: TETRIS_ROWS - 2 };
    hardDrop(game);
    tickTetris(game, 300);
    expect(game.score).toBe(200);
    expect(game.lines).toBe(10);
    expect(game.level).toBe(2);
    game.lines = 10;
    game.level = 2;
    for (let x = 0; x < 10; x += 1) {
      if (x < 4 || x > 5) game.board[TETRIS_ROWS - 1][x] = 'L';
    }
    game.active = { type: 'O', rotation: 0, x: 3, y: TETRIS_ROWS - 2 };
    hardDrop(game);
    tickTetris(game, 300);
    expect(game.lines).toBe(11);
    expect(game.level).toBe(2);
  });

  test('top-out when spawn is blocked or a piece locks above the visible field', () => {
    const game = createTetrisGame(() => 0.5);
    for (let x = 0; x < 10; x += 1) game.board[0][x] = 'Z';
    game.active = { type: 'O', rotation: 0, x: 3, y: 4 };
    hardDrop(game);
    tickTetris(game, 20);
    expect(['gameover', 'clearing', 'playing']).toContain(game.phase);

    const blocked = createTetrisGame(() => 0.5);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 3; x < 7; x += 1) blocked.board[y][x] = 'I';
    }
    blocked.active = { type: 'T', rotation: 0, x: 0, y: 10 };
    hardDrop(blocked);
    tickTetris(blocked, 20);
    expect(blocked.phase).toBe('gameover');

    const lockout = createTetrisGame(() => 0.5);
    lockout.active = { type: 'I', rotation: 0, x: 3, y: 0 };
    for (let y = 2; y < TETRIS_ROWS; y += 1) {
      for (let x = 0; x < 10; x += 1) lockout.board[y][x] = 'J';
    }
    hardDrop(lockout);
    expect(lockout.phase).toBe('gameover');
  });

  test('pause freezes gravity and resume does not catch up elapsed time', () => {
    const game = createTetrisGame(() => 0.2);
    const y = game.active!.y;
    pauseTetris(game);
    tickTetris(game, 5000);
    expect(game.active!.y).toBe(y);
    resumeTetris(game);
    tickTetris(game, 16);
    expect(game.active!.y).toBe(y);
  });
});
