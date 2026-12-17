# CrossFit benchmark implementation plan

**Catalog revision 5**
[Open the searchable list of all 302 workouts](../crossfit-benchmark-review.html)

**Phases 1A, 1B, 2 and 3 are implemented.** The app includes 261 of the 302 reviewed workouts. A clean installation includes 273 built-ins in total. Phases 4 through 6 cover the remaining 41.

“In app” means present in the built-in seed in this workspace. The 14 existing templates include **Fran** (`benchmark_0`) and **Cindy** (`benchmark_10`). The 12 other built-ins are outside this review. A user may have edited or removed either benchmark locally.

| Delivery | New entries | Reviewed entries covered after delivery | What makes them possible |
|---|---:|---:|---|
| Existing | — | 2 | Fran and Cindy |
| 1A · implemented | 196 | 198 | Current ladder types and score tracking |
| 1B · implemented | 34 | 232 | 33 AMRAPs and Hidalgo with transition rests |
| 2 · implemented | 15 | 247 | Explicit setup for loads, splits or shared clocks |
| 3 · implemented | 14 | 261 | Longer ordered sequences and repeated circuits |
| 4 | 16 | 277 | Multiple movements per interval and actual performance scores |
| 5 | 14 | 291 | Independent starts and finishes, then linked timed blocks |
| 6 | 11 | 302 | Interruptions, cumulative targets and team rules |
| **Total new** | **300** | **302** | Each entry has one delivery phase |

Cumulative counts in the table follow the original phase order. Phase 3 was delivered before Phase 2. Phase 2 delivers labeled versions with load calculation, variants and shared clocks. Later improvements to those versions do not add another entry. In the report, combine **In app → No** with a phase or ladder type to see the remaining work.

## Phase 1A · Publish the entire ready collection

**Scope** — 22 FAQ Girls, 3 other Girls, 167 Hero and Tribute workouts, and 4 other tests. Keep the two existing entries. Preserve all 12 unrelated templates. Together with Phase 1B, this batch brings the catalog to 244 built-ins.

| `ladderType` | New | What to verify |
|---|---:|---|
| `forreps` | 130 | Fixed amounts, number of rounds, timed rests and individual splits |
| `chipper` | 50 | Station order, repeated movement positions and one-station time trials |
| `descending` | 10 | First, last and intermediate counts, with every round positive |
| `flexible` | 5 | Independent progressions, constant targets and one-based positions |
| `ascending` | 1 | Feeks increases by two shuttles each round. Check the distance multiplier. |

### Implementation

- The original IDs remain `benchmark_0` through `benchmark_13`. The Girls, Heroes and other tests in `src/constants/benchmarks/` have permanent keys and source links. Shared builders produce the existing template shapes.
- The storage upgrade adds only new releases and verifies the write before recording revision 2. A retry skips existing IDs. Only explicit Restore resets earlier built-ins. User-created benchmarks, completed sessions and paused sessions are independent.
- Metric targets store whole meters. Imperial distances use exact custom units. Paired Rx loads and heights appear in the movement labels, with women’s values first. Enter the actual weight for tracking. Justin, Miron, Ned, Sham and Zeus also have bodyweight instructions in the official details. Revision 5 calculates these loads from the optional athlete profile.
- Automated checks cover fresh installs, upgrades, deletion, edited and custom templates, restore, failed writes, retries, every added template’s progression and totals, and the report’s correspondence with the catalog. See the Android device checks below.

## Phase 1B · 34 additional templates

- **Cindy** already existed. Its 5/10/15 targets remain intact. Older templates that saved per-round amounts use those values when the AMRAP target is absent.
- **Mary and 32 Heroes** use the current fixed-amount AMRAP strategy. Screen tests exercise cap expiry with zero or two rounds complete. The Barraza test covers pause, restore, partial distance and history reload.
- **Hidalgo** uses two mile-based runs around five stations. A screen test skips the first 120-second rest and runs the second to expiry, then checks the seven recorded segments.
- **Laura and Otis** stay in Phase 2 due to their partner and bodyweight setup.

## Phase 2 - Implemented in revisions 4 and 5

Revision 5 extends the same percentage setup to Justin, Miron, Ned, Sham and Zeus without adding duplicate templates. The saved profile supplies the initial weight. The app converts the saved mass before rounding each lift. Temporary edits and load overrides stay local to the workout unless the athlete explicitly saves a new profile weight. Without a profile, enter bodyweight or the individual loads.

- Linda, Lyla, Otis and Owen use bodyweight percentages. Martin also uses this setup. Choose kg or lb, round the calculated loads or enter overrides. Remembering bodyweight locally is optional.
- Clovis, Liam, Murph and Spehar have fixed splits and straight-through options. Select a variant before countdown or copy it to a custom workout. Free partitioning remains in Phase 6.
- Eva Strong, Horton, Laura, Martin, McCartney, Partner Weston and Ryan Comas have one shared score and manual handoffs. Ryan Comas includes three cardio choices. Individual contributions remain in Phase 6.
- Session snapshots retain variant, participation, movement rules and actual loads. History and sharing label group results. Workout insights use the actual recorded loads for comparisons.

