# Release Runbook

> **Scope:** `v1.0-paper`
> **Current state:** `BLIND_MODE=ON`, Phase 10 pre-unblinding readiness.
> **Rule:** Do not reveal values, mint the final DOI, or deploy inference until the approved Stage B.

---

## 0. Roles and preconditions

| Role | Owns |
|---|---|
| Maintainer | Repository, CI, Vercel, static mirror, technical rollback |
| Academic supervisor | `production-unblind` approval, scientific Stop-the-Line |
| Wet-lab lead | MTT CSVs, rescue controls, unit confirmation |
| Principal Investigator | Final release decision and Zenodo metadata |

Preconditions for Stage A:

- Clean tracked tree and reviewed `v1.0-paper` commit.
- `BLIND_MODE=ON` in `config/site.yaml` and all tracked data.
- `scripts/audit_blind.py` passes.
- `scripts/validate_wetlab.py` exits `0`.
- The sealed manifest has been reviewed.

---

# Stage A — Pre-unblinding public release (`BLIND_MODE=ON`)

## A1. Configure GitHub

Repository settings:

- Branch protection on `main`:
  - Require pull request and the six CI checks.
  - No force push or deletion.
  - No administrator bypass.
- Environment `production-unblind`:
  - Required reviewers: academic supervisor plus a second reviewer.
  - Prevent self-review.
  - 2FA enforced for the reviewer and all admins.
- Repository secrets:
  - `DEPLOY_TOKEN`
  - `VERCEL_ORG_ID`
  - `VERCEL_PROJECT_ID`
- Repository variables:
  - `PRIMARY_SITE_URL=https://tnbc-ai.vercel.app`
  - `V1_PAPER_ALIAS` (optional; if set, strip any `https://` prefix before the alias step)
  - `BLIND_MODE=ON`
  - `INFERENCE_HEALTH_URL` only when Stage B is approved
- Do not commit any secret value. Do not paste tokens into issues, chat, or workflow files.

## A2. Push, tag, and verify CI

Only after the local checks pass:

```bash
git push origin main
git tag -a v1.0-paper -m "v1.0-paper pre-unblinding release"
git push origin v1.0-paper
```

Verify all six gates in `ci.yml`:

1. `validate-schema`
2. `validate-wetlab`
3. `scientific-tests`
4. `audit-blind`
5. `build-static`
6. `accessibility`

Do not deploy if any gate fails.

## A3. Deploy the blinded static companion

1. Run `deploy-static.yml` on the `v1.0-paper` tag (or the approved manual dispatch).
2. Point the immutable `v1.0-paper` Vercel alias at the approved deployment.
3. Sync the GitHub Pages cold-standby mirror: https://iabdallllah.github.io/TNBC/
4. Keep the Hugging Face Space **private or stopped**.
5. Mount **zero weights**. Do not upload `model.cbm`, `model_bundle.joblib`, or `inference_assets.json`.
6. Confirm the public header shows `BLIND_MODE: ON` and the Research Use Only disclaimer.

Post-deploy checks:

```bash
curl -fsS https://tnbc-ai.vercel.app/ >/dev/null
curl -fsS https://iabdallllah.github.io/TNBC/ >/dev/null
.venv/bin/python scripts/audit_blind.py
```

## A4. Mint the Pre-unblinding Zenodo DOI

1. Build the archive locally:

```bash
.venv/bin/python scripts/build_zenodo_bundle.py \
  --stage pre-unblinding \
  --output-dir dist_archive
```

2. Inspect `dist_archive/pre-unblinding/MANIFEST.sha256`.
3. Confirm the staged audit passed and no private path exists.
4. Create the Zenodo upload manually (only with approval).
5. Upload `dist_archive/pre-unblinding.tar.gz`.
6. Apply `.zenodo.json` metadata.
7. Publish or reserve the DOI according to the paper timeline.
8. Record the DOI in:
   - `.zenodo.json`
   - `CITATION.cff`
   - `config/site.yaml` (provenance link)
   - `README.md`
