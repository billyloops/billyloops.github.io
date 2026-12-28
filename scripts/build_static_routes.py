#!/usr/bin/env python3
"""
Billy Loops — Zero-Dependency Static SEO & Social Route Generator
Generates dedicated, crawlable HTML landing pages with rich Open Graph / X Cards,
JSON-LD structured data, live animated canvas previews, and an expanded sitemap.xml.

Usage:
  python -B scripts/build_static_routes.py          # Generate all static routes + sitemap.xml
  python -B scripts/build_static_routes.py --check  # Verify disk matches generator output
"""

from __future__ import annotations

import argparse
import html
import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://billyloops.com"

CLASSFUL_LOOPHOLE = "https://classful.com/product/ai-literacy-game-sub-plan-loophole-bot-with-lumi-grades-6-8/"
CLASSFUL_RACING = "https://classful.com/product/neural-racing-ai-lab-sensor-experiment-graphing-data-analysis-grades-6-9/"
CLASSFUL_BUNDLE = "https://classful.com/product/ai-games-bundle-loophole-bot-neural-racing-2-printable-stem-lessons-for-grades-6-8/"

EXISTING_GAME_ROUTES = [
    {
        "slug": "wingman",
        "url": f"{SITE}/games/wingman/",
        "title": "Wingman AI",
        "chip": "Imitation Learning · 3D Flight",
        "time": "5 min",
        "summary": "Fly a neon cyber-canyon while a live neural network learns from your controls, adapts to crosswinds with coaching, and races you head-to-head.",
    },
    {
        "slug": "loophole-bot",
        "url": f"{SITE}/games/loophole-bot/",
        "title": "Loophole Bot",
        "chip": "Reward Hacking · Grades 6–8",
        "time": "3 min",
        "summary": "Billy found a way to score points forever without reaching the flag. Change one reward rule to fix the loophole—includes a free printable warm-up.",
    },
    {
        "slug": "fix-the-prompt",
        "url": f"{SITE}/games/fix-the-prompt/",
        "title": "Fix the Prompt",
        "chip": "Prompt Engineering · Visual Remix",
        "time": "3 min",
        "summary": "Can you give Billy’s living room a cozy makeover without remodeling the walls? Compare the photos, lock constraints, and fix the AI prompt.",
    },
    {
        "slug": "neural-racing",
        "url": f"{SITE}/games/neural-racing/",
        "title": "Neural Racing",
        "chip": "Neural Networks · Transfer",
        "time": "3 min",
        "summary": "Your AI driver mastered the oval track. Test whether its 5-sensor neural network survives unseen S-curves and faulty sensors.",
    },
]

