# plan.md

> **Status:** Approved implementation baseline for `v1.0-paper`
> **Sources of truth:** Product Brief v0.1, MVP Scope v1.0-paper, and the 100-question decision log including final resolutions 1–15.
> **Implementation status:** **Phase 10 — Pre-unblinding release readiness is authorised; Phase 11 (Post-unblinding reveal) remains gated until wet-lab MTT delivery and Pre-unblinding Zenodo DOI minting.** **`BLIND_MODE=ON` remains strictly enforced.** Deployment and any `BLIND_MODE=OFF` action remain unauthorised until the approved unblinding workflow.

---

## 1. Product goals

Build a public, read-only research companion for the TNBC + ferroptosis + statin paper that:

1. Makes the **temporal separation** between sealed computational predictions and wet-lab results verifiable.
2. Shows **uncertainty and a fair baseline** beside every prediction.
3. Documents **leakage and circularity** controls instead of merely claiming them.
4. Presents **statin pre-treatment, combination arithmetic, rescue controls, and IC50 shift/DRI/Bliss** in an inspectable protocol view.
5. Separates **AUC ranking** from **wet-lab IC50 verification** without conflating them.
6. Exposes **rest-protein/repurposing evidence** with source-level provenance and explicit conflicts.
7. Offers a **guarded Live Explorer** for SMILES only when the blind is off and the inference service is available.
8. Preserves every result in an **append-only, citable, archivally reproducible** record.

### Non-goals

- Clinical or diagnostic decision support.
- User accounts, RBAC, uploads, or any write API.
- Payments, subscriptions, advertising, or commercial accounts.
- A runtime relational database (no Supabase/Postgres).
- De novo DTI model training, molecular dynamics, or live docking.
- Three-or-more-drug combinations.
- 3D molecular maps or a complex interactive network editor.
- A custom scientific PDF engine.
- Analytics, tracking cookies, or advertising pixels.

---

## 2. Approved MVP scope (`v1.0-paper`)

### Must

1. Static public site with the Integrity & Provenance Header and mandatory `Research Use Only` disclaimer.
2. Sealed Predictions & Validation tab: prediction, uncertainty, baseline, split status, seal metadata, commitment hash, censored handling, wet-lab comparison.
3. `BLIND_MODE` protocol with true data absence, public manifest, verified unblinding, and append-only sealed records.
4. Statin Pre-treatment & Combinations tab: three-step timeline, IC50 Shift, DRI, Bliss, rescue controls, combination matrix.
5. Rest Proteins & Repurposing tab from build-time static extracts with side-by-side source evidence, conflict display, and CSV/JSON export.
6. Wet-lab results table with immutable `assay_id`, two-file MTT schema, right-censored values, SI interval, rescue status, `Pending` batches, and `RevisionNote` badges.
7. Print-to-PDF light theme, Okabe-Ito + icon/text semantics, keyboard access, responsive summaries, and AA accessibility checks.
8. Data validation, CI integrity gates, adversarial blind audit, commitment verifier, and one-command reproducibility script.
9. Zenodo pre-unblinding manifest DOI and post-unblinding full-release DOI.
10. Documentation set: README, DATA_SOURCES, MODEL_CARD, ETHICS_AND_LIMITATIONS, CITATION.cff/BibTeX, five-minute reviewer guide, FAQ.
11. Support channels: GitHub Issues + corresponding-author academic email.

### Should

- Live Explorer after unblinding (SMILES validation, local 2D preview, OOD banner, rate limiting).
- CSV/JSON export across tables.
- Uptime monitoring and structured, PII-free error logs.
- Citation box and acknowledgments.

### Could

- v2 proteomics integration.
- Additional ferroptosis inducers and statins.
- Additional breast-cancer cell lines.

### Won't

- Accounts, RBAC, profile management.
- User-uploaded data.
- Payments, ads, commercial accounts.
- Clinical or diagnostic recommendations.
- De novo DTI training.
- MD or live docking.
- 3+ drug combinations.
- 3D maps or a complex network editor.
- Custom PDF engine.
- Runtime database.
- Analytics or cookies.

---

## 3. Final resolutions applied

| # | Resolution | Where enforced |
|---|---|---|
| 1 | `*.vercel.app` is the primary URL; GitHub Pages is a separate static mirror documented in README; Zenodo is the permanent archive. No automatic DNS failover claim. | Section 5, Section 16 |
| 2 | During `BLIND_MODE=ON`, the HF Space is private or stopped and no `model.cbm` is uploaded. It is made public at `BLIND_MODE=OFF`. | Sections 8, 11 |
| 3 | Pre-unblinding Zenodo contains only `sealed_manifest.json`, `verify_commitment.py`, public extracts, UI, and documentation. Training code, seeds, and weights are in the final unblinded DOI. | Section 8, Section 15 |
| 4 | AUC (CTRPv2) is the computational cell-line ranking metric; IC50 (µM, MTT) is the wet-lab verification metric. They are never merged into one score. | Section 7 |
| 5 | SI is never a single number when either IC50 is right-censored. Show `SI ≥ X`, `SI ≤ X`, or `Indeterminate`. | Section 7.5 |
| 6 | Wet-lab data is split into `mtt_measurements.csv` and `mtt_summary.csv`, linked by immutable `assay_id`. | Section 7.7 |
| 7 | Each data source's licence is audited in `DATA_SOURCES.md`; non-redistributable sources ship as download/processing scripts only. | Section 7.8 |
| 8 | Supervisor approval for unblinding is enforced by GitHub Environment `production-unblind` with Required Reviewers and 2FA. | Section 10 |
| 9 | Structured error logs may contain timestamp, path, HTTP status, latency, error class, and model version. IP and SMILES are forbidden. Retention: 7 days. | Section 12 |
| 10 | UptimeRobot checks every 5 minutes during active peer review and every 12 hours after review. Response target: 24 hours during review. | Section 12 |
| 11 | Capacity is tested at 5 / 10 / 20 concurrent requests; target 10 concurrent at `p95 ≤ 2.0 s` after warm-up; rate limit 20 requests/minute per IP. | Section 13 |
| 12 | Accessibility combines Lighthouse/axe ≥ 95 with manual keyboard, Orca/NVDA/VoiceOver, 200% zoom, and monochrome-print checks. | Section 13 |
| 13 | The paper URL points to an immutable `v1.0-paper` deployment alias; later versions use a separate preview URL. | Section 16 |
| 14 | Effort and schedule are re-baselined after Phase 0; the earlier 40–60 hour estimate is not accepted as a planning baseline. | Section 4, Section 17 |
| 15 | Potency direction invariant: lower IC50 (µM) and lower AUC = stronger potency = Rank #1. Censored values are pinned to the bottom with `rel = 0`. NDCG uses the non-negative shifted relevance in Section 7.4 (`s_i = -AUC` or `pIC50`; `rel_i = s_i - s_min + 1`). DRI and SI > 1 indicate improvement. | Section 7 |

