# design.md

> **Status:** Approved design baseline for `v1.0-paper`, revised for the **Stage A (Pre-Unblinding) release** and the **orientation / UI-UX refresh** requested after wet-lab biologist feedback.
> **Sources of truth:** Product Brief v0.1, MVP Scope v1.0-paper, the 100-question decision log including final resolutions 1–15, the Stage A release metadata in Section 15, and wet-lab biologist review feedback.
> **Product UI language:** English / LTR only in `v1.0-paper`.
> **Non-goals:** clinical or diagnostic use, user accounts, uploads, payments, advertising, analytics, cookies, runtime database, 3D protein–ligand molecular docking, binding-energy (ΔG) estimation, and any scoring of user-supplied structures while `BLIND_MODE=ON`.

> **Revision summary (Stage A sync + UI/UX refresh).** Everything not listed here is unchanged from the approved baseline. If any text in this file appears to conflict with the invariants in Section 1.2, **Section 1.2 wins**.
>
> 1. Stage A release metadata (production URL, Zenodo DOIs, handoff pack, clean-runner CI) replaces pending/TBD placeholders: Sections 6.7, 6.9, 8.2, 8.3, 15, 17.
> 2. New `StudyGuideBanner` orientation card with a 3-step study timeline: Sections 4.2, 5, 7.13.
> 3. Tab 4 `Live Explorer` is split into an always-open **Chemistry & Cell-Line Workbench** (Section A) and a gated **Sealed CatBoost Potency Inference** card (Section B): Sections 6.5, 7.9, 7.15, 7.16.
> 4. Search, filter chips, role pills, refined `Sealed · Unlocks post-MTT` badges, plain-English metric explainers, and a constructive `Proteins` empty state: Sections 6.2, 6.4, 7.1, 7.3, 7.5, 7.14, 7.17, 7.18.
> 5. Editorial craft and mobile responsiveness: Sections 3.4, 10, 12.

---

## 1. Experience goals

The product is a **Minimalist Dark Bio-Workbench**: a calm, dense, legible scientific surface that lets a peer reviewer verify provenance and scientific integrity in minutes, lets a biologist or clinician understand the whole study in about ten seconds, and lets the research team inspect predictions, protocols, and wet-lab results without ambiguity.

### 1.1 Experience principles

1. **Integrity is visible before results.** The persistent header always exposes leakage-audit status, Git commit/tag, `BLIND_MODE`, and the mandatory `Research Use Only` disclaimer.
2. **Uncertainty is never optional.** Every prediction is displayed with its uncertainty interval and baseline comparison.
3. **No fake certainty.** Censored, pending, out-of-distribution, and unverified values are labelled explicitly. The UI never fills gaps with plausible-looking numbers.
4. **Color is secondary.** Okabe-Ito colors are always reinforced by an icon and a text badge. Grayscale and color-blind users must lose no meaning.
5. **The paper is the record; the app is the companion.** Every screen links back to the model version, data source version, commit, and timestamp that produced it.
6. **Print is a first-class output.** A pure-CSS `@media print` mode produces a high-contrast light document suitable for `Print-to-PDF`, with Git commit/tag and UTC timestamp in the page footer.
7. **Read-only means read-only.** There is no account, upload, edit, delete, or write action in the UI.
8. **Understand it in 10 seconds.** A first-time visitor (biologist, clinician, or reviewer; desktop or phone) can tell what the study is, where it stands (model sealed → wet-lab validation → reveal), what is open now, and why prediction numbers are sealed, with no outside explanation.
9. **Open where safe, sealed where necessary.** Anything that cannot reveal or influence predictions (chemistry, cell-line biology, protocol, metric definitions, provenance) is always interactive. Only prediction values, order-revealing ranks, and live inference are gated.
10. **Calm gating.** Sealed content is explained, not walled off. A sealed item shows a small badge and a reason (`Sealed · Unlocks post-MTT`), never an error-looking block and never a full-screen lock.

### 1.2 Non-negotiable invariants (apply to every change in this file)

| Area | Invariant |
|---|---|
| Blinding state machine | `BLIND_MODE=ON` is the default and is **fail-closed**. `BLIND_MODE=OFF` exists only after the wet-lab reveal with a verified commitment. If the state cannot be determined, or the manifest cannot be verified, the UI behaves as `ON`; a verification failure additionally shows `INTEGRITY MISMATCH` (Section 5). |
| Commit-reveal | SHA-256 commit-reveal. Sealed material lives in `private_sealed/` (never committed, never deployed). Revealed material appears only in `data/unblinded/` after a verified reveal (Section 8.2). |
| Zero leakage | While `BLIND_MODE=ON`, **no** prediction value, uncertainty value, wet-lab value, rank or ordering derived from predictions, or live model inference result may exist in the DOM, network responses, source maps, archives, `localStorage`/`sessionStorage`, the URL, search/filter indexes, print output, or accessible names. UI gating is defence in depth; backend refusal behaviour is unchanged and remains authoritative. |
| Metric separation | `CTRPv2 AUC` is unitless; `IC50 (µM)` is a molar wet-lab value. AUC is **never** converted to µM, never derived from IC50, and never overlaid on the same axis. `Rank #1 = lowest value = strongest potency`. `DRI = IC50_alone / IC50_with_statin` (`> 1` = sensitization). `SI = IC50_MCF10A / IC50_TNBC` (`> 1` = TNBC selectivity; `MCF10A` is the normal-tissue reference). Censoring and NDCG relevance rules (Sections 7.2, 7.3, 14) are unchanged. |
| Model scope | The model predicts **ligand-based CTRPv2 AUC potency** from 2D Morgan fingerprints plus cell-line context. It is not 3D docking and does not estimate binding energy (ΔG). |
| Rest Proteins | The table shows only rows from a curated, versioned `ChEMBL` / `OpenTargets` / `L1000` extract. Unverified rows are never fabricated, estimated, or shown as placeholders. |
| Technical contracts | Existing JSON schemas in `app/public/data/*.json` are unchanged (new reference data is additive only). FastAPI endpoints `/api/v1/health` and `/api/v1/infer` are unchanged. The Okabe-Ito palette is the only categorical palette. `smiles-drawer` is lazy-loaded with an instant SVG fallback. Main JS chunk stays **< 500 kB**. No heavy UI component library and no new runtime dependency is introduced by this refresh. |

---

## 2. Audience and jobs

| Audience | Job to be done | Primary surfaces |
|---|---|---|
| Peer reviewer | Verify that predictions were sealed before wet-lab results, that baselines are fair, and that leakage/circularity were audited. | Header, Study Guide, Sealed Predictions & Validation, Methods & Provenance, Reviewer Guide |
| Computational research team | Inspect model behaviour, splits, uncertainty, OOD cases, and provenance. | All tabs, Live Explorer, Data & Downloads |
| Wet-lab team | Confirm the intervention/protocol, statin timing, rescue controls, and where their assay results appear. | Statin Pre-treatment & Combinations, Sealed Predictions & Validation, handoff pack (Section 15) |
| Academic supervisor | Approve scientific release, inspect corrections, and exercise Stop-the-Line authority. | Methods & Provenance, Errata, release metadata |
| Biologist or clinician visitor (often on a phone, via a shared link) | Grasp the study, where it stands, and what is open versus sealed in about 10 seconds; look at compound structures and cell-line context. | Study Guide, Live Explorer Section A, Overview |
| Public reader | Understand the study and explore hypotheses without mistaking the tool for clinical advice. | Overview, Study Guide, Rest Proteins & Repurposing, Live Explorer Section A |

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
- This refresh introduces **no new hues**. New components reuse the tokens above.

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
| Mono | 12 / 18 | 400 | Hashes, commits, timestamps, units, SMILES |

### 3.4 Spacing, radius, elevation, motion

- Spacing scale: `4, 8, 12, 16, 24, 32, 48, 64`.
- Radius: `4` (inputs/badges), `8` (cards), `12` (dialogs), `999` (pills).
- Elevation: one subtle shadow for overlays only; no shadow on tables.
- Motion: `150ms ease` for disclosure/expand; respect `prefers-reduced-motion`.
- Z-index: header `100`, dropdown `200`, dialog `300`, toast `400`.

#### Bio-Workbench visual craft and motion system

- **Asymmetric workbench grid:** on `lg+`, a `300px` sticky provenance rail beside a wide data workspace (`grid-template-columns: 300px minmax(0, 1fr)`). On smaller screens it collapses to one column in reading order. The `StudyGuideBanner` (Section 7.13) spans the full width above both columns.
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

#### Editorial craft (Stage A refresh)

- **Reading measure:** prose blocks (banner copy, explainers, callouts, methods text) are capped at `max-width: var(--measure)` (`68ch`). Tables and plots use the full workspace width.
- **Vertical rhythm:** section gap `48` (`32` on `sm`); card padding `24` (`16` on `sm`); label-to-value gap `4`; gap between related controls `8–12`. Generous whitespace is preferred over extra dividers.
- **Hairlines only:** `1px solid var(--border-subtle)` for separators; `--border-strong` for the selected or focused container; a `1px dashed` border is reserved for sealed/empty-slot affordances so that it always means "no value here, by design".
- **Sticky table headers:** every data table renders inside a labelled, keyboard-focusable scroll region (`role="region"`, `aria-label`, `tabindex="0"`, `overflow: auto`, `max-height: calc(100dvh - var(--header-h) - 16px)`, `overscroll-behavior: auto`). `<thead>` is `position: sticky; top: 0` and the first column is `position: sticky; left: 0` inside that region, so both stay pinned on both axes. (A `sticky` header inside a horizontally scrolling container does not stick to the viewport; the bounded region is what makes it work.)
- **Focus:** `:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }`. Inside clipped containers (table cells, horizontally scrolling chip rows) use `outline-offset: -2px`. Never set `outline: none` without an equivalent replacement. Mouse clicks do not show the ring (`:focus:not(:focus-visible)`), keyboard and switch users always do.
- **Hover is never the only affordance.** Every hover tooltip has a tap/keyboard equivalent (Section 7.14).

