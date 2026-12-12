#!/usr/bin/env python3
"""Seal study-panel predictions using the frozen Phase 3 model artefacts."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.blind.sealing import (  # noqa: E402
    SealingError,
    build_prediction_rows,
    feature_snapshot_hash,
    load_bundle,
    panel_mapping,
    reconstruct_training_genes,
    utc_now,
    write_sealed_artefacts,
    _load_yaml,
)
from src.data.pipeline import load_model_index  # noqa: E402


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-root", type=Path, default=ROOT / "data" / "raw")
    parser.add_argument("--config-dir", type=Path, default=ROOT / "config")
    parser.add_argument("--public-dir", type=Path, default=ROOT / "data" / "public")
    parser.add_argument("--private-dir", type=Path, default=ROOT / "private_sealed")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    site = _load_yaml(args.config_dir / "site.yaml")
    blind_mode = os.environ.get("BLIND_MODE", str(site.get("blind_mode", "ON"))).upper()
    if blind_mode != "ON":
        print("seal_predictions: BLIND_MODE must remain ON", file=sys.stderr)
        return 2

    study = _load_yaml(args.config_dir / "study.yaml")
    rules = _load_yaml(args.config_dir / "model_rules.yaml")
    _, model_index = load_model_index(args.raw_root / "Model.csv")

    try:
        bundle = load_bundle(args.private_dir)
        gene_names = reconstruct_training_genes(args.raw_root, bundle)
        feature_hash = feature_snapshot_hash(
            gene_names=gene_names,
            bundle=bundle,
            morgan_radius=int(rules["morgan_radius"]),
            morgan_n_bits=int(rules["morgan_n_bits"]),
        )
        sealed_at = utc_now()
        rows, metadata = build_prediction_rows(
            raw_root=args.raw_root,
            private_dir=args.private_dir,
            public_dir=args.public_dir,
            study=study,
            rules=rules,
            model_index=model_index,
            bundle=bundle,
            gene_names=gene_names,
            sealed_at_utc=sealed_at,
            feature_hash=feature_hash,
        )
        summary = write_sealed_artefacts(
            root=ROOT,
            private_dir=args.private_dir,
            public_dir=args.public_dir,
            predictions=rows,
            metadata=metadata,
            model_path=args.private_dir / "model.cbm",
            study_id=str(study["study"]["study_id"]),
            feature_hash=feature_hash,
        )
    except SealingError as exc:
        print(f"seal_predictions: ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps(summary, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