---

## 4. Current baseline and planning constraints

- **Workspace:** `/home/abdallah/Abdallah/Projects/TNBC`.
- **`v1.2.6` baseline:** Not imported. The workspace was empty on 2026-12-11, and the user confirmed a greenfield build. No files, schemas, or assumptions are carried over from the old folder.
- **Budget:** zero-cost cloud only. No paid VPS, database, inference, or analytics.
- **Primary URL:** `*.vercel.app` (exact project name `TBD`).
- **Mirror:** GitHub Pages at a separate URL, documented manually. It is not a DNS failover.
- **Archive:** Zenodo DOI (pre-unblinding manifest snapshot; post-unblinding full release).
- **Inference:** Hugging Face Spaces free CPU tier, 16 GB RAM target, FastAPI + RDKit + CatBoost/Random Forest. Private/stopped during blind mode.
- **Language:** English / LTR only in `v1.0-paper`.

### Zero-cost stack

| Layer | Choice | Notes |
|---|---|---|
| Static frontend | **Vercel** (`*.vercel.app`) | CDN, automatic SSL. No custom domain in v1.0. |
| Static mirror | **GitHub Pages** | Separate URL, documented in README. |
| Inference | **Hugging Face Spaces**, free CPU | FastAPI + RDKit + model; private/stopped during blind. |
| Source control / CI | **GitHub** + GitHub Actions | Read-only product; Git is the only write path. |
| Archive | **Zenodo** | Pre-unblinding manifest DOI; final full-release DOI. |
| Database | **None** | JSON/Parquet build artefacts only. |
| Accounts / payments / analytics | **None** | Explicitly out of scope. |

---

## 5. Architecture

### 5.1 System context

```text
Reviewer / reader browser
        |
        v
[Vercel static site] ---- fetch ----> [static JSON/CSV/Parquet artifacts]
        |
        | (only after BLIND_MODE=OFF, live inference)
        v
[HF Space: FastAPI + RDKit + model]  <--- private/stopped while BLIND_MODE=ON

GitHub repository
   |-- GitHub Actions: validate, test, audit, build, deploy
   |-- GitHub Environment "production-unblind" (supervisor approval + 2FA)
   |-- GitHub Pages static mirror (separate URL, manual)
   |-- Zenodo pre-unblinding DOI (manifest + verify + public extracts + UI/docs)
   |-- Zenodo final DOI (full code + weights + seeds + data + Dockerfile)
   |-- gitignored private_sealed/ (lead researcher + encrypted supervisor backup)
```

### 5.2 Components

1. **Static web application**
   - TypeScript UI, static build output, no server-side rendering requirement.
   - Approved stack: Vite + React + TypeScript + Tailwind CSS. Static output on Vercel; no SSR.
   - Routing: URL query parameters for the four tabs (`?tab=predictions|statin|proteins|explorer`); no client-side router. Utility pages remain static paths.
   - Styling uses the tokens in `design.md`; no external font CDN.
   - Charts are custom SVG or a lightweight local chart component; every chart has a table equivalent.
   - 2D molecule preview uses a bundled `SmilesDrawer` build.

2. **Shared domain library (`src/`)**
   - Types, schema validation, potency ranking, SI interval logic, censoring, formatting, and data loaders.
   - No network calls from pure scientific functions.

3. **Static data pipeline**
   - Python scripts validate raw extracts, compute derived tables, and emit UI-ready JSON plus archival Parquet/CSV.
   - Deterministic ordering and stable IDs.

4. **Inference service (`services/inference/`)**
   - FastAPI, Uvicorn, RDKit, model runtime, Pydantic validation.
   - Single endpoint `POST /api/v1/infer`.
   - No database, no user state, no request-body logging.

5. **Audit and reproducibility scripts (`scripts/`)**
   - `audit_blind.py`
   - `verify_commitment.py`
   - `validate_wetlab.py`
   - `reproduce_all.sh`

6. **CI/CD**
   - GitHub Actions.
   - Environment-gated unblinding.
   - Vercel deployment alias.
   - Zenodo deposits are manual or token-gated (`TBD`).

### 5.3 Runtime principles

- **No runtime database.** All read data is precomputed at build time.
- **No write API.** The UI has no create/update/delete operation.
- **No accounts or RBAC.** Public read-only access.
- **Fail closed on integrity.** A manifest/hash mismatch blocks data views.
- **Fail static on inference.** If HF is down, the static site remains fully usable.
- **No secrets in the frontend.** HF and deploy tokens stay server-side/CI-side.

---

## 6. Repository structure

```text
TNBC/
├── app/                         # Static frontend application
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── main.tsx
│   ├── public/
│   │   └── data/                # BLIND_MODE=ON artifacts only; commit after audit_blind.py passes
│   └── index.html
├── src/                         # Shared domain logic (TypeScript and/or Python)
│   ├── domain/
│   │   ├── potency.ts
│   │   ├── censoring.ts
│   │   ├── si.ts
│   │   └── types.ts
│   └── schemas/                 # SINGLE SOURCE OF TRUTH (JSON Schema)
│       ├── sealed_manifest.schema.json
│       ├── prediction.schema.json
│       ├── wetlab_measurement.schema.json
│       ├── wetlab_summary.schema.json
│       ├── revision_note.schema.json
│       └── rest_protein.schema.json
├── services/
│   └── inference/               # FastAPI + RDKit + model service
│       ├── app/
│       ├── Dockerfile
│       └── requirements.lock
├── data/
│   ├── raw/                     # External/raw inputs (gitignored except registry/templates)
│   ├── public/                  # Curated extracts, Parquet, sealed_manifest.json
│   ├── wetlab/                  # mtt_measurements.csv, mtt_summary.csv, revision_notes.csv
│   └── unblinded/               # Revealed predictions after BLIND_MODE=OFF
├── private_sealed/              # GITIGNORED. Never committed.
├── scripts/
│   ├── prepare_data.py
│   ├── audit_blind.py
│   ├── verify_commitment.py
│   ├── validate_wetlab.py
│   └── reproduce_all.sh
├── tests/
│   ├── unit/
│   ├── scientific/
│   ├── adversarial/
│   ├── api/
│   └── fixtures/
├── docs/
│   ├── DATA_SOURCES.md
│   ├── MODEL_CARD.md
│   ├── ETHICS_AND_LIMITATIONS.md
│   ├── REVIEWER_GUIDE.md
│   └── FAQ.md
├── config/
│   ├── model_rules.yaml
│   └── site.yaml
├── .github/
│   └── workflows/
├── design.md
├── plan.md
├── AGENTS.md
├── README.md
├── CITATION.cff
└── .gitignore                   # private_sealed/, data/raw/, data/unblinded/, mapping keys, weights, secrets
```

