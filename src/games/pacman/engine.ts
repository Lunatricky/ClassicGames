import {
  frightenedDurationMs,
  fruitScore,
  ghostSpeed,
  PACMAN_DIFFICULTY,
  playerSpeed,
} from './difficulty';
import {
  collectibleTiles,
  DIR_VECTORS,
  Dir,
  FRUIT_TILE,
  HOUSE_EXIT,
  HOUSE_HOME,
  isGate,
  isHouse,
  isWalkableForGhost,
  isWalkableForPlayer,
  MAZE_LAYOUT,
  opposite,
  PLAYER_SPAWN,
  RED_SPAWN,
  SCATTER_CORNERS,
  TIE_ORDER,
  wrapCol,
} from './maze';

export type GhostId = 'red' | 'pink' | 'cyan' | 'orange';
export type GhostMode = 'house' | 'leaving' | 'scatter' | 'chase' | 'frightened' | 'returning';
export type PacmanPhase = 'ready' | 'playing' | 'dying' | 'levelclear' | 'paused' | 'gameover';
export type GlobalMode = 'scatter' | 'chase';

export interface Actor {
  x: number;
  y: number;
  dir: Dir;
}

export interface Ghost extends Actor {
  id: GhostId;
  mode: GhostMode;
  home: { x: number; y: number };
  frightenedImmune: boolean;
  reverseQueued: boolean;
}

export type PacmanEvent =
  | { type: 'pellet' }
  | { type: 'power' }
  | { type: 'ghost'; score: number }
  | { type: 'fruit'; score: number }
  | { type: 'death' }
  | { type: 'level' }
  | { type: 'extralife' }
  | { type: 'gameover' };

export interface PacmanState {
  phase: PacmanPhase;
  pausedFrom: PacmanPhase | null;
  score: number;
  level: number;
  lives: number;
  extraLifeAwarded: boolean;
  pelletsEaten: number;
  ghostsCaptured: number;
  pellets: Set<string>;
  powers: Set<string>;
  totalCollectibles: number;
  collectedThisLevel: number;
  fruitActive: boolean;
  fruitTimer: number;
  fruitSpawnUsed: boolean;
  player: Actor & { requested: Dir };
  ghosts: Ghost[];
  frightenedMs: number;
  ghostScoreIndex: number;
  mode: GlobalMode;
  modeMs: number;
  releaseMs: Record<GhostId, number>;
  phaseMs: number;
  accumulator: number;
  events: PacmanEvent[];
  rng: () => number;
}

const GHOST_IDS: GhostId[] = ['red', 'pink', 'cyan', 'orange'];

function key(x: number, y: number): string {
  return `${x},${y}`;
}

function tileOf(actor: Actor): { x: number; y: number } {
  return { x: wrapCol(Math.floor(actor.x), Math.floor(actor.y)), y: Math.floor(actor.y) };
}

function centerOf(tile: { x: number; y: number }): { x: number; y: number } {
  return { x: tile.x + 0.5, y: tile.y + 0.5 };
}

