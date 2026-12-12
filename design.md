# design.md

> **Status:** Approved design baseline for `v1.0-paper`
> **Sources of truth:** Product Brief v0.1, MVP Scope v1.0-paper, and the 100-question decision log including final resolutions 1–15.
> **Product UI language:** English / LTR only in `v1.0-paper`.
> **Non-goals:** clinical or diagnostic use, user accounts, uploads, payments, advertising, analytics, cookies, runtime database.

---

## 1. Experience goals

The product is a **Minimalist Dark Bio-Workbench**: a calm, dense, legible scientific surface that lets a peer reviewer verify provenance and scientific integrity in minutes, while letting the research team inspect predictions, protocols, and wet-lab results without ambiguity.

Experience principles:

1. **Integrity is visible before results.** The persistent header always exposes leakage-audit status, Git commit/tag, `BLIND_MODE`, and the mandatory `Research Use Only` disclaimer.
2. **Uncertainty is never optional.** Every prediction is displayed with its uncertainty interval and baseline comparison.
3. **No fake certainty.** Censored, pending, out-of-distribution, and unverified values are labelled explicitly. The UI never fills gaps with plausible-looking numbers.
4. **Color is secondary.** Okabe-Ito colors are always reinforced by an icon and a text badge. Grayscale and color-blind users must lose no meaning.
5. **The paper is the record; the app is the companion.** Every screen links back to the model version, data source version, commit, and timestamp that produced it.
6. **Print is a first-class output.** A pure-CSS `@media print` mode produces a high-contrast light document suitable for `Print-to-PDF`, with Git commit/tag and UTC timestamp in the page footer.
7. **Read-only means read-only.** There is no account, upload, edit, delete, or write action in the UI.

---

## 2. Audience and jobs

| Audience | Job to be done | Primary surfaces |
|---|---|---|
| Peer reviewer | Verify that predictions were sealed before wet-lab results, that baselines are fair, and that leakage/circularity were audited. | Header, Sealed Predictions & Validation, Methods & Provenance, Reviewer Guide |
| Computational research team | Inspect model behaviour, splits, uncertainty, OOD cases, and provenance. | All tabs, Live Explorer, Data & Downloads |
| Wet-lab team | Confirm the intervention/protocol, statin timing, rescue controls, and where their assay results appear. | Statin Pre-treatment & Combinations, Sealed Predictions & Validation |
| Academic supervisor | Approve scientific release, inspect corrections, and exercise Stop-the-Line authority. | Methods & Provenance, Errata, release metadata |
| Public reader | Understand the study and explore hypotheses without mistaking the tool for clinical advice. | Overview, Rest Proteins & Repurposing, Live Explorer |

---

## 3. Visual identity

### 3.1 Direction

- Dark, low-glare canvas with cool blue/indigo surfaces.
- Thin borders, restrained elevation, no decorative gradients behind data.
- Monospaced typography for hashes, commits, timestamps, units, and numeric values.
- Dense scientific tables, generous row height only where touch or reading requires it.
- Print mode switches to white background, near-black text, and high-contrast rules.

### 3.2 Color tokens

Okabe-Ito is the only categorical data palette. Status colors are always paired with icon + text.

| Token | Dark theme | Print theme | Use |
|---|---|---|---|
| `--bg-canvas` | `#0A1020` | `#FFFFFF` | Page background |
| `--bg-surface` | `#101A2E` | `#FFFFFF` | Cards, tables |
| `--bg-elevated` | `#16223A` | `#F5F5F5` | Menus, expanded rows |
| `--border-subtle` | `#263653` | `#B0B0B0` | Dividers |
| `--border-strong` | `#3B5278` | `#666666` | Focused/selected containers |
| `--text-primary` | `#EAF2FF` | `#111111` | Body text |
| `--text-secondary` | `#B7C6DD` | `#333333` | Secondary text |
| `--text-muted` | `#8798B3` | `#555555` | Captions, disabled text |
| `--focus-ring` | `#F0E442` | `#000000` | Keyboard focus |
| `--oi-orange` | `#E69F00` | `#B36B00` | Categorical / warning accent |
| `--oi-sky` | `#56B4E9` | `#0072B2` | Primary accent, prediction |
| `--oi-green` | `#009E73` | `#006B4F` | Success / rescue pass |
| `--oi-yellow` | `#F0E442` | `#8A7A00` | Focus / highlight |
| `--oi-blue` | `#0072B2` | `#005A8C` | Links, secondary accent |
| `--oi-vermillion` | `#D55E00` | `#A33F00` | Error / OOD / failed rescue |
| `--oi-purple` | `#CC79A7` | `#8E3F68` | Sealed / held-out |
| `--oi-gray` | `#999999` | `#666666` | Neutral / censored |

