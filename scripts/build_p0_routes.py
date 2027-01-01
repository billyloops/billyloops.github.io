"""Deterministic static route generator for Billy Loops P0 SEO & Viral Share Spec.

Generates:
  - /labs/index.html + 5 /labs/<slug>/index.html interactive AI lab pages
  - /missions/index.html + 10 /missions/<slug>/index.html inline guided mission pages
  - Updates /sitemap.xml with all 17 new canonical URLs
"""

from __future__ import annotations

import html
import json
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://billyloops.com"
DEFAULT_OG_IMAGE = f"{ORIGIN}/assets/character/homepage-hero-og.jpg"

LAB_STYLES = [
    "/assets/base.css?v=ux1",
    "/assets/standalone-pages.css?v=1",
    "/assets/ik-lab.css",
    "/assets/swarm-lab.css",
    "/assets/evolve-lab.css",
    "/assets/slam-lab.css",
    "/assets/lab-tools.css",
    "/assets/lab-finish.css?v=cobalt1",
    "/assets/llm-lab.css?v=ux1",
    "/assets/lab-notebook.css",
    "/assets/notebook-compare.css",
    "/assets/notebook-backup.css",
    "/assets/discovery.css",
    "/assets/workbench.css?v=cobalt1",
]

LABS = [
    {
        "mode": "llm",
        "art_idx": 1,
        "slug": "how-llms-think",
        "name": "How LLMs Think",
        "kicker": "Interactive AI Lab · Language Models",
        "h1": "How LLMs Think: Interactive Token, Attention & Temperature Lab",
        "title": "How LLMs Think | Interactive Token, Attention & Temp Lab",
        "description": "Explore how large language models tokenize text, connect words with 3-head RGB self-attention, and fork predictions at Temperature 0.20 vs 1.40.",
        "og_alt": "Billy Loops How LLMs Think interactive token, self-attention, and temperature sampling lab.",
        "lead": "Type or pick a prompt, inspect live self-attention arcs across three heads, and watch low vs. high temperature diverge on the exact same random draws.",
        "teaches": ["Tokenization", "Self-attention heads", "Temperature sampling", "Top-P nucleus filtering", "Shannon entropy"],
        "presets": [
            ("Launch LLM Sandbox", ""),
            ("Compare Temp 0.20 vs 1.40", "?fork=1&t=1.4"),
            ("Inspect RGB Prism Attention", "?head=3"),
        ],
        "question_h2": "How do large language models pick the next word?",
        "plain_concept": "Large language models do not read whole sentences like humans or look up facts in a database. First they split text into word fragments called tokens, use self-attention heads to weigh how earlier tokens relate to the current spot, and assign a probability score to every possible next token.",
        "real_world": "Settings like Temperature and Top-P shape how bold or predictable an AI assistant feels. Low temperature (0.20) sticks tightly to the safest top choice for coding or summaries, while high temperature (1.40) flattens the odds—unlocking creative phrasing at a much higher risk of confident hallucinations.",
        "try_prompt": "Open the sandbox and toggle Compare endings to run Temperature 0.20 and 1.40 side-by-side with identical random draws, then switch Attention Head to RGB Prism to see grammar and meaning links at once.",
        "related_mission": ("/missions/vector-compass/", "Play Vector Compass (Word Embeddings Puzzle) →"),
        "next_lab": ("/labs/swarm-playground/", "Next Lab: Decentralized Swarm Playground →"),
    },
    {
        "mode": "swarm",
        "art_idx": 0,
        "slug": "swarm-playground",
        "name": "Decentralized Swarm Playground",
        "kicker": "Interactive AI Lab · Multi-Agent Systems",
        "h1": "Swarm AI Playground: Decentralized Boids & Emergent Behavior",
        "title": "Swarm AI Playground | Decentralized Boids & Emergent AI Lab",
        "description": "Steer 52 autonomous bots around custom walls with no central leader. Tune separation, alignment and goal pull live in your browser.",
        "og_alt": "Billy Loops Decentralized Swarm Playground with 52 autonomous agents navigating walls.",
        "lead": "Draw custom obstacles, move the beacon, and tune three local flocking sliders to see how complex group intelligence emerges without a central controller.",
        "teaches": ["Swarm intelligence", "Emergent behavior", "Decentralized multi-agent control", "Boids flocking rules"],
        "presets": [
            ("Launch Swarm Playground", ""),
        ],
        "question_h2": "How do autonomous swarms coordinate without a central leader?",
        "plain_concept": "In a decentralized swarm, no single computer plans routes for the group. Instead, each agent obeys three local neighbor rules—keep personal space (separation), match nearby headings (alignment), and lean toward the beacon (goal pull)—producing smooth collective navigation.",
        "real_world": "Drone light shows, warehouse delivery fleets, and distributed sensor networks rely on local swarm rules so that losing one robot or blocking one hallway never crashes the whole system. Poorly tuned spacing, however, causes traffic jams at narrow bottlenecks.",
        "try_prompt": "Switch to Draw Walls to sketch a narrow funnel in front of the goal, then drag Separation from 40% up to 180% to watch when the flock shifts from squeezing through to jamming at the gap.",
        "related_mission": ("/games/loophole-bot/", "Play Loophole Bot (Reward Rules Game) →"),
        "next_lab": ("/labs/lidar-neuroevolution/", "Next Lab: LiDAR Neuroevolution Rovers →"),
    },
    {
        "mode": "evolve",
        "art_idx": 2,
        "slug": "lidar-neuroevolution",
        "name": "LiDAR Neuroevolution Lab",
        "kicker": "Interactive AI Lab · Evolutionary Neural Nets",
        "h1": "LiDAR Neuroevolution Lab: Watch 28 Rovers Evolve a Neural Net",
        "title": "LiDAR Neuroevolution Lab | 28 Rovers Evolve a Neural Network",
        "description": "Watch 28 sensor-equipped rovers evolve a 5-6-2 neural network from random weights to drive chicanes and dodge user-placed pylons.",
        "og_alt": "Billy Loops LiDAR Neuroevolution Lab showing 28 rovers and a live 5-6-2 neural network.",
        "lead": "Twenty-eight rovers start with random neural weights and five LiDAR distance rays. Speed up generations, drop pylons on the racing line, and inspect the leader's live brain.",
        "teaches": ["Neuroevolution", "Feedforward neural networks", "Sensor-driven control", "Mutation and selection", "Out-of-distribution obstacles"],
        "presets": [
            ("Launch Neuroevolution Lab", ""),
        ],
        "question_h2": "How can a neural network learn to steer without human driving labels?",
        "plain_concept": "Instead of copying human steering recordings, neuroevolution starts dozens of tiny neural networks with random connection weights and keeps the rovers that travel farthest around the track. Each new generation mutates the top performers' weights slightly until clean cornering emerges.",
        "real_world": "Evolutionary search and reinforcement learning power robotics controllers where writing hand-coded rules for every turn or slip angle is impossible. Yet a policy evolved only on smooth loops can still fail immediately when an unexpected obstacle blocks its favorite line.",
        "try_prompt": "Run at 8x speed until a rover completes a clean lap on Loop, then switch the track to S-Curves or toggle Obstacles to drop a pylon right on the apex and test whether the network adapts.",
        "related_mission": ("/games/neural-racing/", "Play Neural Racing (Guided Track Test) →"),
        "next_lab": ("/labs/lidar-room-mapping/", "Next Lab: LiDAR SLAM & A* Room Mapping →"),
    },
    {
        "mode": "slam",
        "art_idx": 3,
        "slug": "lidar-room-mapping",
        "name": "LiDAR Room Mapping & A* Lab",
        "kicker": "Interactive AI Lab · Robotics & Spatial Planning",
        "h1": "LiDAR SLAM & A* Pathfinding Lab: Interactive Robot Room Mapping",
        "title": "LiDAR SLAM & A* Pathfinding Lab | Interactive Robot Mapping",
        "description": "Simulate 56-ray LiDAR occupancy grid mapping, frontier exploration, and real-time A* path planning across studio, warehouse, and labyrinth rooms.",
        "og_alt": "Billy Loops LiDAR Room Mapping and A-star pathfinding interactive robotics lab.",
        "lead": "Watch an autonomous rover sweep 56 LiDAR rays across an unseen floorplan, mark unknown frontiers, and plan collision-buffered A* paths around walls you draw live.",
        "teaches": ["Occupancy grid mapping", "Frontier-based exploration", "A* shortest-path search", "Obstacle inflation safety buffers"],
        "presets": [
            ("Launch LiDAR Mapping Lab", ""),
        ],
        "question_h2": "How does a robot map an unknown room without bumping into walls?",
        "plain_concept": "A mobile robot divides the room into a grid of tiny cells—unknown, open floor, or solid wall—and updates those odds every time its 56 laser rays bounce back. To explore efficiently, it targets frontiers (the boundary between mapped floor and unseen space) and runs A* search to plot the shortest safe path.",
        "real_world": "Home robot vacuums, hospital delivery carts, and autonomous inspection drones combine occupancy grids with padded wall margins so wheels never clip corners. If a doorway closes mid-run, the grid updates locally and A* immediately reroutes.",
        "try_prompt": "Switch the room preset to Labyrinth at 2x speed, toggle Peek Truth to compare the rover's partial belief against the real walls, then enable Draw Walls to seal a hallway right ahead of it.",
        "related_mission": ("/missions/blind-mountain/", "Play Blind Mountain ( Foggy Search & Optimization ) →"),
        "next_lab": ("/labs/robotic-arm-ik/", "Next Lab: 4-Joint Robotic Arm Inverse Kinematics →"),
    },
    {
        "mode": "arm",
        "art_idx": 4,
        "slug": "robotic-arm-ik",
        "name": "Inverse Kinematics Arm Lab",
        "kicker": "Interactive AI Lab · Manipulation & Kinematics",
        "h1": "Robotic Arm Inverse Kinematics Lab: 4-Joint Browser Simulator",
        "title": "Robotic Arm Inverse Kinematics Lab | 4-Joint IK Browser Sim",
        "description": "Control a 4-joint robotic arm in real time. Test inverse kinematics joint solving, bend limits, obstacle avoidance, and cube stacking in your browser.",
        "og_alt": "Billy Loops 4-joint Robotic Arm Inverse Kinematics interactive browser simulator.",
        "lead": "Drag or use arrow keys to place the claw target while a real-time solver computes all four joint angles backward, respecting elbow limits and obstacles.",
        "teaches": ["Inverse kinematics", "Joint angle constraints", "End-effector targeting", "Collision-aware motion"],
        "presets": [
            ("Launch Robotic Arm Lab", ""),
        ],
        "question_h2": "How does a robotic arm calculate four joint angles from one target point?",
        "plain_concept": "Humans think about where the hand should go, not the exact degree of their shoulder, elbow, and wrist. Inverse kinematics (IK) works backward from the desired claw position, iteratively nudging all four joint angles until the tip reaches the target without violating bend limits.",
        "real_world": "Assembly-line cobots, surgical arms, and warehouse pickers solve inverse kinematics dozens of times per second while routing around shelves and fragile parts. When a target moves outside the arm's reach envelope, the solver must stretch cleanly instead of snapping erratically.",
        "try_prompt": "Turn on Obstacles and Auto Demo to watch the solver arc cleanly over barriers while stacking cubes, then take manual keyboard control (arrow keys + Space) to test reach limits across the base.",
        "related_mission": ("/missions/teach-billy-to-walk/", "Play Teach Billy to Walk (Balance & Control) →"),
        "next_lab": ("/labs/how-llms-think/", "Back to First Lab: How LLMs Think →"),
    },
]

