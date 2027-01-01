import { MISSION_PATHS } from '../assets/routes.js';

// Players often remember the goal before the name. These are visible
// descriptions for action matches, not a second set of cards on the shelf.
// Each route has a short objective and terms from the controls or lessons.
export const objectives = new Map([
  [MISSION_PATHS.mountain, [
    'Take a step downhill and help the probe reach the valley in the fog.',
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
    'Train Billy to balance on two legs. Compare his walking after each generation.',
    'stride length wind gusts feedback policy adjustment adjust training movement fall upright',
  ]],
  [MISSION_PATHS.playground, [
    'Pick training examples and test whether the classifier sorts all six correctly.',
    'decision boundary label points star map shapes train guess',
  ]],
  [MISSION_PATHS.duel, [
    'Move left or right for nine rounds. Can you beat the AI trying to predict your next move?',
    'outsmart predictor dodge scanner random patterns choices opponent win match',
  ]],
  [MISSION_PATHS.sculptor, [
    'Remove the noise in steps to reveal a hidden picture. Compare two stages of the same image.',
    'diffusion guidance generate art denoising static jellyfish sunset light',
  ]],
  [MISSION_PATHS.pixel, [
    'Flip pixels to change the digit a model sees in a handwritten number.',
    'recognizer trick adversarial attack gold squares handwriting',
  ]],
  [MISSION_PATHS.compass, [
    'Solve a city puzzle with word vectors. Subtract a country and add another to find the capital.',
    'math countries cities arithmetic meaning semantic similarity clues maps',
  ]],
  [MISSION_PATHS.forger, [
    'Train a stamp forger to match a collection while a detective tries to spot a forgery.',
    'GAN training mode collapse balance generator fake designs rival',
  ]],
  [MISSION_PATHS.loophole, [
    'Predict why the robot collects the same coin over and over. Fix the reward and reach the flag.',
    'collecting prediction guided payout example',
  ]],
  [MISSION_PATHS.racing, [
    'Predict if a race car will crash on a new course before the next generation trains.',
    'compare training oval curves prediction tutorial',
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
    'Move the sliders to match a target landscape or blend two worlds.',
    'make new shapes mix axes space lock in',
  ]],
  ['/games/alignment-protocol/', [
    'Change the rewards and block shortcuts so Kip can cross the reactor gap and reach the portal without cheating.',
    'trampoline coins exploit reinforcement learning policy points hacking',
  ]],
  ['/games/echo-tide/', [
    'Ping the sonar and guide a drone swarm to rescue survivors on three rafts.',
    'stranded keep connected signal relay blackout',
  ]],
  ['/games/wingman/', [
    'Fly through canyon gates to teach your AI pilot. Watch it fly solo, then race against it.',
    'jet rings crosswind training samples coaching',
  ]],
  ['/games/fix-the-prompt/', [
    'Fix a prompt to change a room photo without moving the windows or furniture.',
    'edit living makeover cozy lighting before after instructions',
  ]],
  ['/prompt-xray/', [
    'Improve your prompt by checking which instructions get lost. Find the passage that answers a question.',
    'estimate token cost budget retrieval sources decay document',
  ]],
  ['/agent-lab/', [
    'Follow a decision trace and patch the rules for three agents without breaking their tasks.',
    'instructions airline refund permissions',
  ]],
  ['/arena/', [
    'Vote for the better of two AI answers before seeing which model wrote each one.',
    'language costs price tie',
  ]],
  ['/red-team/', [
    'Run a safety test and choose defenses that still let the assistant answer ordinary questions.',
    'defend chatbot blue attack prompt injection block unsafe inputs jailbreak',
  ]],
  ['/ai-news-lab/challenge/', [
    'Set a twenty-dollar shopping budget. Feed four friends and keep at least $5.',
    'snacks buy spend stay under food reserve instructions',
  ]],
  ['/ai-news-lab/detective/', [
    'Compare two video clips and check the voice, captions and original source for signs of a deepfake.',
    'launch recording sound mission verify audio',
  ]],
  ['/ai-news-lab/agent/', [
    'Stop a travel agent from booking extras. Set a spending cap and require approval before paying.',
    'vacation hotel flights tickets approve purchases limits',
  ]],
  ['/play-the-news/', [
    'Read a news story and answer two questions about the evidence. Pause the timer to check your sources.',
    'timed time round',
  ]],
  ['/real-or-ai/', [
    'Compare two photos and choose which picture an AI made. Check the source after you pick.',
    'generated photograph tell difference guess spot',
  ]],
  ['/hallucination-hunter/', [
    'Spot the invented fact in a set of claims and check the explanation.',
    'choose statement made up detect evidence mistakes source date calculations',
  ]],
  ['/spot-the-scam/', [
    'Test your eye for phishing. Find three red flags in a suspicious delivery text.',
    'links email parcel checks',
  ]],
  ['/weekly/', [
    'Take the weekly quiz and check the evidence behind two cases. Print the student sheet for your class.',
    'school teacher practice answer key',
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
    'daily challenge robot garage timer',
  ]],
  ['/creator-studio/pizza/?mode=creator&challenge=pizza', [
    'Build a 2D rooftop delivery course with drones and turbo, then test your jumps.',
    'fix scoring bonus pizza challenge wind platformer score',
  ]],
  ['/creator-studio/#challenges', [
    'Collect stars with a magnet in Star Collector or dive for pearls and surface at the buoy in Coral Quest.',
    'gold dodge asteroids hearts avoid jellyfish ocean current',
  ]],
]);
