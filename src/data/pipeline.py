"""Deterministic Phase 2 static-data pipeline.

The pipeline is deliberately offline and read-only. It never mutates raw data,
never calls an external API, and never emits a sealed numeric value while
BLIND_MODE=ON.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable, Iterator, Mapping, Sequence
import csv
import datetime as dt
import hashlib
import json
import os
import statistics
import subprocess

import yaml

from src.domain.schemas import HIDDEN_CELL, validate_document
from src.wetlab.validator import build_wetlab_analytics, validate_wetlab

PIPELINE_VERSION = "phase2-0.1.0"

EXPRESSION_METADATA_COLUMNS = {
    "",
    "SequencingID",
    "ModelConditionID",
    "ModelID",
    "IsDefaultEntryForMC",
    "IsDefaultEntryForModel",
}

REST_PROTEIN_COLUMNS = [
    "intervention_id",
    "protein_id",
    "protein_name",
    "relation_type",
    "source",
    "source_version",
    "evidence_type",
    "evidence_score",
    "disease_id",
    "disease_name",
    "retrieved_at_utc",
    "license_ref",
    "source_record_url",
]

FORBIDDEN_SEALED_KEYS = {
    "prediction_value",
    "uncertainty_low",
    "uncertainty_high",
    "ic50_uM",
    "viability_mean",
    "viability_sd",
    "auc",
    "area_under_curve",
    "wetlab_result",
}


class PipelineError(RuntimeError):
    """Raised when the pipeline cannot proceed safely."""


@dataclass(frozen=True)
class SourceRecord:
    path: str
    sha256: str
    size_bytes: int


# ---------------------------------------------------------------------------
# Generic helpers
# ---------------------------------------------------------------------------


def read_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        loaded = yaml.safe_load(handle)
    if not isinstance(loaded, dict):
        raise PipelineError(f"{path} must contain a YAML mapping")
    return loaded


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def source_record(path: Path, root: Path) -> SourceRecord:
    return SourceRecord(
        path=path.relative_to(root).as_posix(),
        sha256=sha256_file(path),
        size_bytes=path.stat().st_size,
    )


def iter_csv_dicts(path: Path, delimiter: str = ",") -> Iterator[dict[str, str]]:
    with path.open("r", encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.DictReader(handle, delimiter=delimiter)
        for row in reader:
            yield {str(key).strip(): value for key, value in row.items() if key is not None}


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, sort_keys=True, indent=2, ensure_ascii=False) + "\n"
    path.write_text(text, encoding="utf-8")


def normalize_name(value: str | None) -> str:
    return "".join(character for character in (value or "").lower() if character.isalnum())


def _git_value(root: Path, arguments: Sequence[str], fallback: str) -> str:
    try:
        result = subprocess.run(
            ["git", *arguments],
            cwd=root,
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return fallback
    return result.stdout.strip() or fallback


def resolve_provenance(site_config: Mapping[str, Any], root: Path) -> dict[str, str]:
    """Resolve auto provenance values so the UI never renders raw TBD."""
    configured = dict(site_config.get("provenance", {}))
    commit = str(configured.get("git_commit") or "auto")
    if commit in {"auto", "TBD", ""}:
        commit = _git_value(root, ["rev-parse", "--short", "HEAD"], "UNCOMMITTED")
    tag = str(configured.get("git_tag") or "auto")
    if tag in {"auto", "TBD", ""}:
        tag = _git_value(root, ["describe", "--tags", "--always"], commit)
    timestamp = str(configured.get("build_timestamp_utc") or "auto")
    if timestamp in {"auto", "TBD", ""}:
        raw = _git_value(root, ["show", "-s", "--format=%cI", "HEAD"], "")
        if raw:
            timestamp = (
                dt.datetime.fromisoformat(raw)
                .astimezone(dt.timezone.utc)
                .strftime("%Y-%m-%dT%H:%M:%SZ")
            )
        else:
            timestamp = "UNCOMMITTED"
    configured.update(
        {
            "git_commit": commit,
            "git_tag": tag,
            "build_timestamp_utc": timestamp,
        }
    )
    return {key: str(value) for key, value in configured.items()}


def _optional(value: Any) -> str | None:
    text = "" if value is None else str(value).strip()
    return text or None


def _median(values: Sequence[float]) -> float:
    return float(statistics.median(list(values)))


# ---------------------------------------------------------------------------
# Study registry
# ---------------------------------------------------------------------------


def load_study_config(path: Path) -> dict[str, Any]:
    config = read_yaml(path)
    for key in ("study", "cell_lines", "interventions", "protocols"):
        if key not in config:
            raise PipelineError(f"study config missing {key!r}")
    return config


def load_model_index(model_csv: Path) -> tuple[list[dict[str, str]], dict[str, dict[str, str]]]:
    rows = list(iter_csv_dicts(model_csv))
    index: dict[str, dict[str, str]] = {}
    for row in rows:
        for key in ("CellLineName", "StrippedCellLineName"):
            name = normalize_name(row.get(key))
            if name:
                index.setdefault(name, row)
    return rows, index


def load_default_rna_profiles(
    profiles_csv: Path,
    model_ids: set[str],
) -> dict[str, dict[str, str]]:
    selected: dict[str, dict[str, str]] = {}
    for row in iter_csv_dicts(profiles_csv):
        model_id = row.get("ModelID")
        if model_id not in model_ids:
            continue
        if (row.get("DataType") or "").lower() != "rna":
            continue
        if row.get("IsDefaultEntryForModel") != "Yes":
            continue
        if row.get("IsDefaultEntryForMC") != "Yes":
            continue
        current = selected.get(model_id)
        if current is None or (row.get("ProfileID") or "") < (current.get("ProfileID") or ""):
            selected[model_id] = row
    return selected


def scan_expression_matrix(
    expression_csv: Path,
    selected_conditions: Mapping[str, set[str]],
) -> dict[str, dict[str, Any]]:
    """Stream the expression matrix and hash only selected study rows.

    Column positions come from header names, never from fixed indices.
    """
    hashers = {model_id: hashlib.sha256() for model_id in selected_conditions}
    counts = {model_id: 0 for model_id in selected_conditions}
    sequencing_ids: dict[str, set[str]] = {model_id: set() for model_id in selected_conditions}

    with expression_csv.open("r", encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.reader(handle)
        try:
            header = next(reader)
        except StopIteration as exc:
            raise PipelineError(f"empty expression matrix: {expression_csv}") from exc

        if "ModelID" not in header:
            raise PipelineError("expression matrix has no ModelID column")
        model_index = header.index("ModelID")
        condition_index = header.index("ModelConditionID") if "ModelConditionID" in header else None
        sequencing_index = header.index("SequencingID") if "SequencingID" in header else None
        metadata_indices = {
            index for index, name in enumerate(header) if name in EXPRESSION_METADATA_COLUMNS
        }
        gene_indices = [index for index in range(len(header)) if index not in metadata_indices]

        for row in reader:
            if model_index >= len(row):
                continue
            model_id = row[model_index]
            if model_id not in selected_conditions:
                continue
            condition = row[condition_index] if condition_index is not None and condition_index < len(row) else ""
            allowed = selected_conditions[model_id]
            if allowed and condition not in allowed:
                continue
            sequencing = (
                row[sequencing_index]
                if sequencing_index is not None and sequencing_index < len(row)
                else ""
            )
            values = [row[index] if index < len(row) else "" for index in gene_indices]
            payload = "\t".join([model_id, condition, sequencing, *values]) + "\n"
            hashers[model_id].update(payload.encode("utf-8"))
            counts[model_id] += 1
            if sequencing:
                sequencing_ids[model_id].add(sequencing)

    return {
        model_id: {
            "rows": counts[model_id],
            "snapshot_hash": (
                f"sha256:{hashers[model_id].hexdigest()}" if counts[model_id] else None
            ),
            "sequencing_ids": sorted(sequencing_ids[model_id]),
        }
        for model_id in selected_conditions
    }


def build_cell_lines(
    config: dict[str, Any],
    model_index: Mapping[str, dict[str, str]],
    profiles: Mapping[str, dict[str, str]],
    expression_scan: Mapping[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for entry in config["cell_lines"]:
        model_row = model_index.get(normalize_name(entry["name"]))
        if model_row is None:
            record = {
                "cell_line_id": entry["cell_line_id"],
                "name": entry["name"],
                "depmap_model_id": None,
                "panel_role": entry["panel_role"],
                "subtype": entry["subtype"],
                "oncotree_code": None,
                "oncotree_primary_disease": None,
                "expression_snapshot_hash": None,
                "expression_profile": {
                    "model_condition_id": None,
                    "sequencing_id": None,
                    "profile_id": None,
                    "found_in_expression": False,
                },
                "status": "missing_model",
            }
            validate_document("cell_line", record)
            records.append(record)
            continue

        model_id = model_row["ModelID"]
        profile = profiles.get(model_id)
        snapshot = expression_scan.get(model_id, {"rows": 0, "snapshot_hash": None})
        found = bool(snapshot.get("rows"))
        if profile is None:
            status = "missing_profile"
        elif not found:
            status = "missing_expression"
        else:
            status = "resolved"

        record = {
            "cell_line_id": entry["cell_line_id"],
            "name": model_row.get("CellLineName") or entry["name"],
            "depmap_model_id": model_id,
            "panel_role": entry["panel_role"],
            "subtype": entry["subtype"],
            "oncotree_code": _optional(model_row.get("OncotreeCode")),
            "oncotree_primary_disease": _optional(model_row.get("OncotreePrimaryDisease")),
            "expression_snapshot_hash": snapshot.get("snapshot_hash"),
            "expression_profile": {
                "model_condition_id": _optional((profile or {}).get("ModelConditionID")),
                "sequencing_id": _optional((profile or {}).get("SequencingID")),
                "profile_id": _optional((profile or {}).get("ProfileID")),
                "found_in_expression": found,
            },
            "status": status,
        }
        validate_document("cell_line", record)
        records.append(record)
    return records


def load_ctrpv2_compound_index(path: Path) -> dict[str, dict[str, str]]:
    index: dict[str, dict[str, str]] = {}
    for row in iter_csv_dicts(path, delimiter="\t"):
        name = normalize_name(row.get("cpd_name"))
        if not name:
            continue
        current = index.get(name)
        if current is None or (row.get("master_cpd_id") or "") < (current.get("master_cpd_id") or ""):
            index[name] = row
    return index


def build_compounds(
    config: dict[str, Any],
    ctrpv2_compounds: Mapping[str, dict[str, str]],
) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for entry in config["interventions"]:
        match = None
        for candidate in entry.get("ctrpv2_name_candidates", []):
            match = ctrpv2_compounds.get(normalize_name(candidate))
            if match is not None:
                break
        record = {
            "compound_id": entry["compound_id"],
            "name": entry["name"],
            "role": entry["role"],
            "smiles": _optional(entry.get("smiles")) or _optional((match or {}).get("cpd_smiles")),
            "chembl_id": _optional(entry.get("chembl_id")),
            "pubchem_cid": _optional(entry.get("pubchem_cid")),
            "ctrpv2_master_cpd_id": _optional((match or {}).get("master_cpd_id")),
            "ctrpv2_cpd_name": _optional((match or {}).get("cpd_name")),
            "ctrpv2_broad_cpd_id": _optional((match or {}).get("broad_cpd_id")),
            "source": "CTRPv2.1" if match else "study_defined",
            "status": "resolved" if match else "not_in_ctrpv2",
        }
        validate_document("compound", record)
        records.append(record)
    return records


def build_protocols(config: dict[str, Any]) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for entry in config["protocols"]:
        record = {
            "protocol_id": entry["protocol_id"],
            "name": entry["name"],
            "type": entry["type"],
            "component_ids": list(entry.get("component_ids", [])),
            "statin_id": entry.get("statin_id"),
            "inducer_id": entry.get("inducer_id"),
            "statin_pretreatment_hours": entry.get("statin_pretreatment_hours"),
            "rescue_agent_ids": list(entry.get("rescue_agent_ids", [])),
            "readout": entry["readout"],
            "status": entry["status"],
        }
        validate_document("protocol", record)
        records.append(record)
    return records


def build_study_metadata(
    config: dict[str, Any],
    site_config: dict[str, Any],
) -> dict[str, Any]:
    study = config["study"]
    record = {
        "schema_version": "1.0",
        "study_id": study["study_id"],
        "title": study["title"],
        "version": study["version"],
        "paper_doi": study.get("paper_doi", "TBD"),
        "contact": study.get("contact", "TBD"),
        "license": study.get("license", "TBD"),
        "blind_mode": site_config["blind_mode"],
        "disclaimer": site_config["disclaimer"],
        "links": {
            "primary": site_config["links"].get("primary", "TBD"),
            "repository": site_config["links"]["repository"],
            "issues": site_config["links"]["issues"],
            "mirror": site_config["links"]["mirror"],
        },
        "generated_by": "scripts/prepare_data.py",
        "generated_at_utc": "TBD",
    }
    validate_document("study_metadata", record)
    return record


# ---------------------------------------------------------------------------
# CTRPv2 AUC aggregation (AUC only; never IC50)
# ---------------------------------------------------------------------------


def aggregate_ctrpv2_auc(
    auc_path: Path,
    ctrpv2_compounds: Mapping[str, dict[str, str]],
    ctrpv2_cell_lines: Mapping[str, dict[str, str]],
    model_index: Mapping[str, dict[str, str]],
    compound_records: Sequence[dict[str, Any]],
    cell_line_records: Sequence[dict[str, Any]],
) -> dict[str, Any]:
    master_to_name: dict[str, str] = {}
    for row in ctrpv2_compounds.values():
        master = row.get("master_cpd_id")
        if master:
            master_to_name.setdefault(master, row.get("cpd_name") or master)

    ccl_to_name: dict[str, str] = {}
    for master, row in ctrpv2_cell_lines.items():
        ccl_to_name[master] = row.get("ccl_name") or master

    values: dict[tuple[str, str], list[float]] = defaultdict(list)
    for row in iter_csv_dicts(auc_path, delimiter="\t"):
        master_cpd = _optional(row.get("master_cpd_id"))
        master_ccl = _optional(row.get("master_ccl_id"))
        raw_auc = _optional(row.get("area_under_curve"))
        if not master_cpd or not master_ccl or raw_auc is None:
            continue
        try:
            auc = float(raw_auc)
        except ValueError:
            continue
        ccl_name = ccl_to_name.get(master_ccl)
        model_row = model_index.get(normalize_name(ccl_name))
        if model_row is None:
            continue
        values[(master_cpd, model_row["ModelID"])].append(auc)

    study_compounds = {
        record["compound_id"]: record
        for record in compound_records
        if record.get("ctrpv2_master_cpd_id")
    }
    study_cell_lines = {
        record["depmap_model_id"]: record
        for record in cell_line_records
        if record.get("depmap_model_id")
    }

    panel: list[dict[str, Any]] = []
    for (master_cpd, model_id), auc_values in sorted(values.items()):
        matching_compound = next(
            (
                record
                for record in study_compounds.values()
                if record["ctrpv2_master_cpd_id"] == master_cpd
            ),
            None,
        )
        matching_cell = study_cell_lines.get(model_id)
        if matching_compound is None or matching_cell is None:
            continue
        panel.append(
            {
                "compound_id": matching_compound["compound_id"],
                "ctrpv2_master_cpd_id": master_cpd,
                "ctrpv2_cpd_name": master_to_name.get(master_cpd),
                "cell_line_id": matching_cell["cell_line_id"],
                "depmap_model_id": model_id,
                "n_auc_values": len(auc_values),
                "median_auc_raw": _median(auc_values),
            }
        )

    return {
        "schema_version": "1.0",
        "metric": "AUC",
        "auc_scale": "ctrpv2_native",
        "normalization": "not_applied",
        "ic50_included": False,
        "aggregation": "median",
        "grouping": "(master_cpd_id, ModelID)",
        "total_pairs_aggregated": len(values),
        "panel": panel,
    }


# ---------------------------------------------------------------------------
# Rest proteins
# ---------------------------------------------------------------------------


def detect_source_conflicts(rows: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        grouped[(row["intervention_id"], row["protein_id"])].append(row)

    conflicts: list[dict[str, Any]] = []
    for (intervention_id, protein_id), group in sorted(grouped.items()):
        relations = sorted({str(row.get("relation_type")) for row in group})
        sources = sorted({str(row.get("source")) for row in group})
        if len(relations) > 1:
            conflicts.append(
                {
                    "intervention_id": intervention_id,
                    "protein_id": protein_id,
                    "sources": sources,
                    "relation_types": relations,
                    "conflict": True,
                    "reason": "sources disagree on relation_type",
                }
            )
    return conflicts


def load_rest_proteins(
    mode: str,
    raw_root: Path,
    seed_path: Path | None,
) -> list[dict[str, Any]]:
    paths: list[Path] = []
    if mode == "offline":
        if seed_path is not None and seed_path.exists():
            paths = [seed_path]
    elif mode == "live":
        for name in (
            "rest_proteins_chembl.jsonl",
            "rest_proteins_opentargets.jsonl",
            "rest_proteins_l1000.jsonl",
        ):
            candidate = raw_root / name
            if candidate.exists():
                paths.append(candidate)
        if not paths:
            raise PipelineError(
                "live rest-protein mode requires at least one of: "
                "rest_proteins_chembl.jsonl, rest_proteins_opentargets.jsonl, "
                "rest_proteins_l1000.jsonl in data/raw/"
            )
    else:
        raise PipelineError(f"unknown rest-protein mode: {mode!r}")

    rows: list[dict[str, Any]] = []
    for path in paths:
        if path.suffix == ".jsonl":
            with path.open("r", encoding="utf-8") as handle:
                loaded = [json.loads(line) for line in handle if line.strip()]
        else:
            with path.open("r", encoding="utf-8") as handle:
                payload = json.load(handle)
            loaded = payload if isinstance(payload, list) else payload.get("items", [])
        for row in loaded:
            validate_document("rest_protein_evidence", row)
            rows.append(row)
    return sorted(
        rows,
        key=lambda row: (
            row["intervention_id"],
            row["protein_id"],
            row["source"],
            row["source_version"],
        ),
    )


def write_rest_proteins_parquet(rows: Sequence[dict[str, Any]], path: Path) -> None:
    try:
        import pyarrow as pa
        import pyarrow.parquet as pq
    except ImportError as exc:  # pragma: no cover - depends on environment
        raise PipelineError("pyarrow is required to write rest_proteins.parquet") from exc

    schema = pa.schema(
        [
            ("intervention_id", pa.string()),
            ("protein_id", pa.string()),
            ("protein_name", pa.string()),
            ("relation_type", pa.string()),
            ("source", pa.string()),
            ("source_version", pa.string()),
            ("evidence_type", pa.string()),
            ("evidence_score", pa.float64()),
            ("disease_id", pa.string()),
            ("disease_name", pa.string()),
            ("retrieved_at_utc", pa.string()),
            ("license_ref", pa.string()),
            ("source_record_url", pa.string()),
        ]
    )
    table = pa.Table.from_pylist(list(rows), schema=schema)
    path.parent.mkdir(parents=True, exist_ok=True)
    pq.write_table(table, path, compression="snappy")


# ---------------------------------------------------------------------------
# Blind-mode guard and UI payloads
# ---------------------------------------------------------------------------


def assert_no_sealed_numeric_values(payload: Any, path: str = "$") -> None:
    if isinstance(payload, dict):
        for key, value in payload.items():
            child = f"{path}.{key}"
            if key in FORBIDDEN_SEALED_KEYS and isinstance(value, (int, float)) and not isinstance(value, bool):
                raise PipelineError(f"sealed numeric value at {child}")
            assert_no_sealed_numeric_values(value, child)
    elif isinstance(payload, list):
        for index, value in enumerate(payload):
            assert_no_sealed_numeric_values(value, f"{path}[{index}]")


def _blind_protocol_rows(public_dir: Path, prediction_count: int) -> list[dict[str, Any]]:
    """Build public metadata rows without reading any sealed payload.

    The row count must reconcile with the manifest's prediction_count. Values
    that belong to the seal are literal placeholders, never numbers.
    """
    cell_payload = json.loads((public_dir / "cell_lines.json").read_text(encoding="utf-8"))
    compound_payload = json.loads((public_dir / "compounds.json").read_text(encoding="utf-8"))
    cells = sorted(
        [
            row
            for row in cell_payload["cell_lines"]
            if row.get("status") == "resolved"
        ],
        key=lambda row: row["cell_line_id"],
    )
    compounds = sorted(
        [row for row in compound_payload["compounds"] if row.get("smiles")],
        key=lambda row: row["compound_id"],
    )
    rows: list[dict[str, Any]] = []
    for compound in compounds:
        for cell in cells:
            rows.append(
                {
                    "row_index": len(rows) + 1,
                    "compound_name": compound["name"],
                    "cell_line_name": cell["name"],
                    "protocol_id": "PROT-SINGLE",
                    "metric": "AUC",
                    "split_status": "prospective",
                    "prediction_value": HIDDEN_CELL,
                    "uncertainty_low": HIDDEN_CELL,
                    "uncertainty_high": HIDDEN_CELL,
                    "baseline_value": HIDDEN_CELL,
                    "wetlab_result": HIDDEN_CELL,
                }
            )
    if len(rows) != prediction_count:
        raise PipelineError(
            "public protocol metadata yields "
            f"{len(rows)} rows but sealed manifest declares {prediction_count}"
        )
    assert_no_sealed_numeric_values(rows)
    return rows


def build_predictions_manifest_view(
    public_dir: Path,
    blind_mode: str,
) -> dict[str, Any]:
    if blind_mode != "ON":
        raise PipelineError("BLIND_MODE=OFF is not authorised in Phase 2/4")
    manifest_path = public_dir / "sealed_manifest.json"
    manifest = None
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        validate_document("sealed_manifest", manifest)

    count = int(manifest.get("prediction_count", 0)) if manifest else 0
    payload = {
        "schema_version": "1.0",
        "blind_mode": "ON",
        "hidden_cell": HIDDEN_CELL,
        "manifest": manifest,
        "sealed_prediction_count": count,
        "seal_timestamp_utc": manifest.get("created_at_utc") if manifest else None,
        "columns": [
            "Compound",
            "Cell line",
            "Protocol",
            "Metric",
            "Split",
            "Prediction",
            "Uncertainty",
            "Baseline",
            "Wet-lab result",
        ],
        "predictions": _blind_protocol_rows(public_dir, count) if count else [],
        "note": (
            "No sealed manifest is registered yet."
            if manifest is None
            else "Sealed values are hidden during BLIND_MODE=ON."
        ),
    }
    assert_no_sealed_numeric_values(payload)
    return payload


def build_overview(
    study_metadata: dict[str, Any],
    cell_lines: Sequence[dict[str, Any]],
    compounds: Sequence[dict[str, Any]],
    protocols: Sequence[dict[str, Any]],
    rest_rows: Sequence[dict[str, Any]],
    auc_payload: dict[str, Any],
    sealed_view: dict[str, Any],
) -> dict[str, Any]:
    manifest = sealed_view.get("manifest") or {}
    payload = {
        "schema_version": "1.0",
        "blind_mode": "ON",
        "hidden_cell": HIDDEN_CELL,
        "disclaimer": study_metadata["disclaimer"],
        "study": {
            "study_id": study_metadata["study_id"],
            "title": study_metadata["title"],
            "version": study_metadata["version"],
        },
        "links": study_metadata["links"],
        "counts": {
            "cell_lines": len(cell_lines),
            "compounds": len(compounds),
            "protocols": len(protocols),
            "rest_protein_evidence": len(rest_rows),
            "ctrpv2_auc_panel_pairs": len(auc_payload["panel"]),
        },
        "data_status": {
            "depmap": "received",
            "ctrpv2": "received",
            "wetlab": "template_only",
            "rest_proteins": "received" if rest_rows else "not_fetched",
        },
        "sealed": {
            "prediction_count": sealed_view.get("sealed_prediction_count", 0),
            "seal_timestamp_utc": sealed_view.get("seal_timestamp_utc"),
            "commitment_present": bool(manifest),
            "predictions_sha256": manifest.get("predictions_sha256"),
            "weights_sha256": manifest.get("weights_sha256"),
        },
        "potency_rule": {
            "direction": "lower_is_stronger",
            "rank_1": "lowest IC50 (µM) or lowest AUC",
            "censored_rows": "pinned_to_bottom",
        },
    }
    assert_no_sealed_numeric_values(payload)
    return payload


def build_statin_protocols(
    protocols: Sequence[dict[str, Any]],
    wetlab: dict[str, Any],
) -> dict[str, Any]:
    statin_protocols = [
        protocol
        for protocol in protocols
        if protocol["type"] in {"sequential_statin_pretreatment", "simultaneous_combo"}
        or protocol["statin_id"]
    ]
    payload = {
        "schema_version": "1.0",
        "blind_mode": "ON",
        "hidden_cell": HIDDEN_CELL,
        "protocols": statin_protocols,
        "wetlab_status": wetlab["status"],
        "wetlab_counts": wetlab["counts"],
        "dri": wetlab["dri"],
        "si": wetlab["si"],
        "timeline_template": {
            "steps": [
                {
                    "step": 1,
                    "time": "-Xh",
                    "label": "Statin sensitizer",
                    "hours": "TBD",
                },
                {
                    "step": 2,
                    "time": "0h",
                    "label": "Ferroptosis inducer ± rescue control",
                },
                {
                    "step": 3,
                    "time": "readout",
                    "label": "Viability / IC50 / SI",
                },
            ]
        },
        "metrics": {
            "ic50_shift": None,
            "dri": None,
            "bliss": None,
            "status": "pending_wetlab",
        },
    }
    assert_no_sealed_numeric_values(payload)
    return payload


def build_rest_proteins_view(
    rows: Sequence[dict[str, Any]],
    conflicts: Sequence[dict[str, Any]],
) -> dict[str, Any]:
    payload = {
        "schema_version": "1.0",
        "status": "received" if rows else "not_fetched",
        "items": list(rows),
        "conflicts": list(conflicts),
        "sources": ["ChEMBL", "OpenTargets", "L1000"],
        "note": (
            "No external rest-protein evidence has been fetched yet."
            if not rows
            else "Source evidence is shown per source and never merged silently."
        ),
    }
    assert_no_sealed_numeric_values(payload)
    return payload


# ---------------------------------------------------------------------------
# Orchestration
# ---------------------------------------------------------------------------


def _input_files(raw_root: Path) -> list[Path]:
    names = [
        "Model.csv",
        "OmicsProfiles.csv",
        "OmicsExpressionTPMLogp1HumanAllGenes.csv",
        "v21.data.auc_sensitivities.txt",
        "v21.meta.per_compound.txt",
        "v21.meta.per_cell_line.txt",
    ]
    files = [raw_root / name for name in names]
    missing = [path.as_posix() for path in files if not path.exists()]
    if missing:
        raise PipelineError(f"missing raw inputs: {missing}")
    return files


def run_pipeline(
    *,
    root: Path,
    raw_root: Path,
    public_dir: Path,
    app_data_dir: Path,
    config_dir: Path,
    rest_proteins_mode: str = "offline",
    rest_proteins_seed: Path | None = None,
    wetlab_dir: Path | None = None,
) -> dict[str, Any]:
    site_config = read_yaml(config_dir / "site.yaml")
    blind_mode = os.environ.get("BLIND_MODE", str(site_config.get("blind_mode", "ON"))).upper()
    if blind_mode != "ON":
        raise PipelineError("BLIND_MODE must remain ON in Phase 2")
    site_config["blind_mode"] = "ON"
    resolved_provenance = resolve_provenance(site_config, root)

    study_config = load_study_config(config_dir / "study.yaml")
    input_files = _input_files(raw_root)

    model_rows, model_index = load_model_index(raw_root / "Model.csv")
    del model_rows

    # Resolve cell lines and default RNA profiles first.
    provisional_models: dict[str, str] = {}
    for entry in study_config["cell_lines"]:
        model_row = model_index.get(normalize_name(entry["name"]))
        if model_row is not None:
            provisional_models[entry["cell_line_id"]] = model_row["ModelID"]
    profiles = load_default_rna_profiles(
        raw_root / "OmicsProfiles.csv",
        set(provisional_models.values()),
    )
    selected_conditions = {
        model_id: ({profile["ModelConditionID"]} if profile.get("ModelConditionID") else set())
        for model_id, profile in profiles.items()
    }
    expression_scan = scan_expression_matrix(
        raw_root / "OmicsExpressionTPMLogp1HumanAllGenes.csv",
        selected_conditions,
    )
    cell_lines = build_cell_lines(study_config, model_index, profiles, expression_scan)

    ctrpv2_compounds = load_ctrpv2_compound_index(raw_root / "v21.meta.per_compound.txt")
    compounds = build_compounds(study_config, ctrpv2_compounds)
    protocols = build_protocols(study_config)

    ctrpv2_cell_lines = {
        str(row["master_ccl_id"]): row
        for row in iter_csv_dicts(raw_root / "v21.meta.per_cell_line.txt", delimiter="\t")
        if row.get("master_ccl_id")
    }
    auc_payload = aggregate_ctrpv2_auc(
        raw_root / "v21.data.auc_sensitivities.txt",
        ctrpv2_compounds,
        ctrpv2_cell_lines,
        model_index,
        compounds,
        cell_lines,
    )

    rest_rows = load_rest_proteins(rest_proteins_mode, raw_root, rest_proteins_seed)
    rest_conflicts = detect_source_conflicts(rest_rows)

    study_metadata = build_study_metadata(study_config, site_config)

    public_dir.mkdir(parents=True, exist_ok=True)
    app_data_dir.mkdir(parents=True, exist_ok=True)

    write_json(public_dir / "study_metadata.json", study_metadata)
    write_json(public_dir / "cell_lines.json", {"cell_lines": cell_lines})
    write_json(public_dir / "compounds.json", {"compounds": compounds})
    write_json(public_dir / "protocols.json", {"protocols": protocols})
    write_json(public_dir / "ctrpv2_auc_median.json", auc_payload)
    write_rest_proteins_parquet(rest_rows, public_dir / "rest_proteins.parquet")

    wetlab_report = validate_wetlab(
        wetlab_dir or (root / "data" / "wetlab"),
        public_dir=public_dir,
    )
    if wetlab_report.hard_errors:
        codes = ", ".join(sorted({issue.code for issue in wetlab_report.hard_errors}))
        raise PipelineError(f"wet-lab validation failed: {codes}")
    wetlab_analytics = build_wetlab_analytics(wetlab_report, blind_mode=blind_mode)

    predictions_view = build_predictions_manifest_view(public_dir, blind_mode)
    overview = build_overview(
        study_metadata,
        cell_lines,
        compounds,
        protocols,
        rest_rows,
        auc_payload,
        predictions_view,
    )
    statin_protocols = build_statin_protocols(protocols, wetlab_analytics)
    rest_view = build_rest_proteins_view(rest_rows, rest_conflicts)

    write_json(app_data_dir / "overview.json", overview)
    write_json(app_data_dir / "predictions_manifest_view.json", predictions_view)
    write_json(app_data_dir / "statin_protocols.json", statin_protocols)
    write_json(app_data_dir / "rest_proteins.json", rest_view)
    write_json(app_data_dir / "compounds.json", {"compounds": compounds})
    write_json(app_data_dir / "wetlab_validation.json", wetlab_analytics)

    public_outputs = [
        "study_metadata.json",
        "cell_lines.json",
        "compounds.json",
        "protocols.json",
        "ctrpv2_auc_median.json",
        "rest_proteins.parquet",
    ]
    app_outputs = [
        "overview.json",
        "predictions_manifest_view.json",
        "statin_protocols.json",
        "rest_proteins.json",
        "compounds.json",
        "wetlab_validation.json",
    ]
    outputs: list[dict[str, Any]] = []
    for prefix, directory, names in (
        ("public", public_dir, public_outputs),
        ("app", app_data_dir, app_outputs),
    ):
        for name in names:
            path = directory / name
            if path.exists():
                outputs.append(
                    {
                        "artifact": f"{prefix}/{name}",
                        "sha256": sha256_file(path),
                        "size_bytes": path.stat().st_size,
                    }
                )

    sealed_manifest = predictions_view.get("manifest")
    sealed_info = None
    if sealed_manifest:
        sealed_info = {
            "artifact": "public/sealed_manifest.json",
            "sha256": sha256_file(public_dir / "sealed_manifest.json"),
            "created_at_utc": sealed_manifest["created_at_utc"],
            "prediction_count": sealed_manifest["prediction_count"],
            "predictions_sha256": sealed_manifest["predictions_sha256"],
            "weights_sha256": sealed_manifest["weights_sha256"],
        }

    provenance = {
        "schema_version": "1.0",
        "pipeline_version": PIPELINE_VERSION,
        "blind_mode": "ON",
        "generated_at_utc": resolved_provenance["build_timestamp_utc"],
        "git_commit": resolved_provenance["git_commit"],
        "git_tag": resolved_provenance["git_tag"],
        "leakage_audit_status": resolved_provenance.get(
            "leakage_audit_status", "PENDING"
        ),
        "dois": {
            "pre_unblinding_version": site_config.get("dois", {}).get(
                "pre_unblinding_version"
            ),
            "pre_unblinding_concept": site_config.get("dois", {}).get(
                "pre_unblinding_concept"
            ),
        },
        "sealed_manifest": sealed_info,
        "input_files": [source_record(path, root).__dict__ for path in input_files],
        "config_files": [
            source_record(config_dir / name, root).__dict__
            for name in ("site.yaml", "model_rules.yaml", "study.yaml")
        ],
        "outputs": outputs,
        "schemas": sorted(path.name for path in (root / "src" / "schemas").glob("*.json")),
    }
    write_json(app_data_dir / "provenance.json", provenance)

    return {
        "cell_lines": len(cell_lines),
        "compounds": len(compounds),
        "protocols": len(protocols),
        "rest_protein_rows": len(rest_rows),
        "rest_protein_conflicts": len(rest_conflicts),
        "auc_total_pairs": auc_payload["total_pairs_aggregated"],
        "auc_panel_pairs": len(auc_payload["panel"]),
        "wetlab_assays": wetlab_analytics["counts"]["assays"],
        "wetlab_pending_batches": wetlab_analytics["counts"]["pending_batches"],
        "wetlab_warnings": len(wetlab_analytics["warnings"]),
        "public_dir": public_dir.as_posix(),
        "app_data_dir": app_data_dir.as_posix(),
    }
