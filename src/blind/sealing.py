"""Seal study-panel predictions with a 256-bit nonce commitment."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Mapping, Sequence
import datetime as dt
import hashlib
import json
import secrets
import subprocess

import joblib
import numpy as np
import yaml
from catboost import CatBoostRegressor

from src.blind.commitment import row_commitment, sha256_file
from src.data.pipeline import (
    load_default_rna_profiles,
    load_model_index,
    normalize_name,
    write_json,
)
from src.domain.canonical import canonical_json
from src.domain.schemas import validate_document
from src.model.features import (
    ExpressionPanel,
    extract_expression_panel,
    extract_expression_rows_for_genes,
    load_auc_frame,
)
from src.model.ood import morgan_fingerprint


class SealingError(RuntimeError):
    """Raised when the seal cannot be generated safely."""


def _load_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        loaded = yaml.safe_load(handle)
    if not isinstance(loaded, dict):
        raise SealingError(f"{path} must contain a YAML mapping")
    return loaded


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def git_commit(root: Path) -> str:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=root,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise SealingError("cannot determine Git commit; refusing to seal without provenance")
    return result.stdout.strip()


def load_bundle(private_dir: Path) -> dict[str, Any]:
    path = private_dir / "model_bundle.joblib"
    if not path.exists():
        raise SealingError(f"missing frozen model bundle: {path}")
    bundle = joblib.load(path)
    for key in ("cell_preprocessor", "cell_model_ids", "drug_feature_names"):
        if key not in bundle:
            raise SealingError(f"model bundle missing {key!r}")
    return bundle


def reconstruct_training_genes(raw_root: Path, bundle: Mapping[str, Any]) -> list[str]:
    cell_model_ids = list(bundle["cell_model_ids"])
    profiles = load_default_rna_profiles(
        raw_root / "OmicsProfiles.csv", set(cell_model_ids)
    )
    selected = {
        model_id: ({profile["ModelConditionID"]} if profile.get("ModelConditionID") else set())
        for model_id, profile in profiles.items()
    }
    panel = extract_expression_panel(
        raw_root / "OmicsExpressionTPMLogp1HumanAllGenes.csv",
        model_order=cell_model_ids,
        selected_conditions=selected,
    )
    expected = int(bundle["cell_preprocessor"].named_steps["scaler"].n_features_in_)
    if panel.matrix.shape[1] != expected:
        raise SealingError(
            f"reconstructed gene mask has {panel.matrix.shape[1]} columns; "
            f"frozen bundle expects {expected}"
        )
    return panel.gene_names


def panel_mapping(study: Mapping[str, Any], model_index: Mapping[str, dict[str, str]]) -> dict[str, str]:
    panel: dict[str, str] = {}
    for entry in study["cell_lines"]:
        row = model_index.get(normalize_name(entry["name"]))
        if row is not None:
            panel[row["ModelID"]] = entry["cell_line_id"]
    return panel


def panel_expression(
    raw_root: Path,
    *,
    panel: Mapping[str, str],
    gene_names: Sequence[str],
) -> ExpressionPanel:
    profiles = load_default_rna_profiles(raw_root / "OmicsProfiles.csv", set(panel))
    selected = {
        model_id: ({profile["ModelConditionID"]} if profile.get("ModelConditionID") else set())
        for model_id, profile in profiles.items()
    }
    return extract_expression_rows_for_genes(
        raw_root / "OmicsExpressionTPMLogp1HumanAllGenes.csv",
        model_order=list(panel.keys()),
        selected_conditions=selected,
        gene_names=gene_names,
    )


def feature_snapshot_hash(
    *,
    gene_names: Sequence[str],
    bundle: Mapping[str, Any],
    morgan_radius: int,
    morgan_n_bits: int,
) -> str:
    spec = {
        "gene_names_sha256": hashlib.sha256("\n".join(gene_names).encode("utf-8")).hexdigest(),
        "cell_model_ids_sha256": hashlib.sha256(
            "\n".join(bundle["cell_model_ids"]).encode("utf-8")
        ).hexdigest(),
        "drug_feature_names_sha256": hashlib.sha256(
            "\n".join(bundle["drug_feature_names"]).encode("utf-8")
        ).hexdigest(),
        "morgan_radius": morgan_radius,
        "morgan_n_bits": morgan_n_bits,
        "model_version": "v1.0-paper",
    }
    return "sha256:" + hashlib.sha256(canonical_json(spec).encode("utf-8")).hexdigest()


def _mean_auc_by_master(raw_root: Path) -> dict[str, float]:
    frame = load_auc_frame(raw_root=raw_root, panel_model_to_cell_line=None)
    grouped = frame.groupby("master_cpd_id", sort=True)["auc"].mean()
    return {str(key): float(value) for key, value in grouped.items()}


def _evaluation_half_width(path: Path) -> tuple[float, float]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    conformal = payload["pan_ctrpv2"]["conformal"]
    return float(conformal["half_width"]), float(conformal["alpha"])


def build_prediction_rows(
    *,
    raw_root: Path,
    private_dir: Path,
    public_dir: Path,
    study: Mapping[str, Any],
    rules: Mapping[str, Any],
    model_index: Mapping[str, dict[str, str]],
    bundle: Mapping[str, Any],
    gene_names: Sequence[str],
    sealed_at_utc: str,
    feature_hash: str,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    panel = panel_expression(raw_root, panel=panel_mapping(study, model_index), gene_names=gene_names)
    cell_by_model = {
        row["depmap_model_id"]: row
        for row in json.loads((public_dir / "cell_lines.json").read_text(encoding="utf-8"))["cell_lines"]
        if row.get("depmap_model_id")
    }
    compounds = json.loads((public_dir / "compounds.json").read_text(encoding="utf-8"))["compounds"]
    mean_auc = _mean_auc_by_master(raw_root)
    half_width, alpha = _evaluation_half_width(public_dir / "model_evaluation.json")

    preprocessor = bundle["cell_preprocessor"]
    cell_features = np.asarray(preprocessor.transform(panel.matrix), dtype=np.float32)
    model = CatBoostRegressor()
    model.load_model(str(private_dir / "model.cbm"))
    excluded_cell_lines = {
        str(item["cell_line_id"]): item
        for item in study.get("ctrpv2_cv_exclusions", [])
    }

    rows: list[dict[str, Any]] = []
    skipped_compounds: list[dict[str, str]] = []
    skipped_cell_lines = [model_id for model_id in panel.missing_model_ids]

    for compound in sorted(compounds, key=lambda item: item["compound_id"]):
        smiles = compound.get("smiles")
        if not smiles:
            skipped_compounds.append(
                {"compound_id": compound["compound_id"], "reason": "missing_smiles"}
            )
            continue
        fingerprint = morgan_fingerprint(
            smiles,
            radius=int(rules["morgan_radius"]),
            n_bits=int(rules["morgan_n_bits"]),
        )
        if fingerprint is None:
            skipped_compounds.append(
                {"compound_id": compound["compound_id"], "reason": "invalid_smiles"}
            )
            continue

        master_id = compound.get("ctrpv2_master_cpd_id")
        baseline = mean_auc.get(str(master_id)) if master_id else None

        for position, model_id in enumerate(panel.model_ids):
            cell = cell_by_model.get(model_id, {})
            cell_line_id = cell.get("cell_line_id", model_id)
            exclusion = excluded_cell_lines.get(cell_line_id)
            is_out_of_panel = exclusion is not None
            features = np.concatenate(
                [cell_features[position], fingerprint.astype(np.float32)]
            ).reshape(1, -1)
            raw_prediction = float(model.predict(features)[0])
            prediction = round(max(raw_prediction, 0.0), 6)
            uncertainty_low = round(max(prediction - half_width, 0.0), 6)
            uncertainty_high = round(prediction + half_width, 6)
            if baseline is not None:
                baseline = round(float(baseline), 6)

            row: dict[str, Any] = {
                "prediction_id": f"SP-{compound['compound_id']}-{cell_line_id}",
                "entity_id": compound["compound_id"],
                "cell_line_id": cell_line_id,
                "protocol_id": "PROT-SINGLE",
                "model_version": "v1.0-paper",
                "feature_snapshot_hash": feature_hash,
                "metric": "AUC",
                "prediction_value": prediction,
                "uncertainty_low": uncertainty_low,
                "uncertainty_high": uncertainty_high,
                "baseline_value": baseline,
                "split_status": "held_out" if is_out_of_panel else "prospective",
                "sealed_at_utc": sealed_at_utc,
                "status": "sealed",
                "cell_line_name": cell.get("name", cell_line_id),
                "compound_name": compound.get("name"),
                "panel_status": (
                    str(exclusion.get("reason", "out_of_panel"))
                    if is_out_of_panel
                    else "study_panel_cancer"
                ),
                "exploratory": bool(is_out_of_panel),
                "conformal_alpha": alpha,
                "conformal_half_width": round(half_width, 6),
            }
            row["commitment_sha256"] = row_commitment(row)
            validate_document("prediction", row)
            rows.append(row)

    rows.sort(key=lambda item: item["prediction_id"])
    metadata = {
        "sealed_at_utc": sealed_at_utc,
        "prediction_count": len(rows),
        "skipped_compounds": skipped_compounds,
        "skipped_cell_lines": skipped_cell_lines,
        "mcf10a_status": "out_of_panel_non_tumorigenic_control",
        "mcf10a_note": (
            "No DepMap RNA profile or expression row was supplied for MCF10A; "
            "it is excluded from ground-truth CV and reserved for wet-lab SI control."
        ),
        "postprocessing": "clip_auc_to_zero",
        "conformal_half_width": round(half_width, 6),
        "conformal_alpha": alpha,
    }
    return rows, metadata


def write_sealed_artefacts(
    *,
    root: Path,
    private_dir: Path,
    public_dir: Path,
    predictions: Sequence[dict[str, Any]],
    metadata: Mapping[str, Any],
    model_path: Path,
    study_id: str,
    feature_hash: str,
) -> dict[str, Any]:
    nonce = secrets.token_bytes(32)
    nonce_hex = nonce.hex()
    canonical_payload = canonical_json(list(predictions))
    predictions_hash = hashlib.sha256(
        nonce + canonical_payload.encode("utf-8")
    ).hexdigest()
    weights_hash = sha256_file(model_path)

    manifest = {
        "schema_version": "1.0",
        "created_at_utc": metadata["sealed_at_utc"],
        "model_version": "v1.0-paper",
        "feature_snapshot_hash": feature_hash,
        "predictions_sha256": predictions_hash,
        "weights_sha256": weights_hash,
        "canonicalization": "json-sorted-keys-utf8-compact-numbers-6dp",
        "git_commit_at_seal": git_commit(root),
        "paper_study_id": study_id,
        "prediction_count": len(predictions),
    }
    validate_document("sealed_manifest", manifest)

    private_dir.mkdir(parents=True, exist_ok=True)
    (private_dir / "nonce.txt").write_text(nonce_hex + "\n", encoding="utf-8")
    write_json(private_dir / "predictions.json", list(predictions))
    write_json(private_dir / "sealing_metadata.json", dict(metadata))
    write_json(public_dir / "sealed_manifest.json", manifest)

    return {
        "prediction_count": len(predictions),
        "predictions_sha256": predictions_hash,
        "weights_sha256": weights_hash,
        "feature_snapshot_hash": feature_hash,
        "skipped_compounds": len(metadata["skipped_compounds"]),
        "skipped_cell_lines": len(metadata["skipped_cell_lines"]),
    }
