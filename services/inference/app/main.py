"""Guarded FastAPI inference service for the TNBC research companion."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Sequence
import asyncio
import json
import secrets
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jsonschema import ValidationError as JsonSchemaValidationError
from jsonschema import validate as jsonschema_validate
from pydantic import ValidationError

from .config import Settings
from .logging_utils import configure_logging, log_event
from .predictor import ModelUnavailable, Predictor
from .rate_limit import RateLimiter
from .rdkit_worker import run_rdkit_worker
from .schemas import InferenceRequest

RdkitRunner = Callable[[str, Sequence[str]], dict[str, Any]]


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _error(
    status_code: int,
    code: str,
    message: str,
    request_id: str,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    response_headers = {"X-Request-ID": request_id}
    if headers:
        response_headers.update(headers)
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "request_id": request_id,
            }
        },
        headers=response_headers,
    )


def create_app(
    settings: Settings | None = None,
    *,
    rdkit_runner: RdkitRunner | None = None,
    predictor: Predictor | None = None,
) -> FastAPI:
    settings = settings or Settings.from_env()
    configure_logging(settings.log_level)

    reference_payload = _load_json(settings.reference_compounds_path)
    reference_smiles: list[str] = list(reference_payload.get("smiles", []))
    cell_payload = _load_json(settings.cell_lines_path)
    cell_lines = {
        str(row["cell_line_id"]): row for row in cell_payload.get("cell_lines", [])
    }
    response_schema = _load_json(settings.inference_response_schema_path)

    if predictor is None and not settings.is_blind:
        try:
            predictor = Predictor.from_settings(settings)
        except ModelUnavailable:
            predictor = None

    def default_rdkit_runner(smiles: str, references: Sequence[str]) -> dict[str, Any]:
        return run_rdkit_worker(
            smiles=smiles,
            reference_smiles=references,
            max_heavy_atoms=settings.max_heavy_atoms,
            max_molecular_weight=settings.max_molecular_weight,
            ood_threshold=settings.ood_tanimoto_threshold,
            morgan_radius=settings.morgan_radius,
            morgan_n_bits=settings.morgan_n_bits,
            timeout_seconds=settings.rdkit_timeout_seconds,
        )

    app = FastAPI(
        title="TNBC research companion inference",
        version=settings.model_version,
        docs_url=None,
        redoc_url=None,
    )
    app.state.settings = settings
    app.state.predictor = predictor
    app.state.rdkit_runner = rdkit_runner or default_rdkit_runner
    app.state.rate_limiter = RateLimiter(settings.rate_limit_per_minute)
    app.state.reference_smiles = reference_smiles
    app.state.cell_lines = cell_lines
    app.state.response_schema = response_schema

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = secrets.token_hex(8)
        request.state.request_id = request_id
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            latency_ms = int((time.perf_counter() - start) * 1000)
            log_event(
                timestamp_utc=utc_now(),
                path=request.url.path,
                http_status=500,
                latency_ms=latency_ms,
                error_class="UnhandledError",
                model_version=settings.model_version,
                request_id=request_id,
            )
            raise
        latency_ms = int((time.perf_counter() - start) * 1000)
        log_event(
            timestamp_utc=utc_now(),
            path=request.url.path,
            http_status=response.status_code,
            latency_ms=latency_ms,
            error_class=getattr(request.state, "error_class", None),
            model_version=settings.model_version,
            request_id=request_id,
        )
        response.headers.setdefault("X-Request-ID", request_id)
        return response

    @app.get("/health")
    async def health() -> JSONResponse:
        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "blind_mode": settings.blind_mode,
                "model_version": settings.model_version,
                "timestamp_utc": utc_now(),
            },
        )

    @app.post("/api/v1/infer")
    async def infer(request: Request) -> JSONResponse:
        request_id = request.state.request_id

        # Fail closed before touching weights or private assets.
        if settings.is_blind:
            request.state.error_class = "BlindModeActive"
            return _error(
                503,
                "BLIND_MODE_ACTIVE",
                "Inference is disabled while BLIND_MODE=ON.",
                request_id,
            )

        client_key = (
            request.headers.get("x-forwarded-for")
            or (request.client.host if request.client else "unknown")
        ).split(",")[0].strip()
        allowed, retry_after = app.state.rate_limiter.check(client_key)
        if not allowed:
            request.state.error_class = "RateLimited"
            return _error(
                429,
                "RATE_LIMITED",
                "Too many requests.",
                request_id,
                headers={"Retry-After": str(retry_after)},
            )

        body = await request.body()
        if len(body) > settings.max_request_body_bytes:
            request.state.error_class = "InputTooLarge"
            return _error(
                400,
                "INPUT_TOO_LARGE",
                "Request body exceeds the 8 KB limit.",
                request_id,
            )
        try:
            payload = InferenceRequest.model_validate_json(body)
        except ValidationError:
            request.state.error_class = "InvalidRequest"
            return _error(
                400,
                "INVALID_REQUEST",
                "Request body does not match the inference contract.",
                request_id,
            )

        if payload.model_version != settings.model_version:
            request.state.error_class = "UnknownModelVersion"
            return _error(
                404,
                "UNKNOWN_MODEL_VERSION",
                "The requested model version is not available.",
                request_id,
            )

        cell = cell_lines.get(payload.cell_line_id)
        if cell is None:
            request.state.error_class = "UnsupportedCellLine"
            return _error(
                422,
                "UNSUPPORTED_CELL_LINE",
                "The cell line is not supported.",
                request_id,
            )
        if not cell.get("has_expression"):
            request.state.error_class = "MissingCellExpression"
            return _error(
                422,
                "MISSING_CELL_EXPRESSION",
                "The cell line has no expression profile.",
                request_id,
            )

        if len(payload.smiles) > settings.max_smiles_length:
            request.state.error_class = "InputTooLarge"
            return _error(
                400,
                "INPUT_TOO_LARGE",
                "SMILES exceeds the 500 character limit.",
                request_id,
            )

        active_predictor = app.state.predictor
        if active_predictor is None:
            request.state.error_class = "ModelUnavailable"
            return _error(
                503,
                "MODEL_UNAVAILABLE",
                "The model is not available.",
                request_id,
            )

        try:
            worker = await asyncio.wait_for(
                asyncio.to_thread(
                    app.state.rdkit_runner,
                    payload.smiles,
                    app.state.reference_smiles,
                ),
                timeout=settings.request_timeout_seconds,
            )
        except asyncio.TimeoutError:
            request.state.error_class = "RequestTimeout"
            return _error(
                503,
                "REQUEST_TIMEOUT",
                "The request exceeded the 5 second limit.",
                request_id,
            )

        status = worker.get("status")
        if status == "timeout":
            request.state.error_class = "WorkerTimeout"
            return _error(
                503,
                "WORKER_TIMEOUT",
                "The chemistry worker timed out.",
                request_id,
            )
        if status == "worker_error":
            request.state.error_class = "WorkerUnavailable"
            return _error(
                503,
                "WORKER_UNAVAILABLE",
                "The chemistry worker failed.",
                request_id,
            )
        if status == "invalid":
            request.state.error_class = "InvalidSmiles"
            return _error(
                400,
                "INVALID_SMILES",
                "The SMILES string could not be parsed.",
                request_id,
            )
        if status == "too_large":
            request.state.error_class = "InputTooLarge"
            reason = str(worker.get("reason", "molecule"))
            return _error(
                400,
                "INPUT_TOO_LARGE",
                f"The molecule exceeds the {reason} limit.",
                request_id,
            )
        if status != "ok":
            request.state.error_class = "WorkerUnavailable"
            return _error(
                503,
                "WORKER_UNAVAILABLE",
                "The chemistry worker failed.",
                request_id,
            )

        try:
            response = active_predictor.predict(
                cell_line_id=payload.cell_line_id,
                fingerprint=worker["fingerprint"],
                ood_flag=bool(worker["ood_flag"]),
                drug_id=payload.drug_id,
            )
        except ModelUnavailable:
            request.state.error_class = "ModelUnavailable"
            return _error(
                503,
                "MODEL_UNAVAILABLE",
                "The model is not available.",
                request_id,
            )

        try:
            jsonschema_validate(instance=response, schema=app.state.response_schema)
        except JsonSchemaValidationError:
            request.state.error_class = "ResponseContractError"
            return _error(
                500,
                "INTERNAL_ERROR",
                "The response contract failed.",
                request_id,
            )

        return JSONResponse(status_code=200, content=response)

    return app


app = create_app()
