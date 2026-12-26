export interface GameRuntime {
  gameId: string | null;
  running: boolean;
  listeners: number;
}

const runtime: GameRuntime = {
  gameId: null,
  running: false,
  listeners: 0,
};

export function startGameRuntime(gameId: string): void {
  runtime.gameId = gameId;
  runtime.running = true;
}

export function stopGameRuntime(): void {
  runtime.gameId = null;
  runtime.running = false;
  runtime.listeners = 0;
}

export function addRuntimeListener(): void {
  runtime.listeners += 1;
}

export function removeRuntimeListener(): void {
  runtime.listeners = Math.max(0, runtime.listeners - 1);
}

export function getRuntime(): GameRuntime {
  return { ...runtime };
}

export function elapsedSince(last: number, now: number, paused: boolean): { dt: number; next: number } {
  if (paused || last <= 0) return { dt: 0, next: now };
  return { dt: Math.max(0, now - last), next: now };
}