Rules:

- Never use red/green alone to distinguish pass/fail.
- Never rely on hue for chart series; use shape, line style, label, or pattern too.
- Text contrast: minimum 4.5:1 for normal text and 3:1 for large text and UI boundaries.
- In print, Okabe-Ito may be darkened but must stay distinguishable in grayscale; the text label remains authoritative.

### 3.3 Typography

Use system fonts only (zero external font requests).

```css
--font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
  "Helvetica Neue", Arial, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas,
  "Liberation Mono", monospace;
```

| Role | Size / line height | Weight | Notes |
|---|---|---|---|
| Display | 32 / 40 | 600 | Overview headline only |
| H1 | 24 / 32 | 600 | Page title |
| H2 | 20 / 28 | 600 | Section title |
| H3 | 16 / 24 | 600 | Card/table group title |
| Body | 15 / 24 | 400 | Default |
| Table | 13 / 20 | 400 | Numeric cells use mono |
| Caption | 12 / 18 | 400 | Muted |
| Mono | 12 / 18 | 400 | Hashes, commits, timestamps, units |

### 3.4 Spacing, radius, elevation, motion

- Spacing scale: `4, 8, 12, 16, 24, 32, 48, 64`.
- Radius: `4` (inputs/badges), `8` (cards), `12` (dialogs), `999` (pills).
- Elevation: one subtle shadow for overlays only; no shadow on tables.
- Motion: `150ms ease` for disclosure/expand; respect `prefers-reduced-motion`.
- Z-index: header `100`, dropdown `200`, dialog `300`, toast `400`.

#### Bio-Workbench visual craft and motion system

- **Asymmetric workbench grid:** on `lg+`, a `300px` sticky provenance rail beside a wide data workspace (`grid-template-columns: 300px minmax(0, 1fr)`). On smaller screens it collapses to one column in reading order.
- **Hairline structure:** prefer `1px` dividers in `--border-subtle` and open whitespace over nested rounded cards. A card is used only for a true grouping boundary, never card-inside-card.
- **Numeric alignment:** all values, ranks, units, hashes, and timestamps use `font-variant-numeric: tabular-nums` (plus the mono stack for hashes/units where appropriate).
- **Motion language:** purposeful, short, and interruptible.
  - Duration: `160ms–220ms`.
  - Curve: `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Uses: sliding tab indicator, row-accordion reveal, SVG pipeline pulse, copy-confirmation morph, and short staggered table rows (total stagger ≤ `240ms`).
  - Hardware-friendly properties only (`transform`, `opacity`, `grid-template-rows` where supported).
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` sets all animations/transitions to none and removes stagger delays.
- **Print:** `@media print` disables all motion, exposes all accordion/table content, and keeps the static high-contrast light layout.
- **Scrollbars:** thin dark scrollbars on data regions, with a visible fallback for keyboard focus.

### 3.5 Breakpoints

| Name | Width | Behaviour |
|---|---|---|
| `sm` | `< 640` | Single column, stacked header, cards replace wide tables |
| `md` | `640–1023` | Two-column summaries, tables scroll horizontally |
| `lg` | `1024–1279` | Desktop-first tables, sticky first column |
| `xl` | `≥ 1280` | Full scientific layout, max content width `1440` |

---

## 4. Information architecture

### 4.1 Site map

