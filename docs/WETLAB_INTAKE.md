# Wet-Lab Intake Guide

For the biology team. This guide covers the three CSV files in `data/wetlab/` and the validator.

> **Research Use Only.** This is a preclinical computational companion. It is not a clinical or diagnostic tool.

---

## 1. Before you start

- Use **µM only** for every concentration. Do not use nM, mM, µg/mL, or mg/mL.
- DMSO vehicle control = **100% viability**.
- Use **n = 3** replicates unless the assay has a documented reason otherwise.
- One row in `mtt_summary.csv` = one **assay** with an immutable `assay_id` (`EXP-001`, `EXP-002`, ...).
- Every measurement row and every revision note must reference an existing `assay_id`.
- Do not edit an old `assay_id` row. Corrections go through `revision_notes.csv`.

---

## 2. `mtt_measurements.csv` (raw, one row per replicate)

| Column | Required | Meaning |
|---|---|---|
| `assay_id` | yes | Links to the summary row. |
| `replicate_id` | yes | `1`, `2`, `3`, ... |
| `dose_uM` | yes | Dose in µM, `> 0`. |
| `raw_od` | yes | Raw optical density. |
| `normalized_viability_pct` | yes | Percent viability; DMSO = 100. |
| `plate_id` | optional | Plate identifier. |
| `well_id` | optional | Well coordinate. |
| `operator` | optional | Initials. |
| `instrument` | optional | Plate reader ID. |
| `measurement_date_utc` | yes | ISO-8601 UTC (`2026-12-01T10:00:00Z`). |
| `notes` | optional | Free text. Never parsed as a number. |
| `unit` | optional | If present, must be `µM`. |

---

## 3. `mtt_summary.csv` (one row per assay)

| Column | Required | Meaning |
|---|---|---|
| `assay_id` | yes | Immutable and unique. |
| `compound_id` | yes | Must exist in `data/public/compounds.json`. |
| `cell_line_id` | yes | Must exist in `data/public/cell_lines.json`. |
| `protocol_id` | yes | Must exist in `data/public/protocols.json`. |
| `ic50_uM` | conditional | Required and `> 0` when `is_censored=false`, unless rescue is `pending`. |
| `max_dose_uM` | yes | Highest dose tested, `> 0`. |
| `is_censored` | yes | `true` when IC50 is above `max_dose_uM`. |
| `censoring_direction` | when censored | Must be `right`. |
| `n_replicates` | yes | Usually `3`. |
| `viability_mean` | yes | Percent of DMSO. |
| `viability_sd` | yes | Standard deviation, `>= 0`. |
| `rescue_control_status` | yes | `pass`, `fail`, `not_applicable`, or `pending`. |
| `assay_date` | yes | ISO date or datetime. |
| `operator` | optional | Convenience field. |
| `plate_id` | optional | Convenience field. |
| `instrument` | optional | Convenience field. |
| `cv_pct` | derived | Recomputed by the validator; do not rely on the entered value. |
| `high_variance_warning` | derived | `true` when CV > 20%. |
| `unit` | optional | If present, must be `µM`. |

### Right-censoring

If the fitted IC50 is above the maximum tested dose:

```text
is_censored = true
max_dose_uM = <the maximum dose>
censoring_direction = right
ic50_uM = leave empty, or a value strictly above max_dose_uM
```

Never write a censored assay as if it had an exact IC50.

### Rescue controls

- `DFO` (deferoxamine) and `NAC` (N-acetylcysteine) are the rescue controls.
- `pass`: rescue reversed the effect.
- `fail`: rescue did not reverse it; the mechanism is unconfirmed.
- `pending`: the batch is incomplete.
- Missing rescue status is a warning, not a silent pass.

---

## 4. `revision_notes.csv` (append-only)

Every correction to an existing assay row:

```text
revision_id, assay_id, field, old_value, new_value, reason, author, timestamp_utc, git_commit
```

- `revision_id` is unique (`REV-001`, ...).
- `assay_id` must exist in `mtt_summary.csv`.
- `timestamp_utc` is ISO-8601 UTC.
- `git_commit` is 7–40 lowercase hex characters.
- Never delete or overwrite the old value in the summary. The revision note is the audit trail.

---

## 5. Validation

From the repository root:

```bash
.venv/bin/python scripts/validate_wetlab.py
```

Useful options:

```bash
# Fail on warnings too
.venv/bin/python scripts/validate_wetlab.py --strict-warnings

# Check that an existing assay_id row was not mutated or deleted
.venv/bin/python scripts/validate_wetlab.py --baseline-summary path/to/previous/mtt_summary.csv

# Machine-readable summary
.venv/bin/python scripts/validate_wetlab.py --json
```

Exit codes:

- `0`: valid (warnings allowed).
- `1`: hard error.
- `2`: warnings with `--strict-warnings`.

### Hard errors (block the build)

- Non-µM unit or a non-µM column.
- Uncensored `ic50_uM <= 0`, or missing IC50 when not pending.
- Duplicate `assay_id`.
- Mutated or deleted existing `assay_id` versus `--baseline-summary`.
- Missing required field or unknown `compound_id` / `cell_line_id` / `protocol_id`.
- Measurement or revision referencing an unknown `assay_id`.
- Censored row without `max_dose_uM > 0` or without `censoring_direction=right`.
- Revision note missing an audit column.

### Soft warnings (badge only by default)

- `CV > 20%` (High Variance).
- `viability_sd > viability_mean`.
- Rescue control missing or `fail`.
- Pending batch.

`Z'-factor` is **not required** and is **not** used as a validation gate for manual MTT.

---

## 6. What not to send

- Patient identifiers or clinical data.
- Concentrations in non-µM units.
- Edited historical rows.
- Screenshots instead of CSV values.
- Sealed prediction files, nonces, or model weights.