Layout tokens used by the above:

| Token | Value | Use |
|---|---|---|
| `--header-h` | Rendered height of the sticky Integrity Header (two rows on `sm`) | Sticky offsets, scroll-region `max-height`, anchor `scroll-margin-top` |
| `--measure` | `68ch` | Prose line length |
| `--tap` | `44px` on coarse pointers, `32px` on fine pointers | Minimum chip, button, and row hit height (never below `44px` on touch) |

### 3.5 Breakpoints

| Name | Width | Behaviour |
|---|---|---|
| `sm` | `< 640` | Single column, stacked header, cards replace wide tables |
| `md` | `640–1023` | Two-column summaries, tables scroll horizontally |
| `lg` | `1024–1279` | Desktop-first tables, sticky first column |
| `xl` | `≥ 1280` | Full scientific layout, max content width `1440` |

Design-check widths: `320`, `390` (typical phone), `768`, `1024`, `1440`.

---

## 4. Information architecture

### 4.1 Site map

| Route / query | Purpose | Primary content |
|---|---|---|
| `/` | Overview | Study summary, integrity summary, sealed count, release event, quick links |
| `/?tab=predictions` | Tab 1 | Sealed predictions, search/filter, baseline, uncertainty, comparison plot, wet-lab validation |
| `/?tab=statin` | Tab 2 | Statin pre-treatment timeline, IC50 shift/DRI, Bliss, rescue controls, metric explainers |
| `/?tab=proteins` | Tab 3 | Rest-protein evidence, conflicts, export, or the curated-extract empty state |
| `/?tab=explorer` | Tab 4 | **Section A** open chemistry and cell-line workbench; **Section B** gated CatBoost potency inference |
| `/methods-provenance` | Methods | Model card summary, leakage audit, commit-reveal explanation, versions, release metadata |
| `/data-downloads` | Data | CSV/JSON/Parquet, Zenodo DOI links, handoff pack, source licences |
| `/reviewer-guide` | Reviewer | Five-minute walkthrough, FAQ, what to verify |
| `/citation` | Citation | BibTeX, acknowledgments, paper link, archive DOIs |
| `/404` | Fallback | Return to overview |

The four main tabs are selected by URL query parameter (`?tab=predictions|statin|proteins|explorer`) so deep links work on Vercel and GitHub Pages without a client-side router or server rewrite. Utility pages use static paths. Invalid or missing `tab` values fall back to Overview with a visible, non-blocking notice. Search text, filter chips, selected compound, SMILES text, and selected cell line are **component state only**: they never enter the URL, so the `?tab=` contract is unchanged and no user-typed structure can leak through shared links.

### 4.2 Navigation

- **Integrity & Provenance Header** (persistent, sticky), including the `Study Guide` pill.
- **Study Guide banner** (`StudyGuideBanner`, Section 7.13) directly below the header and above the tab bar, on every page except `/404`. It is dismissible; the header pill reopens it.
- **Tab bar** directly below the banner on desktop; horizontally scrollable on mobile.
- **Footer** with utility links, version, commit/tag, UTC build timestamp, the pre-unblinding archive DOI link, and the disclaimer.

---

## 5. Integrity & Provenance Header

Anatomy, left to right:

1. Product mark + short study label.
2. `Leakage Audit` chip: `PASS` (check icon), `FAIL` (octagon), or `PENDING` (clock).
3. `Git` chip: tag and short commit, monospaced, copy button, full value in tooltip.
4. `BLIND_MODE` chip: `ON` with lock icon or `OFF` with unlock icon.
5. `Research Use Only` disclaimer chip.
6. `Study Guide` pill: a button with a book icon and the text `Study Guide`; `aria-expanded` and `aria-controls="study-guide"`. It opens (or focuses) the `StudyGuideBanner`, whether the banner is currently collapsed or dismissed.

Behaviour:

- Always visible on screen and included in print metadata (the `Study Guide` pill is hidden in print; items 1–5 are not).
- If any integrity check fails, the header switches to a blocking `INTEGRITY MISMATCH` state and all data views below are disabled until resolved.
- On mobile, items stack into two rows; the disclaimer is never hidden behind a menu. The `Study Guide` pill is last in reading order; if width runs out at 320 px it wraps to a third line rather than displacing items 2–5.
- The commit/tag and `BLIND_MODE` state are the same values shown in the footer and in the API response metadata.
- The header must be readable at 320 px width and at 200% zoom.

---

## 6. Screen descriptions

### 6.1 Overview (`/`)

- One-sentence study summary and the `Research Use Only` callout.
- The `StudyGuideBanner` (Section 7.13) sits directly beneath the header. The Overview does not duplicate its content.
- Three summary cards: sealed predictions count, leakage-audit status, and the latest release event. Before the reveal the third card reads `Stage A · Pre-unblinding archive` with a link to the Zenodo v1 DOI (Section 15); after the reveal it shows the unblinding event.
- Quick links to the reviewer guide, the four tabs, and the data downloads. The Live Explorer link is labelled `Draw a structure · Cell-line profiles` while `BLIND_MODE=ON`, because Section A is open.
- A "what this tool is / is not" panel. It states that the model estimates ligand-based CTRPv2 AUC potency and is not molecular docking.
- If `BLIND_MODE=ON`, a `sealed` callout titled `Sealed on purpose` explains what is sealed, what is open, and why (Section 13 copy). It is not an error state.

### 6.2 Sealed Predictions & Validation (Tab 1)

Primary purpose: prove temporal separation and compare predictions against baseline and wet-lab results.

Sections:

1. **Seal metadata card**
   - Model version, feature snapshot hash, commit/tag, sealed-at UTC timestamp, commitment hash, and a link to the pre-unblinding Zenodo archive (v1 DOI, Section 15).
   - `Verified against manifest` success state or `INTEGRITY MISMATCH`.
2. **Search & filter toolbar** (`SearchFilterBar`, Section 7.17)
   - Instant text search over compound and cell line; quick filter chips `All Pairs`, `RSL3`, `Statins`, `TNBC Lines`, `Controls`; a live result count; `Reset` when anything is active.
3. **Prediction table** (see 7.3).
   - Columns: Rank, Intervention, Cell line, Protocol, Metric, Prediction, Uncertainty, Baseline, Split, Sealed at (UTC), Status, Wet-lab result.
   - Intervention cells carry a biological-role pill (for example `Ferroptosis inducer`, `Statin`, `Rescue control`); Cell-line cells carry a subtype pill (for example `Mesenchymal TNBC`, `Luminal A control`). Pills are text + icon, never color-only (Section 7.17).
   - In `BLIND_MODE=ON`, the Prediction, Uncertainty, and Wet-lab result cells show the `Sealed` badge (Section 7.5); the Rank cell is also sealed because rank reveals prediction order. Protocol metadata, role pills, commit, and timestamp remain visible, and searching and filtering keep working because they use only non-sealed fields.
4. **Range comparison plot** (see 7.4).
   - In `BLIND_MODE=ON` the plot is not drawn. A calm explanatory card replaces it: `The prediction-versus-wet-lab plot unlocks after the cryptographic reveal.` No axes with marks, no placeholder dots.
5. **Validation strip**
   - Wet-lab `IC50 (µM)`, `SI` interval, `Rescue control` status, `High variance` badge, `Pending` badge, `RevisionNote` badge. Each term carries a `MetricExplainer` (Section 7.14).
6. **Legend and method note**
   - Explains potency direction, censoring, and split badges, and hosts the table's `Metric guide` (Section 7.14).

Empty/loading/error states are defined in Section 9.

### 6.3 Statin Pre-treatment & Combinations (Tab 2)

Primary purpose: make the sequential protocol and the combination arithmetic inspectable.

Sections:

1. **Three-step timeline**
   - `t = -Xh Statin Sensitizer → t = 0h Ferroptosis Inducer ± Rescue Control → Viability / IC50 Readout`.
   - Each step: time, agent, dose, duration, purpose.
2. **Metric cards** (each with a `MetricExplainer`, Section 7.14)
   - `IC50 Shift`: IC50 alone vs IC50 with statin, fold change.
   - `DRI`: `IC50_alone / IC50_with_statin`; values `> 1` mean sensitization.
   - `Bliss`: expected additive effect vs observed; delta and interpretation label (`Synergy`, `Additive`, `Antagonism`, `Exploratory`).
3. **Rescue control panel**
   - DFO and NAC status (`Pass`, `Fail`, `Not applicable`, `Pending`) with icon + text; `Rescue failed` carries its explainer.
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
- **Constructive empty state.** When the curated extract contains zero verified rows, the filter bar, table body, and export are **not rendered**. The `EmptyStateCard` (Section 7.18) is shown instead: it explains that the table awaits a curated, versioned extract from `ChEMBL`, `OpenTargets`, or `L1000`, previews the column names as a header-only schematic (no data rows of any kind), and links to Methods & Provenance for source curation and licences. The caveat above stays visible. This is distinct from the filter-empty state (`No rows match these filters`, Section 9).

### 6.5 Live Explorer (Tab 4)

Primary purpose: let anyone explore the study's chemistry and cell lines at any time, and run live potency inference **only when the blind is off and the model service is available**.

**Design rule: `BLIND_MODE=ON` must not lock the whole tab.** Tab 4 has two sections. Only Section B's trigger and numeric output are gated.

