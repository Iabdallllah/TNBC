"""Draft 2020-12 JSON Schema validation and prediction-key checks."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Iterable, Sequence

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError

SCHEMA_DIR = Path(__file__).resolve().parents[1] / "schemas"
HIDDEN_CELL = "[HIDDEN — BLIND_MODE=ON]"


class SchemaValidationError(ValueError):
    """Raised when a document violates its contract or a semantic invariant."""


def schema_path(name: str) -> Path:
    if name.endswith(".json"):
        return SCHEMA_DIR / name
    return SCHEMA_DIR / f"{name}.schema.json"


def load_schema(name: str) -> dict[str, Any]:
    import json

    path = schema_path(name)
    if not path.exists():
        raise SchemaValidationError(f"unknown schema: {name!r} ({path})")
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def validator_for(name: str) -> Draft202012Validator:
    schema = load_schema(name)
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def _format_error(error: ValidationError) -> str:
    path = "$"
    for part in error.absolute_path:
        path += f"[{part}]" if isinstance(part, int) else f".{part}"
    return f"{path}: {error.message}"


def validate_document(name: str, document: Any) -> None:
    errors = sorted(
        validator_for(name).iter_errors(document),
        key=lambda error: list(error.absolute_path),
    )
    if errors:
        details = "; ".join(_format_error(error) for error in errors[:5])
        raise SchemaValidationError(f"{name} validation failed: {details}")


def prediction_key(prediction: dict[str, Any]) -> tuple[str, str, str, str, str]:
    return (
        str(prediction["entity_id"]),
        str(prediction["cell_line_id"]),
        str(prediction["protocol_id"]),
        str(prediction["model_version"]),
        str(prediction["feature_snapshot_hash"]),
    )


def assert_unique_prediction_keys(predictions: Iterable[dict[str, Any]]) -> None:
    seen: set[tuple[str, str, str, str, str]] = set()
    for prediction in predictions:
        key = prediction_key(prediction)
        if key in seen:
            raise SchemaValidationError(f"duplicate canonical prediction key: {key}")
        seen.add(key)


def validate_predictions(predictions: Sequence[dict[str, Any]]) -> None:
    for prediction in predictions:
        validate_document("prediction", prediction)
        if prediction["metric"] == "AUC" and isinstance(prediction["prediction_value"], (int, float)):
            if not 0.0 <= float(prediction["prediction_value"]) <= 1.0:
                raise SchemaValidationError("AUC prediction must be in [0, 1]")
        if prediction["metric"] == "IC50" and isinstance(prediction["prediction_value"], (int, float)):
            if float(prediction["prediction_value"]) <= 0:
                raise SchemaValidationError("IC50 prediction must be positive")
        low = prediction.get("uncertainty_low")
        high = prediction.get("uncertainty_high")
        if low is not None and high is not None and float(low) > float(high):
            raise SchemaValidationError("uncertainty_low must be <= uncertainty_high")
    assert_unique_prediction_keys(predictions)


def validate_wetlab_measurement_rows(rows: Sequence[dict[str, Any]]) -> None:
    for row in rows:
        validate_document("wetlab_measurement", row)


def validate_wetlab_summary_rows(rows: Sequence[dict[str, Any]]) -> None:
    seen: set[str] = set()
    for row in rows:
        validate_document("wetlab_summary", row)
        assay_id = str(row["assay_id"])
        if assay_id in seen:
            raise SchemaValidationError(f"duplicate assay_id: {assay_id}")
        seen.add(assay_id)

        mean = float(row["viability_mean"])
        sd = float(row["viability_sd"])
        cv = float(row["cv_pct"])
        if mean == 0:
            if sd != 0:
                raise SchemaValidationError(f"{assay_id}: sd must be 0 when mean is 0")
        else:
            expected_cv = abs(sd / mean) * 100.0
            if abs(expected_cv - cv) > 1e-5:
                raise SchemaValidationError(
                    f"{assay_id}: cv_pct {cv} does not match sd/mean ({expected_cv})"
                )

        if row["is_censored"]:
            if row.get("ic50_uM") is not None and row["censoring_direction"] == "right":
                if float(row["ic50_uM"]) <= float(row["max_dose_uM"]):
                    raise SchemaValidationError(
                        f"{assay_id}: right-censored IC50 must exceed max_dose_uM"
                    )
        elif row.get("ic50_uM") is not None:
            if float(row["ic50_uM"]) > float(row["max_dose_uM"]):
                raise SchemaValidationError(
                    f"{assay_id}: uncensored IC50 exceeds max_dose_uM; mark it censored"
                )


def format_hidden_cell(blind_mode: bool, value: Any) -> Any:
    return HIDDEN_CELL if blind_mode else value
