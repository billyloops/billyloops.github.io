# Pip’s First Adventure • Workshop V9

**Drive and teach a trail → earn a working route, scrap and a spark → build a crossing tool → take Pip farther into the yard.**

## Start at the garage

Choose the workshop’s gold button or press Y. A shutter lifts over the real-time scene. Follow the cream dots to the gold marker. The first route starts facing the seed, so a new player can hold W or push the stick forward. Collect with E or the button. Pip retraces the drive until a misplaced planter blocks his path. Let him plan a way around it or show him a different way yourself.

| Control | What happens |
| --- | --- |
| W/S or up/down | Accelerate and reverse |
| A/D or left/right | Turn, even at rest |
| Shift or Brake | Slow down and slide through a turn |
| Space or Hop | Hop, boost or glide depending on the equipped design |
| Drag across the scene | Look around until release |
| Q or Pip’s face | Ask for directions |
| B or Brain View | Show or hide route guidance |
| R | Restart the drive |
| Garage | Pick a route, replay, equip parts, mute or explore |
| Escape | Close a panel or leave the yard |

## Nested play

**The verb is driving.** Acceleration, tire motion, dust, responsive steering, drift, a short jump, impact feedback and the chase camera should reward playing with the rover even without progression. The free-drive mode loans the yard to the player without paying out. Try weaving between planters, hopping or bumping the block pile east of the start. The driving model is a 60 Hz arcade simulation. Rapier handles the movable blocks and a kinematic contact body. Wheel travel is visual.

**One session.** Target 10–25 minutes of exploration. Teach the seed route in Sunflower Garden, cross Pebble Creek, deliver a lantern to the treehouse and follow a signal to Mystery Hill. Teaching, failure, detour and delivery are part of the same route. A player may stop after each delivery. Unfinished drives restart. Returning players can use My Turn in the garage, retry a job with a new design, or experiment without rewards.

**What Pip learns.** The blue trail records sampled positions. Cream dots are line-of-sight hints. Green marks actual progress during autonomous replay. The red obstacle on the map triggers a question. A grid search with visibility pruning supplies a local bypass that rejoins the taught trail. Alternatively, the player can replace the route. Only a successful path and its equipment and obstacle are saved. When replayed, the learned bypass is retained. This is local example memory and path planning. No live model call or account is required.

## Economy and escalation

| Resource | Earn | Use |
| --- | --- | --- |
| Outdoor scrap | One from each of the first two distinct deliveries | Craft a tool |
| Discovery sparks | One from each of those deliveries | Unlock that tool’s ability at fabrication |
| Power | Two units on the rover, four with a V8 battery | A powered module uses one or two units. The outdoor socket uses one. |
| Route memories | Successful demonstration and replay | Load the saved route with its original gear, or replace it by clearing the job again |
| V8 blueprints | Complete inventions in the workshop in the same browser origin | Configure a rover in the field garage without consuming a design |

Scrap and sparks always arrive and leave together here, so a single earned-minus-crafted balance backs both displays. This avoids leftover currency but makes them economically equivalent. Consider one component token if a later chapter has no independent use. The starter wheels, magnet and booster are free alternatives. A larger battery opens powered combinations. Grip increases traction, the magnet extends pickup range, a glider slows descent, a sensor checks farther ahead, and the battery shortens tool recovery. An over-budget setup cannot equip an outdoor tool.

**Choice at the end of the first trip.** Craft pontoons to cross water anywhere or a hook to climb logs. If you choose the hook first, use the plank bridge. In later trips, choose which crossing ability to equip, teach a shorter route or switch to a higher-power V8 design. All three deliveries have equipment-free paths. Repeating a job does not generate more resources. The third route opens the story ending. A visit to Mystery Hill records the signal.

## Implementation and validation

1. Generate the garden, cottage, bridge, trail and foliage in Blender using tools/backyard.py. Export Backyard.glb. The rover uses the V8 GLB.
2. Keep the fixed-step driving model, obstacles, traversal rules and planner in yard-road.mjs. The route state and local save live in yard-memory.mjs. The storage key is billyloops.yard.v9. The bench and yard share the same live blueprint list even when storage is unavailable. Only the bench writes the V8 save.
3. Connect the main workshop to yard.mjs. Drive and replay share a camera, minimap and route overlay. Three.js renders the yard with an overhead Canvas fallback if WebGL is unavailable.
4. Build with npm ci and npm run build. Run npm test for the simulation and prior chapters. Use npm run yard for Chrome and npm run browser for all chapters. Captures can be enabled with CAP9 set to a filename prefix. FLAT9=1 exercises the fallback.
5. Human playtest still needed. Hand a new player a phone for five minutes in Free drive with no rewards. Check whether they deliberately drift, find their way back, recognize their own trail and explain why Pip changed direction. Measure real frame pacing and comfort on physical phones. Simulated driver tests validate behavior, not enjoyment.

Browser storage is local. A downloaded file and a hosted game can use separate saves. Use the V8 button inside this build if you need to create a blueprint on the current origin. No analytics, network inference, subscriptions or uploads are needed during play.
