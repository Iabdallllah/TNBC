"""Canonical JSON for commit-reveal commitments.

Numbers are quantised to six decimal places and serialised as decimal strings,
which avoids cross-language float ambiguity. See plan.md Section 8.2.
"""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
import math
from typing import Any

DECIMAL_PLACES = 6
_QUANTUM = Decimal("0.000001")


def _normalise(value: Any) -> Any:
    if value is None or isinstance(value, (str, bool)):
        return value
    if isinstance(value, int):
        return f"{Decimal(value).quantize(_QUANTUM, rounding=ROUND_HALF_UP):.6f}"
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("canonical JSON does not support NaN or Infinity")
        decimal = Decimal(str(value)).quantize(_QUANTUM, rounding=ROUND_HALF_UP)
        return f"{decimal:.6f}"
    if isinstance(value, Decimal):
        decimal = value.quantize(_QUANTUM, rounding=ROUND_HALF_UP)
        return f"{decimal:.6f}"
    if isinstance(value, dict):
        return {str(key): _normalise(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_normalise(item) for item in value]
    raise TypeError(f"unsupported canonical JSON type: {type(value)!r}")


def canonical_json(payload: Any) -> str:
    return json.dumps(
        _normalise(payload),
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )


def canonical_sha256(payload: Any) -> str:
    return hashlib.sha256(canonical_json(payload).encode("utf-8")).hexdigest()
