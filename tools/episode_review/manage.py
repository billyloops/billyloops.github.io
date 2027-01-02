"""Refresh the pinned Linux copy or explicitly install a project-local skill."""

import argparse
import os
from pathlib import Path
import re
import shlex
import subprocess

if __package__:
    from . import mirror
else:
    import mirror


SLUG = "billy-loops-review"
TEMPLATE = Path(__file__).parent / SLUG / "SKILL.md"


def verified_bytes(source):
    if not source.is_absolute() or source.name != mirror.FILENAME:
        raise ValueError(f"Supply the absolute path to {mirror.FILENAME}.")
    data = source.read_bytes()
    mirror.check(data, mirror.LOCKED_SHA256)
    return data


def refresh(host, source):
    """Send only the verified Markdown over stdin. No remote checkout is required."""
    data = verified_bytes(source)
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", host):
        raise ValueError("Expected an existing SSH host alias.")
    receiver = Path(mirror.__file__).read_text(encoding="utf-8")
    result = subprocess.run(
        ["ssh", "-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
         "-o", "UpdateHostKeys=no", "-o", "ClearAllForwardings=yes",
         "-o", "ConnectTimeout=8", host, "python3 -B -c " + shlex.quote(receiver)],
        input=data, stdout=subprocess.PIPE, check=True, timeout=45,
    )
    if result.stdout.strip() != mirror.LOCKED_SHA256.encode("ascii"):
        raise ValueError("Remote SHA-256 verification failed.")
    print("Verified Linux prompt:", mirror.LOCKED_SHA256)


def install(workspace, source, drive_id=None):
    verified_bytes(source)
    if not workspace.is_absolute() or not workspace.is_dir():
        raise ValueError("Choose an existing project directory by absolute path.")
    if any(c in str(source) for c in ("\r", "\n", "`")):
        raise ValueError("Unsupported Markdown path.")
    if drive_id and not re.fullmatch(r"[A-Za-z0-9_-]+", drive_id):
        raise ValueError("Expected a Drive file ID.")
    root = workspace.resolve()
    if root == Path.home().resolve() or root == root.parent:
        raise ValueError("Choose a project workspace, not the home or filesystem root.")
    folder = root / ".agents" / "skills" / SLUG
    if folder.resolve() != folder:
        raise ValueError("Refusing a redirected skill directory.")
    if any((p / ".git").exists() for p in (folder, *folder.parents)):
        raise ValueError("Use a private workspace outside Git to protect local references.")
    body = TEMPLATE.read_text(encoding="utf-8")
    reference = f"file ID `{drive_id}`" if drive_id else "the exact file in `My Drive/Billyloops`"
    body = body.replace("{{DRIVE_REFERENCE}}", reference)
    body = body.replace("{{SHA256}}", mirror.LOCKED_SHA256).replace("{{LOCAL_PROMPT}}", str(source))
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / "SKILL.md"
    mirror.ensure_file(dest, body.encode("utf-8"))
    print("Verified workspace skill:", dest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    sync = commands.add_parser("refresh", help="verify or populate the private Linux copy")
    sync.add_argument("--host", required=True)
    setup = commands.add_parser("install", help="install only in the selected workspace")
    setup.add_argument("--workspace", required=True, type=Path)
    setup.add_argument("--drive-id", default=os.getenv("BILLY_LOOPS_REVIEW_DRIVE_ID"))
    for cmd in (setup, sync):
        cmd.add_argument("--source", type=Path, default=os.getenv("BILLY_LOOPS_REVIEW_PROMPT"))
    args = parser.parse_args()
    try:
        if args.command == "refresh":
            if not args.source:
                parser.error("refresh requires --source or BILLY_LOOPS_REVIEW_PROMPT")
            refresh(args.host, args.source)
        else:
            install(args.workspace, args.source or mirror.LINUX_MASTER, args.drive_id)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"Review setup failed: {exc}\n")


if __name__ == "__main__":
    main()