### Android device checks - 2026-12-17

LadFit Local release build on a Galaxy S24, using simulated completions.

- Linda blocked an empty setup. At 81 kg, rounding to 2.5 kg produced 122.5/80/60 kg. An 85 kg bench override survived a cold restart at round two. The timer resumed automatically. All three exercises recorded 55 reps.
- Murph showed the straight-through sequence. The 10-round copy opened in the editor and the selected workout started with a mile and 10/20/30 reps.
- Eva Strong showed individual, shared and synchronized work. Its five-round partner result clipped the clean and jerk total. After the layout fix and reinstall, the full 10 reps appeared.
- Ryan Comas started with the selected 1,065 ft Versa Climb. TPT9000 displayed station 1 of 37 and the next movement.
- Removed test sessions. Full AMRAP timeouts and later TPT9000 stations were covered by automated tests. No iOS testing.

## Phase 3 · Handle 14 longer sequences

- Chipper and For Reps support up to 40 entries. The editor can move or delete an entry and renumber the remaining sequence. The 12-day Christmas ladder and 12-interval EMOM keep their existing limits.
- Crain uses two fixed rounds with 14 exercises each. Alec, DVB, Gage, Hammy, Josh-O, Leehan, Lumberjack 20, Operation Red Wings, Rich, Ryan SO, Servais, TommyG3x and TPT9000 use ordered chippers. The expanded sequences record one elapsed time.
- Josh-O uses a shared timer. Partners run together and split the other work manually.
- Long chippers show the current station and preview the next during the workout. The details screen lists the full numbered sequence.

## Future improvement · Scaled and Beginner options

**Deferred to a future version.** Keep one catalog entry per workout. On Workout Details, let the athlete choose **Rx (as prescribed)**, **Scaled** or **Beginner** before countdown. Show only levels with a reviewed prescription. Preview the movements, loads, reps, rounds and time cap so the athlete can see what changes. These choices do not increase the benchmark count.

### Compatibility with the current app

- Each `Variant` in `src/types/index.ts` carries a complete schedule. A level can substitute a movement, reduce reps or change a time cap using the existing ladder types. No new ladder type is needed for difficulty alone. A schedule that needs unsupported scoring or timing still depends on the later phases below.
- `WorkoutSetup` already presents choices and supports copying a selection into My Workouts. `selectVariant` replaces the schedule, so each option must include its own instructions, participation rules and opening or closing exercises where applicable.
- Session snapshots already keep the selected variant and actual loads. Workout insights check the variant and prescription before comparing eligible attempts. Keep that separation across levels and preserve historical sessions.

### Recommended design when work resumes

1. **Keep level and format separate.** The current selector uses one display label as its identifier. Murph already uses it for splits and Ryan Comas for cardio choices. Let the athlete pick a level first, then show compatible formats for that level. For example, choosing Scaled on Murph should still allow a split choice if that split has been reviewed. Resolve the pair to one schedule. Use stable IDs for both choices so renaming a label does not break history. Leave legacy sessions with unknown levels unclassified.
2. **Recalculate after selection.** Use the saved bodyweight only for percentage-based lifts in the selected schedule. Clear overrides from the previous schedule so a load cannot carry across to a different movement in the same position. Allow manual entry without a profile. Never infer difficulty from bodyweight.
3. **Pilot a small set.** Start with a simple workout and one with existing format choices. Record the source for each prescription and distinguish official options from LadFit adaptations. Preserve edited and deleted templates on upgrade.
4. **Verify the full flow.** Check quick start, preview, copying, countdown, pause and recovery, results, sharing and comparisons. Confirm that changing levels updates every target and that a Beginner result is never compared with an Rx attempt.

## Future improvement · Workout medals and collection badges

**Idea only, deferred to a future version.** Give athletes a reason to try unfamiliar workouts and work toward completing the catalog at their own pace.

- Award a participation medal the first time an athlete attempts a workout. Once difficulty levels exist, consider separate medals for Rx, Scaled and Beginner.
- Offer collection challenges with badges for trying every Girls WOD, every Hero WOD or another themed set.
- Show progress toward each badge and let athletes see which workouts they have yet to try.

Leave the rules open for future design. Decide what counts as an attempt, whether past sessions count, and how new catalog entries affect badges already earned.

## Phases 4–6 · Deferred to a future version

Keep `ladderType` responsible for the prescribed work. Keep actual results in session snapshots. Reuse one result calculation across completion, history and sharing. Each increment should include an editor, execution, pause/resume, persistence, results and backward-compatibility check before adding the listed workouts.

