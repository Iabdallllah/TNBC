"""Phase 3 zero-leakage AUC ranking and evaluation orchestration."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import catboost
import joblib
import numpy as np
import pandas as pd
import rdkit
import scipy
import sklearn
import yaml
from catboost import CatBoostRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from src.data.pipeline import (
    HIDDEN_CELL,
    assert_no_sealed_numeric_values,
    load_default_rna_profiles,
    load_model_index,
    normalize_name,
    write_json,
)
from src.model.features import (
    TrainingFrame,
    build_training_frame,
    extract_expression_panel,
    load_auc_frame,
)
from src.model.guards import (
    assert_no_label_derived_features,
    fit_cell_preprocessor,
    group_kfold_indices,
    transform_cell_features,
)
from src.model.metrics import (
    conformal_intervals,
    empirical_coverage,
    evaluate_predictions,
    permutation_test,
)
from src.model.ood import fingerprint_map, is_ood, max_tanimoto


class ModelPipelineError(RuntimeError):
    """Raised when the Phase 3 pipeline cannot proceed safely."""


def _load_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        loaded = yaml.safe_load(handle)
    if not isinstance(loaded, dict):
        raise ModelPipelineError(f"{path} must contain a YAML mapping")
    return loaded


def _panel_mapping(
    study_config: dict[str, Any],
    model_index: dict[str, dict[str, str]],
) -> dict[str, str]:
    panel: dict[str, str] = {}
    for entry in study_config["cell_lines"]:
        row = model_index.get(normalize_name(entry["name"]))
        if row is not None:
            panel[row["ModelID"]] = entry["cell_line_id"]
    if len(panel) < 2:
        raise ModelPipelineError("the study panel must resolve at least two DepMap ModelIDs")
    return panel


def _make_catboost(rules: dict[str, Any], seed: int) -> CatBoostRegressor:
    return CatBoostRegressor(
        iterations=int(rules["catboost_iterations"]),
        depth=int(rules["catboost_depth"]),
        learning_rate=float(rules["catboost_learning_rate"]),
        random_seed=seed,
        loss_function="RMSE",
        verbose=False,
        allow_writing_files=False,
        thread_count=1,
    )


def _make_baselines(seed: int) -> dict[str, Any]:
    return {
        "ridge": Pipeline(
            [
                ("scaler", StandardScaler()),
                ("ridge", RidgeCV(alphas=(0.1, 1.0, 10.0, 100.0, 1000.0, 10000.0))),
            ]
        ),
        "random_forest": RandomForestRegressor(
            n_estimators=100,
            random_state=seed,
            n_jobs=1,
        ),
        "dummy_median": DummyRegressor(strategy="median"),
    }


def _fold_ood(
    frame: TrainingFrame,
    train_idx: np.ndarray,
    test_idx: np.ndarray,
    fingerprints: dict[str, np.ndarray],
    threshold: float,
) -> tuple[np.ndarray, np.ndarray]:
    train_smiles = sorted(set(frame.smiles[train_idx].tolist()))
    references = [fingerprints[smiles] for smiles in train_smiles if smiles in fingerprints]
    flags = np.zeros(len(test_idx), dtype=bool)
    similarities = np.full(len(test_idx), np.nan, dtype=float)
    for position, row_index in enumerate(test_idx):
        query = fingerprints.get(str(frame.smiles[row_index]))
        if query is None:
            similarities[position] = 0.0
            flags[position] = True
            continue
        similarity = max_tanimoto(query, references)
        similarities[position] = similarity
        flags[position] = is_ood(similarity, threshold)
    return flags, similarities


def run_model_evaluation(
    *,
    root: Path,
    raw_root: Path,
    config_dir: Path,
    public_dir: Path,
    app_data_dir: Path,
    private_dir: Path,
) -> dict[str, Any]:
    rules = _load_yaml(config_dir / "model_rules.yaml")
    site = _load_yaml(config_dir / "site.yaml")
    study = _load_yaml(config_dir / "study.yaml")

    seed = int(rules["random_seed"])
    morgan_radius = int(rules["morgan_radius"])
    morgan_n_bits = int(rules["morgan_n_bits"])
    ood_threshold = float(rules["ood_tanimoto_threshold"])
    alpha = float(rules["conformal_alpha"])

    _, model_index = load_model_index(raw_root / "Model.csv")
    panel = _panel_mapping(study, model_index)
    auc_frame_all = load_auc_frame(raw_root=raw_root, panel_model_to_cell_line=None)
    training_model_ids = sorted(set(auc_frame_all["ModelID"].tolist()))
    profiles = load_default_rna_profiles(
        raw_root / "OmicsProfiles.csv", set(training_model_ids)
    )
    selected_conditions = {
        model_id: ({profile["ModelConditionID"]} if profile.get("ModelConditionID") else set())
        for model_id, profile in profiles.items()
    }

    expression = extract_expression_panel(
        raw_root / "OmicsExpressionTPMLogp1HumanAllGenes.csv",
        model_order=training_model_ids,
        selected_conditions=selected_conditions,
    )
    frame = build_training_frame(
        expression,
        auc_frame_all,
        morgan_radius=morgan_radius,
        morgan_n_bits=morgan_n_bits,
    )
    assert_no_label_derived_features(frame.feature_names, allowed_names=frame.expression.gene_names)

    n_groups = len(set(frame.groups.tolist()))
    panel_model_ids = set(panel.keys())
    panel_mask = np.isin(frame.groups, list(panel_model_ids))
    if not panel_mask.any():
        raise ModelPipelineError("no study-panel rows remain in the CTRPv2 training frame")
    panel_cell_lines_present = sorted(set(frame.cell_line_ids[panel_mask].tolist()))
    excluded_cell_lines = study.get("ctrpv2_cv_exclusions", [])

    n_splits = min(int(rules["group_kfold_splits"]), n_groups)
    splits = group_kfold_indices(frame.groups, n_splits)

    model_names = ["catboost", "ridge", "random_forest", "dummy_median"]
    oof = {
        name: np.full(frame.n_rows, np.nan, dtype=float) for name in model_names
    }
    ood_flags = np.zeros(frame.n_rows, dtype=bool)
    max_similarities = np.full(frame.n_rows, np.nan, dtype=float)
    fingerprints = fingerprint_map(
        frame.smiles.tolist(),
        radius=morgan_radius,
        n_bits=morgan_n_bits,
    )
    folds: list[dict[str, Any]] = []
    pca_components_used: list[int] = []

    for fold_number, (train_idx, test_idx) in enumerate(splits, start=1):
        train_cell_indices = np.unique(frame.cell_index[train_idx])
        cell_pipeline = fit_cell_preprocessor(
            frame.expression.matrix,
            train_cell_indices,
            n_components=int(rules["pca_components"]),
            seed=seed,
        )
        pca_components_used.append(int(cell_pipeline.named_steps["pca"].n_components_))
        cell_features = transform_cell_features(cell_pipeline, frame.expression.matrix)

        X_train = np.hstack(
            [
                cell_features[frame.cell_index[train_idx]],
                frame.drug_features[train_idx].astype(np.float32),
            ]
        )
        X_test = np.hstack(
            [
                cell_features[frame.cell_index[test_idx]],
                frame.drug_features[test_idx].astype(np.float32),
            ]
        )
        y_train = frame.y[train_idx]

        catboost_model = _make_catboost(rules, seed)
        catboost_model.fit(X_train, y_train)
        oof["catboost"][test_idx] = catboost_model.predict(X_test)

        for name, estimator in _make_baselines(seed).items():
            estimator.fit(X_train, y_train)
            oof[name][test_idx] = estimator.predict(X_test)

        panel_test_idx = test_idx[
            np.isin(frame.groups[test_idx], list(panel_model_ids))
        ]
        if len(panel_test_idx):
            flags, similarities = _fold_ood(
                frame,
                train_idx,
                panel_test_idx,
                fingerprints,
                ood_threshold,
            )
            ood_flags[panel_test_idx] = flags
            max_similarities[panel_test_idx] = similarities
        folds.append(
            {
                "fold": fold_number,
                "train_rows": int(len(train_idx)),
                "test_rows": int(len(test_idx)),
                "test_groups": int(len(set(frame.groups[test_idx].tolist()))),
                "test_study_panel_cell_lines": sorted(
                    set(frame.cell_line_ids[panel_test_idx].tolist())
                ),
                "pca_components": int(cell_pipeline.named_steps["pca"].n_components_),
            }
        )

    for name, values in oof.items():
        if np.isnan(values).any():
            raise ModelPipelineError(f"fold predictions incomplete for {name}")

    metrics_overall = {
        name: evaluate_predictions(frame.y, oof[name]) for name in model_names
    }
    metrics_study_panel = {
        name: evaluate_predictions(frame.y[panel_mask], oof[name][panel_mask])
        for name in model_names
    }
    residuals = np.abs(frame.y - oof["catboost"])
    low, high, half_width = conformal_intervals(
        oof["catboost"],
        residuals,
        alpha=alpha,
    )
    coverage_overall = empirical_coverage(frame.y, low, high)
    coverage_study_panel = empirical_coverage(
        frame.y[panel_mask],
        low[panel_mask],
        high[panel_mask],
    )
    permutation_overall = permutation_test(
        frame.y,
        oof["catboost"],
        n_permutations=int(rules["n_permutations"]),
        seed=seed,
    )
    permutation_study_panel = permutation_test(
        frame.y[panel_mask],
        oof["catboost"][panel_mask],
        n_permutations=int(rules["n_permutations"]),
        seed=seed,
    )

    # Final model is fitted on all panel data only after OOF evaluation. Its
    # artefacts stay under gitignored private_sealed/.
    final_cell_indices = np.arange(len(expression.model_ids))
    final_pipeline = fit_cell_preprocessor(
        expression.matrix,
        final_cell_indices,
        n_components=int(rules["pca_components"]),
        seed=seed,
    )
    final_cell_features = transform_cell_features(final_pipeline, expression.matrix)
    X_full = np.hstack(
        [
            final_cell_features[frame.cell_index],
            frame.drug_features.astype(np.float32),
        ]
    )
    final_model = _make_catboost(rules, seed)
    final_model.fit(X_full, frame.y)

    private_dir.mkdir(parents=True, exist_ok=True)
    final_model.save_model(str(private_dir / "model.cbm"))
    joblib.dump(
        {
            "cell_preprocessor": final_pipeline,
            "cell_model_ids": expression.model_ids,
            "drug_feature_names": frame.drug_feature_names,
            "model_version": "v1.0-paper",
            "blind_mode": "ON",
        },
        private_dir / "model_bundle.joblib",
    )
    write_json(
        private_dir / "model_metadata.json",
        {
            "model_version": "v1.0-paper",
            "blind_mode": "ON",
            "seed": seed,
            "n_rows": frame.n_rows,
            "n_groups": n_groups,
            "cell_model_ids": expression.model_ids,
            "pca_components": int(final_pipeline.named_steps["pca"].n_components_),
            "morgan_radius": morgan_radius,
            "morgan_n_bits": morgan_n_bits,
            "notes": "Private model metadata. Never commit.",
        },
    )

    payload: dict[str, Any] = {
        "schema_version": "1.0",
        "blind_mode": "ON",
        "hidden_cell": HIDDEN_CELL,
        "model_version": "v1.0-paper",
        "generated_at_utc": "TBD",
        "git_commit": site.get("provenance", {}).get("git_commit", "TBD"),
        "git_tag": site.get("provenance", {}).get("git_tag", "TBD"),
        "dataset": {
            "n_rows": frame.n_rows,
            "n_ctrpv2_groups": n_groups,
            "n_expression_cell_lines": len(expression.model_ids),
            "n_study_panel_cell_lines_configured": len(panel),
            "n_study_panel_cell_lines_in_auc": int(
                len(set(frame.groups[panel_mask].tolist()))
            ),
            "n_compounds": int(len(set(frame.master_cpd_ids.tolist()))),
            "metric": "AUC",
            "auc_scale": "ctrpv2_native",
            "auc_normalized": False,
            "ic50_merged": False,
            "excluded_cell_lines": excluded_cell_lines,
        },
        "cv": {
            "strategy": "GroupKFold",
            "group_key": "ModelID",
            "n_splits": len(splits),
            "folds": folds,
        },
        "preprocessing": {
            "cell": "StandardScaler->PCA",
            "drug": "Morgan fingerprint passthrough",
            "fit_scope": "training_fold_unique_cell_lines_only",
            "pca_components_per_fold": pca_components_used,
        },
        "pan_ctrpv2": {
            "scope": "all_ctrpv2_model_ids_with_expression",
            "metrics": metrics_overall,
            "conformal": {
                "method": "out_of_fold_split_conformal",
                "alpha": alpha,
                "n": frame.n_rows,
                "half_width": half_width,
                "empirical_coverage": coverage_overall,
                "mean_interval_width": float(2 * half_width),
            },
            "permutation": permutation_overall,
        },
        "study_panel": {
            "scope": "study_panel_cancer_cell_lines_with_ctrpv2_auc",
            "cell_line_ids": panel_cell_lines_present,
            "n_rows": int(panel_mask.sum()),
            "metrics": metrics_study_panel,
            "conformal": {
                "method": "out_of_fold_split_conformal",
                "alpha": alpha,
                "n": int(panel_mask.sum()),
                "half_width": half_width,
                "empirical_coverage": coverage_study_panel,
                "mean_interval_width": float(2 * half_width),
            },
            "permutation": permutation_study_panel,
        },
        "baseline_comparison": {
            "pan_ctrpv2": [
                {"model": name, **metrics_overall[name]}
                for name in ["catboost", "ridge", "random_forest", "dummy_median"]
            ],
            "study_panel": [
                {"model": name, **metrics_study_panel[name]}
                for name in ["catboost", "ridge", "random_forest", "dummy_median"]
            ],
        },
        "ood": {
            "scope": "study_panel_only",
            "threshold": ood_threshold,
            "flagged": int(ood_flags[panel_mask].sum()),
            "total": int(panel_mask.sum()),
            "fraction": float(ood_flags[panel_mask].mean()),
        },
        "model_card": {
            "target": "AUC",
            "auc_scale": "ctrpv2_native",
            "seed": seed,
            "catboost_params": {
                "iterations": int(rules["catboost_iterations"]),
                "depth": int(rules["catboost_depth"]),
                "learning_rate": float(rules["catboost_learning_rate"]),
                "loss_function": "RMSE",
                "thread_count": 1,
            },
            "cell_genes_used": int(expression.matrix.shape[1]),
            "n_ctrpv2_model_ids": n_groups,
            "n_study_panel_cell_lines": len(panel_cell_lines_present),
            "pca_components_final": int(
                final_pipeline.named_steps["pca"].n_components_
            ),
            "drug_feature_bits": morgan_n_bits,
            "morgan_radius": morgan_radius,
            "libraries": {
                "catboost": catboost.__version__,
                "scikit_learn": sklearn.__version__,
                "rdkit": rdkit.__version__,
                "numpy": np.__version__,
                "pandas": pd.__version__,
                "scipy": scipy.__version__,
            },
        },
        "notes": [
            "AUC is kept on CTRPv2's native continuous scale; it is not normalized to [0, 1].",
            "IC50 is not merged into this evaluation; it is a separate wet-lab calibration path.",
            "Training uses all CTRPv2 ModelIDs with valid DepMap expression; study-panel metrics are a stratified subset of the same out-of-fold predictions.",
            "MCF10A is out-of-panel and non-tumorigenic; it is excluded from CTRPv2 ground-truth CV and retained for exploratory inference and wet-lab SI control.",
            "The permutation test shuffles labels against fixed out-of-fold predictions without retraining.",
            "Only aggregate metrics are public; model weights and row-level predictions stay private.",
        ],
    }
    assert_no_sealed_numeric_values(payload)
    write_json(public_dir / "model_evaluation.json", payload)
    write_json(app_data_dir / "model_evaluation.json", payload)

    return {
        "n_rows": frame.n_rows,
        "n_groups": n_groups,
        "n_study_panel_rows": int(panel_mask.sum()),
        "n_compounds": payload["dataset"]["n_compounds"],
        "pan_catboost_spearman": metrics_overall["catboost"]["spearman"],
        "pan_catboost_ndcg": metrics_overall["catboost"]["ndcg"],
        "pan_catboost_r2": metrics_overall["catboost"]["r2"],
        "panel_catboost_spearman": metrics_study_panel["catboost"]["spearman"],
        "panel_catboost_ndcg": metrics_study_panel["catboost"]["ndcg"],
        "panel_catboost_r2": metrics_study_panel["catboost"]["r2"],
        "pan_conformal_coverage": coverage_overall,
        "panel_conformal_coverage": coverage_study_panel,
        "ood_flagged": int(ood_flags[panel_mask].sum()),
        "pan_permutation_p_value": permutation_overall["p_value"],
        "pan_permutation_passes": permutation_overall["passes"],
        "panel_permutation_p_value": permutation_study_panel["p_value"],
        "panel_permutation_passes": permutation_study_panel["passes"],
    }
