"""Shared domain contracts for the TNBC research companion."""

from .canonical import canonical_json, canonical_sha256
from .potency import (
    CENSORED_LABEL,
    PotencyRecord,
    RankedRecord,
    rank_records,
    relevance_vector,
    sort_records,
)
from .si import (
    RatioResult,
    coefficient_of_variation,
    compute_dri,
    compute_si,
    format_sig3,
)

__all__ = [
    "CENSORED_LABEL",
    "PotencyRecord",
    "RankedRecord",
    "RatioResult",
    "canonical_json",
    "canonical_sha256",
    "coefficient_of_variation",
    "compute_dri",
    "compute_si",
    "format_sig3",
    "rank_records",
    "relevance_vector",
    "sort_records",
]
