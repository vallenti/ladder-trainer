# Motion design for LadFit

**Future feature proposal · December 18, 2026 · Unscheduled**

[Project roadmap](project-roadmap.md) · [UI guidelines](ui-guidelines.md#animation) · [Workout rules](business-rules.md)

An athlete finishing a round should know the tap registered and immediately see what comes next. During setup and review, motion should help them follow changes without losing their place. Save celebration for the end of the session.

Work through each phase in the order listed. Each phase can ship independently. Durations are starting points for device testing.

## Phase 1 — Protect workout timing and readability

**High priority. Start with the Complete Round action.** It currently waits for haptic feedback before recording the round. The button scales, the screen flashes, the round label bounces and a centered checkmark can cover the next prescription for up to 900 ms. The animations run concurrently.

- [ ] **1.1 Record the tap immediately.** Capture the end time before requesting feedback. Keep duplicate-tap protection independent of animation duration. Preserve mute behavior and existing haptics. Failed or delayed feedback must never delay advancement or finish a round twice.
- [ ] **1.2 Simplify round confirmation.** Remove the full-screen flash, centered checkmark and bouncing title. Keep brief button feedback and show the next prescription immediately. Emphasize only the changed amount or current station for 150–200 ms. When rest follows, let the rest screen confirm the transition. Keep the timer and controls unobstructed in Timer Focus Mode.
- [ ] **1.3 Respect system Reduce Motion across all phases.** Use immediate state changes, persistent labels and static selection indicators. Keep essential information available with audio muted and haptics unavailable. Avoid moving controls or relying on color alone.
- [ ] **1.4 Cue the countdown.** Let each digit settle from roughly 108% to 100% over 180 ms. Align the last three changes with existing cues where enabled. Start at zero without an extra “GO” delay.
- [ ] **1.5 Show remaining rest.** Add a decreasing ring around the numeric timer. Freeze it on pause, update it when adding 15, 30 or 60 seconds, and cancel it immediately on skip. Keep the upcoming exercises visible. Use a subtle final-three-second cue.
- [ ] **1.6 Clarify EMOM interval changes.** Show the new work or rest instruction immediately and emphasize it for 120–180 ms alongside the existing boundary haptic. On return from the background, show the current interval without replaying missed cues.

**Acceptance checks**

- [ ] With a controlled clock, delay or reject the haptic request. Verify the recorded split and final time match the accepted tap. Test rapid taps, buy-in/out, a round with and without rest, and an AMRAP time cap.
- [ ] Test pause, resume, background, restoration from an existing paused session and discard. Keep the current timing rules for each workout type. Verify a 15-second EMOM interval starts on schedule with the prescription readable immediately.
- [ ] Compare AMRAP and EMOM progress before and after the change on a phone. The active screen updates every 100 ms and the progress bar already animates changes. Check for repeated animation restarts before adding more work. Keep elapsed time independent of rendering.

Start in `ActiveWorkoutScreen.tsx`, `activeWorkoutStore.ts`, `CountdownScreen.tsx` and `RestScreen.tsx`.

## Phase 2 — Help users follow changes

**Medium priority.** Prioritize changes that move content or affect several rows.

- [ ] **2.1 Workout editor.** Highlight type selection briefly. Shorten the existing 300 ms step transition to about 200 ms with less horizontal travel. Open existing workouts directly in configuration.
- [ ] **2.2 Exercise and interval rows.** Reveal additions, collapse removals and expand optional rest or buy-in/out fields in 150–200 ms. Keep the existing drag displacement and Undo feedback. Highlight invalid fields without shaking the form.
- [ ] **2.3 Workout History.** Rotate a disclosure chevron and reveal details in 180–220 ms. Keep the tapped header in view, including when another card closes. Apply the same approach to filters.
- [ ] **2.4 Workout library.** Slide the active underline between My Workouts and Benchmarks in 150–180 ms. Reveal or collapse search without clearing the query. Limit create/delete feedback to the affected workout.

**Acceptance checks**

- [ ] Add, reorder, remove and undo with the keyboard open. Verify focus, values, row order and accessible move actions. Rapidly reverse transitions and check that controls remain usable.
- [ ] Test a long history, an empty library and a search with no matches. Switching tabs or hiding search preserves the query. Scrolling and typing remain responsive. Avoid animating the entire list.

Start in `CreateEditWorkoutScreen.tsx`, `WorkoutReorder.tsx`, `LogBookScreen.tsx` and `WorkoutListScreen.tsx`.

## Phase 3 — Reward completion

**Low priority.** The completion cue can ship before personal records are available.

- [ ] **3.1 Workout Complete.** Animate the existing checkmark once for about 250 ms, optionally with a fading ring. Finish within 600 ms. Show final time, results and actions immediately. Give the AMRAP partial-round dialog precedence.
- [ ] **3.2 Workout insights.** Briefly highlight a confirmed improvement from the existing comparison logic. Reserve trophy effects for verified personal records after [personal record rules](athlete-profile-and-workout-insights.md#future-requirements) ship.

**Acceptance checks**

- [ ] Changing tabs, editing effort or reopening history never replays the celebration. Provisional, incomparable or failed results never trigger achievement feedback. Verify Share and Done work immediately and exported images contain stable values without decorative overlays.

Start in `WorkoutCompleteScreen.tsx` and `WorkoutInsights.tsx`.

## Constraints and verification for every phase

- Keep live digits, steppers, autocomplete, search results and result totals instant. Avoid splash delays, staggered list entrances, looping decoration, routine confetti and extra transitions in Settings, Legal or standard dialogs.
- Keep motion local to the UI. Preserve navigation contracts, template snapshots, stored sessions, history and share formats. No new storage keys or migrations are planned.
- Prefer opacity and transforms for feedback. Profile drag handling and layout changes on long lists before changing implementations. Compare responsiveness on the same device with motion enabled and reduced.
- When implementing, run `npm run typecheck` and `npm test -- --ci` with focused regression tests. Check iOS and Android, including a lower-powered phone, large text, light and dark themes, portrait and landscape, and screen reader focus.
