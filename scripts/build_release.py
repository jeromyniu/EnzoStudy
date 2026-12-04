#!/usr/bin/env python3
"""Package a static site under a URL that changes with its contents."""

import argparse
import errno
import hashlib
import shutil
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE_ENTRIES = ("index.html", "main.html", "config", "cells", "shared")


def site_digest(directory):
    digest = hashlib.sha256()
    for path in sorted(directory.rglob("*")):
        if path.is_file():
            name = path.relative_to(directory).as_posix().encode()
            digest.update(name + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()[:20]


def build_release(output):
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".enzostudy-", dir=output) as temp:
        staged = Path(temp) / "site"
        staged.mkdir()
        for name in SITE_ENTRIES:
            source = ROOT / name
            if source.is_dir():
                shutil.copytree(source, staged / name,
                                ignore=shutil.ignore_patterns(".DS_Store", "._*"))
            else:
                shutil.copy2(source, staged / name)
        version = site_digest(staged)
        release = output / ("enzostudy-" + version)
        try:
            staged.rename(release)
        except OSError as error:
            if error.errno not in (errno.EEXIST, errno.ENOTEMPTY):
                raise
            if not release.is_dir() or site_digest(release) != version:
                raise
        return release / "index.html"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist",
                        help="directory in which to create the release folder")
    args = parser.parse_args()
    print(build_release(args.output.resolve()))