Layout (`lg+`; at `md` and `sm` everything stacks in the order shown):

```
+--------------------------------------------------------------------------+
| ScopeCallout (info, not dismissible)                                      |
+--------------------------------------------------------------------------+
| SECTION A · Open Chemistry & Cell-Line Workbench   (always unlocked)      |
|  +------------------------------+   +-----------------------------------+ |
|  | CompoundPicker               |   | MoleculePreview (2D structure)    | |
|  | SmilesField  [Copy SMILES]   |   | MoABadge                          | |
|  | CellLineSelector (6 lines)   |   | CellLineProfileCard               | |
|  +------------------------------+   +-----------------------------------+ |
+--------------------------------------------------------------------------+
| SECTION B · Sealed CatBoost Potency Inference                             |
|  ON : GatedInferenceCard (calm, explained)                                |
|  OFF: input summary + model version + [Run CatBoost Potency Inference]    |
|       + service state + ResultCard                                        |
+--------------------------------------------------------------------------+
```

The compound/SMILES and the cell line chosen in Section A are the same inputs Section B uses once unlocked, so there is a single set of controls for the tab.

#### Section A — Open Chemistry & Cell-Line Workbench (always unlocked, even in `BLIND_MODE=ON`)

1. **Interactive 2D structure viewer.**
   - Pick any study compound (`RSL3`, `Erastin`, `Simvastatin`, `Atorvastatin`, `Sulfasalazine`, and the other curated study compounds) **or** type/paste **any valid custom SMILES**.
   - The structure renders locally via `MoleculePreview` (Section 7.15). No SMILES leaves the browser.
   - A `MoABadge` shows the mechanism of action for study compounds: `GPX4 Ferroptosis Inducer` (`RSL3`), `System xc− Inhibitor` (`Erastin`, `Sulfasalazine`), `HMG-CoA Reductase Inhibitor` (`Simvastatin`, `Atorvastatin`). A custom SMILES shows `Mechanism not annotated (custom structure)`. The UI never infers a mechanism.
   - `Copy SMILES` copies the canonical SMILES stored with the study compound; for custom input it copies the trimmed string as entered and labels it `As entered · not canonicalized`.
2. **Cell-line biological profile card.** Selecting any of the six study cell lines (`MDA-MB-231`, `BT-549`, `Hs 578T`, `MDA-MB-468`, `MCF7`, `MCF10A`) shows its molecular subtype and its experimental role (for example `MCF10A` as the normal-tissue reference for the Selectivity Index). See Section 7.15 for the exact content.
3. **Scope callout (`CTRPv2 AUC Potency` vs `Molecular Docking`).** A non-dismissible `info` banner at the top of the tab states that the model predicts ligand-based CTRPv2 AUC potency from 2D Morgan fingerprints plus cell-line context, and is **not** 3D protein–ligand docking or binding energy (ΔG).

Section A rules:

- It makes **no network request** and computes **no model output**. Nothing in it can reveal a prediction, an uncertainty, a rank, or an OOD verdict.
- It stays interactive in `BLIND_MODE=ON`, in `BLIND_MODE=OFF`, during HF cold start, and when the inference service is down. It is disabled only in the `INTEGRITY MISMATCH` state (Section 5), like every data view.
- Invalid SMILES: local validation message, preview cleared, no stale structure left on screen.

#### Section B — Sealed CatBoost Potency Inference (gated in `BLIND_MODE=ON`)

- In `BLIND_MODE=ON` only the `Run CatBoost Potency Inference` trigger and the numerical potency output are locked, inside the `GatedInferenceCard` (Section 7.16). The card explains why (confirmation-bias protection), what unlocks and when, and what stays visible (model version, seal timestamp, commit, commitment hash). **No request to `/api/v1/infer` is ever made.**
- In `BLIND_MODE=OFF`, Section B behaves as the baseline Live Explorer:
  1. Input summary (SMILES and cell line from Section A), model-version selector, helper text with limits (`≤ 500 characters`), and `Run CatBoost Potency Inference`.
  2. Result card: prediction, metric, uncertainty interval, baseline, `ood_flag`, `split_status`, model version, feature hash, disclaimer.
  3. Callout banners: `Seen`, `Held-out`, `Prospective`, `OOD / Unseen SMILES`.
  4. Service state area: HF sleeping/cold start, loading, error, success.

Section B service rules (unchanged from baseline, apply only when `BLIND_MODE=OFF`):

- During HF cold start, show a `20–30s` wait notice and a retry action. Never show cached or fabricated predictions.
- `422` for missing cell expression: explicit refusal.
- `404` for unknown model version: explicit refusal, no fallback.
- `429`: retry-after message.
- `5xx`: static tables and Section A remain available; the error names the failing service without stack traces.
- Invalid SMILES: local validation message; no request.
- OOD is a warning, not a refusal, unless the model/config explicitly refuses (`TBD` per model rules).

### 6.6 Methods & Provenance (`/methods-provenance`)

- Model card summary, intended use, limitations (including the ligand-based, non-docking scope).
- Leakage/circularity audit summary and link to the audit artifact.
- Commit-reveal explanation with a plain-language diagram. Its three stages use the same names as the Study Guide timeline (`Model Frozen & Sealed`, `Wet-Lab MTT Validation`, `Cryptographic Reveal`).
- Stage A release metadata table (Section 15) and the clean-runner CI strategy.
- Data sources and licence status.
- Version history and changelog.
- Correction/erratum history.

### 6.7 Data & Downloads (`/data-downloads`)

- Download cards for CSV, JSON, and Parquet.
- Archive DOIs (Section 15): the **pre-unblinding Zenodo archive (v1)** `10.5281/zenodo.25157327`, the **concept DOI (all versions)** `10.5281/zenodo.25157326`, and the final post-unblinding DOI (shown as `Not yet issued` until release).
- **Biology-team handoff pack** card: `dist_archive/wetlab_handoff_pack.zip`, listing its contents (header-only MTT CSV templates, `WETLAB_INTAKE.md`, `ALLOWED_IDS_REFERENCE.md`) and stating that it contains templates and identifier references only, no predictions.
- Licence summary and citation requirement.
- A warning that downloads may contain values hidden in the UI during `BLIND_MODE=ON`; therefore sealed artifacts are not offered for download until unblinding.

### 6.8 Reviewer Guide (`/reviewer-guide`)

The five-minute walkthrough (Section 8), FAQ, and a "what to check" checklist:

- Leakage audit status.
- Baseline fairness.
- Sealed timestamp vs wet-lab date.
- The Stage A archive DOI resolves and matches the commit/tag shown in the header.
- Split badges.
- Uncertainty displayed.
- Censored/SI handling.
- Print footer provenance.

### 6.9 Citation (`/citation`)

- BibTeX block with copy button.
- Paper citation, software citation, dataset DOI: cite the **version DOI** (`10.5281/zenodo.25157327`) for the exact Stage A archive, or the **concept DOI** (`10.5281/zenodo.25157326`) for the work across all versions.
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
| `Sealed` | lock | `--oi-purple` | "Sealed prediction; value hidden while BLIND_MODE is ON; unlocks after wet-lab MTT validation" |
| `Revealed` | unlock | `--oi-green` | "Revealed after verified commitment" |
| `Done` | check in circle | `--oi-green` | "Study step complete" |
| `Active` | ringed dot (static ring under reduced motion) | `--oi-sky` | "Study step in progress" |
| `Gated` | lock | `--oi-purple` | "Study step not yet unlocked" |
| `Unverified` | octagon | `--oi-vermillion` | "State could not be verified against the manifest" |
| `Awaiting extract` | clock | `--oi-gray` | "Source extract not yet curated" |

Visible label forms for `Sealed`: **full** `Sealed · Unlocks post-MTT`; **compact** `Sealed`.

### 7.2 Potency formatting

- `IC50`: three significant figures + `µM` in the header, e.g. `12.4`.
- `AUC`: three decimals, e.g. `0.842`.
- Uncertainty: `[lower, upper]` with the same precision as the point estimate.
- `pIC50`: shown in tooltip/expanded detail as `−log10(IC50 µM)`.
- Censored: `> 25.0 (max dose)` or `> Max Dose`; never a bare number.
- SI: `SI 2.4 [1.8, 3.1]`, or `SI ≥ 2.4`, `SI ≤ 0.6`, `SI indeterminate`.
- Missing: `Not available`, never `0`, `N/A` without reason, or a placeholder estimate.
- AUC values are unitless and are never shown with `µM`; IC50 values are never shown without it. No component converts one into the other.

### 7.3 PotencyTable

- Compact, ascending by default: lower IC50 (µM) or lower AUC = stronger potency = `Rank #1`.
- A persistent caption: `Potency direction: lower is stronger. Rank #1 = lowest value.`
- Right-censored `> Max Dose` rows are pinned to the bottom and labelled `Censored (unranked)`; for rank-based metrics they receive the worst rank/relevance, never a favourable rank.
- Column header tooltips explain units and direction; each metric header also carries a `MetricExplainer` trigger (Section 7.14) that works by tap and keyboard.
- Sort indicator is textual (`Ascending: strongest first`) plus an arrow icon.
- Sticky header and sticky first column on wide tables, inside the bounded scroll region defined in Section 3.4.
- A role pill sits in the Intervention cell and a subtype pill in the Cell-line cell (Section 7.17).
- Row expansion for details, provenance, and revision notes.
- Export visible rows as CSV/JSON (honours the active search and filter).
- Keyboard: header sort controls are buttons; row expansion uses `aria-expanded`.
- **In `BLIND_MODE=ON`:** potency sorting and the `Ascending: strongest first` indicator are disabled, and the Rank, Prediction, Uncertainty, and Wet-lab cells show the `Sealed` badge, because order or rank would reveal the predictions. Rows appear in a fixed, non-informative order (alphabetical by intervention, then cell line). The potency-direction caption stays, since it is a definition, not a result.

