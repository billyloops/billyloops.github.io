# Pip Makes a Friend • Billy’s Workshop V10

**Coordinate** Pip and Byte → earn a part and save a shared plan → install a new command → solve a crossing that needs both robots.

Tap a destination, then watch the selected robot hop between tiles. The pleasure is predicting where two bodies will fit, seeing your route traced out and undoing just the move that went wrong. Press F in the workshop. Use arrows for one step, Q to switch robots, Space for an action while on the board, U to undo and Escape to return. Touch players can tap portraits, tiles and the gold action. Show next move offers a hint. Toggle Twin Brain View to compare the paths.

## One visit

Allow 15–25 minutes for a first visit, a design target still to be timed with players. Start with a signal under a flowerpot. Return after any completed mission or bring both robots through the last gate to their charging docks. A second session can start with the next unlocked puzzle or a saved plan to beat.

| Mission | Decision | First clear and reinvestment |
| --- | --- | --- |
| The Little Signal | Choose the order of the two beacons and finish next to the pot. | Spend one scrap on Solar link. |
| A Helping Hand | Choose a handoff square that leaves Byte a way out. | Spend one spark on Teach a trail. |
| Follow My Wheels | Pip fits on the thin crossing. Choose a trail Byte can use too. | Spend one scrap on Lift forks. |
| Better Together | Decide when Pip must hold the switch and where to line up the beam. | Spend one spark on Roll together. |
| Welcome Home | Stage the robots at opposite controls and leave two clear routes. | Byte joins the workshop. No leftover currency. |

Power grows through lifting a beam and moving two robots with one order. Teaching a trail and transferring energy add ways to act. Early scouting becomes route teaching, then coordinated construction. Blue shows Pip, mint shows Byte, gold marks shared ground and red flags the unsafe crossing. Watch Byte’s sprout and eyes, listen for the action tones or play muted. Movement respects reduced motion.

**Economy risk.** Scrap is the ordinary mechanical part and sparks are specialized unlocks. Both are equally scarce here, two of each. Each has one prescribed use per award. The puzzle routes carry the choices. Unlocks are linear and replay gives no duplicate currency. The charging pad supplies mission energy for the handoff. No daily chores, timers or consumable retries. The return hook is improving a saved solution and seeing Byte at home. The third signal is a story tease.

## Implementation and verification

1. Define each seven-by-five board in src/friend-rules.mjs. Compute legal paths from positions, robot type, gate, switch and bridge state. Record ordered robot and target pairs. Reapply moves for undo and replay.
2. In src/friend.mjs, run selection → route → animated steps → contextual action → first clear → spend → next board. The partner follows local rules and the demonstrated trail. Gemini assisted with dialogue during development. Gameplay needs no account or network.
3. Render the Blender characters in Three.js with a separate tile overlay and Rapier beam landing. Use the illustrated board when WebGL is unavailable.
4. Store plans, unlock count, completion and mute under billyloops.friends.v10. Validate plans by replaying them. Save only the shortest completed plan per board. In-progress moves reset on leaving. With storage blocked, progress lasts only for the current page. Different origins may have separate saves.
5. Run npm test and npm run friend after building. For a reward-free five-minute playtest, stay on Follow My Wheels, practice detours, switching and undo without finishing. If players stop experimenting before five minutes, revise steering and route feedback before adding missions. Automated traversal checks legality and responsiveness to commands. Human enjoyment still needs testing.