Rules:

- `private_sealed/` is never committed, never uploaded to the public HF Space, and never included in the pre-unblinding Zenodo deposit.
- `data/unblinded/` exists only after the approved unblinding workflow.
- `src/schemas/*.json` is the single source of truth for data contracts, validated by both TypeScript (Vite/React) and Python (`prepare_data.py`, `validate_wetlab.py`). Do not duplicate schema definitions in either language.
- Any scientific, statistical, or ranking calculation implemented in both TypeScript and Python (including potency transforms, NDCG, and SI intervals) must pass the exact same Golden Dataset Fixture in Phase 1.
- `app/public/data/` stores only `BLIND_MODE=ON` artifacts generated by `prepare_data.py`. It may be committed only after `audit_blind.py` passes; CI runs `audit_blind.py` on every push.
- Raw inputs (`data/raw/`), unblinded outputs (`data/unblinded/`), mapping keys, model weights, and secrets are excluded by `.gitignore`.

---

## 7. Data model and scientific rules

### 7.1 Entities

| Entity | Key fields | Notes |
|---|---|---|
| `PaperStudy` | `study_id`, `title`, `paper_doi`, `version` | One row for v1.0-paper. |
| `ModelVersion` | `model_version`, `git_commit`, `training_data_hash`, `feature_snapshot_hash`, `created_at_utc`, `metrics` | Immutable after release. |
| `SealedPrediction` | `prediction_id`, `entity_id`, `cell_line_id`, `protocol_id`, `model_version`, `feature_snapshot_hash`, `metric`, `prediction_value`, `uncertainty_low`, `uncertainty_high`, `baseline_value`, `split_status`, `sealed_at_utc`, `commitment_sha256`, `status` | `status` = `sealed` / `revealed` / `superseded`. |
| `Intervention` | `entity_id`, `name`, `type`, `smiles`, `chembl_id`, `pubchem_cid` | Single agent, combination, or statin pre-treatment. |
| `Combination` | `combination_id`, `component_entity_ids`, `ratios`, `schedule` | Components link to `Intervention`. |
| `CellLine` | `cell_line_id`, `name`, `tissue`, `depmap_model_id`, `expression_snapshot_hash` | `ModelID` refers to the cell-line model identifier. |
| `Protocol` | `protocol_id`, `type`, `statin_pretreat_hours`, `inducer_id`, `rescue_agent_id`, `dose_range`, `readout` | `type` = `single_agent` / `simultaneous_combo` / `sequential_statin_pretreatment`. |
| `AssayResult` | `assay_id`, `entity_id`, `cell_line_id`, `protocol_id`, `ic50_uM`, `max_dose_uM`, `is_censored`, `censoring_direction`, `n_replicates`, `viability_mean`, `viability_sd`, `rescue_control_status`, `assay_date` | `assay_id` is immutable and unique. |
| `RevisionNote` | `revision_id`, `target_type`, `target_id`, `field`, `old_value`, `new_value`, `reason`, `author`, `timestamp_utc`, `git_commit` | Append-only; never deletes the original value. |
| `ProvenanceEvent` | `event_id`, `event_type`, `occurred_at_utc`, `actor`, `git_commit`, `artifact_hash`, `details` | Seal, reveal, deploy, correction, rollback. |

### 7.2 Canonical prediction key

```text
(entity_id, cell_line_id, protocol_id, model_version, feature_snapshot_hash)
```

`entity_id` is the stable identifier of the intervention or combination. The key must be unique; duplicates fail validation.

### 7.3 AUC vs IC50

| Metric | Source | Role | Direction |
|---|---|---|---|
| `AUC` | CTRPv2 / computational dose-response | Cell-line ranking and Spearman/NDCG | Lower AUC = stronger potency |
| `IC50 (µM)` | MTT wet-lab | Wet-lab verification and IC50 Shift/DRI | Lower IC50 = stronger potency |

They are separate fields, separate tables, and separate axes. Never average them or present a combined "score".

### 7.4 Potency direction and ranking

```text
rank = ascending(metric)              # lower value -> Rank #1
pIC50 = -log10(IC50_uM)
s_i = -AUC  or  s_i = pIC50            # continuous potency score

# Observed (uncensored) rows:
s_min = min_{j in observed} s_j
rel_i = s_i - s_min + 1                # >= 1

# Right-censored rows (IC50 > max_dose_uM):
rel_i = 0                             # worst rank and relevance
```

- `rel_i` is the deterministic non-negative NDCG relevance. The shift by `s_min` guarantees `rel_i >= 0` for standard DCG/NDCG even when `-AUC < 0` or `IC50 > 1 µM` (`pIC50 < 0`).
- Default table sort: ascending by the selected potency metric.
- `Rank #1` is the lowest IC50 or AUC.
- Right-censored `IC50 > max_dose_uM` rows are pinned to the bottom and labelled `Censored (unranked)`.
- For rank-based metrics (Spearman/NDCG), censored rows receive the worst rank/relevance (`rel_i = 0`), never a favourable one.
- `DRI = IC50_alone / IC50_with_statin`; `DRI > 1` = sensitization.
- `SI = IC50_control / IC50_TNBC`; `SI > 1` = selectivity toward TNBC.

### 7.5 Censored SI

Let `C` be the control IC50 and `T` the TNBC IC50, `M` the maximum tested dose.

