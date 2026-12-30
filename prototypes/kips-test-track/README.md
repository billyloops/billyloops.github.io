# Billy’s Workshop V10 · Pip Makes a Friend

## Audio

Tap Play music in the workshop or interact with a station to unlock browser audio. Music follows the workshop and fades out during games and the victory lap. The music toggle persists independently under the master Sound control in Pip’s dock. The backyard and friendship puzzles also have local mute switches. No network connection is required.

- The menu uses Two Little Inventors, an instrumental generated in Gemini Music with Google Ultra. An 80-second stereo edit at 96 BPM wraps 32 bars using a 380 ms crossfade. The MP3 is embedded in the offline and site builds. There are no runtime model requests. The previous score is preserved in assets/menu-score.json. Run `node tools/menu-music.mjs` with FFmpeg available to render it separately to assets/legacy-workshop-menu.mp3.
- src/audio.mjs synthesizes contact, movement, motor, water and reward sounds locally. A shared compressor protects against stacked peaks.
- After building, run `node test/audio.mjs` for Chrome touch unlock, mute, engine activity, preference, visibility and transition checks. To check the site build, set GAME to the published game HTML file path. Run `node publish-v10.mjs` from this folder to update the public files in the site checkout.


Choose the gold button or press F. Tap a square or use the arrow keys. Read [FRIENDSHIP.md](FRIENDSHIP.md) for the five missions, controls, economy and save behavior.

Run `npm ci`, `npm run build`, `npm test`, then `npm run friend` with local Chrome. Open dist/index.html. To regenerate Byte in a clean copy use `blender --background --factory-startup --python-exit-code 1 --python tools/byte.py`. This replaces assets/Byte.blend and assets/Byte.glb.

# Billy’s Workshop V9 · Pip’s First Adventure

Select the adventure button or press Y. Hold W or push the stick forward, then collect with E. See [ADVENTURE.md](ADVENTURE.md) for controls, economy, route memory, accessibility and validation.

Run `npm ci`, `npm run build`, `npm test`, then `npm run yard` with local Chrome. Open dist/index.html. Generate the garden assets in a clean copy with `blender --background --factory-startup --python-exit-code 1 --python tools/backyard.py`. This rewrites assets/Backyard.blend and assets/Backyard.glb. The yard reuses the rover from the previous chapter.

## Billy’s Workshop V8 · Pip’s First Invention

Open dist/index.html or Billys-Workshop-V8.html. Select the gold button or press **I**. Fit the magnet, choose Test drive, then press Space while the dot is green. Drag on the model to rotate. Keys 1–6 fit or remove parts. Escape returns to the workshop. Free build loans all six parts. Choose it again to change course.

Run `npm ci`, `npm run build`, `npm test`, then `npm run invention` or `npm run browser` with Chrome. Rapier 3D (Apache 2.0) is bundled locally. WebAssembly is required. The Blender source is assets/Invention.blend. Regenerate it and the GLB with `blender --background --factory-startup --python-exit-code 1 --python tools/invention.py` in a clean working copy. The generator replaces those assets.

Read [INVENTION.md](INVENTION.md) for progression, saves, playtesting and design decisions. The following notes describe the earlier chapters, still accessible from the workshop.

## Billy’s Workshop V7

Open **Billys-Workshop-V7.html** or the copy in **dist/index.html** on a desktop browser. Pick **Pip’s First Experiment** or press **E**. All game logic, scenes and typefaces are embedded. There is no network requirement or cloud model during play.

## Quick start

1. Choose **Test original** to check a working bank, then change the gem, bumper or rail. Each change has a drag interaction and a button.
2. Guess the outcome. Blue dashes show what Pip expects, green or orange shows what actually happened. Turn Brain View off to make the prediction yourself.
3. Choose **Teach a bank**. Drag along a rail and release to launch. A tap sets the aim. Use **Show bank** for an example, then **Launch**. Arrow keys adjust aim and rail, Shift gives fine control, Space launches from the board and Escape cancels a drag or returns to the workshop.
4. Replace one remembered bank, then test the pair under more than one condition. After a failure, undo the lesson or teach another. Equip the tool you earn to open the next case.
5. In **Free play**, move the gem and try your own banks. Earning tools adds a bumper, rail rules and combined layouts. **Try my saved lessons** lets Pip try a previously proved pair on your design. A blocked bank can be intentional.
6. **Cases** returns from free play. A saved investigation can be replayed with **Use saved lessons**. A reload keeps completed discoveries, spending, free layouts and Brain View in the same browser when storage is available. It resets an unfinished case. The earlier chapters remain available with Q, S and T.

