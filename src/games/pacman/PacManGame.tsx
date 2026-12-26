import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameScreenProps } from '../types';
import { colors, spacing } from '../../theme';
import { ArcadeButton, Overlay, Stat } from '../../shell/ui';
import { haptic } from '../../shell/haptics';
import { loadGameAudio, playSound, releaseAudio, stopGameplayAudio } from '../../shell/audio';
import { qualifies, submitScore } from '../../shell/leaderboard';
import { addRuntimeListener, removeRuntimeListener, startGameRuntime, stopGameRuntime } from '../../shell/runtime';
import { useGameLoop } from '../../shell/useGameLoop';
import { InitialsPrompt } from '../../shell/InitialsPrompt';
import {
  consumePacmanEvents,
  createPacmanGame,
  isFrightenedFlashing,
  PacmanState,
  pausePacman,
  requestDirection,
  resumePacman,
  tickPacman,
} from './engine';
import { Dir, FRUIT_TILE, MAZE_LAYOUT } from './maze';

type OverlayMode = 'none' | 'pause' | 'confirm-restart' | 'confirm-menu' | 'gameover' | 'initials';

const GHOST_COLORS = {
  red: '#FF4D6D',
  pink: '#FF8AD8',
  cyan: '#00E5FF',
  orange: '#FF8C1A',
};