| Case | Display |
|---|---|
| Both observed | Point `SI = C/T` with CI if available |
| Control right-censored (`C > M`) | `SI ≥ X` where `X = M/T` |
| TNBC right-censored (`T > M`) | `SI ≤ X` where `X = C/M` |
| Both right-censored | `SI Indeterminate` |
| SI interval crosses 1.0 | `SI Indeterminate` (do not claim selectivity) |

The `≥` / `≤` display is a conservative presentation of the underlying strict inequality. The Methods page explains this.

### 7.6 Split status

- `Seen`: in the training data.
- `Held-out`: not used in training, used for evaluation.
- `Prospective`: sealed before the wet-lab result; the strongest claim.
- `OOD (Unseen SMILES)`: chemistry outside the validated similarity space (`Tanimoto < 0.4`, config-driven).

`Seen` is not a validation claim. `Prospective` requires a verified pre-wet-lab timestamp.

### 7.7 Wet-lab schema

#### `data/wetlab/mtt_measurements.csv` (long/raw)

| Column | Required | Notes |
|---|---|---|
| `assay_id` | yes | Immutable, e.g. `EXP-001`. |
| `replicate_id` | yes | `1..n`. |
| `dose_uM` | yes | µM only. |
| `raw_od` | yes | Raw optical density. |
| `normalized_viability_pct` | yes | DMSO control = 100%. |
| `plate_id` | optional | Facilitates wet-lab entry. |
| `well_id` | optional | Plate coordinate. |
| `operator` | optional | Human or initials. |
| `instrument` | optional | Plate reader ID. |
| `measurement_date_utc` | yes | ISO-8601 UTC. |
| `notes` | optional | Free text; never used for numeric parsing. |

#### `data/wetlab/mtt_summary.csv` (derived)

| Column | Required | Notes |
|---|---|---|
| `assay_id` | yes | Primary key; unique. |
| `compound_id` | yes | Links to `Intervention.entity_id`. |
| `cell_line_id` | yes | Links to `CellLine`. |
| `protocol_id` | yes | Links to `Protocol`. |
| `ic50_uM` | nullable | Null when not fitted. |
| `max_dose_uM` | yes | Required for censoring interpretation. |
| `is_censored` | yes | Boolean. |
| `censoring_direction` | when censored | `right` (or `left` if ever supported). |
| `n_replicates` | yes | `n=3` expected. |
| `viability_mean` | yes | Percent of DMSO. |
| `viability_sd` | yes | Standard deviation. |
| `rescue_control_status` | yes | `pass` / `fail` / `not_applicable` / `pending`. |
| `assay_date` | yes | ISO-8601. |
| `operator` | optional | Kept out of required schema for wet-lab convenience. |
| `plate_id` | optional | Same reason. |
| `instrument` | optional | Same reason. |
| `cv_pct` | derived | Computed by validation. |
| `high_variance_warning` | derived | `true` if `cv_pct > 20`. |

#### `data/wetlab/revision_notes.csv` (append-only)

```text
revision_id, assay_id, field, old_value, new_value, reason, author, timestamp_utc, git_commit
```

#### Validation rules

Hard fail (blocks build):

- Unit is not `µM`.
- Non-censored `ic50_uM <= 0`.
- Duplicate `assay_id`.
- Missing required field.
- `is_censored=true` without `max_dose_uM` or `censoring_direction`.
- `assay_id` referenced by a revision note does not exist.

Soft warning (badge only, does not block):

- `CV > 20%` (High Variance Warning).
- `viability_sd > viability_mean`.
- Rescue control missing or `fail` (mechanistically unconfirmed).
- Incomplete batch (`Pending`).

`Z'-factor` is not required and is not used as a gate for manual MTT experiments.

### 7.8 Static extracts and licence audit

`data/public/rest_proteins.parquet` is one row per source evidence item, not a merged claim:

```text
intervention_id, protein_id, protein_name, relation_type,
source (ChEMBL | OpenTargets | L1000), source_version,
evidence_type, evidence_score, disease_id, disease_name,
retrieved_at_utc, license_ref, source_record_url
```

`docs/DATA_SOURCES.md` records for each source:

- Name, version, retrieval date.
- Licence and redistribution permission.
- Citation.
- Whether the curated extract may be redistributed.
- If not: the download/processing script path instead of the data.

## 8. Commit-Reveal `BLIND_MODE` protocol

### 8.1 Artefacts

| Artefact | Location while blind | Public? |
|---|---|---|
| Explicit predictions payload | `private_sealed/predictions.json` | Never |
| 256-bit nonce | `private_sealed/nonce.txt` | Never |
| Model weights | `private_sealed/model.cbm` | Never |
| Manifest with hashes | `data/public/sealed_manifest.json` | Yes |
| Verification script | `scripts/verify_commitment.py` | Yes |
| Public data extracts | `data/public/` | Yes, subject to licence |
| UI and docs | `app/`, `docs/` | Yes |

### 8.2 Canonicalisation

```text
canonical_json = json.dumps(
    payload,
    sort_keys=True,
    separators=(",", ":"),
    ensure_ascii=False
)
```

- UTF-8 encoding.
- Numbers are quantised to 6 decimal places and serialised as decimal strings to avoid cross-language float ambiguity. This is equivalent in intent to `round(x, 6)` but deterministic across implementations.
- `predictions_sha256 = SHA-256(nonce_bytes || canonical_json_bytes)`.
- `weights_sha256 = SHA-256(model.cbm bytes)`.

### 8.3 Manifest schema

```json
{
  "schema_version": "1.0",
  "created_at_utc": "2026-12-11T00:00:00Z",
  "model_version": "v1.0-paper",
  "feature_snapshot_hash": "sha256:...",
  "predictions_sha256": "...",
  "weights_sha256": "...",
  "canonicalization": "json-sorted-keys-utf8-compact-numbers-6dp",
  "git_commit_at_seal": "...",
  "paper_study_id": "..."
}
```

The nonce is **not** in the manifest.

### 8.4 Seal procedure

1. Freeze the prediction payload and model weights.
2. Generate a 256-bit nonce with a cryptographically secure RNG.
3. Canonicalise and hash predictions; hash the weights file.
4. Write `sealed_manifest.json`.
5. Commit only permitted public artefacts.
6. Create an annotated tag (`v1.0-paper-sealed`).
7. Deposit the pre-unblinding snapshot in Zenodo.
8. Store `private_sealed/` with the lead researcher and an encrypted copy with the supervisor.