## Rebuilding the experiment

Work outside the published site tree. Run `npm ci`, `npm run build`, `npm test` and `npm run experiment`. The last command uses local Chrome. Run `npm run browser` for all chapters. The source ZIP also contains a built copy.

The new table is authored in `assets/Experiment.blend`. Run `blender -b --factory-startup --python-exit-code 1 --python tools/experiment.py` to regenerate it and its GLB from source, then rebuild the HTML. Regeneration replaces edits to the generated scene. For manual changes, export an updated GLB from Blender with Y up. Retain the Prism, Gate and Pilot pivots. The workshop and expressive Pip scene remain in `assets/Workshop.blend`.

## Earlier chapters

# Billy’s Workshop V6

Open **Billys-Workshop-V6.html** in Chrome or Edge, or open **dist/index.html** in the source bundle. Both contain the same self-contained game. It works offline. There is no sign-in or service key.

## Pip’s First Question

Choose the gold **Pip’s First Question** button or press **Q**. The blue question pin on the dock opens the same game in the 3D workshop.

1. **Read the table.** The three cards show the lamp order, height and required rail. A and B are the two shots Billy lent Pip. Their marks line up with the original teaching heights.
2. **Choose when to help.** A gem beyond the two marks makes Pip ask. He can still reach some of those gems. **Let Pip try** keeps your one stop. **Coach Pip** opens a separate practice gem.
3. **Bank the practice shot.** Pull down and left for a top bank or up and left for a bottom bank. Pull farther for power. Release to launch or drag back to your starting point to cancel. You can also tap to aim or choose **Show bank**, then **Launch**. Repeating a missed shot leaves an orange trace to compare.
4. **Choose what to keep.** Replacing A or B spends the only stop. The earlier lamps stay lit. Canceling, missing or retrying costs nothing. Pip still has to shoot the actual race gem.
5. **Compare.** After the relay, select any lamp. Slide through the shot or press **Replay**. The orange dashed path shows what the opening pair would have done. **Undo choice** restores the two shots, stop and lamps at the previous question.
6. **Keep playing.** A perfect relay powers Kip’s victory lap. **What to keep** reorders the same gems. Win that relay to unlock **Vega’s relay lab**. Choose heights, rails and order. Test a layout, light every lamp and choose **Save relay** to replace your saved remix.

**Lessons** lets you teach both opening shots yourself, try Billy’s pair again or start free practice. Select **Next bank** to alternate rails without scoring. **Relays** resumes attempts and can replay each saved win. Press **D** in the workshop to open Pip’s dock.

**Keyboard** — Tab through the controls and use Enter to choose. On the practice table, left or right adjusts angle, Shift makes finer changes, up or down sets power and Space launches. Esc cancels a pull, closes a panel or goes back. The **?** menu has instructions and the sound switch. The game supports reduced motion. Its Canvas fallback also works without WebGL.

**Saves** — Use the same browser and file location. The game records each committed launch, then awards a lamp after it lands. Reopening an unfinished shot plays it again. Practice attempts that you haven’t kept are temporary. The dock stores a separate replay of each win. If storage is blocked, the game says **This visit only**.

## Pip’s First Solo Run

Kip needs three lamps to power the racer. Teach Pip **two** one-bounce shots and see how he handles **three** new gem positions.

