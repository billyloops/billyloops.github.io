# Billy’s Workshop · Play and systems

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
