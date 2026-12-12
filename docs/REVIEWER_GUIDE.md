# Reviewer Guide

A five-minute walkthrough for peer reviewers of the `v1.0-paper` companion.

> **Research Use Only** — not validated for clinical or diagnostic decisions.

The live app is read-only. Tabs use `?tab=predictions|statin|proteins|explorer`; utility pages use
`?page=methods|downloads|reviewer|citation`.

---

## 1. Five-minute walkthrough

| Minute | Step | Expected outcome |
|---|---|---|
| 0:00 | Open the site and read the header. | Leakage audit status, Git tag/commit, `BLIND_MODE`, and the mandatory disclaimer are visible without scrolling. |
| 0:30 | Open **Sealed Predictions & Validation**. Inspect the Sealed Vault. | Model version, feature hash, commit, seal timestamp, prediction count, and both public SHA-256 commitments are present. |
| 1:15 | Compare a prediction row with its uncertainty and baseline fields. | During blind mode both are literal `[HIDDEN — BLIND_MODE=ON]`. No point estimate appears. |
| 2:00 | Check split badges and a censored row. | `Seen` / `Held-out` / `Prospective` are text + icon. Right-censored rows are labelled and pinned to the bottom. |
| 2:45 | Open **Statin Pre-treatment & Combinations**. | The three-stage schematic, `DRI > 1 = sensitization`, Bliss/SI direction text, and DFO/NAC rescue panel are legible. |
| 3:30 | Open **Rest Proteins & Repurposing**. | ChEMBL / OpenTargets / L1000 are side by side. Conflicts are explicit. The hypothesis-only caveat is visible. |
| 4:15 | Open **Live Explorer**. | It is locked with a clear explanation; no SMILES is sent and no cached prediction appears. |
| 4:45 | Use **Print-to-PDF**. | Light, high-contrast output with Git tag/commit, UTC timestamp, and disclaimer in the footer. |

---

## 2. Verification checklist

- [ ] **Leakage Audit: PASS** is shown in the header (or the honest current status with an icon).
- [ ] The seal timestamp is earlier than any wet-lab assay date (when wet-lab rows exist).
- [ ] Rank #1 is the **lowest** IC50 or AUC, and the caption states the potency direction.
- [ ] Right-censored rows show `> Max Dose` and sit at the bottom as `Censored (unranked)`.
- [ ] SI is `SI ≥ X`, `SI ≤ X`, or `SI Indeterminate` whenever an IC50 is censored.
- [ ] `BLIND_MODE=ON` contains **no numeric** prediction, uncertainty, baseline, or wet-lab value
      in the DOM or `predictions_manifest_view.json`.
- [ ] `Research Use Only` disclaimer is visible on every view.
- [ ] Print preview is light/B&W and retains the provenance footer.

---

## 3. How to check the hidden values

1. Open DevTools → Elements and search for `[HIDDEN — BLIND_MODE=ON]`.
2. Open DevTools → Network and inspect `predictions_manifest_view.json`.
3. Confirm the rows carry compound, cell line, protocol, metric, and split metadata only.
4. Confirm `prediction_value`, `uncertainty_low`, `uncertainty_high`, `baseline_value`, and
   `wetlab_result` are strings equal to the hidden literal.
5. Do not treat a missing value as zero or as evidence of inactivity.

The public manifest is `data/public/sealed_manifest.json`. The explicit payload and nonce are private until the approved reveal.

---

## 4. What to conclude

You may conclude that the public bundle contains a timestamped commitment, hidden study-panel rows, documented provenance, and an audit trail.

You may **not** conclude that any compound is effective in patients, that a hidden prediction is correct, or that a rest-protein association is causal. Wet-lab IC50, rescue, and SI validation remain separate.

---

## 5. Reporting a problem

- Technical: GitHub `Bug report` issue template.
- Scientific: GitHub `Scientific erratum` issue template.
- Do not paste private SMILES, unpublished wet-lab results, sealed values, nonces, credentials, or patient data.
- Academic correspondence: the corresponding author listed in the paper.