| Route / query | Purpose | Primary content |
|---|---|---|
| `/` | Overview | Study summary, integrity summary, sealed count, quick links |
| `/?tab=predictions` | Tab 1 | Sealed predictions, baseline, uncertainty, comparison plot, wet-lab validation |
| `/?tab=statin` | Tab 2 | Statin pre-treatment timeline, IC50 shift/DRI, Bliss, rescue controls |
| `/?tab=proteins` | Tab 3 | Rest-protein evidence, conflicts, export |
| `/?tab=explorer` | Tab 4 | SMILES input, 2D preview, OOD and live inference |
| `/methods-provenance` | Methods | Model card summary, leakage audit, commit-reveal explanation, versions |
| `/data-downloads` | Data | CSV/JSON/Parquet, Zenodo DOI links, source licences |
| `/reviewer-guide` | Reviewer | Five-minute walkthrough, FAQ, what to verify |
| `/citation` | Citation | BibTeX, acknowledgments, paper link |
| `/404` | Fallback | Return to overview |

The four main tabs are selected by URL query parameter (`?tab=predictions|statin|proteins|explorer`) so deep links work on Vercel and GitHub Pages without a client-side router or server rewrite. Utility pages use static paths. Invalid or missing `tab` values fall back to Overview with a visible, non-blocking notice.

### 4.2 Navigation

- **Integrity & Provenance Header** (persistent, sticky).
- **Tab bar** directly below the header on desktop; horizontally scrollable on mobile.
- **Footer** with utility links, version, commit/tag, UTC build timestamp, and the disclaimer.

---

## 5. Integrity & Provenance Header

Anatomy, left to right:

1. Product mark + short study label.
2. `Leakage Audit` chip: `PASS` (check icon), `FAIL` (octagon), or `PENDING` (clock).
3. `Git` chip: tag and short commit, monospaced, copy button, full value in tooltip.
4. `BLIND_MODE` chip: `ON` with lock icon or `OFF` with unlock icon.
5. `Research Use Only` disclaimer chip.

Behaviour:

- Always visible on screen and included in print metadata.
- If any integrity check fails, the header switches to a blocking `INTEGRITY MISMATCH` state and all data views below are disabled until resolved.
- On mobile, items stack into two rows; the disclaimer is never hidden behind a menu.
- The commit/tag and `BLIND_MODE` state are the same values shown in the footer and in the API response metadata.
- The header must be readable at 320 px width and at 200% zoom.

---

## 6. Screen descriptions

### 6.1 Overview (`/`)

- One-sentence study summary and the `Research Use Only` callout.
- Three summary cards: sealed predictions count, leakage-audit status, last unblinding/release event.
- Quick links to the reviewer guide, the four tabs, and the data downloads.
- A "what this tool is / is not" panel.
- If `BLIND_MODE=ON`, a lock banner explains what is hidden and what remains visible.

### 6.2 Sealed Predictions & Validation (Tab 1)

Primary purpose: prove temporal separation and compare predictions against baseline and wet-lab results.

Sections:

1. **Seal metadata card**
   - Model version, feature snapshot hash, commit/tag, sealed-at UTC timestamp, commitment hash.
   - `Verified against manifest` success state or `INTEGRITY MISMATCH`.
2. **Prediction table** (see 7.3).
   - Columns: Rank, Intervention, Cell line, Protocol, Metric, Prediction, Uncertainty, Baseline, Split, Sealed at (UTC), Status, Wet-lab result.
   - In `BLIND_MODE=ON`, the Prediction, Uncertainty, and Wet-lab result cells are `[HIDDEN — BLIND_MODE=ON]`; protocol metadata, commit, and timestamp remain visible.
3. **Range comparison plot** (see 7.4).
4. **Validation strip**
   - Wet-lab `IC50 (µM)`, `SI` interval, `Rescue control` status, `High variance` badge, `Pending` badge, `RevisionNote` badge.
5. **Legend and method note**
   - Explains potency direction, censoring, and split badges.

Empty/loading/error states are defined in Section 9.

### 6.3 Statin Pre-treatment & Combinations (Tab 2)

Primary purpose: make the sequential protocol and the combination arithmetic inspectable.

Sections:

1. **Three-step timeline**
   - `t = -Xh Statin Sensitizer → t = 0h Ferroptosis Inducer ± Rescue Control → Viability / IC50 Readout`.
   - Each step: time, agent, dose, duration, purpose.
2. **Metric cards**
   - `IC50 Shift`: IC50 alone vs IC50 with statin, fold change.
   - `DRI`: `IC50_alone / IC50_with_statin`; values `> 1` mean sensitization.
   - `Bliss`: expected additive effect vs observed; delta and interpretation label (`Synergy`, `Additive`, `Antagonism`, `Exploratory`).