export function PacManGame({ onExitToMenu, onOpenLeaderboard, bestScore, soundEnabled, onToggleSound }: GameScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [boot] = useState(() => createPacmanGame());
  const engine = useRef<PacmanState>(boot);
  const [view, setView] = useState<PacmanState>(boot);
  const [overlay, setOverlay] = useState<OverlayMode>('none');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [saving, setSaving] = useState(false);
  const runSeq = useRef(1);
  const runId = useRef('pacman-1');
  const swipe = useRef({ x: 0, y: 0 });

  const refresh = () => setView(snapshotPacman(engine.current));
  const state = view;

  const tile = useMemo(() => {
    const maxW = width - 16;
    const maxH = height - insets.top - insets.bottom - 230;
    return Math.max(8, Math.floor(Math.min(maxW / 28, maxH / 31)));
  }, [width, height, insets.top, insets.bottom]);

  const pauseGame = useCallback(() => {
    pausePacman(engine.current);
    stopGameplayAudio();
    setOverlay('pause');
    refresh();
  }, []);

  useEffect(() => {
    startGameRuntime('pacman');
    addRuntimeListener();
    void loadGameAudio('pacman');
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && engine.current.phase !== 'gameover') pauseGame();
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (engine.current.phase === 'gameover') return false;
      pauseGame();
      return true;
    });
    return () => {
      motion.remove();
      app.remove();
      back.remove();
      stopGameplayAudio();
      releaseAudio();
      removeRuntimeListener();
      stopGameRuntime();
    };
  }, [pauseGame]);

  const handleEvents = useCallback(async () => {
    const events = consumePacmanEvents(engine.current);
    for (const event of events) {
      if (event.type === 'pellet') playSound('pacman-pellet');
      if (event.type === 'power') {
        playSound('pacman-power');
        void haptic('medium');
      }
      if (event.type === 'ghost') {
        playSound('pacman-ghost');
        void haptic('heavy');
      }
      if (event.type === 'fruit') playSound('pacman-fruit');
      if (event.type === 'death') {
        playSound('pacman-death');
        void haptic('warning');
      }
      if (event.type === 'level') {
        playSound('pacman-level');
        void haptic('success');
      }
      if (event.type === 'gameover') {
        playSound('pacman-gameover');
        const ok = await qualifies('pacman', engine.current.score);
        setOverlay(ok ? 'initials' : 'gameover');
      }
    }
  }, []);

  useGameLoop(overlay === 'none' && view.phase !== 'paused' && view.phase !== 'gameover', (dt) => {
    tickPacman(engine.current, dt);
    void handleEvents();
    refresh();
  });

  const restart = () => {
    engine.current = createPacmanGame();
    runSeq.current += 1;
    runId.current = `pacman-${runSeq.current}`;
    setOverlay('none');
    refresh();
  };

  const steer = (dir: Dir) => {
    requestDirection(engine.current, dir);
  };

  const onMazeStart = (pageX: number, pageY: number) => {
    swipe.current = { x: pageX, y: pageY };
  };
  const onMazeEnd = (pageX: number, pageY: number) => {
    if (overlay !== 'none') return;
    const dx = pageX - swipe.current.x;
    const dy = pageY - swipe.current.y;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 'right' : 'left');
    else steer(dy > 0 ? 'down' : 'up');
  };

  const flash = isFrightenedFlashing(state);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.topBar}>
        <ArcadeButton label="Pause" tone="ghost" onPress={pauseGame} accessibilityLabel="Pause Pac-Man" />
        <Text style={styles.gameTitle}>Pac-Man</Text>
        <ArcadeButton
          label={soundEnabled ? 'Sound' : 'Muted'}
          tone="ghost"
          onPress={onToggleSound}
          accessibilityLabel={soundEnabled ? 'Mute sound' : 'Unmute sound'}
        />
      </View>
      <View style={styles.hud}>
        <Stat label="Score" value={state.score} />
        <Stat label="Level" value={state.level} />
        <Stat label="Lives" value={state.lives} />
        <Stat label="Best" value={bestScore} />
      </View>

      <View
        style={{ width: tile * 28, height: tile * 31 }}
        onTouchStart={(evt) => onMazeStart(evt.nativeEvent.pageX, evt.nativeEvent.pageY)}
        onTouchEnd={(evt) => onMazeEnd(evt.nativeEvent.pageX, evt.nativeEvent.pageY)}
      >
        {MAZE_LAYOUT.map((row, y) =>
          [...row].map((ch, x) => {
            const left = x * tile;
            const top = y * tile;
            if (ch === '#') {
              return <View key={`${x}-${y}`} style={[styles.wall, { left, top, width: tile, height: tile }]} />;
            }
            if (ch === '-') {
              return <View key={`${x}-${y}`} style={[styles.gate, { left, top: top + tile / 2 - 1, width: tile, height: 2 }]} />;
            }
            const pellet = state.pellets.has(`${x},${y}`);
            const power = state.powers.has(`${x},${y}`);
            return (
              <View key={`${x}-${y}`} style={[styles.floor, { left, top, width: tile, height: tile }]}>
                {pellet ? <View style={styles.pellet} /> : null}
                {power ? <View style={[styles.power, reduceMotion ? null : styles.powerGlow]} /> : null}
              </View>
            );
          }),
        )}
        {state.fruitActive ? (
          <View
            style={[
              styles.fruit,
              { left: FRUIT_TILE.x * tile + 2, top: FRUIT_TILE.y * tile + 2, width: tile - 4, height: tile - 4 },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.player,
            {
              width: tile - 2,
              height: tile - 2,
              left: (state.player.x - 0.5) * tile + 1,
              top: (state.player.y - 0.5) * tile + 1,
              opacity: state.phase === 'dying' ? 0.4 : 1,
            },
          ]}
        />
        {state.ghosts.map((ghost) => (
          <View
            key={ghost.id}
            style={[
              styles.ghost,
              {
                width: tile - 2,
                height: tile - 2,
                left: (ghost.x - 0.5) * tile + 1,
                top: (ghost.y - 0.5) * tile + 1,
                backgroundColor:
                  ghost.mode === 'returning'
                    ? '#DDE6FF'
                    : ghost.mode === 'frightened'
                      ? flash
                        ? reduceMotion
                          ? '#8EA0C8'
                          : '#F4F7FF'
                        : '#3D5BFF'
                      : GHOST_COLORS[ghost.id],
              },
            ]}
          />
        ))}
        {state.phase === 'ready' ? (
          <View style={styles.ready}>
            <Text style={styles.readyText}>READY</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.pad}>
        <View style={styles.padRow}>
          <PadButton label="▲" accessibilityLabel="Move up" onPress={() => steer('up')} />
        </View>
        <View style={styles.padRow}>
          <PadButton label="◀" accessibilityLabel="Move left" onPress={() => steer('left')} />
          <PadButton label="▼" accessibilityLabel="Move down" onPress={() => steer('down')} />
          <PadButton label="▶" accessibilityLabel="Move right" onPress={() => steer('right')} />
        </View>
      </View>

      {overlay === 'pause' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Paused</Text>
          <ArcadeButton label="Resume" onPress={() => { resumePacman(engine.current); setOverlay('none'); }} />
          <ArcadeButton label="Restart" tone="ghost" onPress={() => setOverlay('confirm-restart')} />
          <ArcadeButton label="Game Selection" tone="ghost" onPress={() => setOverlay('confirm-menu')} />
        </Overlay>
      ) : null}
      {overlay === 'confirm-restart' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Restart Pac-Man?</Text>
          <Text style={styles.overlayBody}>The current run will be discarded.</Text>
          <ArcadeButton label="Restart" tone="danger" onPress={restart} />
          <ArcadeButton label="Cancel" tone="ghost" onPress={() => setOverlay('pause')} />
        </Overlay>
      ) : null}
      {overlay === 'confirm-menu' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Leave Pac-Man?</Text>
          <Text style={styles.overlayBody}>Returning to Game Selection ends this run.</Text>
          <ArcadeButton label="Game Selection" tone="danger" onPress={onExitToMenu} />
          <ArcadeButton label="Cancel" tone="ghost" onPress={() => setOverlay('pause')} />
        </Overlay>
      ) : null}
      {overlay === 'initials' ? (
        <InitialsPrompt
          gameTitle="Pac-Man"
          saving={saving}
          onSkip={() => setOverlay('gameover')}
          onSave={async (initials) => {
            setSaving(true);
            const result = await submitScore({
              id: runId.current,
              gameId: 'pacman',
              initials,
              score: engine.current.score,
              level: engine.current.level,
              completedAt: Date.now(),
              stats: { pellets: engine.current.pelletsEaten, ghosts: engine.current.ghostsCaptured },
            });
            setSaving(false);
            if (!result.ok) return result.error ?? 'Could not save score';
            setOverlay('gameover');
            return null;
          }}
        />
      ) : null}
      {overlay === 'gameover' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Pac-Man</Text>
          <Text style={styles.overlayBody}>Final score {view.score}</Text>
          <Text style={styles.overlayBody}>
            Level {view.level} · Pellets {view.pelletsEaten} · Ghosts {view.ghostsCaptured}
          </Text>
          <ArcadeButton label="Play Again" onPress={restart} />
          <ArcadeButton label="This Game's Leaderboard" tone="ghost" onPress={() => onOpenLeaderboard('pacman')} />
          <ArcadeButton label="Game Selection" tone="ghost" onPress={onExitToMenu} />
        </Overlay>
      ) : null}
    </View>
  );
}

