# Data Dictionary

> **Scope:** `v1.0-paper`
> **Status:** Phase 1 contract. This document describes the shared data contracts and mathematical invariants; it does not contain real study results.
> **Source of truth for machine contracts:** `src/schemas/*.json` (JSON Schema Draft 2020-12). If this document and a schema disagree, the schema wins and this document must be corrected.

---

## 1. Conventions

| Convention | Rule |
|---|---|
| Language | English / LTR in the product and contracts. |
| Timestamps | ISO-8601 UTC, ending in `Z` (e.g. `2026-12-11T14:05:00Z`). |
| Concentration | `µM` (micromolar). Column names end in `_uM`. An optional `unit` field, when present, must be exactly `µM`. |
| AUC | CTRPv2 computational dose-response summary on its native continuous integration scale (`AUC >= 0`, not normalized to `[0, 1]`). Lower AUC = stronger potency. |
| IC50 | Wet-lab MTT half-maximal inhibitory concentration in `µM`. Lower IC50 = stronger potency. |
| Viability | Percent of DMSO control; DMSO control = `100`. |
| Molecular weight | Daltons (`Da`). |
| Hashes | Lowercase hex SHA-256. References use `sha256:<64 hex>`; raw digests use `<64 hex>`. |
| Missing values | `null` in JSON, empty field in CSV, or an explicit `Pending` / `Not available` label in the UI. Never `0` as a substitute. |
| Rounding | Canonical commitment numbers use 6 decimal places. Display uses 3 significant figures for ratios and the precision stated in `design.md` for IC50/AUC. |

---

## 2. Schema file map

| Schema | Contract | Producer | Consumers |
|---|---|---|---|
| `sealed_manifest.schema.json` | Public commit-reveal manifest | Seal script | UI, verifier, Zenodo |
| `prediction.schema.json` | One sealed prediction | Model pipeline | UI, summary builder |
| `wetlab_measurement.schema.json` | `mtt_measurements.csv` row | Wet-lab team | Validation, summary |
| `wetlab_summary.schema.json` | `mtt_summary.csv` row | Wet-lab team + validation | UI, SI/DRI cards |
| `revision_note.schema.json` | `revision_notes.csv` row | Maintainer / wet-lab lead | UI revision badges |
| `rest_protein_evidence.schema.json` | Per-source evidence item | `prepare_data.py` | Rest Proteins tab |
| `inference_request.schema.json` | `POST /api/v1/infer` body | Browser | FastAPI |
| `inference_response.schema.json` | Successful inference response | FastAPI | Browser |

Validation entry point (Python): `src.domain.schemas.validate_document`.

---

## 3. Core entities

| Entity | Key fields | Invariants |
|---|---|---|
| `PaperStudy` | `study_id`, `title`, `paper_doi`, `version` | One row for `v1.0-paper`. |
| `ModelVersion` | `model_version`, `git_commit`, `training_data_hash`, `feature_snapshot_hash`, `created_at_utc`, `metrics` | Immutable after release. |
| `SealedPrediction` | `prediction_id`, canonical key fields, `metric`, `prediction_value`, `uncertainty_low`, `uncertainty_high`, `baseline_value`, `split_status`, `sealed_at_utc`, `commitment_sha256`, `status` | Append-only; never edited after sealing. |
| `Intervention` | `entity_id`, `name`, `type`, `smiles`, `chembl_id`, `pubchem_cid` | `entity_id` is stable. A combination is an intervention with component links. |
| `Combination` | `combination_id`, `component_entity_ids`, `ratios`, `schedule` | Components reference `Intervention`. |
| `CellLine` | `cell_line_id`, `name`, `tissue`, `depmap_model_id`, `expression_snapshot_hash` | `ModelID` in DepMap is the cell-line model identifier. |
| `Protocol` | `protocol_id`, `type`, `statin_pretreat_hours`, `inducer_id`, `rescue_agent_id`, `dose_range`, `readout` | `type` is `single_agent`, `simultaneous_combo`, or `sequential_statin_pretreatment`. |
| `AssayResult` | `assay_id`, `entity_id`, `cell_line_id`, `protocol_id`, `ic50_uM`, `max_dose_uM`, `is_censored`, `censoring_direction`, `n_replicates`, `viability_mean`, `viability_sd`, `rescue_control_status`, `assay_date` | `assay_id` is immutable and unique. |
| `RevisionNote` | `revision_id`, `assay_id`, `field`, `old_value`, `new_value`, `reason`, `author`, `timestamp_utc`, `git_commit` | Append-only; never deletes the original value. |
| `ProvenanceEvent` | `event_id`, `event_type`, `occurred_at_utc`, `actor`, `git_commit`, `artifact_hash`, `details` | Seal, reveal, deploy, correction, rollback. |

