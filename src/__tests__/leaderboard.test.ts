import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  bestScore,
  clearLeaderboard,
  loadLeaderboard,
  qualifies,
  resetSubmitGuard,
  sortEntries,
  submitScore,
} from '../shell/leaderboard';
import { loadSettings, saveSettings } from '../shell/settings';
import { leaderboardKey, SETTINGS_KEY } from '../shell/storage';

const storage = AsyncStorage as typeof AsyncStorage & { __reset: () => void };

describe('leaderboards and settings', () => {
  beforeEach(() => {
    storage.__reset();
    resetSubmitGuard();
    jest.clearAllMocks();
  });

  test('sorts by score descending and keeps earlier ties first', () => {
    const sorted = sortEntries([
      { id: 'b', gameId: 'tetris', initials: 'BBB', score: 100, level: 1, completedAt: 20, stats: {} },
      { id: 'a', gameId: 'tetris', initials: 'AAA', score: 100, level: 1, completedAt: 10, stats: {} },
      { id: 'c', gameId: 'tetris', initials: 'CCC', score: 300, level: 2, completedAt: 30, stats: {} },
    ]);
    expect(sorted.map((entry) => entry.id)).toEqual(['c', 'a', 'b']);
  });

  test('keeps top 10, guards single submit, and derives best score', async () => {
    for (let i = 0; i < 12; i += 1) {
      await submitScore({
        id: `run-${i}`,
        gameId: 'tetris',
        initials: 'AAA',
        score: i * 10,
        level: 1,
        completedAt: i,
        stats: { lines: i },
      });
    }
    const board = await loadLeaderboard('tetris');
    expect(board.value?.entries).toHaveLength(10);
    expect(board.value?.schemaVersion).toBe(1);
    expect(await bestScore('tetris')).toBe(110);
    const again = await submitScore({
      id: 'run-11',
      gameId: 'tetris',
      initials: 'ZZZ',
      score: 9999,
      level: 9,
      completedAt: 99,
      stats: {},
    });
    expect(again.value?.entries[0].score).toBe(110);
    expect(await qualifies('tetris', 5)).toBe(false);
    expect(await bestScore('pacman')).toBe(0);
  });

  test('clearing one game leaves the other game and settings intact', async () => {
    await saveSettings({ schemaVersion: 1, soundEnabled: false, hapticsEnabled: true });
    await submitScore({
      id: 't1',
      gameId: 'tetris',
      initials: 'TET',
      score: 500,
      level: 2,
      completedAt: 1,
      stats: {},
    });
    await submitScore({
      id: 'p1',
      gameId: 'pacman',
      initials: 'PAC',
      score: 800,
      level: 3,
      completedAt: 2,
      stats: {},
    });
    await clearLeaderboard('tetris');
    expect(await bestScore('tetris')).toBe(0);
    expect(await bestScore('pacman')).toBe(800);
    expect((await loadSettings()).soundEnabled).toBe(false);
    expect(await AsyncStorage.getItem(SETTINGS_KEY)).toContain('soundEnabled');
    expect(await AsyncStorage.getItem(leaderboardKey('pacman'))).toContain('PAC');
  });

  test('malformed and failed storage are handled without throwing', async () => {
    await AsyncStorage.setItem(leaderboardKey('tetris'), '{not json');
    const malformed = await loadLeaderboard('tetris');
    expect(malformed.ok).toBe(false);
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk'));
    const failed = await loadLeaderboard('pacman');
    expect(failed.ok).toBe(false);
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk'));
    const write = await submitScore({
      id: 'x',
      gameId: 'pacman',
      initials: 'AAA',
      score: 10,
      level: 1,
      completedAt: 1,
      stats: {},
    });
    expect(write.ok).toBe(false);
  });
});