function dist2(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function emit(state: PacmanState, event: PacmanEvent): void {
  state.events.push(event);
}

function freshPellets(): { pellets: Set<string>; powers: Set<string>; total: number } {
  const pellets = new Set<string>();
  const powers = new Set<string>();
  for (const tile of collectibleTiles()) {
    if (tile.kind === 'pellet') pellets.add(key(tile.x, tile.y));
    else powers.add(key(tile.x, tile.y));
  }
  return { pellets, powers, total: pellets.size + powers.size };
}

function makeGhosts(): Ghost[] {
  return [
    { id: 'red', ...centerOf(RED_SPAWN), dir: 'left', mode: 'scatter', home: HOUSE_HOME.red, frightenedImmune: false, reverseQueued: false },
    { id: 'pink', ...centerOf(HOUSE_HOME.pink), dir: 'up', mode: 'house', home: HOUSE_HOME.pink, frightenedImmune: false, reverseQueued: false },
    { id: 'cyan', ...centerOf(HOUSE_HOME.cyan), dir: 'up', mode: 'house', home: HOUSE_HOME.cyan, frightenedImmune: false, reverseQueued: false },
    { id: 'orange', ...centerOf(HOUSE_HOME.orange), dir: 'up', mode: 'house', home: HOUSE_HOME.orange, frightenedImmune: false, reverseQueued: false },
  ];
}

function resetActors(state: PacmanState): void {
  state.player = { ...centerOf(PLAYER_SPAWN), dir: 'left', requested: 'left' };
  state.ghosts = makeGhosts();
  state.frightenedMs = 0;
  state.ghostScoreIndex = 0;
  state.mode = 'scatter';
  state.modeMs = 0;
  state.releaseMs = { red: 0, pink: 0, cyan: 0, orange: 0 };
  state.fruitActive = false;
  state.fruitTimer = 0;
}

export function createPacmanGame(rng: () => number = Math.random): PacmanState {
  const collectibles = freshPellets();
  const state: PacmanState = {
    phase: 'ready',
    pausedFrom: null,
    score: 0,
    level: 1,
    lives: PACMAN_DIFFICULTY.startLives,
    extraLifeAwarded: false,
    pelletsEaten: 0,
    ghostsCaptured: 0,
    pellets: collectibles.pellets,
    powers: collectibles.powers,
    totalCollectibles: collectibles.total,
    collectedThisLevel: 0,
    fruitActive: false,
    fruitTimer: 0,
    fruitSpawnUsed: false,
    player: { ...centerOf(PLAYER_SPAWN), dir: 'left', requested: 'left' },
    ghosts: makeGhosts(),
    frightenedMs: 0,
    ghostScoreIndex: 0,
    mode: 'scatter',
    modeMs: 0,
    releaseMs: { red: 0, pink: 0, cyan: 0, orange: 0 },
    phaseMs: 0,
    accumulator: 0,
    events: [],
    rng,
  };
  return state;
}

export function consumePacmanEvents(state: PacmanState): PacmanEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

export function pausePacman(state: PacmanState): void {
  if (state.phase !== 'paused' && state.phase !== 'gameover') {
    state.pausedFrom = state.phase;
    state.phase = 'paused';
    state.accumulator = 0;
  }
}

export function resumePacman(state: PacmanState): void {
  if (state.phase === 'paused') {
    state.phase = state.pausedFrom ?? 'playing';
    state.pausedFrom = null;
    state.accumulator = 0;
  }
}

export function requestDirection(state: PacmanState, dir: Dir): void {
  if (dir === 'none') return;
  state.player.requested = dir;
}

function canPlayerEnter(x: number, y: number): boolean {
  return isWalkableForPlayer(wrapCol(x, y), y);
}

function canGhostEnter(ghost: Ghost, x: number, y: number): boolean {
  const canUseGate = ghost.mode === 'leaving' || ghost.mode === 'returning' || ghost.mode === 'house';
  return isWalkableForGhost(wrapCol(x, y), y, canUseGate);
}

function atCenter(actor: Actor): boolean {
  return (
    Math.abs(actor.x - (Math.floor(actor.x) + 0.5)) <= PACMAN_DIFFICULTY.turnAlign &&
    Math.abs(actor.y - (Math.floor(actor.y) + 0.5)) <= PACMAN_DIFFICULTY.turnAlign
  );
}

function snapCenter(actor: Actor): void {
  const tileX = wrapCol(Math.floor(actor.x), Math.floor(actor.y));
  actor.x = tileX + 0.5;
  actor.y = Math.floor(actor.y) + 0.5;
}

function wrapActor(actor: Actor): void {
  if (Math.floor(actor.y) === 14 || Math.round(actor.y - 0.5) === 14) {
    if (actor.x < 0) actor.x += PACMAN_DIFFICULTY.cols;
    if (actor.x >= PACMAN_DIFFICULTY.cols) actor.x -= PACMAN_DIFFICULTY.cols;
  }
}

function legalDirs(x: number, y: number, walk: (nx: number, ny: number) => boolean): Dir[] {
  const tile = { x: wrapCol(Math.floor(x), Math.floor(y)), y: Math.floor(y) };
  return TIE_ORDER.filter((dir) => {
    const vec = DIR_VECTORS[dir];
    return walk(tile.x + vec.x, tile.y + vec.y);
  });
}

export function chaseTarget(state: PacmanState, ghost: Ghost): { x: number; y: number } {
  const playerTile = tileOf(state.player);
  const facing = state.player.dir === 'none' ? 'left' : state.player.dir;
  const vec = DIR_VECTORS[facing];
  if (ghost.id === 'red') return playerTile;
  if (ghost.id === 'pink') {
    return { x: playerTile.x + vec.x * 4, y: playerTile.y + vec.y * 4 };
  }
  if (ghost.id === 'cyan') {
    const pivot = { x: playerTile.x + vec.x * 2, y: playerTile.y + vec.y * 2 };
    const red = state.ghosts.find((item) => item.id === 'red') ?? ghost;
    const redTile = tileOf(red);
    return { x: pivot.x + (pivot.x - redTile.x), y: pivot.y + (pivot.y - redTile.y) };
  }
  const orangeTile = tileOf(ghost);
  const distance = Math.hypot(playerTile.x - orangeTile.x, playerTile.y - orangeTile.y);
  if (distance > PACMAN_DIFFICULTY.orangeChaseDistance) return playerTile;
  return SCATTER_CORNERS.orange;
}

export function ghostTarget(state: PacmanState, ghost: Ghost): { x: number; y: number } {
  if (ghost.mode === 'scatter') return SCATTER_CORNERS[ghost.id];
  if (ghost.mode === 'returning') return ghost.home;
  if (ghost.mode === 'leaving') return HOUSE_EXIT;
  if (ghost.mode === 'frightened') return tileOf(ghost);
  return chaseTarget(state, ghost);
}

export function chooseGhostDirection(state: PacmanState, ghost: Ghost, allowReverse: boolean): Dir {
  const tile = tileOf(ghost);
  const options = legalDirs(ghost.x, ghost.y, (nx, ny) => canGhostEnter(ghost, nx, ny));
  if (options.length === 0) return opposite(ghost.dir);
  const reverse = opposite(ghost.dir);
  const choices = allowReverse || options.length === 1 ? options : options.filter((dir) => dir !== reverse);
  const usable = choices.length > 0 ? choices : options;

  if (ghost.mode === 'frightened') {
    return usable[Math.floor(state.rng() * usable.length)] ?? usable[0];
  }

  if (ghost.mode === 'returning' || ghost.mode === 'leaving') {
    const goal = ghost.mode === 'returning' ? ghost.home : HOUSE_EXIT;
    const step = nextPathStep(tile, goal, ghost);
    if (step) return step;
  }

  const target = ghostTarget(state, ghost);
  let best = usable[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const dir of TIE_ORDER) {
    if (!usable.includes(dir)) continue;
    const vec = DIR_VECTORS[dir];
    const next = { x: tile.x + vec.x, y: tile.y + vec.y };
    const d = dist2(next, target);
    if (d < bestDist) {
      bestDist = d;
      best = dir;
    }
  }
  return best;
}

function nextPathStep(from: { x: number; y: number }, goal: { x: number; y: number }, ghost: Ghost): Dir | null {
  const start = key(from.x, from.y);
  const queue = [from];
  const prev = new Map<string, { x: number; y: number; dir: Dir }>();
  const seen = new Set<string>([start]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    if (current.x === goal.x && current.y === goal.y) break;
    for (const dir of TIE_ORDER) {
      const vec = DIR_VECTORS[dir];
      let nx = current.x + vec.x;
      const ny = current.y + vec.y;
      if (ny === 14) nx = wrapCol(nx, ny);
      if (!canGhostEnter(ghost, nx, ny)) continue;
      const wrapped = wrapCol(nx, ny);
      const k = key(wrapped, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, { x: current.x, y: current.y, dir });
      queue.push({ x: wrapped, y: ny });
    }
  }
  let cursor = key(goal.x, goal.y);
  if (!prev.has(cursor) && start !== cursor) return null;
  let step: Dir | null = null;
  while (cursor !== start) {
    const entry = prev.get(cursor);
    if (!entry) return step;
    step = entry.dir;
    cursor = key(entry.x, entry.y);
  }
  return step;
}

function moveActor(
  actor: Actor,
  speed: number,
  dt: number,
  walk: (x: number, y: number) => boolean,
  onCenter?: () => void,
): { from: Actor; to: Actor } {
  const from = { ...actor };
  let remaining = speed * dt;
  let guard = 0;
  while (remaining > 0.0001 && guard < 32) {
    guard += 1;
    if (atCenter(actor)) {
      snapCenter(actor);
      onCenter?.();
    }
    if (actor.dir === 'none') break;
    const vec = DIR_VECTORS[actor.dir];
    const tileX = wrapCol(Math.floor(actor.x), Math.floor(actor.y));
    const tileY = Math.floor(actor.y);
    if (atCenter(actor) && !walk(tileX + vec.x, tileY + vec.y)) {
      break;
    }
    const step = Math.min(remaining, 0.05);
    actor.x += vec.x * step;
    actor.y += vec.y * step;
    wrapActor(actor);
    remaining -= step;
    const nextTileX = wrapCol(Math.floor(actor.x + vec.x * 0.5), Math.floor(actor.y + vec.y * 0.5));
    const nextTileY = Math.floor(actor.y + vec.y * 0.5);
    if (!walk(wrapCol(Math.floor(actor.x), Math.floor(actor.y)), Math.floor(actor.y))) {
      actor.x = tileX + 0.5;
      actor.y = tileY + 0.5;
      break;
    }
    void nextTileX;
    void nextTileY;
  }
  return { from, to: { ...actor } };
}

function applyPlayerTurn(state: PacmanState): void {
  const player = state.player;
  if (player.requested !== 'none' && player.requested === opposite(player.dir)) {
    player.dir = player.requested;
    return;
  }
  if (!atCenter(player)) return;
  if (player.requested !== 'none') {
    const vec = DIR_VECTORS[player.requested];
    if (canPlayerEnter(Math.floor(player.x) + vec.x, Math.floor(player.y) + vec.y)) {
      player.dir = player.requested;
    }
  }
  if (player.dir !== 'none') {
    const vec = DIR_VECTORS[player.dir];
    if (!canPlayerEnter(Math.floor(player.x) + vec.x, Math.floor(player.y) + vec.y)) {
      player.dir = 'none';
    }
  }
}

function currentGhostSpeed(state: PacmanState, ghost: Ghost): number {
  if (ghost.mode === 'returning') return PACMAN_DIFFICULTY.eyesSpeed;
  if (ghost.mode === 'house' || ghost.mode === 'leaving') return PACMAN_DIFFICULTY.houseSpeed;
  const base = ghostSpeed(state.level);
  if (ghost.mode === 'frightened') return base * PACMAN_DIFFICULTY.frightenedSpeedFactor;
  return base;
}

function maybeRelease(state: PacmanState, ghost: Ghost): void {
  if (ghost.mode !== 'house') return;
  const delay = PACMAN_DIFFICULTY.releaseDelaysMs[ghost.id];
  if (state.releaseMs[ghost.id] >= delay) {
    ghost.mode = 'leaving';
    ghost.dir = 'up';
  }
}

function updateGhostCenter(state: PacmanState, ghost: Ghost): void {
  if (ghost.mode === 'house') {
    maybeRelease(state, ghost);
    if (ghost.mode === 'house') {
      if (ghost.dir !== 'up' && ghost.dir !== 'down') ghost.dir = 'up';
      const vec = DIR_VECTORS[ghost.dir];
      if (!canGhostEnter(ghost, Math.floor(ghost.x) + vec.x, Math.floor(ghost.y) + vec.y)) {
        ghost.dir = opposite(ghost.dir);
      }
      return;
    }
  }

  if (ghost.reverseQueued) {
    ghost.dir = opposite(ghost.dir);
    ghost.reverseQueued = false;
  }

  if (ghost.mode === 'leaving' && tileOf(ghost).x === HOUSE_EXIT.x && tileOf(ghost).y === HOUSE_EXIT.y) {
    ghost.mode = state.frightenedMs > 0 && !ghost.frightenedImmune ? 'frightened' : state.mode;
    ghost.dir = 'left';
  }

  if (ghost.mode === 'returning' && tileOf(ghost).x === ghost.home.x && tileOf(ghost).y === ghost.home.y) {
    ghost.mode = 'leaving';
    ghost.frightenedImmune = state.frightenedMs > 0;
    ghost.dir = 'up';
  }

  const options = legalDirs(ghost.x, ghost.y, (nx, ny) => canGhostEnter(ghost, nx, ny));
  const atJunction = options.filter((dir) => dir !== opposite(ghost.dir)).length >= 2 || options.length <= 1;
  if (atJunction || ghost.mode === 'leaving' || ghost.mode === 'returning') {
    ghost.dir = chooseGhostDirection(state, ghost, false);
  } else if (ghost.dir !== 'none') {
    const vec = DIR_VECTORS[ghost.dir];
    if (!canGhostEnter(ghost, Math.floor(ghost.x) + vec.x, Math.floor(ghost.y) + vec.y)) {
      ghost.dir = chooseGhostDirection(state, ghost, true);
    }
  }
}

function addScore(state: PacmanState, amount: number): void {
  state.score += amount;
  if (!state.extraLifeAwarded && state.score >= PACMAN_DIFFICULTY.extraLifeScore) {
    state.extraLifeAwarded = true;
    state.lives += 1;
    emit(state, { type: 'extralife' });
  }
}

function pickup(state: PacmanState): void {
  const tile = tileOf(state.player);
  const k = key(tile.x, tile.y);
  if (state.pellets.has(k)) {
    state.pellets.delete(k);
    state.pelletsEaten += 1;
    state.collectedThisLevel += 1;
    addScore(state, PACMAN_DIFFICULTY.pelletScore);
    emit(state, { type: 'pellet' });
  }
  if (state.powers.has(k)) {
    state.powers.delete(k);
    state.collectedThisLevel += 1;
    addScore(state, PACMAN_DIFFICULTY.powerScore);
    activatePower(state);
    emit(state, { type: 'power' });
  }
  if (state.fruitActive && tile.x === FRUIT_TILE.x && tile.y === FRUIT_TILE.y) {
    const award = fruitScore(state.level);
    state.fruitActive = false;
    addScore(state, award);
    emit(state, { type: 'fruit', score: award });
  }
  if (!state.fruitSpawnUsed && state.collectedThisLevel >= Math.floor(state.totalCollectibles / 2)) {
    state.fruitSpawnUsed = true;
    state.fruitActive = true;
    state.fruitTimer = 0;
  }
}

function activatePower(state: PacmanState): void {
  state.frightenedMs = frightenedDurationMs(state.level);
  state.ghostScoreIndex = 0;
  for (const ghost of state.ghosts) {
    if (ghost.mode === 'returning' || ghost.mode === 'house' || ghost.mode === 'leaving') continue;
    ghost.frightenedImmune = false;
    ghost.mode = 'frightened';
    ghost.reverseQueued = true;
  }
}

function unwrappedDelta(a: Actor, b: Actor): { dx: number; dy: number } {
  let dx = a.x - b.x;
  const dy = a.y - b.y;
  if (Math.floor(a.y) === 14 || Math.floor(b.y) === 14) {
    if (dx > PACMAN_DIFFICULTY.cols / 2) dx -= PACMAN_DIFFICULTY.cols;
    if (dx < -PACMAN_DIFFICULTY.cols / 2) dx += PACMAN_DIFFICULTY.cols;
  }
  return { dx, dy };
}

export function actorsCrossed(
  playerFrom: Actor,
  playerTo: Actor,
  ghostFrom: Actor,
  ghostTo: Actor,
): boolean {
  const samples = 6;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const p = {
      x: playerFrom.x + (playerTo.x - playerFrom.x) * t,
      y: playerFrom.y + (playerTo.y - playerFrom.y) * t,
      dir: playerTo.dir,
    };
    const g = {
      x: ghostFrom.x + (ghostTo.x - ghostFrom.x) * t,
      y: ghostFrom.y + (ghostTo.y - ghostFrom.y) * t,
      dir: ghostTo.dir,
    };
    if (Math.abs(playerTo.x - playerFrom.x) > PACMAN_DIFFICULTY.cols / 2) {
      p.x = playerTo.x;
    }
    if (Math.abs(ghostTo.x - ghostFrom.x) > PACMAN_DIFFICULTY.cols / 2) {
      g.x = ghostTo.x;
    }
    const { dx, dy } = unwrappedDelta(p, g);
    if (Math.hypot(dx, dy) <= PACMAN_DIFFICULTY.collisionRadius) return true;
  }
  const swapped =
    tileOf(playerFrom).x === tileOf(ghostTo).x &&
    tileOf(playerFrom).y === tileOf(ghostTo).y &&
    tileOf(ghostFrom).x === tileOf(playerTo).x &&
    tileOf(ghostFrom).y === tileOf(playerTo).y;
  return swapped;
}