MISSIONS = [
    {
        "id": "mountain",
        "slug": "blind-mountain",
        "name": "Blind Mountain",
        "kicker": "Guided AI Mission · Optimization · 4 min",
        "h1": "Blind Mountain: Interactive Gradient Descent & Loss Game",
        "title": "Blind Mountain | Interactive Gradient Descent & Loss Game",
        "description": "Drop a probe into the fog and find the deepest valley in 24 steps. Play a free browser mission teaching gradient descent, step size and local minima.",
        "og_alt": "Blind Mountain gradient descent and loss landscape puzzle on Billy Loops.",
        "lead": "Launch a probe into a foggy landscape and tune step size to reach the deepest valley (loss <= 0.035) within 24 steps—no calculus required.",
        "styles": ["/assets/wave.css?v=2", "/assets/wave-two.css?v=1"],
        "teaches": ["Gradient descent", "Loss functions", "Learning rate step size", "Local minima"],
        "duration": "PT4M",
        "question_h2": "How does AI learn by walking downhill in the fog?",
        "plain_concept": "Training a neural network works like descending a foggy mountain where altitude represents error (loss). Because the optimizer cannot see the entire landscape at once, it measures the slope right under its feet and steps downhill—a method called gradient descent.",
        "real_world": "Every modern AI model relies on gradient descent variants to tune internal weights. A tiny step size (learning rate) gets trapped in shallow ditches called local minima, while an oversized step size overshoots the valley floor and bounces wildly.",
        "try_prompt": "Drop a probe on a ridge, run with Step size 0.42, then restart on the same terrain with Step size 1.65 and toggle X-Ray to see why big stepszig-zag across the canyon.",
        "next_link": ("/missions/vector-compass/", "Next Mission: Vector Compass (Word Embeddings) →"),
        "lab_link": ("/labs/lidar-room-mapping/", "Explore Related Lab: LiDAR SLAM & A* Search →"),
    },
    {
        "id": "hand",
        "slug": "fool-the-hand",
        "name": "Fool the Hand",
        "kicker": "Guided AI Mission · Machine Learning · 3 min",
        "h1": "Fool the Hand: Shortcut Learning & Training Data Bias Game",
        "title": "Fool the Hand | Shortcut Learning & Training Bias AI Game",
        "description": "Test a one-question classifier and discover how AI picks up accidental training shortcuts. Free 3-minute browser activity for curious learners and classrooms.",
        "og_alt": "Fool the Hand interactive shortcut learning and training data bias game on Billy Loops.",
        "lead": "Inspect what an AI sorter actually noticed in its training examples—and craft a valid test case that slips right past its shortcut rule.",
        "styles": ["/assets/sorter.css?v=1"],
        "teaches": ["Shortcut learning", "Spurious correlations", "Training dataset bias", "Out-of-distribution testing"],
        "duration": "PT3M",
        "question_h2": "Why do AI models sometimes memorize the wrong shortcut?",
        "plain_concept": "Machine learning classifiers look for the easiest pattern that separates their training examples, even if that pattern is a coincidence. When every positive training photo shares an accidental background detail, the model locks onto that shortcut instead of the real concept.",
        "real_world": "Medical and hiring classifiers have famously failed in the real world after latching onto ruler marks, hospital fonts, or lighting backgrounds present in training batches. Diverse edge-case testing is the only way to catch shortcut learning before deployment.",
        "try_prompt": "Play the main round to spot the hidden shortcut rule, then switch to the Discover and Engineer tabs above the board to test how adding counter-examples repairs the classifier.",
        "next_link": ("/games/neural-racing/", "Next Mission: Neural Racing (Unseen Track Test) →"),
        "lab_link": ("/missions/ai-playground/", "Try Next: Train Your Own Classifier in AI Playground →"),
    },
    {
        "id": "sketch",
        "slug": "sketch-sense",
        "name": "Sketch Sense",
        "kicker": "Guided AI Mission · Computer Vision · 3 min",
        "h1": "Sketch Sense: Live Neural Network Drawing Classifier Game",
        "title": "Sketch Sense | Live Neural Network Drawing Classifier Game",
        "description": "Draw on a live pad and watch a browser neural network update its top guesses stroke by stroke. Explore how computer vision reads shapes and edge features.",
        "og_alt": "Sketch Sense live neural network drawing classifier mission on Billy Loops.",
        "lead": "Draw simple shapes on the canvas and watch the classifier's confidence bars shift in real time—then test which minimal strokes flip its top prediction.",
        "styles": ["/assets/sketch.css?v=1"],
        "teaches": ["Image classification", "Feature extraction", "Model confidence vs. accuracy", "Visual ambiguity"],
        "duration": "PT3M",
        "question_h2": "How does computer vision recognize a sketch stroke by stroke?",
        "plain_concept": "A vision network does not see objects with human common sense; it converts pixel strokes into curves, corners, and spatial proportions, then scores which training category matches best. A single extra line can swing confidence from 90% sun to 95% bicycle wheel.",
        "real_world": "Document scanners, handwriting readers, and road-sign detectors run similar feature pipelines. Because neural classifiers output high confidence even on ambiguous or unfinished inputs, human interfaces need clear confidence thresholds and fallback checks.",
        "try_prompt": "Draw a plain circle and watch the top guesses compete, then add one tiny detail at a time to find the minimum stroke that locks confidence above 95%.",
        "next_link": ("/missions/teach-billy-to-walk/", "Next Mission: Teach Billy to Walk (Balance Sim) →"),
        "lab_link": ("/missions/pixel-sabotage/", "Related Mission: Fool a Classifier in Pixel Sabotage →"),
    },
    {
        "id": "walk",
        "slug": "teach-billy-to-walk",
        "name": "Teach Billy to Walk",
        "kicker": "Guided AI Mission · Control & Evolution · 4 min",
        "h1": "Teach Billy to Walk: Reinforcement Balance & Wind Simulator",
        "title": "Teach Billy to Walk | AI Balance & Wind Control Browser Game",
        "description": "Help Billy stay upright while walking into sudden gusts of wind. Explore control policies, balance feedback loops, and real-world robustness in 4 minutes.",
        "og_alt": "Teach Billy to Walk balance and wind disturbance AI mission on Billy Loops.",
        "lead": "Tune stride and balance feedback so Billy walks steadily across calm ground—and survives sudden gusts of headwind without tipping over.",
        "styles": ["/assets/walk.css?v=1"],
        "teaches": ["Feedback control loops", "Policy robustness", "Sim-to-real disturbances", "Reinforcement learning intuition"],
        "duration": "PT4M",
        "question_h2": "Why do robot walkers stumble when real-world conditions shift?",
        "plain_concept": "A walking controller balances forward momentum against posture recovery—leaning into motion while correcting tilt before gravity wins. A gait tuned only for flat, windless floors often collapses the moment an unexpected push pushes its joints outside familiar angles.",
        "real_world": "Humanoid and quadruped robotics teams train controllers across thousands of randomized wind pushes, slippery tiles, and uneven payloads (domain randomization) so the robot learns recovery reflexes rather than one brittle choreography.",
        "try_prompt": "Find a fast stride that scores distance in calm air, then trigger the wind gust test and switch to the Discover tab to see how recovery damping trades top speed for stability.",
        "next_link": ("/missions/ai-playground/", "Next Mission: AI Playground (Star Map Classifier) →"),
        "lab_link": ("/labs/robotic-arm-ik/", "Explore Related Lab: 4-Joint Robotic Arm IK →"),
    },
    {
        "id": "playground",
        "slug": "ai-playground",
        "name": "AI Playground",
        "kicker": "Guided AI Mission · Classification · 3 min",
        "h1": "AI Playground: Train a Decision Boundary Classifier Live",
        "title": "AI Playground | Interactive Classifier Decision Boundary Game",
        "description": "Place training examples on an interactive star map and watch an AI classifier carve its decision boundary live—no camera, code, or account required.",
        "og_alt": "AI Playground interactive star-map classifier and decision boundary mission on Billy Loops.",
        "lead": "Drop your own labeled examples onto a 2D star map and watch the model redraw its decision boundary instantly—zero code, webcam, or sign-up needed.",
        "styles": ["/assets/playground.css?v=1"],
        "teaches": ["Supervised learning", "Decision boundaries", "Overfitting vs. generalization", "Class imbalance"],
        "duration": "PT3M",
        "question_h2": "How do your training examples shape an AI decision boundary?",
        "plain_concept": "In supervised learning, an AI draws a mathematical border (decision boundary) separating categories based purely on the labeled points you give it. Where data points are sparse or lopsided, the boundary guesses blindly—coloring whole regions based on a single outlier.",
        "real_world": "Spam filters, fraud detectors, and credit models all slice high-dimensional data with decision boundaries. Adding a handful of well-placed boundary examples near confusing edge cases improves accuracy far more than dumping thousands of duplicate easy examples.",
        "try_prompt": "Cluster all examples of one class tightly in a corner to see how much territory the rival class claims, then place two strategic border points to reshape the split.",
        "next_link": ("/missions/human-vs-ai/", "Next Mission: Human vs. AI (Habit Scanner Duel) →"),
        "lab_link": ("/missions/fool-the-hand/", "Related Mission: Spot Bias in Fool the Hand →"),
    },
    {
        "id": "duel",
        "slug": "human-vs-ai",
        "name": "Human vs. AI",
        "kicker": "Guided AI Mission · Sequential Prediction · 3 min",
        "h1": "Human vs. AI: Pattern Prediction & Habit Scanner Duel",
        "title": "Human vs. AI | Pattern Prediction & Habit Scanner Browser Game",
        "description": "Dodge an adaptive pattern scanner across nine quick rounds. Discover why humans struggle to act randomly and how predictive models spot subtle habits.",
        "og_alt": "Human vs. AI nine-round habit prediction duel on Billy Loops.",
        "lead": "Outsmart a live habit scanner over nine rounds—and see how quickly simple frequency tracking predicts 'random' human choices.",
        "styles": ["/assets/duel.css?v=feel1"],
        "teaches": ["Sequential pattern prediction", "Human randomness bias", "Transition probabilities", "Online adaptation"],
        "duration": "PT3M",
        "question_h2": "Why can tiny AI models predict 'random' human choices so easily?",
        "plain_concept": "When humans try to act unpredictably, we unconsciously avoid repeating the same move three times and alternate way too often. Even a tiny model counting two-move transitions spots those habits within a few turns and predicts your next dodge.",
        "real_world": "Autocomplete keyboards, recommendation feeds, and game AIs don't need mind-reading—they track short recent sequences (n-grams and context windows) where human behavior is surprisingly routine.",
        "try_prompt": "Play nine rounds following your gut instinct first, then inspect the Discover tab to see which exact transition habit gave your next move away.",
        "next_link": ("/games/loophole-bot/", "Next Mission: Loophole Bot (Reward Hacking) →"),
        "lab_link": ("/labs/how-llms-think/", "Go Deeper: Next-Token Odds in How LLMs Think →"),
    },
    {
        "id": "sculptor",
        "slug": "static-sculptor",
        "name": "Static Sculptor",
        "kicker": "Guided AI Mission · Diffusion Models · 4 min",
        "h1": "Static Sculptor: Interactive Diffusion & Guidance Scale Game",
        "title": "Static Sculptor | Interactive AI Diffusion & Guidance Sim",
        "description": "Turn pure visual static into structured cosmic art step by step. Experiment with denoising steps and discover what happens when guidance scale goes too high.",
        "og_alt": "Static Sculptor interactive diffusion denoising and guidance scale mission on Billy Loops.",
        "lead": "Carve recognizable patterns out of pure random noise—and test the sweet spot where prompt guidance sharpens detail before over-guidance burns the image.",
        "styles": ["/assets/wave.css?v=2"],
        "teaches": ["Diffusion denoising", "Classifier-free guidance scale", "Iterative refinement", "Artifact oversaturation"],
        "duration": "PT4M",
        "question_h2": "How do AI image generators turn pure static into a picture?",
        "plain_concept": "Diffusion models learn by watching clean images dissolve into TV static, then training a neural network to reverse that blur one tiny denoising step at a time. Guidance scale acts like a steering amplifier pushing each step harder toward your prompt.",
        "real_world": "Modern image and video generators expose guidance (CFG) and step sliders. Too little guidance leaves blurry dreamlike drift; cranking guidance too high oversaturates contrast and introduces crunchy unnatural artifacts.",
        "try_prompt": "Run a low-guidance sculpt first to observe soft drift, then push guidance past the recommended zone to spot the exact threshold where clean structure fractures.",
        "next_link": ("/missions/pixel-sabotage/", "Next Mission: Pixel Sabotage (Adversarial Edits) →"),
        "lab_link": ("/games/fix-the-prompt/", "Try Next: Fix the Prompt (Room Image Editing) →"),
    },
    {
        "id": "pixel",
        "slug": "pixel-sabotage",
        "name": "Pixel Sabotage",
        "kicker": "Guided AI Mission · Adversarial AI · 4 min",
        "h1": "Pixel Sabotage: Adversarial Attack Digit Classifier Game",
        "title": "Pixel Sabotage | Adversarial Pixel Edit AI Classifier Game",
        "description": "Flip up to 12 pixels to trick a neural digit recognizer while a human friend still reads the original number easily. Hands-on adversarial AI demo.",
        "og_alt": "Pixel Sabotage adversarial digit classifier browser puzzle on Billy Loops.",
        "lead": "You get just 12 pixel edits. Can you flip a digit classifier's confident answer while any human still reads the original number at a glance?",
        "styles": ["/assets/wave.css?v=2"],
        "teaches": ["Adversarial examples", "Classifier fragility", "Pixel sensitivity maps", "AI security testing"],
        "duration": "PT4M",
        "question_h2": "How can changing a few pixels fool an AI while humans read it fine?",
        "plain_concept": "Humans read a digit's overall shape, whereas pixel classifiers add up weighted brightness scores across dozens of narrow regions. Nudging just a few high-leverage pixels in the right direction pushes the math across a decision boundary without changing what people see.",
        "real_world": "Adversarial patches on stop signs, invisible watermark perturbations, and red-team safety tests all exploit high-sensitivity input spots. Building resilient vision systems requires adversarial training and multi-angle verification.",
        "try_prompt": "Solve your first sabotage in 12 edits or fewer, then challenge yourself to flip the classifier in under 6 edits by targeting pixels where two digits overlap.",
        "next_link": ("/missions/blind-mountain/", "Next Mission: Blind Mountain (Gradient Descent) →"),
        "lab_link": ("/missions/sketch-sense/", "Compare With: Stroke Features in Sketch Sense →"),
    },
    {
        "id": "compass",
        "slug": "vector-compass",
        "name": "Vector Compass",
        "kicker": "Guided AI Mission · Embeddings · 5 min",
        "h1": "Vector Compass: Word Embeddings & Semantic Math Puzzle",
        "title": "Vector Compass | Interactive Word Embeddings & Vector Puzzle",
        "description": "Navigate a star map of word meanings using cosine similarity clues, then solve semantic puzzles by adding and subtracting word direction arrows.",
        "og_alt": "Vector Compass interactive word embeddings and semantic vector puzzle on Billy Loops.",
        "lead": "Follow warmth and direction readings across embedding space to locate a hidden concept—then combine word arrows to see how AI does math on meaning.",
        "styles": ["/assets/wave.css?v=2", "/assets/wave-two.css?v=1"],
        "teaches": ["Word embeddings", "Vector similarity search", "Semantic analogies", "Retrieval-augmented generation foundations"],
        "duration": "PT5M",
        "question_h2": "How does AI turn word meanings into directions on a map?",
        "plain_concept": "AI models convert words and sentences into coordinates called embeddings, placing concepts that appear in similar contexts near each other in space. Because relationships line up as consistent directions, shifting an embedding along a 'royal' or 'plural' arrow lands near the matching word.",
        "real_world": "Semantic search engines, RAG document retrieval, and recommendation feeds rely on vector distance to find relevant passages even when exact keywords don't match—though nearby vectors can also confuse opposites that share identical sentence templates.",
        "try_prompt": "Triangulate the hidden star in under five hops using similarity scores, then test vector arrow addition on the second stage to see where meaning shifts land.",
        "next_link": ("/missions/forger-vs-detective/", "Next Mission: Forger vs. Detective (GAN Rivalry) →"),
        "lab_link": ("/labs/how-llms-think/", "Go Deeper: Token Attention in How LLMs Think →"),
    },
    {
        "id": "forger",
        "slug": "forger-vs-detective",
        "name": "Forger vs. Detective",
        "kicker": "Guided AI Mission · Generative Rivalry · 5 min",
        "h1": "Forger vs. Detective: Interactive GAN & Mode Collapse Game",
        "title": "Forger vs. Detective | Interactive GAN & Mode Collapse Game",
        "description": "Balance two rival AIs training each other on holographic stamps. Prevent mode collapse and keep all four designs alive in this 5-minute generative AI game.",
        "og_alt": "Forger vs. Detective interactive generative adversarial network game on Billy Loops.",
        "lead": "Coach a generator and a discriminator locked in a counterfeiting duel—and stop the forger from collapsing onto one lazy winning stamp design.",
        "styles": ["/assets/wave.css?v=2", "/assets/wave-two.css?v=1"],
        "teaches": ["Generative adversarial networks (GANs)", "Generator vs. discriminator dynamics", "Mode collapse", "Output diversity"],
        "duration": "PT5M",
        "question_h2": "What happens when two rival AIs train each other—and what is mode collapse?",
        "plain_concept": "In adversarial training, a Forger network invents synthetic samples while a Detective network learns to spot fakes, pushing both to improve. If the Detective grows too overpowering or leaves one blind spot, the Forger cheats by repeating a single safe output over and over—a failure called mode collapse.",
        "real_world": "Balancing quality against diversity remains a core challenge across generative image, audio, and synthetic-data pipelines: models rewarded solely for looking 'convincing' quickly lose variety and minority styles.",
        "try_prompt": "Let the Detective train way faster than the Forger to trigger mode collapse on purpose, then rebalance their learning pace until all four stamp designs survive simultaneously.",
        "next_link": ("/missions/fool-the-hand/", "Next Mission: Fool the Hand (Shortcut Learning) →"),
        "lab_link": ("/real-or-ai/", "Test Your Own Detective Eye: Play Daily Real or AI? →"),
    },
]


