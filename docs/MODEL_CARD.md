# Model Card

> **Model:** `v1.0-paper` AUC-ranking companion model
> **Primary estimator:** `CatBoostRegressor` (pre-specified)
> **Licence:** Code MIT; curated data and figures CC-BY-4.0
> **Research Use Only** — not validated for clinical or diagnostic decisions.

---

## 1. Summary

The model produces a single-agent **AUC sensitivity estimate** for a compound–cell-line pair.
It is a hypothesis-generating research model. It is not a clinical response predictor.

It is paired with, but never merged into, a separate wet-lab **IC50 (µM)** calibration path.

---

## 2. Intended use

**Intended:**

- Rank compounds by predicted AUC within the study's cell-line panel.
- Provide a transparent baseline and uncertainty interval for reviewers.
- Support preclinical hypothesis prioritisation and wet-lab design.
- Demonstrate leakage-resistant evaluation and commit-reveal provenance.

**Not intended:**

- Clinical, diagnostic, treatment, or dosing decisions.
- Patient stratification.
- Claims that a compound is effective or safe in humans.
- Replacement for MTT, IC50, SI, or any wet-lab measurement.
- Causal mechanism claims from rest-protein associations.

---

## 3. Data

| Item | Value |
|---|---|
| Training pool | Pan-CTRPv2 cell lines with valid DepMap expression |
| Cell-line groups | 815 `ModelID`s |
| Training/evaluation rows | 311,676 |
| Compounds | 481 |
| Expression source | DepMap `OmicsExpressionTPMLogp1HumanAllGenes.csv` |
| Response source | CTRPv2.1 `v21.data.auc_sensitivities.txt` |
| Response metric | `AUC`, native continuous integration scale (`>= 0`, not normalised to `[0,1]`) |
| Study-panel rows | 1,947 |
| Study-panel cancer lines | MDA-MB-231, BT-549, MDA-MB-468, Hs 578T, MCF7 |
| Excluded control | MCF10A — no DepMap RNA profile/expression row; non-tumorigenic control for wet-lab SI only |

CTRPv2 and DepMap are public research resources. Upstream terms remain in force; see
`docs/DATA_SOURCES.md`.

---

## 4. Model and training

- **Primary model:** `CatBoostRegressor`, `loss_function=RMSE`.
- **Hyperparameters:** 100 iterations, depth 4, learning rate 0.05, `thread_count=1`, seed 42.
- **Cell features:** `StandardScaler` → `PCA` fitted **inside each training fold** on unique
  training cell lines only.
- **Drug features:** Morgan fingerprint (radius 2, 256 bits), passthrough.
- **CV:** `GroupKFold` grouped by cell-line `ModelID`, 5 folds.
- **Leakage guard:** any feature column named or derived from `IC50`, `AUC`, `pIC50`,
  `viability`, `DRI`, or `SI` is rejected. Raw gene symbols are allowlisted.
- **Baselines:** `RandomForestRegressor`, `RidgeCV` (with training-fold scaling), and
  `DummyRegressor(strategy="median")` on the exact same splits.
- **Final artefacts:** `private_sealed/model.cbm` and `private_sealed/model_bundle.joblib`
  (gitignored).

The AUC target is never paired with IC50 in the same feature matrix or score.

---

## 5. Evaluation

Out-of-fold predictions are used for all reported metrics.

- Spearman ρ on AUC.
- NDCG with non-negative shifted relevance:
  `s_i = -AUC`; `s_min = min(observed s)`; `rel_i = s_i - s_min + 1`; right-censored `rel_i = 0`.
- R² and MAE.
- Split-conformal interval from out-of-fold absolute residuals (`alpha = 0.10`).
- Chemistry OOD: maximum Morgan-Tanimoto similarity against training compounds; flag `< 0.4`.
- 50-permutation test: mean permuted Spearman in `[-0.10, +0.10]`, mean permuted R² ≤ 0.05, and
  the real score above the 95th percentile (`p < 0.05`).

---

## 6. Results

### 6.1 Pan-CTRPv2 (815 groups, 311,676 rows)

| Model | Spearman ρ | NDCG | R² | MAE |
|---|---:|---:|---:|---:|
| **CatBoost (primary)** | **0.6068** | **0.9958** | **0.4050** | **1.4857** |
| RandomForest | 0.7687 | 0.9972 | 0.6526 | 1.0467 |
| RidgeCV | 0.5491 | 0.9951 | 0.0617 | 1.5016 |
| Dummy (median) | -0.0223 | 0.9846 | -0.0703 | 1.8428 |

### 6.2 Study-panel subset (1,947 rows; 5 cancer lines)

| Model | Spearman ρ | NDCG | R² | MAE |
|---|---:|---:|---:|---:|
| **CatBoost (primary)** | **0.6262** | **0.9889** | **0.4125** | **1.3986** |
| RandomForest | 0.7524 | 0.9907 | 0.6150 | 1.0603 |
| RidgeCV | 0.5338 | 0.9864 | 0.4101 | 1.4154 |
| Dummy (median) | 0.1341 | 0.9556 | -0.0345 | 1.7580 |

**Honest interpretation:** the RandomForest baseline outperforms the pre-specified CatBoost
primary model on both scopes. This is reported, not hidden. Changing the primary model would
require a new decision record and nested evaluation.

---

## 7. Uncertainty

Split-conformal intervals at `alpha = 0.10`:

| Scope | Empirical coverage | Half-width (AUC units) |
|---|---:|---:|
| Pan-CTRPv2 | 90.00% | 3.1026 |
| Study panel | 90.34% | 3.1026 |

Coverage is an out-of-fold empirical estimate, not a per-cell guarantee. The interval is
wide relative to the AUC range, which is appropriate for a small-panel research model.

---

## 8. Chemistry OOD

- Morgan fingerprint (radius 2, 256 bits), maximum Tanimoto against training compounds.
- `ood_flag = true` when maximum similarity `< 0.4`.
- In the study-panel evaluation, **0 of 1,947** rows were flagged because `GroupKFold` holds out
  cell lines, not compounds: every compound remains in some training fold via another cell line.
- Therefore the current OOD check is a chemistry-similarity warning, not a validation of
  generalisation to unseen chemistry.
- A chemistry-held-out split is required before claiming OOD performance.

---

## 9. Limitations

- Only five cancer cell lines contribute CTRPv2 ground truth to the study-panel subset.
- DepMap/CTRPv2 cell lines are not patients and under-represent TNBC heterogeneity.
- AUC is on the native CTRPv2 scale; it is not a probability or a clinical response score.
- The linear RidgeCV baseline generalises poorly; this is itself a useful baseline finding.
- The permutation test shuffles labels against fixed out-of-fold predictions; it does not
  retrain the model for each permutation.
- MCF10A cannot be scored by this model with the supplied data.
- The sealed study-panel predictions cover only compounds with SMILES in the registry.
- No wet-lab IC50 batch has yet been delivered.

---

## 10. Ethical considerations

- No patient data, accounts, analytics, or cookies.
- No clinical claims.
- Cell-line research can suggest mechanisms that do not transfer to humans.
- All outputs must be communicated with uncertainty and wet-lab validation requirements.
- Corrections follow the supervisor Stop-the-Line and erratum procedure.

---

## 11. Maintenance

- Model version: `v1.0-paper`.
- Seed: `42`.
- Any retraining or metric change requires a new version and a written decision record.
- Weights stay in `private_sealed/` until the approved unblinding and final archive.
