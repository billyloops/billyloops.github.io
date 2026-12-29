# Billy’s Workshop V3

Open **Billys-Workshop-V3.html** in Chrome or Edge, or open **dist/index.html** in the source bundle. Both are the same self-contained game. Once built, it works offline. No sign-in or service key is needed.

## First visit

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

On Kip’s track, open **Pip’s memory**, choose **Try this shot**, wait for Pip to stop, then reopen memory. Choose **Test my robot**. Look at **Why this shot?** and demonstrate a correction after a miss. Compare the replays or move the gem. Testing preserves the current shot count, energy and placement. Finishing a test unlocks Robot aim.

Pip stores the first gem displacement per successful launch. To choose an example, Pip compares the desired displacement to each stored displacement by Euclidean distance. The latest demonstration wins an exact tie. The bot copies angle, power and brake tick. Robot aim suggests only the angle and power. The player controls braking. A different starting pad or bumper can cause a miss even with a small gap. All choices and simulations run locally.

## Saves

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

The build embeds the fonts, models, artwork, scripts and license notices in dist/index.html. Browser tests use Playwright with a fresh, isolated Chrome context, including touch emulation, reduced motion, a full unlock journey and a run without WebGL or storage. They write local diagnostic screenshots to the prototype directory. The source lives under prototypes/kips-test-track and adds no public site route or analytics.

## Blender and Three.js

Open **assets/Workshop.blend** with Blender 5.2. Use the reference camera and render a still to see the room without buttons. The room illustration is packed in the file. The browser overlays actual controls using the illustrated signs. The room has physical surfaces for the walls, floor, tables, loop, cabinets and dock. A fixed projector maps the sunset artwork onto those surfaces. The short approach to each station stays close to the source view. A free orbit would expose incomplete rear surfaces.

Pip, his eyes and indicator lights, the racer, its wheels and the four gems are separate meshes. Keep their object names, origins, the ReferenceCamera and the five station properties when editing. The oscilloscope trace in Blender is a reference. Three.js draws the live waveform. A poster and Canvas 2D tabletop renderer keep the game playable without WebGL 2.

After editing the existing blend, export it and rebuild with these commands. The export updates assets/Workshop.glb and leaves the blend intact.

```sh
blender --background assets/Workshop.blend --python-exit-code 1 --python tools/export_room.py
npm run build
```

To recreate the workshop from the procedural source, run `blender --background --factory-startup --python-exit-code 1 --python tools/workshop.py`. This replaces both room files. Preserve hand edits separately. The tabletop parts live in **assets/Track.blend**. The corresponding generator is **tools/model.py**. Both exports use Blender’s Z-up coordinates. Rebuild after changing a GLB.

The art preparation prompt is in tools/workshop-art.json. See DESIGN.md for the game loop, balance and implementation. The runtime includes Three.js under MIT and Outfit under the SIL Open Font License. The authored art and game belong to the Billy Loops project.