### 7.4 RangeComparisonPlot

- Horizontal dot-and-whisker chart, one row per intervention.
- X-axis: the selected metric only. IC50 uses a log scale; AUC uses CTRPv2's native continuous scale (`>= 0`, lower = stronger, no cross-fold normalization).
- Marks: prediction (filled circle), uncertainty (whisker), baseline (dashed vertical line), wet-lab result (diamond), censored (arrow at max dose).
- Toggle between metrics; never overlay AUC and IC50 on the same axis.
- Legend uses shape + label, not color alone.
- Every plot has an accessible table equivalent (visible expandable table or screen-reader-only table with the same data).
- Empty/insufficient data state: `No paired prediction and validation values yet.`
- In `BLIND_MODE=ON` the plot and its table equivalent are not rendered (see Section 6.2).

### 7.5 SealedVault and SealedBadge

**SealedVault** (card at the top of Tab 1 and on the Overview):

- Card with lock icon and `BLIND_MODE=ON` title.
- Visible metadata: model version, protocol, Git commit/tag, sealed-at UTC, commitment hash, archive DOI link, and verification link.
- When `BLIND_MODE=OFF`, sealed cells become values with a `Revealed` badge and a `Verify commitment` link.
- If the manifest does not verify: `INTEGRITY MISMATCH`; values are not shown.

**SealedBadge** (replaces the former `[HIDDEN — BLIND_MODE=ON]` blocks in table cells and cards):

- A small pill: lock icon + `Sealed · Unlocks post-MTT` (full) or lock icon + `Sealed` (compact). Style: `1px dashed var(--oi-purple)` border, transparent fill, `--text-secondary` text, `4px` radius. The dashed border keeps the "no value here, by design" meaning.
- Usage: full form in the Prediction cell and in cards; compact form in the Rank, Uncertainty, and Wet-lab cells so a row does not repeat the long label three times. Column headers of sealed columns show a lock icon.
- The badge is focusable only when it expands a `Why sealed?` disclosure (`aria-expanded`); otherwise it is plain text. The disclosure reuses the Study Guide copy and mentions `BLIND_MODE=ON`.
- Accessible name: `Sealed prediction, hidden while BLIND_MODE is ON; unlocks after wet-lab MTT validation`.
- Machine marker for automated tests: the element carries `data-sealed="[HIDDEN — BLIND_MODE=ON]"`. This attribute is a constant string, never a value.
- No blur, no skeleton that resembles data, no dashes or zeros that mimic a number, and **no value in the DOM or network response**.

### 7.6 StatinTimeline

- Three ordered steps with connecting line/arrow.
- Desktop: horizontal; mobile: vertical.
- Each step: time offset, intervention, dose/unit, purpose, and status badge.
- Step 3 includes the readout type (`Viability`, `IC50`, `SI`).
- Accessible as an ordered list (`<ol>`) with time and labels in text.

### 7.7 MetricCard

Used for IC50 Shift, DRI, Bliss, SI.

- Label, value, unit, direction sentence, source link, and a `MetricExplainer` (Section 7.14).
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
- With zero verified rows the whole component is replaced by the `EmptyStateCard` (Section 7.18). It never renders placeholder or example rows.

### 7.9 LiveExplorer (composition)

`LiveExplorer` composes two sections plus a shared callout. Component details are in Sections 7.15 and 7.16.

- `ScopeCallout` (always).
- **Section A** (always, except `INTEGRITY MISMATCH`): `CompoundPicker`, `SmilesField`, `MoleculePreview`, `MoABadge`, `CellLineSelector`, `CellLineProfileCard`.
- **Section B**: `GatedInferenceCard` when `BLIND_MODE=ON`; otherwise the inference form and result card.
- Input group conventions: label, help text, validation message, and character counter.
- 2D preview canvas has a text alternative (`aria-label` with molecule name, or "2D structure preview" for custom input).
- `Run CatBoost Potency Inference` is available only when input is valid, `BLIND_MODE=OFF`, and the service is available. In `BLIND_MODE=ON` it renders as a locked control (`aria-disabled="true"`, lock icon, described by the gate explanation) with **no click handler wired to the inference client**.
- Loading uses a determinate-ish wait state with elapsed seconds and a cancel/retry action.
- Result card is announced with `aria-live="polite"`; errors use `role="alert"`.
- No inference result is persisted in browser storage. Typed SMILES and selections are held in memory only.

### 7.10 CalloutBanner

Variants: `info`, `success`, `warning`, `error`, `sealed`, `ood`, `pending`.

- Icon + title + body + optional action.
- `error` uses `role="alert"`; others use `role="status"` when dynamically inserted.
- Never dismissible if it carries integrity, scope, or disclaimer information (this includes the Tab 4 `ScopeCallout` and the `Sealed on purpose` callout).

### 7.11 RevisionNoteBadge

- Shows `Revision` + count.
- Expands to an append-only list: revision id, assay/prediction id, field, old value, new value, reason, author, UTC timestamp, Git commit.
- The original value is never deleted or visually hidden.

### 7.12 CitationBlock

- BibTeX in a monospaced preformatted block with copy button.
- Copy success announced to screen readers.
- Includes paper, software, and dataset entries (dataset entries use the Zenodo DOIs in Section 15).

### 7.13 StudyGuideBanner

Purpose: orient a first-time visitor in about 10 seconds, on desktop or mobile, without outside explanation.

**Placement.** Full width, directly below the Integrity Header and above the tab bar, on every page except `/404`. The header `Study Guide` pill (Section 5) toggles it.

**States.**

| State | Appearance | Persistence |
|---|---|---|
| Expanded (default on first visit) | Title, lead sentence, 3-step timeline, two-column "open now / unlocks post-MTT" block, link row | Not persisted |
| Collapsed | One line: `Study Guide · Step 2 of 3: Wet-lab MTT validation active · Predictions sealed`, plus an expand chevron | In-memory only (resets on reload) |
| Dismissed | Banner not rendered; only the header pill remains | Persisted in `localStorage` |

- `Dismiss` is a labelled button (`Dismiss Study Guide`) that stores a single boolean under a key that includes the blinding state, for example `tnbc.studyGuide.dismissed.v1.<BLIND_MODE value>`. Because the key includes the state, the banner reappears once when the study moves from sealed to revealed. The only value stored is that flag: no identifiers, no content, no SMILES. This is not a cookie and not analytics.
- All `localStorage` access is wrapped in `try/catch`. If storage is unavailable (private mode, some in-app browsers), the banner still works and simply starts expanded each visit; nothing breaks or throws.
- The dismissed flag must be read before first paint (lazy initial state in a client-only render, or a tiny attribute set on `<html>` if the page is prerendered) so the banner never flashes in and then disappears. CLS target in Section 14 applies.
- Dismissing never hides integrity or disclaimer information. Those live in the header and footer, not in this banner.

**Content (expanded).**

1. **Title:** `Study Guide`, with the lead: `A frozen AI model predicted drug potency in triple-negative breast cancer (TNBC) cell lines. Those predictions were sealed publicly before the lab results existed, so they cannot be adjusted after the results are seen.`
2. **3-step study timeline** (`<ol>`, horizontal at `md+`, vertical at `sm`). Labels are exact:
   - `Step 1 · Model Frozen & Sealed on Zenodo (Done)` — detail: `Model weights and predictions were committed with SHA-256 and archived: Zenodo v1, DOI 10.5281/zenodo.25157327.`
   - `Step 2 · Wet-Lab MTT Validation (Active)` — detail: `The wet-lab team measures cell viability (MTT) for the sealed compound and cell-line pairs. Results stay sealed until the batch is complete and approved.`
   - `Step 3 · Cryptographic Reveal (Gated)` — detail: `After supervisor approval the commitment is verified, BLIND_MODE switches to OFF, and prediction values appear beside the wet-lab results.`
3. **Two columns** (stacked at `sm`):

   | What's open now | What unlocks after MTT validation and reveal |
   |---|---|
   | Draw any compound in 2D and see its mechanism of action (Live Explorer, Section A) | Predicted potency values and uncertainty intervals |
   | Profiles of the six study cell lines and their roles | Rank order of compound–cell-line pairs |
   | Statin pre-treatment protocol, rescue controls, and metric definitions | Prediction-versus-wet-lab comparison plot |
   | Methods, commit-reveal explanation, Zenodo archive, and downloads | Live CatBoost potency inference |

4. **Why sealed (one sentence under the columns):** `Sealing prevents confirmation bias: predictions were committed (SHA-256) before any assay result existed, so they cannot be quietly changed to match the lab data. The reveal is verifiable against that commitment.`
5. **Link row:** `Methods & provenance`, `Reviewer guide`, `Pre-unblinding archive (Zenodo v1)`.

**Step status is derived from state, never hard-coded.**

| Condition | Step 1 | Step 2 | Step 3 |
|---|---|---|---|
| `BLIND_MODE=ON`, manifest verified (Stage A) | `Done` | `Active` | `Gated` |
| `BLIND_MODE=OFF`, commitment verified | `Done` | `Done` | `Done` + `Revealed` |
| `INTEGRITY MISMATCH` or state undeterminable | `Unverified` | `Unverified` | `Unverified` |

**Accessibility, motion, print, responsive.**

