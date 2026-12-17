# CrossFit benchmark implementation plan

**Planning snapshot · 17 December 2026**  
[Open the searchable list of all 302 workouts](../crossfit-benchmark-review.html)

Start with **all 196 new direct matches**. They use five existing ladder types and need no new workout behavior. Keep the 34 candidates that depend on the measurement and timing work in a separate verification batch. No imports or app changes are part of this document.

“In app” means present in the built-in seed in this workspace. The 14 existing templates include **Fran** (`benchmark_0`) and **Cindy** (`benchmark_10`). The 12 other built-ins are outside this review. A user may have edited or removed either benchmark locally.

| Delivery | New entries | Reviewed entries covered after delivery | What makes them possible |
|---|---:|---:|---|
| Existing | — | 2 | Fran and Cindy |
| 1A | 196 | 198 | Current ladder types and score tracking |
| 1B | 34 | 232 | Confirm 33 AMRAPs and Hidalgo after the current feature lands |
| 2 | 15 | 247 | Explicit setup for loads, splits or shared clocks |
| 3 | 14 | 261 | Longer ordered sequences and repeated circuits |
| 4 | 16 | 277 | Multiple movements per interval and actual performance scores |
| 5 | 14 | 291 | Independent starts and finishes, then linked timed blocks |
| 6 | 11 | 302 | Interruptions, cumulative targets and team rules |
| **Total new** | **300** | **302** | Each entry has one delivery phase |

Counts are targets. Phase 2 delivers labeled versions with manual setup. Later improvements to those versions do not add another entry. In the report, combine **In app → No** with a phase or ladder type to see the remaining work.

## Phase 1A · Publish the entire ready collection

**Scope** — 22 FAQ Girls, 3 other Girls, 167 Hero and Tribute workouts, and 4 other tests. Keep the two existing entries. Preserve all 12 unrelated templates. A clean installation would have 210 built-ins after this batch.

| `ladderType` | New | What to verify |
|---|---:|---|
| `forreps` | 130 | Fixed amounts, number of rounds, timed rests and individual splits |
| `chipper` | 50 | Station order, repeated movement positions and one-station time trials |
| `descending` | 10 | First, last and intermediate counts, with every round positive |
| `flexible` | 5 | Independent progressions, constant targets and one-based positions |
| `ascending` | 1 | Feeks increases by two shuttles each round. Check the distance multiplier. |

### Suggested order of work

1. **Freeze the baseline once the current feature lands.** Compare the report against the merged catalog and schema. Confirm all 196 are absent. Review each official source for movement variants, equipment, loads, rest, units and scoring. Keep Pat and Wes distinct even though their prescriptions match. A shared name alone cannot identify a user's template.
2. **Prepare the catalog as data.** Keep the old 14 IDs unchanged. Give new templates explicit permanent IDs, for example `benchmark_cf_girls_amanda`, independent of array order. Keep the source URL and category alongside the catalog definition for review. Avoid changing the session model for these fields. Use the current exercise measurement types, whole meters for metric distances, and exact custom units where metric conversion would change the target. Include equipment details in exercise labels when needed.
3. **Choose a consistent load convention.** For a single published load, use the existing load field. For two published loads, show both in the movement label and let the athlete set their actual load before starting. Avoid recording an unchosen weight as lifted. This is a proposed default for the current one-load model. A selectable prescription can come later. Keep the existing Fran entry and track its omitted load as a separate review item.
4. **Review in small batches, release together.** Start with the 16 progression templates, then the 50 chippers, then the 130 fixed-round templates. Use representative checks for Amanda, Feeks, Carse, Donny, CHAD1000x, Barbara and Josie. The acceptance target stays at all 196. Move any newly discovered exception back to the report with a reason before release.
5. **Deliver to existing installs safely.** The current initializer runs once under `@benchmarks_initialized`. Appending templates alone reaches fresh installs. For upgrades, add a separate catalog revision and an immutable list of new IDs per revision. Treat existing initialized devices as already offered the original 14. Merge only the new IDs for unapplied revisions. Preserve edits, deletions from older releases, custom templates, history and paused sessions. Save and verify the merged catalog before advancing the revision. A retry must be safe after either write fails. Keep explicit Restore separate from automatic upgrades.
6. **Check the full journey.** Validate fresh install, upgrade, second launch, deletion followed by relaunch, a custom workout named Fran, an edited built-in, restore and recovery after interruption. Check details, edit/save, timer, pause/resume, completion, logbook and share on representative templates. Confirm the list stays searchable and responsive with 210 built-ins. Add category filters separately if needed.

