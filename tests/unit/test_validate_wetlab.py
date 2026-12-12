from __future__ import annotations

import csv
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from src.wetlab.validator import validate_wetlab

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "tests" / "fixtures" / "wetlab" / "valid"
PUBLIC = ROOT / "data" / "public"


def read_csv(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        return list(reader.fieldnames or []), list(reader)


def write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def copy_bundle(tmp_path: Path) -> Path:
    target = tmp_path / "wetlab"
    shutil.copytree(FIXTURES, target)
    return target


def row_by_id(rows: list[dict[str, str]], assay_id: str) -> dict[str, str]:
    return next(row for row in rows if row["assay_id"] == assay_id)


def codes(report) -> set[str]:
    return {issue.code for issue in report.hard_errors}


def warning_codes(report) -> set[str]:
    return {issue.code for issue in report.warnings}


def test_valid_bundle_has_no_hard_errors(tmp_path: Path) -> None:
    report = validate_wetlab(copy_bundle(tmp_path), public_dir=PUBLIC)
    assert report.ok, report.hard_errors
    assert {"HIGH_VARIANCE", "SD_GT_MEAN", "RESCUE_FAILED", "PENDING_BATCH"} <= warning_codes(report)
    assert any("Z'-factor" in note for note in report.notes)


def test_non_um_unit_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-001")["unit"] = "nM"
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "NON_UM_UNIT" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_uncensored_nonpositive_ic50_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-001")["ic50_uM"] = "0"
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "NON_POSITIVE_IC50" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_duplicate_assay_id_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    rows.append(dict(row_by_id(rows, "EXP-001")))
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "DUPLICATE_ASSAY_ID" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_mutated_baseline_assay_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    baseline = tmp_path / "baseline_summary.csv"
    shutil.copyfile(bundle / "mtt_summary.csv", baseline)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-001")["ic50_uM"] = "11"
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    report = validate_wetlab(bundle, public_dir=PUBLIC, baseline_summary=baseline)
    assert "ASSAY_ID_MUTATED" in codes(report)


def test_deleted_baseline_assay_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    baseline = tmp_path / "baseline_summary.csv"
    shutil.copyfile(bundle / "mtt_summary.csv", baseline)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    rows = [row for row in rows if row["assay_id"] != "EXP-001"]
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    report = validate_wetlab(bundle, public_dir=PUBLIC, baseline_summary=baseline)
    assert "ASSAY_ID_DELETED" in codes(report)


def test_censored_missing_max_dose_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-004")["max_dose_uM"] = ""
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "CENSORED_WITHOUT_MAX_DOSE" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_censored_missing_direction_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-004")["censoring_direction"] = ""
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "CENSORED_WITHOUT_DIRECTION" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_orphan_revision_assay_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "revision_notes.csv")
    rows[0]["assay_id"] = "EXP-UNKNOWN"
    write_csv(bundle / "revision_notes.csv", fields, rows)
    assert "ORPHAN_REVISION_ASSAY_ID" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_revision_missing_audit_column_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "revision_notes.csv")
    fields = [field for field in fields if field != "git_commit"]
    write_csv(bundle / "revision_notes.csv", fields, rows)
    assert "MISSING_COLUMN" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_measurement_orphan_assay_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_measurements.csv")
    rows[0]["assay_id"] = "EXP-UNKNOWN"
    write_csv(bundle / "mtt_measurements.csv", fields, rows)
    assert "ORPHAN_MEASUREMENT_ASSAY_ID" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_unknown_registry_id_is_hard_fail(tmp_path: Path) -> None:
    bundle = copy_bundle(tmp_path)
    fields, rows = read_csv(bundle / "mtt_summary.csv")
    row_by_id(rows, "EXP-001")["compound_id"] = "UNKNOWN"
    write_csv(bundle / "mtt_summary.csv", fields, rows)
    assert "UNKNOWN_COMPOUND" in codes(validate_wetlab(bundle, public_dir=PUBLIC))


def test_high_variance_flag_is_derived(tmp_path: Path) -> None:
    report = validate_wetlab(copy_bundle(tmp_path), public_dir=PUBLIC)
    assay = next(row for row in report.assays if row["assay_id"] == "EXP-010")
    assert assay["high_variance_warning"] is True
    assert assay["cv_pct"] == pytest.approx(22.5)


def test_soft_warnings_exit_zero_and_strict_exits_nonzero(tmp_path: Path) -> None:
    bundle = tmp_path / "wetlab"
    bundle.mkdir()
    summary_fields, summary_rows = read_csv(FIXTURES / "mtt_summary.csv")
    measurement_fields, _ = read_csv(FIXTURES / "mtt_measurements.csv")
    revision_fields, _ = read_csv(FIXTURES / "revision_notes.csv")

    write_csv(
        bundle / "mtt_summary.csv",
        summary_fields,
        [row_by_id(summary_rows, "EXP-010")],
    )
    write_csv(bundle / "mtt_measurements.csv", measurement_fields, [])
    write_csv(bundle / "revision_notes.csv", revision_fields, [])

    base = [
        sys.executable,
        "scripts/validate_wetlab.py",
        "--wetlab-dir",
        str(bundle),
        "--public-dir",
        str(PUBLIC),
    ]
    default = subprocess.run(base, cwd=ROOT, capture_output=True, text=True, check=False)
    assert default.returncode == 0, default.stdout + default.stderr
    strict = subprocess.run(
        [*base, "--strict-warnings"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert strict.returncode == 2, strict.stdout + strict.stderr
