# Kip’s Test Track V2

Open dist/index.html directly in Chrome or Edge. The portable build embeds the assets and runs offline. The game starts on the board shown in the concept render.

## Playing

- Pull back anywhere and release. Distance sets power from 50% to 100%. Drag back to your starting point to cancel. Tap while moving to brake. Tap a point to aim, then tap the puck to fire.
- Left and right arrows rotate the aim. Shift gives finer control. Up and down change power. Space launches or brakes. M opens Pip’s memory. E opens energy tools. Escape pauses. Billy’s portrait opens the instructions.
- Collect all 16 gems across three chambers. You get five shots per chamber and can spend energy on Recall, Full path or an extra shot. Retry restores chamber entry energy.
- To try the lesson immediately, open **Pip’s memory** and choose **Try this shot**. Once Pip stops, reopen the memory and choose **Test my robot**. Select **Why this shot?** to inspect the choice. After a miss, choose **Teach a shot**. Aim almost straight up on a landscape screen (right on a phone) toward the gold target. Compare the paths, move the gem or return to the track. Tests preserve the main shot count, position and energy.
- Each successful launch saves the first gem’s displacement from that launch point. A chain counts once. Pip picks the smallest Euclidean distance between stored and requested displacements. The latest example wins ties. The test copies angle, power and brake tick. The player’s optional Robot aim tool copies angle and power while leaving braking to the player.
- The test ignores changes in the bumpers and starting point. Matching the same setup can repeat a successful shot, but does not guarantee success on a moved target. **Move the gem** tests a second position. Example paths reset on each new chamber or retry. Everything runs locally.
- Pause to enter unlimited free play. Choosing it starts a separate session and discards the current run. Only best run, wins, sound preference and the robot unlock persist locally when browser storage is available.

## Development

Use Node 22 or newer. Run `npm ci`, then `npm run build`. Open dist/index.html or serve dist on localhost. Run `npm test` for deterministic physics and solvability checks. `npm run browser` uses locally installed Chrome for end-to-end desktop and emulated touch checks. The source is isolated from the public site. No game catalog or production reporting changes are part of the prototype.

The static workshop and rails use an empty-board image derived from the approved gameplay concept. The original reference is used only behind the circular portrait through CSS. Blender models supply the animated puck, capsule rails and gem targets. Three.js renders them orthographically above the fabric. Canvas layers handle glows, shadows, guide and effects, with a basic 2D fallback when WebGL 2 is unavailable.

Open assets/Track.blend in Blender 5.2 for the editable parts. To regenerate the original file and GLB from the procedural definitions run `blender --background --factory-startup --python tools/model.py`. This replaces both model files, so keep hand edits separately. Export with Y-up conversion disabled, preserving named roots Puck, Bumper and Beacon. XY is the tabletop in board pixels and +Z points toward the camera. Run the build again after any changes.

The runtime contains Three.js under MIT and Outfit under SIL Open Font License. License notices are embedded in the HTML. The authored game assets belong to the Billy Loops project.
