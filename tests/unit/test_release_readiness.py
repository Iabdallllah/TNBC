from __future__ import annotations

import importlib.util
import json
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
    result = subprocess.run(
        [
            sys.executable,
            "scripts/preview_unblinded.py",
            "--output-dir",
            str(output),
            "--skip-site",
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
