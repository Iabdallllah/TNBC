# Raw Data Intake

This directory is for **raw source datasets only**. It is gitignored except for `.gitkeep` and this README. Do not commit raw data, large matrices, or any file that may carry restricted content.

- Put new/pre-existing files in `data/_incoming/` first if you are unsure.
- After triage, place valid sources here with the standardized names below.
- Record the actual filename, row count, and SHA-256 in the table before Phase 2.
- Compute a checksum with: `sha256sum <file>`.

## Required files

| ID | Standard path | Source | Format | Required columns / contents | SHA-256 |
|---|---|---|---|---|---|
| `depmap_model` | `data/raw/Model.csv` | DepMap | CSV | `ModelID`, `CellLineName`; recommended `OncotreeCode`, `OncotreePrimaryDisease`, `Sex`, `Age` | `TBD` |
| `depmap_expression` | `data/raw/OmicsExpressionProteinCodingGenesTPMLogp1.csv` | DepMap | CSV | First column `ModelID`; remaining columns numeric gene-expression values | `TBD` |
| `ctrpv2_curves` | `data/raw/v20.data.curves_post_qc.txt` | CTRPv2 | TSV | `experiment_id`, `master_cpd_id`, `master_ccl_id`, `dose`, `activity` (or provide a column map) | `TBD` |
| `ctrpv2_compounds` | `data/raw/v20.meta.per_compound.txt` | CTRPv2 | TSV | `master_cpd_id`, `cpd_name`, `cpd_smiles` | `TBD` |
| `ctrpv2_cell_lines` | `data/raw/v20.meta.per_cell_line.txt` | CTRPv2 | TSV | `master_ccl_id`, `ccl_name` | `TBD` |
| `study_compounds` | `data/raw/compounds.csv` | Study team | CSV | `entity_id`, `name`, `type`, `smiles`, `chembl_id`, `pubchem_cid`, `component_ids`, `ratios`, `notes` | `TBD` |
| `study_cell_lines` | `data/raw/cell_lines.csv` | Study team | CSV | `cell_line_id`, `name`, `depmap_model_id`, `subtype`, `source`, `notes` | `TBD` |

## Optional files (required for specific features)

| ID | Standard path | Source | Format | Required contents | SHA-256 |
|---|---|---|---|---|---|
| `ctrpv2_experiments` | `data/raw/v20.meta.per_experiment.txt` | CTRPv2 | TSV | `experiment_id`, `master_cpd_id`, `master_ccl_id` | `TBD` |
| `ctrpv2_auc` | `data/raw/v20.data.area_under_conc_curve.txt` | CTRPv2 | TSV | `experiment_id`, `area_under_curve` | `TBD` |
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