3. **Rescue control panel**
   - DFO and NAC status (`Pass`, `Fail`, `Not applicable`, `Pending`) with icon + text.
4. **Combination matrix**
   - Rows: inducer; columns: statin timing/dose; cells show effect size and status, not color alone.
5. **Protocol notes**
   - Units, replicates, and links to wet-lab summary rows.

If a value is missing, show `Protocol defined; wet-lab result pending` rather than zero.

### 6.4 Rest Proteins & Repurposing (Tab 3)

Primary purpose: present hypothesis-generating evidence with explicit provenance and conflicts.

- Filter bar: text search, source (`ChEMBL`, `OpenTargets`, `L1000`), relation type, disease, evidence strength, and `Export CSV/JSON`.
- Table columns: Intervention, Off-target/Downstream protein, Relation, Associated disease, ChEMBL evidence, OpenTargets evidence, L1000 evidence, Conflict, Source versions.
- Evidence cells use `Reported`, `Not listed`, or `Contradicts` with icon + text. Sources are never silently merged.
- Row expansion shows evidence details, source identifier, retrieval date, and external links (`rel="noopener noreferrer"`).
- Export respects active filters and includes source versions and a generated-at timestamp.
- A persistent caveat: `Hypothesis-generating evidence only; not a validated mechanism or clinical recommendation.`

### 6.5 Live Explorer (Tab 4)

Primary purpose: allow exploratory SMILES inference **only when the blind is off and the model service is available**.

Layout:

1. Input panel: SMILES field, cell-line selector, model-version selector, helper text with limits (`≤ 500 characters`), and `Run inference`.
2. Local 2D preview via bundled `SmilesDrawer`; no SMILES leaves the browser for rendering.
3. Result card: prediction, metric, uncertainty interval, baseline, `ood_flag`, `split_status`, model version, feature hash, disclaimer.
4. Callout banners: `Seen`, `Held-out`, `Prospective`, `OOD / Unseen SMILES`.
5. Service state area: `BLIND_MODE` disabled, HF sleeping/cold start, loading, error, success.

Rules:

- During `BLIND_MODE=ON`, the entire panel is disabled with a lock banner. No input is sent.
- During HF cold start, show a `20–30s` wait notice and a retry action. Never show cached or fabricated predictions.
- `422` for missing cell expression: explicit refusal.
- `404` for unknown model version: explicit refusal, no fallback.
- `429`: retry-after message.
- `5xx`: static tables remain available; the error names the failing service without stack traces.
- Invalid SMILES: local validation message; no request.
- OOD is a warning, not a refusal, unless the model/config explicitly refuses (`TBD` per model rules).

### 6.6 Methods & Provenance (`/methods-provenance`)

- Model card summary, intended use, limitations.
- Leakage/circularity audit summary and link to the audit artifact.
- Commit-reveal explanation with a plain-language diagram.
- Data sources and licence status.
- Version history and changelog.
- Correction/erratum history.

### 6.7 Data & Downloads (`/data-downloads`)

- Download cards for CSV, JSON, and Parquet.
- Zenodo pre-unblinding DOI and final DOI (the latter only after release).
- Licence summary and citation requirement.
- A warning that downloads may contain values hidden in the UI during `BLIND_MODE=ON`; therefore sealed artifacts are not offered for download until unblinding.

### 6.8 Reviewer Guide (`/reviewer-guide`)

The five-minute walkthrough (Section 8), FAQ, and a "what to check" checklist:

- Leakage audit status.
- Baseline fairness.
- Sealed timestamp vs wet-lab date.
- Split badges.
- Uncertainty displayed.
- Censored/SI handling.
- Print footer provenance.

### 6.9 Citation (`/citation`)

- BibTeX block with copy button.
- Paper citation, software citation, dataset DOI.
- Acknowledgments and funding statements (`TBD` content).
- Licence summary (MIT for code, CC-BY-4.0 for curated data and figures).

### 6.10 404

- Short message, links to Overview and Reviewer Guide, and the commit/tag in the footer.

---

## 7. Components and design tokens

### 7.1 StatusBadge

