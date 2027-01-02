"""Receive only the locked review prompt. This small module runs on the SSH peer."""

import hashlib
import os
from pathlib import Path
import sys
import tempfile


LOCKED_SHA256 = "7de0740d705c055a189a7f9429de1da23ebd63f492f12bed3afd8c22549be6f1"
FILENAME = "episode-review-prompt-v4.1.md"
LINUX_MASTER = Path.home() / ".local" / "share" / "billyloops" / "review" / FILENAME


def check(data, digest):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Expected the exact locked V4.1 prompt. Check the source and version.")


def ensure_file(target, data):
    """Publish complete bytes without clobbering an existing file."""
    if target.is_symlink() or (target.exists() and not target.is_file()):
        raise ValueError("Refusing a linked or non-file destination.")
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=target.parent) as directory:
            with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stream:
                stream.write(data)
            # Windows rename refuses an existing destination. POSIX rename replaces it.
            if os.name == "nt":
                os.rename(stream.name, target)
            else:
                os.link(stream.name, target)
    if target.read_bytes() != data:
        raise ValueError("Destination differs. Preserve it and inspect before retrying.")


def receive(data, target):
    check(data, LOCKED_SHA256)
    parent = target.parent
    if parent.resolve() != parent.absolute():
        raise ValueError("Refusing a redirected prompt directory.")
    parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if os.name == "posix":
        for path in (parent, target):
            if path.exists():
                info = path.lstat()
                if info.st_uid != os.getuid() or info.st_mode & 0o077:
                    raise ValueError("Expected a private, owner-only destination.")
    ensure_file(target, data)
    check(target.read_bytes(), LOCKED_SHA256)


if __name__ == "__main__":
    receive(sys.stdin.buffer.read(65537), LINUX_MASTER)
    print(hashlib.sha256(LINUX_MASTER.read_bytes()).hexdigest())
