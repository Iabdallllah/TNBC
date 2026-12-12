from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from src.blind.audit import audit_public_tree
from src.blind.sealing import write_sealed_artefacts
from src.model.ood import fingerprint_map, is_ood, max_tanimoto

ROOT = Path(__file__).resolve().parents[2]
VALID_DOCUMENTS = ROOT / "tests" / "fixtures" / "schemas" / "valid_documents.json"


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, payload) -> None:
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def run_cli(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, *args],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )


def test_seal_reveal_roundtrip_and_tamper_detection(tmp_path: Path) -> None:
    private_dir = tmp_path / "private"
    public_dir = tmp_path / "public"
    unblinded_dir = tmp_path / "unblinded"
    weights = tmp_path / "model.cbm"
    weights.write_bytes(b"fake-model-bytes-for-commitment")
    unblinded_dir.mkdir()

    prediction = read_json(VALID_DOCUMENTS)["prediction"]
    write_sealed_artefacts(
        root=ROOT,
        private_dir=private_dir,
        public_dir=public_dir,
        predictions=[prediction],
        metadata={
            "sealed_at_utc": "2026-12-12T00:00:00Z",
            "skipped_compounds": [],
            "skipped_cell_lines": [],
            "postprocessing": "none",
        },
        model_path=weights,
        study_id="TEST-STUDY",
        feature_hash="sha256:" + "a" * 64,
    )

    (unblinded_dir / "predictions.json").write_bytes(
        (private_dir / "predictions.json").read_bytes()
    )
    (unblinded_dir / "nonce.txt").write_bytes((private_dir / "nonce.txt").read_bytes())
    manifest = public_dir / "sealed_manifest.json"

    def verify() -> subprocess.CompletedProcess[str]:
        return run_cli(
            "scripts/verify_commitment.py",
            "--manifest",
            str(manifest),
            "--unblinded-dir",
            str(unblinded_dir),
            "--weights-path",
            str(weights),
        )

    valid = verify()
    assert valid.returncode == 0, valid.stdout + valid.stderr
    assert "VERIFIED: commitment matches manifest" in valid.stdout

    payload = read_json(unblinded_dir / "predictions.json")
    payload[0]["prediction_value"] = float(payload[0]["prediction_value"]) + 1e-6
    write_json(unblinded_dir / "predictions.json", payload)
    changed_prediction = verify()
    assert changed_prediction.returncode != 0
    assert "INTEGRITY MISMATCH" in changed_prediction.stdout
    assert "predictions_hash_mismatch" in changed_prediction.stdout
    assert str(payload[0]["prediction_value"]) not in changed_prediction.stdout

    (unblinded_dir / "predictions.json").write_bytes(
        (private_dir / "predictions.json").read_bytes()
    )
    weights.write_bytes(weights.read_bytes() + b"x")
    changed_weights = verify()
    assert changed_weights.returncode != 0
    assert "weights_hash_mismatch" in changed_weights.stdout

    weights.write_bytes(b"fake-model-bytes-for-commitment")
    (unblinded_dir / "nonce.txt").write_text("11" * 32 + "\n", encoding="utf-8")
    changed_nonce = verify()
    assert changed_nonce.returncode != 0
    assert "predictions_hash_mismatch" in changed_nonce.stdout


def test_audit_blind_passes_on_real_repository() -> None:
    result = run_cli("scripts/audit_blind.py")
    assert result.returncode == 0, result.stdout + result.stderr
    assert "audit_blind: PASS" in result.stdout


def test_audit_blind_detects_simulated_leaks(tmp_path: Path) -> None:
    private_dir = tmp_path / "private"
    public_dir = tmp_path / "public"
    private_dir.mkdir()
    public_dir.mkdir()

    nonce = "22" * 32
    (private_dir / "nonce.txt").write_text(nonce + "\n", encoding="utf-8")
    write_json(
        private_dir / "predictions.json",
        [
            {
                "prediction_id": "SP-TEST-1",
                "prediction_value": 0.123456,
                "uncertainty_low": 0.1,
                "uncertainty_high": 0.2,
            }
        ],
    )
    (public_dir / "leak_nonce.txt").write_text(nonce, encoding="utf-8")
    (public_dir / "leaked_model.cbm").write_bytes(b"not-a-real-model")
    write_json(public_dir / "leak_value.json", {"prediction_value": 0.123456})

    result = run_cli(
        "scripts/audit_blind.py",
        "--public-dir",
        str(public_dir),
        "--private-dir",
        str(private_dir),
        "--skip-tracked",
    )
    assert result.returncode != 0
    assert "audit_blind: FAIL" in result.stdout
    assert "canary:nonce" in result.stdout
    assert "forbidden_public_suffix" in result.stdout
    assert "canary:prediction_value" in result.stdout
    assert nonce not in result.stdout


def test_allow_unblinded_still_rejects_private_sealed_paths(tmp_path: Path) -> None:
    tracked = ["data/unblinded/predictions.json", "private_sealed/model.cbm"]
    blocked = audit_public_tree(
        public_dirs=[],
        private_dir=tmp_path / "private",
        tracked_files=tracked,
        allow_unblinded=False,
    )
    assert any("data/unblinded" in finding for finding in blocked)
    assert any("private_sealed" in finding for finding in blocked)

    allowed = audit_public_tree(
        public_dirs=[],
        private_dir=tmp_path / "private",
        tracked_files=tracked,
        allow_unblinded=True,
    )
    assert not any("data/unblinded" in finding for finding in allowed)
    assert any("private_sealed" in finding for finding in allowed)


def test_fast_chemistry_held_out_ood() -> None:
    fingerprints = fingerprint_map(
        ["c1ccccc1", "CCCCCCCCCC"],
        radius=2,
        n_bits=2048,
    )
    similarity = max_tanimoto(fingerprints["CCCCCCCCCC"], [fingerprints["c1ccccc1"]])
    assert similarity < 0.4
    assert is_ood(similarity, 0.4) is True
