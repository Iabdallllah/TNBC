from __future__ import annotations

import numpy as np
from catboost import CatBoostRegressor

from src.model.metrics import conformal_intervals
from src.model.ood import fingerprint_map, is_ood, max_tanimoto


def test_conformal_interval_ordering() -> None:
    predictions = np.array([0.5, 1.0, 2.0])
    residuals = np.array([0.1, 0.2, 0.3, 0.4])
    low, high, half_width = conformal_intervals(predictions, residuals, alpha=0.5)
    assert half_width > 0
    assert np.all(low <= predictions)
    assert np.all(predictions <= high)
    assert np.all(low <= high)


def test_ood_threshold_and_rdkit_path() -> None:
    assert is_ood(0.39, 0.4) is True
    assert is_ood(0.4, 0.4) is False
    assert is_ood(0.41, 0.4) is False

    training = ["CCO", "c1ccccc1"]
    fingerprints = fingerprint_map(
        training + ["c1ccc2ccccc2c1"],
        radius=2,
        n_bits=2048,
    )
    same = max_tanimoto(fingerprints["CCO"], [fingerprints["CCO"]])
    assert same == 1.0
    assert is_ood(same, 0.4) is False

    query = fingerprints["c1ccc2ccccc2c1"]
    similarity = max_tanimoto(query, [fingerprints[name] for name in training])
    assert is_ood(similarity, 0.4) == (similarity < 0.4)


def test_catboost_is_deterministic_within_atol() -> None:
    rng = np.random.default_rng(0)
    X = rng.normal(size=(80, 5))
    y = X[:, 0] * 2 + rng.normal(scale=0.05, size=80)

    def fit_predict() -> np.ndarray:
        model = CatBoostRegressor(
            iterations=20,
            depth=3,
            random_seed=42,
            verbose=False,
            allow_writing_files=False,
            thread_count=1,
        )
        model.fit(X, y)
        return model.predict(X)

    assert np.allclose(fit_predict(), fit_predict(), atol=1e-5)