LABS = [
    {
        "slug": "how-llms-think",
        "mode": "llm",
        "art_idx": 1,
        "accent": "#80aaff",
        "chip": "Language Models · Attention & Sampling",
        "time": "4 min",
        "name": "How LLMs Think",
        "headline_plain": "How LLMs",
        "headline_em": "Think",
        "seo_title": "How LLMs Think — Interactive Self-Attention, Temperature & Top-P Lab | Billy Loops",
        "description": "Explore how large language models tokenize text, connect words across 3 self-attention heads, and pick the next token using Temperature, Top-P, and Shannon entropy.",
        "og_image": "/assets/prism-loop-card.jpg",
        "og_alt": "Billy Loops How LLMs Think interactive self-attention and next-token probability sandbox.",
        "launch_href": "/#lab=llm",
        "launch_label": "Open Live LLM Sandbox",
        "stage_caption": "Live study: 3-head RGB Prism attention & next-token probability distribution.",
        "steps": [
            ("01 · Trace Attention", "Inspect 3 Attention Heads + RGB Prism", "Tap any prompt token to see how Context (H1), Grammar (H2), and Meaning (H3) weigh earlier words before predicting what comes next."),
            ("02 · Fork Greedy vs. Creative", "Compare Temp 0.20 vs. Temp 1.40", "Split the decoder into two side-by-side branches on the exact same prompt to watch where creative sampling diverges from greedy choices."),
            ("03 · Trim the Long Tail", "Slide Top-P & Watch Shannon Entropy", "Lower Top-P from 1.00 to 0.45 to cut unlikely tokens out of the candidate pool and see uncertainty drop in real time."),
        ],
        "how_title": "What This Simulation Makes Visible",
        "how_paragraphs": [
            "Language models do not plan whole paragraphs in advance. At each step, they break text into tokens, weigh relationships between tokens using self-attention, and output a probability score for every candidate next word.",
            "Temperature reshapes that probability curve before rolling the dice: low temperature sharpens the top choice for predictable answers, while high temperature flattens the curve so surprising words get picked more often.",
        ],
        "bullets": [
            ("Tokenization:", "Why spacing, punctuation, and word pieces change what a model sees."),
            ("Multi-Head Self-Attention:", "How separate heads track grammar, pronouns, and topic clues simultaneously."),
            ("Top-P & Entropy:", "How nucleus filtering blocks nonsensical tail tokens while preserving variety."),
        ],
        "real_world": "Every modern AI chat assistant, coding copilot, and on-device text summarizer runs this exact next-token sampling loop under the hood.",
        "classroom_prompt": "Run the same starter sentence three times at Temperature 0.20 and three times at Temperature 1.40. When is unpredictability helpful (brainstorming stories), and when is it dangerous (medical or factual lookups)?",
        "standards": "AI4K12 Big Idea 2 (Representation & Reasoning) · CSTA 2-AP-13 / 3A-AP-16",
    },
    {
        "slug": "swarm",
        "mode": "swarm",
        "art_idx": 0,
        "accent": "#55deff",
        "chip": "Multi-Agent Robotics · Emergent Behavior",
        "time": "3 min",
        "name": "Decentralized Swarm Playground",
        "headline_plain": "Decentralized",
        "headline_em": "Swarm Lab",
        "seo_title": "Decentralized Swarm Playground — 52-Bot Boids & Robotics Simulator | Billy Loops",
        "description": "Guide 52 autonomous bots through user-drawn walls and narrow doorways using local separation, alignment, and goal pull—no central controller required.",
        "og_image": "/assets/cobalt-loop-card.jpg",
        "og_alt": "Billy Loops Decentralized Swarm Playground with 52 autonomous bots navigating a bottleneck.",
        "launch_href": "/#lab=swarm",
        "launch_label": "Launch 52-Bot Swarm Lab",
        "alt_href": "/#challenge=swarm-v1.0.46",
        "alt_label": "Try 4-Second Spacing Challenge",
        "stage_caption": "Live study: 52 autonomous agents steering with local neighbor rules only.",
        "steps": [
            ("01 · Beat the 4-Second Gap", "Test 46% vs. 42% Bot Spacing", "On the fixed Monday course, 46% spacing jams at 51/52 bots—tightening to 42% lets all 52 bots clear the doorway cleanly."),
            ("02 · Draw Custom Obstacles", "Sketch Funnels, Walls & Choke Points", "Draw barriers directly on the arena floor to see how decentralized agents route around dead ends or trap themselves in concave pockets."),
            ("03 · Tune Local Weights", "Balance Separation, Alignment & Goal Pull", "Push goal pull too high and bots gridlock at the doorway; boost separation so neighbors yield and form smooth lanes."),
        ],
        "how_title": "How 52 Bots Coordinate Without a Boss",
        "how_paragraphs": [
            "Inspired by Craig Reynolds's Boids and warehouse swarm robotics, no single bot in this lab sees the whole map or gives orders to the group.",
            "Instead, every bot blends three simple local forces sixty times per second: push away from crowding neighbors (separation), match nearby heading (alignment), and lean toward the beacon (goal pull).",
        ],
        "bullets": [
            ("Faster-Is-Slower Paradox:", "Why rushing harder toward a narrow exit causes worse traffic jams."),
            ("Emergent Lane Formation:", "How tiny spacing adjustments turn a gridlocked crowd into a steady stream."),
            ("Zero Single Point of Failure:", "If five bots get blocked, the remaining 47 adapt automatically."),
        ],
        "real_world": "Used in autonomous drone light shows, warehouse fulfillment fleets, search-and-rescue micro-robots, and stadium evacuation modeling.",
        "classroom_prompt": "Why did lowering spacing or easing goal pull get MORE bots through the doorway in four seconds? Where do humans experience the exact same bottleneck effect?",
        "standards": "NGSS MS-ETS1-4 (Iterative Modeling) · CSTA 2-DA-09 (Simulations) · AI4K12 Big Idea 1",
    },
    {
        "slug": "neuroevolution",
        "mode": "evolve",
        "art_idx": 2,
        "accent": "#c292ff",
        "chip": "Evolutionary AI · Neural Controllers",
        "time": "4 min",
        "name": "LiDAR Neuroevolution Lab",
        "headline_plain": "LiDAR",
        "headline_em": "Neuroevolution",
        "seo_title": "LiDAR Neuroevolution Lab — Evolve 28 Neural Network Rovers in Browser | Billy Loops",
        "description": "Watch 28 autonomous rovers evolve a 5-to-6-to-2 neural network from random noise using five LiDAR distance rays, fitness selection, and mutation.",
        "og_image": "/assets/living-loop-card.jpg",
        "og_alt": "Billy Loops LiDAR Neuroevolution Lab showing 28 rovers evolving neural steering lines.",
        "launch_href": "/#lab=evolve",
        "launch_label": "Open Neuroevolution Lab",
        "stage_caption": "Live study: 28 rovers feeding 5 LiDAR distance rays into evolved 5→6→2 networks.",
        "steps": [
            ("01 · Generation 1 Chaos", "Watch Random Weights Crash Immediately", "Generation 1 starts with completely random neural weights—most rovers spin or hit the first wall, except one or two lucky survivors."),
            ("02 · Mutate the Champions", "Advance Generations & Track Fitness", "Top finishers pass mutated copies of their 5→6→2 weight matrices to the next 28 rovers, rapidly discovering smooth cornering."),
            ("03 · Reshape the Track", "Test Overfitting vs. True Driving Skill", "Change the course geometry mid-run to see whether your evolved champion actually learned obstacle avoidance or just memorized turns."),
        ],
        "how_title": "Learning Without Backpropagation or Labeled Data",
        "how_paragraphs": [
            "Nobody gives these rovers human driving demonstrations. Each rover has five forward LiDAR distance rays feeding six hidden neurons and two outputs: steering angle and throttle.",
            "Neuroevolution searches for good weights the way biology adapts: test 28 variations in parallel, keep the networks that travel farthest safely, and add small random mutations each generation.",
        ],
        "bullets": [
            ("Sensor-to-Action Policy:", "Five numbers in (wall distances), two control signals out (turn + speed)."),
            ("Exploration vs. Exploitation:", "Too little mutation stalls progress; too much mutation breaks winning drivers."),
            ("Distribution Shift:", "Why an AI trained on gentle curves can still fail on a sudden hairpin."),
        ],
        "real_world": "Applied in robotics locomotion, aerodynamic design, game AI testing, and reinforcement learning where clean human labels do not exist.",
        "classroom_prompt": "Record how many generations it takes for half the fleet to finish a lap. What happens if mutation rate is set to zero—or cranked all the way up?",
        "standards": "NGSS MS-LS4-4 (Selection & Adaptation Parallels) · AI4K12 Big Idea 3 (Machine Learning)",
    },
    {
        "slug": "lidar-slam",
        "mode": "slam",
        "art_idx": 3,
        "accent": "#54eabb",
        "chip": "Robotics Mapping · Occupancy Grids & A*",
        "time": "4 min",
        "name": "LiDAR Room Mapping & A* Lab",
        "headline_plain": "LiDAR Mapping",
        "headline_em": "& A* Planner",
        "seo_title": "LiDAR Room Mapping & A* Pathfinding Lab — Interactive Browser SLAM | Billy Loops",
        "description": "See through a robot's 56-ray LiDAR scanner as it builds an occupancy grid map from scratch, detects unexplored frontiers, and plans shortest A* routes.",
        "og_image": "/assets/billy-loops-card.jpg",
        "og_alt": "Billy Loops LiDAR Room Mapping and A-star pathfinding occupancy grid simulation.",
        "launch_href": "/#lab=slam",
        "launch_label": "Open LiDAR & A* Lab",
        "stage_caption": "Live study: 56-ray LiDAR sweep updating free cells, walls, and real-time A* paths.",
        "steps": [
            ("01 · Fog of War to Map", "Sweep 56 Laser Rays Through Doorways", "Start in an unknown dark room and watch laser returns carve white free-space corridors and crisp wall cells into the occupancy grid."),
            ("02 · Chase Frontiers", "Watch Autonomous Exploration Pick Targets", "Frontier cells sit on the border between known free floor and unknown darkness—giving the robot smart places to check next."),
            ("03 · Block a Hallway Live", "Force Real-Time A* Re-Planning", "Drop a new wall across the planned path and watch A* immediately compute the next shortest collision-free route around it."),
        ],
        "how_title": "How Robots Navigate Rooms They Have Never Seen",
        "how_paragraphs": [
            "Autonomous robots cannot use GPS indoors. Instead, they divide the floor into a grid of tiny squares: unknown, free, or occupied wall—updating each cell as 56 laser rays bounce back.",
            "To move efficiently, the A* (A-star) algorithm combines distance traveled so far with an estimated straight-line distance to the goal, finding optimal detours in milliseconds.",
        ],
        "bullets": [
            ("Raycasting & Occlusion:", "Why sensors cannot see around corners until the robot physically peeks past a doorway."),
            ("Frontier Exploration:", "How a robot systematically clears a building without wandering in circles."),
            ("A* Heuristic Search:", "Why A* explores far fewer dead-end tiles than blind breadth-first search."),
        ],
        "real_world": "Powers robot vacuums mapping your living room, hospital delivery carts, planetary rovers, and self-driving vehicle obstacle grids.",
        "classroom_prompt": "Compare human vision in a dark house with a flashlight to the robot's 56-ray LiDAR grid. Why must the robot leave a safety buffer around wall cells when planning A* turns?",
        "standards": "CSTA 3A-AP-15 / 3B-AP-10 (Graph Search & Heuristics) · AI4K12 Big Idea 1 (Perception)",
    },
    {
        "slug": "robot-arm-ik",
        "mode": "arm",
        "art_idx": 4,
        "accent": "#ff9465",
        "chip": "Robotics Control · Inverse Kinematics",
        "time": "4 min",
        "name": "Inverse Kinematics Arm Lab",
        "headline_plain": "Robot Arm",
        "headline_em": "Inverse Kinematics",
        "seo_title": "Inverse Kinematics Robot Arm Lab — Interactive 4-Joint IK Simulator | Billy Loops",
        "description": "Control a 4-joint robotic arm in real time. Explore how inverse kinematics solves joint angles to reach targets, avoid obstacles, and stack cubes.",
        "og_image": "/assets/hero-poster.jpg",
        "og_alt": "Billy Loops 4-joint Inverse Kinematics Robot Arm simulation reaching for a target cube.",
        "launch_href": "/#lab=arm",
        "launch_label": "Open 4-Joint Robot Arm Lab",
        "stage_caption": "Live study: 4-hinge kinematic chain solving joint angles for a target grip pose.",
        "steps": [
            ("01 · Drag the Target", "Watch Four Hinges Solve Together", "Move the target point anywhere in the workspace and see shoulder, elbow, forearm, and wrist angles update smoothly at 60 FPS."),
            ("02 · Find the Reach Limit", "Test Workspace Boundaries & Singularities", "Pull the target beyond the arm's total link length or tucked tight against its base to spot mechanical dead zones."),
            ("03 · Stack Around Obstacles", "Pick, Clear Barriers & Place Cubes", "Coordinate reach trajectory and wrist posture so the gripper picks up cubes cleanly without elbow collisions."),
        ],
        "how_title": "Forward vs. Inverse Kinematics in Plain English",
        "how_paragraphs": [
            "Forward kinematics is easy math: if you know all four motor angles, simple trigonometry tells you where the claw ends up. Real robots face the opposite problem—you know where the cube sits, and need the motor angles that put the claw there.",
            "Because four joints offer multiple ways to touch the same point (elbow-up vs. elbow-down), an inverse kinematics (IK) solver iteratively nudges every hinge toward the goal while respecting joint limits and obstacles.",
        ],
        "bullets": [
            ("Degrees of Freedom (4-DOF):", "Why extra joints let an arm reach around an obstacle instead of getting blocked."),
            ("Kinematic Workspace:", "The exact dome of reachable points defined by link lengths and hinge stops."),
            ("Smooth Convergence:", "How iterative solvers prevent violent jerky motor swings."),
        ],
        "real_world": "Used every millisecond inside surgical robots, factory assembly arms, prosthetic limbs, and 3D character animation rigs.",
        "classroom_prompt": "Hold your own shoulder still and touch the same spot on your desk with your elbow high versus elbow low. How does a robot arm choose which posture is safer near an obstacle?",
        "standards": "NGSS HS-ETS1-2 (Engineering Constraints) · CSTA 3A-CS-02 · Robotics & Physical Computing",
    },
]