def extract_iklab_markup() -> tuple[str, str]:
    index_text = (ROOT / "index.html").read_text(encoding="utf-8")
    svg_start = index_text.index('<svg aria-hidden="true" width="0" height="0" style="position: absolute">')
    svg_end = index_text.index("</svg>", svg_start) + len("</svg>")
    svg_defs = index_text[svg_start:svg_end]

    dlg_start = index_text.index('<dialog id="ikLab"')
    cmd_start = index_text.index('<dialog id="cmdPalette"', dlg_start)
    dlg_end = index_text.rindex("</dialog>", dlg_start, cmd_start) + len("</dialog>")
    iklab_html = index_text[dlg_start:dlg_end]
    return svg_defs, iklab_html


def head_block(
    *,
    title: str,
    description: str,
    url: str,
    og_alt: str,
    stylesheets: list[str],
    schema_obj: dict,
) -> str:
    esc_title = html.escape(title, quote=True)
    esc_desc = html.escape(description, quote=True)
    esc_url = html.escape(url, quote=True)
    esc_alt = html.escape(og_alt, quote=True)
    css_links = "\n".join(f'  <link rel="stylesheet" href="{href}">' for href in stylesheets)
    schema_json = json.dumps(schema_obj, indent=2, ensure_ascii=False)
    schema_indented = "\n".join("  " + line for line in schema_json.splitlines())
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc_title}</title>
  <meta name="description" content="{esc_desc}">
  <link rel="canonical" href="{esc_url}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{esc_url}">
  <meta property="og:title" content="{esc_title}">
  <meta property="og:description" content="{esc_desc}">
  <meta property="og:image" content="{DEFAULT_OG_IMAGE}">
  <meta property="og:image:alt" content="{esc_alt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@billyloopsdev">
  <meta name="twitter:title" content="{esc_title}">
  <meta name="twitter:description" content="{esc_desc}">
  <meta name="twitter:image" content="{DEFAULT_OG_IMAGE}">
  <meta name="twitter:image:alt" content="{esc_alt}">
  <meta name="theme-color" content="#090d16">
  <link rel="icon" href="/assets/loop-icon.svg" type="image/svg+xml">
{css_links}
  <script type="application/ld+json">
{schema_indented}
  </script>
  <script type="module" src="/assets/page-view.js?v=1"></script>
