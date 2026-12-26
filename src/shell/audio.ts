import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SoundId =
  | 'tetris-move'
  | 'tetris-rotate'
  | 'tetris-lock'
  | 'tetris-clear'
  | 'tetris-tetris'
  | 'tetris-levelup'
  | 'tetris-gameover'
  | 'pacman-pellet'
  | 'pacman-power'
  | 'pacman-ghost'
  | 'pacman-fruit'
  | 'pacman-death'
  | 'pacman-level'
  | 'pacman-gameover';

const SOURCES: Record<SoundId, number> = {
  'tetris-move': require('../../assets/sounds/tetris-move.wav'),
  'tetris-rotate': require('../../assets/sounds/tetris-rotate.wav'),
  'tetris-lock': require('../../assets/sounds/tetris-lock.wav'),
  'tetris-clear': require('../../assets/sounds/tetris-clear.wav'),
  'tetris-tetris': require('../../assets/sounds/tetris-tetris.wav'),
  'tetris-levelup': require('../../assets/sounds/tetris-levelup.wav'),
  'tetris-gameover': require('../../assets/sounds/tetris-gameover.wav'),
  'pacman-pellet': require('../../assets/sounds/pacman-pellet.wav'),
  'pacman-power': require('../../assets/sounds/pacman-power.wav'),
  'pacman-ghost': require('../../assets/sounds/pacman-ghost.wav'),
  'pacman-fruit': require('../../assets/sounds/pacman-fruit.wav'),
  'pacman-death': require('../../assets/sounds/pacman-death.wav'),
  'pacman-level': require('../../assets/sounds/pacman-level.wav'),
  'pacman-gameover': require('../../assets/sounds/pacman-gameover.wav'),
};

const THROTTLE_MS: Partial<Record<SoundId, number>> = {
  'tetris-move': 70,
  'pacman-pellet': 80,
};

let soundEnabled = true;
let players: Partial<Record<SoundId, AudioPlayer>> = {};
let lastPlayed: Partial<Record<SoundId, number>> = {};
let loadedGame: string | null = null;

export function setSoundEnabled(value: boolean): void {
  soundEnabled = value;
  Object.values(players).forEach((player) => {
    if (!player) return;
    try {
      player.muted = !value;
      player.volume = value ? 1 : 0;
      if (!value) player.pause();
    } catch {
      // Audio failures must never interrupt gameplay.
    }
  });
}

export async function configureAudio(): Promise<void> {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Ignore configuration failures.
  }
}

function releasePlayer(player: AudioPlayer | undefined): void {
  if (!player) return;
  try {
    player.pause();
    player.remove();
  } catch {
    // Ignore release failures.
  }
}

export function releaseAudio(): void {
  Object.values(players).forEach(releasePlayer);
  players = {};
  lastPlayed = {};
  loadedGame = null;
}

export function stopGameplayAudio(): void {
  Object.values(players).forEach((player) => {
    try {
      player?.pause();
    } catch {
      // Ignore.
    }
  });
}

export async function loadGameAudio(gameId: string): Promise<void> {
  if (loadedGame === gameId) return;
  releaseAudio();
  loadedGame = gameId;
  const ids = (Object.keys(SOURCES) as SoundId[]).filter((id) => id.startsWith(gameId === 'tetris' ? 'tetris-' : 'pacman-'));
  for (const id of ids) {
    try {
      const player = createAudioPlayer(SOURCES[id]);
      player.muted = !soundEnabled;
      player.volume = soundEnabled ? 1 : 0;
      players[id] = player;
    } catch {
      // Keep going if a single clip fails.
    }
  }
}

export function playSound(id: SoundId): void {
  if (!soundEnabled) return;
  const now = Date.now();
  const throttle = THROTTLE_MS[id] ?? 0;
  if (throttle && now - (lastPlayed[id] ?? 0) < throttle) return;
  lastPlayed[id] = now;
  const player = players[id];
  if (!player) return;
  try {
    player.seekTo(0);
    player.play();
  } catch {
    // Audio failures must never interrupt gameplay.
  }
}

export function audioDebugState(): { loadedGame: string | null; playerCount: number } {
  return { loadedGame, playerCount: Object.keys(players).length };
}
