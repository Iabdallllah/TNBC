"""Feature assembly for the Phase 3 AUC-ranking model."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Mapping, Sequence
import csv

import numpy as np
import pandas as pd

from src.data.pipeline import (
    EXPRESSION_METADATA_COLUMNS,
    load_model_index,
    normalize_name,
)
from src.model.ood import morgan_fingerprint


class FeatureError(RuntimeError):
    """Raised when the modelling matrix cannot be assembled safely."""


@dataclass(frozen=True)
class ExpressionPanel:
    model_ids: list[str]
    gene_names: list[str]
    matrix: np.ndarray
    missing_model_ids: list[str]


@dataclass(frozen=True)
class TrainingFrame:
    expression: ExpressionPanel
    cell_index: np.ndarray
    drug_features: np.ndarray
    y: np.ndarray
    groups: np.ndarray
    cell_line_ids: np.ndarray
    compound_ids: np.ndarray
    master_cpd_ids: np.ndarray
    smiles: np.ndarray
    drug_feature_names: list[str]

    @property
    def n_rows(self) -> int:
        return int(self.y.shape[0])

    @property
    def feature_names(self) -> list[str]:
        return [*self.expression.gene_names, *self.drug_feature_names]


def extract_expression_panel(
    expression_csv: Path,
    *,
    model_order: Sequence[str],
    selected_conditions: Mapping[str, set[str]],
) -> ExpressionPanel:
    """Read only the study panel's expression rows, using header names.

    Metadata columns are identified by name, never by fixed position. Genes with
    any missing/non-numeric value across the selected rows are dropped instead
    of being imputed.
    """
    wanted = list(model_order)
    wanted_set = set(wanted)
    collected: dict[str, np.ndarray] = {}
    gene_names: list[str] = []

    with expression_csv.open("r", encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.reader(handle)
        try:
            header = next(reader)
        except StopIteration as exc:
            raise FeatureError(f"empty expression matrix: {expression_csv}") from exc

        if "ModelID" not in header:
            raise FeatureError("expression matrix has no ModelID column")
        model_index = header.index("ModelID")
        condition_index = header.index("ModelConditionID") if "ModelConditionID" in header else None
        metadata_indices = {
            index for index, name in enumerate(header) if name in EXPRESSION_METADATA_COLUMNS
        }
        gene_indices = [index for index in range(len(header)) if index not in metadata_indices]
        gene_names = [header[index] for index in gene_indices]

        for row in reader:
            if model_index >= len(row):
                continue
            model_id = row[model_index]
            if model_id not in wanted_set or model_id in collected:
                continue
            condition = (
                row[condition_index]
                if condition_index is not None and condition_index < len(row)
                else ""
            )
            allowed = selected_conditions.get(model_id, set())
            if allowed and condition not in allowed:
                continue
            values: list[float] = []
            for index in gene_indices:
                text = row[index] if index < len(row) else ""
                try:
                    values.append(float(text))
                except (TypeError, ValueError):
                    values.append(float("nan"))
            collected[model_id] = np.asarray(values, dtype=np.float32)
            if len(collected) == len(wanted):
                break

    model_ids = [model_id for model_id in wanted if model_id in collected]
    missing = [model_id for model_id in wanted if model_id not in collected]
    if not model_ids:
        raise FeatureError("no study cell line was found in the expression matrix")

    matrix = np.vstack([collected[model_id] for model_id in model_ids]).astype(np.float32)
    valid_genes = ~np.isnan(matrix).any(axis=0)
    matrix = matrix[:, valid_genes]
    gene_names = [name for name, keep in zip(gene_names, valid_genes) if keep]
    return ExpressionPanel(
        model_ids=model_ids,
        gene_names=gene_names,
        matrix=matrix,
        missing_model_ids=missing,
    )


def extract_expression_rows_for_genes(
    expression_csv: Path,
    *,
    model_order: Sequence[str],
    selected_conditions: Mapping[str, set[str]],
    gene_names: Sequence[str],
) -> ExpressionPanel:
    """Extract panel rows using an existing gene mask from the trained bundle."""
    wanted = list(model_order)
    wanted_set = set(wanted)
    collected: dict[str, np.ndarray] = {}

    with expression_csv.open("r", encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.reader(handle)
        try:
            header = next(reader)
        except StopIteration as exc:
            raise FeatureError(f"empty expression matrix: {expression_csv}") from exc

        by_name = {name: index for index, name in enumerate(header)}
        if "ModelID" not in by_name:
            raise FeatureError("expression matrix has no ModelID column")
        missing = [name for name in gene_names if name not in by_name]
        if missing:
            raise FeatureError(
                f"expression matrix is missing {len(missing)} genes required by the frozen model bundle"
            )
        gene_indices = [by_name[name] for name in gene_names]
        model_index = by_name["ModelID"]
        condition_index = by_name.get("ModelConditionID")

        for row in reader:
            if model_index >= len(row):
                continue
            model_id = row[model_index]
            if model_id not in wanted_set or model_id in collected:
                continue
            condition = row[condition_index] if condition_index is not None and condition_index < len(row) else ""
            allowed = selected_conditions.get(model_id, set())
            if allowed and condition not in allowed:
                continue
            values = np.empty(len(gene_indices), dtype=np.float32)
            for position, index in enumerate(gene_indices):
                text = row[index] if index < len(row) else ""
                try:
                    values[position] = float(text)
                except (TypeError, ValueError):
                    values[position] = float("nan")
            collected[model_id] = values
            if len(collected) == len(wanted):
                break

    model_ids = [model_id for model_id in wanted if model_id in collected]
    missing_models = [model_id for model_id in wanted if model_id not in collected]
    if not model_ids:
        raise FeatureError("no requested cell line was found in the expression matrix")
    matrix = np.vstack([collected[model_id] for model_id in model_ids]).astype(np.float32)
    if np.isnan(matrix).any():
        bad = int(np.isnan(matrix).sum())
        raise FeatureError(
            f"panel expression contains {bad} missing values; no imputation rule is approved"
        )
    return ExpressionPanel(
        model_ids=model_ids,
        gene_names=list(gene_names),
        matrix=matrix,
        missing_model_ids=missing_models,
    )


def load_auc_frame(
    *,
    raw_root: Path,
    panel_model_to_cell_line: Mapping[str, str] | None = None,
) -> pd.DataFrame:
    """Median AUC per (compound, ModelID).

    With a panel mapping, only those ModelIDs are kept. Without it, every
    CTRPv2 cell line that resolves to a DepMap ModelID is kept. AUC stays on
    CTRPv2's native scale; IC50 is never joined into this frame.
    """
    _, model_index = load_model_index(raw_root / "Model.csv")

    auc = pd.read_csv(raw_root / "v21.data.auc_sensitivities.txt", sep="\t", dtype=str)
    compounds = pd.read_csv(
        raw_root / "v21.meta.per_compound.txt", sep="\t", dtype=str
    )
    cell_meta = pd.read_csv(
        raw_root / "v21.meta.per_cell_line.txt", sep="\t", dtype=str
    )

    required_auc = {"master_cpd_id", "master_ccl_id", "area_under_curve"}
    if not required_auc.issubset(auc.columns):
        raise FeatureError(f"AUC table is missing columns: {sorted(required_auc - set(auc.columns))}")
    required_cpd = {"master_cpd_id", "cpd_name", "cpd_smiles"}
    if not required_cpd.issubset(compounds.columns):
        raise FeatureError(
            f"compound metadata is missing columns: {sorted(required_cpd - set(compounds.columns))}"
        )
    required_ccl = {"master_ccl_id", "ccl_name"}
    if not required_ccl.issubset(cell_meta.columns):
        raise FeatureError(
            f"cell-line metadata is missing columns: {sorted(required_ccl - set(cell_meta.columns))}"
        )

    cell_meta = cell_meta.copy()
    cell_meta["ModelID"] = cell_meta["ccl_name"].map(
        lambda name: (model_index.get(normalize_name(name)) or {}).get("ModelID")
    )
    cell_meta = cell_meta.dropna(subset=["ModelID"])
    cell_meta["master_ccl_id"] = cell_meta["master_ccl_id"].astype(str)

    auc = auc.copy()
    auc["master_ccl_id"] = auc["master_ccl_id"].astype(str)
    auc["master_cpd_id"] = auc["master_cpd_id"].astype(str)
    auc["area_under_curve"] = pd.to_numeric(auc["area_under_curve"], errors="coerce")
    auc = auc.dropna(subset=["area_under_curve"])

    merged = auc.merge(
        cell_meta[["master_ccl_id", "ModelID"]],
        on="master_ccl_id",
        how="inner",
    ).merge(
        compounds[["master_cpd_id", "cpd_name", "cpd_smiles"]],
        on="master_cpd_id",
        how="inner",
    )
    if panel_model_to_cell_line is not None:
        merged = merged[merged["ModelID"].isin(panel_model_to_cell_line.keys())]
    merged = merged.dropna(subset=["cpd_smiles"])
    if panel_model_to_cell_line is None:
        merged["cell_line_id"] = merged["ModelID"]
    else:
        merged["cell_line_id"] = merged["ModelID"].map(panel_model_to_cell_line)

    grouped = (
        merged.groupby(
            ["master_cpd_id", "ModelID", "cpd_name", "cpd_smiles", "cell_line_id"],
            as_index=False,
            sort=True,
        )["area_under_curve"]
        .median()
        .rename(columns={"area_under_curve": "auc"})
    )
    if grouped.empty:
        raise FeatureError("no AUC rows matched the study panel")
    return grouped.sort_values(["ModelID", "master_cpd_id"]).reset_index(drop=True)


def build_training_frame(
    expression: ExpressionPanel,
    auc_frame: pd.DataFrame,
    *,
    morgan_radius: int,
    morgan_n_bits: int,
) -> TrainingFrame:
    cell_lookup = {model_id: index for index, model_id in enumerate(expression.model_ids)}
    fingerprint_cache: dict[str, np.ndarray | None] = {}

    cell_index: list[int] = []
    drug_rows: list[np.ndarray] = []
    y: list[float] = []
    groups: list[str] = []
    cell_line_ids: list[str] = []
    compound_ids: list[str] = []
    master_cpd_ids: list[str] = []
    smiles_values: list[str] = []

    for row in auc_frame.itertuples(index=False):
        index = cell_lookup.get(row.ModelID)
        if index is None:
            continue
        smiles = str(row.cpd_smiles)
        if smiles not in fingerprint_cache:
            fingerprint_cache[smiles] = morgan_fingerprint(
                smiles, radius=morgan_radius, n_bits=morgan_n_bits
            )
        fingerprint = fingerprint_cache[smiles]
        if fingerprint is None:
            continue
        cell_index.append(index)
        drug_rows.append(fingerprint)
        y.append(float(row.auc))
        groups.append(str(row.ModelID))
        cell_line_ids.append(str(row.cell_line_id))
        compound_ids.append(str(row.cpd_name))
        master_cpd_ids.append(str(row.master_cpd_id))
        smiles_values.append(smiles)

    if not y:
        raise FeatureError("no training rows with both AUC and a valid SMILES")

    order = sorted(
        range(len(y)),
        key=lambda index: (groups[index], master_cpd_ids[index]),
    )
    return TrainingFrame(
        expression=expression,
        cell_index=np.asarray([cell_index[i] for i in order], dtype=np.int32),
        drug_features=np.vstack([drug_rows[i] for i in order]).astype(np.uint8),
        y=np.asarray([y[i] for i in order], dtype=np.float64),
        groups=np.asarray([groups[i] for i in order]),
        cell_line_ids=np.asarray([cell_line_ids[i] for i in order]),
        compound_ids=np.asarray([compound_ids[i] for i in order]),
        master_cpd_ids=np.asarray([master_cpd_ids[i] for i in order]),
        smiles=np.asarray([smiles_values[i] for i in order]),
        drug_feature_names=[f"morgan_bit_{index}" for index in range(morgan_n_bits)],
    )