</head>"""


def header_nav(active_section: str) -> str:
    return f"""  <header class="sp-header">
    <nav class="sp-nav" aria-label="Primary">
      <a href="/"><img src="/assets/billy-loops.svg" alt="Billy Loops" width="156" height="28"></a>
      <div class="sp-nav-links">
        <a href="/#daily-challenge">Daily challenge</a>
        <a href="/missions/"{ ' aria-current="page"' if active_section == 'missions' else '' }>Guided missions</a>
        <a href="/labs/"{ ' aria-current="page"' if active_section == 'labs' else '' }>AI Labs</a>
        <a href="/games/">Arcade</a>
        <a href="/teachers/">For teachers</a>
      </div>
    </nav>
  </header>"""


def footer_block() -> str:
    return """  <footer class="sp-footer">
    <div class="sp-footer-inner">
      <a href="/">Billy Loops home</a>
      <a href="/missions/">Guided missions</a>
      <a href="/labs/">Interactive AI labs</a>
      <a href="/games/">All AI games</a>
      <a href="/briefing/">Daily AI briefing</a>
      <a href="/teachers/">Classroom activities</a>
      <a href="/parents/">For parents</a>
      <a href="/page-privacy/">Page privacy</a>
    </div>
  </footer>"""


def render_lab_page(lab: dict, svg_defs: str, iklab_html: str) -> str:
    url = f"{ORIGIN}/labs/{lab['slug']}/"
    schema = {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        "name": lab["name"],
        "url": url,
        "description": lab["description"],
        "inLanguage": "en",
        "isAccessibleForFree": True,
        "learningResourceType": "Interactive simulation",
        "teaches": lab["teaches"],
    }
    head = head_block(
        title=lab["title"],
        description=lab["description"],
        url=url,
        og_alt=lab["og_alt"],
        stylesheets=LAB_STYLES,
        schema_obj=schema,
    )
    presets_html = []
    for idx, (btn_label, query) in enumerate(lab["presets"]):
        cls = "sp-btn primary" if idx == 0 else "sp-btn"
        id_attr = ' id="labToggle"' if idx == 0 else ""
        q_attr = f' data-lab-query="{html.escape(query, quote=True)}"' if query else ""
        presets_html.append(
            f'<button type="button"{id_attr} class="{cls}" data-open-lab="{lab["mode"]}"{q_attr}>{html.escape(btn_label)}</button>'
        )
    presets_joined = "\n            ".join(presets_html)
    lab_dialog = iklab_html.replace('data-mode="llm"', f'data-mode="{lab["mode"]}"', 1)

    return f"""{head}
