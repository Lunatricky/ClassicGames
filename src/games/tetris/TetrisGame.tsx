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
import {
  PIECE_COLORS,
  TETRIS_COLS,
  TETRIS_CONTROLS,
  TETRIS_HIDDEN_ROWS,
  TETRIS_VISIBLE_ROWS,
} from './constants';
import {
  applyTetrisInput,
  consumeEvents,
  createTetrisGame,
  ghostPiece,
  pauseTetris,
  previewQueue,
  resumeTetris,
  tickTetris,
  TetrisState,
} from './engine';
import { occupiedCells } from './pieces';
import { InitialsPrompt } from '../../shell/InitialsPrompt';

type OverlayMode = 'none' | 'pause' | 'confirm-restart' | 'confirm-menu' | 'gameover' | 'initials';

export function TetrisGame({ onExitToMenu, onOpenLeaderboard, bestScore, soundEnabled, onToggleSound }: GameScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [boot] = useState(() => createTetrisGame());
  const engine = useRef<TetrisState>(boot);
  const [view, setView] = useState<TetrisState>(boot);
  const [overlay, setOverlay] = useState<OverlayMode>('none');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [qualifiesBoard, setQualifiesBoard] = useState(false);
  const [saving, setSaving] = useState(false);
  const runSeq = useRef(1);
  const runId = useRef('tetris-1');
  const held = useRef({ left: false, right: false, soft: false });
  const repeat = useRef({ dir: 0 as -1 | 0 | 1, das: 0, arr: 0 });
  const drag = useRef({ x: 0, y: 0, moved: false, cells: 0, soft: false });

  const refresh = () => setView(snapshotTetris(engine.current));
  const state = view;

  const cell = useMemo(() => {
    const maxW = width - 28;
    const maxH = height - insets.top - insets.bottom - 250;
    return Math.max(10, Math.floor(Math.min(maxW / TETRIS_COLS, maxH / TETRIS_VISIBLE_ROWS)));
  }, [width, height, insets.top, insets.bottom]);

  const pauseGame = useCallback(() => {
    pauseTetris(engine.current);
    held.current = { left: false, right: false, soft: false };
    repeat.current = { dir: 0, das: 0, arr: 0 };
    stopGameplayAudio();
    setOverlay('pause');
    refresh();
  }, []);

  useEffect(() => {
    startGameRuntime('tetris');
    addRuntimeListener();
    void loadGameAudio('tetris');
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && engine.current.phase !== 'gameover') pauseGame();
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (engine.current.phase === 'gameover') return false;
      if (overlay === 'none') {
        pauseGame();
        return true;
      }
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
  }, [overlay, pauseGame]);

  const handleEvents = useCallback(async () => {
    const events = consumeEvents(engine.current);
    for (const event of events) {
      if (event.type === 'move') playSound('tetris-move');
      if (event.type === 'rotate') playSound('tetris-rotate');
      if (event.type === 'lock') {
        playSound('tetris-lock');
        void haptic('light');
      }
      if (event.type === 'clear') {
        if (event.lines === 4) {
          playSound('tetris-tetris');
          void haptic('heavy');
        } else {
          playSound('tetris-clear');
          void haptic('medium');
        }
      }
      if (event.type === 'levelup') playSound('tetris-levelup');
      if (event.type === 'gameover') {
        playSound('tetris-gameover');
        const ok = await qualifies('tetris', engine.current.score);
        setQualifiesBoard(ok);
        setOverlay(ok ? 'initials' : 'gameover');
      }
    }
  }, []);

  useGameLoop(overlay === 'none' && view.phase !== 'gameover' && view.phase !== 'paused', (dt) => {
    const current = engine.current;
    if (held.current.left || held.current.right) {
      const dir = held.current.left ? -1 : 1;
      if (repeat.current.dir !== dir) {
        repeat.current = { dir, das: 0, arr: 0 };
        applyTetrisInput(current, { left: dir < 0, right: dir > 0, softDrop: held.current.soft });
      } else {
        repeat.current.das += dt;
        if (repeat.current.das >= TETRIS_CONTROLS.dasMs) {
          repeat.current.arr += dt;
          if (repeat.current.arr >= TETRIS_CONTROLS.arrMs) {
            repeat.current.arr = 0;
            applyTetrisInput(current, { left: dir < 0, right: dir > 0, softDrop: held.current.soft });
          } else {
            applyTetrisInput(current, { softDrop: held.current.soft });
          }
        } else {
          applyTetrisInput(current, { softDrop: held.current.soft });
        }
      }
    } else {
      applyTetrisInput(current, { softDrop: held.current.soft });
    }
    tickTetris(current, dt);
    void handleEvents();
    refresh();
  });

  const restart = () => {
    engine.current = createTetrisGame();
    runSeq.current += 1;
    runId.current = `tetris-${runSeq.current}`;
    setQualifiesBoard(false);
    setOverlay('none');
    refresh();
  };

  const onBoardStart = (pageX: number, pageY: number) => {
    if (overlay !== 'none') return;
    drag.current = { x: pageX, y: pageY, moved: false, cells: 0, soft: false };
  };
  const onBoardMove = (pageX: number, pageY: number) => {
    if (overlay !== 'none') return;
    const dx = pageX - drag.current.x;
    const dy = pageY - drag.current.y;
    if (Math.hypot(dx, dy) > TETRIS_CONTROLS.tapMaxDistance) drag.current.moved = true;
    const targetCells = Math.trunc(dx / Math.max(cell, 1));
    while (targetCells > drag.current.cells) {
      applyTetrisInput(engine.current, { right: true });
      drag.current.cells += 1;
    }
    while (targetCells < drag.current.cells) {
      applyTetrisInput(engine.current, { left: true });
      drag.current.cells -= 1;
    }
    if (dy > TETRIS_CONTROLS.swipeMinDistance) {
      drag.current.soft = true;
      held.current.soft = true;
    }
  };
  const onBoardEnd = () => {
    if (overlay !== 'none') return;
    if (!drag.current.moved) applyTetrisInput(engine.current, { rotate: true });
    held.current.soft = false;
    drag.current.soft = false;
    void handleEvents();
    refresh();
  };

  const boardWidth = cell * TETRIS_COLS;
  const boardHeight = cell * TETRIS_VISIBLE_ROWS;
  const ghost = state.active ? ghostPiece(state.board, state.active) : null;
  const preview = previewQueue(state, 3);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.topBar}>
        <ArcadeButton label="Pause" tone="ghost" onPress={pauseGame} accessibilityLabel="Pause Tetris" />
        <Text style={styles.gameTitle}>Tetris</Text>
        <ArcadeButton
          label={soundEnabled ? 'Sound' : 'Muted'}
          tone="ghost"
          onPress={onToggleSound}
          accessibilityLabel={soundEnabled ? 'Mute sound' : 'Unmute sound'}
        />
      </View>

      <View style={styles.hud}>
        <HoldPreview type={state.hold} available={state.holdAvailable} />
        <View style={styles.stats}>
          <Stat label="Score" value={state.score} />
          <Stat label="Level" value={state.level} />
          <Stat label="Lines" value={state.lines} />
          <Stat label="Best" value={bestScore} />
        </View>
        <NextPreview pieces={preview} />
      </View>

      <View
        style={[styles.board, { width: boardWidth, height: boardHeight }]}
        onTouchStart={(evt) => onBoardStart(evt.nativeEvent.pageX, evt.nativeEvent.pageY)}
        onTouchMove={(evt) => onBoardMove(evt.nativeEvent.pageX, evt.nativeEvent.pageY)}
        onTouchEnd={onBoardEnd}
        onTouchCancel={() => {
          held.current.soft = false;
        }}
      >
        {Array.from({ length: TETRIS_VISIBLE_ROWS }).map((_, vy) =>
          Array.from({ length: TETRIS_COLS }).map((__, x) => {
            const y = vy + TETRIS_HIDDEN_ROWS;
            const locked = state.board[y][x];
            const clearing = state.clearRows.includes(y);
            return (
              <View
                key={`${x}-${vy}`}
                style={[
                  styles.cell,
                  {
                    width: cell,
                    height: cell,
                    left: x * cell,
                    top: vy * cell,
                    backgroundColor: clearing ? '#FFFFFF' : locked ? PIECE_COLORS[locked] : '#121226',
                    opacity: clearing && reduceMotion ? 0.7 : 1,
                  },
                ]}
              />
            );
          }),
        )}
        {ghost &&
          occupiedCells(ghost.type, ghost.rotation, ghost.x, ghost.y).map((pos, index) =>
            pos.y >= TETRIS_HIDDEN_ROWS ? (
              <View
                key={`g-${index}`}
                style={[
                  styles.ghost,
                  {
                    width: cell - 2,
                    height: cell - 2,
                    left: pos.x * cell + 1,
                    top: (pos.y - TETRIS_HIDDEN_ROWS) * cell + 1,
                    borderColor: PIECE_COLORS[ghost.type],
                  },
                ]}
              />
            ) : null,
          )}
        {state.active &&
          occupiedCells(state.active.type, state.active.rotation, state.active.x, state.active.y).map((pos, index) =>
            pos.y >= TETRIS_HIDDEN_ROWS ? (
              <View
                key={`a-${index}`}
                style={[
                  styles.active,
                  {
                    width: cell - 2,
                    height: cell - 2,
                    left: pos.x * cell + 1,
                    top: (pos.y - TETRIS_HIDDEN_ROWS) * cell + 1,
                    backgroundColor: PIECE_COLORS[state.active!.type],
                  },
                ]}
              />
            ) : null,
          )}
        {state.clearRows.length === 4 && !reduceMotion ? <View style={styles.tetrisFlash} /> : null}
      </View>

      <View style={styles.controls}>
        <HoldButton
          label="◀"
          accessibilityLabel="Move left"
          onHold={(down) => {
            held.current.left = down;
            if (down) applyTetrisInput(engine.current, { left: true });
            void handleEvents();
            refresh();
          }}
        />
        <HoldButton
          label="▶"
          accessibilityLabel="Move right"
          onHold={(down) => {
            held.current.right = down;
            if (down) applyTetrisInput(engine.current, { right: true });
            void handleEvents();
            refresh();
          }}
        />
        <ArcadeButton
          label="Rotate"
          onPress={() => {
            applyTetrisInput(engine.current, { rotate: true });
            void handleEvents();
            refresh();
          }}
        />
        <HoldButton
          label="Soft"
          accessibilityLabel="Soft drop"
          onHold={(down) => {
            held.current.soft = down;
          }}
        />
        <ArcadeButton
          label="Drop"
          onPress={() => {
            applyTetrisInput(engine.current, { hardDrop: true });
            void handleEvents();
            refresh();
          }}
        />
        <ArcadeButton
          label="Hold"
          disabled={!state.holdAvailable}
          onPress={() => {
            applyTetrisInput(engine.current, { hold: true });
            void handleEvents();
            refresh();
          }}
          accessibilityLabel={state.holdAvailable ? 'Hold piece' : 'Hold unavailable'}
        />
      </View>

      {overlay === 'pause' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Paused</Text>
          <ArcadeButton label="Resume" onPress={() => { resumeTetris(engine.current); setOverlay('none'); }} />
          <ArcadeButton label="Restart" tone="ghost" onPress={() => setOverlay('confirm-restart')} />
          <ArcadeButton label="Game Selection" tone="ghost" onPress={() => setOverlay('confirm-menu')} />
        </Overlay>
      ) : null}
      {overlay === 'confirm-restart' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Restart Tetris?</Text>
          <Text style={styles.overlayBody}>The current run will be discarded.</Text>
          <ArcadeButton label="Restart" tone="danger" onPress={restart} />
          <ArcadeButton label="Cancel" tone="ghost" onPress={() => setOverlay('pause')} />
        </Overlay>
      ) : null}
      {overlay === 'confirm-menu' ? (
        <Overlay>
          <Text style={styles.overlayTitle}>Leave Tetris?</Text>
          <Text style={styles.overlayBody}>Returning to Game Selection ends this run.</Text>
          <ArcadeButton label="Game Selection" tone="danger" onPress={onExitToMenu} />
          <ArcadeButton label="Cancel" tone="ghost" onPress={() => setOverlay('pause')} />
        </Overlay>
      ) : null}
      {overlay === 'initials' ? (
        <InitialsPrompt
          gameTitle="Tetris"
          saving={saving}
          onSkip={() => setOverlay('gameover')}
          onSave={async (initials) => {
            setSaving(true);
            const result = await submitScore({
              id: runId.current,
              gameId: 'tetris',
              initials,
              score: engine.current.score,
              level: engine.current.level,
              completedAt: Date.now(),
              stats: { lines: engine.current.lines },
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
          <Text style={styles.overlayTitle}>Tetris</Text>
          <Text style={styles.overlayBody}>Final score {view.score}</Text>
          <Text style={styles.overlayBody}>Level {view.level} · Lines {view.lines}</Text>
          {qualifiesBoard ? <Text style={styles.overlayBody}>Score saved to the local leaderboard if submitted.</Text> : null}
          <ArcadeButton label="Play Again" onPress={restart} />
          <ArcadeButton label="This Game's Leaderboard" tone="ghost" onPress={() => onOpenLeaderboard('tetris')} />
          <ArcadeButton label="Game Selection" tone="ghost" onPress={onExitToMenu} />
        </Overlay>
      ) : null}
    </View>
  );
}

function snapshotTetris(state: TetrisState): TetrisState {
  return {
    ...state,
    board: state.board.map((row) => [...row]),
    queue: [...state.queue],
    bag: [...state.bag],
    clearRows: [...state.clearRows],
    active: state.active ? { ...state.active } : null,
    events: [],
  };
}

function HoldButton({
  label,
  onHold,
  accessibilityLabel,
}: {
  label: string;
  onHold: (down: boolean) => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => onHold(true)}
      onPressOut={() => onHold(false)}
      style={({ pressed }) => [styles.holdBtn, pressed && styles.pressed]}
    >
      <Text style={styles.holdText}>{label}</Text>
    </Pressable>
  );
}

function HoldPreview({ type, available }: { type: TetrisState['hold']; available: boolean }) {
  return (
    <View style={[styles.preview, !available && styles.previewDisabled]}>
      <Text style={styles.previewLabel}>Hold</Text>
      <MiniPiece type={type} />
    </View>
  );
}

function NextPreview({ pieces }: { pieces: NonNullable<TetrisState['hold']>[] }) {
  return (
    <View style={styles.preview}>
      <Text style={styles.previewLabel}>Next</Text>
      {pieces.map((piece, index) => (
        <MiniPiece key={`${piece}-${index}`} type={piece} />
      ))}
    </View>
  );
}

function MiniPiece({ type }: { type: TetrisState['hold'] }) {
  if (!type) return <View style={styles.miniEmpty} />;
  return (
    <View style={styles.miniWrap}>
      {occupiedCells(type, 0, 0, 0).map((cell, index) => (
        <View
          key={index}
          style={[
            styles.mini,
            { left: cell.x * 8, top: cell.y * 8, backgroundColor: PIECE_COLORS[type] },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, alignItems: 'center' },
  topBar: { width: '100%', paddingHorizontal: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gameTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  hud: { width: '100%', paddingHorizontal: spacing.md, marginTop: 8, flexDirection: 'row', justifyContent: 'space-between' },
  stats: { gap: 6 },
  board: { marginTop: 8, backgroundColor: '#0A0A16', borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cell: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderColor: '#1C1C34' },
  ghost: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed', backgroundColor: 'transparent', opacity: 0.7 },
  active: { position: 'absolute', borderRadius: 2 },
  tetrisFlash: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.18)' },
  controls: { marginTop: 10, width: '100%', paddingHorizontal: 10, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  holdBtn: { minWidth: 64, minHeight: 48, borderRadius: 14, backgroundColor: colors.panelAlt, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  holdText: { color: colors.text, fontWeight: '800', fontSize: 16 },
  pressed: { opacity: 0.75 },
  preview: { width: 72, minHeight: 72, backgroundColor: colors.panel, borderRadius: 12, padding: 6, opacity: 1 },
  previewDisabled: { opacity: 0.4 },
  previewLabel: { color: colors.textMuted, fontSize: 11, marginBottom: 4 },
  miniWrap: { width: 40, height: 28, marginBottom: 4 },
  mini: { position: 'absolute', width: 7, height: 7, borderRadius: 1 },
  miniEmpty: { width: 40, height: 20 },
  overlayTitle: { color: colors.text, fontSize: 24, fontWeight: '800' },
  overlayBody: { color: colors.textMuted, fontSize: 15 },
});
