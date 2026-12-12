from __future__ import annotations

import json
from pathlib import Path

import pytest

from src.data.pipeline import assert_no_sealed_numeric_values, run_pipeline
from src.domain.schemas import HIDDEN_CELL

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tests" / "fixtures" / "raw_minimal"
SEED = ROOT / "tests" / "fixtures" / "rest_proteins_seed.json"
VALID_DOCUMENTS = ROOT / "tests" / "fixtures" / "schemas" / "valid_documents.json"


def read_json(path: Path):
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def run(tmp_path: Path, *, with_prediction: bool = False):
    public_dir = tmp_path / "public"
    app_dir = tmp_path / "app"
    public_dir.mkdir(parents=True)
    if with_prediction:
        documents = read_json(VALID_DOCUMENTS)
        manifest = dict(documents["sealed_manifest"])
        # The minimal fixture has 4 compounds with SMILES x 2 resolved lines.
        manifest["prediction_count"] = 8
        (public_dir / "sealed_manifest.json").write_text(
            json.dumps(manifest), encoding="utf-8"
        )
    summary = run_pipeline(
        root=ROOT,
        raw_root=RAW,
        public_dir=public_dir,
        app_data_dir=app_dir,
        config_dir=ROOT / "config",
        rest_proteins_mode="offline",
        rest_proteins_seed=SEED,
    )
    return public_dir, app_dir, summary


def test_modelid_alignment_is_header_based(tmp_path: Path) -> None:
    public_dir, _, _ = run(tmp_path)
    payload = read_json(public_dir / "cell_lines.json")
    by_id = {row["cell_line_id"]: row for row in payload["cell_lines"]}
    assert by_id["MDA-MB-231"]["depmap_model_id"] == "ACH-TEST1"
    assert by_id["MCF7"]["depmap_model_id"] == "ACH-TEST2"
    assert by_id["MDA-MB-231"]["expression_profile"]["model_condition_id"] == "MC-TEST1"
    assert by_id["MDA-MB-231"]["expression_profile"]["found_in_expression"] is True
    assert by_id["MDA-MB-231"]["expression_snapshot_hash"].startswith("sha256:")


def test_ctrpv2_auc_is_median_and_separate_from_ic50(tmp_path: Path) -> None:
    public_dir, _, _ = run(tmp_path)
    payload = read_json(public_dir / "ctrpv2_auc_median.json")
    panel = {
        (row["compound_id"], row["cell_line_id"]): row
        for row in payload["panel"]
    }
    assert payload["metric"] == "AUC"
    assert payload["aggregation"] == "median"
    assert payload["ic50_included"] is False
    assert panel[("RSL3", "MDA-MB-231")]["median_auc_raw"] == pytest.approx(20.0)
    assert panel[("RSL3", "MDA-MB-231")]["n_auc_values"] == 3
    assert panel[("RSL3", "MCF7")]["median_auc_raw"] == pytest.approx(6.0)
    assert panel[("ERASTIN", "MDA-MB-231")]["median_auc_raw"] == pytest.approx(13.0)
    for row in payload["panel"]:
        assert "ic50_uM" not in row
        assert "ic50" not in {key.lower() for key in row}


def test_compounds_resolve_from_ctrpv2_metadata(tmp_path: Path) -> None:
    public_dir, _, _ = run(tmp_path)
    payload = read_json(public_dir / "compounds.json")
    by_id = {row["compound_id"]: row for row in payload["compounds"]}
    assert by_id["RSL3"]["ctrpv2_master_cpd_id"] == "609060"
    assert by_id["RSL3"]["smiles"]
    assert by_id["SIMVASTATIN"]["ctrpv2_cpd_name"] == "simvastatin"
    assert by_id["DFO"]["status"] == "not_in_ctrpv2"


def test_rest_proteins_preserve_sources_and_detect_conflicts(tmp_path: Path) -> None:
    public_dir, app_dir, _ = run(tmp_path)
    payload = read_json(app_dir / "rest_proteins.json")
    assert payload["status"] == "received"
    assert len(payload["items"]) == 3
    assert len(payload["conflicts"]) == 1
    conflict = payload["conflicts"][0]
    assert conflict["protein_id"] == "TEST-PROT-1"
    assert conflict["sources"] == ["ChEMBL", "OpenTargets"]

    pyarrow_parquet = pytest.importorskip("pyarrow.parquet")
    table = pyarrow_parquet.read_table(public_dir / "rest_proteins.parquet")
    assert table.num_rows == 3
    assert set(table.column_names) >= {"source", "source_version", "license_ref"}


def test_blind_mode_exposes_protocol_metadata_but_no_sealed_numbers(tmp_path: Path) -> None:
    _, app_dir, _ = run(tmp_path, with_prediction=True)
    payload = read_json(app_dir / "predictions_manifest_view.json")
    assert payload["blind_mode"] == "ON"
    assert payload["hidden_cell"] == HIDDEN_CELL
    assert payload["sealed_prediction_count"] == 8
    assert payload["seal_timestamp_utc"] == "2026-12-11T00:00:00Z"
    assert len(payload["predictions"]) == 8
    for view in payload["predictions"]:
        assert view["compound_name"] in {
            "RSL3",
            "Erastin",
            "Sulfasalazine",
            "Simvastatin",
        }
        assert view["cell_line_name"] in {"MDA-MB-231", "MCF7"}
        assert view["protocol_id"] == "PROT-SINGLE"
        assert view["metric"] == "AUC"
        assert view["split_status"] == "prospective"
        assert view["prediction_value"] == HIDDEN_CELL
        assert view["uncertainty_low"] == HIDDEN_CELL
        assert view["uncertainty_high"] == HIDDEN_CELL
        assert view["baseline_value"] == HIDDEN_CELL
        assert view["wetlab_result"] == HIDDEN_CELL
    assert_no_sealed_numeric_values(payload)
    provenance = read_json(app_dir / "provenance.json")
    assert provenance["sealed_manifest"]["prediction_count"] == 8
    assert provenance["sealed_manifest"]["created_at_utc"] == "2026-12-11T00:00:00Z"
    assert provenance["git_commit"] != "TBD"
    assert provenance["git_tag"] == "v1.0-paper"


def test_public_metadata_and_provenance_are_blind_safe(tmp_path: Path) -> None:
    public_dir, app_dir, summary = run(tmp_path)
    metadata = read_json(public_dir / "study_metadata.json")
    assert metadata["blind_mode"] == "ON"
    assert metadata["links"]["repository"] == "https://github.com/Iabdallllah/TNBC"
    provenance = read_json(app_dir / "provenance.json")
    assert provenance["blind_mode"] == "ON"
    assert provenance["pipeline_version"] == "phase2-0.1.0"
    assert len(provenance["input_files"]) == 6
    assert len(provenance["outputs"]) == 12
    assert summary["rest_protein_conflicts"] == 1
    for path in app_dir.glob("*.json"):
        assert_no_sealed_numeric_values(read_json(path))