<body class="standalone-page lab-standalone" data-lab-page="{lab['mode']}">
{svg_defs}
{header_nav('')}
  <main class="sp-main">
    <section class="sp-hero">
      <span class="sp-kicker">{html.escape(lab['kicker'])}</span>
      <h1>{html.escape(lab['h1'])}</h1>
      <p class="sp-lead">{html.escape(lab['lead'])}</p>
    </section>

    <section class="sp-lab-preview" aria-label="Interactive sandbox launcher">
      <canvas class="sp-art-canvas" width="720" height="400" data-art-kind="lab" data-art-id="{lab['art_idx']}" role="img" aria-label="{html.escape(lab['og_alt'], quote=True)}"></canvas>
      <div>
        <h2>Zero-Install Browser Sandbox</h2>
        <p>Runs 100% locally in your browser with no sign-up, API key, or data uploads. Export high-res PNG snapshots, 5-second clips, or shareable replay URLs directly from the lab toolbar.</p>
        <div class="sp-preset-row">
            {presets_joined}
            <button type="button" id="labPageCopyBtn" class="sp-btn">Copy Lab Link</button>
            <span id="labPageCopyStatus" role="status" class="sp-copy-status"></span>
        </div>
      </div>
    </section>

    <article class="sp-capsule" aria-labelledby="capsule-heading">
      <h2 id="capsule-heading">{html.escape(lab['question_h2'])}</h2>
      <p><strong>Plain-English Concept:</strong> {html.escape(lab['plain_concept'])}</p>
      <p><strong>Real-World AI Connection:</strong> {html.escape(lab['real_world'])}</p>
      <div class="sp-try-box">
        <h3>60-Second Experiment</h3>
        <p>{html.escape(lab['try_prompt'])}</p>
      </div>
    </article>

    <nav class="sp-next-dock" aria-label="Related experiments">
      <a class="sp-btn" href="{lab['related_mission'][0]}">{html.escape(lab['related_mission'][1])}</a>
      <a class="sp-btn" href="{lab['next_lab'][0]}">{html.escape(lab['next_lab'][1])}</a>
    </nav>
  </main>
{footer_block()}
{lab_dialog}
  <script type="module" src="/assets/lab-standalone.js?v=1"></script>