1. Press **S** or choose the blue **Pip’s First Solo Run** button in the workshop. Choose **Teach Pip**.
2. Drag down and left, then release to bank off the top rail. Pull farther for more power. To cancel, drag back to the starting point. You can also tap to aim, then select **Launch**. **Show a bank** lines up a shot, and **Other rail** switches sides.
3. Choose **Keep A** after a successful shot. Try a different height for B. A miss costs nothing, and you decide whether to keep each success.
4. Pick a lamp to watch in slow motion, or choose **All clear** if you think Pip has it. Select **Run Pip**. You can pause the run. Pip gets one try at each lamp.
5. Tap a result to inspect the path. The percentages show how much each lesson influenced the shot. A dashed orange line marks the previous miss after a correction. Change one lesson, then run again. **Undo swap** restores the pair before the retest.
6. Light all three to see **Kip’s victory lap**. **Follow the rails** then asks Pip to use specific rails. A shot that reaches the gem from the wrong side leaves the lamp dark.
7. Clear both courses to unlock **Vega’s editor**. Drag the gems or use the sliders and pick a rail for each. Vega checks for a solution using the guided controls. You still need to teach Pip and light all three lamps before **Save course** can replace your saved remix.

**Stuck on the first course?** Try **High** and **Low**. On each one, use **Show a bank** and check that the shot aims up. Then launch and keep it. For a useful comparison, start with High and Middle, predict that lamp 3 will be hard, then change just Middle to Low.

**Keyboard** — Use Tab and Enter to operate buttons. While aiming, Left and Right turn, Shift makes small adjustments, Up and Down change power and Space launches. Escape backs out or cancels a drag. M opens Courses. D opens the dock from the room. Follow **Courses → Replay saved run** to see a winning pair again.

**Saving** — The game stores confirmed lessons, a draft per course and each winning pair in this browser. Keep the same page address or file path and browser profile. A different file or profile can have its own save. If saving is blocked, the game says **This visit only**. **Start fresh** clears practice on the selected course and keeps completed runs. Solo saves are separate from the older trophy and the four station lights.

**Rendering and sound** — The Three.js room uses the illustrated camera view. When WebGL is unavailable, the workshop uses a still backdrop with working buttons and the table switches to Canvas 2D. Reduced motion skips the animated victory lap. Sound is optional. Tap Pip on the dock to find the sound control.

## Pip’s First Big Trick

1. Choose the blue **Pip’s First Big Trick** button beside the solo run or press **T**. Select **Watch Pip**. With no examples, Pip aims at the gem and hits the bumper.
2. Drag back anywhere on the felt and release. Pulling down and left launches up and right. Bounce off the top or bottom edge once to reach the gem. You can also tap to aim and choose **Launch**. **Show a bank** lines up one possible shot. **Other edge** switches sides. You still launch the shot.
3. Let Pip copy your bank. **Compare** shows his earlier attempt in dashed orange and his new path in cyan. Move the slider to inspect the paths at the same fraction of their journeys.
4. Move the gem. Let him try the first bank again and teach a correction. For the final test, watch him use your examples to reach a position you have never shown him. The two numbers on the table mark the earlier gem positions.
5. Return to the dock. Hover over the star or reach it with Tab to see the projector. Tap it for a full replay. Open **Pip’s First Big Trick** to move the gem yourself. If Pip misses, **Teach Pip** lets you save a practice correction. The next successful practice correction replaces that extra shot. His original trophy replay stays intact.

**Trick book** or **M** opens the saved examples and their replays. **Teach again** starts another attempt. The last complete trick stays on the dock until the new final test succeeds. Completing a mission unlocks its final table in **Vega → Designs**. The four original station lights are separate.

Keyboard controls in the mission use Left and Right to aim, Shift for smaller adjustments, Up and Down for power, and Space for the main action. Use Tab to focus other controls and arrow keys on the sliders. Escape exits comparison or returns to the workshop. Tap Pip in the workshop to switch sound off or on.

## Other stations

Tap Pip in the center to see the four goals, mute the game or open a station. Drag him sideways to turn him on the dock. His back has one light per station. You can also tap Billy’s sign for the guide.

