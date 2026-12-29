# Billy Loops

AI and robotics experiments that run in the browser. The public site is served from the repository root by GitHub Pages. It needs no package installation, build step, remote scripts or third-party fonts.

## Run locally

Use a local HTTP server so the browser can load ES modules and the JSON feeds.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local site](http://127.0.0.1:8000/). Run the checks from the repository root with Node 22.12+ and Python 3.12+.

```sh
node --test tests/*.test.mjs
python -B -m unittest discover -s tests -p 'test_*.py'
```

## Private reporting

See the [dashboard guide](analytics/README.md#private-game-dashboard) for the owner key, opt-in controls, screen comparisons, return windows and how to interpret evidence and classroom counts.

## Daily challenge and briefing

The homepage, `/real-or-ai/` and `/hallucination-hunter/` use the same controller in `assets/everyday-loop.js`. Keep the game control IDs in sync across the three HTML files. A daily attempt counts once per local calendar day when the explanation appears, regardless of the answer. Every seven consecutive days earns a medal for that streak. Practice never advances it.

- Check each entry point on a small phone. Pick an answer in each game, including a wrong one. The result should come into view and receive focus, with the verdict and reason together. Inspect a photo clue, try the optional follow-up and return with **View explanation**. The original answer should remain available. **Replay round** should clear the hint and return to the question without adding another day to the streak.
- In **Before you share**, a first miss shows a hint and leaves the two untried choices. Either retry outcome reveals the answer and reasoning. Only the first choice counts as an evidence check. Each photo has a unique check with a `skill` from `assets/follow-ups.js` and an `evidence_level` of Easy, Intermediate or Difficult. Difficulty describes the optional evidence question and has no scoring effect. For custom questions in `assets/challenges.json`, keep the four `evidence` entries in order (question, correct answer, incorrect answer, explanation). Add an `evidence_hint` that guides reasoning and a distinct second wrong answer in `evidence_distractor`. Run `node --test tests/evidence.test.mjs` to check both attempts across the catalog.
- A first miss on a daily evidence check saves a skill in this browser, even if the retry succeeds. On a later local date, **Try your follow-up** jumps to one short, optional new example. The oldest pending skill comes first. Completing a follow-up shows the skill and retires it for the day. It never calls the stats collector or changes the streak. Practice and offline fallback rounds are excluded. The preview uses tomorrow’s featured homepage game, even on a dedicated game page.
- The browser key `billyloops.follow-ups.v1` holds at most one record per skill with the local day, example number, completion flag and whether a hint has been seen on a pending case. Entries expire after 30 days and are pruned on a daily visit. **Clear follow-ups** removes this key and the weekly follow-up results, preserving game finishes and streaks. Blocked storage disables follow-ups. To expand the library, match custom round IDs to skills in `assets/follow-ups.js` and add new cases with three choices, a hint and an explanation. Run `node --test tests/follow-ups.test.mjs`.
- Open **Stats** by the streak or **See your week** after finishing. The seven-day calendar follows local dates and spans all screen widths. Each daily game counts once. **Skills improved** counts distinct skills solved on a new follow-up without a hint, while **Follow-ups solved without hints** counts each such case. A hint survives reloads, and an assisted or missed follow-up suggests practice for that skill. See `tests/week.test.mjs`.
- Both games advance at local midnight from December 28, 2026. Each offers 90 unique daily rounds. Photo sides swap on the next pass. The homepage changes which game leads on even offsets after the first 30 days and every 90 days thereafter. At each switch the same game leads twice with different puzzles. Every rolling 180 days features each puzzle once. Keep the briefing selector in `scripts/pulse_curate.py` aligned. See the [photo credits](licenses/daily-photos-61-90.md) for the new comparisons.
- Keep `pickDailyChallenges` and `scripts/pulse_curate.py` in sync. Test calendar changes with `node --test tests/daily-*.test.mjs tests/rounds.test.mjs` and `python3 -m unittest discover -s tests -p 'test_briefing_quality.py'`.
- Keep quiz IDs and photo filenames stable when extending `assets/challenges.json`. Links use the first photo’s filename stem to recover the same left/right order after a calendar change. A retired key opens the current game as practice with a notice.
- The `/practice/` library lists all 180 rounds once each. Search by title or filter by game. Both filters run locally. Select a round, try a wrong answer, then replay it. Verify the streak and daily stats stay unchanged. Test the same link in a second browser.
- Open `/teachers/` to project or print 12 classroom activities. Filter by 5, 7 or 10 minutes. The teacher advances each step, including both answer reveals. Students can participate on paper. Print `/teachers/student-pack.pdf` for students and keep `/teachers/teacher-pack.pdf` separate. The two older game previews contain both student and teacher pages.
- Edit `teachers/activities.json` for the projector, lesson pages and worksheets. Run `python3 scripts/classroom_guides.py` to rebuild the 12 static lesson guides. Run `python3 scripts/classroom_printables.py` with ReportLab installed and `LIBERATION_FONTS` pointing to the directory containing LiberationSans-Regular.ttf and LiberationSans-Bold.ttf. Review both packs and run `node --test tests/classroom.test.mjs` before committing the regenerated PDFs.
- Review the source, transcript, safety guidance and copied starter together before approving a sensitive edition. The keyword check in `scripts/pulse_curate.py` substitutes a fictional example for recognized medical topics. It cannot judge every claim. Keep the active recording paired with its transcript. The briefing page accepts optional verified `coverage_url` and `limits` fields on the big story.
- When merging after the scheduled feed advances, retain the newer edition and review its actual content. Avoid replacing a new briefing with an older JSON file.

### Play the News

The homepage and [briefing](/briefing/) link to [Play the News](/play-the-news/). The morning publisher requests two rounds in the same model call as the briefing. It checks the first answer against the final summary and pairs the question with a fictional decision. Both travel inside `assets/daily_loop.json` under `play_the_news`. The page reads that file once per visit, so a player keeps the same questions until they finish. The next published briefing changes the game. If publication skips a day, the page still shows the last edition with its original date.

When the questions are missing, rejected or out of date, `assets/news-rounds.js` makes two missing-word puzzles from that edition. The Oak Park exercise uses a fictional timetable and a service update. The 60-second clock pauses during explanations and players can keep going after zero. Scores stay separate from the photo and claim streaks. Sharing includes the score, edition date and link, with a notice if the link opens a newer edition.

To check a release, open the game from each entry point, answer both rounds, inspect the source and replay. Run `node --test tests/play-the-news.test.mjs` and `python -B -m unittest discover -s tests -p 'test_play_the_news.py'` to test daily rotation and rejected questions without publishing or calling a model.

## Weekly challenge

Open `/weekly/` for two fictional cases, feedback after each choice and a final recap. The local Monday selects the edition when the page opens. A dated link such as `/weekly/?week=2026-12-28` replays that Monday. Future, malformed and non-Monday dates show the current edition with a notice. The live edition counts first and final answers only for browsers sharing site totals. Dated practice and printing are excluded. Scores and streaks are never recorded here.

The 16 editions in `weekly/editions.js` cycle from December 28, 2026. Keep the order stable to preserve dated links. Add new cases at the end before the first repeat on April 19, 2027. After a repeat, start a separate dated rotation if expanding the library so earlier links retain their original questions. For each new pair, review the correct zero-based answer indices, explanations and transfer question. Run `node --test tests/weekly.test.mjs` and check both print buttons on Letter and A4. The browser print command defaults to the student version even from the recap.

## Meet the family

The five profiles at `/family/` use stable fragment links and work without JavaScript. The approved master is `loops family.png` (1536 × 1024) in the BillyLoops project folder. Use its web copy `assets/family-portrait-v1.webp` as the visual reference for new family artwork. Billy has a short salt-and-pepper buzz cut, rectangular glasses and a goatee. Kaia has dark cat-eye glasses, swept-back hair and a coral cardigan. Kip wears orange, Lumi wears her purple bow and Vega wears yellow with a long braid. Keep the same character proportions and lighting across scenes.

The family hero, player portraits and Game Night family scene share one image. The player portraits use CSS background positions in `family/family.css`. If the pose changes, check all five crops on small and large screens and update the family page’s JPEG sharing image from the same source.

Like the parents guide, this page needs no analytics or stored visitor information.

## Family Adventure classroom packs

Open `/teachers/family-adventures/` for the five 10-minute lessons. Print the student set for learners and keep the teacher set separate. The projector runs the matching lesson at `/teachers/present/?adventure=billy` (or `kaia`, `kip`, `lumi`, `vega`). The projector does not save votes or award passport badges.

The shared cases live in `teachers/family-adventures/lessons.json`. If you change the evidence, update the matching diagram in `scripts/family_printables.py`. Bump the lesson URL version in `teachers/present/project.js` and its script version in `teachers/present/index.html` when changing the catalog.

### Five-day AI literacy challenge

Open `/teachers/ai-literacy-challenge/` for a week of 10-minute activities. The AI voice scam guide leads to Kaia on day 1. Each of the 12 guides also links directly to the matching Passport adventure. The challenge brings the five family lessons together with a paper log, a daily reflection and a final poster check. The first page of each booklet is the overview. For day 1, print page 2. Keep the teacher booklet off the shared screen.

A link like `/teachers/present/?adventure=kaia&week=1` returns teachers to that day when they exit the projector. The checklist stores only marked days in this browser. Reset week clears those marks. All lesson plans and printable links work with JavaScript disabled. Teachers who enable both play stats sharing and learning counts contribute to the existing pooled resource totals. The checklist and votes stay private.

Edit guide pairings in `scripts/classroom_guides.py` and the schedule, log prompts and final case in `scripts/learning_week.py`. Keep the final case in the challenge HTML in sync. Run the following from the repository root with ReportLab and the same Liberation Sans fonts used for the other classroom sheets.

```sh
python3 scripts/classroom_guides.py
python3 scripts/learning_week.py
python3 scripts/family_printables.py
```

This rebuilds all 12 guide pages, both sets of lesson panels, the 12 Family Adventure PDFs and the two six-page challenge booklets. Check both sets, the large-screen answer reveals and the links back to each adventure.

## Family activities

Open `/parents/` to try four fictional situations together. Each topic has a shareable fragment link. Without JavaScript, all four sections remain visible and the answers open with native disclosure controls. Use the browser print command or the print button to print just the agreement. The page keeps no answer history and uses no analytics. Keep the source credits with any licensed photographs and review the family safety references when updating guidance.

## Search and navigation

The homepage links to `/games/`, `/teachers/`, `/parents/` and `/family/`. Keep each directory’s HTML links and JSON-LD in sync with the pages in `sitemap.xml`. Only list permanent pages. Round links use their game’s canonical URL, and projector screens stay outside the sitemap. Run `python3 -m unittest discover -s tests -p 'test_public_page.py'` to check page identity, static navigation and lesson guides.

## Missions, result cards and play stats

Start at `#labs`. Each of the six missions has a direct link and three views. The Engineer view can hand off to the next mission. Save a result to make a 1200 × 1200 PNG, copy a challenge or use the device share sheet when supported. My notebook can reopen a result card later. Challenge text and images include the displayed result. The link opens a fresh mission without any drawing, training data or saved score.

Open **Stats** beside the streak or **Menu & settings → Play stats & privacy** to view or export this browser's counts. A finish is counted once per mission opening. In Fool the Hand it means making the final prediction. In Neural Racing it means reaching a race result. Sketch Sense counts the first drawing stroke that produces a prediction. Teach Billy to Walk counts a successful run, AI Playground a perfect map, and Human vs. AI a completed match regardless of winner. Saving and sharing are separate actions. See [play stats](analytics/README.md) for retention, privacy controls and optional hosted reporting.

### Checks for the second set of missions

- Open `#mission=walk`, train five generations, then compare the calm run with a gust on step seven. Change the pace in Engineer and save a result.
- Open `#mission=playground`, place a moon in the map, inspect a prediction and switch to three neighbors. Verify that undo and clearing work.
- Open `#mission=duel`, play nine moves and save. Replay a prediction, change the memory depth, and start a new match.
- Reload and reopen a saved card from My notebook. Check that the PNG contains the right result, the copied link contains only the mission ID, and clearing play stats leaves the notebook intact.

## Project map

| Area | Entry points | Behavior |
| --- | --- | --- |
| Homepage | `index.html`, `assets/main.js`, `assets/studio.js` | Navigation, settings and local quick results. The animated loop is drawn by `assets/palm-loop.js` and the studies by `assets/loop-art.js`. |
| Mechanical hand | `assets/hand.js`, `hand-rig.js`, `hand-mesh.js`, `hand-light.js` | A WebGL 2 rig uses the existing hand image for the metal finish. The fingers follow the wrist, pointer, touch and music. In WebGL 2, a tap on the hand starts the 3.68-second catch in `hand-gesture.js`. The floating loop opens Swarm. Ambient motion turns the hand and ribbon on or off together. |
| Music | `assets/score.js` | “Midnight Drive (Pocket Mix)” fades in when the browser allows autoplay. Otherwise choose **Play music**. Mute and zero volume keep the next visit quiet. Settings offer independent music and effects, a volume slider and an alternate MP3. If the browser cannot start or interrupts playback, choose **Retry sound**. |
| Guided missions | `assets/missions.js`, `assets/sorter.js`, `assets/racing.js`, `assets/sketch.js` | Start Playing launches Fool the Hand. The gallery and command palette also launch Neural Racing, Sketch Sense, Teach Billy to Walk, AI Playground, Human vs. AI, Loophole Bot, Static Sculptor and Pixel Sabotage. Each mission has Play, Discover and Engineer views. The last 30 saved summaries stay in this browser, outside full-lab backups. |
| Quick experiments | `assets/quick-labs.js`, `assets/quick-sim.js` | Four swarm courses rotate on Mondays at midnight UTC. Version 1 links encode only a course number and spacing. Keep the v1 seed, rules and layouts stable. |
| Full labs | `assets/lab.js`, `assets/lab-notebook.js`, `assets/lab-share.js` | Loads simulations on demand. The full notebook supports backup and restore. Quick results use separate browser storage and stay outside those backups. |
| News | `assets/ai-pulse.js`, `assets/pulse-archive.js`, `assets/rally.js` | Current and archived stories use the same action selector. When a lab doesn't fit, a question helps visitors assess the source. |
| Scheduled updates | `scripts/signal_loop.py` | The six-hour workflow owns the feeds and regenerates the public identity files. Edit its templates to keep future updates consistent. |

## Color and motion

Use the cobalt fill with white text for primary actions. The lighter lab accents in `assets/base.css` identify Swarm (cyan), Next word (blue), Evolution (violet), Mapping (mint) and Robot arm (copper). Keep the canvas palette in `assets/loop-art.js` in the same order as the experiment cards. AI Pulse uses the same cool hues and adds rose for industry stories. Keep the feed's original category keys so archived editions continue to work.

## Hand rendering

`hand-rest.webp` and `loop-first.webp` show the opening pose before animation starts and when motion is disabled. Only the 3D renderer needs `loop-hand.webp`, the source texture without the new lighting. Refresh the two stills alongside the fallback video when adjusting the pose or lighting.

The 9.6-second gesture shares the ribbon clock. Positions use pixels in the original 1536 × 1024 artwork, with positive Z facing the viewer. Each hinge transforms its descendants. The forearm rolls first, then the wrist tilts. `palmFrame` projects a point on the palm to place the light source and the center of the loop. Keep the pivot coordinates and their corresponding metal shells aligned.

Browsers without WebGL 2 can use `hand-motion.mp4`, a silent 30 fps rendering of the gesture. Its top half stores color and its bottom half stores the inverse opacity mask. The canvas draws both over the lower two thirds of the composition so the live ribbon passes behind the fingers. The ribbon follows the original idle clip’s video clock. The catch is available only on the WebGL hand. With motion disabled, neither renderer starts. With data saving enabled and no WebGL 2, the hand stays still.

## Guided learning

- Fool the Hand fits a one-question decision tree on two binary simulator readings. Training initially ties, so the light rule wins by design. One counterexample breaks that tie. The four-case score includes familiar cases. Only the reserved combination is a new test.
- Neural Racing trains four generations using the existing 28-driver simulation and seed 2026. Compare a champion on both courses and examine the sensor readings. Engineer simulates a failed sensor without changing the stored champion. The full training lab starts a separate session.
- Sketch Sense centers and rasterizes each stroke sequence into a 16 × 16 input. Its small, fully connected network runs offline. The 32 hidden ReLU units appear in two columns for legibility. The six labels share a softmax. Engineer removes contributions to all outputs in a fixed order, based on the positive contributions to the original top logit. It leaves the drawing and fitted parameters intact. Only an explicitly saved summary enters the notebook.
- Next word transfers its prompt, five illustrative scores, and precise temperature to the language lab. Compare endings uses paired random draws and Top-P 1.00. Old saved text is unchanged, but rerunning a previous comparison can produce a different sample. The hand-set attention illustration does not supply the word scores.

## Reproduce the drawing model

Run `node scripts/train-sketch.mjs` from the project root to regenerate `assets/sketch-weights.js` with the seeded trainer. No build step is needed to run the site. The trainer uses mini-batch Adam and cross-entropy for 14 epochs on 12,000 procedurally varied examples. It quantizes the weights to steps of 0.0001 before checking the fitted model.

The stored network identified 1,779 of 1,800 new drawings from the same generator. On a separate set of 48 hand-specified synthetic examples it identified 46, calling two unusual stars suns. Neither test estimates real visitor accuracy. The five-point vs. six-point challenge intentionally exposes this limitation. Run `node --test tests/sketch.test.mjs` to check the independent set, replay, neuron contributions and the intervention.

## Browser checks before release

- Open `#mission=sketch` and try six points, then five points. The guesses should be Sun, then Star. In Discover scrub the drawing, tap a neuron and use the slider. In Engineer switch off two supporters of the full five-point star. Check for Sun, then restore all for Star. Draw directly, add rays to the circle, undo and clear. Check touch, pen, reduced motion, notebook summary and the handoff to Teach Billy to Walk.

- Open `#mission=hand`, select Broken, test the robot, add a broken blue example and predict Keep. Save, try Discover and Engineer, then return to Play and confirm the result is intact.
- Open `#mission=racing`, predict an outcome, then try Discover and Before impact. With generation 3, the oval driver passes 34 gates, S-curves 12, and a front sensor stuck at zero cuts S-curves to 1. Check the notebook, audio, Back, Escape and direct links.
- In Next word, set the temperature to 2.00. Open the full lab and confirm “walk” stays at 32.6%. Inspect the 100-draw comparison.


- Open [the fixed course](http://127.0.0.1:8000/#challenge=swarm-v1.0.46). Run at 46% for 51/52, then 42% for 52/52. Save a result, open the portrait card and retry from the notebook.
- Switch between all five full labs. Test a prompt replay, a snapshot and the full notebook backup preview. Confirm browser Back returns to the launch area.
- Watch one full hand cycle, move the pointer over the palm, tap the fingers and open Swarm from the ribbon. Turn Ambient motion off and reload. The original hand should appear without any movement.
- Try the menu, command search, sound, motion pause and Hidden Bounce. Check with reduced motion enabled before loading.
- Open [AI Pulse](http://127.0.0.1:8000/#pulse), filter the stories and check the briefing duration. Search [past briefings](http://127.0.0.1:8000/#pulse-archive) and open [research picks](http://127.0.0.1:8000/#signal).
- Test audio, saving a PNG and both clip shapes on a physical phone. Clip export requires canvas stream capture and a compatible MediaRecorder format. A visitor’s prompt can appear in a shared full-lab link. Saved notes stay private.

Keep the custom domain, scheduled workflow and original media intact. The public contact destinations are [@billyloopsdev](https://x.com/billyloopsdev) and [billy@billyloops.com](mailto:billy@billyloops.com).

## Wave 1

- `#mission=loophole` — Billy found a way to earn points forever. Can you fix the rules and get him to the flag?
- `#mission=sculptor` — Turn a storm of noise into cosmic art. How much guidance is too much?
- `#mission=pixel` — Fool a digit classifier with just 12 pixel edits. Can a friend still read the number?
- `#mission=mountain` — Launch a probe into the fog. Can you find the deepest valley in 24 steps?
- `#mission=compass` — Hunt a hidden word among the stars, then solve a puzzle with word arrows.
- `#mission=forger` — Train two rivals to copy a collection of holographic stamps. Keep all four designs alive.