### 3.1 Canonical prediction key

```text
(entity_id, cell_line_id, protocol_id, model_version, feature_snapshot_hash)
```

The key must be unique. Duplicate keys fail validation in both Python (`assert_unique_prediction_keys`) and TypeScript (`assertUniquePredictionKeys`).

---

## 4. Mathematical invariants

### 4.1 Potency direction

```text
Lower IC50 (µM) = stronger potency
Lower AUC       = stronger potency
Rank #1         = lowest value
```

- Tables sort ascending by default.
- Right-censored `IC50 > max_dose_uM` rows are pinned to the bottom and labelled `Censored (unranked)`.
- In rank-based metrics, censored rows receive the worst rank/relevance, never a favourable one.
- `AUC` and `IC50` are separate metrics. They are never averaged into one score.

### 4.2 NDCG relevance

```text
s_i   = -AUC  or  pIC50 = -log10(IC50_uM)
s_min = min(s_j) over observed rows
rel_i = s_i - s_min + 1        # observed, >= 1
rel_i = 0                     # right-censored
```

The shift guarantees non-negative relevance for standard DCG/NDCG, including when `-AUC < 0` or `pIC50 < 0` (`IC50 > 1 µM`).

### 4.3 Selectivity index (SI)

```text
SI = IC50_control / IC50_TNBC
```

| Case | Display |
|---|---|
| Both observed | `SI = C/T` (with CI if available) |
| Control right-censored (`C > M`) | `SI ≥ X`, `X = M/T` |
| TNBC right-censored (`T > M`) | `SI ≤ X`, `X = C/M` |
| Both right-censored | `SI Indeterminate` |
| SI interval crosses `1.0` | `SI Indeterminate`; do not claim selectivity |

The inequality display is a conservative presentation of the underlying strict inequality.

### 4.4 Dose reduction index (DRI)

```text
DRI = IC50_alone / IC50_with_statin
DRI > 1  -> sensitization
DRI < 1  -> no sensitization
DRI = 1  -> no change
```

DRI is not rendered as a point when either IC50 is censored.

### 4.5 Bliss independence

For inhibition effects `E_A`, `E_B` in `[0, 1]`:

```text
E_expected = E_A + E_B - E_A * E_B
delta      = E_observed - E_expected
```

`delta > 0` suggests synergy, `delta < 0` suggests antagonism, and `delta = 0` is additive. The interpretation is exploratory; no claim is made without an interval.

### 4.6 Coefficient of variation

```text
CV% = |SD / mean| * 100
CV > 20% -> High Variance Warning (soft, non-blocking)
```

`Z'-factor` is not a gate for manual MTT experiments.

---

## 5. Wet-lab contracts

### 5.1 `mtt_measurements.csv`

| Column | Type | Required | Unit / values | Notes |
|---|---|---|---|---|
| `assay_id` | string | yes | e.g. `EXP-001` | Links to summary. |
| `replicate_id` | integer | yes | `>= 1` | `n=3` expected. |
| `dose_uM` | number | yes | `µM`, `> 0` | |
| `raw_od` | number | yes | `>= 0` | Raw optical density. |
| `normalized_viability_pct` | number | yes | percent | DMSO = 100. |
| `plate_id` | string | no | | |
| `well_id` | string | no | | |
| `operator` | string | no | | |
| `instrument` | string | no | | |
| `measurement_date_utc` | string | yes | ISO-8601 UTC | |
| `notes` | string | no | | Never parsed for numbers. |
| `unit` | string | no | must be `µM` if present | The `_uM` suffix is the primary unit contract. |

### 5.2 `mtt_summary.csv`

| Column | Type | Required | Unit / values | Notes |
|---|---|---|---|---|
| `assay_id` | string | yes | unique | Immutable primary key. |
| `compound_id` | string | yes | | Links to `Intervention.entity_id`. |
| `cell_line_id` | string | yes | | Links to `CellLine`. |
| `protocol_id` | string | yes | | Links to `Protocol`. |
| `ic50_uM` | number or null | conditional | `µM` | Required and `> 0` when `is_censored=false`. |
| `max_dose_uM` | number | yes | `µM`, `> 0` | Required for censoring interpretation. |
| `is_censored` | boolean | yes | | |
| `censoring_direction` | string | when censored | `right` / `left` | |
| `n_replicates` | integer | yes | `>= 1` | `3` expected; lower values warn. |
| `viability_mean` | number | yes | percent | DMSO = 100. |
| `viability_sd` | number | yes | `>= 0` | |
| `rescue_control_status` | string | yes | `pass` / `fail` / `not_applicable` / `pending` | `fail` is a soft warning. |
| `assay_date` | string | yes | ISO date or datetime | |
| `operator` | string | no | | Wet-lab convenience field. |
| `plate_id` | string | no | | |
| `instrument` | string | no | | |
| `cv_pct` | number | yes | `>= 0` | Must match `SD/mean` within `1e-5`. |
| `high_variance_warning` | boolean | no | | Derived from `cv_pct > 20`. |
| `unit` | string | no | must be `µM` if present | |