| Station | How to get a light | What to try next |
| --- | --- | --- |
| Kip’s Test Track | Clear one chamber | Open Pip’s memory to test a shot. Beat all three chambers in fewer shots. |
| Vega’s Design Lab | Change the layout, then collect a gem on a test shot | Move a bumper and use it to chain two gems. |
| Lumi’s Puzzles | Collect every gem in a puzzle with one launch | Open Designs in Vega’s lab to remix that puzzle. |
| Kaia’s Test Bench | Correctly predict Pip’s choice in three tests | Bring two successful launches from Kip’s current chamber and choose **Use my shots**. |

Four lights open **Billy’s bonus** at the dock. Its five-gem layout also becomes available in Vega’s lab when you solve it. Each light stays earned. You can play the stations in any order.

## Controls

- In the room, click the furniture or a portrait. Number keys 1–4 select the four stations in the order above. D opens the dock. Focus Pip with Tab and press the left or right arrow to turn him.
- On a table, pull back anywhere and release. Distance sets power from 50% to 100%. Drag back to the press point to cancel. Tap in flight to brake. Tap a point to aim, then tap Pip to fire. Left and right rotate the aim, Shift gives finer steps, up and down change power, and Space launches or brakes.
- On Kip’s track, M opens memory, E opens energy tools, and Escape pauses. Billy’s portrait opens the instructions. The house returns to the workshop. Re-enter Kip’s station to resume the same run, even mid-flight.
- In Vega’s editor, drag Pip, gems or bumpers. Tap a bumper to turn it. **+ Piece** adds or removes parts. Use N to select the next piece, the arrows to move, R to turn, Delete to remove, U to undo and Space to test. Shift makes movements smaller. Overlapping pieces revert to their previous positions.
- In Lumi’s puzzles, after a miss, choose **Show hint** to line up a working path. Launch or adjust the shot yourself. **Puzzles** lets you change layouts.
- On Kaia’s scope, A and B select shots. The dashed guides connect each start to the old gem. **Line up starts** translates those offsets to the new pad. The solid replay uses the actual launch, collisions and brake input.
- Escape closes a dialog or leaves Vega, Lumi or Kaia. On phones, the tabletops rotate while labels remain upright. Reduced motion turns off camera travel and automatic toy motion.

## Teaching Pip

The mission learns from examples on this device. Each successful bank stores its angle, power and gem height. Pip compares the current gem height to the nearest two remembered heights. A match copies the shot exactly. Examples on the same wall mix in inverse proportion to their distances. Opposite banks use only the nearer example. The percentages show influence, never odds of success. The prediction runs before simulation. A miss is possible, especially beyond the positions you showed him. All movements use the same fixed-step puck physics. Gemini contributed development guidance on example selection and animation. Gameplay uses local JavaScript with no network calls.

On Kip’s track, open **Pip’s memory**, choose **Try this shot**, wait for Pip to stop, then reopen memory. Choose **Test my robot**. Look at **Why this shot?** and demonstrate a correction after a miss. Compare the replays or move the gem. Testing preserves the current shot count, energy and placement. Finishing a test unlocks Robot aim.

Pip stores the first gem displacement per successful launch. To choose an example, Pip compares the desired displacement to each stored displacement by Euclidean distance. The latest demonstration wins an exact tie. The bot copies angle, power and brake tick. Robot aim suggests only the angle and power. The player controls braking. A different starting pad or bumper can cause a miss even with a small gap. All choices and simulations run locally.

## Saves

Pip’s First Big Trick saves the current successful lessons, confirmed steps, winning trick and up to one extra practice example. The game replays the saved inputs to check that they work before awarding the trophy on a later visit. Closing the tab during a flight returns you to the most recent decision. Open the same file at the same location in the same browser profile to find your progress. Private browsing, a different file path or blocked browser storage can start a fresh game. The game keeps progress for this visit if the browser refuses a save.

The workshop saves four lights, puzzle clears, and one editable layout in local browser storage. Editing auto-saves. Undo keeps up to 32 previous layouts for this visit. The track saves best run, wins, sound and Robot aim. A browser must grant this file or site access to the same storage for a previous save to appear. A moved file, a new browser or private mode may start fresh. If storage is disabled, the dock says **This visit only**.

