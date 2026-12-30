# Pip’s First Invention · V8

## The player’s loop

Snap parts onto Pip’s rover → finish a test to earn scrap or save a blueprint → fabricate a tool or swap a mount → cross a longer gap or protect a fragile crate.

**Snap** is the primary verb. A part jumps into place, Pip chirps, and the tray shows its power cost. The player can turn the model, change the booster angle, or pull a part off immediately. The reward-free version is Free build. All six parts are on loan there, including those not yet fabricated in the story.

## One visit

Aim for 5–15 minutes of first-time exploration. Start in Billy’s workshop with **I** or the gold button. Fit up to three parts, choose when to fire one pulse, watch the result and rebuild. Unlock three jobs in order. Each ends with a reusable blueprint and a light on the workshop button. Time on task remains a playtest target.

| Job | Player decision | Evidence to inspect |
| --- | --- | --- |
| The Missing Bolt | Spend power on a wider magnetic pull, or use the small scoop window on the grip wheels | The green band changes. A pulse is either in range or it misses. |
| The Broken Bridge | Change the booster arc and launch point or glide across | The trajectory and landing depend on the timed impulse and gravity. |
| The Great Delivery | Use a suspension kit or glide to protect the glass stars | A landing above 8 m/s after cushioning breaks the cargo. |

With three designs, the garage opens in Free build. Select a bridge job, choose Free build and widen the gap up to two metres. Tap Free build to cycle layouts. Challenge a returning player to make the same crossing with fewer powered tools. The green band marks the recommended launch area. Widening the gap can defeat an otherwise good pulse.

## Economy and persistence

| Resource | Source | Use |
| --- | --- | --- |
| Scrap | One per distinct completed story test, maximum three. A miss counts. Order of parts does not matter. | Spend one permanently on each of the three fabrications. |
| Discovery Sparks | One each on first solving the bolt and battery jobs | Choose the glider or sensor first. Both cost one spark in addition to scrap. |
| Power | Two reusable units. Fitting the battery adds two. | Magnet, sensor and glider each draw one, booster draws two. Grip and battery draw none. Unfit to recover. |
| Mounts | Three available for each build | One per fitted part, including battery. |
| Blueprints | The latest successful design for each job | Load an exact combination and angle as a starting point. Reusable. |

Power is the vertical upgrade. Extra capacity lets the player combine automatic timing and thrust at the cost of a mount. Horizontal unlocks change timing or motion. Free build has no rewards. Each wallet stops producing currency once lifetime supply equals total cost. No repeat farming, expiry or paid recovery. Identical runs do not pay again. If short of scrap, change a part, job or fitted booster angle. A possible balance issue is the sensor paired with the glider automating stock jumps. The custom gap gives manual timing and high thrust a purpose. Test this with new players before adding more parts.

The local key is **billyloops.invention.v8**. It holds tested design signatures, fabricated parts, the latest three successful designs (one per job), current assembly, active story job and up to 30 results with pulse distance. Currency balances are derived. A reload returns to assembly. Disabled storage keeps the session playable. Free build restores the story design on exit. Older chapters retain their own keys. File and HTTP origins may have separate save data.

## Implementation

1. Model the rover and its named attachment groups in Blender. Export a Y-up GLB and embed it with the game.
2. Supply fixed-step Rapier physics in invent-physics.mjs. The chassis uses a constrained rigid body with a motor and a spherical contact proxy. The wheel meshes visualize motion. Bolt pickup is range-based. Cargo uses an impact threshold.
3. Apply assembly, power, replay and progression rules in invent-rules.mjs. Pip retrieves matching results locally and suggests corrections by outcome. No network model is needed during play.
4. Draw the bench and courses through Three.js in invent-view.mjs. If WebGL is unavailable, the simplified Canvas view uses the same simulation. WebAssembly is required.
5. In invent.mjs connect workshop → build → drive → result → rebuild, next mission or shelf. Update the workshop blueprint board and three lamps as progress is banked.
6. Run npm test and npm run invention. The full Chrome suite runs via npm run browser. Keep the build isolated until review.

## Human playtest still needed

Give a new player a phone. Let them use Free build for five minutes without directions or rewards. Watch for spontaneous changes of angle, tool and timing. Ask what caused a miss and what they expect the next part to do. Check if they can remove a part, return to the workshop, reload a blueprint, and recognize how a landing differs from a successful crossing. If they only press Test repeatedly, improve the snap interaction and feedback before expanding the economy. Automated physics runs measure repeatability, not enjoyment.
