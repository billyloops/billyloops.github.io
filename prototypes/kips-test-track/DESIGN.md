# Billy’s Workshop V7 · Pip’s First Experiment

**Bank a shot → discover a rule → replace a memory or fit a tool → test the rule on a changed table.**

The core verb is **bank**. Aim along the rail to see the rebound follow the pointer. Release the shot to hear the launch and the rail contact, then watch Pip react to the result. The bank works independently of lessons in Free play. Misses, predictions and retries cost nothing.

## A 10–20 minute visit

| Time | Goal | Decision |
| --- | --- | --- |
| First 2–4 minutes | Move the gem and get Pip to reach a new height | Keep the shot that still works at the old height |
| Next 3–6 minutes | Introduce a bumper, then move it | Give Pip a second route without discarding the one needed later |
| Next 3–6 minutes | Solve two equal-height requests on opposing rails | Decide when height is insufficient and enable the rail lens |
| Last 2–4 minutes | Change the table and challenge a saved pair | Test a rule on a layout it has never seen |

A proof and its workshop upgrade form a stopping point. An unfinished case starts over next time. The time estimates are design targets. A first-time player still needs to test discovery and pacing.

## Economy and progression

| Resource | Source | Reinvestment |
| --- | --- | --- |
| Practice shots | Unlimited manual banks | Retry angles or preview the next teaching decision |
| Two memory slots | Opening pair for each case | Replace one slot with a successful demonstration. Undo restores the previous pair |
| Curiosity sparks | One each for the first proofs of cases one and two | Fit the bumper kit and the rail lens in order, one spark each |
| Blueprint part | First proof of case three | Fit the mixing bench to combine a bumper with a rail rule |
| Saved examples | A completed case keeps its first proven pair | Select a pair in free play to predict and test new setups |

Power growth is visible in the routes Pip can complete. A single remembered angle becomes an interpolated bank, then an obstacle-aware choice, then a decision using a new input. The player gains new editing tools with each proof. Speeds and target sizes stay constant. Duplicate wins give no currency. An unspent discovery can be fitted after reopening the game. There are no repeat quotas, daily timers or compulsory grinding. These are one-time equipment costs. The decisions with lasting gameplay consequences are which memory to replace and what information to give Pip.

## How the learner works

Each lesson stores gem height, rail sign and the horizontal contact point. Pip copies the nearest height, preferring B on ties. With compatible banks bracketing a new height, he interpolates the slopes. The bumper kit tests remembered paths for obstruction. With the lens active, rail filtering precedes route and height selection. Pip cannot create an example from the answer. The optional Show bank control calculates a teaching example by reflecting the gem across the requested rail. A player must launch, hit and keep the example.

The blue expectation assumes a clear route. The simulator resolves the first intersection with the bumper expanded by the puck radius and uses the contact normal to reflect the outgoing path. A second rail, wrong label, bumper contact or large height error fails the bank. The solid path and Pip’s reaction explain the outcome. In practice a player can compare a saved rule with a manual shot. No runtime text or inference service is used.

## Implementation and saves

1. `src/experiment-rules.mjs` owns shot geometry, memory selection, proofs and rewards. A proof replays each required condition using the same pair.
2. `src/experiment.mjs` handles changing one variable, predicting, shooting, teaching, testing, earning and fitting. The original setup is available as a control. A new case or exit cancels the pending animation.
3. `src/experiment-view.mjs` loads the Blender table and renders Pilot, Gate and Prism in Three.js, with a separate trajectory layer and a Canvas fallback. Pip’s face shares the V6 portrait rig.
4. `billyloops.experiment.v7` stores a bounded list of three first proofs, a count of fitted tools, a free table and the Brain View setting. Balances derive from wins minus tools fitted. On load, invalid proofs break the unlock chain. No prior save key is migrated. Browser storage can be unavailable, in which case play is session-only.
5. Run the experiment tests, then browser regressions for the other chapters. The input test simulates five minutes of independent banks without awarding progression. For the human test, offer Free play without instructions for five minutes. Observe voluntary repetition, deliberate aim changes, cancellation and whether the player can explain a miss. Revisit the aiming interaction if repetition depends on rewards.

---

# Billy’s Workshop · Play and systems

## V6 · Pip’s First Question

**Bank a shot → earn a lesson → replace A or B → watch Pip tackle the next lamp with the surviving pair.**

The primary verb is **bank**. The angle changes continuously as you pull. Tension increases with distance, the guide follows the same simulated rebound as the puck, and the cushion flashes at contact. The player can drag back to cancel. An orange trace makes a small change in aim easy to judge. A good practice shot gives Pip a new example. It never lights a race lamp by itself.

