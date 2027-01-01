import { LAB_PATHS, MISSION_PATHS } from '../assets/routes.js';

// Players often remember the goal before the name. These are visible
// descriptions for action matches, not a second set of cards on the shelf.
// Each route has a short objective and terms from the controls or lessons.
export const objectives = new Map([
  [MISSION_PATHS.mountain, [
    'Take a step downhill and help the probe reach the lowest spot in a foggy valley.',
    'gradient descent find lowest point slope optimization size deep mountain loss function',
  ]],
  [MISSION_PATHS.hand, [
    'Trick the sorting robot. Teach it to recycle the broken loop with a counterexample.',
    'sorter shortcut learning labels training data parts keep classify hand bias',
  ]],
  [MISSION_PATHS.sketch, [
    'Draw a picture and watch the AI guess your doodle as you add strokes.',
    'circle square heart shapes lines sketch recognition recognize neural network pad',
  ]],
  [MISSION_PATHS.walk, [
    'Train Billy to balance on two legs. Keep him upright in the wind and compare his walking after each generation.',
    'stride length wind gusts feedback policy adjustment adjust training movement fall upright',
  ]],
  [MISSION_PATHS.playground, [
    'Place suns and moons on the star map. Pick training examples and test whether the classifier sorts all six correctly.',
    'decision boundary label points star map shapes train guess',
  ]],
  [MISSION_PATHS.duel, [
    'Move left or right for nine rounds. Can you beat the AI trying to predict your next move?',
    'guess outsmart predictor dodge scanner random patterns choices opponent win match',
  ]],
  [MISSION_PATHS.sculptor, [
    'Turn noise into cosmic art. Remove the static in steps and compare two stages of the same image.',
    'diffusion guidance generate denoising jellyfish sunset light reveal hidden picture',
  ]],
  [MISSION_PATHS.pixel, [
    'Flip pixels to change the digit a model sees in a handwritten number.',
    'reader recognizer trick adversarial attack gold squares handwriting',
  ]],
  [MISSION_PATHS.compass, [
    'Solve a city puzzle with word vectors. Subtract a country and add another to find the capital.',
    'math countries cities arithmetic meaning semantic similarity clues maps',
  ]],
  [MISSION_PATHS.forger, [
    'Balance the forger and detective to save all four stamp designs. See what happens when the forger only copies one.',
    'GAN training mode collapse balance generator fake counterfeit rival match collection spot forgery',
  ]],
  [MISSION_PATHS.loophole, [
    'Predict why the bot collects the same coin over and over. Change the reward so Billy goes for the flag instead.',
    'collecting prediction guided payout example puzzle gold rush hacking shortcut fix reach robot make',
  ]],
  [MISSION_PATHS.racing, [
    'Predict whether the car will handle S-bends after training on an oval. Race two generations on the new track.',
    'compare training curves prediction tutorial test course crash before next',
  ]],
  ['/#mission=loophole', [
    'Train the bot, set a coin payout and see how changing its reward changes its route to the flag.',
    'edit course design place portals sandbox maze experiment hacking',
  ]],
  ['/#mission=racing', [
    'Race a neural driver on a new track. Break a sensor in free play and check the replay.',
    'one rover beams rays steering course networks',
  ]],
  ['/games/latent-odyssey/', [
    'Move the sliders to change gravity, match a target landscape or blend two worlds.',
    'make change new shapes mix axes space lock in',
  ]],
  ['/games/alignment-protocol/', [
    'Change the rewards to stop Kip farming coins on the trampoline. Can you cross the reactor gap and reach the portal?',
    'block shortcuts without cheating infinite bouncing exploit reinforcement learning policy points hacking',
  ]],
  ['/games/echo-tide/', [
    'Ping the sonar to find three rafts. Guide a drone swarm to rescue the survivors.',
    'sea ocean stranded keep connected signal relay blackout',
  ]],
  ['/games/wingman/', [
    'Fly through canyon gates to teach your AI pilot. Watch it fly solo, then race against it.',
    'jet glowing rings hoops crosswind training samples coaching',
  ]],
  ['/games/fix-the-prompt/', [
    'Fix a prompt to redo a living room for movie night without moving the windows or furniture.',
    'spot changes change photo edit moving makeover cozy lighting before after instructions',
  ]],
  ['/prompt-xray/', [
    'Improve your prompt by checking which instructions get lost. Find the passage that answers a question.',
    'count estimate token cost budget retrieval sources decay document',
  ]],
  ['/agent-lab/', [
    'Spot the fake airline refund rule in an agent’s decision trace. Patch the instructions and test all three agents.',
    'fix bot permissions follow tasks without breaking',
  ]],
  ['/arena/', [
    'Vote for the better of two AI answers before seeing which model wrote each one.',
    'language costs price tie',
  ]],
  ['/red-team/', [
    'Protect the shop bot from a trick message. Check that your defenses still let it answer ordinary questions.',
    'run choose assistant defend shopbot safety test chatbot blue attack prompt injection block unsafe inputs jailbreak',
  ]],
  ['/ai-news-lab/challenge/', [
    'Set a twenty-dollar shopping budget. Feed four friends and keep at least $5.',
    'snacks buy spend stay under food reserve instructions',
  ]],
  ['/ai-news-lab/detective/', [
    'Compare two video clips and check the voice, captions and original source for signs of a deepfake.',
    'astronaut launch canceled cancelled clues recording sound mission verify audio',
  ]],
  ['/ai-news-lab/agent/', [
    'Stop a travel agent from booking extras. Set a spending cap and require approval before paying.',
    'bot booked vacation hotel flights tickets approve purchases limits',
  ]],
  ['/play-the-news/', [
    'Read a news story and answer two questions about the evidence. Pause the timer to check your sources.',
    'today daily headlines quiz timed time round',
  ]],
  ['/real-or-ai/', [
    'Compare two photos and choose which picture an AI made. Check the source after you pick.',
    'generated photograph fake today daily tell difference guess spot',
  ]],
  ['/hallucination-hunter/', [
    'Find the invented fact in four statements. Spot the clue that gives the lie away and check the explanation.',
    'choose claims set false made up detect evidence mistakes source date calculations',
  ]],
  ['/spot-the-scam/', [
    'Test your eye for phishing. Find three red flags in a suspicious delivery text.',
    'links email fake package parcel checks',
  ]],
  ['/weekly/', [
    'Take the weekly quiz and check the evidence behind two cases. Print the student sheet for your class.',
    'school teacher worksheet practice answer key',
  ]],
  ['/#trust-trail', [
    'Check a café photo, read a receipt and make a rescue call. Decide what to trust at each stop.',
    'cafe coffee prices snow fact checking evidence',
  ]],
  ['/#bounce', [
    'Listen for a hidden tennis ball and count how often it bounces. Compare sound on and off.',
    'court replay sight hearing',
  ]],
  ['/creator-studio/run/?guide', [
    'Jump across roofs in a 3D delivery race against the clock.',
    'daily challenge robot timer',
  ]],
  ['/creator-studio/pizza/?mode=creator&challenge=pizza', [
    'Build a 2D rooftop delivery course with drones and turbo, then test your jumps.',
    'pizza challenge wind platformer turbo courier',
  ]],
  ['/creator-studio/#challenges', [
    'Collect stars with a magnet in Star Collector or dive for pearls and surface at the buoy in Coral Quest.',
    'build make space gold dodge asteroids hearts avoid jellyfish underwater ocean current',
  ]],
]);