Anatomy: icon + short label + optional detail. Never color-only.

| Badge | Icon | Token | Meaning / SR text |
|---|---|---|---|
| `Seen` | eye | `--oi-sky` | "In-training compound or cell line; seen by the model" |
| `Held-out` | split | `--oi-purple` | "Held-out; not used in training" |
| `Prospective` | seal | `--oi-orange` | "Prospective; sealed before wet-lab result" |
| `OOD` | warning triangle | `--oi-vermillion` | "Out of distribution; unseen chemistry" |
| `Censored` | greater-than | `--oi-gray` | "Right-censored above maximum dose" |
| `Pending` | clock | `--oi-gray` | "Wet-lab result pending" |
| `High variance` | triangle | `--oi-orange` | "Coefficient of variation above 20 percent" |
| `Rescue failed` | octagon | `--oi-vermillion` | "Rescue control failed; mechanism unconfirmed" |
| `Revision` | note | `--oi-blue` | "Revision note attached to this assay" |
| `Sealed` | lock | `--oi-purple` | "Sealed prediction; value hidden during blind mode" |

### 7.2 Potency formatting

- `IC50`: three significant figures + `µM` in the header, e.g. `12.4`.
- `AUC`: three decimals, e.g. `0.842`.
- Uncertainty: `[lower, upper]` with the same precision as the point estimate.
- `pIC50`: shown in tooltip/expanded detail as `−log10(IC50 µM)`.
- Censored: `> 25.0 (max dose)` or `> Max Dose`; never a bare number.
- SI: `SI 2.4 [1.8, 3.1]`, or `SI ≥ 2.4`, `SI ≤ 0.6`, `SI indeterminate`.
- Missing: `Not available`, never `0`, `N/A` without reason, or a placeholder estimate.

### 7.3 PotencyTable

- Compact, ascending by default: lower IC50 (µM) or lower AUC = stronger potency = `Rank #1`.
- A persistent caption: `Potency direction: lower is stronger. Rank #1 = lowest value.`
- Right-censored `> Max Dose` rows are pinned to the bottom and labelled `Censored (unranked)`; for rank-based metrics they receive the worst rank/relevance, never a favourable rank.
- Column header tooltips explain units and direction.
- Sort indicator is textual (`Ascending: strongest first`) plus an arrow icon.
- Sticky header and sticky first column on wide tables.
- Row expansion for details, provenance, and revision notes.
- Export visible rows as CSV/JSON.
- Keyboard: header sort controls are buttons; row expansion uses `aria-expanded`.

### 7.4 RangeComparisonPlot

- Horizontal dot-and-whisker chart, one row per intervention.
- X-axis: the selected metric only. IC50 uses a log scale; AUC uses CTRPv2's native continuous scale (`>= 0`, lower = stronger, no cross-fold normalization).
- Marks: prediction (filled circle), uncertainty (whisker), baseline (dashed vertical line), wet-lab result (diamond), censored (arrow at max dose).
- Toggle between metrics; never overlay AUC and IC50 on the same axis.
- Legend uses shape + label, not color alone.
- Every plot has an accessible table equivalent (visible expandable table or screen-reader-only table with the same data).
- Empty/insufficient data state: `No paired prediction and validation values yet.`

### 7.5 SealedVault

- Card with lock icon and `BLIND_MODE=ON` title.
- Visible metadata: model version, protocol, Git commit/tag, sealed-at UTC, commitment hash, and verification link.
- Hidden cells use a dashed border and literal text `[HIDDEN — BLIND_MODE=ON]`. No blur, no skeleton that resembles data, no value in the DOM or network response.
- When `BLIND_MODE=OFF`, hidden cells become values with a `Revealed` badge and a `Verify commitment` link.
- If the manifest does not verify: `INTEGRITY MISMATCH`; values are not shown.

### 7.6 StatinTimeline

- Three ordered steps with connecting line/arrow.
- Desktop: horizontal; mobile: vertical.
- Each step: time offset, intervention, dose/unit, purpose, and status badge.
- Step 3 includes the readout type (`Viability`, `IC50`, `SI`).
- Accessible as an ordered list (`<ol>`) with time and labels in text.

### 7.7 MetricCard

Used for IC50 Shift, DRI, Bliss, SI.

