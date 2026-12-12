import {
  HIDDEN_CELL,
  type InferenceRequest,
  type InferenceResponse,
  type Prediction,
  type SealedManifest,
  type WetlabSummary,
} from "./types.ts";

function record(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function stringField(source: Record<string, unknown>, field: string): string {
  const value = source[field];
  if (typeof value !== "string" || value.length === 0) throw new Error(`${field} must be a non-empty string`);
  return value;
}

function numberField(source: Record<string, unknown>, field: string): number {
  const value = source[field];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${field} must be a finite number`);
  return value;
}

function numberOrNull(source: Record<string, unknown>, field: string): number | null {
  const value = source[field];
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${field} must be a number or null`);
  return value;
}

function booleanField(source: Record<string, unknown>, field: string): boolean {
  const value = source[field];
  if (typeof value !== "boolean") throw new Error(`${field} must be a boolean`);
  return value;
}

function enumField<T extends string>(
  source: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
): T {
  const value = source[field];
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`${field} must be one of ${allowed.join(", ")}`);
  }
  return value as T;
}

function timestamp(value: string, field: string): void {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) {
    throw new Error(`${field} must be an ISO-8601 UTC timestamp`);
  }
}

function sha256(value: string, field: string): void {
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error(`${field} must be a 64-character lowercase hex digest`);
}

function sha256Ref(value: string, field: string): void {
  if (!/^sha256:[a-f0-9]{64}$/.test(value)) throw new Error(`${field} must be sha256:<64 lowercase hex>`);
}

export function validatePrediction(value: unknown): asserts value is Prediction {
  const source = record(value, "prediction");
  stringField(source, "prediction_id");
  stringField(source, "entity_id");
  stringField(source, "cell_line_id");
  stringField(source, "protocol_id");
  stringField(source, "model_version");
  sha256Ref(stringField(source, "feature_snapshot_hash"), "feature_snapshot_hash");
  const metric = enumField(source, "metric", ["AUC", "IC50"] as const);
  const predictionValue = source.prediction_value;
  if (typeof predictionValue !== "number" && predictionValue !== HIDDEN_CELL) {
    throw new Error(`prediction_value must be a number or ${HIDDEN_CELL}`);
  }
  const low = numberOrNull(source, "uncertainty_low");
  const high = numberOrNull(source, "uncertainty_high");
  if (predictionValue === HIDDEN_CELL && (low !== null || high !== null)) {
    throw new Error("hidden predictions must have null uncertainty bounds");
  }
  if (low !== null && high !== null && low > high) throw new Error("uncertainty_low must be <= uncertainty_high");
  numberOrNull(source, "baseline_value");
  enumField(source, "split_status", ["seen", "held_out", "prospective", "ood"] as const);
  timestamp(stringField(source, "sealed_at_utc"), "sealed_at_utc");
  sha256(stringField(source, "commitment_sha256"), "commitment_sha256");
  enumField(source, "status", ["sealed", "revealed", "superseded"] as const);
  if (metric === "AUC" && typeof predictionValue === "number" && predictionValue < 0) {
    throw new Error("AUC prediction must be non-negative");
  }
  if (metric === "IC50" && typeof predictionValue === "number" && predictionValue <= 0) {
    throw new Error("IC50 prediction must be positive");
  }
}

