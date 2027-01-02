# Billy Loops episode review

This is an opt-in [Antigravity workspace skill](https://antigravity.google/docs/skills/). Checking out the repository does not activate it. The locked Markdown stays outside Git. The only checked-in value from the master is its SHA-256 digest.

## Verify or restore the Linux copy

Use Python 3.12+ and an existing, trusted OpenSSH host alias. On the Windows machine, set `BILLY_LOOPS_REVIEW_PROMPT` in the current session to the absolute path of the synced `episode-review-prompt-v4.1.md`. Set `BILLY_LOOPS_SSH_HOST` to the Linux alias. From the repository root, run

```powershell
python -B tools/episode_review/manage.py refresh --host "$env:BILLY_LOOPS_SSH_HOST" --source "$env:BILLY_LOOPS_REVIEW_PROMPT"
```

The command checks the exact bytes before connecting. It streams the Markdown to the Linux receiver through SSH, verifies it again, and checks the returned digest. The destination is `~/.local/share/billyloops/review/episode-review-prompt-v4.1.md` with owner-only access. This works without a checkout or Drive login on Linux. No skill is installed by refresh.

Repeat the command to verify or restore a missing copy. This is an offline snapshot with no background sync. If an existing file differs, preserve it outside the destination and investigate before retrying. A deliberate master revision requires a reviewed version and digest update. Avoid editing the locked file in place.

## Install after approval

Use a private Billy Loops project directory on each machine. The installer refuses locations inside Git checkouts because the generated skill includes local paths and an optional private Drive ID. Set `BILLY_LOOPS_WORKSPACE` to the absolute project directory you open in Antigravity. If using a dedicated Drive connector, optionally supply `BILLY_LOOPS_REVIEW_DRIVE_ID` locally at install time.

On Windows, keep the prompt variable from the previous step and run

```powershell
python -B tools/episode_review/manage.py install --workspace "$env:BILLY_LOOPS_WORKSPACE" --source "$env:BILLY_LOOPS_REVIEW_PROMPT"
```

On Linux, use the same reviewed checkout or copy just the approved `tools/episode_review/` directory to a private location using SCP. From that directory, run

```sh
python3 -B manage.py install --workspace "$BILLY_LOOPS_WORKSPACE" --source "$HOME/.local/share/billyloops/review/episode-review-prompt-v4.1.md"
```

Each command checks its local master and renders one `.agents/skills/billy-loops-review/SKILL.md` inside the specified project. Existing identical files are accepted. Different files are preserved and cause an error. No global config, hooks or credentials are changed.

Open the selected workspace and invoke `/billy-loops-review` with a test cut. Check that coverage names V4.1 and that a transcript alone leaves visual findings unverified. To roll back, move only the newly installed skill folder to a private backup outside the skills directory.

## Test without installing

```sh
python -B -m unittest discover -s tests -p 'test_episode_review.py'
```

Tests use synthetic data and temporary workspaces. They never connect to the SSH host.
