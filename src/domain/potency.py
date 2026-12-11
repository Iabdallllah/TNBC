"""Potency ordering and ranking.

Invariant: lower IC50 (uM) and lower AUC = stronger potency = Rank #1.
Right-censored IC50 rows are pinned to the bottom and receive the worst rank.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Sequence
import math

Metric = Literal["AUC", "IC50"]

CENSORED_LABEL = "Censored (unranked)"


class PotencyError(ValueError):
    """Raised when a potency record or ordering is invalid."""


@dataclass(frozen=True)
class PotencyRecord:
    record_id: str
    metric: Metric
    value: float | None
    is_censored: bool = False
    max_dose_uM: float | None = None

    def __post_init__(self) -> None:
        if not self.record_id:
            raise PotencyError("record_id is required")
        if self.metric not in ("AUC", "IC50"):
            raise PotencyError(f"unsupported metric: {self.metric!r}")

        if self.is_censored:
            if self.metric != "IC50":
                raise PotencyError("AUC censoring is not defined in v1.0-paper")
            if self.max_dose_uM is None or not math.isfinite(self.max_dose_uM) or self.max_dose_uM <= 0:
                raise PotencyError("censored IC50 requires a positive max_dose_uM")
            return

        if self.value is None or not math.isfinite(self.value):
            raise PotencyError("uncensored records require a finite value")
        if self.metric == "IC50" and self.value <= 0:
            raise PotencyError("IC50 must be positive")
        if self.metric == "AUC" and not (0.0 <= self.value <= 1.0):
            raise PotencyError("AUC must be in [0, 1]")

    def potency_score(self) -> float:
        """Continuous score used by NDCG: -AUC or pIC50."""
        if self.is_censored:
            raise PotencyError("censored records have no point potency score")
        assert self.value is not None
        if self.metric == "AUC":
            return -float(self.value)
        return -math.log10(float(self.value))

    def sort_key(self) -> tuple[int, float, str]:
        if self.is_censored:
            return (1, float(self.max_dose_uM or math.inf), self.record_id)
        return (0, float(self.value), self.record_id)


@dataclass(frozen=True)
class RankedRecord:
    record: PotencyRecord
    display_rank: int | None
    metric_rank: float
    label: str


def _ensure_single_metric(records: Sequence[PotencyRecord]) -> None:
    metrics = {record.metric for record in records}
    if len(metrics) > 1:
        raise PotencyError("sorting and ranking require records from a single metric")


def sort_records(records: Sequence[PotencyRecord]) -> list[PotencyRecord]:
    """Ascending potency order with censored rows pinned to the bottom."""
    _ensure_single_metric(records)
    return sorted(records, key=lambda record: record.sort_key())


def rank_records(records: Sequence[PotencyRecord]) -> list[RankedRecord]:
    """Assign display ranks and metric ranks.

    Observed rows receive 1..n. All censored rows are tied at the worst rank
    (len(records)) and display no numeric rank.
    """
    ordered = sort_records(records)
    worst_rank = float(len(ordered))
    ranked: list[RankedRecord] = []
    next_rank = 1
    for record in ordered:
        if record.is_censored:
            ranked.append(
                RankedRecord(
                    record=record,
                    display_rank=None,
                    metric_rank=worst_rank,
                    label=CENSORED_LABEL,
                )
            )
        else:
            ranked.append(
                RankedRecord(
                    record=record,
                    display_rank=next_rank,
                    metric_rank=float(next_rank),
                    label=f"Rank {next_rank}",
                )
            )
            next_rank += 1
    return ranked


def observed_min_score(records: Sequence[PotencyRecord]) -> float:
    scores = [record.potency_score() for record in records if not record.is_censored]
    if not scores:
        raise PotencyError("at least one observed record is required")
    return min(scores)


def relevance_vector(records: Sequence[PotencyRecord]) -> list[float]:
    """Non-negative NDCG relevance.

    Observed: rel_i = s_i - s_min + 1  (>= 1)
    Right-censored: rel_i = 0
    """
    s_min = observed_min_score(records)
    return [
        0.0 if record.is_censored else record.potency_score() - s_min + 1.0
        for record in records
    ]