</body>
</html>
"""


def render_labs_hub() -> str:
    url = f"{ORIGIN}/labs/"
    title = "Interactive AI Labs | Visual LLM, Swarm & Robotics Sandboxes · Billy Loops"
    description = "Explore five free zero-dependency browser AI labs: self-attention and temperature sampling, decentralized swarms, neuroevolution, LiDAR SLAM, and 4-joint arm kinematics."
    schema = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Interactive AI Labs",
        "url": url,
        "description": description,
        "inLanguage": "en",
        "hasPart": [
            {
                "@type": "LearningResource",
                "name": lab["name"],
                "url": f"{ORIGIN}/labs/{lab['slug']}/",
            }
            for lab in LABS
        ],
    }
    head = head_block(
        title=title,
        description=description,
        url=url,
        og_alt="Billy Loops Interactive AI Labs collection covering language models, swarms, evolution, SLAM, and robotics.",
        stylesheets=["/assets/base.css?v=ux1", "/assets/standalone-pages.css?v=1"],
        schema_obj=schema,
    )
    cards = []
    for lab in LABS:
        cards.append(f"""      <a class="sp-card" href="/labs/{lab['slug']}/">
        <div>
          <canvas class="sp-art-canvas" width="720" height="400" data-art-kind="lab" data-art-id="{lab['art_idx']}" aria-hidden="true"></canvas>
          <h2>{html.escape(lab['name'])} →</h2>
          <p>{html.escape(lab['description'])}</p>
        </div>
        <span class="sp-kicker">Open Lab Sandbox</span>
      </a>""")
    cards_html = "\n".join(cards)
    return f"""{head}
