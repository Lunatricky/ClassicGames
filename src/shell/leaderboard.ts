import { leaderboardKey, readJson, removeKey, SCHEMA_VERSION, writeJson } from './storage';

export interface LeaderboardEntry {
  id: string;
  gameId: string;
  initials: string;
  score: number;
  level: number;
  completedAt: number;
  stats: Record<string, number>;
}

export interface LeaderboardData {
  schemaVersion: number;
  gameId: string;
  entries: LeaderboardEntry[];
}

export interface LeaderboardResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

const memorySubmitted = new Set<string>();

export function resetSubmitGuard(): void {
  memorySubmitted.clear();
}

export function normalizeInitials(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (cleaned.length < 1 || cleaned.length > 3) return null;
  return cleaned;
}

export function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.completedAt - b.completedAt;
  });
}

function emptyBoard(gameId: string): LeaderboardData {
  return { schemaVersion: SCHEMA_VERSION, gameId, entries: [] };
}

function sanitize(gameId: string, raw: unknown): LeaderboardData {
  if (!raw || typeof raw !== 'object') return emptyBoard(gameId);
  const data = raw as Partial<LeaderboardData>;
  const entries = Array.isArray(data.entries)
    ? data.entries.filter((entry): entry is LeaderboardEntry => {
        return Boolean(
          entry &&
            typeof entry.id === 'string' &&
            typeof entry.initials === 'string' &&
            typeof entry.score === 'number' &&
            typeof entry.level === 'number' &&
            typeof entry.completedAt === 'number',
        );
      })
    : [];
  return {
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : SCHEMA_VERSION,
    gameId,
    entries: sortEntries(entries).slice(0, 10),
  };
}

export async function loadLeaderboard(gameId: string): Promise<LeaderboardResult<LeaderboardData>> {
  const result = await readJson<unknown>(leaderboardKey(gameId));
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, value: sanitize(gameId, result.value) };
}

export async function bestScore(gameId: string): Promise<number> {
  const board = await loadLeaderboard(gameId);
  if (!board.ok || !board.value || board.value.entries.length === 0) return 0;
  return board.value.entries[0].score;
}

export async function qualifies(gameId: string, score: number): Promise<boolean> {
  const board = await loadLeaderboard(gameId);
  if (!board.ok || !board.value) return false;
  if (board.value.entries.length < 10) return true;
  const last = board.value.entries[board.value.entries.length - 1];
  return score > last.score;
}

export async function submitScore(
  entry: LeaderboardEntry,
): Promise<LeaderboardResult<LeaderboardData>> {
  if (memorySubmitted.has(entry.id)) {
    const current = await loadLeaderboard(entry.gameId);
    return current.ok ? current : { ok: false, error: current.error };
  }
  const board = await loadLeaderboard(entry.gameId);
  if (!board.ok || !board.value) return { ok: false, error: board.error ?? 'Could not load scores' };
  if (board.value.entries.some((item) => item.id === entry.id)) {
    memorySubmitted.add(entry.id);
    return { ok: true, value: board.value };
  }
  const next = sanitize(entry.gameId, {
    schemaVersion: SCHEMA_VERSION,
    gameId: entry.gameId,
    entries: [...board.value.entries, entry],
  });
  const written = await writeJson(leaderboardKey(entry.gameId), next);
  if (!written.ok) return { ok: false, error: written.error };
  memorySubmitted.add(entry.id);
  return { ok: true, value: next };
}

export async function clearLeaderboard(gameId: string): Promise<LeaderboardResult<LeaderboardData>> {
  const removed = await removeKey(leaderboardKey(gameId));
  if (!removed.ok) return { ok: false, error: removed.error };
  return { ok: true, value: emptyBoard(gameId) };
}