- Label, value, unit, direction sentence, and source link.
- Direction examples: `DRI > 1 indicates sensitization`, `SI > 1 indicates selectivity toward TNBC`.
- If censored: show the interval/inequality, not a point.
- If missing: `Pending` with reason.

### 7.8 RestProteinTable

- Toolbar: search, multi-select source filter, relation filter, disease filter, clear, export.
- Header: source-version chips (`ChEMBL 34`, `OpenTargets 24.09`, `L1000 ...`).
- Cells: `Reported` / `Not listed` / `Contradicts`, each with icon.
- Conflict column: `Conflict` only when sources explicitly disagree; `Not listed` is not a conflict.
- Row expansion: evidence details and links.
- Responsive: at `sm`, rows become stacked evidence cards; filters collapse into a disclosure panel.
- Export includes active filters, source versions, and generated-at UTC.

### 7.9 LiveExplorer

- Input group with label, help text, validation message, and character counter.
- 2D preview canvas has a text alternative (`aria-label` with molecule name or "2D structure preview").
- `Run inference` is disabled when input invalid, blind mode active, or service unavailable.
- Loading uses a determinate-ish wait state with elapsed seconds and a cancel/retry action.
- Result card is announced with `aria-live="polite"`; errors use `role="alert"`.
- No result is persisted in browser storage.

### 7.10 CalloutBanner

Variants: `info`, `success`, `warning`, `error`, `sealed`, `ood`, `pending`.

- Icon + title + body + optional action.
- `error` uses `role="alert"`; others use `role="status"` when dynamically inserted.
- Never dismissible if it carries integrity or disclaimer information.

### 7.11 RevisionNoteBadge

- Shows `Revision` + count.
- Expands to an append-only list: revision id, assay/prediction id, field, old value, new value, reason, author, UTC timestamp, Git commit.
- The original value is never deleted or visually hidden.

### 7.12 CitationBlock

- BibTeX in a monospaced preformatted block with copy button.
- Copy success announced to screen readers.
- Includes paper, software, and dataset entries.

---

## 8. User journeys

### 8.1 Five-minute peer-reviewer walkthrough

| Minute | Step | Expected outcome |
|---|---|---|
| 0:00 | Open the site. Read the header. | Leakage audit status, Git commit/tag, `BLIND_MODE`, and `Research Use Only` are visible without scrolling. |
| 0:30 | Open Sealed Predictions & Validation. Inspect the seal metadata. | Commit, UTC timestamp, model version, feature hash, and commitment hash are visible. |
| 1:15 | Compare a prediction with its uncertainty and baseline. | No point estimate appears without an interval and a baseline. |
| 2:00 | Check split badges and a censored row. | `Seen` / `Held-out` / `Prospective` are explicit; censored rows are at the bottom and labelled. |
| 2:45 | Open Statin Pre-treatment & Combinations. | The three-step protocol, DRI direction, Bliss interpretation, and rescue status are legible. |
| 3:30 | Open Rest Proteins & Repurposing. | Source evidence is side by side; conflicts are explicit; the hypothesis-only caveat is visible. |
| 4:15 | Open Live Explorer. | If blind mode is on, it is disabled with a clear explanation; if HF is asleep, a 20–30s wait notice appears with no fake result. |
| 4:45 | Use Print-to-PDF. | Light, high-contrast output with Git commit/tag and UTC timestamp in the footer. |

### 8.2 Computational maintainer: seal and release

1. Build the model and predictions.
2. Generate canonical predictions JSON and the 256-bit nonce.
3. Compute `predictions_sha256` and `weights_sha256`.
4. Write `sealed_manifest.json`.
5. Commit only the manifest and permitted public artifacts.
6. Create an annotated tag and the pre-unblinding Zenodo deposit.
7. After wet-lab completion and supervisor approval, run the unblinding workflow.
8. Verify the commitment, deploy `v1.0-paper`, and publish the final DOI.

### 8.3 Wet-lab intake

1. The wet-lab team fills `mtt_measurements.csv` and `mtt_summary.csv`.
2. `validate_wetlab.py` runs locally and in CI.
3. Hard failures block; soft warnings require an explicit acknowledgement.
4. The maintainer commits the batch with `assay_id`s.
5. The UI shows `Pending` until the batch is complete and approved.

