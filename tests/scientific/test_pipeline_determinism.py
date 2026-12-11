from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest

from src.data.pipeline import run_pipeline

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tests" / "fixtures" / "raw_minimal"
SEED = ROOT / "tests" / "fixtures" / "rest_proteins_seed.json"


def run_once(tmp_path: Path, name: str):
    public_dir = tmp_path / name / "public"
    app_dir = tmp_path / name / "app"
    run_pipeline(
        root=ROOT,
        raw_root=RAW,
        public_dir=public_dir,
        app_data_dir=app_dir,
        config_dir=ROOT / "config",
        rest_proteins_mode="offline",
        rest_proteins_seed=SEED,
    )
    return public_dir, app_dir


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_json_outputs_are_byte_identical_across_runs(tmp_path: Path) -> None:
    first_public, first_app = run_once(tmp_path, "run1")
    second_public, second_app = run_once(tmp_path, "run2")

    first_files = sorted(
        [*first_public.glob("*.json"), *first_app.glob("*.json")]
    )
    second_files = sorted(
        [*second_public.glob("*.json"), *second_app.glob("*.json")]
    )
    assert [path.name for path in first_files] == [path.name for path in second_files]

    for first, second in zip(first_files, second_files):
        assert first.read_bytes() == second.read_bytes(), first.name
        assert digest(first) == digest(second), first.name


def test_parquet_logical_content_is_deterministic(tmp_path: Path) -> None:
    pyarrow_parquet = pytest.importorskip("pyarrow.parquet")
    first_public, _ = run_once(tmp_path, "run1")
    second_public, _ = run_once(tmp_path, "run2")
    first = pyarrow_parquet.read_table(first_public / "rest_proteins.parquet").to_pylist()
    second = pyarrow_parquet.read_table(second_public / "rest_proteins.parquet").to_pylist()
    assert first == second


def test_blind_mode_off_is_refused(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BLIND_MODE", "OFF")
    with pytest.raises(Exception, match="BLIND_MODE"):
        run_pipeline(
            root=ROOT,
            raw_root=RAW,
            public_dir=tmp_path / "public",
            app_data_dir=tmp_path / "app",
            config_dir=ROOT / "config",
            rest_proteins_mode="offline",
            rest_proteins_seed=SEED,
        )
