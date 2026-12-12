"""PII-free structured logging.

Only the allowed fields may be emitted. Client IPs, SMILES, molecule names,
request bodies, and stack traces are never logged.
"""

from __future__ import annotations

import json
import logging

ALLOWED_FIELDS = {
    "timestamp_utc",
    "path",
    "http_status",
    "latency_ms",
    "error_class",
    "model_version",
    "request_id",
}

LOGGER = logging.getLogger("tnbc.inference")


def configure_logging(level: str = "INFO") -> None:
    if LOGGER.handlers:
        LOGGER.setLevel(level.upper())
        return
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    LOGGER.addHandler(handler)
    LOGGER.setLevel(level.upper())
    LOGGER.propagate = True


def log_event(**fields: object) -> None:
    payload = {key: value for key, value in fields.items() if key in ALLOWED_FIELDS}
    LOGGER.info(json.dumps(payload, sort_keys=True, default=str))
