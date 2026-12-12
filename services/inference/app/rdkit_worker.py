"""Isolated RDKit validation and fingerprint worker.

The parent process never parses user SMILES. It sends a JSON payload to a
fresh subprocess and enforces a hard timeout.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any, Sequence


def process_smiles(
    smiles: str,
    *,
    max_heavy_atoms: int,
    max_molecular_weight: float,
    reference_smiles: Sequence[str],
    ood_threshold: float,
    morgan_radius: int,
    morgan_n_bits: int,
) -> dict[str, Any]:
    from rdkit import Chem, DataStructs
    from rdkit.Chem import Descriptors, rdFingerprintGenerator

    molecule = Chem.MolFromSmiles(smiles)
    if molecule is None:
        return {"status": "invalid", "code": "INVALID_SMILES"}

    heavy_atoms = int(molecule.GetNumHeavyAtoms())
    if heavy_atoms > max_heavy_atoms:
        return {
            "status": "too_large",
            "code": "INPUT_TOO_LARGE",
            "reason": "heavy_atoms",
        }

    molecular_weight = float(Descriptors.MolWt(molecule))
    if molecular_weight > max_molecular_weight:
        return {
            "status": "too_large",
            "code": "INPUT_TOO_LARGE",
            "reason": "molecular_weight",
        }

    generator = rdFingerprintGenerator.GetMorganGenerator(
        radius=morgan_radius, fpSize=morgan_n_bits
    )
    fingerprint = generator.GetFingerprint(molecule)

    max_similarity = 0.0
    for reference in reference_smiles:
        reference_molecule = Chem.MolFromSmiles(reference)
        if reference_molecule is None:
            continue
        reference_fp = generator.GetFingerprint(reference_molecule)
        max_similarity = max(
            max_similarity,
            float(DataStructs.TanimotoSimilarity(fingerprint, reference_fp)),
        )

    bits = [int(bit) for bit in fingerprint.ToBitString()]
    return {
        "status": "ok",
        "fingerprint": bits,
        "max_tanimoto": round(max_similarity, 6),
        "ood_flag": bool(max_similarity < ood_threshold),
        "heavy_atoms": heavy_atoms,
        "molecular_weight": round(molecular_weight, 3),
    }


def run_rdkit_worker(
    *,
    smiles: str,
    reference_smiles: Sequence[str],
    max_heavy_atoms: int,
    max_molecular_weight: float,
    ood_threshold: float,
    morgan_radius: int,
    morgan_n_bits: int,
    timeout_seconds: float,
) -> dict[str, Any]:
    payload = {
        "smiles": smiles,
        "max_heavy_atoms": max_heavy_atoms,
        "max_molecular_weight": max_molecular_weight,
        "reference_smiles": list(reference_smiles),
        "ood_threshold": ood_threshold,
        "morgan_radius": morgan_radius,
        "morgan_n_bits": morgan_n_bits,
    }
    try:
        completed = subprocess.run(
            [sys.executable, str(Path(__file__).resolve())],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {"status": "timeout"}

    if completed.returncode != 0:
        return {"status": "worker_error"}
    try:
        result = json.loads(completed.stdout)
    except json.JSONDecodeError:
        return {"status": "worker_error"}
    if not isinstance(result, dict):
        return {"status": "worker_error"}
    return result


def main() -> int:
    try:
        payload = json.load(sys.stdin)
        result = process_smiles(
            payload["smiles"],
            max_heavy_atoms=int(payload["max_heavy_atoms"]),
            max_molecular_weight=float(payload["max_molecular_weight"]),
            reference_smiles=payload.get("reference_smiles", []),
            ood_threshold=float(payload["ood_threshold"]),
            morgan_radius=int(payload["morgan_radius"]),
            morgan_n_bits=int(payload["morgan_n_bits"]),
        )
    except Exception:
        result = {"status": "worker_error"}
    json.dump(result, sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
