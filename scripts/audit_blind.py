#!/usr/bin/env python3
"""Fail if public artefacts contain sealed values, weights, or secret patterns."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.blind.audit import audit_public_tree  # noqa: E402


def tracked_files() -> list[str]:
    try:
        result = subprocess.run(
            ["git", "ls-files"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return []
    return result.stdout.splitlines()


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--public-dir",
        type=Path,
        action="append",
        default=None,
        help="public directory to scan; repeatable (defaults to app/public/data, data/public, app/dist)",
    )
    parser.add_argument(
        "--private-dir",
        type=Path,
        default=ROOT / "private_sealed",
        help="private canary source; its contents are never printed",
    )
    parser.add_argument(
        "--skip-tracked",
        action="store_true",
        help="ignore git ls-files (used by temporary-tree tests)",
    )
    parser.add_argument(
        "--allow-unblinded",
        action="store_true",
        help="allow data/unblinded/ in the reveal workflow while still scanning public artefacts",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    public_dirs = args.public_dir or [
        ROOT / "app" / "public" / "data",
        ROOT / "data" / "public",
        ROOT / "app" / "dist",
    ]
    findings = audit_public_tree(
        public_dirs=public_dirs,
        private_dir=args.private_dir,
        tracked_files=[] if args.skip_tracked else tracked_files(),
        allow_unblinded=args.allow_unblinded,
    )
    if findings:
        print("audit_blind: FAIL")
        for finding in findings:
            print(f" - {finding}")
        return 1
    print("audit_blind: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