### 8.5 Threat model (adopted)

`BLIND_MODE` protects against the wet-lab operators, peer reviewers, and public viewers. It is intended to hide explicit predictions and weights from:

- the wet-lab team,
- peer reviewers,
- the public.

The Principal Investigator and the academic supervisor retain privileged unblinded access to `private_sealed/` for custody, verification, and emergency recovery. If the intent ever changes to hide predictions from those holders too, the protocol needs a third-party escrow and a different design.

### 8.6 Pre-unblinding archive contents

The pre-unblinding Zenodo DOI contains exactly:

- `sealed_manifest.json` (double hash + timestamp).
- `scripts/verify_commitment.py`.
- Public extracts permitted by licence.
- UI and documentation.

It does **not** contain:

- Explicit predictions.
- Model weights.
- Training code that reproduces the sealed predictions.
- Training seeds.
- `private_sealed/` contents.

This means the pre-unblinding DOI is verifiable but intentionally **not** a full rebuild source. The final unblinded DOI is the reproducible package.

### 8.7 Unblinding workflow

| Step | Actor | Action | Gate |
|---|---|---|---|
| 1 | Wet-lab team | Deliver final `mtt_measurements.csv` / `mtt_summary.csv` | Complete batches |
| 2 | Research team + supervisor | Review CV, rescue controls, units, censoring | Scientific approval |
| 3 | Maintainer | Open PR `unblind: v1.0-paper` moving predictions to `data/unblinded/`, setting `BLIND_MODE=OFF`, adding `UNBLIND_RECORD.md` | PR |
| 4 | CI | Run `validate_wetlab.py`, `verify_commitment.py`, `audit_blind.py` (pre-check), pytest | All pass |
| 5 | Supervisor | Approve GitHub Environment `production-unblind` (Required Reviewer + 2FA) | Human gate |
| 6 | Maintainer | Merge and create annotated tag `v1.0-paper-unblinded` | 2-person effect |
| 7 | Maintainer | Deploy immutable Vercel alias `v1.0-paper` | Release |
| 8 | Maintainer | Make HF Space public and publish weights in the approved post-unblinding step | Separate approval |
| 9 | Team | Post-deploy verification and Zenodo final DOI | Go/No-Go |

No admin bypass of the environment protection rules. No `BLIND_MODE=OFF` commit without supervisor approval.

### 8.8 Verification

`scripts/verify_commitment.py`:

1. Reads the revealed payload and nonce from `data/unblinded/`.
2. Recomputes canonical JSON.
3. Recomputes `predictions_sha256`.
4. Recomputes `weights_sha256` from the released `model.cbm`.
5. Compares both with `sealed_manifest.json`.
6. Exits non-zero and prints `INTEGRITY MISMATCH` on any difference.

---

## 9. API contract

### 9.1 Endpoint

```http
POST /api/v1/infer
Content-Type: application/json
```

Available only when `BLIND_MODE=OFF` and the HF Space is public/running. During blind mode the service is private/stopped and the UI disables the tab.

### 9.2 Request

```json
{
  "smiles": "CC(=O)OC1=CC=CC=C1C(=O)O",
  "cell_line_id": "MDA-MB-231",
  "model_version": "v1.0-paper",
  "drug_id": "optional-known-drug-id"
}
```

### 9.3 Response `200`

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

No sealed prediction, no wet-lab value, no weights, and no training data are returned.

### 9.4 Errors

| Status | Code | Meaning |
|---|---|---|
| `400` | `INVALID_SMILES` | RDKit cannot parse the input. |
| `400` | `INPUT_TOO_LARGE` | Length/heavy atoms/molecular weight exceeds limits. |
| `404` | `UNKNOWN_MODEL_VERSION` | No fallback. |
| `422` | `MISSING_CELL_EXPRESSION` | Cell line has no expression profile. |
| `422` | `UNSUPPORTED_CELL_LINE` | Cell line not in the model's supported set. |
| `429` | `RATE_LIMITED` | Includes `Retry-After`. |
| `503` | `BLIND_MODE_ACTIVE` | Inference disabled during blind mode. |
| `503` | `MODEL_UNAVAILABLE` | HF container sleeping/failed. |
| `500` | `INTERNAL_ERROR` | No stack trace or payload in the response. |

Error envelope:

```json
{
  "error": {
    "code": "UNKNOWN_MODEL_VERSION",
    "message": "The requested model version is not available.",
    "request_id": "random-opaque-id"
  }
}
```

`request_id` is random per request and is not derived from IP or SMILES.

### 9.5 Validation and resource limits

- `SMILES` length ≤ 500 characters.
- Valid UTF-8 / ASCII.
- Heavy atoms ≤ 100.
- Molecular weight ≤ 1500 Da.
- RDKit parsing and descriptor computation in an isolated subprocess with a 3-second timeout.
- Overall request timeout: 5 seconds.
- Request body size limit (`TBD`, e.g. 8 KB).
- `Tanimoto < 0.4` sets `ood_flag=true`; it does not by itself refuse inference unless `config/model_rules.yaml` says so.
- CORS restricted to the official site origin and `localhost` for development. No credentials.
- In-memory IP rate limit: 20 requests/minute per IP (approved starting threshold; revisit only if the capacity test shows a problem). No IP is written to disk.

### 9.6 Privacy and logging

Allowed structured error fields:

```text
timestamp_utc, path, http_status, latency_ms, error_class, model_version
```

Forbidden:

- IP address.
- SMILES string or any molecule-derived value.
- Request body.
- User agent (unless aggregated and non-identifying; `TBD`).
- Cookies or fingerprinting.

Retention: 7 days for error logs. No analytics, no cookies, no third-party tracking.

### 9.7 Health endpoint

```http
GET /health
```

Returns `{"status":"ok","blind_mode":"ON|OFF","model_version":"...","timestamp_utc":"..."}` with no sensitive data. During blind mode the service is not public.

---

## 10. Workflows and environment variables

### 10.1 Environment variables

