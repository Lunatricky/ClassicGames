# AMSTD ClassicGames logic

This document describes the implemented behavior in the current source tree.

## Shared shell

- App entry: `App.tsx` loads settings and best scores, then routes among home, game, settings, leaderboards, and instructions.
- Registry: `src/games/registry.ts` exports `GAME_REGISTRY` and `createRegistry`. Menu cards and the leaderboard selector iterate that list.
- Settings: `src/shell/settings.ts` persists `{ schemaVersion, soundEnabled, hapticsEnabled }` at `amstd.classicgames.settings`.
- Leaderboards: `src/shell/leaderboard.ts` stores a versioned top-10 list per game at `amstd.classicgames.leaderboard.<gameId>`. Entries sort by score descending, then earlier `completedAt`. `submitScore` ignores a repeated run id. Best score is the highest saved entry, or 0.
- Audio: `src/shell/audio.ts` creates `expo-audio` players for bundled WAVs, throttles move/pellet clips, mutes immediately, and `releaseAudio()` on game exit.
- Haptics: `src/shell/haptics.ts` honors the global toggle and swallows unsupported-hardware errors.
- Runtime: `src/shell/runtime.ts` and `src/shell/useGameLoop.ts` run only while a game screen is mounted. Frame delta is discarded on the first tick and ignores gaps of 100 ms or more.
- Pause/lifecycle: each game screen listens to `AppState` and Android back. Pause freezes the engine. Resume is explicit.

## Tetris

Sources: `src/games/tetris/constants.ts`, `pieces.ts`, `srs.ts`, `engine.ts`, `TetrisGame.tsx`.

- Board: 10×22, with 2 hidden rows above the 20 visible rows.
- Randomizer: `shuffleBag` / `refillQueue` implement a continuous 7-bag. Hold and previews consume the queue; they do not reshuffle.
- SRS: `kicksFor` uses separate I and JLSTZ tables in y-down coordinates. O uses a single `(0,0)` kick and identical occupied cells in every rotation.
- Ghost/hard drop: `ghostPiece` walks the active piece down until `collides`; `hardDrop` moves to that landing and locks immediately.
- Hold: one hold per active piece. Empty hold takes the next queued piece; a held piece respawns at rotation 0, x=3, y=0.
- Lock delay: 500 ms while grounded. A successful grounded shift or rotation resets the timer up to 15 times. The reset count stays with the piece if it briefly leaves the ground.
- Scoring: `LINE_SCORES[cleared] * level` using the pre-clear level, then `level = floor(totalLines / 10) + 1`. Gravity is `max(100, 1000 - 80 × (level - 1))` ms.
- Top-out: spawn collision, or a lock whose four cells are all above the visible field.
- Line clears enter a `clearing` phase so stats apply once after the flash.

## Pac-Man

Sources: `src/games/pacman/maze.ts`, `difficulty.ts`, `engine.ts`, `PacManGame.tsx`.

- Maze: `MAZE_LAYOUT` is 28×31 with walls, pellets, four power pellets, a ghost house, a gate, and a wrap tunnel on row 14. `validateMaze` checks dimensions, collectible placement, and reachability from the player spawn.
- Difficulty defaults live in `PACMAN_DIFFICULTY` and the helpers `playerSpeed`, `ghostSpeed`, `frightenedDurationMs`, and `fruitScore`.
- Simulation: `tickPacman` uses a fixed 1/60 s step and an elapsed-time accumulator. Pause discards leftover accumulator time.
- Player: continuous movement, immediate reversal, buffered turns at corridor centers, tunnel wrap.
- Ghosts: chase targets are Red = player tile, Pink = 4 ahead, Cyan = flank reflection, Orange = player beyond 8 tiles else scatter corner. Junction ties use up, left, down, right. Scatter/chase is 7 s / 20 s and pauses during frightened mode.
- House: player cannot enter. Ghosts cross the gate only while leaving or returning. Returning eyes path back through the gate.
- Power: duration `max(2, 6 - 0.4 × (level - 1))` seconds. A new power pellet refreshes the timer and ghost-score sequence. Eaten ghosts return as eyes and stay immune for the rest of that power effect.
- Ordering: pellets and fruit are collected before ghost contact. Clearing the last collectible completes the level even if a dangerous ghost overlaps in the same update. `actorsCrossed` samples movement, including tunnel wraps.
- Lives: start at 3. Extra life once at 10,000. Death preserves score, level, pellets, extra-life flag, and fruit-spawn-used, and removes any active fruit.

## Persistence keys

- Settings: `amstd.classicgames.settings`
- Leaderboard: `amstd.classicgames.leaderboard.<gameId>`
- Schema version: `1`
