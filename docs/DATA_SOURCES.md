# Data Sources and Licence Audit

> **Scope:** `v1.0-paper`
> **Status:** Phase 2 audit. Raw files remain in the gitignored `data/raw/` directory; this document records provenance and the redistribution decision.
> **Rule:** A source may ship as a curated extract only when its licence permits redistribution. Otherwise the repository ships the download/processing script and the raw file stays local.

---

## 1. Summary

| Source | Version | Received | Licence status | Redistribution decision |
|---|---|---|---|---|
| DepMap | Release identifier `TBD` | Yes | DepMap terms; CC BY 4.0 unless the downloaded release states otherwise (`TBD` verify) | Raw files gitignored; curated study metadata and hashes may ship with attribution |
| CTRPv2.1 | v21 | Yes | Broad Institute terms; exact release licence `TBD` verify | Raw files gitignored; median AUC aggregates and study metadata may ship with attribution |
| ChEMBL | `TBD` (not supplied) | No | ChEMBL terms (attribution/share-alike); exact version `TBD` | Script-only until licence audit is complete |
| Open Targets | `TBD` (not supplied) | No | Open Targets terms; exact version `TBD` | Script-only until licence audit is complete |
| LINCS L1000 | `TBD` (not supplied) | No | LINCS/GEO terms; exact release `TBD` | Script-only until licence audit is complete |
| Study wet-lab MTT templates | `v1.0-paper` | Templates only | Study-owned; no results included | Templates ship; results remain private until publication |

No source is relicensed by this project. The project's CC-BY-4.0 choice applies only to material the project owns and to curated data that upstream terms permit.

---

## 2. DepMap

- **Files received:** `Model.csv`, `OmicsProfiles.csv`, `OmicsExpressionTPMLogp1HumanAllGenes.csv`.
- **File metadata and checksums:** `data/raw/README.md`.
- **Retrieval date:** 2026-12-12 (from the user's incoming data).
- **Release identifier:** `TBD`; the filenames do not embed a release number.
- **Licence terms:** DepMap data is distributed under DepMap terms; the project treats it as CC BY 4.0 unless the downloaded release states otherwise. **Exact release terms must be verified before shipping any extract.**
- **Redistribution permission:** Curated study metadata (cell-line IDs, ModelID, profile IDs) and derived hashes may be redistributed with attribution if the release terms permit. The full expression matrix must not be committed to this repository.
- **Citation:** Cite the DepMap portal and the relevant DepMap publication for the release used.
- **Shipping decision:** Raw files remain local and gitignored. `data/public/cell_lines.json` ships only study-panel metadata and a snapshot hash.

## 3. CTRPv2.1

- **Files received:** `v21.data.auc_sensitivities.txt`, `v21.meta.per_compound.txt`, `v21.meta.per_cell_line.txt`, `v21._COLUMNS.txt`, `CTRPv2.1._INFORMER_SET.xlsx`.
- **File metadata and checksums:** `data/raw/README.md`.
- **Retrieval date:** 2026-12-12.
- **Release:** CTRPv2.1, v21.
- **Licence terms:** Broad Institute data terms. The exact release licence is `TBD` and must be verified. Do not assume that DepMap's licence covers CTRPv2.
- **Redistribution permission:** `TBD`. Until verified, ship only aggregates and metadata, never the raw AUC table.
- **Citation:** Cite the CTRPv2 publication and the Broad Institute data portal.
- **Shipping decision:** `data/raw/` is gitignored. `data/public/ctrpv2_auc_median.json` ships median AUC aggregates only. It contains no IC50 and is marked `auc_scale: ctrpv2_native`.
- **Scientific note:** the supplied file is an AUC-sensitivity table, not a dose-response curve table. If curve fitting is required, obtain the corresponding curves release.

## 4. ChEMBL

- **Files received:** none.
- **Expected raw input:** ChEMBL SQLite release and chemistry representations (`data/raw/README.md`).
- **Version:** `TBD`.
- **Licence terms:** ChEMBL data terms, including attribution and share-alike obligations. Verify the exact release licence before shipping any extract.
- **Redistribution permission:** `TBD`; treat as **script-only** until audited.
- **Citation:** Cite the ChEMBL database and the release used.
- **Shipping decision:** `docs/DATA_SOURCES.md` plus `scripts/prepare_data.py`; no ChEMBL rows ship until the licence decision is recorded.
- **Current output:** `rest_proteins.parquet` is empty when no audited ChEMBL extract is available.

## 5. Open Targets

- **Files received:** none.
- **Expected raw input:** target, disease, and evidence tables (`data/raw/README.md`).
- **Version:** `TBD`.
- **Licence terms:** Open Targets Platform terms; verify the exact release licence.
- **Redistribution permission:** `TBD`; treat as **script-only** until audited.
- **Citation:** Cite the Open Targets Platform and release.
- **Shipping decision:** script-only until the licence decision is recorded.
- **Current output:** no Open Targets rows ship when the source is absent.

## 6. LINCS L1000

- **Files received:** none.
- **Expected raw input:** Level-5 matrix, gene info, and signature info (`data/raw/README.md`).
- **Version:** `TBD`.
- **Licence terms:** LINCS/GEO terms; verify the exact release licence.
- **Redistribution permission:** `TBD`; treat as **script-only** until audited.
- **Citation:** Cite LINCS L1000 and the GEO accession used.
- **Shipping decision:** script-only until the licence decision is recorded.
- **Current output:** no L1000 rows ship when the source is absent.

## 7. Study wet-lab MTT templates

- **Files:** `data/wetlab/mtt_measurements.csv`, `mtt_summary.csv`, `revision_notes.csv`.
- **Contents:** header rows only; no results are fabricated.
- **Ownership:** study team and academic institution.
- **Privacy:** results remain private during the pre-publication embargo.
- **Licence:** after publication the project intends CC-BY-4.0 for curated results and figures. This does not override any institutional or clinical-data restriction.
- **Citation:** Cite the paper and the final Zenodo DOI.
- **Shipping decision:** templates ship now; result rows require wet-lab approval.

## 8. Derived project outputs

- `data/public/study_metadata.json`, `cell_lines.json`, `compounds.json`, `protocols.json`, `ctrpv2_auc_median.json`.
- `app/public/data/*.json`.
- `data/public/rest_proteins.parquet`.

These are project-curated outputs. The project's intended licence is CC-BY-4.0, subject to the upstream terms in Sections 2–6. No upstream row is relicensed by the project.

---

## 9. Open licence actions

1. Identify the exact DepMap release and record its licence text.
2. Identify the exact CTRPv2.1 terms and record them.
3. Obtain ChEMBL/OpenTargets/L1000 releases and complete their audits before shipping any evidence row.
4. Keep raw files out of Git and out of the pre-unblinding Zenodo deposit.
5. Re-run this audit whenever a source release changes.
