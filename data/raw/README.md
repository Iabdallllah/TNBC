# Raw Data Intake

This directory is for **raw source datasets only**. It is gitignored except for `.gitkeep` and this README. Do not commit raw data, large matrices, or any file that may carry restricted content.

- Put new/pre-existing files in `data/_incoming/` first if you are unsure.
- After triage, place valid sources here with the standardized names below.
- Record the actual filename, row count, and SHA-256 in the table before Phase 2.
- Compute a checksum with: `sha256sum <file>`.

## Received and verified (2026-12-12)

Row counts exclude the header. Checksums were computed with `sha256sum`.

| ID | Path | Source | Format | Rows | Columns / contents | SHA-256 |
|---|---|---|---|---|---|---|
| `depmap_model` | `data/raw/Model.csv` | DepMap | CSV | 2132 | 49 columns; includes `ModelID`, `CellLineName`, `OncotreeCode`, `OncotreePrimaryDisease`, `Sex`, `Age` | `9dbb9de8805696c1345816ab07edd23fb4fd95e117739f3c5c3b1cf062c1233b` |
| `depmap_expression` | `data/raw/OmicsExpressionTPMLogp1HumanAllGenes.csv` | DepMap | CSV | 2314 | 60,655 columns; metadata includes `SequencingID`, `ModelConditionID`, `ModelID`; remaining columns are gene-expression values | `1a160d944c1d8659c35deb0f434b843bc7f317b7e633f157b6ce5023b7013696` |
| `depmap_omics_profiles` | `data/raw/OmicsProfiles.csv` | DepMap | CSV | 4775 | 18 columns; includes `ModelID`, `ModelConditionID`, `SequencingID`, `ProfileID`, `DataType` | `f9bd7c2f12f859ccc61f1fef36261f5afc6da4fceac000422120bc06f7a2d511` |
| `ctrpv2_auc` | `data/raw/v21.data.auc_sensitivities.txt` | CTRPv2.1 | TSV | 326148 | `experiment_id`, `area_under_curve`, `master_cpd_id`, `master_ccl_id` | `387c4a5a827ced9216b01125a76110be4a371fe4b7a15f4d0f1e0c1263e70cf1` |
| `ctrpv2_cell_lines` | `data/raw/v21.meta.per_cell_line.txt` | CTRPv2.1 | TSV | 835 | `master_ccl_id`, `ccl_name`, `ccle_primary_site`, `ccle_primary_hist`, `ccle_hist_subtype_1` | `9668c52e2b8d7c1c88881a6d8162891f0b0c5fd45da2a0b63af886e951dec0cb` |
| `ctrpv2_compounds` | `data/raw/v21.meta.per_compound.txt` | CTRPv2.1 | TSV | 481 | 8 columns; includes `master_cpd_id`, `cpd_name`, `cpd_smiles`, `target_or_activity_of_compound` | `182192a0bb389309be422393d5e27115e243fc12824f0190220eb35391400a96` |
| `ctrpv2_columns` | `data/raw/v21._COLUMNS.txt` | CTRPv2.1 | TSV | 85 | `DATA_FILENAME`, `COLUMN_HEADER`, `COLUMN_DESCRIPTION` (supporting metadata) | `f5d57c649e463abaed745413593f862114ec76bc4a7773025c7279f91406a6ba` |
| `ctrpv2_informer_set` | `data/raw/CTRPv2.1._INFORMER_SET.xlsx` | CTRPv2.1 | XLSX | 481 | Derived CTRPv2.1 informer-set metadata; single worksheet | `8b1e4595b915537fed1c2e3b53963d2f013babf1e5d00085b32b70df723acf03` |

## Still required from the study team

| ID | Standard path | Source | Format | Required columns / contents | SHA-256 |
|---|---|---|---|---|---|
| `study_compounds` | `data/raw/compounds.csv` | Study team | CSV | `entity_id`, `name`, `type`, `smiles`, `chembl_id`, `pubchem_cid`, `component_ids`, `ratios`, `notes` | `TBD` |
| `study_cell_lines` | `data/raw/cell_lines.csv` | Study team | CSV | `cell_line_id`, `name`, `depmap_model_id`, `subtype`, `source`, `notes` | `TBD` |

## Optional files (required for specific features)

| ID | Standard path | Source | Format | Required contents | SHA-256 |
|---|---|---|---|---|---|
| `ctrpv2_experiments` | `data/raw/v21.meta.per_experiment.txt` | CTRPv2.1 | TSV | `experiment_id`, `master_cpd_id`, `master_ccl_id` | `TBD` |
| `lincs_gctx` | `data/raw/GSE70138_Broad_LINCS_Level5_COMPZ_n118050x12328.gctx` | LINCS L1000 | GCTX | Level-5 matrix | `TBD` |
| `lincs_gene_info` | `data/raw/GSE70138_Broad_LINCS_gene_info.txt.gz` | LINCS L1000 | TSV.GZ | `gene_id`, `gene_symbol` | `TBD` |
| `lincs_sig_info` | `data/raw/GSE70138_Broad_LINCS_sig_info.txt.gz` | LINCS L1000 | TSV.GZ | `sig_id`, `pert_iname`, `cell_id`, `dose`, `time` | `TBD` |
| `chembl_sqlite` | `data/raw/chembl_34_sqlite.tar.gz` | ChEMBL | SQLite archive | Tables: `molecule_dictionary`, `compound_structures`, `activities`, `target_dictionary`, `target_components`, `component_sequences`, `assay` | `TBD` |
| `opentargets_target` | `data/raw/target.csv` | Open Targets | CSV | `id`, `approvedSymbol` | `TBD` |
| `opentargets_disease` | `data/raw/disease.csv` | Open Targets | CSV | `id`, `name` | `TBD` |
| `opentargets_evidence` | `data/raw/evidence.csv` | Open Targets | CSV | `targetId`, `diseaseId`, `datasourceId`, `score` | `TBD` |
| `pubchem_smiles` | `data/raw/CID-SMILES.gz` | PubChem | TSV.GZ | `cid`, `smiles` | `TBD` |

## Column-name differences

If a downloaded release uses different column names, create a mapping file under `data/raw/column_maps/<dataset_id>.yaml`:

```yaml
mapping:
  experiment_id: EXPERIMENT_ID
  master_cpd_id: MASTER_CPD_ID
```

The pipeline maps source names to the canonical names before validation. Do not rename columns by hand if the original file must stay intact.

## What not to place here

- `private_sealed/` contents.
- Unblinded predictions.
- Model weights (`*.cbm`).
- Secrets, tokens, or `.env` files.
- Primary wet-lab MTT data that belongs in `data/wetlab/`.
- Legacy or duplicate files that have no role in `v1.0-paper`.