### One visit

| Approximate time | What happens | What the player decides |
| --- | --- | --- |
| First 1–3 minutes | Enter at the dock. Start with Billy’s examples, or train the two opening shots in Lessons. | What makes a bank worth keeping? |
| Next 2–5 minutes | When to help sends Pip to the middle, high and low gems. | Spend the stop on a near miss or trust Pip to reach a little farther? |
| Next 2–5 minutes | What to keep changes the order to high, low, middle. | Which of two old shots will matter after the swap? |
| Optional 5–15 minutes | Change a height, change a rail or reorder the lamps in Vega’s lab. Prove the design by playing it. | Commit a new winning relay or preserve the previous one? |

Kip’s lap is a clean stopping point. A practiced player can finish faster. The first win opens a second decision puzzle. The second opens the editor at both the relay shelf and Vega’s workbench. Return visits can replay any verified win, use a handmade starter pair or test a new design. There’s no countdown or daily reward.

### Economy and progression

| Resource | Source | Spend, replacement or reset |
| --- | --- | --- |
| Practice attempts | Free, available from Lessons and at a question | Try a pull. Keep the bank or retry. A miss and a canceled pull leave the stop intact. |
| Two lesson slots | Billy lends two shots. The player can teach their own at the bench. | A valid swap replaces one example. The new reach can cost Pip a route he needs later. |
| One pit stop | Restored at the start of each attempt | Commit a replacement at a question. An unspent stop expires with the run. Rewind restores the state at the last question. |
| Three lamp results | Earned by a bank that reaches the gem off its marked rail | A clean set powers the lap and qualifies the relay for the next unlock. Results reset on a new attempt. |
| Winning relay | Finish a built-in course or explicitly keep a solved remix | One replay per course. A new saved solution replaces the previous replay in that slot. |

Power growth comes from extending Pip’s actual reach with a new demonstration. The cost is losing a different trajectory. New options come from teaching the opening pair, reversing the order, replaying counterfactual paths and designing a puzzle. A new design has to require a stop with Billy’s lessons and have a guided solution. The lamp order and required rail provide the challenge. Speeds, target size and launch physics stay constant.

**Treadmill check.** Unlimited practice never creates leftover currency. Winning the same puzzle again yields a replay, with no repeat payout. An unused stop never stacks. Requiring a successful test to save a remix is the only gate after unlocking the editor. A stored remix is safe while you experiment.

### What Pip actually learns

The table uses the same 120 Hz simulation and predictors as earlier lessons. The player’s examples store height, angle and power. Opposite rails lead to nearest-height copying, with B winning an exact tie. The short dashed divider shows the midpoint. On the same rail, inverse-distance weights blend the two launch inputs. The percentages show how much each lesson contributed. Pip receives the gem height. The practice guide and scorer see the required rail, which is deliberately excluded from prediction.

Pip asks only while the stop remains, every earlier lamp is lit and the target lies outside the two teaching heights. A small gap can be safe. The bigger one may need help. The head tilts, the visor changes and the question appears in text. During a pull Pip looks at the aim. The lower jewel and the stop label change together. On landing, light, text, a short servo effect and Pip’s expression distinguish a hit, a wrong rail and a miss. The board shows the scored trajectory. In the inspector an orange path recomputes the same target with the original pair. A replay always uses the pair that was active for that lamp.

### Puzzle evidence and solutions

Coordinates increase down the screen. The opening banks are A at 278, 19° up, and B at 503, 28° down. The first gem at 548 needs the bottom rail. It sits 45 units beyond B. The low gem at 683 sits 180 units beyond B and needs the top rail. A suggested practice gem is the nearest unused training height. The two practice banks in the first course are 613 at 22° down and 728 at 34° up.

- **When to help** — Trust Pip at the first question. A handles the high gem. At the low gem, teach a top bank and replace either lesson.
- **What to keep** — After the high gem, teach the low top bank and replace A. B still provides the final bottom bank. Discarding B can hit the final gem on the wrong rail.
- **Vega’s starter** — Trust the middle shot. At the low gem, replace B. The final high shot can now blend two top banks.

All 80 ordered guided pairs at distinct teaching heights fail a static attempt on each built-in relay. Heights sorted from high to low need top, bottom, top. A fixed pair can change rails at most once. A well-timed swap with the intended slot cleared 432 variations across the two orders. Each of three demonstrations varied independently by −1°, 0° or +1° at 95% or 100% power. Spending the stop early failed all 432 early variants tested. These checks measure the mechanics. They tell us nothing about how many new players will discover the tactic unaided.

