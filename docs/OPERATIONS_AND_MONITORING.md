# Operations and Monitoring Runbook

> **Scope:** `v1.0-paper`
> **Default:** `BLIND_MODE=ON`. Deployment and any `BLIND_MODE=OFF` action require the approved workflow.

---

## 1. GitHub Environments

### `production-unblind`

Create this environment under **Settings → Environments**.

Checklist:

- [ ] Required reviewers: the academic supervisor (and at least one second reviewer).
- [ ] Prevent self-review.
- [ ] Deployment branches: `main` only, or a dedicated release branch/tag.
- [ ] Admin bypass disabled.
- [ ] 2FA required for the supervisor's GitHub account and every repository admin.
- [ ] No plaintext secrets in the environment; `DEPLOY_TOKEN` lives in repository/environment secrets only.
- [ ] The `unblind-release.yml` workflow is the only workflow allowed to use this environment.

The workflow's `environment: production-unblind` is necessary but not sufficient by itself. The GitHub settings above are the human gate.

### `production` and `preview`

Used only by `deploy-static.yml`. They do not authorise unblinding. Keep `DEPLOY_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` in GitHub Secrets. Store the optional production alias in a repository variable (`V1_PAPER_ALIAS`). The alias step is skipped when it is empty.

---

## 2. Branch protection

- Require a pull request before merging to `main`.
- Require the CI status checks: `validate-schema`, `validate-wetlab`, `scientific-tests`, `audit-blind`, `build-static`, `accessibility`.
- Require branches to be up to date before merging.
- Disallow force pushes and deletions.
- Do not allow administrators to bypass protection.

---

## 3. CI integrity gates

| Gate | Command | Blocks |
|---|---|---|
| `validate-schema` | `python -m pytest tests/unit/test_schema_validation.py` | Merge/deploy |
| `validate-wetlab` | `python scripts/validate_wetlab.py` | Merge/deploy |
| `scientific-tests` | `python -m pytest`, `npm run typecheck`, `npm run test:ts` | Merge/deploy |
| `audit-blind` | `python scripts/audit_blind.py` | Merge/deploy/build |
| `build-static` | `npm --prefix app run build`, `npm --prefix app test`, re-audit | Deploy |
| `accessibility` | Lighthouse accessibility ≥ 95 on `app/dist` | Deploy |

`deploy-static.yml` calls `ci.yml` as a reusable workflow and deploys only after it passes.

---

## 4. Monitoring

### UptimeRobot (companion)

- Monitor the primary Vercel URL.
- Interval: **5 minutes during active peer review**, **12 hours otherwise**.
- Alert contact: the maintainer's email and the supervisor's email.
- Use a simple HTTP(s) check or keyword check for the product title.
- Do not add analytics, cookies, or user tracking.

### GitHub Actions `uptime-monitor.yml`

- Scheduled cron: every 12 hours by default.
- Manual dispatch available.
- Probes `vars.PRIMARY_SITE_URL`.
- Probes `vars.INFERENCE_HEALTH_URL/health` only when the repository variable `BLIND_MODE` is `OFF`.
- Emits only HTTP status codes. Never logs IP addresses or user payloads.

### Response target

- **24 hours** during active peer review.
- Best effort otherwise.
- Hugging Face sleep is not a critical incident: the static site remains available and Live Explorer shows a wait state.

---

## 5. Structured error logs

Retention: **7 days**.

Allowed fields only:

```text
timestamp_utc
path
http_status
latency_ms
error_class
model_version
request_id
```

Forbidden:

- Client IP addresses.
- SMILES strings or molecule names.
- Request bodies.
- Stack traces in responses.
- Cookies or fingerprinting.
- Analytics or advertising identifiers.

If a log source cannot meet this contract, disable that source rather than logging more data.

---

## 6. Stop-the-Line

The academic supervisor holds scientific Stop-the-Line authority. The maintainer may stop a technical release immediately and must notify the supervisor.

Trigger examples:

- Sealed prediction, nonce, or weight appears in a public artefact.
- `INTEGRITY MISMATCH`.
- Wet-lab unit conflict or impossible IC50/SI value.
- A deployed page contradicts the paper.
- Accessibility or safety regression on a released page.

Procedure:

1. Freeze deployments and the affected URL.
2. Preserve evidence (public files, logs without PII, commit hashes).
3. Show a visible Erratum/Correction banner.
4. Notify the supervisor and, if needed, the journal.
5. Roll back or suspend the affected result.
6. Record the incident and the corrective action.
7. Re-run the full CI and the Go/No-Go checklist before restoring.

Do not silently edit a released value. Corrections are versioned.

---

## 7. Rollback

| Surface | Rollback | Target |
|---|---|---|
| Vercel | Previous immutable deployment or `git revert` | 5–10 minutes |
| Hugging Face Space | Stop the Space; keep the static site | Immediate |
| GitHub Pages mirror | Previous built artifact | Minutes |
| Zenodo | Immutable; publish a new version, never rewrite | By version |
| Sealed data | Restore from encrypted custody per `docs/BLIND_CUSTODY.md` | Per custody drill |

After rollback, verify:

- `/health` and the static page respond.
- `BLIND_MODE` is still `ON` unless the approved unblinding was already executed.
- No sealed value is in the public tree.
- The commit/tag in the footer matches the intended build.

---

## 8. Secrets and deployment

- Never commit `DEPLOY_TOKEN`, `HF_TOKEN`, Vercel IDs, or private keys.
- Use GitHub Secrets and repository variables.
- Rotate a token immediately if it is exposed.
- The HF Space stays private or stopped with no weights during `BLIND_MODE=ON`.
- Mount model artifacts at runtime only; never bake them into the image.

---

## 9. Incident record

Keep a short entry for every incident:

```text
timestamp_utc:
detected_by:
affected_surface:
impact:
evidence_links:
blind_mode_at_time:
stop_the_line_owner:
rollback_or_fix:
follow_up:
```
