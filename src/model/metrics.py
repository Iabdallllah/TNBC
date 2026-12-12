"""Evaluation metrics, permutation test, and conformal intervals."""

from __future__ import annotations

from typing import Any, Sequence
import math

import numpy as np
from scipy.stats import spearmanr
from sklearn.metrics import mean_absolute_error, r2_score

from src.domain.ndcg import ndcg_at_k


def spearman(y_true: Sequence[float], y_pred: Sequence[float]) -> float:
    value = spearmanr(np.asarray(y_true), np.asarray(y_pred)).statistic
    return 0.0 if not np.isfinite(value) else float(value)


def ndcg_for_auc(y_true: Sequence[float], y_pred: Sequence[float]) -> float:
    truth = np.asarray(y_true, dtype=float)
    predicted = np.asarray(y_pred, dtype=float)
    scores = -truth
    minimum = float(scores.min())
    relevance = scores - minimum + 1.0
    order = np.argsort(predicted, kind="mergesort")
    return float(
        ndcg_at_k(
            relevance[order].tolist(),
            ideal=sorted(relevance.tolist(), reverse=True),
        )
    )


def evaluate_predictions(y_true: Sequence[float], y_pred: Sequence[float]) -> dict[str, float]:
    return {
        "spearman": spearman(y_true, y_pred),
        "ndcg": ndcg_for_auc(y_true, y_pred),
        "r2": float(r2_score(y_true, y_pred)),
        "mae": float(mean_absolute_error(y_true, y_pred)),
    }


def permutation_test(
    y_true: Sequence[float],
    y_pred: Sequence[float],
    *,
    n_permutations: int,
    seed: int,
) -> dict[str, Any]:
    truth = np.asarray(y_true, dtype=float)
    predicted = np.asarray(y_pred, dtype=float)
    observed_spearman = spearman(truth, predicted)
    observed_r2 = float(r2_score(truth, predicted))
    rng = np.random.default_rng(seed)
    permuted_spearman: list[float] = []
    permuted_r2: list[float] = []
    for _ in range(n_permutations):
        shuffled = rng.permutation(truth)
        permuted_spearman.append(spearman(shuffled, predicted))
        permuted_r2.append(float(r2_score(shuffled, predicted)))
    p_value = (1 + sum(value >= observed_spearman for value in permuted_spearman)) / (
        n_permutations + 1
    )
    mean_spearman = float(np.mean(permuted_spearman))
    mean_r2 = float(np.mean(permuted_r2))
    percentile_95 = float(np.percentile(permuted_spearman, 95))
    passes = (
        -0.10 <= mean_spearman <= 0.10
        and mean_r2 <= 0.05
        and p_value < 0.05
    )
    return {
        "n_permutations": n_permutations,
        "observed_spearman": observed_spearman,
        "observed_r2": observed_r2,
        "mean_permuted_spearman": mean_spearman,
        "mean_permuted_r2": mean_r2,
        "percentile_95_spearman": percentile_95,
        "p_value": p_value,
        "passes": bool(passes),
    }


def conformal_quantile(residuals: Sequence[float], alpha: float) -> float:
    values = np.sort(np.abs(np.asarray(residuals, dtype=float)))
    if values.size == 0:
        raise ValueError("residuals must not be empty")
    if not 0 < alpha < 1:
        raise ValueError("alpha must be in (0, 1)")
    n = values.size
    level = min(1.0, math.ceil((n + 1) * (1 - alpha)) / n)
    return float(np.quantile(values, level, method="higher"))


def conformal_intervals(
    predictions: Sequence[float],
    residuals: Sequence[float],
    *,
    alpha: float,
) -> tuple[np.ndarray, np.ndarray, float]:
    half_width = conformal_quantile(residuals, alpha)
    point = np.asarray(predictions, dtype=float)
    low = point - half_width
    high = point + half_width
    return low, high, half_width


def empirical_coverage(
    y_true: Sequence[float],
    low: Sequence[float],
    high: Sequence[float],
) -> float:
    truth = np.asarray(y_true, dtype=float)
    lower = np.asarray(low, dtype=float)
    upper = np.asarray(high, dtype=float)
    return float(np.mean((truth >= lower) & (truth <= upper)))