| Variable | Where | Purpose | Default |
|---|---|---|---|
| `BLIND_MODE` | build + inference | Seal/reveal gate | `ON` if unset (fail closed) |
| `GIT_COMMIT` | build | Provenance footer/header | required at release |
| `GIT_TAG` | build | Provenance footer/header | required at release |
| `BUILD_TIMESTAMP_UTC` | build | Printed timestamp | generated at build |
| `MODEL_VERSION` | build + inference | Model identifier | required |
| `MODEL_PATH` | inference only | Private model artefact | `private_sealed/model.cbm` locally; container secret in HF |
| `FEATURE_SNAPSHOT_HASH` | build + inference | Feature contract | required |
| `ALLOWED_ORIGINS` | inference | CORS allow-list | official site + localhost |
| `RATE_LIMIT_PER_MINUTE` | inference | In-memory limit | `20` |
| `RDKIT_TIMEOUT_SECONDS` | inference | Subprocess timeout | `3` |
| `MAX_SMILES_LENGTH` | inference | Input limit | `500` |
| `MAX_HEAVY_ATOMS` | inference | Input limit | `100` |
| `MAX_MOLECULAR_WEIGHT` | inference | Input limit | `1500` |
| `OOD_TANIMOTO_THRESHOLD` | inference | OOD flag | `0.4` |
| `DEPLOY_TOKEN` | GitHub Secrets | Deployment | never in frontend |
| `HF_TOKEN` | maintainer/CI only if required | Private Space access | `TBD`; never in frontend |

No `DATABASE_URL`, no `SUPABASE_*`, no analytics keys.

### 10.2 CI jobs

1. `validate-schema` — JSON/CSV/Parquet contracts.
2. `scientific-tests` — pytest suite including leakage/permutation/metrics/golden fixture.
3. `audit-blind` — runs on every push; scans repo, Git history, source maps, API fixtures, and pre-unblinding archive contents. Deployment is blocked on failure.
4. `verify-commitment` — runs only on the unblinding PR or after reveal.
5. `build-static` — emits UI JSON and checks no sealed values.
6. `accessibility` — Lighthouse/axe on built pages.
7. `deploy-preview` — Vercel preview.
8. `deploy-production` — Vercel `v1.0-paper` alias, gated by environment.
9. `publish-hf` — manual, after `BLIND_MODE=OFF`.

---

## 11. Implementation phases

### Phase 0 — Baseline and decision lock

Deliverables:

- Confirm the greenfield baseline (no `v1.2.6` import), the approved frontend stack, and the query-parameter routing.
- Confirm HF private-Space feasibility and the adopted threat model.
- Confirm exact Vercel project name.
- Confirm data-source licences.

Exit criteria:

- Written decision record for the above.
- No unresolved blocker for Phase 1.

### Phase 1 — Contracts and fixtures

Deliverables:

- `src/schemas/*.json` JSON Schemas for manifest, predictions, wet-lab, rest proteins, and revision notes.
- Golden dataset fixture shared by TypeScript and Python parity tests.
- TypeScript/Python shared types generated or validated from the JSON Schemas.
- Data dictionary.
- `config/site.yaml` and `config/model_rules.yaml` with centralized domain constants and thresholds (Tanimoto < 0.4, dose-censoring rules, site flags).

Exit criteria:

- Schema validation passes in both TypeScript and Python on the same fixtures.
- Duplicate-key and unit-failure tests fail correctly.
- Golden fixture parity passes for potency transforms, NDCG, and SI intervals in both languages.

### Phase 2 — Static data pipeline

Deliverables:

- `prepare_data.py`.
- `rest_proteins.parquet` with source versions.
- `DATA_SOURCES.md` licence audit.
- Deterministic build output.

Exit criteria:

- Re-running the pipeline produces identical outputs (or documented atol).
- Every source has a licence decision.

### Phase 3 — Model and scientific evaluation

Deliverables:

- AUC ranking model and IC50 calibration path.
- Baseline table.
- Conformal intervals.
- OOD rule.
- Metrics and plots data.

Exit criteria:

- Leakage/circularity audit passes.
- Label permutation test passes.
- Golden fixture passes.

### Phase 4 — Sealed manifest and blind protocol

Deliverables:

- `sealed_manifest.json` generator.
- `verify_commitment.py`.
- `audit_blind.py`.
- Encrypted custody procedure.

Exit criteria:

- Seal → reveal simulation verifies.
- Audit finds zero explicit predictions/weights in the public tree.

### Phase 5 — Static UI

Deliverables:

- Header, four tabs, utility pages.
- Potency table and range plot.
- Sealed vault, statin timeline, rest-protein table.
- Print CSS and responsive summaries.

Exit criteria:

- UI acceptance criteria in `design.md` pass.
- No sealed value in DOM/network during blind mode.

### Phase 6 — Inference service

Deliverables:

- FastAPI app, RDKit validation, model loading, `/health`.
- Dockerfile, pinned dependencies.
- HF deployment configuration (private/stopped during blind).

Exit criteria:

- API contract tests pass.
- 3 s RDKit timeout and 5 s request timeout are enforced.
- No IP/SMILES logging.

### Phase 7 — Wet-lab intake

Deliverables:

- Two-file schema templates.
- `validate_wetlab.py`.
- Revision-note flow.
- Pending batch display.

Exit criteria:

- Hard-fail and soft-warning fixtures behave as specified.
- `assay_id` is immutable in tests.

### Phase 8 — CI, audits, monitoring

Deliverables:

- GitHub Actions workflows.
- Environment `production-unblind`.
- UptimeRobot/GitHub cron.
- Structured error logs.

Exit criteria:

- All integrity gates block on failure.
- Monitoring alerts reach the maintainer.

### Phase 9 — Documentation and archive

Deliverables:

- README, MODEL_CARD, ETHICS_AND_LIMITATIONS, REVIEWER_GUIDE, FAQ, CITATION.
- Zenodo metadata.
- Pre-unblinding and final deposit manifests.

Exit criteria:

- Reviewer guide tested by an outsider.
- Archive contents match Section 8.6 and 15.

### Phase 10 — Release candidate and Go/No-Go

Deliverables:

- Release candidate `v1.0-paper-rc`.
- Completed 12-item checklist.
- Supervisor sign-off.

Exit criteria:

- All 12 launch gates pass.

### Phase 11 — `v1.0-paper` freeze and post-release

Deliverables:

- Immutable Vercel alias.
- Zenodo final DOI.
- `v1.1-revision` process.
- Erratum/incident log.

Exit criteria:

