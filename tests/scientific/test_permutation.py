from __future__ import annotations

import numpy as np

from src.model.metrics import permutation_test


def test_permutation_acceptance_on_strong_signal() -> None:
    rng = np.random.default_rng(1)
    x = rng.normal(size=200)
    y = 3 * x + rng.normal(scale=0.1, size=200)
    prediction = 3 * x
    result = permutation_test(y, prediction, n_permutations=50, seed=42)
    assert -0.10 <= result["mean_permuted_spearman"] <= 0.10
    assert result["mean_permuted_r2"] <= 0.05
    assert result["p_value"] < 0.05
    assert result["passes"] is True


def test_permutation_rejects_noise() -> None:
    rng = np.random.default_rng(2)
    y = rng.normal(size=200)
    prediction = rng.normal(size=200)
    result = permutation_test(y, prediction, n_permutations=50, seed=42)
    assert result["passes"] is False
