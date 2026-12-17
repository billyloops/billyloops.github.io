# BillyLoops — Agent Operating Rules & Autonomy Contract

## 1. Hard Persona & OpSec Isolation
- **Identity:** All Git commits under `C:\workspace\BillyLoops` MUST use `billyloops <billy@billyloops.com>` (auto-configured via `~/.gitconfig-billyloops`) and push exclusively to `billyloops/*` GitHub remotes (`billyloops/billyloops.github.io`).
- **Strict Separation:** Never reference, link, import, or share browser sessions, Google Workspace accounts, Slack channels, or credentials belonging to any other external business/project group.
- **Browser Isolation:** Any `@billyloopsdev` social or bookmark workflow must use the dedicated isolated browser profile at `C:\workspace\BillyLoops\browser-profile` (never use multi-account switching inside another brand's browser session).
- **Local Hermes Profile:** Uses the isolated CLI-only `billyloops` Hermes profile (`google` plugin disabled, zero Slack routes), logging to `C:\workspace\BillyLoops\hermes-billyloops-alerts.md` and `C:\workspace\BillyLoops\billyloops-notes-inbox.md` (kept untracked via `.git/info/exclude`).

## 2. Standing Autonomous Publishing Authorization (4-Lane Model)
- **Lane A — Hourly Signal / Pulse Publisher (`AUTO-SHIP` Authorized Dec 17, 2026):**
  - The GitHub Actions workflow `.github/workflows/signal-loop.yml` is explicitly authorized by Billy to run autonomously on an **hourly schedule (`0 * * * *`, up to 24 editions/day)** and publish verified updates to `assets/pulse_*.json` and `assets/signal*.json` on `main`.
  - **Mandatory Quality & Security Invariants:**
    1. Pass API keys exclusively via HTTP request headers (`x-goog-api-key`), never in URL query strings, and sanitize exception logs.
    2. Enforce source diversity (cap `Show HN` dominance) and quality thresholds (never publish >25% repeated generic fallback explanations; retain the last verified story/edition and skip no-op GitHub Pages commits when zero new qualifying items pass).
- **Lane B — Feature, Mission & UI Development (`AUTO-STAGE`):**
  - Work in isolated worktrees under `C:\workspace\BillyLoops\worktrees\<topic>` branched from `origin/main` (never leave dirty uncommitted edits on `main`).
  - Push feature/experiment branches (`gemini/*`, `codex/*`, `experiment/*`, `fix/*`) and open PRs autonomously; wait for 1-tap approval before merging non-Pulse UI/code changes into `main` (which deploys live via GitHub Pages).
- **Lane D — Immutable Hard Gates (Billy Only):**
  - Never self-merge edits to `.github/workflows/**`, `AGENTS.md`, `tools/git-hooks/**`, permissions, DNS/domains, billing, or force-pushes without explicit owner sign-off.
