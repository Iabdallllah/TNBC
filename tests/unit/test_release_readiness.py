from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load_readiness_module():
    spec = importlib.util.spec_from_file_location(
        "verify_release_readiness",
        ROOT / "scripts" / "verify_release_readiness.py",
    )
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def write_synthetic_predictions(path: Path) -> None:
    compounds = json.loads(
        (ROOT / "data" / "public" / "compounds.json").read_text(encoding="utf-8")
    )["compounds"]
    cell_lines = json.loads(
        (ROOT / "data" / "public" / "cell_lines.json").read_text(encoding="utf-8")
    )["cell_lines"]
    active_compounds = sorted(
        [row for row in compounds if row.get("smiles")],
        key=lambda row: row["compound_id"],
    )
    resolved_lines = sorted(
        [row for row in cell_lines if row.get("status") == "resolved"],
        key=lambda row: row["cell_line_id"],
    )
    rows = []
    index = 0
    for compound in active_compounds:
        for cell in resolved_lines:
            index += 1
            prediction = 10.0 + index / 10.0
            rows.append(
                {
                    "prediction_id": f"SP-{compound['compound_id']}-{cell['cell_line_id']}",
                    "entity_id": compound["compound_id"],
                    "cell_line_id": cell["cell_line_id"],
                    "protocol_id": "PROT-SINGLE",
                    "model_version": "v1.0-paper",
                    "feature_snapshot_hash": "sha256:" + "a" * 64,
                    "metric": "AUC",
                    "prediction_value": prediction,
                    "uncertainty_low": prediction - 1.0,
                    "uncertainty_high": prediction + 1.0,
                    "baseline_value": 12.0,
                    "split_status": "prospective",
                    "sealed_at_utc": "2026-12-12T00:00:00Z",
                    "commitment_sha256": "b" * 64,
                    "status": "sealed",
                    "cell_line_name": cell["name"],
                    "compound_name": compound["name"],
                    "panel_status": "study_panel_cancer",
                    "exploratory": False,
                    "conformal_alpha": 0.1,
                    "conformal_half_width": 1.0,
                }
            )
    assert len(rows) == 20
    path.write_text(json.dumps(rows, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def tracked_status() -> str:
    return subprocess.check_output(
        ["git", "status", "--porcelain=v1", "--untracked-files=no"],
        cwd=ROOT,
        text=True,
    )


def test_readiness_verifier_reports_ready(
    tmp_path: Path,
    monkeypatch,
    capsys,
) -> None:
    readiness = load_readiness_module()
    monkeypatch.setattr(
        readiness,
        "build_and_audit",
        lambda *, skip_build: (True, "mocked build check"),
    )
    assert readiness.main(["--staging-dir", str(tmp_path / "archive"), "--skip-build"]) == 0
    output = capsys.readouterr().out
    assert "READY FOR PRE-UNBLINDING RELEASE" in output
    assert "[PASS] provenance matches sealed manifest" in output


def test_readiness_verifier_reports_blockers(
    tmp_path: Path,
    monkeypatch,
    capsys,
) -> None:
    readiness = load_readiness_module()
    monkeypatch.setattr(
        readiness,
        "audit_staging",
        lambda staging: (False, "simulated staging failure"),
    )
    monkeypatch.setattr(
        readiness,
        "build_and_audit",
        lambda *, skip_build: (True, "mocked build check"),
    )
    assert readiness.main(["--staging-dir", str(tmp_path / "archive"), "--skip-build"]) == 1
    output = capsys.readouterr().out
    assert "NOT READY" in output
    assert "simulated staging failure" in output


def test_preview_unblinded_writes_only_outside_repo_and_keeps_audit(tmp_path: Path) -> None:
    before = tracked_status()
    output = tmp_path / "preview"
    predictions_args: list[str] = []
    force_synthetic = os.environ.get("TNBC_FORCE_SYNTHETIC_PREDICTIONS") == "1"
    if force_synthetic or not (ROOT / "private_sealed" / "predictions.json").exists():
        synthetic = tmp_path / "predictions.json"
        write_synthetic_predictions(synthetic)
        predictions_args = ["--predictions", str(synthetic)]
    result = subprocess.run(
        [
            sys.executable,
            "scripts/preview_unblinded.py",
            "--output-dir",
            str(output),
            "--skip-site",
            *predictions_args,
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "rm -rf" in result.stdout
    assert tracked_status() == before

    view = json.loads((output / "data" / "predictions_manifest_view.json").read_text())
    assert view["blind_mode"] == "OFF"
    assert view["predictions"]
    assert any(
        isinstance(row["prediction_value"], (int, float)) for row in view["predictions"]
    )

    wetlab = json.loads((output / "data" / "wetlab_validation.json").read_text())
    assert wetlab["blind_mode"] == "OFF"
    assert any(isinstance(row["ic50_uM"], (int, float)) for row in wetlab["assays"])

    provenance = json.loads((output / "data" / "provenance.json").read_text())
    assert provenance["blind_mode"] == "OFF"
    assert provenance["preview"]["not_for_release"] is True

    audit = subprocess.run(
        [sys.executable, "scripts/audit_blind.py"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert audit.returncode == 0, audit.stdout + audit.stderr


def test_preview_refuses_output_inside_repository() -> None:
    result = subprocess.run(
        [
            sys.executable,
            "scripts/preview_unblinded.py",
            "--output-dir",
            str(ROOT / "should-not-exist"),
            "--skip-site",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "outside the repository" in result.stderr
    assert not (ROOT / "should-not-exist").exists()


def test_release_runbook_covers_both_stages() -> None:
    text = (ROOT / "docs" / "RELEASE_RUNBOOK.md").read_text(encoding="utf-8")
    required = [
        "Stage A",
        "Stage B",
        "production-unblind",
        "DEPLOY_TOKEN",
        "VERCEL_ORG_ID",
        "VERCEL_PROJECT_ID",
        "PRIMARY_SITE_URL",
        "v1.0-paper",
        "Zenodo",
        "validate_wetlab.py --strict-warnings",
        "verify_commitment.py",
        "audit_blind.py --allow-unblinded",
        "unblind-release.yml",
        "Hugging Face",
        "Final Unblinded Zenodo DOI",
    ]
    for phrase in required:
        assert phrase in text, phrase
