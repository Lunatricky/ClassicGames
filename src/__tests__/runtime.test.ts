import { audioDebugState, loadGameAudio, releaseAudio } from '../shell/audio';
import { elapsedSince, getRuntime, startGameRuntime, stopGameRuntime } from '../shell/runtime';
import { createRegistry, GAME_REGISTRY } from '../games/registry';
import { GameDefinition } from '../games/types';

describe('runtime, audio cleanup, and registry', () => {
  test('elapsed time is discarded while paused or on the first frame', () => {
    expect(elapsedSince(0, 1000, false).dt).toBe(0);
    expect(elapsedSince(100, 5000, true).dt).toBe(0);
    expect(elapsedSince(100, 116, false).dt).toBe(16);
  });

  test('switching games stops the previous runtime and releases audio', async () => {
    startGameRuntime('tetris');
    await loadGameAudio('tetris');
    expect(getRuntime().gameId).toBe('tetris');
    expect(audioDebugState().playerCount).toBeGreaterThan(0);
    stopGameRuntime();
    releaseAudio();
    expect(getRuntime().running).toBe(false);
    expect(audioDebugState().playerCount).toBe(0);
    startGameRuntime('pacman');
    await loadGameAudio('pacman');
    expect(getRuntime().gameId).toBe('pacman');
    releaseAudio();
    stopGameRuntime();
  });

  test('a mock game can be registered without changing existing entries', () => {
    const mock: GameDefinition = {
      id: 'mock',
      title: 'Mock',
      description: 'Future game',
      accent: '#FFFFFF',
      artwork: 'generic',
      instructions: ['Play'],
      statsLabel: 'Score',
      Screen: () => null,
    };
    const next = createRegistry([...GAME_REGISTRY, mock]);
    expect(next.map((game) => game.id)).toEqual(['tetris', 'pacman', 'mock']);
    expect(GAME_REGISTRY.map((game) => game.id)).toEqual(['tetris', 'pacman']);
  });
});
