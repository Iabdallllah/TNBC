# TNBC Ferroptosis–Statin Research Companion

> **Research Use Only** — Computational hypothesis tool; not validated for clinical or diagnostic decisions.

A read-only scientific companion for the TNBC + ferroptosis + statin study. It exposes the
sealed public commitment, wet-lab protocol metadata, rest-protein hypotheses, model
evaluation, and provenance without revealing pre-unblinding prediction values.

**Status:** `v1.0-paper` · **BLIND_MODE=ON** · Phase 9 documentation baseline.

---

## 1. Study overview

The companion supports a preclinical study of ferroptosis inducers and statin sensitization in
triple-negative breast cancer (TNBC) cell lines.

- **TNBC panel:** MDA-MB-231, BT-549, MDA-MB-468, Hs 578T.
- **Controls:** MCF7 (non-TNBC breast cancer) and MCF10A (non-tumorigenic).
- **Inducers:** RSL3, Erastin, Sulfasalazine.
- **Sensitizer:** Simvastatin pre-treatment.
- **Rescue controls:** DFO (deferoxamine) and NAC (N-acetylcysteine).
- **Primary computational metric:** CTRPv2 `AUC` on its native continuous scale.
- **Wet-lab metric:** `IC50 (µM)` from MTT. The two are never merged into one score.

`MCF10A` has no DepMap RNA profile/expression row in the supplied data. It is excluded from
CTRPv2 ground-truth CV and reserved for exploratory inference and wet-lab SI control. `DFO`
and `NAC` currently have no SMILES in the study registry, so they are not part of the sealed
prediction set.

---

## 2. What the companion shows

- **Sealed Predictions & Validation:** public manifest, hidden prediction/uncertainty/baseline/
  wet-lab cells, potency direction, censoring labels, and provenance.
- **Statin Pre-treatment & Combinations:** three-stage assay schematic, IC50 Shift/DRI/Bliss/SI
  cards, rescue controls, and combination matrix.
- **Rest Proteins & Repurposing:** per-source ChEMBL/OpenTargets/L1000 evidence with explicit
  conflicts; never silently merged.
- **Live Explorer:** locked during `BLIND_MODE=ON`; local SMILES validation and 2D preview with an
  SVG fallback.
- **Methods & Provenance:** pan-CTRPv2 and study-panel model card metrics, fair baselines,
  conformal intervals, OOD scope, and commit-reveal explanation.
- **Data & Downloads:** public metadata and aggregate files, with sealed artefacts restricted.
- **Reviewer Guide / Citation / 404:** five-minute review checklist, BibTeX, and query-param
  fallback for static hosting.

---

## 3. Architecture (zero-cost, read-only)

```text
Reviewer / reader browser
        |
        +--> [Vercel static UI]  (primary; immutable v1.0-paper alias)
        |         |
        |         +--> app/public/data/*.json  (blind-safe UI payloads)
        |         +--> data/public/*            (curated public extracts)
        |
        +--> [GitHub Pages mirror]  https://iabdallllah.github.io/TNBC/
        |
        +--> [HF Spaces FastAPI]  private/stopped while BLIND_MODE=ON
                  POST /api/v1/infer  (only after unblinding)
                  GET  /health

GitHub repository
  |-- Actions: validate-schema, validate-wetlab, scientific-tests,
  |            audit-blind, build-static, accessibility
  |-- Environment "production-unblind" (supervisor + 2FA)
  |-- Zenodo pre-unblinding DOI (manifest + verifier + public extracts + UI/docs)
  |-- Zenodo final DOI (full code + data + weights + seeds after reveal)
  |-- private_sealed/ (custody only; never tracked)
```

No runtime database, no user accounts, no RBAC, no write API, no payments, no analytics, and no
cookies.

### Hosting

- **Primary:** the immutable `v1.0-paper` Vercel alias. Exact hostname is `TBD` until the Vercel
  project is created.
- **Cold-standby mirror:** https://iabdallllah.github.io/TNBC/
- **Inference:** Hugging Face Spaces free CPU, private/stopped with no weights until the approved
  unblinding. Model artefacts are mounted at runtime only.
- **Archive:** Zenodo, two stages.

### Zenodo two-stage DOI

1. **Pre-unblinding DOI:** `sealed_manifest.json`, `verify_commitment.py` and its minimal runtime,
   permitted public extracts, static UI source, and documentation. No weights, training code,
   seeds, nonce, explicit predictions, or `private_sealed/`.
