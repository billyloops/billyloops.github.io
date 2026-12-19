# Billy Loops play stats

**Default build** — Open **Menu & settings → Play stats & privacy** or search for “stats” in the command palette. The dashboard and JSON export cover the current browser only. No requests leave the page for analytics. No account or external service is required.

## Lesson activity

Open the homepage with the fragment `#play-stats` to view this browser's report directly without adding a visit or a page view. Counts cover the last 30 UTC dates. Earlier starts cannot be converted to launches. New counters begin with this release.

- Visits follow the existing 30-minute inactivity rule. Homepage views count loads of the main page including reloads and direct game links. Game Night views are separate. Hash navigation within a page adds no view.
- A launch counts when a mission mounts successfully. A reset adds an attempt only. Loophole Bot launches are a subset of game launches.
- The classroom button jumps to the lesson. Store clicks are counted separately on the homepage lesson card and the Loophole Bot panel. A visitor can take either path or click repeatedly. No destination URL, order, customer or price is collected.
- For the optional owner report, read `all.lesson`, `compact.lesson`, `wide.lesson` and `daily` (UTC dates with activity). Compare daily click totals with confirmed orders in Classful separately. Aggregate actions do not establish conversion by any individual or tie a purchase to a click.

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

The Worker and D1 schema are staged only. The static site works without them. Keep the endpoint blank until deployment, privacy disclosure and service limits have been reviewed and approved. A browser must separately opt in before the first event is sent. Existing local counts are never uploaded. Participation is voluntary and an opt-in can occur midway through a visit, so the report describes participating actions only. The report uses a rolling 30-day UTC window and has no visitor-level records.

1. In the dedicated Billy Loops Cloudflare account, check Workers and D1 limits and verify no paid features are being enabled. Use a trusted local checkout and the Wrangler CLI from the [D1 setup guide](https://developers.cloudflare.com/d1/get-started/). Keep deployment credentials and report keys outside the public repository and GitHub Pages directory.
2. From this directory, run `wrangler d1 create billyloops-counts`. Copy `wrangler.example.toml` to `wrangler.toml` locally and fill in the returned database ID. Set `origin` in `worker.mjs` only if the production hostname changed.
3. Apply the schema with `wrangler d1 execute billyloops-counts --remote --file=./schema.sql`. Deploy via `wrangler deploy`. Set a password-manager-generated random token of at least 32 characters with `wrangler secret put REPORT_TOKEN`. Report access fails closed until this secret is set. Verify the daily [cleanup trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) runs.
4. Verify an unauthenticated GET to `/report` returns 401. For the authenticated report, use a private HTTP client with the `Authorization` header set to `Bearer <token>`. Never put this token in the browser app, query string or report file. The response includes starts, finishes, views, exits, shares, lab opens and visit counts grouped by width and overall.
5. To enable the optional checkbox, set `COLLECTOR` in `assets/engagement.js` at the repository root to the HTTPS Worker origin plus `/event`. Update the module cache version in the main import as part of a reviewed site release. Verify zero analytics requests before consent. After opting in, one new mission start should send one fixed code such as `compact/start/walk`. Check the report and repeat after turning off contributions to confirm counts stop.
6. To retire collection, disable the endpoint and clear the collector constant on the next site release. Keep the database cleanup schedule active until the retention period ends.

The collector accepts simple plain-text POSTs from the site origin, checks privacy signals again and increments one database counter per day and code. The hosting service processes ordinary request metadata including network addresses. Review its access logging and retention separately. The public ingest route cannot establish that events came from a real player. Treat totals as directional, review service limits and use provider rate controls if needed. Failed requests are dropped without retries.

## Local verification

Run `node --test tests/engagement.test.mjs` from the repository root with Node 22.23 or newer. The tests exercise the real schema against in-memory SQLite through a D1-compatible adapter. They require no account or network. Hosted routing, access controls and scheduled execution still require deployment verification.