MISSIONS = [
    {
        "slug": "fool-the-hand",
        "id": "hand",
        "num": "01",
        "accent": "#78dfff",
        "chip": "Shortcut Learning · Decision Trees",
        "time": "3 min",
        "name": "Fool the Hand",
        "headline_plain": "Fool the",
        "headline_em": "Hand",
        "seo_title": "Fool the Hand — Free Shortcut Learning & AI Bias Game | Billy Loops",
        "description": "Trick a robot sorter into making a mistake, see why its one-question decision tree took a lazy shortcut, and fix its training set with one counterexample.",
        "og_image": "/assets/hand-rest.webp",
        "summary": "Trick a robot sorter into picking a lazy shortcut rule—then repair its decision tree with a single counterexample.",
        "steps": [
            ("01 · Play", "Spot the Robot's Lazy Rule", "Test parts on the conveyor and catch the exact combination where the robot confidently makes the wrong call."),
            ("02 · Discover", "Inspect the Tied Training Examples", "See why two sensor features tied on the small starter dataset—causing the classifier to latch onto color instead of damage."),
            ("03 · Engineer", "Fix the Model With One Counterexample", "Add the single missing training example that breaks the tie and teaches the sorter the real rule."),
        ],
        "concept_title": "Shortcut Learning (Clever Hans Effect in AI)",
        "concept_body": "Machine learning models always look for the easiest pattern that separates their training examples. If every broken item in training happens to be red, a simple model will just reject red items—failing the moment a broken blue item arrives.",
        "real_world": "Medical X-ray models have famously cheated by reading hospital ruler marks in the corner of scans instead of actual illness—until researchers balanced the training data.",
        "classroom_prompt": "Why wasn't adding ten more examples of what the robot ALREADY knew as helpful as adding one counterexample that broke its shortcut?",
    },
    {
        "slug": "sketch-sense",
        "id": "sketch",
        "num": "03",
        "accent": "#71f8c8",
        "chip": "Computer Vision · Neural Layers",
        "time": "3 min",
        "name": "Sketch Sense",
        "headline_plain": "Sketch",
        "headline_em": "Sense",
        "seo_title": "Sketch Sense — Interactive Neural Network Drawing Classifier Game | Billy Loops",
        "description": "Draw shapes in your browser and watch an offline 16x16 neural network with 32 hidden ReLU neurons classify your strokes—then switch individual neurons off.",
        "og_image": "/assets/prism-loop-card.jpg",
        "summary": "Draw shapes live while a 16×16 ReLU neural network scores six guesses—then switch off individual hidden neurons to flip its answer.",
        "steps": [
            ("01 · Play", "Test 5-Point vs. 6-Point Stars", "Draw a five-point star, then a six-point star, and watch why one shape cleanly registers as Star while the other confuses the Sun detectors."),
            ("02 · Discover", "Scrub Strokes & Inspect 32 Hidden Neurons", "Replay your drawing stroke by stroke on the 16×16 pixel grid and tap individual hidden ReLU units to see what features light them up."),
            ("03 · Engineer", "Ablate Top Supporter Neurons", "Switch off the top two hidden neurons supporting Star without changing a single pixel of your drawing—and watch the softmax prediction flip."),
        ],
        "concept_title": "How Pixel Grids Become Softmax Probabilities",
        "concept_body": "Sketch Sense centers your strokes onto a 256-pixel (16×16) grid, feeds them through 32 hidden ReLU feature detectors trained on 12,000 synthetic sketches, and converts logits into percentages across six labels.",
        "real_world": "Handwriting recognition on tablets, check-deposit readers in banking apps, and mechanistic interpretability research (turning neurons off to prove what they do).",
        "classroom_prompt": "When a six-point star gets called a Sun, is the neural network 'broken,' or did its training generator teach it a narrow definition of stars?",
    },
    {
        "slug": "teach-billy-to-walk",
        "id": "walk",
        "num": "04",
        "accent": "#ffb477",
        "chip": "Evolutionary Control · Robustness",
        "time": "4 min",
        "name": "Teach Billy to Walk",
        "headline_plain": "Teach Billy",
        "headline_em": "to Walk",
        "seo_title": "Teach Billy to Walk — AI Locomotion & Wind Robustness Game | Billy Loops",
        "description": "Train Billy across generations to walk four meters upright, then test whether a calm-weather gait survives a surprise gust of wind on step seven.",
        "og_image": "/assets/character/homepage-hero-og.jpg",
        "summary": "Evolve a steady walking gait across five generations, then stress-test Billy against an unexpected gust of wind.",
        "steps": [
            ("01 · Play", "Train Five Generations of Strides", "Watch early wobbly falls evolve into a balanced four-meter walk on calm ground."),
            ("02 · Discover", "Trigger the Step-Seven Wind Gust", "Compare the calm run side-by-side against a sudden crosswind to see why brittle gaits tip over."),
            ("03 · Engineer", "Tune Stride Pace for Stability", "Adjust gait cadence so Billy trades fragile top speed for recovery balance when pushed."),
        ],
        "concept_title": "Sim-to-Real Gap & Out-of-Distribution Shocks",
        "concept_body": "Controllers optimized purely for a calm, flat simulator often exploit razor-thin balance margins. Introducing disturbances (domain randomization) forces policies to keep recovery margin.",
        "real_world": "Humanoid and quadruped robots learning to walk over icy sidewalks, wet floors, and sudden shoves outside clean laboratory mats.",
        "classroom_prompt": "Why does training in slightly messy, windy conditions produce a better real-world robot walker than training in a perfect room?",
    },
    {
        "slug": "ai-playground",
        "id": "playground",
        "num": "05",
        "accent": "#92e4ff",
        "chip": "Classification · Nearest Neighbors",
        "time": "3 min",
        "name": "AI Playground",
        "headline_plain": "AI",
        "headline_em": "Playground",
        "seo_title": "AI Playground — Interactive k-Nearest Neighbors Classifier Game | Billy Loops",
        "description": "Place suns and moons on an interactive star map to sculpt live classification boundaries and compare 1-neighbor vs. 3-neighbor voting.",
        "og_image": "/assets/cobalt-loop-card.jpg",
        "summary": "Place suns and moons on a star map to sculpt live decision boundaries and compare 1-neighbor vs. 3-neighbor voting.",
        "steps": [
            ("01 · Play", "Paint Training Examples on the Star Map", "Drop sun and moon markers to teach the map which territories belong to each class and classify all six target stars."),
            ("02 · Discover", "Inspect Neighbor Distance Votes", "Tap any test star to see the exact nearby training points casting votes for its predicted label."),
            ("03 · Engineer", "Switch From k=1 to k=3 Neighbors", "See how majority voting across three neighbors smooths out noisy single-point islands."),
        ],
        "concept_title": "k-Nearest Neighbors (k-NN) & Decision Boundaries",
        "concept_body": "Not every AI needs millions of neural weights. A nearest-neighbor classifier predicts a new point's label by checking the closest known examples on the map—making every training point visibly bend the boundary.",
        "real_world": "Recommendation engines ('listeners near your taste profile'), anomaly detection, and vector similarity search in modern RAG systems.",
        "classroom_prompt": "When one noisy outlier example sits inside the opposite territory, what changes on the map when you switch from 1 neighbor to 3 neighbors?",
    },
    {
        "slug": "human-vs-ai",
        "id": "duel",
        "num": "06",
        "accent": "#ff97ce",
        "chip": "Pattern Prediction · Game Theory",
        "time": "3 min",
        "name": "Human vs. AI",
        "headline_plain": "Human",
        "headline_em": "vs. AI",
        "seo_title": "Human vs. AI — Can You Outsmart a Pattern-Learning Scanner? | Billy Loops",
        "description": "Play nine quick rounds against an adaptive scanner that learns your habits in real time—then inspect its memory table and test why humans struggle to act random.",
        "og_image": "/assets/game-night-new.webp",
        "summary": "Slip past an adaptive pattern scanner five times in nine rounds—and discover why humans are surprisingly predictable when trying to act random.",
        "steps": [
            ("01 · Play", "Nine Rounds Against a Habit Tracker", "Pick lanes to evade the scanner while it updates conditional probabilities from your recent move sequences."),
            ("02 · Discover", "Replay What Tipped Off the AI", "Step through each round's prediction log to see the exact alternating or repeat habit the model caught."),
            ("03 · Engineer", "Adjust the AI's Memory Depth", "Change how many past moves the predictor remembers and observe when shorter or deeper context wins."),
        ],
        "concept_title": "Sequence Prediction & the Illusion of Human Randomness",
        "concept_body": "When people try to be unpredictable, we over-alternate (Left-Right-Left) and avoid streaks. Even a tiny sequence model counting 2-move transitions quickly spots those habits.",
        "real_world": "Autocomplete keyboards, fraud behavioral scoring, sports play-call tendencies, and branch predictors inside CPU chips.",
        "classroom_prompt": "Why do humans almost never pick the same lane four times in a row when trying to be 'random,' even though real coin flips streak all the time?",
    },
    {
        "slug": "blind-mountain",
        "id": "mountain",
        "num": "10",
        "accent": "#57f9d0",
        "chip": "Optimization · Gradient Descent",
        "time": "4 min",
        "name": "Blind Mountain",
        "headline_plain": "Blind",
        "headline_em": "Mountain",
        "seo_title": "Blind Mountain — Interactive Gradient Descent & Optimization Game | Billy Loops",
        "description": "Launch a probe into thick mountain fog and find the deepest hidden valley in 24 steps—an interactive game teaching gradient descent, learning rate, and local minima.",
        "og_image": "/assets/living-loop-card.jpg",
        "summary": "Guide a probe through mountain fog using local slope readings to find the deepest valley in 24 steps without getting trapped in shallow craters.",
        "steps": [
            ("01 · Play", "Follow Local Slope in Thick Fog", "You cannot see the whole terrain—only the tilt under your probe's feet. Reach the lowest elevation before your 24-step budget runs out."),
            ("02 · Discover", "Reveal the False Local Valleys", "Lift the fog after your run to see whether your probe settled into a shallow false crater instead of the true global minimum."),
            ("03 · Engineer", "Tune Step Size (Learning Rate) & Momentum", "Too tiny a step wastes your budget on the hillside; too huge a step overshoots and bounces right out of the valley."),
        ],
        "concept_title": "Gradient Descent: The Engine Behind Modern AI Training",
        "concept_body": "Training a neural network means minimizing error across a hilly loss landscape you cannot see all at once. Gradient descent measures which direction slopes downhill and steps proportionally to the learning rate.",
        "real_world": "Every deep learning training run—from speech recognizers to frontier language models—uses variants of gradient descent and momentum (like Adam) to descend loss valleys.",
        "classroom_prompt": "If you were blindfolded on a bumpy golf course trying to find the lowest bunker in 20 steps, how would you combine big exploratory strides with smaller finishing steps?",
    },
    {
        "slug": "static-sculptor",
        "id": "sculptor",
        "num": "08",
        "accent": "#bfa2ff",
        "chip": "Generative AI · Diffusion & Guidance",
        "time": "4 min",
        "name": "Static Sculptor",
        "headline_plain": "Static",
        "headline_em": "Sculptor",
        "seo_title": "Static Sculptor — Interactive Diffusion Image Generation Game | Billy Loops",
        "description": "Turn pure TV static into crisp cosmic art step by step, and discover what happens when diffusion guidance scale is tuned too low or pushed into fried overdrive.",
        "og_image": "/assets/prism-loop-card.jpg",
        "summary": "Carve recognizable cosmic scenes out of pure random noise and find the sweet spot for classifier-free guidance before contrast burns out.",
        "steps": [
            ("01 · Play", "Denoise Static Into Signal", "Step through iterative denoising passes as vague clouds of pixels lock into structured shapes."),
            ("02 · Discover", "Compare Noise Schedules & Seeds", "See how the earliest steps decide big composition while final steps sharpen fine edges."),
            ("03 · Engineer", "Test Guidance Overdrive", "Crank guidance too low and the image drifts vaguely; crank it too high and oversaturated artifacts burn the frame."),
        ],
        "concept_title": "How Diffusion Models Paint by Removing Noise",
        "concept_body": "Image and video generators learn by destroying real pictures with Gaussian static, then training a neural network to predict and subtract a tiny bit of that static at each step while steering toward your text prompt.",
        "real_world": "Modern AI image generators, video synthesis tools, audio restoration, and protein-structure diffusion in biology.",
        "classroom_prompt": "Why does starting from a different random noise seed produce a completely new layout even when the text prompt and guidance setting stay identical?",
    },
    {
        "slug": "pixel-sabotage",
        "id": "pixel",
        "num": "09",
        "accent": "#ff98c3",
        "chip": "AI Security · Adversarial Examples",
        "time": "4 min",
        "name": "Pixel Sabotage",
        "headline_plain": "Pixel",
        "headline_em": "Sabotage",
        "seo_title": "Pixel Sabotage — Adversarial Machine Learning Vision Game | Billy Loops",
        "description": "Fool a confident digit classifier using at most 12 tiny pixel edits while keeping the number completely readable to human eyes.",
        "og_image": "/assets/billy-loops-card.jpg",
        "summary": "Flip a digit classifier's confident answer within a 12-pixel edit budget—while a human friend sitting next to you still reads the original number.",
        "steps": [
            ("01 · Play", "Break the Classifier in 12 Edits", "Tap high-leverage pixels to drain confidence in the true digit and push a rival digit into first place."),
            ("02 · Discover", "Reveal Sensitivity Heatmaps", "See which pixels carry huge positive or negative weight between the top two competing digit classes."),
            ("03 · Engineer", "Minimize Edits for Stealth", "Find the smallest surgical edit set that fools the model without making the digit look messy to a person."),
        ],
        "concept_title": "Adversarial Examples & Vision Fragility",
        "concept_body": "Neural classifiers weigh pixel combinations linearly across high-dimensional boundaries. Tiny, carefully placed nudges add up mathematically to cross a decision boundary even though human perception ignores them.",
        "real_world": "Autonomous vehicle sign-reading robustness, spam/malware evasion testing, and red-teaming AI safety filters.",
        "classroom_prompt": "Why did flipping 6 random pixels barely move the AI's score, while flipping 6 targeted high-sensitivity pixels completely changed its answer?",
    },
    {
        "slug": "vector-compass",
        "id": "compass",
        "num": "11",
        "accent": "#beacff",
        "chip": "Embeddings · Semantic Vector Math",
        "time": "5 min",
        "name": "Vector Compass",
        "headline_plain": "Vector",
        "headline_em": "Compass",
        "seo_title": "Vector Compass — Word Embeddings & Semantic Vector Puzzle Game | Billy Loops",
        "description": "Hunt hidden words by semantic similarity in a star field, then chain meaning arrows (like Royal + Young) to see how AI represents ideas as coordinates.",
        "og_image": "/assets/cobalt-loop-card.jpg",
        "summary": "Navigate a star map of word meanings using cosine similarity clues, then add and subtract concept arrows in 7-dimensional embedding space.",
        "steps": [
            ("01 · Play", "Triangulate the Secret Word by Meaning", "Pick probe words and use warm/cold semantic similarity readings to zero in on the hidden star."),
            ("02 · Discover", "Inspect the 7 Meaning Axes", "Compare two words side-by-side across their underlying feature coordinates to see why neighbors cluster together."),
            ("03 · Engineer", "Solve Analogy Chains With Vector Arrows", "Add and subtract concept vectors so shifting along a relationship arrow lands squarely on the target word."),
        ],
        "concept_title": "Embeddings: Turning Words Into Coordinates",
        "concept_body": "Computers cannot feel what 'ocean' or 'puppy' means from letters alone. Embedding models place concepts with similar contexts near each other in multi-dimensional space so distance and direction capture relationships.",
        "real_world": "Semantic search engines, offline local Wikipedia search, recommendation systems, and retrieval-augmented generation (RAG).",
        "classroom_prompt": "Why do 'bicycle' and 'skateboard' sit much closer together in embedding space than 'bicycle' and 'banana,' even though 'bicycle' and 'banana' start with the same letter?",
    },
    {
        "slug": "forger-vs-detective",
        "id": "forger",
        "num": "12",
        "accent": "#ffad70",
        "chip": "Generative Rivals · GANs & Mode Collapse",
        "time": "5 min",
        "name": "Forger vs. Detective",
        "headline_plain": "Forger vs.",
        "headline_em": "Detective",
        "seo_title": "Forger vs. Detective — Interactive GAN & Mode Collapse Game | Billy Loops",
        "description": "Balance two rival AI networks—a Forger copying holographic stamps and a Detective spotting fakes—without triggering mode collapse.",
        "og_image": "/assets/family-card-new.jpg",
        "summary": "Coach two competing neural networks in a counterfeiter-versus-inspector rivalry while keeping all four holographic stamp designs alive.",
        "steps": [
            ("01 · Play", "Balance Two Learning Rivals", "Keep the Forger improving its replicas and the Detective sharpening its eye without letting one crush the other."),
            ("02 · Discover", "Watch Mode Collapse Happen Live", "See what happens when the Forger realizes copying just ONE safe stamp design tricks the Detective every time—wiping out variety."),
            ("03 · Engineer", "Restore Diversity Across All 4 Stamps", "Tune training pressure and diversity bonuses so the generator reproduces the entire collection instead of repeating one trick."),
        ],
        "concept_title": "Adversarial Training & Mode Collapse",
        "concept_body": "In Generative Adversarial Networks (GANs), two models train by competing: a generator creates candidates and a discriminator critiques them. If their learning rates fall out of balance, diversity collapses onto a single safe output.",
        "real_world": "Deepfake detection research, image upscaling, synthetic medical data generation, and AI self-play training loops.",
        "classroom_prompt": "Why is an AI detective that is TOO strict on day one actually bad for teaching the forger? Compare that to learning a new sport against a pro who blocks every shot.",
    },
]