2. **Final unblinded DOI:** full source, training code and seeds, curated data, revealed
   predictions, model weights, Dockerfile, and reproduction instructions.

**Pre-unblinding release recorded:** version DOI
[10.5281/zenodo.25157327](https://doi.org/10.5281/zenodo.25157327) · concept DOI
[10.5281/zenodo.25157326](https://doi.org/10.5281/zenodo.25157326).

See [docs/ZENODO_ARCHIVAL.md](docs/ZENODO_ARCHIVAL.md).

---

## 4. Quickstart

Prerequisites: Python 3.11+, Node 22+, npm. `uv` is optional but convenient.

```bash
# Python environment
uv venv .venv
uv pip install --python .venv/bin/python \
  numpy PyYAML jsonschema pyarrow catboost scikit-learn rdkit scipy pandas \
  fastapi uvicorn httpx pytest

# JavaScript dependencies
npm install
npm --prefix app install
```

Place raw inputs under `data/raw/` using [data/raw/README.md](data/raw/README.md).

```bash
# Static data + UI payloads
.venv/bin/python scripts/prepare_data.py --rest-proteins-mode offline

# Wet-lab intake
.venv/bin/python scripts/validate_wetlab.py

# Blind audit
.venv/bin/python scripts/audit_blind.py

# Static UI
npm --prefix app run build

# Tests
.venv/bin/python -m pytest
npm run typecheck
npm run test:ts
npm --prefix app test
```

### Reproducibility

```bash
# Fast blind-safe path (no private_sealed access)
./scripts/reproduce_all.sh --blind-clean-build

# Show the steps without running them
./scripts/reproduce_all.sh --blind-clean-build --dry-run

# Post-unblinding only; requires BLIND_MODE=OFF and data/unblinded/
BLIND_MODE=OFF ./scripts/reproduce_all.sh --full-unblinded
```

The blind path validates wet-lab intake, rebuilds static data and UI, audits public artefacts, and
compares output hashes. It does not touch `private_sealed/`.

---

## 5. Repository map

```text
app/                  Vite + React + TypeScript + Tailwind UI
src/                  Shared Python/TypeScript contracts, model, blind, wet-lab
services/inference/   Guarded FastAPI inference service and Dockerfile
data/public/          Curated public extracts and sealed manifest
data/wetlab/          Two-file MTT intake + append-only revision notes
data/raw/             Raw inputs (gitignored except README/.gitkeep)
private_sealed/       Seal payload, nonce, weights (gitignored)
scripts/              Prepare, validate, audit, seal, reproduce, archive
tests/                Unit, scientific, adversarial, API, UI fixtures
docs/                 Model card, ethics, reviewer guide, FAQ, archival, operations
config/               Study panel and model rules
```

---

## 6. Scientific guardrails

- `GroupKFold` grouped by cell-line `ModelID`; no cell line in both train and holdout.
- `StandardScaler` and `PCA` fitted inside each training fold only.
- A programmatic guard rejects `IC50`, `AUC`, `pIC50`, `viability`, `DRI`, or `SI`-derived feature
  columns (raw gene symbols are allowlisted).
- CatBoost is the pre-specified primary model; RandomForest, RidgeCV, and median Dummy are reported
  as fair baselines on the same folds.
- Split-conformal intervals carry calibrated uncertainty.
- Chemistry OOD uses Morgan fingerprint maximum Tanimoto `< 0.4`.
- Right-censored SI is rendered as `SI ≥ X`, `SI ≤ X`, or `SI Indeterminate`; never a point.

Known limitation: under cell-line `GroupKFold` with a pan-CTRPv2 compound pool, chemistry OOD is
weakly informative because compounds are not held out. See [docs/MODEL_CARD.md](docs/MODEL_CARD.md).

---

## 7. Support

- Technical issues: https://github.com/Iabdallllah/TNBC/issues
- Scientific erratum: use the `Scientific erratum` issue template.
- Academic correspondence: the corresponding author listed in the paper.

Do not paste private SMILES, unpublished wet-lab results, sealed values, nonces, credentials, or
patient data into an issue.

---

## 8. Licences and citation

- **Code:** MIT. See [LICENSE](LICENSE).
- **Curated public data extracts and figures:** CC-BY-4.0. See [DATA_LICENSE](DATA_LICENSE).
- Upstream datasets remain under their own terms: [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

Citation metadata: [CITATION.cff](CITATION.cff) and [docs/CITATION.bib](docs/CITATION.bib).
