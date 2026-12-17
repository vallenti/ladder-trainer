# CrossFit benchmark implementation plan

**Catalog revision 3**
[Open the searchable list of all 302 workouts](../crossfit-benchmark-review.html)

**Phases 1A, 1B and 3 are implemented.** The app includes 246 of the 302 reviewed workouts. A clean installation includes 258 built-ins in total. Phase 2 and Phases 4–6 cover the remaining 56.

“In app” means present in the built-in seed in this workspace. The 14 existing templates include **Fran** (`benchmark_0`) and **Cindy** (`benchmark_10`). The 12 other built-ins are outside this review. A user may have edited or removed either benchmark locally.

| Delivery | New entries | Reviewed entries covered after delivery | What makes them possible |
|---|---:|---:|---|
| Existing | — | 2 | Fran and Cindy |
| 1A · implemented | 196 | 198 | Current ladder types and score tracking |
| 1B · implemented | 34 | 232 | 33 AMRAPs and Hidalgo with transition rests |
| 2 | 15 | 247 | Explicit setup for loads, splits or shared clocks |
| 3 · implemented | 14 | 261 | Longer ordered sequences and repeated circuits |
| 4 | 16 | 277 | Multiple movements per interval and actual performance scores |
| 5 | 14 | 291 | Independent starts and finishes, then linked timed blocks |
| 6 | 11 | 302 | Interruptions, cumulative targets and team rules |
| **Total new** | **300** | **302** | Each entry has one delivery phase |

Cumulative counts in the table follow the original phase order. Phase 3 was delivered before Phase 2. Phase 2 delivers labeled versions with manual setup. Later improvements to those versions do not add another entry. In the report, combine **In app → No** with a phase or ladder type to see the remaining work.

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
- Metric targets store whole meters. Imperial distances use exact custom units. Paired Rx loads and heights appear in the movement labels, with women’s values first. Enter the actual weight for tracking. Justin, Miron, Ned, Sham and Zeus also have bodyweight instructions in the official details. These templates leave relative loads for the athlete to enter.
- Automated checks cover fresh installs, upgrades, deletion, edited and custom templates, restore, failed writes, retries, every added template’s progression and totals, and the report’s correspondence with the catalog. Physical device verification remains open.

## Phase 1B · 34 additional templates

- **Cindy** already existed. Its 5/10/15 targets remain intact. Older templates that saved per-round amounts use those values when the AMRAP target is absent.
- **Mary and 32 Heroes** use the current fixed-amount AMRAP strategy. Screen tests exercise cap expiry with zero or two rounds complete. The Barraza test covers pause, restore, partial distance and history reload.
- **Hidalgo** uses two mile-based runs around five stations. A screen test skips the first 120-second rest and runs the second to expiry, then checks the seven recorded segments.
- **Laura and Otis** stay in Phase 2 due to their partner and bodyweight setup.

## Phase 2 · Offer 15 explicitly labeled versions

| Group | Workouts | First implementation | Later enhancement |
|---|---|---|---|
| Relative loads · 4 | Linda, Lyla, Otis, Owen | Show the multiplier, enter the actual load and snapshot it. Verify Otis increases each round. | Optional bodyweight entry with rounding and override |
| Partitioning · 4 | Clovis, Liam, Murph, Spehar | Offer a named fixed split or straight-through option. Murph can use 20 rounds of 5/10/15 between mile runs. | Allow independent remaining totals and arbitrary sets |
| Shared clock · 7 | Eva Strong, Horton, Laura, Martin, McCartney, Partner Weston, Ryan Comas | Label shared, individual and synchronized work. Use one device and manual handoffs. Verify Laura at the time cap. | Track individual work and role changes in Phase 6 |

**Release criterion** — the template name or instructions make the selected version clear before countdown. A shared score must not imply individual attribution. Never silently assign a bodyweight load.

## Phase 3 · Handle 14 longer sequences

- Chipper and For Reps support up to 40 entries. The editor can move or delete an entry and renumber the remaining sequence. The 12-day Christmas ladder and 12-interval EMOM keep their existing limits.
- Crain uses two fixed rounds with 14 exercises each. Alec, DVB, Gage, Hammy, Josh-O, Leehan, Lumberjack 20, Operation Red Wings, Rich, Ryan SO, Servais, TommyG3x and TPT9000 use ordered chippers. The expanded sequences record one elapsed time.
- Josh-O uses a shared timer. Partners run together and split the other work manually.
- Long chippers show the current station and preview the next during the workout. The details screen lists the full numbered sequence.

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