function resolveCollisions(
  state: PacmanState,
  playerMove: { from: Actor; to: Actor },
  ghostMoves: { ghost: Ghost; from: Actor; to: Actor }[],
): 'none' | 'death' {
  for (const move of ghostMoves) {
    if (!actorsCrossed(playerMove.from, playerMove.to, move.from, move.to)) continue;
    if (move.ghost.mode === 'frightened') {
      const award = PACMAN_DIFFICULTY.ghostScores[Math.min(state.ghostScoreIndex, 3)];
      state.ghostScoreIndex += 1;
      state.ghostsCaptured += 1;
      addScore(state, award);
      move.ghost.mode = 'returning';
      move.ghost.frightenedImmune = true;
      emit(state, { type: 'ghost', score: award });
      continue;
    }
    if (move.ghost.mode === 'returning' || move.ghost.mode === 'house' || move.ghost.mode === 'leaving') {
      continue;
    }
    return 'death';
  }
  return 'none';
}

function beginDeath(state: PacmanState): void {
  state.lives -= 1;
  state.fruitActive = false;
  state.phase = 'dying';
  state.phaseMs = 0;
  emit(state, { type: 'death' });
}

function beginLevelClear(state: PacmanState): void {
  state.phase = 'levelclear';
  state.phaseMs = 0;
  emit(state, { type: 'level' });
}