9. Rebuild provenance and the static site after recording the DOI:

```bash
.venv/bin/python scripts/prepare_data.py --rest-proteins-mode offline
npm --prefix app run build
.venv/bin/python scripts/audit_blind.py
```

Never overwrite a published Zenodo record. Use versioning.

**Recorded pre-unblinding DOIs:**

- Version v1: `10.5281/zenodo.25157327` — https://doi.org/10.5281/zenodo.25157327
- Concept DOI (all versions): `10.5281/zenodo.25157326` — https://doi.org/10.5281/zenodo.25157326

**Stop here.** Stage B is blocked until wet-lab MTT delivery. The pre-unblinding DOI is already recorded.

---

# Stage B — Post-wet-lab unblinding and final release (Phase 11)

> **Gated.** Requires the supervisor's `production-unblind` approval and the delivered wet-lab data.

## B1. Validate the wet-lab delivery

```bash
.venv/bin/python scripts/validate_wetlab.py --strict-warnings
```

Resolve every hard error and explicitly acknowledge every warning. Attach the validated batch to the release PR. Do not edit historical `assay_id` rows; use `revision_notes.csv`.

## B2. Prepare the reveal

In the approved release branch or secure environment:

1. Populate `data/unblinded/` from `private_sealed/`.
2. Verify the commitment:

```bash
.venv/bin/python scripts/verify_commitment.py \
  --manifest data/public/sealed_manifest.json \
  --unblinded-dir data/unblinded \
  --weights-path private_sealed/model.cbm
```

3. Audit the post-reveal tree:

```bash
.venv/bin/python scripts/audit_blind.py --allow-unblinded
```

4. Run the full suite before any build.
5. Do not commit `data/unblinded/` to the public pre-unblinding repository.

## B3. Trigger the approved reveal

1. Open `.github/workflows/unblind-release.yml` via manual dispatch.
2. Enter `UNBLIND` in the confirmation input.
3. The supervisor approves `production-unblind` with 2FA.
4. The workflow validates wet-lab data, verifies the commitment, audits, runs pytest, and builds with `BLIND_MODE=OFF`.
5. Start the Hugging Face Space with runtime-mounted weights and `BLIND_MODE=OFF`.
6. Confirm `POST /api/v1/infer` is available and the UI shows revealed values.
7. Mint the Final Unblinded Zenodo DOI from the final bundle.
8. Record the final DOI in the paper, `CITATION.cff`, `.zenodo.json`, and the site provenance.
9. Update the immutable release alias and archive the final bundle.

---

## 1. Rollback and Stop-the-Line

- **Technical failure:** roll back Vercel to the previous immutable deployment, stop the HF Space, and keep the static site available.
- **Integrity mismatch:** block data views, preserve PII-free logs, and notify the maintainer.
- **Scientific error:** supervisor issues Stop-the-Line; show the Erratum Banner; notify the journal; publish a corrected version.
- **Sealed leak:** preserve evidence, stop the release, notify the supervisor, and decide on disclosure/re-seal/retraction.

Target rollback time: 5–10 minutes. Record every incident in `docs/OPERATIONS_AND_MONITORING.md`.

---

## 2. Evidence to retain

- Commit and tag.
- CI run IDs and gate results.
- Sealed manifest hash.
- Pre-unblinding and final DOI.
- Deployment URLs.
- Supervisor approval record.
- Wet-lab validation report and revision trail.
- Incident log and rollback record.

---

## 3. Forbidden actions

- `BLIND_MODE=OFF` in tracked config before Stage B.
- Committing `private_sealed/`, nonces, weights, or explicit predictions.
- Uploading weights to a public HF Space before approval.
- Minting the final DOI before the reveal.
- Editing a released Zenodo record.
- Pushing a secret or a private SMILES string.
