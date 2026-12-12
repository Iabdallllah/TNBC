"""Pydantic request/response contracts for the inference service."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class InferenceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    smiles: str = Field(min_length=1)
    cell_line_id: str = Field(min_length=1)
    model_version: str = Field(min_length=1)
    drug_id: str | None = None


class InferenceResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prediction: float
    prediction_metric: str
    uncertainty_interval: list[float] = Field(min_length=2, max_length=2)
    baseline_value: float
    ood_flag: bool
    split_status: str
    model_version: str
    feature_hash: str
    disclaimer: str


class HealthResponse(BaseModel):
    status: str
    blind_mode: str
    model_version: str
    timestamp_utc: str


class ErrorBody(BaseModel):
    code: str
    message: str
    request_id: str


class ErrorEnvelope(BaseModel):
    error: ErrorBody
