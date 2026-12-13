from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Sequence

import joblib
import numpy as np
import pytest
from catboost import CatBoostRegressor
from fastapi.testclient import TestClient

from services.inference.app.config import Settings
from services.inference.app.main import create_app
from src.domain.schemas import validate_document

ROOT = Path(__file__).resolve().parents[2]
PRIVATE = ROOT / "private_sealed"
MODEL_PATH = PRIVATE / "model.cbm"
BUNDLE_PATH = PRIVATE / "model_bundle.joblib"
ASSETS_PATH = PRIVATE / "inference_assets.json"

DISCLAIMER = (
    "Research Use Only — Computational hypothesis tool; not validated for clinical or "
    "diagnostic decisions."
)


class FakePredictor:
    def __init__(self) -> None:
        self.calls = 0

    def predict(
        self,
        *,
        cell_line_id: str,
        fingerprint: Sequence[int],
        ood_flag: bool,
        drug_id: str | None = None,
    ) -> dict[str, Any]:
        self.calls += 1
        return {
            "prediction": 1.25,
            "prediction_metric": "AUC",
            "uncertainty_interval": [1.0, 1.5],
            "baseline_value": 2.0,
            "ood_flag": bool(ood_flag),
            "split_status": "prospective",
            "model_version": "v1.0-paper",
            "feature_hash": "sha256:" + "a" * 64,
            "disclaimer": DISCLAIMER,
        }


def ok_runner(smiles: str, references: Sequence[str]) -> dict[str, Any]:
    return {
        "status": "ok",
        "fingerprint": [0] * 256,
        "max_tanimoto": 0.1,
        "ood_flag": True,
        "heavy_atoms": 3,
        "molecular_weight": 46.0,
    }


def payload(**overrides: Any) -> dict[str, Any]:
    base = {
        "smiles": "CCO",
        "cell_line_id": "MDA-MB-231",
        "model_version": "v1.0-paper",
    }
    base.update(overrides)
    return base


def make_client(
    settings: Settings,
    *,
    runner=None,
    predictor: FakePredictor | None = None,
) -> tuple[TestClient, Any]:
    app = create_app(
        settings,
        rdkit_runner=runner,
        predictor=predictor if predictor is not None else FakePredictor(),
    )
    return TestClient(app), app


def assert_error(response, status_code: int, code: str) -> None:
    assert response.status_code == status_code
    body = response.json()
    assert body["error"]["code"] == code
    assert body["error"]["request_id"]


def off_settings(**overrides: Any) -> Settings:
    values = dict(blind_mode="OFF", rate_limit_per_minute=100)
    values.update(overrides)
    return Settings(**values)


def test_health_in_blind_on_and_off() -> None:
    on_client, _ = make_client(Settings(blind_mode="ON"))
    on = on_client.get("/health")
    assert on.status_code == 200
    assert on.json()["blind_mode"] == "ON"
    assert set(on.json()) == {"status", "blind_mode", "model_version", "timestamp_utc"}

    off_client, _ = make_client(Settings(blind_mode="OFF"))
    off = off_client.get("/health")
    assert off.status_code == 200
    assert off.json()["blind_mode"] == "OFF"


def test_blind_mode_refuses_before_using_valid_weights() -> None:
    predictor = FakePredictor()
    app = create_app(
        Settings(
            blind_mode="ON",
            model_path=MODEL_PATH,
            model_bundle_path=BUNDLE_PATH,
            inference_assets_path=ASSETS_PATH,
        ),
        predictor=predictor,
    )
    client = TestClient(app)
    response = client.post("/api/v1/infer", json=payload())
    assert_error(response, 503, "BLIND_MODE_ACTIVE")
    assert predictor.calls == 0


@pytest.mark.skipif(
    not MODEL_PATH.exists(),
    reason="Real sealed weights are local-only and excluded from public CI",
)
def test_valid_inference_off_with_real_model_and_response_schema() -> None:
    app = create_app(
        Settings(
            blind_mode="OFF",
            model_path=MODEL_PATH,
            model_bundle_path=BUNDLE_PATH,
            inference_assets_path=ASSETS_PATH,
            rate_limit_per_minute=100,
        )
    )
    client = TestClient(app)
    response = client.post(
        "/api/v1/infer",
        json=payload(smiles="c1ccc2ccccc2c1", cell_line_id="MDA-MB-231"),
    )
    assert response.status_code == 200, response.text
    body = response.json()
    validate_document("inference_response", body)
    assert body["ood_flag"] is True
    low, high = body["uncertainty_interval"]
    assert low <= body["prediction"] <= high
    assert body["disclaimer"] == DISCLAIMER


