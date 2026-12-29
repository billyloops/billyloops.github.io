# Billy’s Workshop · Play and systems

## V4 · Pip’s First Big Trick

**Pull and release a bank shot → earn a successful demonstration → let Pip reuse it → move the gem and teach a correction.**

The player controls angle and power before release. Dots, a rear chevron, power ticks and Pip’s eyes respond while dragging. Pull back to the press point to cancel. A successful bank lights up the impact point, sends a bright trail across the table and triggers a short servo chirp. A miss keeps the earlier orange trace visible. The gold button always offers the next action.

| Beat | Choice | What changes |
| --- | --- | --- |
| First bank | Go over or under the bumper. Aim by feel or ask Billy for a guide. | The first bank determines which way the gem moves. A failed shot earns nothing and costs nothing. |
| Move the gem | Adjust the old angle, change sides or use a guide. | A second launch teaches a different response. The original example stays in memory. |
| Final test | Predict what will happen, then run Pip. Compare or demonstrate again if needed. | The position sits between the two lessons. Pip blends similar routes or copies the closer one. A successful test unlocks the trophy and Vega template. |
| Return | Move the gem up or down, test new positions, or start over. | The player can replace one extra practice example after a miss. The original trophy remains reproducible. |

The target is a five-minute first mission inside a 5–15 minute visit. A practiced player or someone using hints can finish faster. No minimum time, streak, daily expiry or grinding gate applies. The meaningful power gain is the range of gem positions Pip can reach with the player’s examples. New options include comparing paths, watching the trophy projector, testing freely and editing the final table. Practice successes outside the originally trained range are useful even after completion.

### Mission data and build order

1. **Inputs and physics.** src/trick.mjs passes a pair of angle in radians and integer launch power to the existing src/sim.mjs at 120 Hz. Both the demonstration and test must touch exactly one long edge, avoid the central bumper and reach the gem. The optional player guide calculates a reflected aim. Predictions never read the guide or simulate candidate shots.
2. **Memory.** A demonstration holds only `{ a, power, y }`. The pad, blocker and gem x coordinate are fixed. Select the nearest two stored heights, newest first on ties. Copy an exact match or an opposite-wall nearest shot. Otherwise mix the two same-wall launches with normalized inverse-distance weights. This can miss. Display rounded contributions alongside numbered physical marks.
3. **Session.** src/mission.mjs advances through intro, attempt, aim, player flight, ready, robot flight and comparison. A win advances one lesson. The third win opens free testing. src/trick-view.mjs draws the same sampled positions that determined the outcome. Comparison normalizes the two clips to their respective durations. Keyboard, touch and mouse use these same transitions.
4. **Persistence.** `billyloops.first-trick.v4` stores a draft with index and demos, a medal with two or three verified demonstrations, and one optional practice example. Re-simulate every saved example and the final action at load. A bad draft does not invalidate a valid medal. A successful retraining replaces the old medal and retires the extra practice example. The older track and workshop keys remain independent.
5. **Room and payoff.** tools/workshop.py supplies the new head bearing, ears, LED shapes, and trophy. src/hop.mjs samples two parabolic jumps and a spring without deforming the hard shell. src/projector.mjs builds a miniature track in Three.js from the exact winning trajectory. The same final layout becomes a Vega template. The camera moves toward the selected toy. Reduced motion skips travel and the hop.

### Balance checks

Practice launches are free and never accumulate. The two required memories have different targets, and the practice slot trades breadth for a new correction. The star is a persistent interactive unlock, with no duplicate payout. A player can repeatedly choose hints and finish with little experimentation. Watch whether first-time players can explain a miss and then hit a new bank without a hint. Avoid adding a shot currency or time grind to compensate for fast completion.

## Core loop

**Pull and release** Pip into a bank shot → collect gems and teach a launch → spend the energy or reuse the example → take on a changed target or a new arrangement of bumpers.

Pulling is the primary verb. The aiming dots, rear chevron, power indicator and Pip’s narrowed eyes react before release. Moving back to the press point cancels a pull. The player can enjoy shaping a bank, watching the rebound and catching Pip with a brake even with no scoring.

## A visit to the workshop

A visit targets 5–20 minutes. The time is a design target. Try these three beats in any order.

1. Start on a station that invites you in. Kip’s orange loop leads to the first chamber. Drag back to clear a gem, then use Pip’s memory to see what he copied.
2. Pick another way to test the same skill. In Vega’s lab, move a bumper and launch again. In Lumi’s puzzles, plan a single chain. At Kaia’s bench, use the remembered displacements to predict Pip’s choice.
3. Return to the dock to see the lights you earned. Stop after any station or take on Billy’s bonus after earning all four.

