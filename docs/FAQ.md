# FAQ

> **Research Use Only** — Computational hypothesis tool; not validated for clinical or diagnostic decisions.

---

## Why are AUC and IC50 never merged?

They answer different questions on different scales.

- `AUC` is CTRPv2's computational dose-response summary. It supports ranking across cell lines.
- `IC50 (µM)` is a wet-lab MTT estimate. It supports experimental verification.

Averaging them would create a number with no defined units or meaning. The companion keeps them in separate tables, axes, and cards.

---

## How does native CTRPv2 AUC work, and how is NDCG made non-negative?

CTRPv2 `area_under_curve` is a continuous integration value on its native scale, not a probability in `[0, 1]`. We preserve it for traceability. Lower AUC still means stronger potency.

For NDCG, define:

```text
s_i   = -AUC  or  pIC50 = -log10(IC50_uM)
s_min = min(s_j) over observed rows
rel_i = s_i - s_min + 1        # observed
rel_i = 0                     # right-censored
```

The shift is order-preserving and guarantees non-negative relevance for standard DCG/NDCG, even when `-AUC < 0` or `pIC50 < 0` (`IC50 > 1 µM`).

---

## How are right-censored SI bounds computed?

Let `C` = control IC50, `T` = TNBC IC50, `M` = maximum tested dose.

| Case | Display |
|---|---|
| Both observed | `SI = C/T` |
| Control right-censored (`C > M`) | `SI ≥ M/T` |
| TNBC right-censored (`T > M`) | `SI ≤ C/M` |
| Both censored | `SI Indeterminate` |
| Interval crosses `1.0` | `SI Indeterminate`; do not claim selectivity |

`SI > 1` suggests selectivity toward TNBC. A bound that does not cross `1` is required before making that claim.

---

## Why is RandomForest reported when CatBoost is the primary model?

CatBoost was pre-specified as the primary ranking model. Fair baselines are reported on the exact same folds for scientific honesty.

Current study-panel results:

| Model | Spearman ρ | R² |
|---|---:|---:|
| CatBoost (primary) | 0.6262 | 0.4125 |
| RandomForest | 0.7524 | 0.6150 |
| RidgeCV | 0.5338 | 0.4101 |
| Dummy (median) | 0.1341 | -0.0345 |

RandomForest currently performs better. The companion reports that rather than hiding it. Changing the primary model requires a written decision record and nested evaluation.

---

## Why is Live Explorer locked during `BLIND_MODE=ON`?

Because the inference service is private/stopped and no weights are public during the seal. Allowing requests would either fail confusingly or tempt a cached/fabricated result. The lock guarantees zero network requests. Local SMILES validation, the sample chips, and the 2D preview remain available.

---

## What is MCF10A, and why is it excluded from CTRPv2 CV?

MCF10A is a non-tumorigenic breast epithelial control line. In the supplied DepMap data it has no RNA profile or expression row, so the model cannot score it. It is excluded from CTRPv2 ground-truth CV and reserved for wet-lab selectivity-index control and exploratory prospective inference.

---

## What does OOD `Tanimoto < 0.4` mean?

It means the query molecule's maximum Morgan-fingerprint similarity to the training compounds is below `0.4`. It is a warning that the chemistry is dissimilar.

It is **not** proof that the model will fail, and the current cell-line `GroupKFold` does not hold out compounds. A chemistry-held-out evaluation is still needed.

---

## Why are DFO and NAC missing from the sealed predictions?

They are rescue-control agents, not ferroptosis inducers. The current study registry has no SMILES for them, so they cannot be scored by the chemistry model. They remain visible in the rescue-control protocol.

---

## Is this clinical or diagnostic?

No. It is a preclinical computational hypothesis tool. It must not be used for treatment, diagnosis, dosing, or patient selection.

---

## Why are there no accounts, cookies, or analytics?

The product is a read-only scientific companion. There is no user-specific state to store. Avoiding accounts and tracking reduces privacy risk and keeps the public archive reproducible. The inference service logs no IP address, SMILES, or request body.

---

## Why is CTRPv2 AUC not normalised to `[0,1]`?

Normalisation would require a choice of scaling, could introduce cross-fold leakage, and would break direct traceability to `v21.data.auc_sensitivities.txt`. The native scale is preserved, and the direction (`lower = stronger`) is stated everywhere.

---

## What does "20 sealed predictions" mean?

Four study compounds with SMILES (RSL3, Erastin, Sulfasalazine, Simvastatin) × five cancer cell lines with DepMap expression (MDA-MB-231, BT-549, MDA-MB-468, Hs 578T, MCF7). MCF10A has no expression profile; DFO and NAC have no SMILES.

---

## Why are wet-lab values pending?

No MTT summary batches have been delivered. The two-file schema and validator are ready; the UI shows `Pending`, not zero or a fabricated number.

---

## How should I cite this?

Use `CITATION.cff` or `docs/CITATION.bib`. Cite the paper as the scientific record, the software for the UI, and the Zenodo DOI for archived data.

---

## How do I report an erratum?

Open the `Scientific erratum` GitHub issue template with the commit, affected claim/table, expected vs actual interpretation, and public evidence. For sensitive concerns, contact the corresponding author listed in the paper.

Do not paste private SMILES, unpublished wet-lab results, sealed values, nonces, credentials, or patient data.
