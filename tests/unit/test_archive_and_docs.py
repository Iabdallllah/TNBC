from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]

REQUIRED_FILES = [
    "README.md",
    "LICENSE",
    "DATA_LICENSE",
    "CITATION.cff",
    ".zenodo.json",
    "docs/CITATION.bib",
    "docs/MODEL_CARD.md",
    "docs/ETHICS_AND_LIMITATIONS.md",
    "docs/REVIEWER_GUIDE.md",
    "docs/FAQ.md",
    "docs/ZENODO_ARCHIVAL.md",
    "app/public/favicon.svg",
]


def test_required_documentation_and_licences_exist() -> None:
    for relative in REQUIRED_FILES:
        path = ROOT / relative
        assert path.exists(), relative
        assert path.stat().st_size > 0, relative


def test_archive_metadata_parses() -> None:
    zenodo = json.loads((ROOT / ".zenodo.json").read_text(encoding="utf-8"))
    assert zenodo["title"]
    assert zenodo["creators"]
    assert {"TNBC", "Ferroptosis", "Statin"} <= set(zenodo["keywords"])

    citation = yaml.safe_load((ROOT / "CITATION.cff").read_text(encoding="utf-8"))
    assert citation["cff-version"] == "1.2.0"
    assert citation["authors"]


def test_pre_unblinding_bundle_contents_and_audit(tmp_path: Path) -> None:
    build = subprocess.run(
        [
            sys.executable,
            "scripts/build_zenodo_bundle.py",
            "--stage",
            "pre-unblinding",
            "--output-dir",
            str(tmp_path),
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert build.returncode == 0, build.stdout + build.stderr

    stage = tmp_path / "pre-unblinding"
    expected = [
        "data/public/sealed_manifest.json",
        "scripts/verify_commitment.py",
        "src/domain/canonical.py",
        "src/blind/commitment.py",
        "app/src/App.tsx",
        "app/public/data/overview.json",
        "docs/MODEL_CARD.md",
        "README.md",
        "LICENSE",
        "DATA_LICENSE",
        "CITATION.cff",
        ".zenodo.json",
        "MANIFEST.sha256",
    ]
    for relative in expected:
        assert (stage / relative).exists(), relative

    forbidden_parts = ("private_sealed", "data/unblinded", "src/model", "nonce.txt")
    for path in stage.rglob("*"):
        if not path.is_file():
            continue
        assert path.suffix not in {".cbm", ".joblib"}, path
        relative = path.relative_to(stage).as_posix()
        for part in forbidden_parts:
            assert part not in relative, relative

    audit = subprocess.run(
        [
            sys.executable,
            "scripts/audit_blind.py",
            "--public-dir",
            str(stage),
            "--private-dir",
            str(ROOT / "private_sealed"),
            "--skip-tracked",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert audit.returncode == 0, audit.stdout + audit.stderr

    tarball = tmp_path / "pre-unblinding.tar.gz"
    assert tarball.exists()
    assert tarball.stat().st_size > 0


def test_reproduce_script_syntax_and_blind_dry_run() -> None:
    syntax = subprocess.run(
        ["bash", "-n", "scripts/reproduce_all.sh"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert syntax.returncode == 0, syntax.stderr

    dry = subprocess.run(
        ["./scripts/reproduce_all.sh", "--blind-clean-build", "--dry-run"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert dry.returncode == 0, dry.stdout + dry.stderr
    assert "prepare_data.py" in dry.stdout
    assert "audit_blind.py" in dry.stdout
    assert "BLIND_MODE=ON" in dry.stdout


def test_full_unblinded_dry_run_fails_closed_without_reveal() -> None:
    env = {**os.environ, "BLIND_MODE": "ON"}
    result = subprocess.run(
        ["./scripts/reproduce_all.sh", "--full-unblinded", "--dry-run"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
        env=env,
    )
    assert result.returncode == 2
    assert "BLIND_MODE=OFF" in result.stderr


def test_final_archive_refuses_without_unblinded_data(tmp_path: Path) -> None:
    result = subprocess.run(
        [
            sys.executable,
            "scripts/build_zenodo_bundle.py",
            "--stage",
            "final-unblinded",
            "--output-dir",
            str(tmp_path),
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "data/unblinded" in result.stderr
