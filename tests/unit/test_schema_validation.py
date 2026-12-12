from __future__ import annotations

import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

from src.domain.schemas import (
    SchemaValidationError,
    assert_unique_prediction_keys,
    load_schema,
    validate_document,
    validate_predictions,
    validate_wetlab_summary_rows,
)

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "tests" / "fixtures"

SCHEMA_NAMES = [
    "sealed_manifest",
    "prediction",
    "wetlab_measurement",
    "wetlab_summary",
    "revision_note",
    "rest_protein_evidence",
    "inference_request",
    "inference_response",
    "study_metadata",
    "cell_line",
    "compound",
    "protocol",
    "model_evaluation",
]


def load_json(path: Path):
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@pytest.mark.parametrize("name", SCHEMA_NAMES)
def test_schemas_are_valid_draft_2020_12(name: str) -> None:
    schema = load_schema(name)
    assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"
    Draft202012Validator.check_schema(schema)


def test_valid_documents_pass_every_schema() -> None:
    documents = load_json(FIXTURES / "schemas" / "valid_documents.json")
    for name, document in documents.items():
        validate_document(name, document)


def test_valid_prediction_collection_passes() -> None:
    documents = load_json(FIXTURES / "schemas" / "valid_documents.json")
    validate_predictions([documents["prediction"]])


def test_valid_wetlab_summary_passes() -> None:
    documents = load_json(FIXTURES / "schemas" / "valid_documents.json")
    validate_wetlab_summary_rows([documents["wetlab_summary"]])


def test_duplicate_canonical_prediction_key_is_rejected() -> None:
    negatives = load_json(FIXTURES / "domain" / "negative_cases.json")
    with pytest.raises(SchemaValidationError, match="duplicate canonical prediction key"):
        assert_unique_prediction_keys(negatives["duplicate_prediction_key"])


@pytest.mark.parametrize(
    "case, expected_fragment",
    [
        ("wetlab_summary_non_uM", "unit"),
        ("wetlab_summary_uncensored_nonpositive_ic50", "ic50_uM"),
        ("wetlab_summary_censored_missing_max_dose", "max_dose_uM"),
        ("wetlab_summary_censored_missing_direction", "censoring_direction"),
    ],
)
def test_negative_wetlab_summary_is_rejected(case: str, expected_fragment: str) -> None:
    negatives = load_json(FIXTURES / "domain" / "negative_cases.json")
    with pytest.raises(SchemaValidationError, match=expected_fragment):
        validate_wetlab_summary_rows([negatives[case]])


def test_real_model_evaluation_matches_schema() -> None:
    payload = load_json(ROOT / "data" / "public" / "model_evaluation.json")
    validate_document("model_evaluation", payload)


def test_hidden_prediction_accepts_null_uncertainty() -> None:
    documents = load_json(FIXTURES / "schemas" / "valid_documents.json")
    hidden = dict(documents["prediction"])
    hidden["prediction_value"] = "[HIDDEN — BLIND_MODE=ON]"
    hidden["uncertainty_low"] = None
    hidden["uncertainty_high"] = None
    validate_predictions([hidden])


def test_hidden_prediction_rejects_numeric_uncertainty() -> None:
    documents = load_json(FIXTURES / "schemas" / "valid_documents.json")
    hidden = dict(documents["prediction"])
    hidden["prediction_value"] = "[HIDDEN — BLIND_MODE=ON]"
    hidden["uncertainty_low"] = 1.0
    hidden["uncertainty_high"] = 2.0
    with pytest.raises(SchemaValidationError):
        validate_predictions([hidden])