export function validateWetlabSummary(value: unknown): asserts value is WetlabSummary {
  const source = record(value, "wetlab_summary");
  stringField(source, "assay_id");
  stringField(source, "compound_id");
  stringField(source, "cell_line_id");
  stringField(source, "protocol_id");
  const maxDose = numberField(source, "max_dose_uM");
  if (maxDose <= 0) throw new Error("max_dose_uM must be positive");
  const isCensored = booleanField(source, "is_censored");
  const replicates = numberField(source, "n_replicates");
  if (!Number.isInteger(replicates) || replicates < 1) throw new Error("n_replicates must be an integer >= 1");
  const mean = numberField(source, "viability_mean");
  const sd = numberField(source, "viability_sd");
  if (sd < 0) throw new Error("viability_sd must be non-negative");
  enumField(source, "rescue_control_status", ["pass", "fail", "not_applicable", "pending"] as const);
  stringField(source, "assay_date");
  const cv = numberField(source, "cv_pct");
  if (cv < 0) throw new Error("cv_pct must be non-negative");

  if (source.unit !== undefined && source.unit !== "µM") throw new Error("unit must be µM when present");

  const ic50 = numberOrNull(source, "ic50_uM");
  if (isCensored) {
    const direction = source.censoring_direction;
    if (direction !== "right" && direction !== "left") {
      throw new Error("censoring_direction is required when is_censored=true");
    }
    if (ic50 !== null && direction === "right" && ic50 <= maxDose) {
      throw new Error("right-censored IC50 must exceed max_dose_uM");
    }
  } else {
    if (ic50 === null) throw new Error("ic50_uM is required when is_censored=false");
    if (ic50 <= 0) throw new Error("uncensored ic50_uM must be positive");
    if (ic50 > maxDose) throw new Error("uncensored ic50_uM exceeds max_dose_uM; mark it censored");
  }

  if (mean === 0) {
    if (sd !== 0) throw new Error("viability_sd must be 0 when viability_mean is 0");
  } else {
    const expected = Math.abs(sd / mean) * 100;
    if (Math.abs(expected - cv) > 1e-5) throw new Error("cv_pct does not match sd/mean");
  }
}

export function validateInferenceRequest(value: unknown): asserts value is InferenceRequest {
  const source = record(value, "inference_request");
  const smiles = stringField(source, "smiles");
  if (smiles.length > 500) throw new Error("smiles must be at most 500 characters");
  stringField(source, "cell_line_id");
  stringField(source, "model_version");
}

export function validateInferenceResponse(value: unknown): asserts value is InferenceResponse {
  const source = record(value, "inference_response");
  numberField(source, "prediction");
  enumField(source, "prediction_metric", ["AUC", "IC50"] as const);
  const interval = source.uncertainty_interval;
  if (!Array.isArray(interval) || interval.length !== 2 || interval.some((item) => typeof item !== "number")) {
    throw new Error("uncertainty_interval must contain exactly two numbers");
  }
  numberField(source, "baseline_value");
  booleanField(source, "ood_flag");
  enumField(source, "split_status", ["seen", "held_out", "prospective", "ood"] as const);
  stringField(source, "model_version");
  sha256Ref(stringField(source, "feature_hash"), "feature_hash");
  const disclaimer = stringField(source, "disclaimer");
  if (disclaimer !== "Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.") {
    throw new Error("disclaimer text does not match the mandatory wording");
  }
}

export function validateSealedManifest(value: unknown): asserts value is SealedManifest {
  const source = record(value, "sealed_manifest");
  if (source.schema_version !== "1.0") throw new Error("schema_version must be 1.0");
  timestamp(stringField(source, "created_at_utc"), "created_at_utc");
  stringField(source, "model_version");
  sha256Ref(stringField(source, "feature_snapshot_hash"), "feature_snapshot_hash");
  sha256(stringField(source, "predictions_sha256"), "predictions_sha256");
  sha256(stringField(source, "weights_sha256"), "weights_sha256");
  if (source.canonicalization !== "json-sorted-keys-utf8-compact-numbers-6dp") {
    throw new Error("unexpected canonicalization identifier");
  }
  const commit = stringField(source, "git_commit_at_seal");
  if (!/^[a-f0-9]{7,40}$/.test(commit)) throw new Error("git_commit_at_seal is invalid");
  stringField(source, "paper_study_id");
  const count = source.prediction_count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
    throw new Error("prediction_count must be a non-negative integer");
  }
}

export function formatHiddenCell(blindMode: boolean, value: unknown): unknown {
  return blindMode ? HIDDEN_CELL : value;
}

export function predictionKey(prediction: Prediction): string {
  return [
    prediction.entity_id,
    prediction.cell_line_id,
    prediction.protocol_id,
    prediction.model_version,
    prediction.feature_snapshot_hash,
  ].join("\u0000");
}

export function assertUniquePredictionKeys(predictions: readonly unknown[]): void {
  const seen = new Set<string>();
  for (const candidate of predictions) {
    validatePrediction(candidate);
    const key = predictionKey(candidate);
    if (seen.has(key)) throw new Error("duplicate canonical prediction key");
    seen.add(key);
  }
}
