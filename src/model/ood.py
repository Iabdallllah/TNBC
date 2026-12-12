"""Chemistry out-of-distribution checks using Morgan fingerprints."""

from __future__ import annotations

from typing import Iterable, Sequence

import numpy as np
from rdkit import Chem, DataStructs
from rdkit.Chem import rdFingerprintGenerator

_GENERATORS: dict[tuple[int, int], object] = {}


def morgan_fingerprint(smiles: str, *, radius: int, n_bits: int) -> np.ndarray | None:
    molecule = Chem.MolFromSmiles(smiles)
    if molecule is None:
        return None
    key = (radius, n_bits)
    generator = _GENERATORS.get(key)
    if generator is None:
        generator = rdFingerprintGenerator.GetMorganGenerator(radius=radius, fpSize=n_bits)
        _GENERATORS[key] = generator
    fingerprint = generator.GetFingerprint(molecule)
    array = np.zeros((n_bits,), dtype=np.uint8)
    DataStructs.ConvertToNumpyArray(fingerprint, array)
    return array


def fingerprint_map(
    smiles_values: Iterable[str],
    *,
    radius: int,
    n_bits: int,
) -> dict[str, np.ndarray]:
    result: dict[str, np.ndarray] = {}
    for smiles in sorted(set(smiles_values)):
        fingerprint = morgan_fingerprint(smiles, radius=radius, n_bits=n_bits)
        if fingerprint is not None:
            result[smiles] = fingerprint
    return result


def _tanimoto_binary(left: np.ndarray, right: np.ndarray) -> float:
    intersection = float(np.logical_and(left, right).sum())
    union = float(np.logical_or(left, right).sum())
    return intersection / union if union else 0.0


def max_tanimoto(
    query: np.ndarray,
    references: Sequence[np.ndarray],
) -> float:
    if not references:
        return 0.0
    return float(max(_tanimoto_binary(query, item) for item in references))


def is_ood(max_similarity: float, threshold: float) -> bool:
    return bool(max_similarity < threshold)