## What carries forward

Each solved puzzle is a new template for Vega. Robot aim gives a future choice between manually lining up a shot and asking Pip to suggest one based on that chamber’s examples. The workbench layout survives browser restarts when storage is available. Earned lights reveal a final puzzle. The player can return to refine a design, try a new bank or beat the saved shot record.

## Economy

| Resource | Source | Use and lifetime |
| --- | --- | --- |
| Energy, common | 3 at run start and 1 per collected gem, up to 5 | Robot aim costs 1, Recall 2, Full path 3, and an extra shot 4. Unspent energy carries to the next chamber. |
| Shots, scarce | 5 at each chamber entrance, or buy one with energy | Each live launch spends one. Retries restore entry conditions. Free play and teaching tests are unmetered. |
| Examples, temporary | The first gem hit by a successful launch | Used for predictions, corrections, aiming and reviewing. Reset by a retry or new chamber. |
| Station lights, one per station | Clear a chamber, change and successfully test a layout, solve a puzzle, finish three correct predictions | Permanent access flags. The set of four opens Billy’s bonus. |
| Puzzle layouts | Clear any of the four one-shot layouts | Each becomes an editable template. Choosing one replaces the working layout and adds its predecessor to Undo. |

Gems are objectives that convert immediately into energy on the live track. They have no inventory. Test results, best runs and clear counts are records. They are never priced as currencies. There is no repeat payout for a light, no daily streak and no cost to revisit a station.

## Progression and decisions

| Stage | New decision | Change in challenge |
| --- | --- | --- |
| First visit | Direct hit or spend the first pull setting up a bank | Learn direction, distance, braking and how a shot becomes an example. |
| Practice | Recall a good launch point, buy a guide, save for an extra shot or ask Pip | Finite energy gives a little more reach. New tools change actions. A shifted target tests how well an example transfers. |
| Mastery | Remix a solved layout or design a chain from scratch | Extra bumpers change which paths are open. Kaia moves the starting pad. Billy’s bonus asks for a five-gem chain. |

A bad shot still informs the next decision. Mid-flight braking changes the next start. A corrected demonstration can change the bot’s next prediction. For a new design, a rejected placement reverts immediately. No repeat purchases are required to see the next station.

**Risks to watch.** Energy over the cap has no value. The cap is visible and the next chamber carries up to five, so observe whether players notice the tools in time. A successful Vega test needs only one gem. Designers can deliberately create layouts where collecting all gems is impossible. The game makes no solvability claim for custom layouts. Built-in puzzles are simulated in tests. A hint after a miss can align a winning shot and should remain optional.

## Implementation map

| Step | Data and owner |
| --- | --- |
| 1. Set up the room | Blender collection roots hold a station ID. The reference camera, unlit projected furniture, individual toy parts and ray picking live in tools/workshop.py, src/room.mjs and src/circuit.mjs. |
| 2. Start a visit | src/workshop.mjs loads progress, selects a station from its 3D mesh or matching DOM button, and suspends other scenes. A return resumes the room. |
| 3. Simulate a launch | src/sim.mjs advances at 120 Hz with two collision substeps. A layout has a start pair, gem pairs and bumper triples of x, y and angle. src/paint.mjs and src/view.mjs share the same state across the track, puzzles and editor. |
| 4. Teach and predict | src/memory.mjs records x, y, dx, dy, angle, power and optional brake tick. src/bench.mjs uses the same nearest-example selection. The answer is chosen before simulating its result. |
| 5. Test or change a layout | src/tables.mjs switches between editing, aiming, flight and results. src/workshop-rules.mjs checks boundaries and segment distances before committing edits. |
| 6. Save and unlock | billyloops.workshop.v3 stores four booleans under lights, four puzzle flags under cleared and one layout. billyloops.kips-track.v1 retains the track profile. Missing or malformed layouts restore the starter table. Only the current tab holds a live run, history and undo stack. |

## Five-minute playtest without rewards

Choose Kip, Pause, then Free play. Spend one minute landing direct hits at different power levels, two minutes banking off the edge and bumpers, one minute stopping on a chosen patch, then one minute trying to repeat a shot. Watch for unintentional releases, confusing bounce predictions and whether the player wants another pull without being offered a reward. If they stop because aiming or banking feels arbitrary, tune the control response and feedback before adding more levels. Automated checks cover input, geometry and outcomes. The fun test still requires a player.