### Implementation map

1. **Simulation.** The shot model in `trick.mjs` and grading in `solo-rules.mjs` stay shared. `relay-rules.mjs` separates questions, practice validation, launch, landing and undo. It never applies a new pair retroactively.
2. **State.** The local key `billyloops.relay.v6` contains a schema version, active course, three run slots, three winning archives, two optional handmade lessons and an editable layout. Each run stores three `{y, wall}` targets, two `{y, a, power}` opening shots, a landed count, a pending launch flag and at most one `{beforeLamp, slot, demo}` swap. The lamp count, question history and stop availability are derived. No timestamps, shortcuts or stored scores grant wins.
3. **Flow.** Choose a relay → question or automatic shot → optional practice → accepted swap or pass → persist launch → animate → land → score → repeat or inspect. A reload during a pending launch replays that launch. Rewind returns to the previous actual choice, including after a forced later miss. A winning replay uses a temporary run and leaves the draft intact.
4. **Editor.** Ten heights and two rails give 8,000 ordered input triples before filtering. An independent search agrees with the live validator on all 8,000. Exactly 1,447 have distinct heights, need intervention and have a legal solution with the suggested shot at an eligible question. V5’s fixed-pair course validator stays separate.
5. **Presentation.** `relay-screen.mjs`, `relay-display.mjs` and `relay-panels.mjs` drive the interaction. `solo-board.mjs` supplies mouse, touch and keyboard aiming, 3D flight, cancellation and scrubbing. The Blender question pin, visor strokes and lamp live in `assets/Workshop.blend`. The room and `relay-portrait.mjs` pose them in Three.js. Gemini through the included Google AI Ultra plan contributed short character lines and a mobile clarity review. The game runs locally without calls to a model.
6. **Regression.** Run `npm test` and `npm run relay` to check the archive rules, the interaction sequence, responsive controls, blocked storage, non-WebGL rendering and keyboard operation. `npm run browser` also checks the previous games.

### Human playtest still to run

Start in **Lessons → Free practice**. Allow five minutes with no saves or lamp awards. Watch whether a new player repeats a bank voluntarily, changes the rebound deliberately and discovers how to cancel. If aiming feels arbitrary, adjust pull response or rail cues first. Next, ask the player when they would spend the stop. After the order changes, ask which lesson matters later. The target is four of five new players clearing the return run and explaining the role of B without hints. If they always coach at the first question, revisit the wording and the distance cues. No human playtest result is claimed.

## V5 · Pip’s First Solo Run

**Bank a puck → earn a shot worth keeping → put that example into A or B → let Pip try three new gems, then correct one lesson or take on a rail rule.**

The primary verb is **bank**. Pulling back sets an angle and tension. The moment of release, the impact ring and the line coming off the cushion let you judge your touch immediately. A deliberate miss can be interesting when it tells you how a small adjustment would change the rebound.

### One visit

| Time budget | Player goal | Decision that changes the next attempt |
| --- | --- | --- |
| First 1–3 minutes | Enter from the workshop. Make two banks at different heights. | Keep or retry each one. Pick the same rail for blending, or split the rails for a nearest-example choice. |
| Next 2–5 minutes | Pick a suspect lamp for slow motion, or call a clean run. Watch Pip shoot alone. | Inspect a result. Decide whether to cover a more distant gem or change the route. Replace just one example. Undo is available before retesting. |
| Next 2–7 minutes | Power all three lamps, watch Kip’s lap and enter Follow the rails. | Keep the pair that won or adapt it. The route is now part of the goal. |
| Optional 5–15 minutes | Visit Vega. Move gems, mark rails, prove a solution and save a remix. | Protect the old win or commit a new course. Return later through the dock to inspect the solution. |

A visit can finish at the lap, after the second course or with a saved design. These are target times. An experienced player can finish faster. There is no timer or minimum play requirement.

### Economy, power and unlocks

| Resource or state | Source | Use and limit |
| --- | --- | --- |
| Practice shots | Every launch is free. | Try a different bank or repeat one. Attempts never accumulate as money. |
| Demonstrations | A successful one-bank launch offered to the player. | Reject it, keep it, or replace one of two scarce slots. Two different practice heights are required. A miss cannot erase a kept shot. |
| Focus | One choice before a run. | Spend it watching one lamp in slow motion or predict all clear. A correct prediction gets a reaction and carries no currency. |
| Lamps | Three independently graded results per run. | Power the racer together. A retest recomputes all three. Partial results cannot be stockpiled. |
| Saved remix | One proven design in Vega’s lab. | Replay or revise it. A new draft can replace the saved design only after three hits and an explicit save. |

