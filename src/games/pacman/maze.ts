import { PACMAN_DIFFICULTY } from './difficulty';

export const MAZE_LAYOUT = [
  '############################',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o####.#####.##.#####.####o#',
  '#.####.#####.##.#####.####.#',
  '#..........................#',
  '#.####.##.########.##.####.#',
  '#.####.##.########.##.####.#',
  '#......##....##....##......#',
  '######.#####.##.#####.######',
  '     #.##..........##.#     ',
  '     #.##.###..###.##.#     ',
  '     #....###--###....#     ',
  '######.##.#HHHHHH#.##.######',
  '=......##.#HHHHHH#.##......=',
  '######.##.#HHHHHH#.##.######',
  '     #.##.########.##.#     ',
  '     #.##..........##.#     ',
  '     #.##.###..###.##.#     ',
  '######.##.###..###.##.######',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o..##................##..o#',
  '###.##.##.########.##.##.###',
  '#......##....##....##......#',
  '#.##########.##.##########.#',
  '#.##########.##.##########.#',
  '#..........................#',
  '#.####.#####.##.#####.####.#',
  '#............__............#',
  '############################',
] as const;

export type TileChar = (typeof MAZE_LAYOUT)[number][number];
export type Dir = 'up' | 'left' | 'down' | 'right' | 'none';

export const DIR_VECTORS: Record<Exclude<Dir, 'none'>, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

export const TIE_ORDER: Exclude<Dir, 'none'>[] = ['up', 'left', 'down', 'right'];

export const PLAYER_SPAWN = { x: 13, y: 29 };
export const FRUIT_TILE = { x: 14, y: 29 };
export const RED_SPAWN = { x: 13, y: 11 };
export const HOUSE_EXIT = { x: 13, y: 11 };
export const HOUSE_HOME = {
  pink: { x: 13, y: 14 },
  cyan: { x: 12, y: 14 },
  orange: { x: 15, y: 14 },
  red: { x: 14, y: 14 },
};

export const SCATTER_CORNERS = {
  red: { x: 25, y: 1 },
  pink: { x: 2, y: 1 },
  cyan: { x: 25, y: 29 },
  orange: { x: 2, y: 29 },
};

export function tileAt(x: number, y: number): string {
  const col = wrapCol(x, y);
  if (y < 0 || y >= PACMAN_DIFFICULTY.rows || col < 0 || col >= PACMAN_DIFFICULTY.cols) return '#';
  return MAZE_LAYOUT[y][col];
}

export function wrapCol(x: number, y: number): number {
  if (y === 14) {
    const cols = PACMAN_DIFFICULTY.cols;
    return ((x % cols) + cols) % cols;
  }
  return x;
}

export function isWall(x: number, y: number): boolean {
  const tile = tileAt(x, y);
  return tile === '#' || tile === ' ';
}

export function isGate(x: number, y: number): boolean {
  return tileAt(x, y) === '-';
}

export function isHouse(x: number, y: number): boolean {
  return tileAt(x, y) === 'H';
}

export function isWalkableForPlayer(x: number, y: number): boolean {
  const tile = tileAt(x, y);
  return tile === '.' || tile === 'o' || tile === '_' || tile === '=';
}

export function isWalkableForGhost(x: number, y: number, canUseGate: boolean): boolean {
  const tile = tileAt(x, y);
  if (tile === '.' || tile === 'o' || tile === '_' || tile === '=' || tile === 'H') return true;
  if (tile === '-' && canUseGate) return true;
  return false;
}

export function collectibleTiles(): { x: number; y: number; kind: 'pellet' | 'power' }[] {
  const tiles: { x: number; y: number; kind: 'pellet' | 'power' }[] = [];
  MAZE_LAYOUT.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === '.') tiles.push({ x, y, kind: 'pellet' });
      if (tile === 'o') tiles.push({ x, y, kind: 'power' });
    });
  });
  return tiles;
}

export function validateMaze(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (MAZE_LAYOUT.length !== PACMAN_DIFFICULTY.rows) {
    errors.push(`Expected ${PACMAN_DIFFICULTY.rows} rows`);
  }
  MAZE_LAYOUT.forEach((row, y) => {
    if (row.length !== PACMAN_DIFFICULTY.cols) {
      errors.push(`Row ${y} has length ${row.length}`);
    }
  });

  const collectibles = collectibleTiles();
  const powers = collectibles.filter((tile) => tile.kind === 'power');
  if (powers.length !== 4) errors.push(`Expected 4 power pellets, found ${powers.length}`);

  for (const tile of collectibles) {
    const ch = tileAt(tile.x, tile.y);
    if (ch === '#' || ch === ' ' || ch === 'H' || ch === '-') {
      errors.push(`Collectible at ${tile.x},${tile.y} is inside a wall or house`);
    }
  }

  const tunnel = MAZE_LAYOUT[14];
  if (tunnel[0] !== '=' || tunnel[27] !== '=') {
    errors.push('Tunnel row must wrap on both horizontal edges');
  }

  const reachable = reachableFrom(PLAYER_SPAWN.x, PLAYER_SPAWN.y, true);
  for (const tile of collectibles) {
    if (!reachable.has(`${tile.x},${tile.y}`)) {
      errors.push(`Collectible ${tile.x},${tile.y} is unreachable from player spawn`);
    }
  }
  if (!isWalkableForPlayer(PLAYER_SPAWN.x, PLAYER_SPAWN.y)) {
    errors.push('Player spawn is not walkable');
  }
  if (!reachable.has(`${FRUIT_TILE.x},${FRUIT_TILE.y}`)) {
    errors.push('Fruit tile is unreachable');
  }

  return { ok: errors.length === 0, errors };
}

export function reachableFrom(startX: number, startY: number, player: boolean): Set<string> {
  const seen = new Set<string>();
  const queue = [{ x: startX, y: startY }];
  seen.add(`${startX},${startY}`);
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const dir of TIE_ORDER) {
      const vec = DIR_VECTORS[dir];
      let nx = current.x + vec.x;
      const ny = current.y + vec.y;
      if (ny === 14) nx = wrapCol(nx, ny);
      const walkable = player ? isWalkableForPlayer(nx, ny) : isWalkableForGhost(nx, ny, true);
      const key = `${wrapCol(nx, ny)},${ny}`;
      if (walkable && !seen.has(key)) {
        seen.add(key);
        queue.push({ x: wrapCol(nx, ny), y: ny });
      }
    }
  }
  return seen;
}

export function opposite(dir: Dir): Dir {
  if (dir === 'up') return 'down';
  if (dir === 'down') return 'up';
  if (dir === 'left') return 'right';
  if (dir === 'right') return 'left';
  return 'none';
}
