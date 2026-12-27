# Billy Loops play stats

**By default** — Open **Menu & settings → Play stats & privacy** or search for “stats” in the command palette. The dashboard and JSON export cover the current browser only. Analytics requests require a separate opt-in on billyloops.com. No account or external service is required.

## Using the numbers

- Starts include restarts. Each start counts as one Play view. Each later tab change counts as another view.
- Finishes are the first completion signal per attempt. Exits count the last tab on an unfinished close, restart or noncached page departure. Browser termination can lose the final event.
- Sharing measures actions. A download, copied link or share sheet handoff does not establish that someone published a post or visited a URL.
- Visits begin after 30 inactive minutes. Return visits reflect a prior active minute in this browser within 30 days. These are approximate visits. They cannot be used to count unique people.
- Compact means a viewport up to 760 CSS pixels. Width is classified per event, so rotation and window resizing can change groups. A finish can land in a different group or day from its start.
- For an initial review, compare starts, finishes and exits by mission across all widths. Inspect the most common unfinished tab before changing an experiment. A player may intentionally stop after a single tab.

## Privacy and retention

The local store keeps a minute for visit boundaries and fixed counters for up to 30 UTC calendar days. Older dates are discarded on the next recorded activity. No player identifier, drawing, training point, notebook text, score, prompt, URL or free-form label is included. Export skips the last active minute and preferences. Clear stats leaves notebook saves intact. Browser storage failure switches to in-memory counting for the current page and disables contributions. Do Not Track and Global Privacy Control pause counting entirely.

## Optional site report

Only the production origin offers site contributions. The example configuration defaults to disabled. A browser must separately opt in before the first event is sent. Existing local counts are never uploaded. Participation is voluntary and an opt-in can occur midway through a visit, so the report describes participating actions only. The report uses a rolling 30-day UTC window and has no visitor-level records.

1. Use the existing Billy Loops databases. Keep the two Wrangler environment bindings separate and any actual IDs outside Git. Leave the site endpoint blank until launch. Use a dry run before deploying an environment.
2. Test only with synthetic actions from https://billyloops-preview.invalid against staging. Production ingestion defaults to disabled. Never bind both databases to the same Worker.
3. The additive schema leaves existing views intact. In Cloudflare D1 Studio use SELECT * FROM loophole_daily ORDER BY day DESC for game starts, guide starts and finishes, PDF opens, download requests and all three Classful placements. Prior views omit the new lesson events. Use the account login for private Studio access. Leave the optional HTTP report disabled without a secret.
4. For an approved release, verify the production binding, privacy disclosure, daily cleanup and plan limits. Only after explicit approval, enable collection, set the site endpoint and refresh module versions. Verify consent and revocation. Set COLLECTION to disabled to stop new contributions.

The collector accepts simple plain-text POSTs from the site origin, checks privacy signals again and increments one database counter per day and code. The hosting service processes ordinary request metadata including network addresses. Review its access logging and retention separately. The public ingest route cannot establish that events came from a real player. Treat totals as directional, review service limits and use provider rate controls if needed. Failed requests are dropped without retries.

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
