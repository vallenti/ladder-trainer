# Athlete profile and workout insights

LadFit feature plan and future requirements · 17 December 2026

The local profile and per-session insights are implemented. The [future requirements](#future-requirements) below are deferred and have no scheduled release.

## What the athlete gets

Save bodyweight once, check the suggested loads before starting, then see how the session compares with the last time the same workout was performed. Keep the timer and results usable without a profile.

**Before Linda** · At 80 kg, setup proposes a 120 kg deadlift, 80 kg bench press and 60 kg squat clean. The athlete can change any load. Completing the 10-to-1 ladder gives 55 reps per lift and 14,300 kg of external lifting volume at those loads. Changing just the deadlift to 110 kg brings the total to 13,750 kg. The override wins.

**After Cindy** · Example of a compact card below the existing score, after partial reps are saved.

> **12 rounds + 10 reps** in 20:00  
> 370 reps · 18.5 reps/min  
> **20 more reps** than your last attempt at the same settings  
> How hard was the whole workout? **8/10** · Edit  
> Training load **160** · How is this calculated?

The previous attempt had 350 reps. The comparison is useful even if the athlete skips both weight and effort. A higher training load earns no badge. It describes the demand of the session.

## Release 1 — Settings and workout setup

1. Add **Settings → Athlete profile** in `src/screens/SettingsScreen.tsx` near the weight-unit preference. Offer optional bodyweight, Save and Clear. Explain that it pre-fills percentage-based lifts on this device. Use the existing screen and routes. No account or onboarding step.
2. Make `src/store/settingsStore.ts` the sole owner of `@workout_bodyweight`. Keep `@preferred_weight_unit` independent. Hydrate both from `src/App.tsx`. Expose load, save and clear actions, a hydration state and a recoverable error. Use `src/utils/weight.ts` for conversions.
3. Accept the existing remembered JSON shape `{ bodyweight: string, unit: 'kg' | 'lb' }`. Validate positive finite decimal inputs including a decimal comma. Normalize to kg in memory. Write a version 1 profile with only populated fields on explicit save. Leave missing, malformed or unsupported data unset. Avoid destructive migration during startup.
4. In `src/components/WorkoutSetup.tsx` and `WorkoutDetailsScreen.tsx`, replace component storage access with the shared store. Pre-fill an untouched draft once, converting units without changing the saved mass. Respect late hydration, rounding and manual overrides. Keep **Use for this workout** separate from **Save to profile**. Clearing the draft must never delete the profile.
5. Reuse `loadText` and `prepareSession` in `src/utils/workoutSetup.ts`. Preserve the existing review step and the option to enter each load manually. Keep percentage prescriptions on the template and resolved loads on the workout. No raw bodyweight in history is needed for this release. Clearing the profile leaves prior lifted weights intact.

**Profile details.** Settings also accepts optional gender, height in centimetres and age in whole years. These values stay on the device and only appear in the profile. Age is entered directly and updated manually. Bodyweight remains the only profile input to workout setup. Saving any subset must preserve the other saved fields, including the exact unrounded weight.

## Release 2 — Results and perceived effort

### Persist reliable inputs

- Add optional `sessionSeconds`, `sessionRpe` and `templateId` to `Workout` in `src/types/index.ts`. Capture the selected template ID at start and retain the existing variant and schedule snapshot. No new navigation parameters. Preserve new fields on pause, restore and history load. Validate optional numbers and accept old records without them.
- In `src/store/activeWorkoutStore.ts`, save the workout clock duration at completion. Include actual rest taken on the clock, exclude countdown and explicit pauses. Ordinary `totalTime` currently uses wall time, so preserve it for compatibility and avoid using it as a fallback for new rates. Verify the pause accumulator across active and rest screens. Use the scheduled EMOM duration once, without subtracting pauses again. For a plain time-capped AMRAP use the cap on timeout. Respect separately timed buy-in/out phases without double counting. Hide rates if timing is uncertain.
- Add an optional **How hard was the whole workout?** control after the AMRAP partial-entry step. Use a 0–10 scale with anchors such as rest, moderate, hard and maximal. Allow skip, edit and clear in Logbook. Zero is a valid rating. Save via `workoutHistoryStore.ts` to the existing `@workout_history` record by ID. Serialize updates with partial-round saves so neither edit is lost. A failed rating save should be retryable without losing the workout.

### Compute once for both screens

Create a pure `src/utils/workoutInsights.ts` using `getWorkoutResult(workout)` from `workoutAmounts.ts`. Render a shared component in `WorkoutCompleteScreen.tsx` and `LogBookScreen.tsx`. Recompute when a partial entry or rating changes. Keep the primary score visible and omit inapplicable rows.

| Metric | Calculation and display rules |
|---|---|
| Reps and pace | For solo rep-only sessions, sum rep entries and divide by session minutes for reps/min. Include completed bookends once. Mark totals provisional until partial amounts are confirmed. Keep mixed units separate. |
| Lifting volume | Sum completed reps × recorded external kg per rep for loaded movements. Convert the final sum for display. Only count explicit numeric loads. Never infer weight from a name, count full bodyweight for push-ups, or multiply a percentage twice. Label incomplete coverage as recorded lifts only. |
| Training load | Multiply whole-session perceived exertion by session minutes, rounding once for display. Show only with a saved rating and valid duration. Explain that the units are arbitrary and intended for personal trends. See the [session-RPE study in high-intensity functional training](https://pmc.ncbi.nlm.nih.gov/articles/PMC6162408/). |
| Last comparable attempt | First support solo rep-only AMRAPs with the same cap and fixed-work sessions with the same prescription. Show a rep difference for the former and time saved for the latter. Suppress comparisons for missing timing, unconfirmed partials or unclear matches. |

Use the most recent earlier completed session with the same template ID, variant and normalized prescription. Include movement order, measurements, progression, actual kg loads, cap, rest and bookends. Ignore display units and recorded partial results in the prescription. A matching name alone is insufficient. Skip legacy comparisons without reliable identity. Preserve the existing **Prescribed Volume** label for EMOM and the group score for shared workouts. Neither provides confirmed individual output.

Keep profile data, ratings and new insights out of default text and image sharing. Continue using existing public results. Avoid backfilling past workouts from today's profile.

## Future requirements

All items in this section are deferred. They describe future behavior and are outside the current profile change. Build on local workout snapshots and keep personal information out of shared results by default.

### Progress and history

| Future feature | Acceptance criteria |
|---|---|
| Personal records | Highlight the fastest qualifying fixed-work time or highest qualifying AMRAP score. Match the template, variant, actual loads and prescription. Distinguish a first result, tie and improvement. Recalculate after edits or deletion. |
| Workout performance history | Show dated attempts, a trend chart and the best result for a selected workout. Separate variants and incompatible prescriptions. Support a single result and empty history. |
| Statistics dashboard | Provide weekly, monthly and yearly views of completed workouts, workout minutes, recorded reps, lifting volume, training load, average effort and personal records. Show trends and rating coverage. Omit missing ratings from averages and keep explicit zeros. |
| Training calendar | Show training days, session counts, days without logged workouts, consistency and streaks by local date. Open a day to see its sessions. Multiple sessions on one day count once toward a streak. |
| Exercise statistics | Show per-exercise lifetime and period totals. Keep reps, distance, machine calories, duration and external lifting volume separate. Distinguish prescribed EMOM and group work from confirmed individual output. |
| Logbook partial-round corrections | Allow adding or revising AMRAP partial amounts after leaving completion. Validate against the next round, preserve the effort rating and refresh totals, comparisons, records and shares. Support cancel and retry without losing the saved result. |

### Additional profile options

- **Bodyweight history.** Offer opt-in dated measurements with kg/lb display, editing, deletion and trends. Keep historical workout loads unchanged. A temporary setup override must never create a measurement.
- **Preferred Rx prescription.** Once paired targets are structured, allow a default target and an override per workout. Never infer it from gender. Leave manual entry available.
- **Model-specific information.** Only request a separate physiological input such as sex if a future validated model requires it. Explain why, make it optional and never substitute the gender field. Any future use of saved age or height must be explained before activation.

### Energy and power estimates

**Estimated active calories.** Offer an opt-in estimate only when the athlete can confirm an applicable activity category and duration. For an initial pilot use a continuous solo bodyweight circuit. The [2024 Adult Compendium](https://pacompendium.com/adult-compendium/) covers ages 19–59. Confirm applicability without storing a birth date. Provide the source and explanation in the UI.

- A metabolic equivalent (MET) represents a multiple of resting energy use. Using the [standard approximation](https://pacompendium.com/), gross kcal ≈ MET × kg × hours. Active kcal ≈ (MET − 1) × kg × hours. Display one clearly labeled estimate.
- [Bodyweight circuit training, code 02032](https://pacompendium.com/conditioning-exercise/), has a value of 6 METs. For 80 kg and 20 minutes, this gives roughly **130 active kcal** or 160 gross kcal. Individual expenditure [can differ substantially](https://pacompendium.com/corrected-mets/). Never infer METs from RPE or timer type. Skip mixed sessions or large unaccounted breaks.
- Use the session's confirmed mass for the calculation. Save only the optional derived estimate, activity code and model version with permission. Keep raw weight out of session history. Allow removal. Machine calories already recorded as exercise targets remain a separate score and never get added to this estimate.

**Mechanical work and average power.** [CrossFit describes intensity as average power](https://www.crossfit.com/essentials/defining-crossfit-part-2-intensity). Pilot only a single supported lift with known vertical travel. Estimate positive work on the implement in joules as mass in kg × 9.81 × upward travel in metres × completed reps. Divide by elapsed workout seconds for average watts over the session. For 30 lifts of 40 kg through 0.5 m in 60 seconds, this is about 5.9 kJ and 98 W. It excludes the athlete's own motion and lowering phase. Bodyweight movements require a defensible estimate of centre-of-mass travel. Do not turn external work into calories or label kg/min as watts.

**Future acceptance criteria.** A calorie feature needs an opt-in setting, supported activity classification, on-screen uncertainty guidance and period totals from saved estimates. Preserve machine scores separately. For mechanical work, validate movement-specific displacement and effective mass before supporting each exercise, including deadlifts, pull-ups, push-ups, squats, box jumps and thrusters. Only show whole-session power with complete coverage. Add relative power in W/kg when the session mass is known and compare matched attempts using the same model version.

## Verification and release gates

- Test both Linda calculations, kg/lb round trips, rounding, manual entry, opt-in saving, clearing, failed writes, malformed legacy data and late hydration after typing.
- Test Cindy with 12 rounds and 10 partial reps, then edit the partial and rating independently. Confirm identical completion and Logbook output after restart. A two-minute pause must leave the 20-minute load at 160 for an 8/10 rating.
- Cover paused rest, skipped rest, background restore, EMOM, bookends, mixed units, team scores, changed variants and loads, duplicate names, old history and zero duration. Verify unchanged share output and the ability to finish without any profile or rating.
- Run `npm run typecheck` and `npm test`. Smoke-test offline on a device. Update `docs/business-rules.md`, `docs/database-schema.md` and the persistence ownership notes in `AI_CONTEXT.md` when shipping.

Evaluate future features separately. The current profile must remain useful without any of them.