<body class="standalone-page">
{header_nav('labs')}
  <main class="sp-main">
    <section class="sp-hero">
      <span class="sp-kicker">Billy Loops Interactive Labs · Zero Sign-Up</span>
      <h1>Interactive AI &amp; Robotics Browser Labs</h1>
      <p class="sp-lead">Hands-on visual simulations built so beginners, classrooms, and daily AI builders can inspect how attention, temperature, swarms, evolution, and robot mapping actually work under the hood.</p>
    </section>

    <section class="sp-grid" aria-label="All interactive labs">
{cards_html}
    </section>
  </main>
{footer_block()}
  <script type="module" src="/assets/lab-standalone.js?v=1"></script>
</body>
</html>
"""


def render_mission_page(m: dict) -> str:
    url = f"{ORIGIN}/missions/{m['slug']}/"
    schema = {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        "name": m["name"],
        "url": url,
        "description": m["description"],
        "inLanguage": "en",
        "isAccessibleForFree": True,
        "learningResourceType": "Interactive game",
        "timeRequired": m["duration"],
        "teaches": m["teaches"],
    }
    sheets = ["/assets/base.css?v=ux1", "/assets/missions.css?v=3", *m["styles"], "/assets/standalone-pages.css?v=1"]
    head = head_block(
        title=m["title"],
        description=m["description"],
        url=url,
        og_alt=m["og_alt"],
        stylesheets=sheets,
        schema_obj=schema,
    )
    return f"""{head}
<body class="standalone-page mission-standalone" data-mission-page="{m['id']}">
{header_nav('')}
  <main class="sp-main">
    <section class="sp-hero">
      <span class="sp-kicker">{html.escape(m['kicker'])}</span>
      <h1>{html.escape(m['h1'])}</h1>
      <p class="sp-lead">{html.escape(m['lead'])}</p>
    </section>

    <section class="sp-stage-shell" aria-label="Interactive mission workspace">
      <div class="sp-stage-toolbar">
        <div role="tablist" aria-label="Mission view" class="sp-tabs">
          <button id="view-play" type="button" role="tab" aria-selected="true" aria-controls="missionBody" data-view="play">Play</button>
          <button id="view-discover" type="button" role="tab" aria-selected="false" tabindex="-1" aria-controls="missionBody" data-view="discover">Discover</button>
          <button id="view-engineer" type="button" role="tab" aria-selected="false" tabindex="-1" aria-controls="missionBody" data-view="engineer">Engineer</button>
        </div>
        <div class="sp-toolbar-actions">
          <button type="button" id="missionReset" class="sp-btn">↻ Restart</button>
          <button type="button" id="missionLink" class="sp-btn">Copy Link</button>
          <span id="missionLinkStatus" role="status" class="sp-copy-status"></span>
        </div>
      </div>

      <div id="missionBody" class="sp-mission-body" role="tabpanel" aria-labelledby="view-play">
        <noscript>Enable JavaScript to play this interactive AI mission in your browser.</noscript>
      </div>

      <div id="missionShareBar" class="sp-share-bar" hidden>
        <span id="missionShareSummary" class="sp-share-summary">Mission complete!</span>
        <div class="sp-share-controls">
          <button type="button" id="missionCopyScore" class="sp-btn primary">Copy Zero-Spoiler Score</button>
          <button type="button" id="missionOpenCard" class="sp-btn">Save PNG Card</button>
          <span id="missionCopyStatus" role="status" class="sp-copy-status"></span>
        </div>
      </div>
    </section>

    <article class="sp-capsule" aria-labelledby="capsule-heading">
      <h2 id="capsule-heading">{html.escape(m['question_h2'])}</h2>
      <p><strong>Plain-English Concept:</strong> {html.escape(m['plain_concept'])}</p>
      <p><strong>Real-World AI Connection:</strong> {html.escape(m['real_world'])}</p>
      <div class="sp-try-box">
        <h3>60-Second Experiment</h3>
        <p>{html.escape(m['try_prompt'])}</p>
      </div>
    </article>

    <nav class="sp-next-dock" aria-label="Next steps">
      <a class="sp-btn" href="{m['next_link'][0]}">{html.escape(m['next_link'][1])}</a>
      <a class="sp-btn" href="{m['lab_link'][0]}">{html.escape(m['lab_link'][1])}</a>
    </nav>
  </main>
{footer_block()}
  <script type="module" src="/assets/mission-standalone.js?v=playready1"></script>