- Frozen URL resolves to the approved build.
- Rollback drill passes in 5–10 minutes.

---

## 12. Monitoring, logging, and privacy

- **UptimeRobot** (or GitHub Actions cron) checks:
  - Vercel primary URL every 5 minutes during active peer review, every 12 hours after.
  - HF `/health` only when the Space is public.
- Alerts go to the lead researcher's email. Response target: 24 hours during review; best effort otherwise.
- HF sleep is not a critical incident: the static site remains available and Live Explorer shows a clear wait state.
- Structured error logs: 7-day retention, allowed fields only (Section 9.6).
- No Sentry, no analytics, no cookies, no IP or SMILES logging.
- A GitHub Issue template asks for the commit tag, page, expected/actual behaviour, and reproduction inputs. Users are warned not to paste sensitive data.

---

## 13. Test strategy

### 13.1 Unit and integration

- Potency ranking and censoring.
- SI interval cases.
- DRI and Bliss formulas.
- Canonical JSON and commitment verification.
- Wet-lab schema validation.
- API validation and error envelope.
- UI sorting/filtering and export.

### 13.2 Scientific integrity (pytest, mandatory)

1. **Label permutation:** `n_permutations = 50` in CI. Require mean permuted `Spearman ρ ∈ [-0.10, +0.10]`, mean permuted `R² ≤ 0.05`, and the real model's score above the 95th percentile of the permuted distribution (`p < 0.05`).
2. **Leakage/circularity audit:**
   - `GroupKFold` by cell-line `ModelID` (no cell line in both train and holdout).
   - Zero `IC50`/`AUC`-derived features in the input matrix.
   - `PCA`/scaling fitted inside training folds only.
3. **Metric unit tests:** Spearman, non-negative shifted NDCG relevance (Section 7.4), Bliss, censored SI.
4. **Golden Dataset Fixture parity:** the same fixture is run by TypeScript and Python; potency transforms, NDCG, and SI intervals must match exactly (or within the documented numeric tolerance) in both. Any change fails until reviewed.

No integrity test may be skipped or `xfail`ed in CI. A performance-threshold exception requires supervisor approval and a written report.

### 13.3 Adversarial and security

- `audit_blind.py`: scans the public repository, Git history, source maps, built assets, API fixtures, and the pre-unblinding archive. Pass criterion: zero explicit prediction values and zero `model.cbm` files. The manifest hashes are allowed.
- Input fuzzing: invalid UTF-8, huge SMILES, polyglot JSON, 101 heavy atoms, MW > 1500, slow RDKit molecule.
- Subprocess timeout and memory isolation.
- XSS: molecule name and SMILES are escaped, never inserted via `innerHTML`.
- CORS and rate-limit behaviour.
- Secret scan for `DEPLOY_TOKEN`, `HF_TOKEN`, and private paths.

### 13.4 Accessibility, browser, and print

- Lighthouse and axe score ≥ 95 (WCAG 2.1 AA) on every main page.
- Keyboard-only navigation.
- 200% zoom.
- Screen reader: Orca on Linux, or NVDA on Windows / VoiceOver on macOS-Safari, covering the main tabs and tables.
- Print-to-PDF in black and white, table headers repeated, footer provenance.
- Browsers: latest Chrome, Firefox, Edge, Safari desktop; mobile viewport in Chrome/Safari.

### 13.5 Capacity

- Test 5 / 10 / 20 concurrent inference requests.
- Target: 10 concurrent requests with `p95 ≤ 2.0 s` after warm-up on the free HF CPU container.
- Record p50/p95, error rate, memory, and cold-start time.
- Rate limiter: 20 requests/minute per IP, returning `429` with `Retry-After`.
- Confirm the static site stays unaffected when inference is saturated.

### 13.6 Manual acceptance

- Five-minute reviewer walkthrough with someone outside the team.
- Supervisor reviews the methods/correction language.
- Wet-lab team reviews the protocol and CSV template.

---

## 14. CI/CD and release gates

### 14.1 Twelve-item Go/No-Go checklist

1. `pytest`, leakage audit, and label permutation pass.
2. `audit_blind.py` passes with zero findings.
3. Pre-unblinding Zenodo DOI exists and the internal clean-rebuild test passes.
4. `validate_wetlab.py` passes on the paper dataset with zero hard failures.
5. Data-source licence audit is signed.
6. HF Space is private/stopped and contains no weights during blind mode.
7. Static site works with HF offline.
8. Print-to-PDF is B&W legible and includes the disclaimer and five-minute guide.
9. Lighthouse/axe plus manual keyboard, zoom, and screen-reader checks pass.
10. Capacity p95 is recorded and the 429 threshold is configured.
11. Uptime monitoring, error logging, and support channels are live.
12. Supervisor scientific approval and lead technical sign-off are recorded.

### 14.2 Release artefacts

- Immutable Vercel deployment alias `v1.0-paper`.
- Zenodo pre-unblinding DOI.
- Zenodo final DOI.
- Git tag `v1.0-paper`.
- `CHANGELOG.md` entry.
- Archived static mirror on GitHub Pages (separate URL).

---

## 15. Archive, reproduction, and versioning

### Pre-unblinding DOI

- `sealed_manifest.json`
- `verify_commitment.py`
- Public extracts
- UI and documentation

### Final unblinded DOI

- Static UI (HTML/JSON)
- Curated data (CSV/Parquet)
- Full source code
- Training code and seeds
- `model.cbm`
- Dockerfile and dependency lock
- `verify_commitment.py`
- Reproduction instructions

### Reproducibility

`scripts/reproduce_all.sh`:

1. Install pinned dependencies.
2. Prepare public extracts.
3. Train the model with fixed seeds.
4. Generate predictions.
5. Run the leakage/permutation/metrics audit.
6. Emit UI data.

Tolerance: `atol = 1e-5` for numeric comparisons. Bit-exact reproducibility is preferred but not required across CPU architectures; differences must be documented.

### Versioning

- `v1.0-paper`: frozen during peer review.
- `v1.1-revision`: separate preview URL; the original stays visible.
- `v2.0`: post-paper expansion.
- Never rewrite the `v1.0-paper` tag or deployment.

---

## 16. Freeze, backup, rollback, and incident response

### Freeze

- The paper URL points to the immutable `v1.0-paper` Vercel alias.
- The Zenodo DOI is frozen at submission.
- No model, data, or UI change under reviewers.
- A visible banner states the frozen version and links to the changelog.

