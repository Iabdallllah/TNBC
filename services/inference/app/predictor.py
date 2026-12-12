"""Model loading and prediction for the inference service."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Sequence
import json

import joblib
import numpy as np
from catboost import CatBoostRegressor

from .config import Settings

DISCLAIMER = (
    "Research Use Only — Computational hypothesis tool; not validated for clinical or "
    "diagnostic decisions."
)


class ModelUnavailable(RuntimeError):
    """Raised when the frozen inference artefacts cannot be loaded."""


@dataclass
class Predictor:
    model: CatBoostRegressor
    cell_features: dict[str, np.ndarray]
    drug_baselines: dict[str, float]
    global_mean_auc: float
    conformal_half_width: float
    feature_hash: str
    model_version: str

    @classmethod
    def from_settings(cls, settings: Settings) -> "Predictor":
        paths = [
            settings.model_path,
            settings.model_bundle_path,
            settings.inference_assets_path,
        ]
        if any(path is None or not Path(path).exists() for path in paths):
            raise ModelUnavailable("one or more private inference artefacts are missing")

        model = CatBoostRegressor()
        model.load_model(str(settings.model_path))
        bundle = joblib.load(str(settings.model_bundle_path))
        assets = json.loads(Path(settings.inference_assets_path).read_text(encoding="utf-8"))
        cell_features = {
            key: np.asarray(value, dtype=np.float32)
            for key, value in assets.get("cell_features", {}).items()
        }
        if not cell_features:
            raise ModelUnavailable("no cell-line features in the private assets")
        return cls(
            model=model,
            cell_features=cell_features,
            drug_baselines={
                str(key): float(value)
                for key, value in assets.get("drug_baselines", {}).items()
            },
            global_mean_auc=float(assets.get("global_mean_auc", 0.0)),
            conformal_half_width=float(assets["conformal_half_width"]),
            feature_hash=str(assets["feature_hash"]),
            model_version=str(assets.get("model_version", settings.model_version)),
        )

    def predict(
        self,
        *,
        cell_line_id: str,
        fingerprint: Sequence[int],
        ood_flag: bool,
        drug_id: str | None = None,
    ) -> dict[str, Any]:
        cell = self.cell_features.get(cell_line_id)
        if cell is None:
            raise ModelUnavailable(f"no expression-derived feature for {cell_line_id}")

        features = np.concatenate(
            [cell, np.asarray(fingerprint, dtype=np.float32)]
        ).reshape(1, -1)
        raw_prediction = float(self.model.predict(features)[0])
        prediction = round(max(raw_prediction, 0.0), 6)
        half_width = self.conformal_half_width
        uncertainty_low = round(max(prediction - half_width, 0.0), 6)
        uncertainty_high = round(prediction + half_width, 6)
        baseline = self.drug_baselines.get(drug_id or "", self.global_mean_auc)

        return {
            "prediction": prediction,
            "prediction_metric": "AUC",
            "uncertainty_interval": [uncertainty_low, uncertainty_high],
            "baseline_value": round(float(baseline), 6),
            "ood_flag": bool(ood_flag),
            "split_status": "prospective",
            "model_version": self.model_version,
            "feature_hash": self.feature_hash,
            "disclaimer": DISCLAIMER,
        }