- `role="region"` with `aria-labelledby` on the title; the header pill and the collapse chevron use `aria-expanded` and `aria-controls="study-guide"`. Collapse/expand moves no focus away from the control that triggered it.
- Status is always icon + text. The `Active` ring may pulse only when motion is allowed; under `prefers-reduced-motion` it is a static ring with the word `Active`.
- Print: the banner prints expanded (timeline and the two columns, no buttons) so a printed page carries the study status.
- At `390 × 844` the title and all three timeline steps are visible without scrolling; the two columns may begin below the fold. At `sm` the banner never causes horizontal page scroll.

### 7.14 MetricExplainer and Metric guide

Purpose: define every metric in plain English wherever it appears, with no hover-only content.

- **`MetricExplainer`** = the term as visible text plus an info button (`aria-label="What is AUC?"`, `aria-expanded`, `aria-controls`). In flowing content (cards, legends, validation strip) it toggles an inline panel directly under the term. `Esc` closes it. Tap target ≥ 44 px on touch.
- **In table headers** the same button opens (and scrolls to) the matching entry in the table's **`Metric guide`**, a disclosure placed above the table that lists all terms relevant to that table. This avoids popovers inside sticky headers and works the same on mobile.
- Existing column tooltips may remain as a desktop-only supplement; nothing is available only on hover.
- All text comes from one glossary module (single source of truth) so a definition cannot differ between screens.
- Print: all `Metric guide` disclosures print expanded.

Glossary copy (exact):

| Term | Plain-English definition |
|---|---|
| `AUC` | `Area under the dose–response curve from the CTRPv2 screen. It has no units. Lower means the compound reduces cell survival at lower doses, so lower = stronger. It is not a concentration and is never converted to µM.` |
| `IC50 (µM)` | `The lab-measured concentration, in micromolar, at which cell viability drops by 50%. Lower = stronger.` |
| `DRI` | `Dose Reduction Index = IC50 alone ÷ IC50 with statin pre-treatment. Above 1 means the statin sensitizes the cells: less drug is needed for the same effect.` |
| `SI` | `Selectivity Index = IC50 in MCF10A (normal-like cells) ÷ IC50 in the TNBC line. Above 1 means the compound is more potent against TNBC than against normal-like cells.` |
| `Rank #1` | `The strongest potency in the table, which is the lowest AUC or IC50 value.` |
| `Bliss` | `Compares the observed combined effect with the effect expected if the two agents simply added up. Higher than expected suggests synergy; lower suggests antagonism.` |
| `Censored` | `The IC50 is above the highest dose tested, so only a lower bound is known. Shown as "> max dose" and never ranked as strong.` |
| `High variance` | `Replicates disagree (coefficient of variation above 20%). Treat the value with caution.` |
| `Rescue failed` | `The ferroptosis rescue control (DFO or NAC) did not restore viability, so ferroptosis as the mechanism is unconfirmed.` |

Where each appears: `AUC` and `IC50 (µM)` in table headers, validation strip, plot toggle, and result card; `DRI`, `Bliss`, `Rescue failed` in Tab 2 cards and the rescue panel; `SI` in the validation strip, MetricCards, and the `MCF10A` profile card; `Censored`, `High variance`, `Rescue failed` next to their `StatusBadge`; `Rank #1` in the potency caption.

### 7.15 Chemistry workbench components (Live Explorer, Section A)

**Reference registry.** Study compounds and cell lines read their role, mechanism, and subtype labels from one small, bundled, static reference registry (versioned with a `schema_version`, a few kB gzipped). It is additive: existing `app/public/data/*.json` schemas are not modified, and the registry contains no prediction, uncertainty, or wet-lab value. Study-compound SMILES come from the existing public compound data (single source of truth) and are never duplicated or invented in the registry; if a study compound has no SMILES in public data, the implementer stops and flags it rather than drawing a guessed structure. Build check: every study intervention and cell line referenced by public data has a registry entry.

Mechanism-of-action labels (curated; shown by `MoABadge`):

| Compound | `MoABadge` text | Role pill |
|---|---|---|
| `RSL3` | `GPX4 Ferroptosis Inducer` | `Ferroptosis inducer` |
| `Erastin` | `System xc− Inhibitor` | `Ferroptosis inducer` |
| `Sulfasalazine` | `System xc− Inhibitor` | `Ferroptosis inducer` |
| `Simvastatin` | `HMG-CoA Reductase Inhibitor` | `Statin` |
| `Atorvastatin` | `HMG-CoA Reductase Inhibitor` | `Statin` |
| Other study compounds (including rescue controls such as `DFO`, `NAC`) | Taken from the registry; if no curated entry exists: `Mechanism not annotated` | From the registry |

**CompoundPicker.** Grouped chip list (`Ferroptosis inducers`, `Statins`, `Other study compounds`) plus a final `Custom SMILES…` option. Chips are `role="radio"` items in a `radiogroup`, ≥ 44 px on touch, and wrap on narrow screens. Choosing a compound fills the `SmilesField`; editing the field afterwards switches the selection to `Custom SMILES…`.

**SmilesField.** Monospaced single-line input, label `SMILES`, helper text `Paste or type any valid SMILES. Rendered in your browser only; nothing is sent.`, counter `n / 500`.

- Attributes for mobile keyboards: `spellcheck="false"`, `autocapitalize="off"`, `autocorrect="off"`, `autocomplete="off"`, `inputmode="text"`.
- Validation (local, no request): non-empty, ≤ 500 characters, no internal whitespace, parseable by the renderer. Errors use `aria-describedby` and a polite live announcement. Rendering is debounced by about `150ms` after typing.
- `Copy SMILES` button with copy-confirmation morph and a polite `Copied` announcement.

**MoleculePreview.** 2D structure of the current SMILES.

- Reserved size (`4:3` aspect, `min-height: 240px`, `200px` on `sm`) so nothing shifts when the renderer arrives (CLS ≤ 0.1).
- `smiles-drawer` stays in its own lazily loaded chunk (never in the main chunk), requested on first focus of the field or on idle, whichever comes first.
- **Instant fallback:** study compounds show their bundled static SVG immediately while the renderer loads or if it fails to load. Custom SMILES show a reserved-size `Rendering structure…` placeholder (never a stand-in molecule). If the renderer cannot load: `Structure renderer unavailable. The SMILES text above can still be copied.`
- Drawn with token colors (light strokes on the dark canvas; high-contrast dark strokes on white in print). Accessible name: the compound name, or `2D structure preview` for custom input.
- No SMILES enters the URL, storage, logs, or any network request.

**MoABadge.** Neutral outline badge: icon + mechanism text (no hue-coded meaning). Study compounds show the registry text above; custom input shows `Mechanism not annotated (custom structure)`.

**CellLineSelector.** Radio group of the six study cell lines (2 × 3 grid on `sm`, one row at `lg+`), labelled with the exact names `MDA-MB-231`, `BT-549`, `Hs 578T`, `MDA-MB-468`, `MCF7`, `MCF10A`. The selection is the same state used for Section B's `cell_line`.

**CellLineProfileCard.** Name, subtype badge, experimental role, and a one-sentence description. Labels below are curated reference text and require scientific-lead sign-off before release (Section 17).

| Cell line | Subtype badge | Experimental role in the study | One-sentence description |
|---|---|---|---|
| `MDA-MB-231` | `Mesenchymal TNBC` | TNBC test line | `Triple-negative breast cancer line with a mesenchymal-like phenotype.` |
| `BT-549` | `Mesenchymal TNBC` | TNBC test line | `Triple-negative breast cancer line with a mesenchymal-like phenotype.` |
| `Hs 578T` | `Mesenchymal TNBC` | TNBC test line | `Triple-negative breast cancer line with a mesenchymal-like phenotype.` |
| `MDA-MB-468` | `Basal-like TNBC` | TNBC test line | `Triple-negative breast cancer line with a basal-like phenotype.` |
| `MCF7` | `Luminal A Control` | Non-TNBC control | `Hormone-receptor-positive luminal A breast cancer line used as a non-TNBC control.` |
| `MCF10A` | `Non-tumorigenic Breast Epithelium` | Normal-tissue reference for `SI` | `Non-tumorigenic breast epithelial line. Its IC50 is the reference in SI = IC50_MCF10A ÷ IC50_TNBC.` |

The card contains no prediction or wet-lab value, and no per-cell-line potency of any kind.

**ScopeCallout.** `info` variant, not dismissible, shown at the top of Tab 4 (Section 13 copy).

### 7.16 GatedInferenceCard (Live Explorer, Section B)

Shown when `BLIND_MODE=ON`. A calm, explained card, not an error and not a wall.

- Header: lock icon + `Sealed CatBoost potency inference` + the full `Sealed · Unlocks post-MTT` badge.
- Body (Section 13 copy): why it is sealed, what unlocks and when, and a reassurance that everything above (structures, cell-line profiles, definitions) stays open.
- Visible metadata: model version, sealed-at UTC, Git commit/tag, commitment hash, and links to `Methods & provenance` and the Zenodo v1 archive.
- Locked trigger: a visible `Run CatBoost Potency Inference` control with a lock icon, `aria-disabled="true"` and `aria-describedby` pointing at the explanation (so it stays focusable and its reason is announced). It has no click path into the inference client; automated tests assert zero requests to `/api/v1/infer`.
- Result slot: a short text line (`Potency output unlocks after the reveal.`). No skeleton shaped like a number, no dashes or zeros, no blurred value.
- When `BLIND_MODE=OFF` the card is replaced by the inference form and result card (Section 6.5); the `GatedInferenceCard` is not rendered at all.

### 7.17 SearchFilterBar, RolePill, and SubtypePill

**SearchFilterBar** (Tab 1; the same pattern may be reused where a table has a toolbar):