def esc(text: str) -> str:
    return html.escape(str(text), quote=True)


def atomic_write(target: Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        draft = Path(tmp) / target.name
        draft.write_text(content, encoding="utf-8", newline="\n")
        draft.replace(target)


def render_head(
    *,
    rel_root: str,
    canonical_path: str,
    title: str,
    description: str,
    og_image_path: str,
    og_alt: str,
    accent: str,
    schemas: list[dict],
) -> str:
    canonical = f"{SITE}{canonical_path}"
    og_image = f"{SITE}{og_image_path}"
    schema_blob = json.dumps(schemas if len(schemas) > 1 else schemas[0], ensure_ascii=False, indent=2)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description)}" />
  <link rel="canonical" href="{esc(canonical)}" />
  <link rel="describedby" href="/llms.txt" type="text/plain" title="LLM Context" />
  <link rel="alternate" href="/feed.json" type="application/feed+json" title="Billy Loops Live AI Feed" />

  <meta property="og:type" content="website" />
  <meta property="og:url" content="{esc(canonical)}" />
  <meta property="og:title" content="{esc(title)}" />
  <meta property="og:description" content="{esc(description)}" />
  <meta property="og:image" content="{esc(og_image)}" />
  <meta property="og:image:alt" content="{esc(og_alt)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@billyloopsdev" />
  <meta name="twitter:title" content="{esc(title)}" />
  <meta name="twitter:description" content="{esc(description)}" />
  <meta name="twitter:image" content="{esc(og_image)}" />
  <meta name="twitter:image:alt" content="{esc(og_alt)}" />

  <meta name="theme-color" content="#090b17" />
  <link rel="icon" type="image/svg+xml" href="{rel_root}assets/loop-icon.svg" />
  <link rel="stylesheet" href="{rel_root}assets/guide-pages.css?v=tracka1" />
  <style>:root {{ --accent: {accent}; }}</style>
  <script type="application/ld+json">
{schema_blob}
  </script>
  <script type="module" src="{rel_root}assets/guide-page.js?v=tracka1"></script>
