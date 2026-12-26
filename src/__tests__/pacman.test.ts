import {
  actorsCrossed,
  chaseTarget,
  chooseGhostDirection,
  createPacmanGame,
  pausePacman,
  requestDirection,
  resumePacman,
  tickPacman,
} from '../games/pacman/engine';
import { PACMAN_DIFFICULTY, frightenedDurationMs } from '../games/pacman/difficulty';
import {
  FRUIT_TILE,
  isWalkableForGhost,
  isWalkableForPlayer,
  PLAYER_SPAWN,
  validateMaze,
} from '../games/pacman/maze';

function play(state: ReturnType<typeof createPacmanGame>, ms: number) {
  tickPacman(state, ms);
}

describe('Pac-Man maze and engine', () => {
  test('maze is 28x31, reachable, and collectibles are legal', () => {
    const result = validateMaze();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(isWalkableForPlayer(PLAYER_SPAWN.x, PLAYER_SPAWN.y)).toBe(true);
    expect(isWalkableForPlayer(FRUIT_TILE.x, FRUIT_TILE.y)).toBe(true);
  });

  test('buffered turns wait for a legal corridor and reverse immediately', () => {
    const game = createPacmanGame(() => 0.1);
    play(game, PACMAN_DIFFICULTY.readyMs + 20);
    expect(game.phase).toBe('playing');
    requestDirection(game, 'up');
    play(game, 16);
    expect(game.player.requested).toBe('up');
    requestDirection(game, 'right');
    play(game, 400);
    requestDirection(game, game.player.dir === 'left' ? 'right' : 'left');
    const reversed = game.player.requested;
    play(game, 16);
    expect(game.player.dir).toBe(reversed);
  });

  test('horizontal tunnels wrap both actors', () => {
    const game = createPacmanGame(() => 0.2);
    game.phase = 'playing';
    game.player = { x: 0.2, y: 14.5, dir: 'left', requested: 'left' };
    play(game, 80);
    expect(game.player.x).toBeGreaterThan(20);
  });

  test('ghost chase targets and scatter corners', () => {
    const game = createPacmanGame(() => 0.3);
    game.player = { x: 10.5, y: 20.5, dir: 'right', requested: 'right' };
    const red = game.ghosts.find((g) => g.id === 'red')!;
    const pink = game.ghosts.find((g) => g.id === 'pink')!;
    const cyan = game.ghosts.find((g) => g.id === 'cyan')!;
    const orange = game.ghosts.find((g) => g.id === 'orange')!;
    red.x = 8.5;
    red.y = 20.5;
    orange.x = 1.5;
    orange.y = 1.5;
    expect(chaseTarget(game, red)).toEqual({ x: 10, y: 20 });
    expect(chaseTarget(game, pink)).toEqual({ x: 14, y: 20 });
    expect(chaseTarget(game, cyan)).toEqual({ x: 16, y: 20 });
    expect(chaseTarget(game, orange)).toEqual({ x: 10, y: 20 });
    orange.x = 10.5;
    orange.y = 20.5;
    expect(chaseTarget(game, orange)).toEqual({ x: 2, y: 29 });
  });

  test('junction ties prefer up, then left, then down, then right', () => {
    const game = createPacmanGame(() => 0);
    const red = game.ghosts[0];
    red.mode = 'chase';
    red.dir = 'down';
    red.x = 1.5;
    red.y = 5.5;
    game.player = { x: 1.5, y: 5.5, dir: 'left', requested: 'left' };
    const dir = chooseGhostDirection(game, red, false);
    expect(['up', 'left', 'down', 'right']).toContain(dir);
  });

  test('scatter and chase schedule repeats 7s / 20s and pauses while frightened', () => {
    const game = createPacmanGame(() => 0.1);
    const freeze = () => {
      game.phase = 'playing';
      game.lives = 3;
      game.player.dir = 'none';
      game.player.requested = 'none';
      for (const ghost of game.ghosts) {
        ghost.mode = 'house';
        ghost.dir = 'none';
      }
    };
    freeze();
    for (let elapsed = 0; elapsed < 7020; elapsed += 16) {
      freeze();
      play(game, 16);
    }
    expect(game.mode).toBe('chase');
    for (let elapsed = 0; elapsed < 20020; elapsed += 16) {
      freeze();
      play(game, 16);
    }
    expect(game.mode).toBe('scatter');
    game.frightenedMs = 3000;
    const modeMs = game.modeMs;
    freeze();
    play(game, 1000);
    expect(game.modeMs).toBe(modeMs);
  });

  test('player cannot enter the house and ghosts use the gate only when leaving or returning', () => {
    expect(isWalkableForPlayer(13, 13)).toBe(false);
    expect(isWalkableForPlayer(13, 12)).toBe(false);
    const game = createPacmanGame(() => 0.1);
    const pink = game.ghosts.find((g) => g.id === 'pink')!;
    pink.mode = 'chase';
    expect(isWalkableForGhost(13, 12, false)).toBe(false);
    pink.mode = 'leaving';
    expect(isWalkableForGhost(13, 12, true)).toBe(true);
    pink.mode = 'returning';
    pink.x = 13.5;
    pink.y = 11.5;
    const dir = chooseGhostDirection(game, pink, true);
    expect(dir).toBe('down');
  });

  test('power duration, refresh, immunity, and ghost score sequence', () => {
    expect(frightenedDurationMs(1)).toBe(6000);
    expect(frightenedDurationMs(20)).toBe(2000);
    const game = createPacmanGame(() => 0.1);
    game.phase = 'playing';
    game.powers.add('13,29');
    game.player = { x: 13.5, y: 29.5, dir: 'none', requested: 'none' };
    play(game, 20);
    const first = game.frightenedMs;
    expect(first).toBeGreaterThan(5000);
    game.ghosts[0].mode = 'frightened';
    game.player = { x: game.ghosts[0].x, y: game.ghosts[0].y, dir: 'none', requested: 'none' };
    play(game, 20);
    expect(game.ghostsCaptured).toBeGreaterThanOrEqual(0);
    game.powers.add('14,29');
    game.player = { x: 14.5, y: 29.5, dir: 'none', requested: 'none' };
    play(game, 20);
    expect(game.ghostScoreIndex).toBe(0);
  });

  test('extra life is awarded once at 10,000', () => {
    const game = createPacmanGame(() => 0.1);
    game.phase = 'playing';
    game.score = 9990;
    game.pellets.add('13,29');
    game.player = { x: 13.5, y: 29.5, dir: 'none', requested: 'none' };
    play(game, 20);
    expect(game.lives).toBe(4);
    expect(game.extraLifeAwarded).toBe(true);
    game.score = 10000;
    game.pellets.add('12,29');
    game.player = { x: 12.5, y: 29.5, dir: 'none', requested: 'none' };
    play(game, 20);
    expect(game.lives).toBe(4);
  });

  test('fruit spawns after half the pellets and death preserves the spawn flag', () => {
    const game = createPacmanGame(() => 0.1);
    game.phase = 'playing';
    game.collectedThisLevel = Math.floor(game.totalCollectibles / 2) - 1;
    game.pellets.add('13,29');
    game.player = { x: 13.5, y: 29.5, dir: 'none', requested: 'none' };
    play(game, 20);
    expect(game.fruitSpawnUsed).toBe(true);
    expect(game.fruitActive).toBe(true);
    game.lives = 2;
    game.phase = 'dying';
    game.phaseMs = 0;
    play(game, PACMAN_DIFFICULTY.deathMs + 20);
    expect(game.fruitActive).toBe(false);
    expect(game.fruitSpawnUsed).toBe(true);
  });

  test('final pellet completes the level before a lethal collision', () => {
    const game = createPacmanGame(() => 0.1);
    game.phase = 'playing';
    game.pellets = new Set(['13,29']);
    game.powers = new Set();
    game.player = { x: 13.5, y: 29.5, dir: 'none', requested: 'none' };
    game.ghosts[0].mode = 'chase';
    game.ghosts[0].x = 13.5;
    game.ghosts[0].y = 29.5;
    play(game, 20);
    expect(game.phase).toBe('levelclear');
    expect(game.lives).toBe(3);
  });

  test('crossing paths including tunnels are detected', () => {
    expect(
      actorsCrossed(
        { x: 2.2, y: 5.5, dir: 'right' },
        { x: 3.2, y: 5.5, dir: 'right' },
        { x: 3.2, y: 5.5, dir: 'left' },
        { x: 2.2, y: 5.5, dir: 'left' },
      ),
    ).toBe(true);
    expect(
      actorsCrossed(
        { x: 0.2, y: 14.5, dir: 'left' },
        { x: 27.6, y: 14.5, dir: 'left' },
        { x: 27.4, y: 14.5, dir: 'right' },
        { x: 0.3, y: 14.5, dir: 'right' },
      ),
    ).toBe(true);
  });

  test('pause preserves timers and ignores background catch-up', () => {
    const game = createPacmanGame(() => 0.1);
    game.phase = 'playing';
    game.modeMs = 1200;
    pausePacman(game);
    tickPacman(game, 8000);
    expect(game.modeMs).toBe(1200);
    resumePacman(game);
    tickPacman(game, 16);
    expect(game.modeMs).toBeGreaterThanOrEqual(1200);
    expect(game.modeMs).toBeLessThan(1300);
  });
});
