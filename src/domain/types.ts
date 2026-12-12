export type Metric = "AUC" | "IC50";
export type SplitStatus = "seen" | "held_out" | "prospective" | "ood";
export type PredictionStatus = "sealed" | "revealed" | "superseded";

export const HIDDEN_CELL = "[HIDDEN — BLIND_MODE=ON]" as const;

export interface PotencyRecord {
  record_id: string;
  metric: Metric;
  value: number | null;
  is_censored?: boolean;
  max_dose_uM?: number | null;
}

export interface RankedRecord {
  record: PotencyRecord;
  display_rank: number | null;
  metric_rank: number;
  label: string;
}

export type RatioKind = "point" | "lower_bound" | "upper_bound" | "indeterminate";

export interface RatioResult {
  kind: RatioKind;
  value: number | null;
  low: number | null;
  high: number | null;
  display: string;
  reason: string;
}

export interface Prediction {
  prediction_id: string;
  entity_id: string;
  cell_line_id: string;
  protocol_id: string;
  model_version: string;
  feature_snapshot_hash: string;
  metric: Metric;
  prediction_value: number | typeof HIDDEN_CELL;
  uncertainty_low: number | null;
  uncertainty_high: number | null;
  baseline_value: number | null;
  split_status: SplitStatus;
  sealed_at_utc: string;
  commitment_sha256: string;
  status: PredictionStatus;
  wetlab_assay_id?: string | null;
  revision_note_ids?: string[];
}

export interface WetlabSummary {
  assay_id: string;
  compound_id: string;
  cell_line_id: string;
  protocol_id: string;
  ic50_uM?: number | null;
  max_dose_uM: number;
  is_censored: boolean;
  censoring_direction?: "right" | "left" | null;
  n_replicates: number;
  viability_mean: number;
  viability_sd: number;
  rescue_control_status: "pass" | "fail" | "not_applicable" | "pending";
  assay_date: string;
  cv_pct: number;
  unit?: "µM";
}

export interface InferenceRequest {
  smiles: string;
  cell_line_id: string;
  model_version: string;
  drug_id?: string;
}

export interface InferenceResponse {
  prediction: number;
  prediction_metric: Metric;
  uncertainty_interval: [number, number];
  baseline_value: number;
  ood_flag: boolean;
  split_status: SplitStatus;
  model_version: string;
  feature_hash: string;
  disclaimer: string;
}

export interface SealedManifest {
  schema_version: "1.0";
  created_at_utc: string;
  model_version: string;
  feature_snapshot_hash: string;
  predictions_sha256: string;
  weights_sha256: string;
  canonicalization: "json-sorted-keys-utf8-compact-numbers-6dp";
  git_commit_at_seal: string;
  paper_study_id: string;
  prediction_count: number;
}

export type CanonicalInput =
  | string
  | number
  | boolean
  | null
  | CanonicalInput[]
  | { [key: string]: CanonicalInput };
