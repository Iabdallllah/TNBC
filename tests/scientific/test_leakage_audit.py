from __future__ import annotations

import numpy as np
import pytest

from src.model.guards import (
    LeakageError,
    assert_no_label_derived_features,
    fit_cell_preprocessor,
    group_kfold_indices,
)


def test_group_kfold_modelid_disjointness() -> None:
    groups = np.array(["A", "A", "B", "B", "C", "C", "D", "D", "E", "E", "F", "F"])
    folds = group_kfold_indices(groups, n_splits=3)
    assert len(folds) == 3
    for train, test in folds:
        assert set(groups[train]).isdisjoint(set(groups[test]))
        assert len(test) > 0
        assert len(train) > 0


def test_group_kfold_rejects_too_many_splits() -> None:
    with pytest.raises(LeakageError):
        group_kfold_indices(["A", "A", "B", "B"], n_splits=3)


def test_pca_and_scaler_fit_on_training_fold_only() -> None:
    expression = np.array(
        [
            [0.0, 0.0, 0.0],
            [10.0, 10.0, 10.0],
            [1.0, 1.0, 1.0],
            [100.0, 100.0, 100.0],
            [2.0, 2.0, 2.0],
            [20.0, 20.0, 20.0],
        ]
    )
    train_cell_indices = [0, 2, 4]
    pipeline = fit_cell_preprocessor(
        expression,
        train_cell_indices,
        n_components=2,
        seed=42,
    )
    scaler = pipeline.named_steps["scaler"]
    assert np.allclose(scaler.mean_, expression[train_cell_indices].mean(axis=0))
    assert not np.allclose(scaler.mean_, expression.mean(axis=0))
    assert pipeline.named_steps["pca"].n_components_ == 2
    transformed = pipeline.transform(expression[[1, 3, 5]])
    assert transformed.shape == (3, 2)


@pytest.mark.parametrize(
    "bad",
    ["auc_norm", "ic50_uM", "pIC50", "viability_pct", "DRI", "SI_value"],
)
def test_label_derived_features_raise(bad: str) -> None:
    assert_no_label_derived_features(["gene_1", "drug_mw", "morgan_bit_1"])
    with pytest.raises(LeakageError):
        assert_no_label_derived_features(["gene_1", bad])


def test_raw_gene_symbol_si_is_allowed_via_allowlist() -> None:
    with pytest.raises(LeakageError):
        assert_no_label_derived_features(["SI"])
    assert_no_label_derived_features(["SI"], allowed_names=["SI"])
    with pytest.raises(LeakageError):
        assert_no_label_derived_features(["SI_normalized"], allowed_names=["SI"])
