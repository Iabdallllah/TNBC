"""Adversarial blind-mode scanning for public artefacts."""

from __future__ import annotations

from pathlib import Path
from typing import Iterable, Sequence
import json
import re

FORBIDDEN_SUFFIXES = {".cbm", ".joblib"}
FORBIDDEN_PATH_PREFIXES = ("private_sealed/", "data/unblinded/")
SECRET_PATTERNS = {
    "deploy_token": re.compile(r"DEPLOY_TOKEN\s*[:=]\s*['\"]?[A-Za-z0-9_\-]{8,}"),
    "hf_token": re.compile(r"HF_TOKEN\s*[:=]\s*['\"]?[A-Za-z0-9_\-]{8,}"),
    # Split so this module's own source does not match the pattern.
    "private_key": re.compile(
        "-----BEGIN " + "(?:RSA |EC |OPENSSH )?" + "PRIVATE KEY-----"
    ),
}
CANARY_KEYS = ("prediction_value", "uncertainty_low", "uncertainty_high")


class AuditError(RuntimeError):
    """Raised when the audit itself cannot read an input."""


def _format_six(value: float) -> str:
    return f"{value:.6f}"


def load_canaries(private_dir: Path) -> dict[str, str]:
    """Return category -> literal canary. Values are never printed by callers."""
    canaries: dict[str, str] = {}
    nonce_path = private_dir / "nonce.txt"
    if nonce_path.exists():
        nonce = nonce_path.read_text(encoding="utf-8").strip()
        if nonce:
            canaries["nonce"] = nonce

    predictions_path = private_dir / "predictions.json"
    if predictions_path.exists():
        try:
            payload = json.loads(predictions_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            payload = []
        rows = payload if isinstance(payload, list) else payload.get("predictions", [])
        for row in rows:
            if not isinstance(row, dict):
                continue
            for key in CANARY_KEYS:
                value = row.get(key)
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    if abs(float(value)) > 1e-12:
                        canaries[f"{key}:{row.get('prediction_id', 'unknown')}"] = _format_six(
                            float(value)
                        )
    return canaries


def _scan_text(text: str, canaries: dict[str, str]) -> list[str]:
    findings: list[str] = []
    for category, pattern in SECRET_PATTERNS.items():
        if pattern.search(text):
            findings.append(f"secret_pattern:{category}")
    for category, literal in canaries.items():
        if literal and literal in text:
            findings.append(f"canary:{category}")
    return findings


def audit_public_tree(
    *,
    public_dirs: Sequence[Path],
    private_dir: Path,
    tracked_files: Sequence[str] = (),
    extra_files: Sequence[Path] = (),
    allow_unblinded: bool = False,
) -> list[str]:
    findings: list[str] = []

    files: list[Path] = []
    for name in tracked_files:
        path = Path(name)
        is_unblinded = name.startswith("data/unblinded/")
        if is_unblinded and allow_unblinded:
            # The reveal directory is expected to hold predictions and the nonce.
            continue
        if (
            name.startswith(FORBIDDEN_PATH_PREFIXES)
            or path.suffix.lower() in FORBIDDEN_SUFFIXES
            or path.name.lower().startswith("nonce")
        ):
            findings.append(f"forbidden_tracked_path:{name}")
            continue
        if path.exists():
            files.append(path)

    canaries = load_canaries(private_dir)
    for directory in public_dirs:
        if directory.exists():
            files.extend(sorted(path for path in directory.rglob("*") if path.is_file()))
    files.extend(path for path in extra_files if path.exists())

    for path in sorted(set(files)):
        if path.suffix.lower() in FORBIDDEN_SUFFIXES:
            findings.append(f"forbidden_public_suffix:{path}")
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for finding in _scan_text(text, canaries):
            findings.append(f"{finding}:{path}")

    return sorted(set(findings))