</head>"""


def render_nav(rel_root: str, active: str) -> str:
    items = [
        ("games", f"{rel_root}games/", "AI Games"),
        ("labs", f"{rel_root}labs/", "Sim Labs"),
        ("teachers", f"{rel_root}teachers/", "For Teachers"),
        ("pulse", f"{rel_root}pulse/", "24h AI Pulse"),
    ]
    links = []
    for key, href, label in items:
        cur = ' aria-current="page"' if key == active else ""
        links.append(f'<a href="{href}"{cur}>{esc(label)}</a>')
    return f"""<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-head">
    <div class="wrap nav-bar">
      <a class="brand-link" href="{rel_root}" aria-label="Billy Loops home">
        <img src="{rel_root}assets/billy-loops.svg" alt="Billy Loops" width="148" height="26" />
      </a>
      <nav class="nav-links" aria-label="Guide directories">
        {"".join(links)}
      </nav>
    </div>
  </header>"""


def render_footer(rel_root: str) -> str:
    return f"""  <footer class="site-foot">
    <div class="wrap foot-row">
      <div>Billy Loops · Independent, ad-free interactive AI literacy &amp; browser experiments.</div>
      <div class="foot-links">
        <a href="{rel_root}">Daily Loop Home</a>
        <a href="{rel_root}games/">All Games</a>
        <a href="{rel_root}labs/">All Labs</a>
        <a href="{rel_root}teachers/">Teachers &amp; Printables</a>
        <a href="{rel_root}pulse/">24h AI Pulse</a>
        <a href="https://x.com/billyloopsdev" target="_blank" rel="noopener noreferrer">@billyloopsdev ↗</a>
        <a href="mailto:billy@billyloops.com">billy@billyloops.com</a>
      </div>
    </div>
  </footer>
</body>
</html>
"""


def build_lab_page(idx: int, lab: dict) -> str:
    path = f"/labs/{lab['slug']}/"
    canonical = f"{SITE}{path}"
    prev_lab = LABS[(idx - 1) % len(LABS)]
    next_lab = LABS[(idx + 1) % len(LABS)]

    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "LearningResource",
            "name": lab["name"],
            "url": canonical,
            "description": lab["description"],
            "inLanguage": "en",
            "learningResourceType": "Interactive Simulation",
            "educationalUse": ["Interactive Lab", "Classroom Demonstration", "Self-Directed Study"],
            "isAccessibleForFree": True,
            "author": {"@type": "Person", "name": "Billy Loops", "url": f"{SITE}/"},
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Billy Loops", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": "Interactive AI Labs", "item": f"{SITE}/labs/"},
                {"@type": "ListItem", "position": 3, "name": lab["name"], "item": canonical},
            ],
        },
    ]

    alt_btn = ""
    if lab.get("alt_href"):
        alt_btn = f'<a class="btn" href="../..{lab["alt_href"]}">{esc(lab["alt_label"])} →</a>'

    steps_html = "\n".join(
        f"""        <article class="card">
          <div>
            <div class="card-kicker">{esc(kicker)}</div>
            <h3>{esc(heading)}</h3>
            <p>{esc(copy)}</p>
          </div>
          <div class="card-foot">
            <a href="../..{lab['launch_href']}">Run in browser →</a>
          </div>
        </article>"""
        for kicker, heading, copy in lab["steps"]
    )

    paras_html = "\n".join(f"          <p>{esc(p)}</p>" for p in lab["how_paragraphs"])
    bullets_html = "\n".join(
        f"            <li><strong>{esc(lead)}</strong> {esc(rest)}</li>" for lead, rest in lab["bullets"]
    )

    return "\n".join(
        [
            render_head(
                rel_root="../../",
                canonical_path=path,
                title=lab["seo_title"],
                description=lab["description"],
                og_image_path=lab["og_image"],
                og_alt=lab["og_alt"],
                accent=lab["accent"],
                schemas=schemas,
            ),
            render_nav("../../", "labs"),
            f"""  <main id="main">
    <div class="wrap crumbs" aria-label="Breadcrumb">
      <a href="../../">Billy Loops</a>
      <span aria-hidden="true">/</span>
      <a href="../">Sim Labs</a>
      <span aria-hidden="true">/</span>
      <span>{esc(lab['name'])}</span>
    </div>

    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <span class="eyebrow">{esc(lab['chip'])}</span>
          <h1>{esc(lab['headline_plain'])} <em>{esc(lab['headline_em'])}</em></h1>
          <p class="lead">{esc(lab['description'])}</p>
          <div class="meta-pills">
            <span class="pill-tag">{esc(lab['time'])} experiment</span>
            <span class="pill-tag">0 logins · 0 installs</span>
            <span class="pill-tag">Runs 100% in browser</span>
          </div>
          <div class="actions">
            <a class="btn primary" href="../..{lab['launch_href']}">▶ {esc(lab['launch_label'])}</a>
            {alt_btn}
            <button type="button" class="btn" data-copy-url="{esc(canonical)}" data-status-id="copyStatus">Copy Share Link</button>
          </div>
          <div id="copyStatus" class="copy-status" role="status" aria-live="polite"></div>
        </div>

        <div class="stage-card">
          <div class="stage-top">
            <span><i class="stage-dot" aria-hidden="true"></i>Interactive Lab Preview</span>
            <span>60 FPS Canvas · Zero Tracking</span>
          </div>
          <canvas
            class="stage-canvas"
            width="720"
            height="400"
            data-art-kind="lab"
            data-art-id="{lab['art_idx']}"
            role="img"
            aria-label="{esc(lab['og_alt'])}"
          ></canvas>
          <p class="stage-caption">{esc(lab['stage_caption'])}</p>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="tryHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="tryHeading">Three Quick Experiments to Try</h2>
            <p class="section-sub">Each mini-test takes under a minute inside the live browser sandbox—and saves locally in your Lab Notebook if you want to compare runs.</p>
          </div>
        </div>
        <div class="grid-3">
{steps_html}
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="howHeading">
      <div class="wrap explainer-grid">
        <div class="prose-box">
          <h2 id="howHeading" style="font-size:clamp(22px,2.5vw,30px);margin-bottom:14px">{esc(lab['how_title'])}</h2>
{paras_html}
          <ul>
{bullets_html}
          </ul>
          <p style="margin-top:16px"><strong>Where you see this in real life:</strong> {esc(lab['real_world'])}</p>
        </div>

        <aside class="teach-box" aria-labelledby="classHeading">
          <div class="card-kicker">Classroom &amp; Homeschool Ready</div>
          <h3 id="classHeading">45-Minute Discussion Prompt</h3>
          <p>{esc(lab['classroom_prompt'])}</p>
          <p style="font-size:13px;color:var(--muted)"><strong>Alignment:</strong> {esc(lab['standards'])}</p>
          <div class="actions">
            <a class="btn primary" href="../../teachers/">Teacher Guides &amp; Free PDFs →</a>
          </div>
        </aside>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="moreHeading">
      <div class="wrap">
        <div class="section-head">
          <h2 id="moreHeading">Keep Exploring</h2>
        </div>
        <div class="grid-3">
          <a class="card" href="../{prev_lab['slug']}/">
            <div>
              <div class="card-kicker">{esc(prev_lab['chip'])}</div>
              <h3>{esc(prev_lab['name'])}</h3>
              <p>{esc(prev_lab['description'])}</p>
            </div>
            <div class="card-foot"><span>Explore lab guide →</span></div>
          </a>
          <a class="card" href="../{next_lab['slug']}/">
            <div>
              <div class="card-kicker">{esc(next_lab['chip'])}</div>
              <h3>{esc(next_lab['name'])}</h3>
              <p>{esc(next_lab['description'])}</p>
            </div>
            <div class="card-foot"><span>Explore lab guide →</span></div>
          </a>
          <a class="card" href="../../games/">
            <div>
              <div class="card-kicker">15 Playable AI Games</div>
              <h3>Billy Loops AI Arcade</h3>
              <p>Try 3-minute guided missions on reward hacking, neural racing, diffusion art, and adversarial vision.</p>
            </div>
            <div class="card-foot"><span>Browse all games →</span></div>
          </a>
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../../"),
        ]
    )