- Search input: `type="search"`, visible label (`Search compound or cell line`), placeholder `e.g. RSL3, simvastatin, MDA-MB-231`, a clear button, and `Esc` to clear. Filtering is instant and client-side.
- Matching: case-insensitive substring over **non-sealed fields only**: intervention name, role label, cell-line name, subtype label. Matching ignores spaces, hyphens, and case, so `mda231`, `hs578t`, and `MDA-MB-231` all work. No sealed value, rank, or derived ordering is ever in the search index.
- **Quick filter chips** (single-select radio group, default `All Pairs`; chips combine with the search text using AND):

  | Chip | Rows shown |
  |---|---|
  | `All Pairs` | Every intervention × cell-line pair |
  | `RSL3` | Pairs whose intervention is `RSL3` |
  | `Statins` | Pairs whose intervention or pre-treatment includes a statin |
  | `TNBC Lines` | Pairs on `MDA-MB-231`, `BT-549`, `Hs 578T`, or `MDA-MB-468` |
  | `Controls` | Pairs on `MCF7` or `MCF10A`, and pairs whose intervention has a control or rescue-control role |

- Live result count (`aria-live="polite"`): `Showing n of m pairs`. A filter with no matches shows `No rows match these filters` and a `Reset` action (Section 9).
- Chips are ≥ 44 px on touch and wrap at `sm` (or scroll horizontally with an edge fade and keyboard support). Selected state uses a `--border-strong` outline plus a check icon, not color alone.
- Filter and search state is not persisted and not placed in the URL.

**RolePill** (Intervention cells, Tab 1): text + icon, neutral outline, for example `Ferroptosis inducer`, `Statin`, `Rescue control`. **SubtypePill** (Cell-line cells): `Mesenchymal TNBC`, `Basal-like TNBC`, `Luminal A control`, `Normal-tissue reference`. Both read from the registry in Section 7.15; neither uses hue to carry meaning.

### 7.18 EmptyStateCard (Rest Proteins)

Shown instead of the table when the curated extract has zero verified rows.

- Title: `Awaiting curated evidence extract`.
- Body (Section 13 copy): what the table will contain, that it is filled only from a curated, versioned extract, and that no row is ever estimated or placeholder.
- Three source tiles `ChEMBL`, `OpenTargets`, `L1000`, each with an `Awaiting extract` badge and a one-line description of what that source contributes.
- A header-only schematic of the planned columns (Intervention, Off-target/Downstream protein, Relation, Associated disease, ChEMBL / OpenTargets / L1000 evidence, Conflict, Source versions), visibly labelled `Planned columns`, containing no data rows.
- Link: `How sources are curated → Methods & provenance`.
- The persistent hypothesis-only caveat remains below the card.

---

## 8. User journeys

### 8.1 Five-minute peer-reviewer walkthrough

| Minute | Step | Expected outcome |
|---|---|---|
| 0:00 | Open the site on desktop or phone. Read the header and the Study Guide. | Leakage audit status, Git commit/tag, `BLIND_MODE`, and `Research Use Only` are visible without scrolling. The Study Guide timeline shows Step 1 `Done`, Step 2 `Active`, Step 3 `Gated`. |
| 0:30 | Open Sealed Predictions & Validation. Inspect the seal metadata. | Commit, UTC timestamp, model version, feature hash, commitment hash, and the Zenodo v1 archive link are visible. |
| 1:15 | Compare a prediction with its uncertainty and baseline. | In `BLIND_MODE=ON`, prediction cells show `Sealed · Unlocks post-MTT` and search/filter still work. After the reveal, no point estimate appears without an interval and a baseline. |
| 2:00 | Check split badges and a censored row. | `Seen` / `Held-out` / `Prospective` are explicit; censored rows are at the bottom and labelled; metric explainers define each term in plain English. |
| 2:45 | Open Statin Pre-treatment & Combinations. | The three-step protocol, DRI direction, Bliss interpretation, and rescue status are legible. |
| 3:30 | Open Rest Proteins & Repurposing. | Either source evidence is side by side with explicit conflicts, or the `Awaiting curated evidence extract` card explains what is pending. No fabricated rows. The hypothesis-only caveat is visible. |
| 4:15 | Open Live Explorer. | Section A is interactive: pick a compound, see its 2D structure and mechanism badge, select a cell line and read its profile. Section B shows the calm gated card; no request is made to `/api/v1/infer`. If `BLIND_MODE=OFF` and HF is asleep, a 20–30s wait notice appears with no fake result. |
| 4:45 | Use Print-to-PDF. | Light, high-contrast output with Git commit/tag and UTC timestamp in the footer. |

### 8.2 Computational maintainer: seal and release

1. Build the model and predictions.
2. Generate canonical predictions JSON and the 256-bit nonce.
3. Compute `predictions_sha256` and `weights_sha256`.
4. Write `sealed_manifest.json`.
5. Commit only the manifest and permitted public artifacts.
6. Create an annotated tag and the pre-unblinding Zenodo deposit. **Stage A is complete:** archive v1 `10.5281/zenodo.25157327`, concept DOI `10.5281/zenodo.25157326` (Section 15).
7. After wet-lab completion and supervisor approval, run the unblinding workflow.
8. Verify the commitment, deploy `v1.0-paper`, and publish the final DOI.

### 8.3 Wet-lab intake

1. The biology team receives `dist_archive/wetlab_handoff_pack.zip` (header-only MTT CSV templates, `WETLAB_INTAKE.md`, `ALLOWED_IDS_REFERENCE.md`).
2. The wet-lab team fills `mtt_measurements.csv` and `mtt_summary.csv`.
3. `validate_wetlab.py` runs locally and in CI.
4. Hard failures block; soft warnings require an explicit acknowledgement.
5. The maintainer commits the batch with `assay_id`s.
6. The UI shows `Pending` until the batch is complete and approved; the Study Guide keeps Step 2 `Active` until the reveal.

### 8.4 Public reader

1. Land on Overview and read the Study Guide.
2. Read what the tool is and is not.
3. Explore the static tabs and the open chemistry workbench.
4. Use inference in Live Explorer Section B only after the reveal.
5. Download data or cite the paper.

### 8.5 Biologist or clinician via a shared mobile link (10-second orientation)

| Time | What the visitor does | Expected outcome |
|---|---|---|
| 0–3 s | Opens the link on a phone (for example from WhatsApp, `390 × 844`). | Header chips (`BLIND_MODE`, `Research Use Only`) and the Study Guide title are above the fold. No horizontal scroll. |
| 3–6 s | Reads the 3-step timeline. | Can say: the model is frozen and sealed (Done), the lab is validating (Active), the reveal is gated. |
| 6–10 s | Skims the two columns. | Can say what is open now (structures, cell lines, protocol) and that prediction numbers are sealed to avoid confirmation bias. |
| Next | Taps `Live Explorer`, taps `Simvastatin`, then `MCF10A`. | Sees the 2D structure and `HMG-CoA Reductase Inhibitor`, then the `Non-tumorigenic Breast Epithelium` profile and its role for `SI`. |

---

## 9. States

| State | Trigger | UI behaviour | Data rule |
|---|---|---|---|
| `BLIND_MODE=ON` | Manifest state | Sealed vault with visible metadata; `Sealed · Unlocks post-MTT` badges; `Sealed on purpose` callout. Live Explorer Section A open; Section B shows the `GatedInferenceCard`. | No prediction/uncertainty/wet-lab values or order-revealing ranks in DOM, network, source maps, archive, storage, URL, search index, or print |
| `Pending` | Wet-lab batch incomplete | Clock badge + reason; row remains visible | No fabricated value |
| `Loading` | Static data or API request | Skeleton with labels, no numbers; elapsed time after 2s | No cached/fake prediction |
| `HF sleeping` | Inference request before container wakes (`BLIND_MODE=OFF` only) | `20–30s` notice, disabled Section B input, retry; Section A and other tabs unaffected | No cached/fake prediction |
| `Empty` | Filter or search has no rows | `No rows match these filters` + reset | Never render zero as a substitute |
| `Awaiting curated extract` | Rest Proteins extract has zero verified rows | `EmptyStateCard` replaces filter bar, table, and export | No example or placeholder rows |
| `Invalid SMILES` | Custom SMILES fails local validation | Inline message, preview cleared | No request; no stale structure |
| `Renderer unavailable` | `smiles-drawer` chunk fails to load | Static SVG for study compounds; text notice for custom SMILES; copy still works | No stand-in molecule |
| `Storage unavailable` | `localStorage` blocked | Study Guide starts expanded each visit; everything else unaffected | No error shown to the user |
| `Error 404` | Unknown model version | Refusal message; no fallback | Do not silently use another model |
| `Error 422` | Missing cell expression | Refusal message naming the cell line | No prediction |
| `Error 429` | Rate limit | Retry-after message; input preserved | No queue illusion |
| `Error 5xx` | API failure | Service error + static fallback link; Section A still available | No partial/fake result |
| `INTEGRITY MISMATCH` | Manifest/hash verification fails | Blocking alert; data views (including Live Explorer Section A) disabled; Study Guide timeline shows `Unverified`; contact maintainer | Do not display unverified values |
| `Success` | Verified data | Values with interval, baseline, badges, provenance | All values traceable to a manifest/assay id |

Loading copy example: `Loading sealed prediction metadata…`
Error copy example: `The inference service is unavailable. Static tables and sealed metadata remain available.`

---

## 10. Responsive behaviour

