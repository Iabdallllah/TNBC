"""Environment-driven inference settings. BLIND_MODE defaults to ON."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import os

APP_DIR = Path(__file__).resolve().parent


def _default_schema_path() -> Path:
    for parent in APP_DIR.parents:
        candidate = parent / "src" / "schemas" / "inference_response.schema.json"
        if candidate.exists():
            return candidate
    return Path("/app/schemas/inference_response.schema.json")


def _env_path(name: str, default: Path | None = None) -> Path | None:
    value = os.getenv(name)
    return Path(value) if value else default


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


def _env_list(name: str, default: tuple[str, ...]) -> tuple[str, ...]:
    value = os.getenv(name)
    if not value:
        return default
    return tuple(item.strip() for item in value.split(",") if item.strip())


@dataclass(frozen=True)
class Settings:
    blind_mode: str = "ON"
    model_path: Path | None = None
    model_bundle_path: Path | None = None
    inference_assets_path: Path | None = None
    model_version: str = "v1.0-paper"
    allowed_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    )
    rate_limit_per_minute: int = 20
    rdkit_timeout_seconds: float = 3.0
    request_timeout_seconds: float = 5.0
    max_smiles_length: int = 500
    max_heavy_atoms: int = 100
    max_molecular_weight: float = 1500.0
    ood_tanimoto_threshold: float = 0.4
    max_request_body_bytes: int = 8192
    morgan_radius: int = 2
    morgan_n_bits: int = 256
    reference_compounds_path: Path = APP_DIR / "reference_compounds.json"
    cell_lines_path: Path = APP_DIR / "cell_lines.json"
    inference_response_schema_path: Path = _default_schema_path()
    log_level: str = "INFO"

    @property
    def is_blind(self) -> bool:
        return self.blind_mode == "ON"

    @classmethod
    def from_env(cls) -> "Settings":
        raw_blind = os.getenv("BLIND_MODE", "ON").strip().upper()
        blind = raw_blind if raw_blind in {"ON", "OFF"} else "ON"
        return cls(
            blind_mode=blind,
            model_path=_env_path("MODEL_PATH"),
            model_bundle_path=_env_path("MODEL_BUNDLE_PATH"),
            inference_assets_path=_env_path("INFERENCE_ASSETS_PATH"),
            model_version=os.getenv("MODEL_VERSION", "v1.0-paper"),
            allowed_origins=_env_list(
                "ALLOWED_ORIGINS",
                ("http://localhost:5173", "http://127.0.0.1:5173"),
            ),
            rate_limit_per_minute=_env_int("RATE_LIMIT_PER_MINUTE", 20),
            rdkit_timeout_seconds=_env_float("RDKIT_TIMEOUT_SECONDS", 3.0),
            request_timeout_seconds=_env_float("REQUEST_TIMEOUT_SECONDS", 5.0),
            max_smiles_length=_env_int("MAX_SMILES_LENGTH", 500),
            max_heavy_atoms=_env_int("MAX_HEAVY_ATOMS", 100),
            max_molecular_weight=_env_float("MAX_MOLECULAR_WEIGHT", 1500.0),
            ood_tanimoto_threshold=_env_float("OOD_TANIMOTO_THRESHOLD", 0.4),
            max_request_body_bytes=_env_int("MAX_REQUEST_BODY_BYTES", 8192),
            morgan_radius=_env_int("MORGAN_RADIUS", 2),
            morgan_n_bits=_env_int("MORGAN_N_BITS", 256),
            reference_compounds_path=_env_path(
                "REFERENCE_COMPOUNDS_PATH", APP_DIR / "reference_compounds.json"
            )
            or (APP_DIR / "reference_compounds.json"),
            cell_lines_path=_env_path("CELL_LINES_PATH", APP_DIR / "cell_lines.json")
            or (APP_DIR / "cell_lines.json"),
            inference_response_schema_path=_env_path(
                "INFERENCE_RESPONSE_SCHEMA_PATH",
                _default_schema_path(),
            )
            or _default_schema_path(),
            log_level=os.getenv("LOG_LEVEL", "INFO"),
        )