def test_synthetic_inference_off_response_schema(tmp_path: Path) -> None:
    rng = np.random.default_rng(42)
    features = rng.normal(size=(40, 258))
    target = features[:, 0] * 1.5 + features[:, 1] * 0.5
    model = CatBoostRegressor(
        iterations=10,
        depth=2,
        random_seed=42,
        verbose=False,
        allow_writing_files=False,
        thread_count=1,
    )
    model.fit(features, target)

    model_path = tmp_path / "model.cbm"
    bundle_path = tmp_path / "model_bundle.joblib"
    assets_path = tmp_path / "inference_assets.json"
    model.save_model(str(model_path))
    joblib.dump(
        {
            "cell_preprocessor": None,
            "cell_model_ids": ["ACH-SYNTHETIC"],
            "drug_feature_names": [f"morgan_bit_{index}" for index in range(256)],
        },
        bundle_path,
    )
    assets_path.write_text(
        json.dumps(
            {
                "cell_features": {"MDA-MB-231": [0.1, 0.2]},
                "drug_baselines": {"RSL3": 12.0},
                "global_mean_auc": 12.0,
                "conformal_half_width": 1.0,
                "feature_hash": "sha256:" + "b" * 64,
                "model_version": "v1.0-paper",
            }
        ),
        encoding="utf-8",
    )

    app = create_app(
        Settings(
            blind_mode="OFF",
            model_path=model_path,
            model_bundle_path=bundle_path,
            inference_assets_path=assets_path,
            rate_limit_per_minute=100,
        )
    )
    client = TestClient(app)
    response = client.post(
        "/api/v1/infer",
        json=payload(smiles="CCO", cell_line_id="MDA-MB-231", drug_id="RSL3"),
    )
    assert response.status_code == 200, response.text
    body = response.json()
    validate_document("inference_response", body)
    low, high = body["uncertainty_interval"]
    assert low <= body["prediction"] <= high
    assert body["disclaimer"] == DISCLAIMER
    assert body["model_version"] == "v1.0-paper"


def test_unknown_model_version_is_404() -> None:
    client, _ = make_client(off_settings(), runner=ok_runner)
    response = client.post("/api/v1/infer", json=payload(model_version="v0.0"))
    assert_error(response, 404, "UNKNOWN_MODEL_VERSION")


def test_unknown_and_missing_expression_cell_lines_are_422() -> None:
    client, _ = make_client(off_settings(), runner=ok_runner)
    assert_error(
        client.post("/api/v1/infer", json=payload(cell_line_id="UNKNOWN")),
        422,
        "UNSUPPORTED_CELL_LINE",
    )
    assert_error(
        client.post("/api/v1/infer", json=payload(cell_line_id="MCF10A")),
        422,
        "MISSING_CELL_EXPRESSION",
    )


@pytest.mark.parametrize(
    "smiles, fragment",
    [
        ("not-a-smiles", "INVALID_SMILES"),
        ("C" * 501, "INPUT_TOO_LARGE"),
        ("C" * 101, "INPUT_TOO_LARGE"),
        ("IC(I)(I)" + "C(I)(I)" * 10 + "C(I)(I)I", "INPUT_TOO_LARGE"),
    ],
)
def test_molecule_error_contracts(smiles: str, fragment: str) -> None:
    client, _ = make_client(off_settings())
    response = client.post("/api/v1/infer", json=payload(smiles=smiles))
    assert_error(response, 400, fragment)


def test_body_size_limit() -> None:
    client, _ = make_client(off_settings(), runner=ok_runner)
    response = client.post("/api/v1/infer", json=payload(smiles="C" * 9000))
    assert_error(response, 400, "INPUT_TOO_LARGE")


def test_rate_limit_returns_429_with_retry_after() -> None:
    client, _ = make_client(
        off_settings(rate_limit_per_minute=20),
        runner=ok_runner,
    )
    headers = {"X-Forwarded-For": "203.0.113.10"}
    for _ in range(20):
        response = client.post("/api/v1/infer", json=payload(), headers=headers)
        assert response.status_code == 200
    limited = client.post("/api/v1/infer", json=payload(), headers=headers)
    assert_error(limited, 429, "RATE_LIMITED")
    assert "Retry-After" in limited.headers


def test_worker_timeout_is_503() -> None:
    client, _ = make_client(
        off_settings(),
        runner=lambda smiles, references: {"status": "timeout"},
    )
    response = client.post("/api/v1/infer", json=payload())
    assert_error(response, 503, "WORKER_TIMEOUT")


def test_overall_request_timeout_is_503() -> None:
    import time

    def slow_runner(smiles: str, references: Sequence[str]):
        time.sleep(0.05)
        return ok_runner(smiles, references)

    client, _ = make_client(
        off_settings(request_timeout_seconds=0.01),
        runner=slow_runner,
    )
    response = client.post("/api/v1/infer", json=payload())
    assert_error(response, 503, "REQUEST_TIMEOUT")


def test_model_unavailable_when_off_without_artifacts() -> None:
    app = create_app(Settings(blind_mode="OFF"), rdkit_runner=ok_runner)
    client = TestClient(app)
    response = client.post("/api/v1/infer", json=payload())
    assert_error(response, 503, "MODEL_UNAVAILABLE")


def test_logs_never_contain_ip_or_smiles(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO, logger="tnbc.inference")
    client, _ = make_client(off_settings(), runner=ok_runner)
    canary_smiles = "CCCCCCCCCCCCCCCC"
    canary_ip = "203.0.113.77"
    response = client.post(
        "/api/v1/infer",
        json=payload(smiles=canary_smiles),
        headers={"X-Forwarded-For": canary_ip},
    )
    assert response.status_code == 200
    assert canary_smiles not in caplog.text
    assert canary_ip not in caplog.text
    assert canary_smiles not in response.text
    assert canary_ip not in response.text
