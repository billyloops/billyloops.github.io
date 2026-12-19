# Billy Loops play stats

The site works without a backend. The checked-in `COLLECTOR` is blank. Opening `/#play-stats` shows this browser's counts for 30 UTC dates and does not record a visit or view. The same report is available from **Menu & settings → Play stats & privacy** and through command search.

## Read the private owner dashboard

Sign in to **Billy Loops** in Cloudflare. Select **D1 → billyloops-counts → Explore Data → owner_dashboard**. Open the sidebar if needed. Refresh the grid to read current totals. Collapse the sidebar on a small screen. Select **owner_daily** for the 30 individual dates, newest first.

Cloudflare authenticates the owner through the existing account. Anyone with D1 read access in that account can see these views. No public page, browser key or new login is needed. The separate **billyloops-counts-staging** database contains only tests. Never use it to measure sales or audience activity.

| Row | Interpretation |
| --- | --- |
| Website visits | A new participating visit starts at the first action after opt-in or after at least 30 inactive minutes. A reload during that time adds a page view. Visits are approximate and can repeat. |
| Game launches | A mission loaded successfully. Restarting adds an attempt without another launch. |
| Game completions | The first completion signal for each attempt. A retry can finish, and a completion may fall on a different day from its launch. |
| Classroom lesson clicks | The classroom or teacher button that jumps to the printable lesson card. Direct visits to the card skip this action. |
| Classful clicks | Outbound activations from the lesson card and the game panel. The following two rows split that total. A person can click more than once. |
| Loophole Bot launches and completions | Subsets of the corresponding all-game totals. |

Today is in progress. Seven and 30 days include today. Zero means no matching events were recorded. It cannot establish that nobody visited. Participation is optional and different actions can come from different people. Avoid treating the columns as a per-person funnel.

**Only Classful can confirm a paid order.** Check the product's completed paid orders there. A post that links straight from X to Classful bypasses this site. Keep X link clicks, website clicks and confirmed orders in separate columns. Do not attribute a purchase to a visitor or post on the basis of timing.

## What stays private

- Local storage holds fixed counts, the last active minute and a flag indicating whether that activity was contributed. Only today and the prior 29 UTC dates are included. Expired data is removed on the next permitted site or stats open, even when local counting is off. The site cannot erase browser storage while closed or blocked. Export omits the minute, flag and preference. Clearing local stats leaves the notebook intact.
- An HTTPS collector enables a separate unchecked sharing option. A change of endpoint needs fresh consent. Earlier activity is never replayed. Browser storage failure disables contributions. Global Privacy Control and Do Not Track pause both counting and reporting. Turning sharing off stops future sends across tabs. Already combined counts cannot be linked back to a person.
- Each request contains one fixed code and no cookies, referrer, player ID, URL, drawing, prompt, score, free text, notebook contents, price, order ID or buyer information in the application payload. Codes specify the screen width group and activity, mission, stage, share method or button. Compact means at most 760 CSS pixels. Screen rotation can change groups between actions.
- D1 stores only UTC date, event code and count. Studio views compute totals without copying records. The Worker filters reports to today and the preceding 29 dates. Scheduled cleanup removes expired rows even without traffic. The insert trigger repeats the cleanup when a new day/code appears. Monitor failures and quota exhaustion because these can defer physical cleanup.
- Cloudflare receives standard network metadata, including IP addresses. Leave application logs and traces disabled. [D1 Free Time Travel](https://developers.cloudflare.com/d1/platform/limits/) can retain recovery copies for seven more days. Verify the child-facing disclosure, actual host practices and applicable consent requirements before enabling collection. The optional checkbox alone does not verify a parent's identity.

## Provision and verify

1. Verify the dedicated account, [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/). At the December 2026 setup, daily limits were 100,000 Worker requests, 5 million D1 rows read and 100,000 rows written. The account had 5 GB total D1 storage. These limits are shared across environments. Keep the free plan and drop failures without retries.
2. Use the existing separate D1 databases. On a fresh install, create the two named databases first. Apply `schema.sql` in each. The table, trigger and views use `IF NOT EXISTS`. For a later change to an existing view, use a reviewed migration. Keep account IDs, database IDs, real Wrangler configuration and credentials outside the public site and Git history. The example uses placeholders.
3. The test Worker is **billyloops-counts-staging**. Bind only `STAGING_DB` to the database of the same name. The test origin is the reserved `https://billyloops-preview.invalid`. Both a missing database and two simultaneous bindings fail closed. Verify the test Worker has no site domain route, no logs or traces and an hourly UTC cleanup trigger.
4. Use a single ES module bundled from `worker.mjs` with its shared schema. From the analytics directory, an isolated Wrangler configuration can be checked with `wrangler deploy --dry-run --env staging`. Keep the site endpoint blank during staging. Test the Worker with synthetic plain-text codes only.
5. Expect HTTP 401 and an empty body for an unauthenticated GET to `/report`. Studio works without `REPORT_TOKEN`. Leave that secret unset. The optional JSON interface only accepts a long bearer secret in an Authorization header. Do not place any key in a URL, browser script or exported report. The JSON view includes starts, tab views, exits, shares, lab opens and width groups. Starts include resets and imply a Play view. An unfinished attempt can lose its final exit if the browser terminates.
6. Check that the real site origin, GPC, DNT, bad lengths, unexpected codes, query strings and purchase events cannot add test rows. A successful test POST returns 204. Compare the two Studio views to known counts. Test the date boundary in staging and verify the [scheduled handler](https://developers.cloudflare.com/workers/configuration/cron-triggers/) separately from the insert trigger. Origin checks constrain ordinary browsers, but public requests can be imitated. Treat totals as directional.

## Production hold and rollback

Only after explicit owner approval, deploy the reviewed Worker to **billyloops-counts**, bind only `DB` to the real database and confirm the daily midnight UTC trigger. Start with `COLLECTION="disabled"`. Verify the anonymous report is closed, logs and traces are off, and writes fail. Then enable the approved collector with `COLLECTION="enabled"`. Set the site constant to the verified HTTPS endpoint ending in `/event` and refresh the module versions in `assets/main.js`, `index.html` and `game-night/index.html` for the reviewed release. Repeat the browser checks on the final commit before merging. Verify the release again after it is live.

To stop ingest, set `COLLECTION="disabled"` on the live Worker. Clear the site endpoint and refresh its module versions through the normal approval path. Keep the cleanup trigger active through expiry. No database deletion or new key is required.

## Local checks

Run from the repository root with Node 22.23+ and Python 3.12+.

```sh
node --test tests/*.test.mjs
python -B -m unittest discover -s tests -p 'test_*.py'
```

The analytics tests run SQLite in memory against the checked-in schema. Verify an unconfigured build and a test-only configured build at phone and desktop widths. Launch Loophole Bot before consent, opt in, activate the classroom button, try both Classful links, restart once, change the coin to pay once, train to the flag and opt out. Verify no history is uploaded, the reset adds no launch, the two links have distinct counts and further activity stays local.
