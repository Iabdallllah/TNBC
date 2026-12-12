"""Leakage guards, grouped CV, and in-fold preprocessing."""

from __future__ import annotations

from typing import Iterable, Sequence
import re

import numpy as np
from sklearn.decomposition import PCA
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FORBIDDEN_FEATURE_TOKENS = {
    "ic50",
    "auc",
    "pic50",
    "viability",
    "dri",
    "si",
}


class LeakageError(ValueError):
    """Raised when a label-derived feature or invalid split is detected."""


def assert_no_label_derived_features(
    feature_names: Iterable[str],
    *,
    allowed_names: Iterable[str] = (),
) -> None:
    """Reject label-derived columns while allowing legitimate raw gene symbols.

    Gene symbols such as ``SI`` are not label-derived features. Callers pass the
    raw gene list as ``allowed_names`` so only engineered/injected columns are
    checked strictly.
    """
    allowed = {str(name) for name in allowed_names}
    bad: list[str] = []
    for name in feature_names:
        text = str(name)
        if text in allowed:
            continue
        lowered = text.lower()
        tokens = set(re.split(r"[^a-z0-9]+", lowered))
        tokens.add(lowered)
        if tokens & FORBIDDEN_FEATURE_TOKENS or "ic50" in lowered or "pic50" in lowered:
            bad.append(text)
    if bad:
        raise LeakageError(
            "label-derived feature columns are forbidden in X: " + ", ".join(sorted(bad))
        )


def group_kfold_indices(
    groups: Sequence[str],
    n_splits: int,
) -> list[tuple[np.ndarray, np.ndarray]]:
    group_array = np.asarray(groups)
    unique = np.unique(group_array)
    if n_splits < 2:
        raise LeakageError("n_splits must be at least 2")
    if len(unique) < n_splits:
        raise LeakageError(
            f"GroupKFold needs at least {n_splits} groups; found {len(unique)}"
        )
    splitter = GroupKFold(n_splits=n_splits)
    return [
        (train, test)
        for train, test in splitter.split(np.zeros(len(group_array)), groups=group_array)
    ]


def fit_cell_preprocessor(
    expression: np.ndarray,
    train_cell_indices: Sequence[int],
    *,
    n_components: int,
    seed: int,
) -> Pipeline:
    """Fit scaler + PCA on training-fold cell lines only.

    `expression` has one row per unique cell line. Fitting on unique training
    cell lines avoids weighting a line by the number of compounds tested on it.
    """
    indices = np.asarray(sorted(set(int(index) for index in train_cell_indices)))
    if indices.size < 2:
        raise LeakageError("at least two training cell lines are required for PCA")
    components = min(int(n_components), indices.size - 1, expression.shape[1])
    if components < 1:
        raise LeakageError("PCA needs at least one component")
    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("pca", PCA(n_components=components, random_state=seed)),
        ]
    )
    pipeline.fit(expression[indices])
    return pipeline


def transform_cell_features(pipeline: Pipeline, expression: np.ndarray) -> np.ndarray:
    return np.asarray(pipeline.transform(expression), dtype=np.float32)
