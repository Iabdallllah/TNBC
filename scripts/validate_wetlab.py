#!/usr/bin/env python3
"""Validate the two-file MTT intake and append-only revision notes."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.wetlab.validator import validate_wetlab  # noqa: E402


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wetlab-dir", type=Path, default=ROOT / "data" / "wetlab")
    parser.add_argument("--public-dir", type=Path, default=ROOT / "data" / "public")
    parser.add_argument("--strict-warnings", action="store_true")
    parser.add_argument("--baseline-summary", type=Path, default=None)
    parser.add_argument("--json", action="store_true")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    report = validate_wetlab(
        args.wetlab_dir,
        public_dir=args.public_dir,
        baseline_summary=args.baseline_summary,
    )

    if args.json:
        print(json.dumps(report.to_dict(), indent=2, sort_keys=True))
    else:
        print(
            f"wetlab validation: {len(report.hard_errors)} hard error(s), "
            f"{len(report.warnings)} warning(s)"
        )
        for issue in report.hard_errors:
            print(
                f"HARD {issue.code} assay={issue.assay_id or '-'} row={issue.row or '-'} "
                f"field={issue.field or '-'}: {issue.message}"
            )
        for issue in report.warnings:
            print(
                f"WARN {issue.code} assay={issue.assay_id or '-'} row={issue.row or '-'} "
                f"field={issue.field or '-'}: {issue.message}"
            )
        for note in report.notes:
            print(f"NOTE {note}")

    if report.hard_errors:
        return 1
    if args.strict_warnings and report.warnings:
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
