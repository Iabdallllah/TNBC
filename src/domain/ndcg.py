"""Ranking metrics: DCG/NDCG, Spearman, and R-squared."""

from __future__ import annotations

from typing import Sequence
import math


def dcg_at_k(relevances: Sequence[float], k: int | None = None) -> float:
    values = [float(value) for value in relevances]
    if any(value < 0 for value in values):
        raise ValueError("NDCG relevances must be non-negative")
    if k is None:
        k = len(values)
    if k < 0:
        raise ValueError("k must be non-negative")
    return sum(value / math.log2(index + 2) for index, value in enumerate(values[:k]))


def ndcg_at_k(
    relevances: Sequence[float],
    k: int | None = None,
    ideal: Sequence[float] | None = None,
) -> float:
    values = [float(value) for value in relevances]
    if ideal is None:
        ideal_values = sorted(values, reverse=True)
    else:
        ideal_values = [float(value) for value in ideal]
    dcg = dcg_at_k(values, k)
    idcg = dcg_at_k(sorted(ideal_values, reverse=True), k)
    return dcg / idcg if idcg > 0 else 0.0


def average_ranks(values: Sequence[float]) -> list[float]:
    """One-based ranks with ties receiving their average rank."""
    items = [float(value) for value in values]
    order = sorted(range(len(items)), key=lambda index: items[index])
    ranks = [0.0] * len(items)
    index = 0
    while index < len(order):
        end = index
        while end + 1 < len(order) and items[order[end + 1]] == items[order[index]]:
            end += 1
        average = (index + end + 2) / 2.0
        for position in range(index, end + 1):
            ranks[order[position]] = average
        index = end + 1
    return ranks


def _pearson(x: Sequence[float], y: Sequence[float]) -> float:
    if len(x) != len(y) or len(x) < 2:
        return 0.0
    mean_x = sum(x) / len(x)
    mean_y = sum(y) / len(y)
    numerator = sum((a - mean_x) * (b - mean_y) for a, b in zip(x, y))
    denom_x = math.sqrt(sum((a - mean_x) ** 2 for a in x))
    denom_y = math.sqrt(sum((b - mean_y) ** 2 for b in y))
    if denom_x == 0 or denom_y == 0:
        return 0.0
    return numerator / (denom_x * denom_y)


def spearman_rank_correlation(x: Sequence[float], y: Sequence[float]) -> float:
    if len(x) != len(y):
        raise ValueError("x and y must have equal length")
    if not x:
        raise ValueError("x and y must not be empty")
    return _pearson(average_ranks(x), average_ranks(y))


def r2_score(y_true: Sequence[float], y_pred: Sequence[float]) -> float:
    if len(y_true) != len(y_pred):
        raise ValueError("y_true and y_pred must have equal length")
    if not y_true:
        raise ValueError("y_true and y_pred must not be empty")
    mean_true = sum(y_true) / len(y_true)
    ss_res = sum((true - pred) ** 2 for true, pred in zip(y_true, y_pred))
    ss_tot = sum((true - mean_true) ** 2 for true in y_true)
    if ss_tot == 0:
        return 1.0 if ss_res == 0 else 0.0
    return 1.0 - (ss_res / ss_tot)
