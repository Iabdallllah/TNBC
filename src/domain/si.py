"""Selectivity-index and dose-ratio intervals for censored IC50 values."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
import math

RatioKind = Literal["point", "lower_bound", "upper_bound", "indeterminate"]


class RatioError(ValueError):
    """Raised when an IC50 ratio input is invalid."""


@dataclass(frozen=True)
class RatioResult:
    kind: RatioKind
    value: float | None
    low: float | None
    high: float | None
    display: str
    reason: str


def format_sig3(value: float) -> str:
    """Three significant figures, trimmed, without exponent for normal ranges."""
    if not math.isfinite(value):
        raise RatioError("cannot format a non-finite value")
    if value == 0:
        return "0"
    exponent = math.floor(math.log10(abs(value)))
    decimals = max(0, 2 - exponent)
    text = f"{value:.{decimals}f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text


def _positive(value: float | None, name: str) -> float:
    if value is None or not math.isfinite(value) or value <= 0:
        raise RatioError(f"{name} must be a positive finite number")
    return float(value)


def _validate_ci(ci: tuple[float, float] | None, name: str) -> tuple[float, float] | None:
    if ci is None:
        return None
    low, high = (_positive(ci[0], f"{name} low"), _positive(ci[1], f"{name} high"))
    if low > high:
        raise RatioError(f"{name} low must be <= high")
    return (low, high)


def compute_si(
    control_ic50: float | None,
    tnbc_ic50: float | None,
    *,
    control_censored: bool = False,
    tnbc_censored: bool = False,
    control_max_dose_uM: float | None = None,
    tnbc_max_dose_uM: float | None = None,
    control_ci: tuple[float, float] | None = None,
    tnbc_ci: tuple[float, float] | None = None,
) -> RatioResult:
    """SI = IC50_control / IC50_TNBC, rendered as an interval when censored."""
    if control_censored:
        control_bound = _positive(control_max_dose_uM, "control_max_dose_uM")
    else:
        control_value = _positive(control_ic50, "control_ic50")

    if tnbc_censored:
        tnbc_bound = _positive(tnbc_max_dose_uM, "tnbc_max_dose_uM")
    else:
        tnbc_value = _positive(tnbc_ic50, "tnbc_ic50")

    if control_censored and tnbc_censored:
        return RatioResult(
            kind="indeterminate",
            value=None,
            low=None,
            high=None,
            display="SI Indeterminate",
            reason="both IC50 values are right-censored",
        )

    if control_censored:
        bound = control_bound / tnbc_value
        if bound >= 1.0:
            return RatioResult(
                kind="lower_bound",
                value=bound,
                low=bound,
                high=None,
                display=f"SI ≥ {format_sig3(bound)}",
                reason="control IC50 is right-censored; selectivity is at least this bound",
            )
        return RatioResult(
            kind="indeterminate",
            value=bound,
            low=bound,
            high=None,
            display="SI Indeterminate",
            reason=f"lower bound SI ≥ {format_sig3(bound)} does not establish selectivity",
        )

    if tnbc_censored:
        bound = control_value / tnbc_bound
        if bound <= 1.0:
            return RatioResult(
                kind="upper_bound",
                value=bound,
                low=None,
                high=bound,
                display=f"SI ≤ {format_sig3(bound)}",
                reason="TNBC IC50 is right-censored; selectivity is at most this bound",
            )
        return RatioResult(
            kind="indeterminate",
            value=bound,
            low=None,
            high=bound,
            display="SI Indeterminate",
            reason=f"upper bound SI ≤ {format_sig3(bound)} cannot exclude selectivity",
        )

    point = control_value / tnbc_value
    control_interval = _validate_ci(control_ci, "control_ci")
    tnbc_interval = _validate_ci(tnbc_ci, "tnbc_ci")
    if control_interval and tnbc_interval:
        low = control_interval[0] / tnbc_interval[1]
        high = control_interval[1] / tnbc_interval[0]
        if low <= 1.0 <= high:
            return RatioResult(
                kind="indeterminate",
                value=point,
                low=low,
                high=high,
                display="SI Indeterminate",
                reason=(
                    f"point SI {format_sig3(point)}; interval "
                    f"[{format_sig3(low)}, {format_sig3(high)}] crosses 1.0"
                ),
            )
        return RatioResult(
            kind="point",
            value=point,
            low=low,
            high=high,
            display=(
                f"SI {format_sig3(point)} "
                f"[{format_sig3(low)}, {format_sig3(high)}]"
            ),
            reason="both IC50 values are observed; interval excludes 1.0",
        )

    return RatioResult(
        kind="point",
        value=point,
        low=None,
        high=None,
        display=f"SI {format_sig3(point)}",
        reason="both IC50 values are observed",
    )


def compute_dri(
    ic50_alone: float | None,
    ic50_with_statin: float | None,
    *,
    alone_censored: bool = False,
    statin_censored: bool = False,
) -> RatioResult:
    """DRI = IC50_alone / IC50_with_statin. DRI > 1 indicates sensitization."""
    if alone_censored or statin_censored:
        return RatioResult(
            kind="indeterminate",
            value=None,
            low=None,
            high=None,
            display="DRI Indeterminate",
            reason="DRI is not rendered as a point when either IC50 is censored",
        )
    alone = _positive(ic50_alone, "ic50_alone")
    with_statin = _positive(ic50_with_statin, "ic50_with_statin")
    point = alone / with_statin
    if point > 1.0:
        direction = "sensitization"
    elif point < 1.0:
        direction = "no sensitization"
    else:
        direction = "no change"
    return RatioResult(
        kind="point",
        value=point,
        low=None,
        high=None,
        display=f"DRI {format_sig3(point)} ({direction})",
        reason="DRI > 1 indicates sensitization",
    )


def coefficient_of_variation(mean: float, sd: float) -> float:
    if not math.isfinite(mean) or mean == 0:
        raise RatioError("mean must be a non-zero finite number")
    if not math.isfinite(sd) or sd < 0:
        raise RatioError("sd must be a non-negative finite number")
    return abs(sd / mean) * 100.0