Leaving Kip’s game for another station suspends the active chamber in memory. Reloading starts a fresh chamber. Retrying, advancing, starting a new run or switching to Free play resets the current examples. Free play has unlimited launches and no rewards.

## Build and check

Use Node 22 or newer and local Chrome. From this directory run the following commands.

```sh
npm ci
npm run build
npm test
npm run browser
```

Run `npm run relay` for the V6 desktop, touch and keyboard suites. The build includes the V6 camera, workshop and relay. Google AI Ultra contributed Gemini dialogue drafts, the midpoint cue and input review during development. No model call runs in the game.

Run `npm run solo` for the V5 browser checks. The desktop, touch and fallback suites cover the two courses, replay, the victory lap, reloads, one-slot edits, undo and proof of a custom design. Unit tests also check guided course feasibility against actual launches. Google AI Ultra provided Gemini feedback during development on the rail rules and correct feedback for a hit off the wrong wall. All game decisions and saved data stay in the local browser.

Run `npm run mission` for the earlier trick mission. A compatible local Chrome executable is required. These tests cover real mouse, touch and keyboard events, resume after page close, mixed routes, replay comparisons, nine viewports, accessible motion, blocked storage, no WebGL and a correction after the final test.

The build embeds the fonts, models, artwork, scripts and license notices in dist/index.html. Browser tests use Playwright with a fresh, isolated Chrome context, including touch emulation, reduced motion, a full unlock journey and a run without WebGL or storage. They write local diagnostic screenshots to the prototype directory. The source lives under prototypes/kips-test-track and adds no public site route or analytics.

## Blender and Three.js

Open **assets/Workshop.blend** with Blender 5.2. Use the reference camera and render a still to see the room without buttons. The room illustration is packed in the file. The browser overlays actual controls using the illustrated signs. The room has physical surfaces for the walls, floor, tables, loop, cabinets and dock. A fixed projector maps the sunset artwork onto those surfaces. The short approach to each station stays close to the source view. A free orbit would expose incomplete rear surfaces.

Pip, his eyes and indicator lights, the racer, its wheels and the four gems are separate meshes. Keep their object names, origins, the ReferenceCamera and the five station properties when editing. The oscilloscope trace in Blender is a reference. Three.js draws the live waveform. A poster and Canvas 2D tabletop renderer keep the game playable without WebGL 2.

V4 adds the articulated Neck, separate receivers, curved LED expressions, Trophy and Medallion objects. The Blender scene shows the trophy so you can edit it. The game reveals it after the final test. Three.js drives the joints, hop and miniature replay from game state. The four illustrated coaching poses are stored in assets/coach.webp. The source prompt is in tools/coach-art.json.

V5 adds LampRail, LampSocket0–2 and SoloLamp0–2. Keep the lens objects under their own sockets and preserve the lampIndex properties. The Three.js room animates the lenses, Pip, the racer and camera from a shared clock. Workshop.blend contains the editable scene. The motion logic lives in src/victory.mjs and src/room.mjs.

V6 adds RelayPin and its QuestionDial, StopLamp and the BrowL, BrowR, Wonder and Worry visor parts. The pin has the relay station tag. Three.js spins the dial slightly, changes the light and moves Pip’s head and eyes as you play. Preserve those objects and the existing parent transforms.

After editing the existing blend, export it and rebuild with these commands. The export updates assets/Workshop.glb and leaves the blend intact.

```sh
blender --background assets/Workshop.blend --python-exit-code 1 --python tools/export_room.py
npm run build
```

To recreate the workshop from the procedural source, run `blender --background --factory-startup --python-exit-code 1 --python tools/workshop.py`. This replaces both room files. Preserve hand edits separately. The tabletop parts live in **assets/Track.blend**. The corresponding generator is **tools/model.py**. Both exports use Blender’s Z-up coordinates. Rebuild after changing a GLB.

The art preparation prompt is in tools/workshop-art.json. See DESIGN.md for the game loop, balance and implementation. The runtime includes Three.js under MIT and Outfit under the SIL Open Font License. The authored art and game belong to the Billy Loops project.
