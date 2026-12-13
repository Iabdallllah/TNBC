export type TabId = "predictions" | "statin" | "proteins" | "explorer";
export type PageId = "methods" | "downloads" | "reviewer" | "citation" | "404";
export type BlindMode = "ON" | "OFF";

export interface StudySummary {
  study_id: string;
  title: string;
  version: string;
}

export interface OverviewData {
  schema_version: string;
  blind_mode: BlindMode;
  hidden_cell: string;
  disclaimer: string;
  study: StudySummary;
  links: { primary?: string; repository: string; issues: string; mirror: string };
  counts: Record<string, number>;
  data_status: Record<string, string>;
  sealed: {
    prediction_count: number;
    seal_timestamp_utc: string | null;
    commitment_present: boolean;
    predictions_sha256: string | null;
    weights_sha256: string | null;
  };
  potency_rule: { direction: string; rank_1: string; censored_rows: string };
}

export interface SealedManifest {
  schema_version: string;
  created_at_utc: string;
  model_version: string;
  feature_snapshot_hash: string;
  predictions_sha256: string;
  weights_sha256: string;
  canonicalization: string;
  git_commit_at_seal: string;
  paper_study_id: string;
  prediction_count: number;
}

export interface HiddenPredictionRow {
  row_index: number;
  compound_name: string;
  cell_line_name: string;
  protocol_id: string;
  metric: "AUC" | "IC50";
  split_status: string;
  prediction_value: number | string | null;
  uncertainty_low: number | string | null;
  uncertainty_high: number | string | null;
  baseline_value: number | string | null;
  wetlab_result: number | string | null;
}

export interface CompoundRecord {
  compound_id: string;
  name: string;
  role: string;
  smiles: string | null;
  chembl_id: string | null;
  pubchem_cid: string | null;
  ctrpv2_master_cpd_id: string | null;
  ctrpv2_cpd_name: string | null;
  ctrpv2_broad_cpd_id: string | null;
  source: string;
  status: string;
}

export interface PredictionsManifestView {
  schema_version: string;
  blind_mode: BlindMode;
  hidden_cell: string;
  manifest: SealedManifest | null;
  sealed_prediction_count: number;
  seal_timestamp_utc: string | null;
  columns: string[];
  predictions: HiddenPredictionRow[];
  note: string;
}

export interface Protocol {
  protocol_id: string;
  name: string;
  type: string;
  component_ids: string[];
  statin_id: string | null;
  inducer_id: string | null;
  statin_pretreatment_hours: number | null;
  rescue_agent_ids: string[];
  readout: string;
  status: string;
}

export interface TimelineStep {
  step: number;
  time: string;
  label: string;
  hours?: string;
}

export interface StatinPayload {
  schema_version: string;
  blind_mode: BlindMode;
  hidden_cell: string;
  protocols: Protocol[];
  timeline_template: { steps: TimelineStep[] };
  metrics: Record<string, unknown>;
}

export interface RestProteinItem {
  intervention_id: string;
  protein_id: string;
  protein_name: string;
  relation_type: string;
  source: "ChEMBL" | "OpenTargets" | "L1000";
  source_version: string;
  evidence_type: string;
  evidence_score: number | null;
  disease_id: string | null;
  disease_name: string | null;
  retrieved_at_utc: string;
  license_ref: string;
  source_record_url: string | null;
}

export interface RestProteinConflict {
  intervention_id: string;
  protein_id: string;
  sources: string[];
  relation_types: string[];
  conflict: boolean;
  reason: string;
}

export interface RestProteinsPayload {
  schema_version: string;
  status: string;
  items: RestProteinItem[];
  conflicts: RestProteinConflict[];
  sources: string[];
  note: string;
}

export interface MetricValues {
  spearman: number;
  ndcg: number;
  r2: number;
  mae: number;
}

export interface ConformalBlock {
  method: string;
  alpha: number;
  n: number;
  half_width: number;
  empirical_coverage: number;
  mean_interval_width: number;
}

export interface PermutationBlock {
  n_permutations: number;
  observed_spearman: number;
  observed_r2: number;
  mean_permuted_spearman: number;
  mean_permuted_r2: number;
  percentile_95_spearman: number;
  p_value: number;
  passes: boolean;
}