### 8.4 Public reader

1. Land on Overview.
2. Read what the tool is and is not.
3. Explore the static tabs.
4. Use Live Explorer only if available.
5. Download data or cite the paper.

---

## 9. States

| State | Trigger | UI behaviour | Data rule |
|---|---|---|---|
| `BLIND_MODE=ON` | Manifest state | Sealed vault with visible metadata; hidden cells; lock banner | No prediction/uncertainty/wet-lab values in DOM, network, source maps, or archive |
| `Pending` | Wet-lab batch incomplete | Clock badge + reason; row remains visible | No fabricated value |
| `Loading` | Static data or API request | Skeleton with labels, no numbers; elapsed time after 2s | No cached/fake prediction |
| `HF sleeping` | Inference request before container wakes | `20–30s` notice, disabled input, retry; other tabs unaffected | No cached/fake prediction |
| `Empty` | Filter has no rows | `No rows match these filters` + reset | Never render zero as a substitute |
| `Error 404` | Unknown model version | Refusal message; no fallback | Do not silently use another model |
| `Error 422` | Missing cell expression | Refusal message naming the cell line | No prediction |
| `Error 429` | Rate limit | Retry-after message; input preserved | No queue illusion |
| `Error 5xx` | API failure | Service error + static fallback link | No partial/fake result |
| `INTEGRITY MISMATCH` | Manifest/hash verification fails | Blocking alert; data views disabled; contact maintainer | Do not display unverified values |
| `Success` | Verified data | Values with interval, baseline, badges, provenance | All values traceable to a manifest/assay id |

Loading copy example: `Loading sealed prediction metadata…`
Error copy example: `The inference service is unavailable. Static tables and sealed metadata remain available.`

---

## 10. Responsive behaviour

- **Desktop-first** for scientific tables; no attempt to squeeze all columns into a phone.
- `≥ 1024px`: full table, sticky header and first column, side-by-side plot.
- `640–1023px`: table scrolls horizontally inside a labelled region; summary cards above; filters wrap.
- `< 640px`:
  - Header stacks.
  - Tabs scroll horizontally with visible edge fade and keyboard support.
  - Tables become summary cards by default, with `View full table` for the accessible table.
  - Dot-and-whisker becomes a vertical range list.
  - Statin timeline becomes vertical.
  - Rest-protein rows become stacked evidence cards.
- Touch targets ≥ 44×44 CSS px.
- No content is removed on mobile; it is reorganized.
- 200% zoom must not clip text or hide controls.

---

## 11. Accessibility

Target: **WCAG 2.1 AA**.

Requirements:

- `lang="en"` and `dir="ltr"` on the document.
- Skip link to main content.
- Landmarks: header, nav, main, footer.
- One H1 per page; logical heading order.
- Full keyboard operation: tab bar follows the ARIA tabs pattern (arrow keys, Home/End), dialogs trap focus and restore it, no keyboard traps.
- Visible focus indicator with at least 3:1 contrast.
- Table headers use `<th scope="col">` / `scope="row"`; sortable headers are buttons with `aria-sort`.
- Charts have text alternatives and a table equivalent; no meaning is conveyed only by the chart.
- Status badges have accessible names that include the text label, not just color.
- Form errors are linked with `aria-describedby` and announced.
- `aria-live` for async inference results and errors.
- Respect `prefers-reduced-motion`.
- No autoplaying media.
- Do not disable pinch zoom.
- Print CSS is monochrome-legible.

Testing matrix:

- Automated: Lighthouse, axe DevTools.
- Manual: keyboard-only, 200% zoom, grayscale/color-blind simulation, print preview.
- Screen reader: Orca on Linux, or NVDA on Windows / VoiceOver on macOS-Safari, covering the main tabs and tables.
- Browsers: latest Chrome, Firefox, Edge, Safari desktop; mobile viewport in Chrome and Safari.

---

## 12. Print design