| Step | New | Workouts | Behavior to implement and verify |
|---|---:|---|---|
| 4A | 1 | Chelsea | Multiple exercises in a work interval. Three movements share each of 30 one-minute intervals. Existing single-movement schedules still run. |
| 4B | 5 | Lane, Lynne, Nicole, Moore, Max pull-ups | Capture actual reps per set, including zero, and distinguish skipped sets. Support open rest and maximum sets inside AMRAPs. |
| 4C | 6 | Gwen, Back squat max, Deadlift max, Clean and jerk max, Snatch max, CrossFit Total | Record successful and failed attempts, unbroken sets and load scores. Test equal-load rules and sum only the best valid lifts. |
| 4D | 4 | Hope, Fight Gone Bad, Santora, Tabata This | Add timed stations with unequal work/rest durations. Sum station results or take each station’s minimum before adding. Avoid a trailing rest. |
| 5A | 6 | Drew, Finseth, Gale Force, Garbo, Tiff, Wesley | Allow distinct or one-sided openers and finishers. Specify whether the opener consumes the time cap. Preserve legacy matching buy-in/out. |
| 5B | 8 | Dallas 5, Dominic J. Hall, Dragon, FERN, Foo, Jack’s Triangle, Manuel, Nukes | Sequence existing work types with independent or shared clocks, explicit rest, caps and per-block scores. Restore the exact block after interruption. |
| 6A | 5 | Brenton, Coffland, Peyton, Shawn, T.J. | Trigger tasks by time, rep count or a recorded event. Resume the interrupted activity and stop at a cumulative target. Avoid repeated triggers on resume. |
| 6B | 6 | City 100, Goose, Kev, Maxim 56, Scooter, Timothy Helton | Add local team members, alternating roles, simultaneous work and per-athlete results. Start on one device. Verify team and individual totals separately. |

For every release, compare stable IDs to the built-in catalog, update **In app** and the phase in the [review](../crossfit-benchmark-review.html), and reconcile the 302 entries. Keep compatibility separate from delivery status. A planned entry becomes “Yes” only when present in the catalog.

## Phase 1A checklist by ladder type

The report retains the official links, setup notes and per-workout status. This checklist freezes the original 196 names for comparison with the eventual import.

### `ascending` · 1

- Feeks

### `descending` · 10

- Amanda, Annie, Diane, Elizabeth, JT, Justin, Larry, Morrison, Stephen, T.U.P.

### `flexible` · 5

- Carse, J.J., Jorge, Josh, Tommy V

### `chipper` · 50

- Abbate, Andi, Andy, Angie, Arnie, Bert, Brehm, Cameron, Capoot, CHAD1000x
- Coffey, Daniel, Del, Donny, Estrada, Filthy Fifty, Fournier, Gallant, Glen, Grace
- Gunny, Heavy Grace, Hildy, Hollywood, Isabel, Jackie, Jag 28, Jason, Jerry, Karen
- Luke, Marguerita, Matt 16, Meadows, Muller, Northrup, Nunez, Nutts, Omar, Pikey
- Randy, Riley, Run 5K, Severin, Smykowski, Sprint 400 m, Tama, Terry, The Don, Yeti

### `forreps` · 130

- Adambrown, Adrian, Alexander, Badger, Barbara, Barbara Ann, Bell, Big Sexy, Blake, Bowen
- Bradley, Bradshaw, Brian, Bruck, Bulger, Bull, Candy, Coe, Collin, Dae Han
- Daniel Ray, Desforges, Dobogai, Dork, DT, Ellen, Emily, Erin, Eva, Forrest
- Garrett, Gator, Gavin, Gaza, Grettel, Griff, Hall, Hamilton, Hammer, Hansen
- Helen, Helton, Holbrook, Holleyman, Hoover, Hotshots 19, Ingrid, Jared, Jonathon Farmer, Joshie
- Josie, K27, Kelly, Kelly Brown, Kerrie, Kevin, Klepto, Kutschbach, L1 Benchmark, Lee
- Locke, Loredo, Lorenzo, Luce, Maggie, Maloney, Manion, Marco, Maupin, Maxton
- McCluskey, Michael, Miron, Monti, Moon, Mr. Joshua, Nancy, Nasty Girls, Nasty Girls V2, Ned
- Nick, Nickman, ODA 7313, Ozzy, Pat, Paul, Paul Pena, Pheezy, Pike, PK
- Ralph, René, Restrepo, RJ, Roney, Roy, Ryan, Santiago, Schmalls, Sean
- Sham, Ship, Small, Strange, Swift 1-1, T, Taylor, The Lyon, The Seven, Thompson
- Tully, Tumilson, Tyler, Wade, Walsh, War Frank, Weaver, Wes, Weston, White
- Whitt, Whitten, Willy, Wilmot, Wittman, Woehlke, Wood, Wyk, Zembiec, Zeus
