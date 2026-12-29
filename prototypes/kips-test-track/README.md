# Billy’s Workshop V4

Open **Billys-Workshop-V4.html** in Chrome or Edge, or open **dist/index.html** in the source bundle. Both contain the same self-contained game. It works offline. There is no sign-in or service key.

## Pip’s First Big Trick

1. Choose the gold star at the bottom of the workshop or press **T**. Select **Watch Pip**. With no examples, Pip aims at the gem and hits the bumper.
2. Drag back anywhere on the felt and release. Pulling down and left launches up and right. Bounce off the top or bottom edge once to reach the gem. You can also tap to aim and choose **Launch**. **Show a bank** lines up one possible shot. **Other edge** switches sides. You still launch the shot.
3. Let Pip copy your bank. **Compare** shows his earlier attempt in dashed orange and his new path in cyan. Move the slider to inspect the paths at the same fraction of their journeys.
4. Move the gem. Let him try the first bank again and teach a correction. For the final test, watch him use your examples to reach a position you have never shown him. The two numbers on the table mark the earlier gem positions.
5. Return to the dock. Hover over the star or reach it with Tab to see the projector. Tap it for a full replay. Open the gold mission button to move the gem yourself. If Pip misses, **Teach Pip** lets you save a practice correction. The next successful practice correction replaces that extra shot. His original trophy replay stays intact.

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

The mission saves the current successful lessons, confirmed steps, winning trick and up to one extra practice example. The game replays the saved inputs to check that they work before awarding the trophy on a later visit. Closing the tab during a flight returns you to the most recent decision. Open the same file at the same location in the same browser profile to find your progress. Private browsing, a different file path or blocked browser storage can start a fresh game. The game keeps progress for this visit if the browser refuses a save.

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

Run `npm run mission` for just the new browser checks. A compatible local Chrome executable is required. These tests cover real mouse, touch and keyboard events, resume after page close, mixed routes, replay comparisons, nine viewports, accessible motion, blocked storage, no WebGL and a correction after the final test.

The build embeds the fonts, models, artwork, scripts and license notices in dist/index.html. Browser tests use Playwright with a fresh, isolated Chrome context, including touch emulation, reduced motion, a full unlock journey and a run without WebGL or storage. They write local diagnostic screenshots to the prototype directory. The source lives under prototypes/kips-test-track and adds no public site route or analytics.

## Blender and Three.js

Open **assets/Workshop.blend** with Blender 5.2. Use the reference camera and render a still to see the room without buttons. The room illustration is packed in the file. The browser overlays actual controls using the illustrated signs. The room has physical surfaces for the walls, floor, tables, loop, cabinets and dock. A fixed projector maps the sunset artwork onto those surfaces. The short approach to each station stays close to the source view. A free orbit would expose incomplete rear surfaces.

Pip, his eyes and indicator lights, the racer, its wheels and the four gems are separate meshes. Keep their object names, origins, the ReferenceCamera and the five station properties when editing. The oscilloscope trace in Blender is a reference. Three.js draws the live waveform. A poster and Canvas 2D tabletop renderer keep the game playable without WebGL 2.

V4 adds the articulated Neck, separate receivers, curved LED expressions, Trophy and Medallion objects. The Blender scene shows the trophy so you can edit it. The game reveals it after the final test. Three.js drives the joints, hop and miniature replay from game state. The four illustrated coaching poses are stored in assets/coach.webp. The source prompt is in tools/coach-art.json.

After editing the existing blend, export it and rebuild with these commands. The export updates assets/Workshop.glb and leaves the blend intact.

```sh
blender --background assets/Workshop.blend --python-exit-code 1 --python tools/export_room.py
npm run build
```

To recreate the workshop from the procedural source, run `blender --background --factory-startup --python-exit-code 1 --python tools/workshop.py`. This replaces both room files. Preserve hand edits separately. The tabletop parts live in **assets/Track.blend**. The corresponding generator is **tools/model.py**. Both exports use Blender’s Z-up coordinates. Rebuild after changing a GLB.

The art preparation prompt is in tools/workshop-art.json. See DESIGN.md for the game loop, balance and implementation. The runtime includes Three.js under MIT and Outfit under the SIL Open Font License. The authored art and game belong to the Billy Loops project.
