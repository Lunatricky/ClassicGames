# AMSTD ClassicGames

AMSTD ClassicGames is an offline portrait arcade collection for iOS and Android, built with Expo SDK 58, React Native, and TypeScript. The first release includes **Tetris** and **Pac-Man**, a game-selection menu, local leaderboards, and shared sound/haptics settings.

## Setup and run

```bash
npm install
npm run generate-assets
npx expo start
```

Then open the project in Expo Go or a development build on a phone or emulator. The installed app bundles its icons, splash art, and WAV effects, so gameplay does not need a network connection.

Useful scripts:

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Jest suite |
| `npm run generate-assets` | Rebuild icons, splash art, and WAV files |
| `npx expo export --platform ios --platform android` | Produce native JS bundles |

## Controls and rules

### Tetris

- Tap the board or press **Rotate** to rotate clockwise.
- Swipe horizontally or use Left/Right to move. Hold Left/Right to repeat.
- Drag down or hold **Soft** to soft-drop. **Drop** hard-drops and locks immediately.
- **Hold** stores or swaps one piece per active tetromino.
- The ghost piece shows the hard-drop landing spot.
- Line clears score `100/300/500/800 × level` using the level before the clear. Level is `floor(lines / 10) + 1`.

### Pac-Man

- Swipe or use the directional pad. Movement continues until a wall, and the latest requested turn is buffered.
- Eat every pellet. Power pellets frighten eligible ghosts.
- Red, Pink, Cyan, and Orange use distinct chase targets and scatter corners.
- Start with 3 lives. An extra life is awarded once at 10,000 points.
- Clear the maze to advance a level.

## Dependencies

Runtime: `expo`, `react`, `react-native`, `expo-audio`, `expo-haptics`, `expo-splash-screen`, `expo-status-bar`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context`.

Development: TypeScript, Jest, `jest-expo`, ESLint, `eslint-config-expo`.

## Adding a future game

1. Create a module under `src/games/<id>/` with a pure engine, screen, and any game-only assets.
2. Add one entry to `GAME_REGISTRY` in `src/games/registry.ts` with a stable `id`, title, description, accent, artwork key, instructions, stats label, and screen component.
3. Leave Tetris, Pac-Man, and shared navigation unchanged. The menu, leaderboard selector, and best-score loader are generated from the registry.

## Project layout

- `src/shell/` shared navigation services, settings, audio, haptics, leaderboards, and UI
- `src/games/tetris/` Tetris engine and screen
- `src/games/pacman/` Pac-Man engine, maze, difficulty defaults, and screen
- `src/games/registry.ts` bundled game registry
- `scripts/generate-assets.mjs` reproducible icon and sound generator
- `docs/LOGIC.md` implemented rules and source pointers