**Power** grows through coverage. A single example teaches a bank. Two on one rail let Pip mix angles and power for intermediate heights. Two on different rails let him choose a route, at the cost of blending. The dependence on the examples is the point. No multiplier makes a poor example work.

**Options** expand from free choice of rail to a route challenge and finally to creating courses. The first win opens Follow the rails, the second opens Vega and the dock lets the player return to a winning run. The original trick trophy, four station lights and Kip’s other resources remain independent.

**Treadmill and dead-resource checks** — No entry cost, fuel, XP, paid skip, loss of unlocks or repeated payout. A prediction changes the view, never the grade. If a pair already works, the player advances immediately. To avoid players training on a layout they cannot solve, the editor requires distinct heights and at least one solution using guided banks. This limits some advanced free-aim layouts. It does not choose lessons for the player.

### How the learning is visible

Billy reads the outcome. Pip watches the pull, reacts to the launch and celebrates success. A and B markers sit at the example heights. The influence bars explain a blend or the nearest choice. The result distinguishes a miss, a hit off the wrong rail and a lit lamp. The replay slider compares a replacement with its previous path. The three lenses on Kip’s track light in order before his car moves.

Pip uses local example-based learning. For a new gem, each of the two same-rail shots gets a weight proportional to the inverse of its vertical distance. Opposite rails cannot be blended. Pip copies the nearer example and B wins a tie. The required rail is only used to grade the simulated shot. The hint system and editor validation are separate from the predictor. A player’s examples never leave the device during play.

### A repeatable coaching experiment

Use full power. A minus sign denotes an upward shot. These are reproducible examples, and other pairs can work.

| A | B | Course | What changes |
| --- | --- | --- | --- |
| High −19° | Middle −28° | Light the loop | The third gem sits below both examples. Two lamps light. |
| High −19° | Low −34° | Light the loop | Only B changes. Pip now uses 10% A and 90% B on lamp 3. All three light. |
| High −19° | Low −34° | Follow the rails | Same inputs, same shot. The third gem now requires the bottom rail. |
| High −19° | Low +19° | Follow the rails | Pip reaches the right side of lamp 3 but loses the middle gem. |
| Upper middle −22° | Low +19° | Follow the rails | The closer top example reaches the first two. The lower example handles the third. |

### Implementation and verification

1. **Simulation** — `src/trick.mjs` supplies the 120 Hz launch, contact and prediction functions. `src/solo-rules.mjs` validates each kept `{y, a, power}`, runs predictions and grades `{y, wall}` targets. A required wall is −1 for top, 1 for bottom and 0 for either.
2. **Session** — `src/solo-screen.mjs`, `src/solo-board.mjs` and `src/solo-cards.mjs` connect plan → aim → trial → offer → plan → running → review. Inspect opens a replay. Edit opens a draft. Leaving a run early grants no lamps or unlocks.
3. **Persistence** — The key `billyloops.solo.v5` holds `{version, current, rounds, wins}`. A round stores targets, pair, before, call, finished and swap. A winning record stores targets and pair. On load, the game replays the banks, recomputes the lamps and verifies the unlock chain. Frames and reported scores never grant a win.
4. **Workshop** — Blender exports LampRail, three LampSocket objects and three SoloLamp lenses in Workshop.glb. `src/victory.mjs` drives the race from one clock. `src/room.mjs` updates the camera, lenses, racer and Pip. The fallback and reduced-motion paths preserve the result and navigation.
5. **Course checks** — The editor offers 28 heights distinct from the five teaching heights. Tests simulate all 80 ordered pairs of guided demonstrations. They verify 72,792 playable height and rail combinations out of 88,452 with distinct heights, before counting the six possible lamp orders. A search over all 5,823,360 combinations of accepted layouts and guided starting pairs found a path to a solution within two one-slot changes, with a retest between them. For Light the loop, at most one change is needed. This is a bound on the shortest solution. A player can experiment as long as they like.
6. **Five-minute feel check** — In Solo, choose **Shoot again** after each success instead of keeping it. Alternate rails, repeat one bank at different powers, deliberately cancel a pull and aim without a guide. Observe whether a new player voluntarily retries and can explain the last miss. If the rebound feels arbitrary, revise input feedback before adding a course. Automated tests cover mechanics. A human playtest is still needed to judge the feel.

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