### 5.3 Hard failures vs soft warnings

Hard fail (blocks build):

- Unit is not `µM`.
- Non-censored `ic50_uM <= 0`.
- Duplicate `assay_id`.
- Missing required field.
- `is_censored=true` without `max_dose_uM` or `censoring_direction`.
- Revision note references a missing `assay_id`.
- `cv_pct` does not match `SD/mean`.
- Uncensored IC50 exceeds `max_dose_uM`.
- Right-censored IC50 is not above `max_dose_uM` when a value is supplied.

Soft warning (badge only):

- `CV > 20%`.
- `viability_sd > viability_mean`.
- Rescue control missing or `fail`.
- Incomplete batch (`Pending`).
- `n_replicates < 3`.
- Viability outside a plausible range.

### 5.4 `revision_notes.csv`

```text
revision_id, assay_id, field, old_value, new_value, reason, author, timestamp_utc, git_commit
```

- Append-only.
- `assay_id` must exist.
- `revision_id` is unique.
- The original value remains visible in the UI.

---

## 6. Rest-protein evidence

One row per source item:

```text
intervention_id, protein_id, protein_name, relation_type,
source (ChEMBL | OpenTargets | L1000), source_version,
evidence_type, evidence_score, disease_id, disease_name,
retrieved_at_utc, license_ref, source_record_url
```

Rules:

- Sources are never merged silently.
- The UI shows `Reported`, `Not listed`, or `Contradicts` per source.
- `Not listed` is not a contradiction.
- Every row carries `source_version` and `license_ref`.
- Export includes active filters, source versions, and a generated-at timestamp.

---

## 7. Inference contracts

### Request

```json
{
  "smiles": "CC(=O)OC1=CC=CC=C1C(=O)O",
  "cell_line_id": "MDA-MB-231",
  "model_version": "v1.0-paper",
  "drug_id": "optional-known-drug-id"
}
```

Limits: `smiles` 1–500 characters, valid UTF-8/ASCII, heavy atoms ≤ 100, molecular weight ≤ 1500 Da. Server-side validation is mandatory and independent of the schema.

### Response

```json
{
  "prediction": 0.42,
  "prediction_metric": "AUC",
  "uncertainty_interval": [0.36, 0.49],
  "baseline_value": 0.51,
  "ood_flag": false,
  "split_status": "held_out",
  "model_version": "v1.0-paper",
  "feature_hash": "sha256:...",
  "disclaimer": "Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions."
}
```

Never returned: sealed predictions, wet-lab values, model weights, training data.

### Error envelope

```json
{
  "error": {
    "code": "UNKNOWN_MODEL_VERSION",
    "message": "The requested model version is not available.",
    "request_id": "random-opaque-id"
  }
}
```

`request_id` is random and not derived from IP or SMILES.

---

## 8. Sealed manifest and blind-mode representation

Manifest fields: `schema_version`, `created_at_utc`, `model_version`, `feature_snapshot_hash`, `predictions_sha256`, `weights_sha256`, `canonicalization`, `git_commit_at_seal`, `paper_study_id`.

The nonce, explicit predictions, and weights are never in the manifest.

Blind-mode display:

- Hidden cells are the literal string `[HIDDEN — BLIND_MODE=ON]`.
- Protocol metadata, model version, Git commit/tag, and seal timestamp remain visible.
- Hidden values must be absent from the DOM, network responses, source maps, and public archives.
- When `BLIND_MODE=OFF`, values are revealed with a `Revealed` badge and a verification link.

Canonical commitment:

```text
predictions_sha256 = SHA-256(nonce_bytes || canonical_json_bytes)
weights_sha256     = SHA-256(model.cbm bytes)
```

Canonical JSON: sorted keys, compact separators, UTF-8, numbers quantised to 6 decimal places and serialised as decimal strings.

---

## 9. Validation commands

```bash
python3 -m pytest
npm run typecheck
npm run test:ts
```

The same Golden Fixture (`tests/fixtures/domain/golden_cases.json`) is consumed by Python and TypeScript. Any change to a scientific transform must update both implementations and the fixture in the same change.

---

## 10. Open items

- NDCG treatment of censored rows is fixed at `rel = 0` in Phase 1; UI wording remains `TBD`.
- Whether `app/public/data/` is committed or built in CI.
- Third offline sealed backup.
- Final Safari print-footer behaviour.
- Per-source licence outcomes after raw files are supplied.