</body>
</html>
"""


def render_missions_hub() -> str:
    url = f"{ORIGIN}/missions/"
    title = "Guided AI Missions | 12 Free Interactive Machine Learning Games · Billy Loops"
    description = "Play 12 guided 3-to-5-minute browser missions teaching gradient descent, reward loopholes, shortcut bias, diffusion, adversarial attacks, and word embeddings."
    schema = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Guided AI Missions",
        "url": url,
        "description": description,
        "inLanguage": "en",
        "hasPart": [
            {
                "@type": "LearningResource",
                "name": m["name"],
                "url": f"{ORIGIN}/missions/{m['slug']}/",
            }
            for m in MISSIONS
        ],
    }
    head = head_block(
        title=title,
        description=description,
        url=url,
        og_alt="Billy Loops 12 Guided AI Missions teaching core machine learning concepts by playing.",
        stylesheets=["/assets/base.css?v=ux1", "/assets/standalone-pages.css?v=1"],
        schema_obj=schema,
    )

    all_cards = [
        *[(m["id"], f"/missions/{m['slug']}/", m["name"], m["description"], m["kicker"].split("·")[1].strip()) for m in MISSIONS],
        ("loophole", "/games/loophole-bot/", "Loophole Bot", "A bot keeps chasing coins forever. Fix the reward rule so Billy reaches the flag.", "Reward Hacking"),
        ("racing", "/games/neural-racing/", "Neural Racing", "Test whether an AI driver trained on an oval generalizes to unfamiliar S-curves.", "Neural Networks"),
    ]
    cards_markup = []
    for art_id, href, name, desc, topic in all_cards:
        cards_markup.append(f"""      <a class="sp-card" href="{href}">
        <div>
          <canvas class="sp-art-canvas" width="960" height="420" data-art-kind="mission" data-art-id="{art_id}" aria-hidden="true"></canvas>
          <h2>{html.escape(name)} →</h2>
          <p>{html.escape(desc)}</p>
        </div>
        <span class="sp-kicker">{html.escape(topic)}</span>
      </a>""")
    joined_cards = "\n".join(cards_markup)

    return f"""{head}
<body class="standalone-page">
{header_nav('missions')}
  <main class="sp-main">
    <section class="sp-hero">
      <span class="sp-kicker">12 Guided Missions · 3–5 Minutes Each · Zero Accounts</span>
      <h1>Guided AI Missions: Learn Core Concepts by Playing</h1>
      <p class="sp-lead">Each short mission pairs an interactive Play puzzle with Discover and Engineer tabs plus a plain-English concept breakdown—built for curious beginners, grades 6–12 classrooms, and AI practitioners.</p>
    </section>

    <section class="sp-grid" aria-label="All guided AI missions">
{joined_cards}
    </section>
  </main>
{footer_block()}
  <script type="module" src="/assets/lab-standalone.js?v=1"></script>
</body>
</html>
"""


def update_sitemap() -> list[str]:
    sitemap_path = ROOT / "sitemap.xml"
    tree = ET.parse(sitemap_path)
    existing = [node.text.strip() for node in tree.findall(".//{*}loc") if node.text]

    additions = [
        f"{ORIGIN}/labs/",
        *[f"{ORIGIN}/labs/{lab['slug']}/" for lab in LABS],
        f"{ORIGIN}/missions/",
        *[f"{ORIGIN}/missions/{m['slug']}/" for m in MISSIONS],
    ]

    final_urls = list(existing)
    for u in additions:
        if u not in final_urls:
            final_urls.append(u)

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        *[f"  <url><loc>{u}</loc></url>" for u in final_urls],
        "</urlset>",
        "",
    ]
    sitemap_path.write_text("\n".join(lines), encoding="utf-8")
    return final_urls


def main() -> None:
    svg_defs, iklab_html = extract_iklab_markup()

    labs_dir = ROOT / "labs"
    labs_dir.mkdir(parents=True, exist_ok=True)
    (labs_dir / "index.html").write_text(render_labs_hub(), encoding="utf-8")
    for lab in LABS:
        out = labs_dir / lab["slug"] / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(render_lab_page(lab, svg_defs, iklab_html), encoding="utf-8")

    missions_dir = ROOT / "missions"
    missions_dir.mkdir(parents=True, exist_ok=True)
    (missions_dir / "index.html").write_text(render_missions_hub(), encoding="utf-8")
    for m in MISSIONS:
        out = missions_dir / m["slug"] / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(render_mission_page(m), encoding="utf-8")

    urls = update_sitemap()
    print(f"[ok] Generated 17 static lab/mission pages + hubs. sitemap.xml now has {len(urls)} URLs.")


if __name__ == "__main__":
    main()