- Pure CSS `@media print`; core content must print without JavaScript.
- Page: A4/Letter, margins `12–16mm`.
- Background white, text near-black, borders gray; no dark surfaces.
- Hide navigation, tab bar, buttons, filters, and live-inference controls.
- Keep the provenance metadata and disclaimer.
- Repeat table headers across pages; avoid breaking a row across pages.
- Charts: print the accessible table equivalent and a simplified high-contrast plot.
- Links: show the visible label; optionally include the URL for external references in a footnote (`TBD`).
- Footer on every printed page: `Git <tag> / <short-commit> · UTC <timestamp> · Research Use Only`.
- Implementation note: a fixed-position print footer repeats in Chromium-based `Print-to-PDF`; verify in the target browser before release. If a browser does not repeat it, place the metadata at the top and bottom of the content and document the limitation.
- Test in black-and-white and at 100% scale.

---

## 13. Content and microcopy

Mandatory exact disclaimer:

> `Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.`

Required wording:

- Blind: `[HIDDEN — BLIND_MODE=ON]`
- Blind explanation: `Predictions are hidden during blind mode. Protocol metadata, Git commit, and seal timestamp remain visible.`
- Censored: `Right-censored: IC50 is above the maximum tested dose.`
- Pending: `Wet-lab result pending.`
- OOD: `OOD / Unseen SMILES: outside the validated chemistry space; treat as exploratory.`
- SI interval: `SI is shown as a bound because one or both IC50 values are censored.`
- HF sleep: `Live Explorer is waking up or temporarily unavailable. Static tables and sealed predictions remain fully accessible.`
- Integrity mismatch: `INTEGRITY MISMATCH — do not cite this page. The displayed data could not be verified against the sealed manifest. Contact the maintainer.`
- Potency: `Potency direction: lower IC50 (µM) or lower AUC is stronger. Rank #1 is the lowest value.`

Avoid clinical language such as "responds to treatment", "effective in patients", or "predicts outcome". Prefer "computational sensitivity estimate", "hypothesis-generating", "preclinical".

---

## 14. Measurable UI/UX acceptance criteria

1. The header contains leakage status, Git commit/tag, `BLIND_MODE`, and the disclaimer on every page; at 320 px width all four remain reachable without a menu.
2. `BLIND_MODE=ON`: automated DOM and network checks find zero sealed prediction values, zero uncertainty values, and zero wet-lab values; only `[HIDDEN — BLIND_MODE=ON]` text.
3. Potency table: a fixture with IC50 `[0.1, 1, 10, > max dose]` renders in ascending order with the censored row last; `Rank #1` is `0.1`; NDCG uses `pIC50` or `-AUC` relevance.
4. No status is conveyed by color alone: a grayscale screenshot review and badge audit pass.
5. Contrast: normal text ≥ 4.5:1; large text and UI boundaries ≥ 3:1.
6. Keyboard: every interactive control is reachable in logical order; focus is always visible; no trap outside dialogs.
7. 200% zoom: no text clipping or control loss; horizontal scrolling is confined to labelled table regions.
8. Print-to-PDF: A4/Letter, white background, black text, readable in B&W, table headers repeat, and the footer shows Git tag/commit + UTC timestamp + disclaimer on every page.
9. Live Explorer cold start: the wait notice appears within 1 s of the request; the input is disabled; no cached or fabricated prediction appears.
10. `INTEGRITY MISMATCH`: the page blocks data views and shows no unverified values.
11. Mobile `< 640px`: all Must-have fields are available via summary cards or `View full table`; no content is silently dropped.
12. Automated accessibility target: Lighthouse Accessibility ≥ 95 and axe 0 serious/critical issues; manual keyboard and screen-reader checks pass.
13. Performance target on the primary static pages: LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms on a mid-range mobile profile.
14. Empty/error states never display a number that could be mistaken for a real prediction or assay result.
15. The five-minute reviewer walkthrough can be completed by someone outside the team without assistance.

---

## 15. Open items (TBD)

Synced with `plan.md` Section 18 (remaining items only):

- Exact Vercel project name and primary URL.
- Per-source licence outcomes once the actual data files are supplied.
- Third offline backup for `private_sealed/`.
- Hugging Face private-Space availability on the free tier; fallback is no HF deployment until unblinding.
- Final Safari print-footer behaviour.

Resolved elsewhere and no longer open here: frontend stack, query-param routing, NDCG censored relevance (`rel = 0`), `app/public/data/` commit policy, threat model, and the `v1.2.6` greenfield baseline.