**Release criterion** — all 196 new IDs are unique, every template passes validation, and no new ladder type, timer or scoring behavior is required. The upgrade step is a separate storage change needed for automatic delivery to existing users. A strictly data-only release would leave existing users on their old catalog until restore, which may reset their edits.

## Phase 1B · Verify the changes already in progress

The earlier review marked 37 entries as needing fixes. The current working tree changes that assessment. The Cindy strategy now yields 5/10/15 and the result helper gives 13/20/30 for two rounds plus three pull-ups. The rest screen now reads the transition duration and distinguishes the current stage from the next round. These were source and targeted calculation checks. Device behavior and older saved templates remain to be verified.

- **Cindy** is already present. Check an untouched legacy copy with old per-round fields, an edited copy and a fresh seed. Correct only provably unchanged defaults if migration is needed. Leave recorded history intact.
- **33 new AMRAPs** include Mary and 32 Heroes. Check fixed amounts, zero completed rounds, cap expiry during a round, exact boundaries, partial distances, mixed units, relaunch and matching results on all output screens.
- **Hidalgo** uses a chipper with the same run at both ends. Test both 120-second rests, skip-rest behavior and the first and last main stations. Check for duplicate or omitted splits.
- **Laura and Otis** move to Phase 2 because they also require partner or bodyweight setup. Verify their AMRAP behavior there.

If the ongoing work passes these checks, add the 34 templates as data. If a check fails, isolate the affected entries and fix the shared calculation or transition before importing them.

## Phase 2 · Offer 15 explicitly labeled versions

| Group | Workouts | First implementation | Later enhancement |
|---|---|---|---|
| Relative loads · 4 | Linda, Lyla, Otis, Owen | Show the multiplier, enter the actual load and snapshot it. Verify Otis increases each round. | Optional bodyweight entry with rounding and override |
| Partitioning · 4 | Clovis, Liam, Murph, Spehar | Offer a named fixed split or straight-through option. Murph can use 20 rounds of 5/10/15 between mile runs. | Allow independent remaining totals and arbitrary sets |
| Shared clock · 7 | Eva Strong, Horton, Laura, Martin, McCartney, Partner Weston, Ryan Comas | Label shared, individual and synchronized work. Use one device and manual handoffs. Verify Laura at the time cap. | Track individual work and role changes in Phase 6 |

**Release criterion** — the template name or instructions make the selected version clear before countdown. A shared score must not imply individual attribution. Never silently assign a bodyweight load.

## Phase 3 · Handle 14 longer sequences

1. Raise the editor limit for chippers and fixed rounds independently of the 12-day Christmas rule and EMOM limits. Test 12, 13, 14 and 37 entries. Verify reordering, deleting, repeated names and rendering on a small screen.
2. Start with Crain, Hammy and Lumberjack 20. Then validate Alec, DVB, Gage, Josh-O, Leehan, Operation Red Wings, Rich, Ryan SO, Servais, TommyG3x and TPT9000. Use the Phase 2 shared-clock convention for Josh-O.
3. Only publish expanded sequences that preserve the work order and primary score. If a repeated block is confusing or loses a required split, defer that workout to Phase 5 and retain its original catalog ID. Reuse Phase 5 blocks for shorter editing workflows later.

## Phases 4–6 · Add capabilities in independently testable increments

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