### Backup

- Encrypted `private_sealed/` copy with the lead researcher.
- Encrypted synchronised copy with the supervisor.
- Public repository archived by GitHub and Zenodo.
- Backup restore drill before submission.
- `TBD`: whether a third offline copy is required.

### Rollback

- Vercel retains immutable previous deployments.
- Revert via Vercel dashboard or `git revert`; target 5–10 minutes.
- HF Space can be stopped independently; the static site remains.
- GitHub Pages mirror can be updated manually.

### Incident response

- Technical incident: fix, document in `CHANGELOG.md`, redeploy.
- Scientific error: supervisor exercises **Stop-the-Line**; affected result suspended; Erratum Banner; journal notified if required.
- Integrity mismatch: block the data view, preserve logs (PII-free), contact maintainer, do not cite the page.
- Leak of sealed material: treat as a security incident; preserve evidence, notify supervisor, decide on re-seal or disclosure.
- Incident log is kept in the repository (`docs/INCIDENTS.md`, `TBD`).

---

## 17. Risks and mitigations

| Risk | Severity | Mitigation | Residual |
|---|---|---|---|
| `v1.2.6` baseline not imported | Low | Greenfield build confirmed; no legacy assumptions | None, but re-estimate effort |
| No custom domain / no automatic failover | Medium | Document GitHub Pages mirror + Zenodo | Link may change if Vercel dies |
| HF free tier sleeps or is limited | Medium | Static-only fallback; clear wait state | Live Explorer unavailable |
| HF Space exposes weights during blind | Critical | Private/stopped; no weights uploaded until unblinding | Platform configuration must be verified |
| Pre-unblinding code/seeds allow regeneration | High | Pre-unblinding archive excludes training code/seeds/weights | Determined reviewer with full public data may still retrain if code is later released |
| Censored SI misinterpreted | High | Interval display; Methods explanation | Reader misunderstanding |
| Data licence violation | High | Per-source audit; script-only for restricted sources | Legal review still needed |
| Supervisor approval bypass | High | GitHub Environment; no admin bypass; 2FA | Account compromise |
| No production logs | Medium | PII-free structured error logs, 7 days | Intermittent failures harder to diagnose |
| Capacity underestimation | Medium | 5/10/20 load test; 429 from measured p95 | Free-tier variance |
| Accessibility gaps | Medium | Automated + manual + screen reader | Browser/screen-reader matrix `TBD` |
| Effort estimate too low | High | Re-baseline after Phase 0 | Scope growth |
| Two sealed backups insufficient | Medium | Restore drill; consider third copy | Catastrophic loss remains possible |

---

## 18. Open items / TBD

### Resolved on 2026-12-11

1. **`v1.2.6`:** no import; greenfield build from this repository's documents.
2. **Frontend:** Vite + React + TypeScript + Tailwind CSS.
3. **Routing:** URL query parameters for the four tabs; no client-side router.
4. **HF Space:** private or unpublished with no weights during `BLIND_MODE=ON`; public only at `BLIND_MODE=OFF`.
5. **Permutation test:** 50 permutations; mean `Spearman ρ ∈ [-0.10, +0.10]`; mean `R² ≤ 0.05`; real score above the 95th percentile (`p < 0.05`).
6. **Capacity:** target 10 concurrent, `p95 ≤ 2.0 s` after warm-up; rate limit 20/minute per IP.
7. **Accessibility:** Lighthouse/axe ≥ 95, keyboard navigation, Orca/NVDA/VoiceOver, 200% zoom, monochrome print.
8. **Data licence audit:** mandatory in Phase 1/2 before any Zenodo deposit; documented in `DATA_SOURCES.md`; restricted sources ship as scripts only.
9. **Threat model:** adopted. Blinding protects against wet-lab operators, peer reviewers, and public viewers; the Principal Investigator and supervisor retain privileged unblinded access.
10. **NDCG relevance:** non-negative shifted relevance, Section 7.4; right-censored rows receive `rel = 0` and the worst rank.
11. **Blinded public data:** `app/public/data/` contains only `BLIND_MODE=ON` artifacts from `prepare_data.py`; it is committed only after `audit_blind.py` passes, and CI runs the audit on every push.
12. **Phase 1 configs:** `config/site.yaml` and `config/model_rules.yaml` are Phase 1 deliverables.

### Remaining

1. Exact Vercel project name and primary URL.
2. Per-source licence outcomes once the actual data files are supplied.
3. Third sealed-backup decision.
4. HF private-Space availability on the free tier; fallback is no HF deployment until unblinding.
5. Final Safari print-footer behaviour.

---

## 19. Measurable acceptance criteria

- `audit_blind.py` exits `0` with zero findings before release.
- `verify_commitment.py` exits `0` after the reveal; a tampered payload exits non-zero with `INTEGRITY MISMATCH`.
- `validate_wetlab.py` exits `0` on the paper dataset with zero hard failures.
- `reproduce_all.sh` reproduces numerical outputs within `atol = 1e-5`.
- Label permutation meets the approved tolerance.
- Leakage audit confirms in-fold PCA/scaling and zero label-derived features.
- The UI shows no sealed value in DOM or network during `BLIND_MODE=ON`.
- Potency tables sort ascending with censored rows pinned to the bottom.
- SI is never a point estimate when either IC50 is censored.
- Print-to-PDF is B&W legible with commit/tag + UTC timestamp + disclaimer.
- Lighthouse accessibility ≥ 95 and axe 0 serious/critical issues, plus manual keyboard/zoom checks.
- The static site remains fully usable with HF Space stopped.
- The five-minute reviewer walkthrough succeeds with an outsider.
- All 12 Go/No-Go gates are signed before `v1.0-paper`.

---

## 20. Approval

This plan is approved for `v1.0-paper`. **Phase 10 — Pre-unblinding release readiness is authorised; Phase 11 (Post-unblinding reveal) remains gated until wet-lab MTT delivery and Pre-unblinding Zenodo DOI minting.** **`BLIND_MODE=ON` remains strictly enforced**; deployment and any `BLIND_MODE=OFF` action are unauthorised until the approved unblinding workflow. Later phases start only when the preceding phase's exit criteria are met. Any change to the approved scope, data model, blind protocol, potency direction, SI rule, or release gates requires a written decision record.
