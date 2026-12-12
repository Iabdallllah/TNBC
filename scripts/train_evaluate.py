#!/usr/bin/env python3
"""Train and evaluate the Phase 3 AUC-ranking model."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.model.pipeline import ModelPipelineError, run_model_evaluation  # noqa: E402


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-root", type=Path, default=ROOT / "data" / "raw")
    parser.add_argument("--config-dir", type=Path, default=ROOT / "config")
    parser.add_argument("--public-dir", type=Path, default=ROOT / "data" / "public")
    parser.add_argument("--app-data-dir", type=Path, default=ROOT / "app" / "public" / "data")
    parser.add_argument("--private-dir", type=Path, default=ROOT / "private_sealed")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        summary = run_model_evaluation(
            root=ROOT,
            raw_root=args.raw_root,
            config_dir=args.config_dir,
            public_dir=args.public_dir,
            app_data_dir=args.app_data_dir,
            private_dir=args.private_dir,
        )
    except ModelPipelineError as exc:
        print(f"train_evaluate: ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(summary, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
