# AMSTD ClassicGames validation report

Date: 2026-12-26

## Commands and results

### Typecheck

```bash
npx tsc --noEmit
```

Result: exit code 0, no type errors.

```bash
npx @expo/agent-cli typecheck
```

Result: `Typecheck    no type errors`

### Lint

```bash
npm run lint
```

Result: exit code 0. ESLint reported no errors or warnings.

```bash
npx @expo/agent-cli lint
```

Result: exit code 0.

### Tests

```bash
npm test
```

Result:

```
Test Suites: 4 passed, 4 total
Tests:       32 passed, 32 total
Snapshots:   0 total
```

Covered areas: Tetris 7-bag, SRS tables, collisions, hold, ghost/hard-drop agreement, lock delay, scoring, top-out, pause; Pac-Man maze validation, turns, tunnels, ghost targets, scatter/chase clock, house/gate rules, power timing, extra life, fruit persistence, final-pellet ordering, crossing paths, pause; versioned leaderboards; runtime cleanup and registry extension.

### Expo bundle export

```bash
npx expo export --platform ios --platform android --output-dir dist
```

Result: exit code 0.

```
iOS Bundled 12172ms index.ts (666 modules)
Android Bundled 14575ms index.ts (664 modules)
ios bundles: _expo/static/js/ios/index-a38274afcb32ac5c5b378dcf2a42ff7a.hbc (1.7MB)
android bundles: _expo/static/js/android/index-a54033ed5b8be4bcb1d24aa30d7b02db.hbc (1.7MB)
Exported: dist
```

The export included the 14 bundled WAV effects.

### Asset generation

```bash
npm run generate-assets
```

Result: regenerated `assets/icon.png`, Android adaptive foreground/background/monochrome images, splash icon, favicon, and WAV files.

## Platform limitations

This validation ran in a headless Linux environment. The following were not executed here:

- Physical iOS or Android device play
- Simulator/emulator touch, audio, and haptics checks
- Native splash-screen appearance in a release build
- App Store / Play signing or store submission

Engine rules, persistence, registry wiring, type safety, lint, unit tests, and Metro bundle export were verified in this environment. Touch feel, silent-mode audio routing, and haptic strength still need a device pass.
