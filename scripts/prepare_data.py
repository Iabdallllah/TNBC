#!/usr/bin/env python3
"""Build deterministic static data for the v1.0-paper companion."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.data.pipeline import PipelineError, run_pipeline  # noqa: E402


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-root", type=Path, default=ROOT / "data" / "raw")
    parser.add_argument("--public-dir", type=Path, default=ROOT / "data" / "public")
    parser.add_argument("--app-data-dir", type=Path, default=ROOT / "app" / "public" / "data")
    parser.add_argument("--config-dir", type=Path, default=ROOT / "config")
    parser.add_argument("--wetlab-dir", type=Path, default=ROOT / "data" / "wetlab")
    parser.add_argument(
        "--rest-proteins-mode",
        choices=("offline", "live"),
        default="offline",
        help="offline reads an optional seed fixture; live reads normalized JSONL extracts",
    )
    parser.add_argument(
        "--rest-proteins-seed",
        type=Path,
        default=None,
        help="optional JSON/JSONL seed used only in offline mode",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        summary = run_pipeline(
            root=ROOT,
            raw_root=args.raw_root,
            public_dir=args.public_dir,
            app_data_dir=args.app_data_dir,
            config_dir=args.config_dir,
            rest_proteins_mode=args.rest_proteins_mode,
            rest_proteins_seed=args.rest_proteins_seed,
            wetlab_dir=args.wetlab_dir,
        )
    except PipelineError as exc:
        print(f"prepare_data: ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(summary, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