def build_mission_page(idx: int, m: dict) -> str:
    path = f"/games/{m['slug']}/"
    canonical = f"{SITE}{path}"
    launch_href = f"/#mission={m['id']}"
    next_m = MISSIONS[(idx + 1) % len(MISSIONS)]

    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "LearningResource",
            "name": m["name"],
            "url": canonical,
            "description": m["description"],
            "inLanguage": "en",
            "learningResourceType": "Educational Game",
            "isAccessibleForFree": True,
            "author": {"@type": "Person", "name": "Billy Loops", "url": f"{SITE}/"},
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Billy Loops", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": "AI Games Arcade", "item": f"{SITE}/games/"},
                {"@type": "ListItem", "position": 3, "name": m["name"], "item": canonical},
            ],
        },
    ]

    steps_html = "\n".join(
        f"""        <article class="card">
          <div>
            <div class="card-kicker">{esc(kicker)}</div>
            <h3>{esc(heading)}</h3>
            <p>{esc(copy)}</p>
          </div>
          <div class="card-foot">
            <a href="../..{launch_href}">Play Mission #{m['num']} →</a>
          </div>
        </article>"""
        for kicker, heading, copy in m["steps"]
    )

    return "\n".join(
        [
            render_head(
                rel_root="../../",
                canonical_path=path,
                title=m["seo_title"],
                description=m["description"],
                og_image_path=m["og_image"],
                og_alt=f"{m['name']} — interactive AI literacy game on Billy Loops.",
                accent=m["accent"],
                schemas=schemas,
            ),
            render_nav("../../", "games"),
            f"""  <main id="main">
    <div class="wrap crumbs" aria-label="Breadcrumb">
      <a href="../../">Billy Loops</a>
      <span aria-hidden="true">/</span>
      <a href="../">AI Games</a>
      <span aria-hidden="true">/</span>
      <span>{esc(m['name'])}</span>
    </div>

    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <span class="eyebrow">Mission #{m['num']} · {esc(m['chip'])}</span>
          <h1>{esc(m['headline_plain'])} <em>{esc(m['headline_em'])}</em></h1>
          <p class="lead">{esc(m['summary'])}</p>
          <div class="meta-pills">
            <span class="pill-tag">{esc(m['time'])} · Play / Discover / Engineer</span>
            <span class="pill-tag">0 sign-ups · Chromebook &amp; mobile ready</span>
          </div>
          <div class="actions">
            <a class="btn primary" href="../..{launch_href}">▶ Play Free in Browser</a>
            <button type="button" class="btn" data-copy-url="{esc(canonical)}" data-status-id="copyStatus">Copy Share Link</button>
          </div>
          <div id="copyStatus" class="copy-status" role="status" aria-live="polite"></div>
        </div>

        <div class="stage-card">
          <div class="stage-top">
            <span><i class="stage-dot" aria-hidden="true"></i>Mission #{m['num']} Live Preview</span>
            <span>Play · Discover · Engineer</span>
          </div>
          <canvas
            class="stage-canvas"
            width="960"
            height="420"
            data-art-kind="mission"
            data-art-id="{m['id']}"
            role="img"
            aria-label="{esc(m['name'])} interactive preview illustration"
          ></canvas>
          <p class="stage-caption">Save your run inside the game to generate a custom 1200×1200 result card in your browser.</p>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="modesHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="modesHeading">How the 3-Stage Mission Works</h2>
            <p class="section-sub">Every Billy Loops mission moves from hands-on play to peeking inside the model, then engineering a fix yourself.</p>
          </div>
        </div>
        <div class="grid-3">
{steps_html}
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="conceptHeading">
      <div class="wrap explainer-grid">
        <div class="prose-box">
          <h2 id="conceptHeading" style="font-size:clamp(22px,2.5vw,30px);margin-bottom:14px">{esc(m['concept_title'])}</h2>
          <p>{esc(m['concept_body'])}</p>
          <p><strong>Where this shows up in everyday life:</strong> {esc(m['real_world'])}</p>
        </div>

        <aside class="teach-box" aria-labelledby="promptHeading">
          <div class="card-kicker">Family &amp; Classroom Spark</div>
          <h3 id="promptHeading">Ask After Playing</h3>
          <p>{esc(m['classroom_prompt'])}</p>
          <div class="actions">
            <a class="btn primary" href="../../teachers/">Free Printable Warm-Ups &amp; Sub Plans →</a>
          </div>
        </aside>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="nextHeading">
      <div class="wrap">
        <div class="section-head">
          <h2 id="nextHeading">Next Missions to Play</h2>
        </div>
        <div class="grid-3">
          <a class="card" href="../{next_m['slug']}/">
            <div>
              <div class="card-kicker">Mission #{next_m['num']} · {esc(next_m['chip'])}</div>
              <h3>{esc(next_m['name'])}</h3>
              <p>{esc(next_m['summary'])}</p>
            </div>
            <div class="card-foot"><span>Open mission guide →</span></div>
          </a>
          <a class="card" href="../loophole-bot/">
            <div>
              <div class="card-kicker">Mission #07 · Free PDF Warm-Up</div>
              <h3>Loophole Bot with Lumi</h3>
              <p>Play the guided reward-hacking puzzle and download Lumi's free 2-page printable sheet.</p>
            </div>
            <div class="card-foot"><span>Play &amp; get free PDF →</span></div>
          </a>
          <a class="card" href="../neural-racing/">
            <div>
              <div class="card-kicker">Mission #02 · Free Worksheet</div>
              <h3>Neural Racing</h3>
              <p>Test an oval-trained AI driver on unseen S-curves and grab the 2-page track worksheet.</p>
            </div>
            <div class="card-foot"><span>Race &amp; get free PDF →</span></div>
          </a>
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../../"),
        ]
    )


def build_games_hub() -> str:
    path = "/games/"
    canonical = f"{SITE}{path}"
    all_items = [
        {"name": g["title"], "url": g["url"]} for g in EXISTING_GAME_ROUTES
    ] + [
        {"name": m["name"], "url": f"{SITE}/games/{m['slug']}/"} for m in MISSIONS
    ]
    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "Billy Loops AI Games Arcade — 13 Free Browser AI Missions",
            "url": canonical,
            "description": "Play free zero-login browser games that teach how AI really works: reward hacking, neural racing, shortcut learning, diffusion, embeddings, and 3D flight AI.",
            "mainEntity": {
                "@type": "ItemList",
                "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "name": item["name"], "url": item["url"]}
                    for i, item in enumerate(all_items)
                ],
            },
        }
    ]

    featured_cards = "\n".join(
        f"""        <a class="card" href="{g['slug']}/">
          <div>
            <div class="card-kicker">{esc(g['chip'])}</div>
            <h3>{esc(g['title'])}</h3>
            <p>{esc(g['summary'])}</p>
          </div>
          <div class="card-foot"><span>{esc(g['time'])} · Play &amp; guide →</span></div>
        </a>"""
        for g in EXISTING_GAME_ROUTES
    )

    mission_cards = "\n".join(
        f"""        <a class="card" href="{m['slug']}/">
          <div>
            <canvas class="card-canvas" width="480" height="210" data-art-kind="mission" data-art-id="{m['id']}" aria-hidden="true"></canvas>
            <div class="card-kicker">Mission #{m['num']} · {esc(m['chip'])}</div>
            <h3>{esc(m['name'])}</h3>
            <p>{esc(m['summary'])}</p>
          </div>
          <div class="card-foot"><span>{esc(m['time'])} · Guide &amp; play →</span></div>
        </a>"""
        for m in MISSIONS
    )

    return "\n".join(
        [
            render_head(
                rel_root="../",
                canonical_path=path,
                title="Free AI Literacy Games & Interactive Browser Arcade | Billy Loops",
                description="Play 13 free zero-login browser AI games: Wingman AI 3D, Loophole Bot, Neural Racing, Sketch Sense, Blind Mountain, Vector Compass, and more.",
                og_image_path="/assets/character/homepage-hero-og.jpg",
                og_alt="Billy Loops AI Games Arcade — learn how AI works through short browser games.",
                accent="#76edff",
                schemas=schemas,
            ),
            render_nav("../", "games"),
            f"""  <main id="main">
    <section class="hero">
      <div class="wrap">
        <span class="eyebrow">Billy Loops AI Arcade · 100% Free &amp; Ad-Free</span>
        <h1>Learn How AI Works <em>by Playing</em></h1>
        <p class="lead">Every game runs instantly in your browser with zero accounts, zero ads, and three hands-on stages—Play, Discover, and Engineer.</p>
        <div class="actions">
          <a class="btn primary" href="loophole-bot/">▶ Start With Loophole Bot</a>
          <a class="btn" href="../#daily-challenge">Today's 60-Second Real-or-AI Challenge →</a>
          <a class="btn" href="../labs/">Explore 5 Robotics &amp; LLM Sandboxes →</a>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="flagshipHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="flagshipHeading">Flagship Interactive Guides &amp; 3D Originals</h2>
            <p class="section-sub">Interactive coach walkthroughs, live neural flight training, and free printable classroom warm-ups.</p>
          </div>
        </div>
        <div class="grid-3">
{featured_cards}
        </div>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="missionsHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="missionsHeading">Guided AI Concept Missions (3–5 Minutes Each)</h2>
            <p class="section-sub">Dedicated guide and share pages for every classic Billy Loops mission—from decision trees and k-NN to diffusion and adversarial vision.</p>
          </div>
        </div>
        <div class="grid-3">
{mission_cards}
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../"),
        ]
    )


