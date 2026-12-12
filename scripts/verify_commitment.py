#!/usr/bin/env python3
"""Verify a revealed prediction payload against the sealed manifest."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.blind.commitment import verify_commitment  # noqa: E402


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=ROOT / "data" / "public" / "sealed_manifest.json",
    )
    parser.add_argument(
        "--unblinded-dir",
        type=Path,
        default=ROOT / "data" / "unblinded",
        help="directory containing the revealed predictions.json and nonce.txt",
    )
    parser.add_argument(
        "--weights-path",
        type=Path,
        default=ROOT / "private_sealed" / "model.cbm",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    check = verify_commitment(
        manifest_path=args.manifest,
        unblinded_dir=args.unblinded_dir,
        weights_path=args.weights_path,
    )
    if check.ok:
        print("VERIFIED: commitment matches manifest")
        return 0
    print("INTEGRITY MISMATCH")
    for category in check.categories:
        print(f"- {category}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