function snapshotPacman(state: PacmanState): PacmanState {
  return {
    ...state,
    pellets: new Set(state.pellets),
    powers: new Set(state.powers),
    player: { ...state.player },
    ghosts: state.ghosts.map((ghost) => ({ ...ghost, home: { ...ghost.home } })),
    releaseMs: { ...state.releaseMs },
    events: [],
  };
}

function PadButton({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.padBtn, pressed && styles.pressed]}
    >
      <Text style={styles.padText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, alignItems: 'center' },
  topBar: { width: '100%', paddingHorizontal: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gameTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  hud: { width: '100%', paddingHorizontal: spacing.md, marginVertical: 8, flexDirection: 'row', justifyContent: 'space-between' },
  wall: { position: 'absolute', backgroundColor: colors.mazeWall, borderRadius: 2 },
  gate: { position: 'absolute', backgroundColor: '#FFB3D9' },
  floor: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pellet: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.pellet },
  power: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.power },
  powerGlow: { shadowColor: colors.power, shadowOpacity: 0.8, shadowRadius: 4 },
  fruit: { position: 'absolute', borderRadius: 8, backgroundColor: '#FF2D95' },
  player: { position: 'absolute', borderRadius: 20, backgroundColor: colors.pacman },
  ghost: { position: 'absolute', borderRadius: 8 },
  ready: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  readyText: { color: colors.pacman, fontWeight: '800', fontSize: 22, letterSpacing: 2 },
  pad: { marginTop: 8, alignItems: 'center', gap: 6 },
  padRow: { flexDirection: 'row', gap: 8 },
  padBtn: { width: 64, height: 48, borderRadius: 14, backgroundColor: colors.panelAlt, alignItems: 'center', justifyContent: 'center' },
  padText: { color: colors.text, fontSize: 18, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  overlayTitle: { color: colors.text, fontSize: 24, fontWeight: '800' },
  overlayBody: { color: colors.textMuted, fontSize: 15 },
});
