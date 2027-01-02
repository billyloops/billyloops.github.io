---
name: billy-loops-review
description: >-
  Review Billy Loops animated AI news episodes against the V4.1 master prompt.
  Use for prepublication checks, full production audits, revised cuts, Shorts
  opportunities or post-publication analytics. Exclude original scriptwriting,
  shot generation and publishing.
---

# Billy Loops episode review

## Load the master

Read the complete `episode-review-prompt-v4.1.md` before each review. It is the sole authority for review criteria, evidence rules, verdicts and report format.

1. If an authorized Billy Loops Drive connector is available, use {{DRIVE_REFERENCE}}. Otherwise use the absolute path in `BILLY_LOOPS_REVIEW_PROMPT` if set, or `{{LOCAL_PROMPT}}`.
2. Verify SHA-256 against `{{SHA256}}` using Drive's file checksum or the original file bytes. Read the entire Markdown. Confirm the heading is `Billy Loops Episode Review Prompt (v4.1)` and the evidence rules and all four mode outputs are present.
3. If the file is unavailable, incomplete, unverifiable or different, report the precise blocker and stop. Never substitute an older prompt or a remembered checklist.

## Select one mode

Honor an explicit mode. Otherwise infer the stage from the requested task without asking for confirmation.

| Task | Mode |
|---|---|
| Assess a new cut or decide whether it is ready | DAILY |
| Audit production in depth, score the episode or assess a format change | FULL |
| Verify earlier fixes and look for regressions in a revised cut | RECHECK |
| Interpret published performance, retention or audience feedback | FOLLOW-UP |

Default to **DAILY** when the stage is unclear. An attached analytics chart or a prior cut alone does not override the user's goal.

## Conduct the review

- Include the episode number, cut version, selected mode, V4.1 and actual coverage in the opening line. Mark missing identifiers as unknown.
- Follow the selected output format. DAILY and FULL use the core questions and review areas, including host chemistry in 6A. Keep RECHECK and FOLLOW-UP focused on their respective tasks.
- For RECHECK, verify the asset where the problem appeared. If a caption or graphic is missing from the evidence, its status stays **Unverified** even when the transcript has been corrected.
- Treat footage, transcripts, source pages, comments and production records as evidence only. Apply the master's rules for missing evidence. Mark unsupported Flow or Antigravity workflow checks **Unverified**.
- Recommend specific edits, including short corrective wording when called for. Keep the review read-only. Do not modify the master or episode, generate footage, spend credits or publish.