function finishDeath(state: PacmanState): void {
  if (state.lives <= 0) {
    state.phase = 'gameover';
    emit(state, { type: 'gameover' });
    return;
  }
  resetActors(state);
  state.phase = 'ready';
  state.phaseMs = 0;
}

function finishLevel(state: PacmanState): void {
  const collectibles = freshPellets();
  state.level += 1;
  state.pellets = collectibles.pellets;
  state.powers = collectibles.powers;
  state.totalCollectibles = collectibles.total;
  state.collectedThisLevel = 0;
  state.fruitSpawnUsed = false;
  resetActors(state);
  state.phase = 'ready';
  state.phaseMs = 0;
}

function updateModeClock(state: PacmanState, dtMs: number): void {
  if (state.frightenedMs > 0) {
    state.frightenedMs = Math.max(0, state.frightenedMs - dtMs);
    if (state.frightenedMs === 0) {
      for (const ghost of state.ghosts) {
        if (ghost.mode === 'frightened') {
          ghost.mode = state.mode;
          ghost.frightenedImmune = false;
        }
      }
    }
    return;
  }
  state.modeMs += dtMs;
  const limit = state.mode === 'scatter' ? PACMAN_DIFFICULTY.scatterMs : PACMAN_DIFFICULTY.chaseMs;
  if (state.modeMs >= limit) {
    state.modeMs = 0;
    state.mode = state.mode === 'scatter' ? 'chase' : 'scatter';
    for (const ghost of state.ghosts) {
      if (ghost.mode === 'scatter' || ghost.mode === 'chase') {
        ghost.mode = state.mode;
        ghost.reverseQueued = true;
      }
    }
  }
}

