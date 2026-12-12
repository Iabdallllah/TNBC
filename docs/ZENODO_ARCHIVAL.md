# Zenodo Archival Procedure

> **Status:** Phase 9 runbook. No Zenodo deposit has been made.
> **BLIND_MODE=ON** until the approved reveal.

---

## 1. Two-stage DOI structure

| Stage | When | Contains | Does not contain |
|---|---|---|---|
| **Pre-unblinding DOI** | Before wet-lab reveal | Public manifest, verifier runtime, public extracts, UI source, documentation | Weights, training code, seeds, nonce, explicit predictions, `private_sealed/`, `data/unblinded/` |
| **Final unblinded DOI** | After approved reveal | Full code, training code/seeds, curated data, revealed predictions, weights, Dockerfiles, reproduction instructions | `data/raw/` restricted sources, secrets, server caches |

The paper URL points to the immutable `v1.0-paper` deployment. The Zenodo DOIs are the permanent scholarly record.

---

## 2. Pre-unblinding bundle manifest

Build:

```bash
.venv/bin/python scripts/build_zenodo_bundle.py \
  --stage pre-unblinding \
  --output-dir dist_archive
```

`dist_archive/` is gitignored.

Current bundle structure:

```text
pre-unblinding/
├── MANIFEST.sha256
├── README.md
├── CITATION.cff
├── LICENSE
├── DATA_LICENSE
├── .zenodo.json
├── data/public/
│   ├── sealed_manifest.json
│   ├── study_metadata.json
│   ├── cell_lines.json
│   ├── compounds.json
│   ├── protocols.json
│   ├── ctrpv2_auc_median.json
│   ├── model_evaluation.json
│   └── rest_proteins.parquet
├── scripts/
│   └── verify_commitment.py
├── src/
│   ├── __init__.py
│   ├── domain/
│   │   ├── __init__.py
│   │   └── canonical.py
│   └── blind/
│       ├── __init__.py
│       └── commitment.py
├── app/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── src/...
│   └── public/data/...
└── docs/...
```

`src/domain/canonical.py` and `src/blind/commitment.py` are included because the verifier imports them. Without them `verify_commitment.py` cannot run.

The builder runs `audit_blind.py` against the staged tree before finishing. A finding aborts the build.

---

## 3. Pre-unblinding deposit steps

Only after the project lead and supervisor approve a deposit:

1. Confirm `BLIND_MODE=ON`, a clean Git tree, and the intended tag/commit.
2. Run the bundle command above.
3. Inspect `dist_archive/pre-unblinding/MANIFEST.sha256`.
4. Re-run the audit manually if desired:
   ```bash
   .venv/bin/python scripts/audit_blind.py \
     --public-dir dist_archive/pre-unblinding \
     --private-dir private_sealed \
     --skip-tracked
   ```
5. Confirm no `.cbm`, `.joblib`, nonce, `private_sealed/`, `data/unblinded/`, or `src/model/` path exists.
6. Log in to Zenodo and create a new upload (manual action; not performed by this repository).
7. Upload `dist_archive/pre-unblinding.tar.gz`.
8. Import or paste `.zenodo.json` metadata. The record licence is CC-BY-4.0; the description states that source code is MIT.
9. Reserve/publish the DOI according to the paper's submission timeline.
10. Record the DOI in `README.md`, `CITATION.cff`, `docs/CITATION.bib`, and the site config in a follow-up commit.
11. Never overwrite a published record. Use Zenodo versioning for corrections.

---

## 4. Final unblinded bundle

Preconditions:

- `BLIND_MODE=OFF` was approved through `production-unblind`.
- `data/unblinded/` contains the revealed payload and nonce.
- `private_sealed/model.cbm` is available.
- `scripts/verify_commitment.py` passes.

Build:

```bash
.venv/bin/python scripts/build_zenodo_bundle.py \
  --stage final-unblinded \
  --output-dir dist_archive
```

The final bundle is a full repository snapshot (excluding `.git`, `.venv`, `node_modules`, `app/dist`, `dist_archive`, `data/_incoming`, and restricted `data/raw`) plus:

- `data/public/`
- `data/wetlab/`
- `data/unblinded/`
- `private_sealed/` (weights, bundle, nonce, predictions, metadata)

It includes the Dockerfiles, dependency locks, tests, documentation, and reproduction scripts.

Upload it as a new version of the Zenodo record or as a separate final DOI, as the paper's data-availability statement specifies.

---

## 5. Metadata

`.zenodo.json` records:

- Title: TNBC Ferroptosis–Statin Research Companion.
- Creators: Abdallah Ahmed Khalifa and the TNBC Ferroptosis–Statin Research Team.
- Upload type: software.
- Licence: CC-BY-4.0 for the record; MIT for source code in the description.
- Keywords: TNBC, Ferroptosis, Statin, Drug Repurposing, Commit-Reveal, Reproducibility.
- Related identifier: the GitHub repository.
- Notes: Research Use Only.

Fill the DOI, publication date, and any ORCID before publishing.

---

## 6. Verification checklist

- [ ] `MANIFEST.sha256` matches the staged files.
- [ ] `audit_blind.py` passes on the pre-unblinding stage.
- [ ] No private key, nonce, weight, or explicit sealed prediction is present.
- [ ] `.zenodo.json` parses and the licence mapping is correct.
- [ ] The DOI is recorded in the paper and citation metadata.
- [ ] The final DOI is created only after the approved reveal.
- [ ] No Zenodo action is performed in the current repository task.