- **Desktop-first** for scientific tables; no attempt to squeeze all columns into a phone.
- `≥ 1024px`: full table, sticky header and first column, side-by-side plot; Tab 4 Section A in two columns (controls left, structure and profile right).
- `640–1023px`: table scrolls horizontally inside a labelled region; summary cards above; filters wrap; Tab 4 stacks.
- `< 640px`:
  - Header stacks into two rows (the `Study Guide` pill last).
  - The Study Guide banner stacks: title, vertical 3-step timeline, then the two columns one under the other. It must never cause horizontal page scroll.
  - Tabs scroll horizontally with visible edge fade and keyboard support.
  - The search field is full width; filter chips wrap (or scroll with edge fade); count and `Reset` sit on their own line.
  - Tables become summary cards by default, with `View full table` for the accessible table. Each card shows the intervention and role pill, the cell line and subtype pill, split and status badges, and one `Sealed` badge in `BLIND_MODE=ON`.
  - Tab 4 reading order: scope callout → compound picker → SMILES field → structure preview → mechanism badge → cell-line selector (2 × 3) → profile card → Section B card.
  - Dot-and-whisker becomes a vertical range list (after the reveal).
  - Statin timeline becomes vertical.
  - Rest-protein rows become stacked evidence cards; the empty-state card is a single column.
- Touch targets ≥ 44×44 CSS px (chips, explainer buttons, copy buttons, cell-line options, header pill).
- No content is removed on mobile; it is reorganized.
- 200% zoom must not clip text or hide controls.
- **Shared-link first impression:** use `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (pinch zoom stays enabled), `100dvh` rather than `100vh`, and `env(safe-area-inset-*)` padding so the header and content are never hidden by notches or in-app browser bars. Verify in Chrome on Android, Safari on iOS, and a WhatsApp in-app browser.
- **Link preview (recommended):** static Open Graph and Twitter-card tags (`og:title`, `og:description`, `og:image`, `twitter:card`) so a pasted link renders cleanly in WhatsApp and similar apps. The description states `Research Use Only · TNBC ferroptosis–statin study · predictions sealed until wet-lab validation`. The image is a static `1200 × 630` asset that contains no prediction, uncertainty, or wet-lab value and is not part of the JS bundle.

---

## 11. Accessibility

Target: **WCAG 2.1 AA**.

Requirements:

- `lang="en"` and `dir="ltr"` on the document.
- Skip link to main content.
- Landmarks: header, nav, main, footer. The Study Guide is a labelled `region`.
- One H1 per page; logical heading order.
- Full keyboard operation: tab bar follows the ARIA tabs pattern (arrow keys, Home/End), dialogs trap focus and restore it, no keyboard traps.
- Visible focus indicator with at least 3:1 contrast (`:focus-visible` rule in Section 3.4).
- Table headers use `<th scope="col">` / `scope="row"`; sortable headers are buttons with `aria-sort`; scroll regions are labelled and focusable.
- Charts have text alternatives and a table equivalent; no meaning is conveyed only by the chart.
- Status badges have accessible names that include the text label, not just color.
- Form errors are linked with `aria-describedby` and announced.
- `aria-live` for async inference results and errors.
- Filter chips and compound chips are `radiogroup` items; the search field has a visible label; the result count is a polite live region.
- Explainer buttons expose `aria-expanded` and `aria-controls`; no definition exists only in a hover tooltip.
- The locked inference trigger uses `aria-disabled="true"` with `aria-describedby` so it stays focusable and its reason is announced.
- The SMILES field has a label, helper text, a character counter, and error text linked by `aria-describedby`.
- The study timeline is an ordered list with text for each status.
- Respect `prefers-reduced-motion`.
- No autoplaying media.
- Do not disable pinch zoom.
- Print CSS is monochrome-legible.

Testing matrix:

- Automated: Lighthouse, axe DevTools.
- Manual: keyboard-only, 200% zoom, grayscale/color-blind simulation, print preview.
- Screen reader: Orca on Linux, or NVDA on Windows / VoiceOver on macOS-Safari, covering the main tabs, the Study Guide, the Live Explorer sections, and tables.
- Browsers: latest Chrome, Firefox, Edge, Safari desktop; mobile viewport in Chrome and Safari; a WhatsApp in-app browser spot-check.

---

## 12. Print design

- Pure CSS `@media print`; core content must print without JavaScript.
- Page: A4/Letter, margins `12–16mm`.
- Background white, text near-black, borders gray; no dark surfaces.
- Hide navigation, tab bar, buttons, filters, search, chips, the `Study Guide` pill, dismiss/collapse controls, and live-inference controls.
- Keep the provenance metadata and disclaimer.
- The Study Guide prints expanded (timeline and the two columns). `Metric guide` disclosures print expanded as a glossary.
- Tab 4 prints the current structure, mechanism badge, and cell-line profile; in `BLIND_MODE=ON` it also prints the gated-card text. `Sealed · Unlocks post-MTT` badges print as text.
- Repeat table headers across pages; avoid breaking a row across pages.
- Charts: print the accessible table equivalent and a simplified high-contrast plot (after the reveal).
- Links: show the visible label; optionally include the URL for external references in a footnote (`TBD`). DOIs are printed in full.
- Footer on every printed page: `Git <tag> / <short-commit> · UTC <timestamp> · Research Use Only`.
- Implementation note: a fixed-position print footer repeats in Chromium-based `Print-to-PDF`; verify in the target browser before release. If a browser does not repeat it, place the metadata at the top and bottom of the content and document the limitation.
- Test in black-and-white and at 100% scale.

---

## 13. Content and microcopy

Mandatory exact disclaimer:

> `Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.`

Required wording:

- Sealed badge (visible): `Sealed · Unlocks post-MTT`; compact form: `Sealed`.
- Sealed machine marker (attribute value only, never visible text): `[HIDDEN — BLIND_MODE=ON]`.
- Why sealed (badge disclosure): `Hidden while BLIND_MODE=ON to prevent confirmation bias. Unlocks after wet-lab MTT validation and the verified cryptographic reveal.`
- Blind explanation: `Predictions are hidden during blind mode. Protocol metadata, Git commit, and seal timestamp remain visible.`
- Sealed-on-purpose callout: title `Sealed on purpose`; body `Prediction values, uncertainty, and rankings are sealed until the wet-lab MTT results are in. This keeps the test blind: predictions were committed with SHA-256 before any assay data existed, so they cannot be adjusted to fit the results. Structures, cell-line profiles, protocols, and definitions are open now.`
- Plot sealed: `The prediction-versus-wet-lab plot unlocks after the cryptographic reveal.`
- Study Guide lead, step labels, step details, column copy, and the why-sealed sentence: exactly as specified in Section 7.13.
- Tab 4 scope callout: `This model predicts ligand-based CTRPv2 AUC potency from 2D Morgan fingerprints and cell-line context. It does not perform 3D protein–ligand molecular docking and does not estimate binding energy (ΔG). AUC is unitless (lower = stronger) and is never converted to an IC50 in µM.`
- Gated inference card: title `Sealed CatBoost potency inference`; body `Numerical potency estimates from the CatBoost model are sealed until the wet-lab MTT results are in. This keeps the validation blind: the predictions were committed (SHA-256) before any assay data existed. Everything above (structures, cell-line profiles, definitions) stays open and interactive.`; trigger `Run CatBoost Potency Inference`; locked helper `Unlocks when BLIND_MODE switches to OFF after the verified reveal.`; result slot `Potency output unlocks after the reveal.`
- SMILES helper: `Paste or type any valid SMILES. Rendered in your browser only; nothing is sent.`
- Custom structure labels: `As entered · not canonicalized`; `Mechanism not annotated (custom structure)`; for a study compound with no registry entry: `Mechanism not annotated`.
- Renderer unavailable: `Structure renderer unavailable. The SMILES text above can still be copied.`
- Search/filter: `Showing n of m pairs`; `No rows match these filters`.
- Proteins empty state: title `Awaiting curated evidence extract`; body `This table lists protein-level evidence linking the study compounds to off-target and downstream biology. It is filled only from a curated, versioned extract from ChEMBL, OpenTargets, or L1000. No row is ever estimated, inferred, or shown as a placeholder.`
- Plain-English metric definitions: exactly as in the glossary in Section 7.14.
- Censored: `Right-censored: IC50 is above the maximum tested dose.`
- Pending: `Wet-lab result pending.`
- OOD: `OOD / Unseen SMILES: outside the validated chemistry space; treat as exploratory.`
- SI interval: `SI is shown as a bound because one or both IC50 values are censored.`
- HF sleep: `Live Explorer is waking up or temporarily unavailable. Static tables, the open chemistry workbench, and sealed predictions remain fully accessible.`
- Integrity mismatch: `INTEGRITY MISMATCH — do not cite this page. The displayed data could not be verified against the sealed manifest. Contact the maintainer.`
- Potency: `Potency direction: lower IC50 (µM) or lower AUC is stronger. Rank #1 is the lowest value.`

Avoid clinical language such as "responds to treatment", "effective in patients", or "predicts outcome". Prefer "computational sensitivity estimate", "hypothesis-generating", "preclinical". Avoid "docking", "binding affinity", or "target engagement" for this model.

---

## 14. Measurable UI/UX acceptance criteria

