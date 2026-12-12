"""Commit-reveal hashing and verification for sealed predictions."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
import hashlib
import hmac
import json

from src.domain.canonical import canonical_json


class CommitmentError(ValueError):
    """Raised for malformed commitment inputs."""


@dataclass
class CommitmentCheck:
    ok: bool
    categories: list[str] = field(default_factory=list)
    predictions_sha256: str | None = None
    weights_sha256: str | None = None


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_nonce(path: Path) -> bytes:
    if not path.exists():
        raise CommitmentError("nonce file is missing")
    text = path.read_text(encoding="utf-8").strip()
    if len(text) != 64:
        raise CommitmentError("nonce must be 64 hex characters (256 bits)")
    try:
        return bytes.fromhex(text)
    except ValueError as exc:
        raise CommitmentError("nonce is not valid hexadecimal") from exc


def load_predictions(path: Path) -> Any:
    if not path.exists():
        raise CommitmentError("predictions file is missing")
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def predictions_sha256(nonce: bytes, payload: Any) -> str:
    canonical = canonical_json(payload).encode("utf-8")
    return hashlib.sha256(nonce + canonical).hexdigest()


def row_commitment(row: dict[str, Any]) -> str:
    payload = {key: value for key, value in row.items() if key != "commitment_sha256"}
    return hashlib.sha256(canonical_json(payload).encode("utf-8")).hexdigest()


def verify_commitment(
    *,
    manifest_path: Path,
    unblinded_dir: Path,
    weights_path: Path,
) -> CommitmentCheck:
    categories: list[str] = []
    if not manifest_path.exists():
        return CommitmentCheck(ok=False, categories=["manifest_missing"])
    with manifest_path.open("r", encoding="utf-8") as handle:
        manifest = json.load(handle)

    try:
        nonce = read_nonce(unblinded_dir / "nonce.txt")
    except CommitmentError:
        categories.append("nonce_invalid_or_missing")
        nonce = None
    try:
        payload = load_predictions(unblinded_dir / "predictions.json")
    except (CommitmentError, json.JSONDecodeError):
        categories.append("predictions_invalid_or_missing")
        payload = None

    computed_predictions = None
    if nonce is not None and payload is not None:
        computed_predictions = predictions_sha256(nonce, payload)
        expected = str(manifest.get("predictions_sha256", ""))
        if not hmac.compare_digest(computed_predictions, expected):
            categories.append("predictions_hash_mismatch")

    computed_weights = None
    if weights_path.exists():
        computed_weights = sha256_file(weights_path)
        expected_weights = str(manifest.get("weights_sha256", ""))
        if not hmac.compare_digest(computed_weights, expected_weights):
            categories.append("weights_hash_mismatch")
    else:
        categories.append("weights_missing")

    return CommitmentCheck(
        ok=not categories,
        categories=categories,
        predictions_sha256=computed_predictions,
        weights_sha256=computed_weights,
    )
