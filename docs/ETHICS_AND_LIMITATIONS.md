# Ethics and Limitations

> **Research Use Only** — Computational hypothesis tool; not validated for clinical or diagnostic decisions.

---

## 1. Scope

This project studies ferroptosis inducers and statin sensitization in TNBC cell lines in vitro,
with computational analysis. It does not involve patients, human samples, or clinical decisions.

The companion is a communication and provenance tool for that preclinical work.

---

## 2. In vitro and computational limits

- Cell-line results are not patient results. TNBC is heterogeneous, and no finite panel
  represents it.
- The model predicts **AUC sensitivity**, not mechanism, efficacy, safety, or clinical response.
- An AUC estimate is not a replacement for an IC50 curve, MTT readout, rescue control, or SI.
- Rest-protein associations are hypothesis-generating, not causal.
- Statin and combination effects are preclinical hypotheses.
- Uncertainty intervals are model-calibration estimates, not guarantees.
- OOD similarity is a chemistry warning, not proof of generalisation.

---

## 3. Cell-line representation bias

DepMap and CTRPv2 are valuable public resources but have known limits:

- Cancer cell lines are selected, immortalised models, not primary tumours.
- TNBC representation is incomplete and uneven across subtypes and ancestry.
- Pharmacogenomic screens differ in assay protocols, dose ranges, and quality control.
- MCF10A is non-tumorigenic and has no DepMap RNA profile in the supplied data; it is a wet-lab
  SI control, not a CTRPv2 ground-truth group.
- MCF7 is hormone-receptor-positive, not a matched isogenic control.
- Passage number, media, serum, confluence, and plate effects can change MTT results.

These biases belong in the paper's limitations, not only in the software.

---

## 4. Privacy by design

- No user accounts, profiles, or RBAC.
- No cookies, analytics, advertising pixels, or fingerprinting.
- No request-body, IP, or SMILES logging in the inference service.
- Structured error logs are limited to timestamp, path, HTTP status, latency, error class,
  model version, and an opaque request ID; 7-day retention.
- Rate limiting is in memory and never persisted.
- CORS is restricted; it is not treated as authentication.
- GitHub issue templates warn against pasting private SMILES, unpublished wet-lab results,
  sealed values, credentials, or patient data.

---

## 5. Data ethics and licensing

- No patient data is processed.
- Public upstream data remains under its own terms; see `docs/DATA_SOURCES.md`.
- Curated project-owned extracts and figures use CC-BY-4.0; code uses MIT.
- Unpublished wet-lab results remain under the study embargo.
- Sealed predictions and weights are excluded from the pre-unblinding archive.
- Zenodo deposits are two-stage and immutable by version.

---

## 6. Governance

- The academic supervisor holds **Stop-the-Line** authority for scientific errors.
- Technical integrity failures can be stopped by the maintainer immediately.
- Corrections are append-only or versioned; released values are never silently edited.
- An Erratum Banner and journal notification are required for substantive errors.
- Retraction is possible if a claim cannot be supported.
- Sealed custody is dual-control: lead researcher working copy plus encrypted supervisor
  backup, with restore drills.

See `docs/BLIND_CUSTODY.md` and `docs/OPERATIONS_AND_MONITORING.md`.

---

## 7. Responsible communication

- Always show uncertainty and the baseline.
- Never describe a compound as "effective" in patients.
- Prefer "computational sensitivity estimate", "preclinical hypothesis", and
  "requires wet-lab validation".
- Do not use the tool to select or justify patient treatment.
- Report negative or non-significant findings as transparently as positive ones.

---

## 8. Dual use

Drug-repurposing hypotheses could be misread as actionable medical advice. The interface,
documentation, API, and paper must keep the non-clinical disclaimer visible. No feature should
suggest dosing, patient selection, or treatment.

---

## 9. Accessibility and equity

- Target WCAG 2.1 AA.
- Okabe-Ito colour tokens are always paired with icon and text.
- Keyboard operation, 200% zoom, print contrast, and screen-reader structure are required.
- Free-tier hosting must not become a barrier to scientific access; the static archive remains
  available through Zenodo.

---

## 10. What this project does not establish

- That any compound is safe or effective in humans.
- That a rest protein is a validated target.
- That statin pre-treatment improves clinical outcomes.
- That the model generalises beyond its panel and chemistry space.

---

## 11. Reporting a concern

- Technical bug: GitHub issue template `Bug report`.
- Scientific erratum: GitHub issue template `Scientific erratum`.
- Sensitive or private concern: contact the corresponding author listed in the paper.