1. The header contains leakage status, Git commit/tag, `BLIND_MODE`, and the disclaimer on every page; at 320 px width all four remain reachable without a menu, with the `Study Guide` pill wrapping rather than displacing them.
2. `BLIND_MODE=ON`: automated checks of the DOM, network responses, storage, URL, search index, and print output, run against a synthetic sealed fixture seeded with canary values, find zero prediction values, uncertainty values, wet-lab values, or order-revealing ranks. Sealed cells show only `Sealed` badges carrying the `data-sealed` marker.
3. Potency table: a fixture with IC50 `[0.1, 1, 10, > max dose]` renders in ascending order with the censored row last; `Rank #1` is `0.1`; NDCG uses `pIC50` or `-AUC` relevance. (Run with `BLIND_MODE=OFF` fixtures; in `ON` the sort is disabled.)
4. No status is conveyed by color alone: a grayscale screenshot review and badge audit pass.
5. Contrast: normal text ≥ 4.5:1; large text and UI boundaries ≥ 3:1.
6. Keyboard: every interactive control is reachable in logical order; focus is always visible via `:focus-visible`; no trap outside dialogs.
7. 200% zoom: no text clipping or control loss; horizontal scrolling is confined to labelled table regions.
8. Print-to-PDF: A4/Letter, white background, black text, readable in B&W, table headers repeat, and the footer shows Git tag/commit + UTC timestamp + disclaimer on every page.
9. Live Explorer cold start (`BLIND_MODE=OFF`): the wait notice appears within 1 s of the request; Section B input is disabled; no cached or fabricated prediction appears; Section A stays interactive.
10. `INTEGRITY MISMATCH`: the page blocks data views and shows no unverified values; the Study Guide timeline shows `Unverified`.
11. Mobile `< 640px`: all Must-have fields are available via summary cards or `View full table`; no content is silently dropped.
12. Automated accessibility target: Lighthouse Accessibility ≥ 95 and axe 0 serious/critical issues; manual keyboard and screen-reader checks pass.
13. Performance target on the primary static pages: LCP ≤ 2.5 s, CLS ≤ 0.1 (including Study Guide first paint and structure-preview placeholder), INP ≤ 200 ms on a mid-range mobile profile.
14. Empty/error states never display a number that could be mistaken for a real prediction or assay result.
15. The five-minute reviewer walkthrough can be completed by someone outside the team without assistance.
16. **Study Guide.** First visit shows it expanded; `Dismiss` persists across reloads; the header `Study Guide` pill reopens it from any page; blocked `localStorage` does not throw and the banner still works; timeline statuses match the table in Section 7.13 for `ON`, `OFF`, and mismatch states; there is no flash of the banner for returning visitors who dismissed it.
17. **10-second test.** In a check with at least three people outside the team (including a biologist and a non-specialist) on a `390 × 844` viewport, each can say within 10 seconds that the model is frozen and sealed, the lab is validating, and prediction numbers are hidden until a verified reveal. All three timeline steps are visible without scrolling.
18. **Live Explorer Section A in `BLIND_MODE=ON`.** Each of `RSL3`, `Erastin`, `Simvastatin`, `Atorvastatin`, `Sulfasalazine` renders a structure and its mechanism badge; a valid custom SMILES renders; an invalid one shows a local message and clears the preview; `Copy SMILES` works; zero requests are made to `/api/v1/infer` or any other host; no typed SMILES appears in the URL, storage, or network.
19. **Live Explorer Section B in `BLIND_MODE=ON`.** The `GatedInferenceCard` is shown with its explanation and locked trigger; activating the trigger does nothing and produces no network request; no numeric output or number-shaped placeholder exists. In `BLIND_MODE=OFF` the baseline inference flow behaves exactly as before.
20. **Cell-line profiles.** Each of the six cell lines shows the subtype and role in Section 7.15, with `MCF10A` described as the normal-tissue reference for `SI`; no per-cell-line potency appears while `BLIND_MODE=ON`.
21. **Scope callout.** The `ScopeCallout` is visible on Tab 4 at all times, cannot be dismissed, and states ligand-based CTRPv2 AUC potency from 2D Morgan fingerprints, not docking or ΔG.
22. **Search and filter.** Typing `rsl3` shows only RSL3 pairs; `mda231` matches `MDA-MB-231`; each chip filters as defined in Section 7.17; chip and search combine with AND; the count updates in a live region; an empty result shows `No rows match these filters` and `Reset`; in `BLIND_MODE=ON` the index contains no sealed field.
23. **Explainers.** `AUC`, `IC50 (µM)`, `DRI`, `SI`, `Censored`, `High variance`, and `Rescue failed` each have the exact glossary text, reachable by keyboard and touch, with no hover-only content; print shows them expanded.
24. **Proteins empty state.** With zero verified rows, the `EmptyStateCard` renders and the table body, filter bar, and export render nothing; a test fixture asserts no `<tr>` data rows exist.
25. **Metric separation.** No code path or UI string converts AUC to µM or shows AUC and IC50 on one axis; the AUC and IC50 formats in Section 7.2 are unchanged.
26. **Craft and mobile.** At `320` and `390` widths there is no horizontal page scroll; table headers stay sticky inside their scroll regions below the sticky header; every chip and button hit area is ≥ 44 px on touch; `:focus-visible` rings are visible on every interactive element.
27. **Bundle and dependencies.** The main JS chunk is `< 500 kB`; `smiles-drawer` ships as a separate lazy chunk; `package.json` gains no UI component library and no new runtime dependency.
28. **Clean-runner CI.** The public CI passes on a runner with no `private_sealed/` directory and no secrets, using synthetic fixtures built in `tmp_path` (Section 15).

---

## 15. Release, archive, and CI metadata (Stage A — Pre-Unblinding)

Stage A is verified and live. These values replace the former pending/`TBD` placeholders.

| Item | Value |
|---|---|
| Release stage | `Stage A` — Pre-Unblinding Release |
| Primary production URL | `https://tnbc-ai.vercel.app` |
| Pre-unblinding Zenodo archive (version v1) | DOI `10.5281/zenodo.25157327` — `https://doi.org/10.5281/zenodo.25157327` |
| Zenodo concept DOI (all versions) | DOI `10.5281/zenodo.25157326` — `https://doi.org/10.5281/zenodo.25157326` |
| Final post-unblinding DOI | Not yet issued; published after the reveal (Section 8.2) |
| Biology-team handoff pack | `dist_archive/wetlab_handoff_pack.zip` — header-only MTT CSV templates (`mtt_measurements.csv`, `mtt_summary.csv`), `WETLAB_INTAKE.md`, `ALLOWED_IDS_REFERENCE.md`. Templates and identifier references only; no predictions. |

Where these values appear: Study Guide Step 1 and link row (7.13), Overview release card (6.1), seal metadata card (6.2), Methods & Provenance (6.6), Data & Downloads (6.7), Citation (6.9), and the footer (4.2). All surfaces read them from **one release-metadata source**; they are never hand-typed in components.

**Clean-runner CI strategy.**

- Public CI runs on a clean runner: no `private_sealed/` directory, no real weights, no real predictions, and no secrets.
- Whenever local `private_sealed/` weights or predictions are absent, tests run against **synthetic fixtures generated in `tmp_path`** (synthetic weights/predictions, a synthetic manifest with freshly computed hashes and nonce, and synthetic wet-lab batches). Fixtures are never written to `app/public/data/` or `data/unblinded/` and never shipped.
- Missing private material is never a CI failure and never silently skips the fail-closed paths: tests assert that, with private material absent or the manifest unverifiable, the app behaves as `BLIND_MODE=ON` and leaks nothing.
- Leakage tests seed the synthetic sealed fixture with distinctive canary values and assert that none appears in the built DOM, network responses, storage, URL, search index, source maps, or print output (criterion 2).
- Maintainers with `private_sealed/` available may run the full verification locally; CI must pass identically without it.
- Frontend tests build against the committed, sealed-safe public data only.

---

## 16. Change boundaries for the coding agent (OpenCode / Antigravity)

**Do not change:**

- Sealing, commit-reveal, manifest verification, or `BLIND_MODE` resolution logic; handling of `private_sealed/` and `data/unblinded/`.
- FastAPI handlers, `/api/v1/health`, `/api/v1/infer`, and their request/response schemas.
- Existing JSON schemas in `app/public/data/*.json`.
- Okabe-Ito palette tokens, metric formulas (`DRI`, `SI`), ranking, censoring, and NDCG logic, and the AUC/IC50 separation.

**May add or change (UI layer only):**

- The components in Sections 7.13–7.18, the reference registry (7.15), glossary module (7.14), release-metadata source (15), CSS, tests, and the static link-preview image.
- Composition of `LiveExplorer` (7.9), `SealedVault`/`SealedBadge` (7.5), `PotencyTable` toolbar and pills (7.3), and `RestProteinTable` empty state (7.8).

**Verify before merge:**

1. Build output: main chunk `< 500 kB`; `smiles-drawer` in its own lazy chunk; no new runtime dependency.
2. Zero-leakage canary tests pass for `BLIND_MODE=ON` (criterion 2), and no request to `/api/v1/infer` occurs in `ON` (criteria 18–19).
3. Screenshots at `320`, `390`, `768`, `1024`, `1440` for the Overview, all four tabs, and print preview.
4. Axe/Lighthouse and the keyboard/grayscale checks in Section 11.
5. Clean-runner CI passes without `private_sealed/` (criterion 28).

---

## 17. Open items (TBD)

Synced with `plan.md` Section 18 (remaining items only):

- Scientific-lead sign-off on the curated cell-line subtype labels, compound mechanism-of-action labels, and role pills (Section 7.15) before release.
- Per-source licence outcomes once the actual data files are supplied.
- The curated `ChEMBL` / `OpenTargets` / `L1000` extract for Rest Proteins (the empty state ships until then).
- Whether the handoff pack is also served from the site or is distributed only via the repository and Zenodo.
- Final post-unblinding DOI (issued after the reveal).
- Acknowledgments and funding statement text (Section 6.9).
- Third offline backup for `private_sealed/`.
- Hugging Face private-Space availability on the free tier; fallback is no HF deployment until unblinding.
- Final Safari print-footer behaviour.

Resolved elsewhere and no longer open here: frontend stack, query-param routing, NDCG censored relevance (`rel = 0`), `app/public/data/` commit policy, threat model, the `v1.2.6` greenfield baseline, the exact Vercel project name and primary URL (`https://tnbc-ai.vercel.app`), and the Stage A pre-unblinding Zenodo deposit (Section 15).