def build_labs_hub() -> str:
    path = "/labs/"
    canonical = f"{SITE}{path}"
    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "Billy Loops Interactive AI & Robotics Labs",
            "url": canonical,
            "description": "Five zero-dependency browser simulations for exploring LLM self-attention, decentralized robot swarms, LiDAR neuroevolution, A* SLAM mapping, and 4-joint inverse kinematics.",
            "mainEntity": {
                "@type": "ItemList",
                "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "name": l["name"], "url": f"{SITE}/labs/{l['slug']}/"}
                    for i, l in enumerate(LABS)
                ],
            },
        }
    ]

    cards = "\n".join(
        f"""        <a class="card" href="{l['slug']}/">
          <div>
            <canvas class="card-canvas" width="360" height="200" data-art-kind="lab" data-art-id="{l['art_idx']}" aria-hidden="true"></canvas>
            <div class="card-kicker">{esc(l['chip'])}</div>
            <h3>{esc(l['name'])}</h3>
            <p>{esc(l['description'])}</p>
          </div>
          <div class="card-foot"><span>Open visual explainer &amp; sandbox →</span></div>
        </a>"""
        for l in LABS
    )

    return "\n".join(
        [
            render_head(
                rel_root="../",
                canonical_path=path,
                title="Interactive AI & Robotics Simulation Labs in Your Browser | Billy Loops",
                description="Run 5 real-time AI and robotics sandboxes in your browser: How LLMs Think (Attention & Top-P), 52-Bot Swarm, LiDAR Neuroevolution, A* SLAM, and Robot Arm IK.",
                og_image_path="/assets/cobalt-loop-card.jpg",
                og_alt="Billy Loops five interactive AI and robotics browser simulation labs.",
                accent="#76edff",
                schemas=schemas,
            ),
            render_nav("../", "labs"),
            f"""  <main id="main">
    <section class="hero">
      <div class="wrap">
        <span class="eyebrow">Zero-Dependency Browser Sandboxes · 60 FPS</span>
        <h1>AI &amp; Robotics You Can <em>Experiment With</em></h1>
        <p class="lead">Peek under the hood of language models and autonomous robots. Tweak live parameters, compare runs in your local Lab Notebook, and export shareable snapshots.</p>
        <div class="actions">
          <a class="btn primary" href="how-llms-think/">▶ Inspect How LLMs Think</a>
          <a class="btn" href="../#challenge=swarm-v1.0.46">Try Weekly 52-Bot Swarm Challenge →</a>
        </div>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="allLabsHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="allLabsHeading">All 5 Interactive Simulation Labs</h2>
            <p class="section-sub">Each guide breaks down the math and intuition in plain English before launching you straight into the live instrument.</p>
          </div>
        </div>
        <div class="grid-3">
{cards}
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../"),
        ]
    )


def build_teachers_hub() -> str:
    path = "/teachers/"
    canonical = f"{SITE}{path}"
    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": "Zero-Login AI Literacy Games & Printable Sub Plans for Teachers (Grades 5–12)",
            "url": canonical,
            "description": "Free Chromebook-ready AI literacy games, zero-login STEM simulations, and printable middle school sub plans aligned with AI4K12, CSTA, and NGSS.",
            "isAccessibleForFree": True,
            "author": {"@type": "Person", "name": "Billy Loops", "url": f"{SITE}/"},
        }
    ]

    rows = [
        ("Loophole Bot", "/games/loophole-bot/", "Reward Hacking & Specification", "Grades 5–9 · 25–40 min", "Free 2-p PDF + Full Sub Plan"),
        ("Neural Racing", "/games/neural-racing/", "Neural Networks & Sensor Failure", "Grades 6–9 · 25–45 min", "Free 2-p PDF + Graphing Lab"),
        ("Fool the Hand", "/games/fool-the-hand/", "Shortcut Learning & Dataset Bias", "Grades 5–10 · 15 min", "Browser Mission + Discussion"),
        ("Sketch Sense", "/games/sketch-sense/", "Computer Vision & Hidden Neurons", "Grades 6–12 · 20 min", "Browser Mission + Neuron Ablation"),
        ("How LLMs Think", "/labs/how-llms-think/", "Tokens, Self-Attention & Temperature", "Grades 7–12 · 25 min", "Live Dual-Decode Sandbox"),
        ("Decentralized Swarm", "/labs/swarm/", "Emergent Multi-Agent Systems", "Grades 5–12 · 20 min", "Weekly 52-Bot Course + Sandbox"),
        ("LiDAR Mapping & A*", "/labs/lidar-slam/", "Occupancy Grids & Graph Heuristics", "Grades 7–12 · 25 min", "56-Ray SLAM + A* Planner"),
        ("Blind Mountain", "/games/blind-mountain/", "Gradient Descent & Local Minima", "Grades 7–12 · 15 min", "24-Step Optimization Challenge"),
        ("Pixel Sabotage", "/games/pixel-sabotage/", "Adversarial Examples & AI Safety", "Grades 6–12 · 15 min", "12-Pixel Vision Red-Teaming"),
        ("Vector Compass", "/games/vector-compass/", "Word Embeddings & Semantic Vectors", "Grades 7–12 · 20 min", "7D Star Map & Analogy Arrows"),
    ]
    rows_html = "\n".join(
        f"""              <tr>
                <td><a href="..{href}">{esc(name)}</a></td>
                <td>{esc(topic)}</td>
                <td>{esc(grade)}</td>
                <td>{esc(fmt)}</td>
              </tr>"""
        for name, href, topic, grade, fmt in rows
    )

    return "\n".join(
        [
            render_head(
                rel_root="../",
                canonical_path=path,
                title="Free Zero-Login AI Literacy Games & Printable Sub Plans (Grades 5–12) | Billy Loops",
                description="Teach AI literacy with zero student logins, zero installs, and zero ads. Chromebook-ready browser simulations plus printable Grades 6–8 sub plans and answer keys.",
                og_image_path="/assets/ai-games-bundle.webp",
                og_alt="Billy Loops printable AI literacy lessons and zero-login classroom games for Grades 5 to 12.",
                accent="#68ffbf",
                schemas=schemas,
            ),
            render_nav("../", "teachers"),
            f"""  <main id="main">
    <section class="hero">
      <div class="wrap">
        <span class="eyebrow">Educators, STEM Coaches &amp; Homeschool Families</span>
        <h1>Open-and-Go AI Literacy. <em>Zero Student Logins.</em></h1>
        <p class="lead">Every Billy Loops simulation runs directly in Chromebook, iPad, and lab browsers with no student accounts, no third-party ad trackers, and printable offline options for sub days.</p>
        <div class="meta-pills">
          <span class="pill-tag">0 Student Accounts (COPPA / FERPA Friendly)</span>
          <span class="pill-tag">0 Installs · Chromebook Verified</span>
          <span class="pill-tag">100% Ad-Free</span>
          <span class="pill-tag">AI4K12 · CSTA · NGSS Aligned</span>
        </div>
        <div class="actions">
          <a class="btn primary" href="../games/loophole-bot/Loophole-Bot-Lumi-Sample.pdf">Download Free Loophole Bot PDF ↗</a>
          <a class="btn" href="../games/neural-racing/Neural-Racing-Preview.pdf">Download Free Neural Racing PDF ↗</a>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="packsHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="packsHeading">Ready-to-Print Classroom Lessons &amp; Sub Plans</h2>
            <p class="section-sub">Pair the free browser games with structured paper worksheets—or run them 100% unplugged when devices are put away.</p>
          </div>
        </div>
        <div class="grid-3">
          <article class="card">
            <div>
              <div class="card-kicker">Free Warm-Ups · Instant PDF</div>
              <h3>2-Page Starter Puzzles ($0)</h3>
              <p>Test-drive Lumi's two-move reward-hacking warm-up and the Neural Racing S-curve prediction table with worked teacher answer keys on page two.</p>
            </div>
            <div class="card-foot">
              <a href="../games/loophole-bot/#lesson">Preview Loophole Bot PDF →</a>
            </div>
          </article>

          <article class="card">
            <div>
              <div class="card-kicker">Single-Period Lessons · Grades 6–9</div>
              <h3>Loophole Bot or Neural Racing ($5.99)</h3>
              <p>Complete 25- or 40-minute lesson packs including student handouts, word-for-word substitute teacher scripts, sensor graphing labs, and exit checks.</p>
            </div>
            <div class="card-foot">
              <a href="{CLASSFUL_LOOPHOLE}" target="_blank" rel="noopener noreferrer">View on Classful · $5.99 ↗</a>
            </div>
          </article>

          <article class="card" style="border-color:#76edff">
            <div>
              <div class="card-kicker">Best Value · 20 Printable Pages</div>
              <h3>AI Games Bundle ($9.99)</h3>
              <p>Get both complete printable STEM units—Loophole Bot reward hacking + Neural Racing faulty-sensor data analysis—and save $1.99.</p>
            </div>
            <div class="card-foot">
              <a href="{CLASSFUL_BUNDLE}" target="_blank" rel="noopener noreferrer">Get Bundle on Classful · $9.99 ↗</a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="matrixHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="matrixHeading">Zero-Login Classroom Mission Directory (Grades 5–12)</h2>
            <p class="section-sub">Share any clean link below directly in Google Classroom, Canvas, or Schoology—students click once and start experimenting immediately.</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Game / Lab Guide</th>
                <th>Core AI / Robotics Concept</th>
                <th>Recommended Grade &amp; Time</th>
                <th>Classroom Format</th>
              </tr>
            </thead>
            <tbody>
{rows_html}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../"),
        ]
    )


