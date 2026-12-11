# AGENTS.md

This repository contains the `v1.0-paper` research companion: a read-only scientific web application. These instructions are non-negotiable for every coding agent working here.

If `design.md` and `plan.md` conflict, or if a task requires a decision not covered by them, **stop and ask** instead of guessing.

---

## 1. Before you start

1. Read `design.md` and `plan.md` completely.
2. Read this file again before touching code.
3. Check the current `BLIND_MODE` state and the current milestone in `plan.md`.
4. Inspect existing files and git status. Do not overwrite user work.
5. Prefer the smallest change that satisfies the approved milestone.
6. If the task touches sealed data, unblinding, deployment, the data schema, or a scientific formula, stop and ask for approval.

---

## 2. Scope discipline

- Work only on approved `v1.0-paper` Must-have milestones. Do not expand into Should/Could/Won't items without approval.
- Do not add a dependency, service, model, or data source without explicit approval. Never invent a dependency or assume it exists.
- Do not add accounts, RBAC, uploads, a write API, a runtime database, payments, advertising, analytics, cookies, or clinical recommendations.
- Keep commits small, atomic, and reversible. One logical change per commit.
- Do not rewrite shared history, force-push protected branches, or run destructive commands (`rm -rf`, `git reset --hard`, dropping data) without explicit approval.
- Do not change the approved potency direction, SI rule, blind protocol, or release gates silently.

---

## 3. Blinding and secret hygiene

**While `BLIND_MODE=ON`:**

- Never commit `private_sealed/`, explicit predictions, unblinded predictions, or trained model weights (`model.cbm`) to the public repository, the public `HF Space`, or the pre-unblinding `Zenodo` archive.
- Never include the nonce, sealed payload, or weights in a build artefact, source map, test fixture, screenshot, or log.
- Never make the HF Space public or upload weights before the approved `BLIND_MODE=OFF` step.
- Never expose `DEPLOY_TOKEN`, `HF_TOKEN`, or any other secret in code, logs, screenshots, or commits.
- Never log user `IP` addresses or `SMILES` strings.
- Never flip `BLIND_MODE=OFF`, deploy to production, or alter the frozen `v1.0-paper` tag/deployment without explicit approval.

If a task appears to require any of the above, stop and ask.

---

## 4. Scientific and input integrity

- **Potency invariant:** lower `IC50 (µM)` and lower `AUC` = stronger potency = `Rank #1`. Sort ascending. Pin right-censored `> Max Dose` rows to the bottom and give them the worst rank/relevance in rank-based metrics. Use `-AUC` or `pIC50 = -log10(IC50)` for `NDCG`.
- **Never merge AUC and IC50** into one score. AUC is the computational cell-line ranking metric; IC50 is the wet-lab verification metric.
- `DRI = IC50_alone / IC50_with_statin`; `DRI > 1` means sensitization.
- `SI = IC50_control / IC50_TNBC`; `SI > 1` means selectivity toward TNBC.
- When either IC50 is right-censored, never render SI as a single number. Use `SI ≥ X`, `SI ≤ X`, or `Indeterminate` exactly as specified in `plan.md`.
- Preserve append-only sealed and wet-lab records. Amendments are allowed only through an `assay_id`-linked `RevisionNote`; never delete or overwrite the original value.
- Never fabricate, interpolate, or alter wet-lab numbers, predictions, uncertainty intervals, baselines, or source evidence.
- Use `TBD` or a clearly labelled synthetic fixture when data is missing. Never present a fixture as a real result.
- No leakage: `GroupKFold` by cell-line `ModelID`, in-fold `PCA`/scaling only, and zero `IC50`/`AUC`-derived features in the input matrix.
- Never edit predictions after sealing. A correction is a new version with a revision record.

---

## 5. API and input safety

The only inference endpoint is:

```http
POST /api/v1/infer
```

Enforce server-side:

- `SMILES` length ≤ 500 characters.
- Valid UTF-8/ASCII.
- Heavy atoms ≤ 100.
- Molecular weight ≤ 1500 Da.
- RDKit parsing/descriptor work in an isolated subprocess with a 3-second timeout.
- Overall request timeout of 5 seconds.
- `404` for an unknown model version, with no silent fallback.
- `422` for missing cell expression or an unsupported cell line.
- `429` for rate limiting.
- `503` when `BLIND_MODE=ON` or the model is unavailable.
- Restricted CORS. CORS is not authorisation; do not treat it as a security boundary.
- No sealed predictions, wet-lab values, weights, or training data in any response.
- No IP or `SMILES` in logs. Allowed error fields are only: timestamp, path, HTTP status, latency, error class, model version.

Never use `shell=True`, `eval`, `innerHTML` with molecule/user text, or unbounded regex/parsing on user input.

---

## 6. UI rules

- English / LTR only in `v1.0-paper`.
- Follow the tokens and components in `design.md`.
- Okabe-Ito palette plus icon + text badge. Never convey status by color alone.
- Every prediction shows uncertainty and baseline. Every censored value is labelled.
- `BLIND_MODE=ON` hidden cells must be literal `[HIDDEN — BLIND_MODE=ON]`, with no value in the DOM or network response.
- No fake loading numbers, no cached inference result presented as live, no placeholder that looks like a real assay.
- Keyboard navigation, visible focus, 200% zoom, and WCAG 2.1 AA are required.
- Print CSS must work without JavaScript and remain legible in black and white.
- The mandatory disclaimer must remain visible: `Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.`

---

## 7. Testing and quality

For every change:

1. Add or update tests for the changed behaviour.
2. Run the repository's documented lint, typecheck, unit, and scientific audit commands.
3. For UI changes, run accessibility and print checks.
4. For inference changes, run API contract and adversarial input tests.
5. Never skip, `xfail`, or weaken an integrity test (`audit_blind`, `validate_wetlab`, `verify_commitment`, leakage, permutation).
6. If a check cannot run in this environment, say exactly why and what remains unverified.
7. Do not merge with a failing CI gate.

Use the commands defined in `package.json`, `Makefile`, or `.github/workflows/` once they exist. Do not invent command names or assume a tool is installed.

---

## 8. Definition of done

A task is done only when:

- The approved acceptance criteria are met.
- Tests for the new behaviour pass.
- Integrity gates pass.
- No secret, sealed value, or weight enters a public artefact.
- Documentation is updated when behaviour or schema changes.
- The final report states what changed, what was tested, and what remains unverified.

---

## 9. Stop and ask

Stop before proceeding if:

- The requirement is ambiguous or contradicts `design.md` / `plan.md`.
- A new dependency or external service is needed.
- A data schema, scientific formula, potency direction, SI rule, or blind protocol would change.
- The task touches `private_sealed/`, `data/unblinded/`, `model.cbm`, `sealed_manifest.json`, or the nonce.
- The task requires deployment, a `BLIND_MODE` change, or a change to the frozen `v1.0-paper` release.
- A test failure requires a fix outside the current scope.
- You cannot verify a scientific claim from the available evidence.

---

## 10. Required final report

End every task with a short report:

```text
Changed:
- ...

Tested:
- ...

Unverified:
- ...

Risks / next:
- ...
```

Never claim a check passed if you did not run it.