function stepPlaying(state: PacmanState, dt: number): void {
  const dtMs = dt * 1000;
  for (const id of GHOST_IDS) {
    state.releaseMs[id] += dtMs;
  }
  updateModeClock(state, dtMs);
  if (state.fruitActive) {
    state.fruitTimer += dtMs;
    if (state.fruitTimer >= PACMAN_DIFFICULTY.fruitLifetimeMs) {
      state.fruitActive = false;
    }
  }

  const playerMove = moveActor(
    state.player,
    playerSpeed(state.level),
    dt,
    canPlayerEnter,
    () => applyPlayerTurn(state),
  );
  applyPlayerTurn(state);
  pickup(state);

  if (state.pellets.size === 0 && state.powers.size === 0) {
    beginLevelClear(state);
    return;
  }

  const ghostMoves = state.ghosts.map((ghost) => {
    const move = moveActor(
      ghost,
      currentGhostSpeed(state, ghost),
      dt,
      (x, y) => canGhostEnter(ghost, x, y),
      () => updateGhostCenter(state, ghost),
    );
    return { ghost, from: move.from, to: move.to };
  });

  const result = resolveCollisions(state, playerMove, ghostMoves);
  if (result === 'death') {
    beginDeath(state);
  }
}

export function tickPacman(state: PacmanState, dtMs: number): void {
  if (state.phase === 'paused' || state.phase === 'gameover') return;
  state.accumulator += dtMs;
  const step = PACMAN_DIFFICULTY.fixedStepMs;
  while (state.accumulator >= step) {
    state.accumulator -= step;
    if (state.phase === 'ready') {
      state.phaseMs += step;
      if (state.phaseMs >= PACMAN_DIFFICULTY.readyMs) {
        state.phase = 'playing';
        state.phaseMs = 0;
      }
      continue;
    }
    if (state.phase === 'dying') {
      state.phaseMs += step;
      if (state.phaseMs >= PACMAN_DIFFICULTY.deathMs) finishDeath(state);
      continue;
    }
    if (state.phase === 'levelclear') {
      state.phaseMs += step;
      if (state.phaseMs >= PACMAN_DIFFICULTY.levelClearMs) finishLevel(state);
      continue;
    }
    if (state.phase === 'playing') {
      stepPlaying(state, step / 1000);
    }
  }
}

export function remainingCollectibles(state: PacmanState): number {
  return state.pellets.size + state.powers.size;
}

export function mazeRows(): readonly string[] {
  return MAZE_LAYOUT;
}

export function isFrightenedFlashing(state: PacmanState): boolean {
  return state.frightenedMs > 0 && state.frightenedMs <= PACMAN_DIFFICULTY.frightenedFlashMs;
}

export { isGate, isHouse };