def build_pulse_hub() -> str:
    path = "/pulse/"
    canonical = f"{SITE}{path}"
    pulse_file = ROOT / "assets" / "pulse_24h.json"
    stories = []
    updated_at = "Updated hourly"
    if pulse_file.is_file():
        try:
            data = json.loads(pulse_file.read_text(encoding="utf-8"))
            if isinstance(data.get("stories"), list):
                stories = data["stories"][:5]
            if data.get("updated_at"):
                updated_at = f"Updated {data['updated_at']}"
        except Exception:
            stories = []

    schemas = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "24h AI Pulse & Plain-English Daily AI Briefing | Billy Loops",
            "url": canonical,
            "description": "Plain-English 24-hour AI news radar, 90-second audio briefing, Frontier Models Daily roundup, and hands-on browser labs to test the concepts behind the headlines.",
            "isAccessibleForFree": True,
        }
    ]

    story_cards = []
    for s in stories:
        src_url = str(s.get("source_url", ""))
        link_html = (
            f'<a href="{esc(src_url)}" target="_blank" rel="noopener noreferrer">Read primary source ↗</a>'
            if src_url.startswith("https://")
            else "<span>Verified feed pick</span>"
        )
        story_cards.append(
            f"""        <article class="card">
          <div>
            <div class="card-kicker">{esc(s.get('category', 'AI Pulse'))} · {esc(s.get('source_name', 'Source'))} · Impact {esc(s.get('impact_score', ''))}</div>
            <h3>{esc(s.get('headline', ''))}</h3>
            <p>{esc(s.get('what_happened', ''))} {esc(s.get('why_it_matters', ''))}</p>
          </div>
          <div class="card-foot">{link_html}</div>
        </article>"""
        )
    stories_html = "\n".join(story_cards)

    return "\n".join(
        [
            render_head(
                rel_root="../",
                canonical_path=path,
                title="24h AI Pulse — Plain-English Daily AI News, Audio Loop & Frontier Models | Billy Loops",
                description="Catch up on AI in under 2 minutes: hourly-verified 24h AI Pulse stories, 90-second plain-English audio loop, Frontier Models Daily, and interactive browser demos.",
                og_image_path="/assets/living-loop-card.jpg",
                og_alt="Billy Loops 24h AI Pulse plain-English AI news radar and interactive experiments.",
                accent="#76edff",
                schemas=schemas,
            ),
            render_nav("../", "pulse"),
            f"""  <main id="main">
    <section class="hero">
      <div class="wrap">
        <span class="eyebrow">Autonomous Signal Radar · Zero Hype</span>
        <h1>Today's AI News in <em>Plain English</em></h1>
        <p class="lead">Instead of breathless hype threads, Billy Loops scans primary research and releases every hour, summarizes what actually changed, and pairs core concepts with playable browser labs.</p>
        <div class="meta-pills">
          <span class="pill-tag" id="livePulseUpdated">{esc(updated_at)}</span>
          <span class="pill-tag">90-Second Daily Audio Briefing</span>
          <span class="pill-tag">Open JSON Feed 1.1 &amp; llms.txt</span>
        </div>
        <div class="actions">
          <a class="btn primary" href="../#top-anchor">▶ Listen to Today's 90-Sec Loop</a>
          <a class="btn" href="../#pulse">Open Interactive Pulse Filter &amp; Archive →</a>
          <a class="btn" href="../feed.json">JSON Feed 1.1</a>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="radarHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="radarHeading">Latest 24h AI Pulse Top Picks</h2>
            <p class="section-sub">Live stories automatically refresh from our public JSON feed whenever a new scan passes source-diversity and quality gates.</p>
          </div>
        </div>
        <div id="livePulseStories" class="grid-3">
{stories_html}
        </div>
      </div>
    </section>

    <section class="section" style="border-bottom:0" aria-labelledby="bridgeHeading">
      <div class="wrap">
        <div class="section-head">
          <div>
            <h2 id="bridgeHeading">Don't Just Read the Headline—Simulate the Concept</h2>
            <p class="section-sub">Every major AI trend rests on a handful of core ideas you can test directly in your browser:</p>
          </div>
        </div>
        <div class="grid-3">
          <a class="card" href="../labs/how-llms-think/">
            <div>
              <div class="card-kicker">When news mentions · LLMs &amp; Reasoning</div>
              <h3>How LLMs Think</h3>
              <p>Inspect tokenization, 3-head self-attention, and why Temperature &amp; Top-P cause creative sparks or hallucinations.</p>
            </div>
            <div class="card-foot"><span>Open LLM Lab →</span></div>
          </a>
          <a class="card" href="../labs/lidar-slam/">
            <div>
              <div class="card-kicker">When news mentions · Robotics &amp; World Models</div>
              <h3>LiDAR Mapping &amp; A*</h3>
              <p>Watch how autonomous robots build occupancy maps from laser scans and route around sudden obstacles.</p>
            </div>
            <div class="card-foot"><span>Open Robotics SLAM Lab →</span></div>
          </a>
          <a class="card" href="../games/loophole-bot/">
            <div>
              <div class="card-kicker">When news mentions · AI Agents &amp; Alignment</div>
              <h3>Loophole Bot</h3>
              <p>Experience reward hacking firsthand when an agent optimizes the score you wrote instead of the goal you meant.</p>
            </div>
            <div class="card-foot"><span>Play Loophole Bot →</span></div>
          </a>
        </div>
      </div>
    </section>
  </main>""",
            render_footer("../"),
        ]
    )


def expected_outputs() -> dict[Path, str]:
    files: dict[Path, str] = {}
    files[ROOT / "games" / "index.html"] = build_games_hub()
    files[ROOT / "labs" / "index.html"] = build_labs_hub()
    files[ROOT / "pulse" / "index.html"] = build_pulse_hub()

    for idx, lab in enumerate(LABS):
        files[ROOT / "labs" / lab["slug"] / "index.html"] = build_lab_page(idx, lab)

    for idx, m in enumerate(MISSIONS):
        files[ROOT / "games" / m["slug"] / "index.html"] = build_mission_page(idx, m)

    sitemap_urls = [
        f"{SITE}/",
        f"{SITE}/games/",
        f"{SITE}/games/wingman/",
        f"{SITE}/games/loophole-bot/",
        f"{SITE}/games/fix-the-prompt/",
        f"{SITE}/games/neural-racing/",
        *[f"{SITE}/games/{m['slug']}/" for m in MISSIONS],
        f"{SITE}/labs/",
        *[f"{SITE}/labs/{l['slug']}/" for l in LABS],
        f"{SITE}/real-or-ai/",
        f"{SITE}/hallucination-hunter/",
        f"{SITE}/practice/",
        f"{SITE}/spot-the-scam/",
        f"{SITE}/briefing/",
        f"{SITE}/play-the-news/",
        f"{SITE}/teachers/",
        f"{SITE}/hour-of-ai-sub-plan/",
        f"{SITE}/pulse/",
    ]
    url_lines = "\n".join(f"  <url><loc>{u}</loc></url>" for u in sitemap_urls)
    files[ROOT / "sitemap.xml"] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{url_lines}\n"
        "</urlset>\n"
    )
    return files


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build or verify Billy Loops static SEO routes & sitemap.xml")
    parser.add_argument("--check", action="store_true", help="Exit non-zero if generated files differ on disk")
    args = parser.parse_args(argv)

    outputs = expected_outputs()
    if args.check:
        stale = []
        for path, content in outputs.items():
            if not path.is_file() or path.read_text(encoding="utf-8") != content:
                stale.append(str(path.relative_to(ROOT)))
        if stale:
            print(f"[error] Out-of-sync static route files ({len(stale)}): {', '.join(stale)}", file=sys.stderr)
            return 1
        print(f"[ok] Verified {len(outputs)} generated route files + sitemap.xml are in sync.")
        return 0

    for path, content in outputs.items():
        atomic_write(path, content)
    print(f"[ok] Generated {len(outputs) - 1} static HTML pages and updated sitemap.xml ({len(outputs) + 3} total canonical URLs).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
