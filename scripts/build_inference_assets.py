#!/usr/bin/env python3
"""Build private inference assets from the frozen model bundle.

Writes only to private_sealed/ (gitignored). Never writes weights or explicit
predictions into a tracked path.
"""

from __future__ import annotations

import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
import sys

if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.blind.sealing import (  # noqa: E402
    feature_snapshot_hash,
    load_bundle,
    panel_expression,
    panel_mapping,
    reconstruct_training_genes,
)
from src.data.pipeline import load_model_index, write_json  # noqa: E402
from src.model.features import load_auc_frame  # noqa: E402


def _load_yaml(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def main() -> int:
    raw_root = ROOT / "data" / "raw"
    public_dir = ROOT / "data" / "public"
    private_dir = ROOT / "private_sealed"
    config_dir = ROOT / "config"

    rules = _load_yaml(config_dir / "model_rules.yaml")
    study = _load_yaml(config_dir / "study.yaml")
    _, model_index = load_model_index(raw_root / "Model.csv")
    bundle = load_bundle(private_dir)
    gene_names = reconstruct_training_genes(raw_root, bundle)
    panel = panel_mapping(study, model_index)
    expression = panel_expression(raw_root, panel=panel, gene_names=gene_names)
    transformed = bundle["cell_preprocessor"].transform(expression.matrix)

    cell_features = {
        panel[model_id]: [round(float(value), 10) for value in transformed[index]]
        for index, model_id in enumerate(expression.model_ids)
    }

    auc_frame = load_auc_frame(raw_root=raw_root, panel_model_to_cell_line=None)
    global_mean = float(auc_frame["auc"].mean())
    by_master = auc_frame.groupby("master_cpd_id", sort=True)["auc"].mean().to_dict()
    compounds = json.loads((public_dir / "compounds.json").read_text(encoding="utf-8"))["compounds"]
    drug_baselines = {}
    for compound in compounds:
        master = compound.get("ctrpv2_master_cpd_id")
        if master:
            drug_baselines[compound["compound_id"]] = round(
                float(by_master.get(master, global_mean)), 6
            )

    evaluation = json.loads((public_dir / "model_evaluation.json").read_text(encoding="utf-8"))
    conformal = evaluation["pan_ctrpv2"]["conformal"]
    feature_hash = feature_snapshot_hash(
        gene_names=gene_names,
        bundle=bundle,
        morgan_radius=int(rules["morgan_radius"]),
        morgan_n_bits=int(rules["morgan_n_bits"]),
    )

    payload = {
        "cell_features": cell_features,
        "drug_baselines": drug_baselines,
        "global_mean_auc": round(global_mean, 6),
        "conformal_half_width": float(conformal["half_width"]),
        "conformal_alpha": float(conformal["alpha"]),
        "feature_hash": feature_hash,
        "morgan_radius": int(rules["morgan_radius"]),
        "morgan_n_bits": int(rules["morgan_n_bits"]),
        "model_version": "v1.0-paper",
        "notes": "Private inference assets. Never commit.",
    }
    write_json(private_dir / "inference_assets.json", payload)
    print(
        json.dumps(
            {
                "cell_features": len(cell_features),
                "drug_baselines": len(drug_baselines),
                "conformal_half_width": payload["conformal_half_width"],
                "feature_hash": feature_hash,
            },
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
