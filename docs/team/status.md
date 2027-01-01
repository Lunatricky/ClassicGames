# Status — ClassicGames

## Current state

Parked (recommended in the 2027-01-01 cleanup pass; pending the user's confirmation).

- v1 is on `main` at `3471d37` (2026-12-26): Tetris, Pac-Man, a game menu, local leaderboards, and shared sound and haptics settings (Expo, React Native, TypeScript).
- Automated checks pass (see `VALIDATION_REPORT.md`): typecheck, lint, 32 unit tests in 4 suites, and the iOS and Android bundle export.
- Not done yet: play on a real device (touch feel, audio in silent mode, haptics), a release build, and signing or store submission.
- Branches: only `main`. The old `cursor/amstd-classicgames-05f4` branch was merged and is gone from GitHub. Open PRs: none. Open issues: none.
- There is no plan or backlog beyond "Adding a future game" in `README.md`.

## Next step

When resumed: the analyst writes a short device test guide, then the user spends about 20 minutes playing both games on a phone through Expo Go and reports touch feel, sound and haptics.

## Open decisions

- Whether to add more games, and which ones. This is a taste call for the user.
- Whether to publish to app stores or keep sideloading.

## Waiting on

The user: confirm parking. Nothing else blocks it.

## How to resume

Read `README.md`, `docs/LOGIC.md` and `VALIDATION_REPORT.md`, run `npm test` to confirm the baseline, then have the analyst write the device test guide.

## Last updated

2027-01-01
