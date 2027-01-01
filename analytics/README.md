# Billy Loops play stats

**By default** — Open **Stats** next to the challenge streak, use **Menu & settings → Play stats & privacy** or search for “stats” in the command palette. The dashboard and JSON export cover the current browser only. Analytics requests require a separate opt-in on billyloops.com. No account or external service is required.

## Weekly summary on this device

The daily Stats panel starts with the seven local dates ending today. The browser keeps a seven-day window in the existing daily stats record and drops older rows on the next daily write. Each row can hold photo and claim completion flags and one follow-up skill with a solo, guided or missed outcome. Only exact local records are counted. The calendar never estimates a player’s history from UTC counts or the streak.

This summary spans all screen sizes. The width filter applies to the 30-day tables below. The weekly data is included in local JSON exports. No skill or follow-up result is sent to the site collector. Privacy signals and local opt-out pause the summary. Clearing stats removes the week and leaves the streak and pending follow-ups intact. Clearing follow-ups removes their weekly results and keeps the daily game counts.

## Private game dashboard

Open the [private dashboard](https://billyloops.com/play-the-news/dashboard/) and enter the owner's dashboard key. Select 7, 14 or 30 UTC days, refresh or download a CSV. Lock before leaving a shared screen. The dashboard clears its in-memory key and results on lock, navigation or 15 minutes of inactivity. Keep downloads private.

The public static files contain only the sign-in screen and rendering code. The Worker checks a dedicated high-entropy `NEWS_DASHBOARD_KEY` on each request to /games-report or the original /news-report. The report includes only aggregate game, lab, daily challenge and classroom counters. Select a title for daily detail or download all game rows at once. Game starts and finishes count once per opted-in browser, game and UTC day. The browser checks yesterday locally for a same-game return. Raw starts and views are separate and can include repeats. The dashboard never uses the wider `REPORT_TOKEN`. Provision a different random 32-byte key per environment through Wrangler secrets. Keep keys out of URLs, source files and logs. Rotate the secret to revoke future requests or remove it to disable the dashboard. No database migration is needed.

### Release review

Open [Release review](https://billyloops.com/play-the-news/dashboard/#launch) with the usual owner key. It uses the same in-memory report and the game and screen filters. The 7/14/30-day control still applies to the rest of the dashboard. Locking removes the release review. Only an explicit CSV download saves results. Keep those files private.

- **First two full weeks.** The report starts on a partial December 28, 2026. December 29 includes the gameplay release, a new episode and a follow-up fix. The December 30–January 5 reference and January 6–12 comparison both follow those releases. This measures change after rollout. It cannot estimate the causal effect of the release.
- **When to compare.** A finish can arrive on the next UTC date and a return requires another start of the same game that day. Exclude today and yesterday from both periods. The reference settles January 7, 2027 UTC. Export the first full comparison January 14–28 UTC while all dates are in the 30-day report. Save the all-games export and, if needed, separate compact and wide exports.
- **Latest two settled weeks.** After the original dates leave the report, compare the two adjacent seven-day blocks ending two UTC dates before the report update. Each compares matching weekdays. Overlapping reviews share observations. Use fresh, non-overlapping dates before concluding a change has persisted.

Read plays as opted-in browser-game-days. Sum raw counts before dividing. Completion uses finishes / plays. Next-day return uses returns / eligible plays on the original play dates. Today, yesterday, unavailable outcomes and zero denominators cannot supply a rate for comparison. Page loads, repeated lab views, exposure-linked steps, scores and local awards are separate populations. Real or AI? and Hallucination Hunter use the same answer for play and finish, so check matched view-to-answer activity instead of flagging their completion. Changes in the mix of games can move the overall rates.

**After the measurement update.** Keep the first two full weeks as a historical export. For mission starts, completion, next-day return and daily views, exclude the switch day and wait until both settled weeks use the new definitions. With a release on UTC date D, select Latest two settled weeks on D + 16 UTC. This covers D + 1 through D + 14 with the following day available for returns. Record the actual deployment date with the export. A browser with a cached page may still use older code.

**How the queue works.** A watch begins at 25% and 10 fewer plays, 10 percentage points lower completion or 5 points lower next-day return. Review additionally requires 30 reference plays, 30 comparison plays for rates, at least four declining weekday pairs, and a decline at least three times a simple estimate of sampling noise. A weekday pair needs three reference plays and, for rates, three comparison plays. For counts the noise scale is the square root of total plays across both periods. For proportions it is `sqrt(p × (1 − p) × (1/n + 1/m))` where p is the pooled outcome rate and n and m are weekly denominators. These are prioritization rules. Repeat players, clustered activity and many simultaneous comparisons preclude interpreting them as calibrated significance tests. Small samples can hide meaningful changes.

**Check data first.** Missing dates block comparison. Inconsistent counts or screen sums block the affected game. A silent day across the selected screen group pauses game flags. A channel with at least 30 events on six or seven active days in one week and three or fewer active days in the other week prompts a coverage check, including within a screen group. These checks can detect some gaps in the zero-filled report. They cannot establish uninterrupted collection. Pooled rate drops without declines in either screen group get a screen-mix note.

**What to test next.** Check consent coverage, traffic, loading and event delivery before attributing a change to a game. Inspect the matched view and start counts separately from total plays. Expand a game to see a proposed test and the behavior to protect. Compare one change at a time with the same task, counterbalance order and check compact and wide layouts. Treat the next-day signal separately from same-day retries. Exclude changed metric definitions or missing game routes from a longitudinal comparison.

### AI News Lab

The dashboard’s AI News Lab section uses the screen-width and date filters. Anonymous episode events are under `days[].newslab` and `days[].widths[width].newslab`. A post-win replay counts as both a start and a replay. A resume counts separately. A finish earns the episode badge. Each run of the agent simulation, including retries, can produce a score, even if the player stopped early. Repeated attempts count here. The existing player-day, exposure and return measures still use one eligible browser per game per UTC day. Homepage taps, card opens and save requests can repeat. Save requests do not establish a successful download.

Agent Safety Scores require both general sharing and a separate explicit score opt-in. The 21 fixed score codes `scorea` to `scoreu` correspond to 0 to 100 in five-point intervals. A weighted mean uses the submitted scores as its denominator. The collector never receives nicknames, card content, budgets, itinerary details or specific purchase decisions. There is no backfill. Preview counters stay in the current tab.

Before public release, deploy both the activity and page-count Workers and refresh the private weekly reader from the same source. Verify with synthetic data before shipping the frontend. The existing schema needs no migration. Exclude each partial launch day and older dates from comparisons.

### Family picks

In **All games → Family picks**, the four counts measure individual recommendation cards. Shown requires half the card in view in a foreground tab or a direct activation. A click includes keyboard activation and opening in a new tab. The first matching game start and finish must be in the same tab within 30 minutes of the click. A different game start, another selection, clearing stats or withdrawing sharing cancels the handoff. Replays can show fresh cards but never earn multiple starts from the same click. These measures are separate from unique game player-days.

Only opted-in game activity is eligible. Practice, archived rounds, forced coaching trials and weekly family voting are excluded. The fixed catalog supplies the source, host, destination and allowed game IDs. The browser holds the pending card in session storage with its screen group, UTC day, expiration and started game. No link parameter or player ID is used. Only a fixed action code crosses the wire. UTC rollover events are folded into the previous display day. Use the period and screen controls above the panel. The CSV lists daily rows with activity for that selection. Missing dates before launch have no recommendation coverage.

Deploy the collector before the site. The authenticated games report uses the existing daily table and retention policy. The first UTC date is partial. No prior totals are reconstructed.

### Game views, starts and finishes

**From view to finish** counts a game once per opted-in browser and UTC day. A visible launch card for a full mission, visible game controls, or the ready screen of an opened challenge counts as a view. A direct start in a visible tab also qualifies. Loading a page alone does not qualify. Timing, missing requests and blocked storage can affect totals. Archive practice in Play the News and old weekly quizzes are excluded.

Full missions count a start once the playable controller has mounted. A load failure, a superseded load or closing a still-loading mission earns no start. Successfully opening a standalone mission still counts before the first move. A daily choice covered by a modal does not count as visible. Mark the rollout day when comparing these starts and views with older clients.

Only starts and finishes associated with a shared game view contribute to these rates. The screen group is set on first view. A finish just after midnight is credited to the previous start date. Only an actual start makes a player eligible for a next-day return. Earlier totals remain in the original rankings. The first date of view coverage may be partial. CSV columns for earlier days are blank. A dash means no denominator, unavailable data, or inconsistent steps.

Deploy the collector and private report before the browser changes. The existing daily table stores the new fixed codes. Each seen start or finish increments its original counter and the corresponding view-based counter in one statement. No database migration, new permission, visitor identifier, or changes to page counting are required.

For Alignment Protocol (`alignment`), a reward-slider input or guard change starts play. Only a manual run after that edit finishes it, and only once Kip reaches an aligned outcome with 100% human utility and no exploit. Automatic demos, chamber switches and resets do neither.

Prompt X-Ray and the retrieval lab share `xray`. Editing a nonempty prompt, selecting a sample or experimenting with retrieval starts play. Copying an upgrade successfully, exporting a card or selecting a matching passage for review finishes it. Automatic retrieval alone cannot finish the game. A direct copy or export with a nonempty sample also qualifies as a start. The counter receives only the game ID and action. Keep prompts, notes, questions, analysis and retrieved content local.

Echo Tide (`echoTide`) counts a player launch or an intentional input on the active rescue, then a rescue of all survivors on that run. Pre-launch settings and previews do not count. Keep historical `echo/launch` clicks separate. Agent Lab (`agentLab`) starts with a guardrail change, recommended fix or trace and finishes when all three missions are patched. Arena (`arena`) counts the first vote and the vote that completes all matchups. Votes, settings and saved progress stay local. Restoring progress cannot create a play.

### Play stats and privacy

After a qualifying finish, a player who has never chosen a sharing preference may see a one-time invitation. Play the News and Weekly wait for the recap. Other games use the existing finish signal. Keep the result, replay and next actions usable. When a result has its own layout, add an inline anchor in `assets/play-invitation.js`.

The invitation stores only `billyloops.play.invitation.v1=1` in this browser to prevent repeat prompts across games. No invitation impressions or responses are reported. **No thanks** leaves the existing preferences unchanged. **Review settings** opens the same privacy controls with sharing off. Only an explicit opt-in shares future actions. Keep the invitation out of previews, opt-outs and browsers with privacy signals or unusable storage.

Give each game a visible `<button type="button" data-play-stats aria-haspopup="dialog" hidden>Play stats &amp; privacy</button>` near its controls and load `/assets/play-stats.css`. The shared `initEngagement()` activates it automatically. For standalone controllers call `bindPlayStats(stats)` with the game’s existing counter. Pages with their own opening behavior, such as pausing the news timer, use `data-play-stats="custom"` and call `stats.open()` themselves. Keep the tracker-free family and classroom modes independent.

Latent Odyssey 3D (`latent`) counts the first manual axis-slider input as play. Presets and randomized worlds are previews. A manual transition into resonance lock during that mission counts as a finish. Changing tabs or watching Auto-SLERP never earns a play or finish. No coordinates, presets, images or mission choices are sent.

AI Safety Red-Team Gauntlet (`redTeam`) starts with a simulation requested by the player, a preset choice or a defense change, including Auto-Harden. The first transition to all three missions hardened finishes it. Opening a tab, changing the explanation depth or resetting the defenses does neither. No prompts, settings or simulation results are sent.

### Checking coverage

1. Register new titles in `assets/engagement-schema.js` and their paths in `assets/game-coverage.js`. Use a separate ID per independently ranked mode. Add a reviewed exception for an intentional non-game page. Weekly Family Game Night must remain tracker-free.
2. Regenerate [the public route manifest](/assets/game-coverage.json) with `node scripts/check-game-tracking.mjs --write-manifest` after editing the reviewed routes. Commit the generated file with the changes. The normal tracking check reports a missing or stale manifest. Version 1 contains the sorted game ID to path mapping and exact reviewed exceptions. It contains no player data. Readers should compare IDs with the actual report, keep unrecognized routes visible and preserve warnings when the manifest is unavailable.
3. Connect the shared opt-in counter to visible controls, intentional play and completion. Run `node scripts/check-game-tracking.mjs` and the Node and Python test suites. The source check looks for unreviewed pages, unknown IDs and missing controller wiring. New standalone games use a local `main.js` by default. For a shared adapter, declare the entry point and test the game events. A static check cannot prove that a player can reach a finish.
4. The existing hourly Signal Loop runs the coverage test through Python discovery. It emits GitHub warnings and a run summary for coverage gaps without interrupting news publishing. Locally the test fails on a gap.
5. Bundle the private weekly reader and collector from the same revision before publishing the site. The weekly reader uses the shared game registry and original start, finish and return counters. Verify both with synthetic data and compare the deployed game counts. Keep reader configuration and credentials outside Git.
6. Dashboard refreshes and the private weekly report check the public homepage, games directory and sitemap. The dashboard checks its bundled rules. The weekly reader calls `checkWeeklyGames` to load the reviewed routes alongside the three listings. It uses exact route matches and checks every game ID against the reader, including modes on a shared page. New unreviewed pages remain visible. Missing, invalid or incompatible data leaves the bundled rules in force and lists the manifest under unavailable sources. It sends no credentials or visitor events. Zero plays alone never trigger a warning.

### Reading the dashboard

- **All games** defaults to player-days. You can rank by finishes, completion rate, next-day returns or return rate. The return count shows its eligible player-days alongside it. Pending days stay out of that denominator. One browser can contribute to several games each day. Unfinished counts subtract recorded finishes from starts. Missing events and plays still in progress can affect the difference. For the single-answer daily games, use **Daily challenges** to compare playable views with answers.
- **Compact** covers browser widths up to 760 CSS pixels. The screen comparison always shows both widths. Other totals and the game CSV follow the screen selector. Width does not identify a device.
- **Seven-day return** uses the most recent eligible first-finish dates within the available 30 days. It counts another daily finish on one of the next seven local dates. The newest nine UTC dates stay pending to allow for time zones. Pending first finishes stay out of the denominator.
- **First try correct** divides correct first evidence checks by shared first outcomes. **Correct after hint** divides successful retries by shared retries attempted. This measures immediate recovery. Later follow-up results stay local.
- **Classroom resources** counts teacher link clicks and current weekly print requests, including repeats. The Family Adventure and 5-day challenge pages share the existing project, student PDF and teacher PDF totals. The resource counter sends no lesson, character, PDF page or completion status. These totals cannot establish completed downloads, printing or classroom attendance. Projector pages send no events.
- **Lesson guide views** ranks all 12 guide pages by page loads within the chosen dates. The existing cookieless counter collects no width, so this section always covers all screens. The first four guides started counting earlier on launch day. The other eight start at the reporting update. There is no backfill. Guide views and optional resource clicks have different privacy settings and cannot establish a per-guide click rate.

### Optional evidence and resource counts

In **Play stats & privacy**, the separate **Also share learning counts** preference starts off. Existing contributors must also enable it. Clearing stats or turning off site sharing resets it. Earlier outcomes are never backfilled. The first daily view must be eligible for site sharing. An eligible retry is linked to the original miss only in the current page's memory. The collector stores daily counts by width, activity and outcome without a question, answer choice, lesson ID or individual record.

## Play the News

For direct database access in **Cloudflare → D1 → billyloops-counts → Studio**, run either query. The first gives the last 30 UTC dates, newest first. The second gives pooled totals and percentages. The private JSON report also exposes `playTheNews.days` and `playTheNews.summary`.

```sql
SELECT * FROM play_the_news_days ORDER BY day DESC;
```

```sql
SELECT * FROM play_the_news_summary;
```

- **Players** counts opted-in browsers that answered round one. **Finishes** counts those that also answered round two. Replaying or refreshing does not add a second count that UTC day. A finish just after midnight is credited to its start day.
- **Next-day returns** counts the original players who answered round one again the following UTC day, even if they never finished the first game. The percentage divides returns by players on the original date. Today and yesterday stay blank until the next day has ended. Blank percentages can also mean zero eligible players or more events than starts.
- **Player days** adds daily counts. One browser playing on three days contributes three. Devices, resets, missing events and shared browsers affect counts. Empty dates before launch have no historical data. Only players who opt in before starting contribute. No answers, scores, story text or browser IDs go to the collector.
- **Stats & privacy** inside the game shows only that browser's activity and sharing preference. Two UTC dates of browser state deduplicate plays and detect returns. The existing clear and withdrawal controls remove return eligibility.
- Apply both additive play_the_news views from schema.sql before deploying the Worker and page. Verify with synthetic events only on staging.

## Daily challenges

Open **Cloudflare → D1 → billyloops-counts → Studio** with the Billy Loops account. Run the first query for the rolling 30-day report. The second shows daily numbers for the photo and claim games.

```sql
SELECT * FROM daily_challenge_summary;
```

```sql
SELECT day, sum(photo_views) AS photos_seen, sum(photo_answers) AS photos_answered,
       sum(photo_checks) AS photo_checks, sum(claim_views) AS claims_seen,
       sum(claim_answers) AS claims_answered, sum(claim_checks) AS claim_checks,
       sum(browser_days) AS browser_days
FROM daily_challenge_days
GROUP BY day ORDER BY day DESC;
```

- Start with the **all** row. Compact and wide use the width at the game's first view. Each browser counts at most one view, first answer and follow-up choice per game per local day. Opening the homepage or a direct game link can count a view when the choices are playable and on screen. A hidden game, broken photo pair, practice round, retired link or retry cannot add another daily result.
- **completion_pct** divides first answers by views. Any answer that reveals the explanation qualifies. **evidence_check_pct** measures how often players try “Before you share” after that. Neither metric measures accuracy. If many players answer but few try the check, inspect where the check appears after the answer on a small phone.
- **browser_days** credits one finished day to the first game completed on that device that day. A player may finish both games. Multiple devices, storage resets and shared devices make this unsuitable for counting unique people.
- **seven_day_return_pct** is the percentage of eligible first finishes followed by another daily finish on one of the next seven local dates. The first qualifying finish starts a 30-day observation period in the opted-in browser. A second game that same day does not qualify. After a reset, withdrawal or expiry, the next finish with consent starts a fresh observation.
- **pending_first_finishes** are still being observed. The numerator and denominator exclude the current UTC date and the preceding eight dates to allow a full seven local dates plus UTC boundary differences. A first finish on December 28 UTC is eligible on January 6 UTC. A blank rate means there is no denominator or the counts are inconsistent. Check the sample size before interpreting a change.
- Dates are UTC at the collector. A first view and a finish can fall on different UTC dates. Aggregates can lose events during navigation or if individual requests fail. The browser uses Web Locks where available to deduplicate simultaneous tabs. Compare trends over multiple dates.

The daily game and date, last step and width group stay on the device. The streak is independent of stats. A new opt-in does not upload earlier counts or the rest of a round already viewed locally. When sharing, a first finish saves its local and UTC dates, original width and a returned flag in the browser. The next qualifying finish sends a fixed delay code (zero through eight UTC dates). The collector immediately increments a total for the first date and width. No round key, URL, selected option, player ID, exact timestamp or per-browser history is stored in D1. Clearing stats and revoking participation remove the local return marker. Existing site totals are anonymous counts and cannot be unwound per browser.

Deploy the two additive `daily_challenge_*` views in `analytics/schema.sql` before the matching Worker, then publish the site. Check staging only with synthetic events, using the staging binding. The optional private JSON report includes `all.dailyChallenge`, `compact.dailyChallenge`, `wide.dailyChallenge` and `dailyChallengeByDayUTC`. Run `node --test tests/daily-stats.test.mjs` to verify browser consent and the Worker against in-memory SQLite. Reverting the site stops new client contributions from updated pages. The previous Worker can run with both views in place.

## Using the numbers

- Starts include restarts. Each start counts as one Play view. Each later tab change counts as another view.
- Finishes are the first completion signal per attempt. Exits count the last tab on an unfinished close, restart or noncached page departure. Browser termination can lose the final event.
- Sharing measures actions. A download, copied link or share sheet handoff does not establish that someone published a post or visited a URL.
- Shared visits start with the first eligible activity after opting in. Changing the preference sends nothing. A gap of at least 30 minutes between eligible activities starts another visit. A return visit requires earlier shared activity in this browser within 30 days. Local visits have their own timer. Private actions never start, delay or classify a shared visit. Visit counts do not measure unique people, completed games or same-game next-day returns.
- Compact means a viewport up to 760 CSS pixels. Except for daily challenges, width is classified per event, so rotation and window resizing can change groups. A finish can land in a different group or day from its start.
- For an initial review, compare starts, finishes and exits by mission across all widths. Inspect the most common unfinished tab before changing an experiment. A player may intentionally stop after a single tab.

**Visit comparison across releases.** Older clients used local activity to time shared visits. They could omit a visit after a private homepage load or classify one using private history. The first shared visit on an updated browser starts fresh. Mark the rollout day when comparing first and returning visits. Do not backfill either count. This timer change leaves the game-day and page-view definitions intact.

## Privacy and retention

The local store keeps the last active minute, the last shared activity minute when participating, and fixed counters. Clear stats or stop sharing to forget the shared minute. Minutes expire after 30 days and stay on this browser. The counters cover up to 30 UTC calendar days. Older dates are discarded on the next recorded activity. No player identifier, drawing, training point, notebook text, score, prompt, URL or free-form label is included. Export skips both visit timers and preferences. Clear stats leaves notebook saves intact. Browser storage failure switches to in-memory counting for the current page and disables contributions. Do Not Track and Global Privacy Control pause counting entirely.

## Optional site report

Only the production origin offers site contributions. The example configuration defaults to disabled. A browser must separately opt in before the first event is sent. Existing local counts are never uploaded. Participation is voluntary and an opt-in can occur midway through a visit, so the report describes participating actions only. The report uses a rolling 30-day UTC window and has no visitor-level records.

1. Use the existing Billy Loops databases. Keep the two Wrangler environment bindings separate and any actual IDs outside Git. Leave the site endpoint blank until launch. Use a dry run before deploying an environment.
2. Test only with synthetic actions from https://billyloops-preview.invalid against staging. Production ingestion defaults to disabled. Never bind both databases to the same Worker.
3. The additive schema leaves existing views intact. In Cloudflare D1 Studio use SELECT * FROM loophole_daily ORDER BY day DESC for game starts, guide starts and finishes, PDF opens, download requests and all three Classful placements. Prior views omit the new lesson events. Use the account login for private Studio access. Leave the optional HTTP report disabled without a secret.
4. For an approved release, verify the production binding, privacy disclosure, daily cleanup and plan limits. Only after explicit approval, enable collection, set the site endpoint and refresh module versions. Verify consent and revocation. Set COLLECTION to disabled to stop new contributions.

The collector accepts simple plain-text POSTs from the site origin, checks privacy signals again and increments a single aggregate counter per request. The hosting service processes ordinary request metadata including network addresses. Review its access logging and retention separately. The public ingest route cannot establish that events came from a real player. Treat totals as directional, review service limits and use provider rate controls if needed. Failed requests are dropped without retries.

## Local verification

Run `node --test tests/engagement.test.mjs` from the repository root with Node 22.23 or newer. The tests exercise the real schema against in-memory SQLite through a D1-compatible adapter. They require no account or network. Hosted routing, access controls and scheduled execution still require deployment verification.

## Loophole Bot

Open Play stats & privacy from the chart icon in the game header or the homepage menu. The browser view covers 30 UTC days. The optional authenticated report exposes all.loophole, compact.loophole, wide.loophole and loopholeByDayUTC. Dates without recorded actions are omitted. Match daily totals against verified Classful seller orders using the same date boundaries. Do not label clicks as sales or assume an order came from a particular click.

- Full-game starts reuse start/loophole, including restarts. Guided starts require a prediction. A finish is recorded once when the corrected round reaches the flag, including skipped animations.
- Opening the PDF or selecting its thumbnail is separate from selecting Download. Saves inside a PDF viewer and completed downloads are unobservable.
- Classful clicks are grouped by homepage, game panel and lesson preview. Repeated clicks count again. No cross-site identifiers or customer data are collected.
- Only opted-in events appear in the site report. For a new release, compare days after activation only. Browser totals can include earlier game starts.

## AI Games Bundle

Deploy the updated collector with its shared schema and apply the additive SQL view before releasing the game pages. Compare the two page sources with `SELECT day, from_loophole, from_racing FROM bundle_daily ORDER BY day DESC`. The report returns bundle totals by layout as well. Counts cover opted-in clicks, including repeated clicks. Compare separately with Classful orders. The single-lesson Loophole Bot counts exclude bundle clicks.

## Loophole Bot visitor study

The question is whether selecting a rule helps someone apply the lesson without hints. Both versions begin with the same prediction and use the same redesigned board, comparison and first recycling question. Guided explains the fix. Choice offers three rules and a hint. This comparison measures that coaching difference. It cannot isolate the effect of the redesign as a whole.

At the first prediction on the canonical game page, participating browsers have a 50% chance of either version. No version is shown before that decision. The browser remembers only the version and UTC day for the trial, alongside its existing stats. A new claim can be made after 30 UTC dates or a local reset. Private previews and URLs with a mode override never contribute. A first play with sharing off defaults to Choice and stays outside the study. A later opt-in never uploads prior actions. DNT, GPC and unavailable storage keep the game playable without sending study data. Existing opt-in is site-wide. The screen group is fixed at prediction. The first round ends on restart, page exit, revocation or a 30-minute cap. A second prediction after solving counts as a replay once.

Day and version are not person identifiers. Clearing storage, shared browsers, different devices, lost requests and UTC boundaries can affect comparisons. Web Locks serialize simultaneous tabs where available. Unlinked event totals are directional. A replay means a new prediction in the same page session after solving, not a later visit.

### Read the results

In the private Billy Loops D1 console, run the following query for the rolling 30 UTC dates, pooled across widths.

```sql
SELECT variant, starts, correct, learning_pct, answers, accuracy_pct,
       flag_pct, solve_pct, replay_pct
FROM loophole_trial_summary;
```

For the starting day, device split and uneven enrollment, use the daily rows. Pool counts before dividing. Do not average the daily percentages.

```sql
SELECT * FROM loophole_trial_daily WHERE starts + flags + answers + solves + replays > 0
ORDER BY day DESC, layout, variant;
```

The existing private report, when enabled, includes all.loopholeTrial, compact.loopholeTrial, wide.loopholeTrial and loopholeTrialByDayUTC. The game stats dialog shows only local practice, including repeated rounds. No public page can fetch the private report.

| Measure | Interpretation |
| --- | --- |
| learning_pct | Primary measure. First correct answer divided by all starts. Drop-offs stay in the denominator. |
| accuracy_pct | First correct answer divided by first answers. Compare with the primary measure to spot drop-offs. |
| flag_pct | Reached the flag divided by starts. |
| solve_pct | Solved the final challenge, including retries, divided by starts. |
| replay_pct | Started a new round after solving divided by starts. |

A blank percentage indicates no denominator or a numerator above its base. Check exposure balance, missing requests and any partial days first. Inspect the first seven complete UTC days for data quality and counts. Choose a minimum meaningful difference and sample target before evaluating a winner. Report small samples as inconclusive. The study does not link to individual purchases.

### Release order

1. Run the Node and Python suites. Confirm the additive views and the Worker using the isolated SQLite integration tests. Never send synthetic event codes to the production database.
2. After release approval, verify the Billy Loops Worker and D1 binding in the dedicated profile. Apply the two additive study views from schema.sql, verify both rows, and deploy the matching collector before merging the game page. Preserve existing bindings, access controls, scheduled cleanup and disabled request logging.
3. Verify both preview modes and the main arcade entry. On the live site, confirm the privacy default, then review the first genuine opt-in counts in the private report. A click alone does not verify ingestion.
4. To pause the experiment without stopping existing reports, roll the game back to the previous revision first. The added views can remain. Preserve historical counters and review the Worker separately.

## Featured homepage challenge

For dates after the homepage feature ships, `owner_daily.bot_launches` counts the first prediction per visit from the featured card or its trailer. The shared counter recognizes a same-origin homepage referrer and the temporary `#featured` fragment, which it clears on game entry. Opening the game, watching, restarting and replaying do not add another launch. These launches are also tutorial starts, so do not add the two totals. They count starts, not unique players. Referrer restrictions and optional sharing can lower the reported count.

The existing `launch/loophole` event uses the ordinary compact/wide layout groups. It includes no trial arm or referrer. Keep this count separate from the one-round `bottrial` comparison. Preview counts stay in local play stats.

## Comparing the two homepage games

The private preview keeps counts in the current browser. Keep preview activity separate from visitor data. After release approval, apply the additive view and update the collector before enabling the new homepage. The collector accepts only fixed codes of the form `<layout>/arcade/<game>/<action>` for `compact` and `wide`. It receives no prompt text, images, clipboard contents, player names or URLs.

| Action | What counts |
| --- | --- |
| `start` | First prediction in a Loophole Bot round or first answer in a Fix the Prompt round |
| `finish` | Solving the final puzzle |
| `retry` | Another attempt after a wrong choice |
| `replay` | First answer or prediction in a fresh round after solving the previous one |
| `home` | First start after following a direct homepage feature link |
| `copycozy`, `copymovie` | Successful clipboard writes for the respective Fix the Prompt result |

Read `all.arcade`, `compact.arcade` or `wide.arcade` in the authenticated report for 30 UTC days of opted-in action totals. Each has a `loophole` and a `prompt` group. The daily breakdown is `arcadeByDayUTC[day][layout]`, including `all`. In Studio, `SELECT * FROM arcade_daily ORDER BY day DESC, layout, game` includes days without activity. Copy columns for Loophole Bot are null.

These totals measure actions and cannot identify unique players. Home starts and replays already count toward starts. Keep these figures separate from legacy launches, tutorial milestones and the `bottrial` comparison. A player can finish on a different day or layout from the one where they started.

## Cookieless page counts

Page loads are separate from optional play and lesson reporting. The AI briefing total includes the archive and its dated pages. Older challenge replays are practice and do not add daily starts or finishes. A visible load of a page in one of the 28 eligible groups (including all twelve teacher guides and Creator Studio, excluding shared Studio play links) sends only an allowlisted page code and broad source category by default. The browser classifies the referring host locally. No URL, query, fragment, IP address, cookie, visitor ID or gameplay data is stored by this counter. Cloudflare processes network metadata. See [Page privacy](/page-privacy/) for the browser opt-out. GPC, DNT, explicit local-only or disabled play stats, blocked storage, previews, embedded frames and automated browsers suppress requests. The family guide, projector, dashboard and privacy settings page have no counter.

The pages Worker accepts only a plain-text POST to /view and atomically increments two independent UTC totals under pv/page and pv/source in the existing daily table. The existing cleanup limits retention to 30 UTC dates. Nothing links a source to a page or a person. These are approximate page loads, including reloads. Missing referrers appear as direct or unknown. Internal navigation is shown separately. Counts can be affected by bots, request blocking and link previews.

Use analytics/pages.example.toml as a template outside Git. Keep staging and production bindings separate. Leave request logging disabled. Dry-run, then test only the staging endpoint with the preview origin and staging database. After owner approval enable the dedicated production counter, then release the public page includes. To pause collection set its COLLECTION flag to disabled. The private Studio reader uses fixed aggregate labels only. When adding a guide, extend the fixed guides list in assets/page-counts.js, synchronize its code and title in the private reader, and update both Workers before publishing the guide. Keep the original codes for existing pages. Game sharing still requires opt-in.
