from __future__ import annotations

import json
from pathlib import Path

import pytest

from src.domain.canonical import canonical_json
from src.domain.ndcg import ndcg_at_k
from src.domain.potency import PotencyRecord, rank_records, relevance_vector, sort_records
from src.domain.schemas import format_hidden_cell
from src.domain.si import coefficient_of_variation, compute_dri, compute_si

ROOT = Path(__file__).resolve().parents[2]
GOLDEN = ROOT / "tests" / "fixtures" / "domain" / "golden_cases.json"


def load_golden():
    with GOLDEN.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def records(case):
    return [PotencyRecord(**record) for record in case["records"]]


def test_ic50_potency_order_ranks_and_relevance() -> None:
    case = load_golden()["potency_ic50"]
    items = records(case)
    assert [record.record_id for record in sort_records(items)] == case["expected_order"]
    ranked = rank_records(items)
    for item in ranked:
        record_id = item.record.record_id
        assert item.display_rank == case["expected_display_ranks"][record_id]
        assert item.metric_rank == pytest.approx(case["expected_metric_ranks"][record_id])
    relevance = relevance_vector(items)
    for record, value in zip(items, relevance):
        assert value == pytest.approx(case["expected_relevance"][record.record_id])


def test_auc_potency_order_and_relevance() -> None:
    case = load_golden()["potency_auc"]
    items = records(case)
    assert [record.record_id for record in sort_records(items)] == case["expected_order"]
    ranked = rank_records(items)
    for item in ranked:
        assert item.display_rank == case["expected_display_ranks"][item.record.record_id]
    relevance = relevance_vector(items)
    for record, value in zip(items, relevance):
        assert value == pytest.approx(case["expected_relevance"][record.record_id])


def test_native_ctrpv2_auc_scale_is_accepted() -> None:
    case = load_golden()["potency_auc_native"]
    items = records(case)
    assert [record.record_id for record in sort_records(items)] == case["expected_order"]


@pytest.mark.parametrize("case", load_golden()["ndcg_cases"], ids=lambda case: case["name"])
def test_ndcg(case) -> None:
    assert ndcg_at_k(case["relevances"], k=case["k"]) == pytest.approx(case["expected"], abs=1e-9)


@pytest.mark.parametrize("case", load_golden()["si_cases"], ids=lambda case: case["name"])
def test_si_intervals(case) -> None:
    result = compute_si(**case["input"])
    expected = case["expected"]
    assert result.kind == expected["kind"]
    assert result.display == expected["display"]
    if expected["value"] is None:
        assert result.value is None
    else:
        assert result.value == pytest.approx(expected["value"])
    if expected["low"] is None:
        assert result.low is None
    else:
        assert result.low == pytest.approx(expected["low"])
    if expected["high"] is None:
        assert result.high is None
    else:
        assert result.high == pytest.approx(expected["high"])


def test_dri_direction() -> None:
    case = load_golden()["dri"]
    result = compute_dri(case["alone"], case["with_statin"])
    assert result.value == pytest.approx(case["expected_value"])
    assert result.display == case["expected_display"]


def test_coefficient_of_variation_warning() -> None:
    case = load_golden()["cv"]
    cv = coefficient_of_variation(case["mean"], case["sd"])
    assert cv == pytest.approx(case["expected_cv_pct"])
    assert (cv > 20.0) is case["expected_warning"]


@pytest.mark.parametrize("case", load_golden()["blind"], ids=["blind", "visible"])
def test_blind_cell_representation(case) -> None:
    assert format_hidden_cell(case["blind_mode"], case["value"]) == case["expected"]


def test_canonical_json() -> None:
    case = load_golden()["canonical"]
    assert canonical_json(case["payload"]) == case["expected_json"]