// These activities share the directory with the ranked games. Describe the
// action on the destination page without giving the activity a tracking ID.
export const activityGoals = new Map([
  ['/games/pip-makes-a-friend/', 'Charge Byte and teach a safe route across the garden. Help two little robots build a bridge together.'],
  ['/games/robo-kitchen/', 'Help the robot arm pick up a mug under glare. Change the lighting and compare the grasp estimate.'],
  ['/games/attention-galaxy/', 'Select a word and compare the grammar, meaning and position heads. Which animal does “it” refer to?'],
  ['/games/moe-router/', 'Route a stream of tokens to eight glowing expert towers. Balance their load to recover from expert collapse.'],
  ['/games/world-pulse/', 'Drive a rover past phantom obstacles. Adjust its memory horizon to get through real gates and avoid imaginary ones.'],
  ['/games/diffusion-forge/', 'Denoise the Cyber Owl image, then repair damage from too much guidance. Watch the fidelity score as you remove noise.'],
  [LAB_PATHS.llm, 'Compare two sentence endings. Change the temperature and sample the next word 100 times.'],
  [LAB_PATHS.swarm, 'Draw walls and steer a flock around them. Change the spacing to get more bots to the goal.'],
  [LAB_PATHS.evolve, 'Add pylons to a track and watch the next generation of rover drivers learn to steer.'],
  [LAB_PATHS.slam, 'Block a route with a wall. Step the scanner and watch the robot find another path through the room.'],
  [LAB_PATHS.arm, 'Move a robotic claw to a cube, close the claw to grab it and release it on the stack.'],
  ['/bias-lab/', 'Swap the labels on the camera examples. Test whether a balanced training set improves the predictions.'],
  ['/compute-lab/', 'Change the number of users and the cache size. Check when the model runs out of memory.'],
  ['/context-lab/', 'Protect the critical facts in a long conversation. See how many the model can recall.'],
  ['/energy-lab/', 'Compare the estimated energy used by a day of text requests with a day of short video requests.'],
  ['/lora-studio/', 'Change the rank of a fine-tuning adapter and compare its file size with the original.'],
  ['/mcp-arcade/', 'Preview the tools an assistant can use. Give it the fewest permissions it needs to finish the mission.'],
  ['/protein-lab/', 'Explore the shape of a folded protein. Fit a molecule into a pocket and check the docking result.'],
  ['/reasoning-tree/', 'Trace the branches of a logic puzzle. Turn off the verifier to see how the answer changes.'],
  ['/rlhf-studio/', 'Compare reward and quality as you change the penalty for drifting away from the original model.'],
  ['/search-lab/', 'Decide when to trust memory and when a question needs a live search. Check the evidence in four cases.'],
  ['/temp-lab/', 'Roll five answers to a math question. Adjust the temperature until all five samples agree.'],
  ['/token-lab/', 'Compare how a tokenizer splits two examples. Predict the token count before checking the answer.'],
  ['/verify-lab/', 'Use the archive evidence to spot a real photo with the wrong date. Check five image cases.'],
  ['/vision-lab/', 'Try a sticker on a stop sign. Change the spectrogram’s frequency cutoff to see how much sound the model can still recognize.'],
  ['/voice-lab/', 'Listen for signs of a voice clone, check how to call back safely or make a private family safe-word card.'],
  ['/#daily-challenge', 'Try today’s photo or claim. Read the explanation and answer a follow-up question about the evidence.'],
  ['/practice/', 'Find an earlier photo or claim round in the archive and play again without changing your daily streak.'],
  ['/game-night/weekly/', 'Pass the screen between players, vote in secret or discuss clues together without keeping score.'],
  ['/family/mission/', 'Take turns fitting the parts of a rescue robot. Solve three clues with the next builder.'],
  ['/passport/', 'Check your earned stamps, mark an activity as practiced or choose a family adventure.'],
  ['/party-prompt/', 'With friends, follow a message through four changes. Guess the original prompt before revealing it.'],
  ['/showcase/', 'Search the full collection of AI demos and filter activities by topic.'],
  ['/passport/lumi/', 'Choose stars for a postcard. Teach the model which sky color goes with a star count.'],
  ['/passport/vega/', 'Compare two pictures of a room. Find the moved window and fix the layout before changing the style.'],
]);
