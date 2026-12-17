# Project Memory

## Accepted decisions

1. **Offline-only:** no backend, authentication, synchronization, or required network access.
2. **Zustand stores:** five singleton stores own shared state and orchestration.
3. **Strategy-based ladder execution:** round exercise/repetition logic belongs in `ladderStrategies.ts`.
4. **Session snapshots:** history is independent of later template edits. There is currently no `templateId` on `Workout`.
5. **Programmatic sounds:** `soundUtils.ts` writes generated WAV bytes to the Expo file-system cache and plays them through `expo-audio`.
6. **Benchmark releases** use permanent IDs and `@benchmark_catalog_revision`. Append new batches to the release list. Preserve the 14 legacy numeric IDs and the permanent keys from revisions 2 and 3. Restore replaces built-ins by source, with prefix fallback for legacy records. A user-created benchmark survives restore.
7. **Catalog is denormalized:** template exercises store their own name and measurement. Editing/deleting a catalog item does not rewrite templates.

8. **Exercise distance:** stored as whole meters with a separate display unit. Workout views share the ladder strategy and result formatter.

## Gotchas confirmed in code

- SDK 58 targets React Native 0.88 and React 19.3; use `npx expo install --fix` to align native dependencies with Expo Go. Native refs use instance types (`ViewInstance`, `ScrollViewInstance`), and `StatusBar.backgroundColor` is no longer supported.

- Round strategy input is one-based; `currentRoundIndex` is zero-based.
- Christmas position is both order and repetitions.
- Chipper round N selects position N and saves `maxRounds` as exercise count.
- AMRAP uses `maxRounds = 999` as an internal sentinel and `timeCap` as the main-work limit. Partial amounts use the exercise measurement and remain separate from full rounds.
- Buy-in/out is enabled by the create/edit save path only for AMRAP, Chipper, and For Reps.
- Paused state stores active workout, current-round start, elapsed/pause totals, pause start, and focus mode. Mute is not persisted.
- Completion prepends history; several completion consumers assume index zero is the just-finished workout.
- `calculations.calculateTotalReps()` is Christmas-only and hardcodes 12 rounds despite its generic name.

## Open architectural decisions

- Add `templateId?: string` to sessions for progress/PR grouping.
- Replace prefix-only benchmark identity with explicit metadata while retaining ID compatibility.
- Consider saving rest countdown state for a cold restart. Round kinds already distinguish main, partial, buy-in and buy-out timing.
- Choose and document persistence failure semantics; current helpers inconsistently swallow and throw.
- Introduce schema versions/runtime validation for persisted JSON.
- Decide whether paused/background time counts toward AMRAP time cap and total time; lock with tests.

## Debt relevant to feature work

- Jest tests now cover strategies, calculations, and persistence hydration; lint and format configuration remain absent.
- `App.tsx` navigation ref and several event/ref/error values use `any`.
- Completion resolves by the workout ID supplied by its route.
- `HomeScreen.tsx`, `ExampleComponent.tsx`, `User`, `ApiResponse`, and `StravaTokens` are unused scaffolding.
- `axios`, legacy `react-navigation`, and legacy type packages appear unused or mismatched.
- Accessibility and reduced-motion handling are incomplete.

Update this file only for durable decisions, confirmed traps, or resolved debt. Put planned product features in `docs/project-roadmap.md`.
