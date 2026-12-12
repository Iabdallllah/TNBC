from __future__ import annotations

import csv
import json
from pathlib import Path

import pytest

from src.data.pipeline import assert_no_sealed_numeric_values, run_pipeline
from src.wetlab.validator import (
    HIDDEN_CELL,
    build_wetlab_analytics,
    validate_wetlab,
)

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "data" / "public"
WETLAB = ROOT / "tests" / "fixtures" / "wetlab" / "valid"
RAW = ROOT / "tests" / "fixtures" / "raw_minimal"
SEED = ROOT / "tests" / "fixtures" / "rest_proteins_seed.json"

SUMMARY_HEADER = [
    "assay_id",
    "compound_id",
    "cell_line_id",
    "protocol_id",
    "ic50_uM",
    "max_dose_uM",
    "is_censored",
    "censoring_direction",
    "n_replicates",
    "viability_mean",
    "viability_sd",
    "rescue_control_status",
    "assay_date",
    "operator",
    "plate_id",
    "instrument",
    "cv_pct",
    "high_variance_warning",
    "unit",
]
MEASUREMENT_HEADER = [
    "assay_id",
    "replicate_id",
    "dose_uM",
    "raw_od",
    "normalized_viability_pct",
    "plate_id",
    "well_id",
    "operator",
    "instrument",
    "measurement_date_utc",
    "notes",
    "unit",
]
REVISION_HEADER = [
    "revision_id",
    "assay_id",
    "field",
    "old_value",
    "new_value",
    "reason",
    "author",
    "timestamp_utc",
    "git_commit",
]


def write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def minimal_wetlab(tmp_path: Path) -> Path:
    directory = tmp_path / "wetlab"
    write_csv(
        directory / "mtt_summary.csv",
        SUMMARY_HEADER,
        [
            {
                "assay_id": "EXP-001",
                "compound_id": "RSL3",
                "cell_line_id": "MDA-MB-231",
                "protocol_id": "PROT-SINGLE",
                "ic50_uM": "10",
                "max_dose_uM": "50",
                "is_censored": "false",
                "censoring_direction": "",
                "n_replicates": "3",
                "viability_mean": "50",
                "viability_sd": "5",
                "rescue_control_status": "pass",
                "assay_date": "2026-12-01",
                "operator": "WL",
                "plate_id": "PLATE-01",
                "instrument": "READER-01",
                "cv_pct": "10",
                "high_variance_warning": "false",
                "unit": "µM",
            }
        ],
    )
    write_csv(
        directory / "mtt_measurements.csv",
        MEASUREMENT_HEADER,
        [
            {
                "assay_id": "EXP-001",
                "replicate_id": "1",
                "dose_uM": "10",
                "raw_od": "0.6",
                "normalized_viability_pct": "60",
                "plate_id": "PLATE-01",
                "well_id": "A1",
                "operator": "WL",
                "instrument": "READER-01",
                "measurement_date_utc": "2026-12-01T10:00:00Z",
                "notes": "",
                "unit": "µM",
            }
        ],
    )
    write_csv(directory / "revision_notes.csv", REVISION_HEADER, [])
    return directory


def test_blind_analytics_hides_all_wetlab_values() -> None:
    report = validate_wetlab(WETLAB, public_dir=PUBLIC)
    analytics = build_wetlab_analytics(report, blind_mode="ON")
    assert analytics["blind_mode"] == "ON"
    assert analytics["counts"]["assays"] == 14
    for assay in analytics["assays"]:
        for key in ("ic50_uM", "max_dose_uM", "viability_mean", "viability_sd", "cv_pct"):
            assert assay[key] == HIDDEN_CELL
    for row in analytics["dri"]:
        assert row["dri_display"] == HIDDEN_CELL
        assert row["dri_value"] is None
    for row in analytics["si"]:
        assert row["si_display"] == HIDDEN_CELL
        assert row["si_value"] is None
    for revisions in analytics["revisions_by_assay"].values():
        for revision in revisions:
            assert revision["old_value"] == HIDDEN_CELL
            assert revision["new_value"] == HIDDEN_CELL
    assert_no_sealed_numeric_values(analytics)


def test_unblinded_analytics_computes_dri_si_and_revision_trails() -> None:
    report = validate_wetlab(WETLAB, public_dir=PUBLIC)
    analytics = build_wetlab_analytics(report, blind_mode="OFF")

    dri = next(
        row
        for row in analytics["dri"]
        if row["alone_assay_id"] == "EXP-001" and row["statin_assay_id"] == "EXP-002"
    )
    assert dri["dri_value"] == pytest.approx(2.0)
    assert "sensitization" in dri["dri_display"]
    assert dri["ic50_shift_uM"] == pytest.approx(5.0)
    assert dri["ic50_shift_fold"] == pytest.approx(2.0)

    si_point = next(
        row
        for row in analytics["si"]
        if row["control_assay_id"] == "EXP-003" and row["tnbc_assay_id"] == "EXP-001"
    )
    assert si_point["si_kind"] == "point"
    assert si_point["si_value"] == pytest.approx(2.0)

    si_lower = next(
        row
        for row in analytics["si"]
        if row["control_assay_id"] == "EXP-004" and row["tnbc_assay_id"] == "EXP-001"
    )
    assert si_lower["si_kind"] == "lower_bound"
    assert si_lower["si_value"] == pytest.approx(5.0)

    si_upper = next(
        row
        for row in analytics["si"]
        if row["control_assay_id"] == "EXP-003" and row["tnbc_assay_id"] == "EXP-006"
    )
    assert si_upper["si_kind"] == "upper_bound"
    assert si_upper["si_value"] == pytest.approx(0.4)

    si_indeterminate = next(
        row
        for row in analytics["si"]
        if row["control_assay_id"] == "EXP-007" and row["tnbc_assay_id"] == "EXP-008"
    )
    assert si_indeterminate["si_kind"] == "indeterminate"

    revision = analytics["revisions_by_assay"]["EXP-001"][0]
    assert revision["old_value"] == "12.0"
    assert revision["new_value"] == "10.0"

    high_variance = next(row for row in analytics["assays"] if row["assay_id"] == "EXP-010")
    assert high_variance["cv_pct"] == pytest.approx(22.5)
    assert high_variance["high_variance_warning"] is True


def test_prepare_data_writes_blind_wetlab_payload(tmp_path: Path) -> None:
    wetlab_dir = minimal_wetlab(tmp_path)
    public_dir = tmp_path / "public"
    app_dir = tmp_path / "app"
    summary = run_pipeline(
        root=ROOT,
        raw_root=RAW,
        public_dir=public_dir,
        app_data_dir=app_dir,
        config_dir=ROOT / "config",
        rest_proteins_mode="offline",
        rest_proteins_seed=SEED,
        wetlab_dir=wetlab_dir,
    )
    payload = json.loads((app_dir / "wetlab_validation.json").read_text(encoding="utf-8"))
    assert payload["blind_mode"] == "ON"
    assert payload["counts"]["assays"] == 1
    assert payload["assays"][0]["ic50_uM"] == HIDDEN_CELL
    assert payload["assays"][0]["viability_mean"] == HIDDEN_CELL
    assert_no_sealed_numeric_values(payload)
    statin = json.loads((app_dir / "statin_protocols.json").read_text(encoding="utf-8"))
    assert statin["wetlab_status"] == "sealed"
    assert "wetlab_counts" in statin
    assert summary["wetlab_assays"] == 1