export interface EvaluationBlock {
  scope: string;
  metrics: Record<string, MetricValues>;
  conformal: ConformalBlock;
  permutation: PermutationBlock;
  cell_line_ids?: string[];
  n_rows?: number;
}

export interface BaselineEntry extends MetricValues {
  model: string;
}

export interface ModelEvaluation {
  schema_version: string;
  blind_mode: BlindMode;
  hidden_cell: string;
  model_version: string;
  generated_at_utc: string;
  git_commit: string;
  git_tag: string;
  dataset: Record<string, unknown>;
  cv: {
    strategy: string;
    group_key: string;
    n_splits: number;
    folds: Array<Record<string, unknown>>;
  };
  preprocessing: Record<string, unknown>;
  pan_ctrpv2: EvaluationBlock;
  study_panel: EvaluationBlock;
  baseline_comparison: { pan_ctrpv2: BaselineEntry[]; study_panel: BaselineEntry[] };
  ood: { scope: string; threshold: number; flagged: number; total: number; fraction: number };
  model_card: Record<string, unknown>;
  notes: string[];
}

export interface OutputRecord {
  artifact: string;
  sha256: string;
  size_bytes: number;
}

export interface ProvenanceData {
  schema_version: string;
  pipeline_version: string;
  blind_mode: BlindMode;
  generated_at_utc: string;
  git_commit: string;
  git_tag: string;
  leakage_audit_status?: "PASS" | "FAIL" | "PENDING";
  dois?: {
    pre_unblinding_version?: string | null;
    pre_unblinding_concept?: string | null;
  };
  sealed_manifest: {
    artifact: string;
    sha256: string;
    created_at_utc: string;
    prediction_count: number;
    predictions_sha256: string;
    weights_sha256: string;
  } | null;
  input_files: Array<{ path: string; sha256: string; size_bytes: number }>;
  config_files: Array<{ path: string; sha256: string; size_bytes: number }>;
  outputs: OutputRecord[];
  schemas: string[];
}

export interface WetlabAssay {
  assay_id: string;
  compound_id: string;
  cell_line_id: string;
  protocol_id: string;
  ic50_uM: number | string | null;
  max_dose_uM: number | string | null;
  is_censored: boolean;
  censoring_direction: string | null;
  n_replicates: number | null;
  viability_mean: number | string | null;
  viability_sd: number | string | null;
  rescue_control_status: string;
  assay_date: string | null;
  cv_pct: number | string | null;
  high_variance_warning: boolean;
  is_pending: boolean;
}

export interface WetlabDri {
  compound_id: string;
  cell_line_id: string;
  alone_assay_id: string;
  statin_assay_id: string;
  ic50_shift_uM: number | string | null;
  ic50_shift_fold: number | string | null;
  dri_kind: string;
  dri_value: number | null;
  dri_display: string;
  dri_reason: string;
}

export interface WetlabSi {
  compound_id: string;
  protocol_id: string;
  control_assay_id: string;
  tnbc_assay_id: string;
  control_cell_line_id: string;
  tnbc_cell_line_id: string;
  si_kind: string;
  si_value: number | null;
  si_display: string;
  si_reason: string;
}

export interface WetlabRevision {
  revision_id: string;
  assay_id: string;
  field: string;
  old_value: string;
  new_value: string;
  reason: string;
  author: string;
  timestamp_utc: string | null;
  git_commit: string;
}

export interface WetlabValidation {
  schema_version: string;
  blind_mode: BlindMode;
  hidden_cell: string;
  status: string;
  counts: Record<string, number>;
  assays: WetlabAssay[];
  dri: WetlabDri[];
  si: WetlabSi[];
  revisions_by_assay: Record<string, WetlabRevision[]>;
  warnings: Array<{
    severity: string;
    code: string;
    message: string;
    assay_id: string | null;
    row: number | null;
    field: string | null;
  }>;
  notes: string[];
}

export interface StaticData {
  overview: OverviewData;
  predictions: PredictionsManifestView;
  statin: StatinPayload;
  restProteins: RestProteinsPayload;
  modelEvaluation: ModelEvaluation;
  provenance: ProvenanceData;
  compounds: { compounds: CompoundRecord[] };
  wetlab: WetlabValidation;
}
