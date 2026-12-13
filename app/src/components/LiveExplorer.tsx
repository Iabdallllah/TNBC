import { useMemo, useState } from "react";
import type { CompoundRecord, ProvenanceData, SealedManifest } from "../types";
import { cellLineProfile, compoundMechanism } from "../context";
import { copyText } from "../format";
import { hrefForPage } from "../navigation";
import { CalloutBanner } from "./CalloutBanner";
import { Icon } from "./Icons";
import { MoleculePreview } from "./MoleculePreview";
import { SealedBadge } from "./SealedBadge";
import { StatusBadge } from "./StatusBadge";

export function validateSmilesInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a SMILES string.";
  if (trimmed.length > 500) return "SMILES must be at most 500 characters.";
  if (/\s/.test(trimmed)) return "SMILES must not contain whitespace.";
  if (!/^[A-Za-z0-9@+\-\[\]()=#$.%\\/]+$/.test(trimmed)) {
    return "SMILES contains unsupported characters.";
  }
  return null;
}

interface InferenceResult {
  prediction: number;
  prediction_metric: string;
  uncertainty_interval: [number, number];
  baseline_value: number;
  ood_flag: boolean;
  split_status: string;
  model_version: string;
  feature_hash: string;
}

type InferenceState = "idle" | "loading" | "success" | "error";

const CELL_LINES = [
  "MDA-MB-231",
  "BT-549",
  "Hs 578T",
  "MDA-MB-468",
  "MCF7",
  "MCF10A",
];

function inferenceBaseUrl(): string {
  return typeof window !== "undefined" ? window.__TNBC_INFERENCE_URL__ ?? "" : "";
}

function errorMessage(status: number): string {
  if (status === 404) return "Unknown model version (404). No fallback model was used.";
  if (status === 422) return "This cell line has no expression profile; prediction refused (422).";
  if (status === 429) return "Rate limited (429). Retry after the indicated delay.";
  if (status >= 500) return "The inference service is unavailable. Static tables remain available.";
  return `Inference request failed (HTTP ${status}).`;
}

export function ScopeCallout() {
  return (
    <CalloutBanner tone="info" title="Scope: CTRPv2 AUC potency, not molecular docking">
      This model predicts ligand-based CTRPv2 AUC potency from 2D Morgan fingerprints and
      cell-line context. It does not perform 3D protein–ligand molecular docking and does not
      estimate binding energy (ΔG). AUC is unitless (lower = stronger) and is never converted
      to an IC50 in µM.
    </CalloutBanner>
  );
}

export function CompoundPicker({
  compounds,
  selectedSmiles,
  customMode,
  onSelect,
  onCustom,
}: {
  compounds: CompoundRecord[];
  selectedSmiles: string;
  customMode: boolean;
  onSelect: (compound: CompoundRecord) => void;
  onCustom: () => void;
}) {
  const groups = [
    {
      label: "Ferroptosis inducers",
      rows: compounds.filter((compound) => compound.role === "ferroptosis_inducer"),
    },
    {
      label: "Statins",
      rows: compounds.filter((compound) => compound.role === "statin_sensitizer"),
    },
    {
      label: "Other study compounds",
      rows: compounds.filter(
        (compound) =>
          compound.role !== "ferroptosis_inducer" &&
          compound.role !== "statin_sensitizer",
      ),
    },
  ];
  const hasAtorvastatin = compounds.some(
    (compound) => compound.compound_id === "ATORVASTATIN",
  );

  return (
    <div role="radiogroup" aria-label="Study compound">
      {groups.map((group) =>
        group.rows.length ? (
          <div key={group.label} className="mt-2">
            <p className="section-kicker m-0">{group.label}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {group.rows.map((compound) => (
                <button
                  key={compound.compound_id}
                  type="button"
                  role="radio"
                  aria-checked={!customMode && selectedSmiles === compound.smiles}
                  className={`filter-chip ${
                    !customMode && selectedSmiles === compound.smiles ? "is-active" : ""
                  }`}
                  onClick={() => onSelect(compound)}
                  disabled={!compound.smiles}
                  title={
                    compound.smiles
                      ? compoundMechanism(compound.compound_id)
                      : "No SMILES in the public registry"
                  }
                >
                  {compound.name}
                </button>
              ))}
              {group.label === "Statins" && !hasAtorvastatin ? (
                <button
                  type="button"
                  className="filter-chip opacity-60"
                  aria-disabled="true"
                  title="Atorvastatin is not in the current sealed registry; use Custom SMILES"
                >
                  Atorvastatin (not in registry)
                </button>
              ) : null}
            </div>
          </div>
        ) : null,
      )}
      <div className="mt-2">
        <p className="section-kicker m-0">Custom structure</p>
        <button
          type="button"
          role="radio"
          aria-checked={customMode}
          className={`filter-chip mt-1 ${customMode ? "is-active" : ""}`}
          onClick={onCustom}
        >
          Custom SMILES…
        </button>
      </div>
    </div>
  );
}

export function SmilesField({
  value,
  onChange,
  error,
  copied,
  onCopy,
}: {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="mt-3">
      <label className="block text-sm">
        <span className="font-medium">SMILES</span>
        <input
          type="text"
          className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-sm"
          value={value}
          maxLength={500}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          inputMode="text"
          onChange={(event) => onChange(event.target.value)}
          aria-describedby="smiles-help smiles-error"
          placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O"
        />
      </label>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p id="smiles-help" className="m-0 text-[var(--text-muted)]">
          Paste or type any valid SMILES. Rendered in your browser only; nothing is sent.
        </p>
        <span className="mono tabular">{value.length} / 500</span>
      </div>
      {error ? (
        <p id="smiles-error" className="m-0 mt-1 text-xs text-[var(--oi-orange)]" role="alert">
          {error}
        </p>
      ) : (
        <p id="smiles-error" className="sr-only">
          No validation error.
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="chip" onClick={onCopy} disabled={!value}>
          {copied ? "Copied ✓" : "Copy SMILES"}
        </button>
        <span className="text-xs text-[var(--text-muted)]">
          As entered · not canonicalized
        </span>
      </div>
    </div>
  );
}

export function MoABadge({
  mechanism,
  custom,
}: {
  mechanism: string;
  custom: boolean;
}) {
  return (
    <span className="context-pill mt-2">
      <Icon name="info" />
      {custom ? "Mechanism not annotated (custom structure)" : mechanism}
    </span>
  );
}

export function CellLineSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Cell line"
      className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6"
    >
      {CELL_LINES.map((line) => (
        <button
          key={line}
          type="button"
          role="radio"
          aria-checked={value === line}
          className={`filter-chip ${value === line ? "is-active" : ""}`}
          onClick={() => onChange(line)}
        >
          {line}
        </button>
      ))}
    </div>
  );
}

export function CellLineProfileCard({ cellLine }: { cellLine: string }) {
  const profile = cellLineProfile(cellLine);
  return (
    <article className="cell-profile-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="m-0 text-sm font-semibold">{cellLine}</h4>
        <span className="context-pill">{profile.subtype}</span>
      </div>
      <p className="m-0 mt-2 text-sm">
        <span className="text-[var(--text-muted)]">Experimental role:</span> {profile.role}
      </p>
      <p className="m-0 mt-1 text-sm text-[var(--text-secondary)]">{profile.description}</p>
      {cellLine === "MCF10A" ? (
        <p className="m-0 mt-2 text-xs text-[var(--oi-orange)]">
          SI uses MCF10A as the normal-tissue reference: IC50_MCF10A ÷ IC50_TNBC.
        </p>
      ) : null}
    </article>
  );
}

export function GatedInferenceCard({
  modelVersion,
  sealedAt,
  gitCommit,
  commitmentHash,
  archiveDoi,
}: {
  modelVersion: string;
  sealedAt: string | null;
  gitCommit: string;
  commitmentHash: string | null;
  archiveDoi: string;
}) {
  const reasonId = "gated-inference-reason";
  return (
    <div className="stage-gated mt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="m-0 text-sm font-semibold">Sealed CatBoost potency inference</h4>
        <SealedBadge variant="full" />
      </div>
      <p className="m-0 mt-2 text-sm text-[var(--text-secondary)]">
        Numerical potency estimates from the CatBoost model are sealed until the wet-lab MTT
        results are in. This keeps the validation blind: the predictions were committed
        (SHA-256) before any assay data existed. Everything above (structures, cell-line
        profiles, definitions) stays open and interactive.
      </p>
      <p id={reasonId} className="m-0 mt-2 text-xs text-[var(--text-muted)]">
        Unlocks when <span className="mono">BLIND_MODE</span> switches to OFF after the
        verified reveal.
      </p>
      <button
        type="button"
        className="chip mt-3 px-4 py-2"
        aria-disabled="true"
        aria-describedby={reasonId}
      >
        <Icon name="lock" />
        Run CatBoost Potency Inference
      </button>
      <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-[var(--text-muted)]">Model version</dt>
          <dd className="mono m-0">{modelVersion}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Sealed at (UTC)</dt>
          <dd className="mono m-0">{sealedAt ?? "TBD"}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Git commit / tag</dt>
          <dd className="mono m-0">v1.0-paper · {gitCommit}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Commitment hash</dt>
          <dd className="mono m-0 break-all">{commitmentHash ?? "TBD"}</dd>
        </div>
      </dl>
      <p className="m-0 mt-2 text-xs">
        <a href={hrefForPage("methods")}>Methods &amp; provenance</a> ·{" "}
        <a
          href={`https://doi.org/${archiveDoi}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Zenodo v1 archive
        </a>
      </p>
      <p className="m-0 mt-2 text-xs text-[var(--text-muted)]">
        Potency output unlocks after the reveal.
      </p>
    </div>
  );
}

export function LiveExplorer({
  blindMode,
  compounds,
  manifest,
  provenance,
}: {
  blindMode: boolean;
  compounds: CompoundRecord[];
  manifest: SealedManifest | null;
  provenance: ProvenanceData;
}) {
  const [smiles, setSmiles] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [cellLine, setCellLine] = useState(CELL_LINES[0]);
  const [modelVersion, setModelVersion] = useState("v1.0-paper");
  const [state, setState] = useState<InferenceState>("idle");
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const validation = useMemo(() => validateSmilesInput(smiles), [smiles]);
  const disabled = blindMode || validation !== null || state === "loading";
  const activeCompound = compounds.find((compound) => compound.smiles === smiles);
  const mechanism = activeCompound
    ? compoundMechanism(activeCompound.compound_id)
    : "";
  const archiveDoi =
    provenance.dois?.pre_unblinding_version ?? "10.5281/zenodo.25157327";

  const clearOutput = () => {
    setResult(null);
    setError(null);
    setState("idle");
  };

  const selectCompound = (compound: CompoundRecord) => {
    setSmiles(compound.smiles ?? "");
    setCustomMode(false);
    setCopied(false);
    clearOutput();
  };

  const updateSmiles = (value: string) => {
    setSmiles(value);
    setCustomMode(true);
    setCopied(false);
    clearOutput();
  };

  const copySmiles = async () => {
    if (!smiles) return;
    try {
      await copyText(smiles);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const runInference = async () => {
    if (disabled) return;
    setState("loading");
    setResult(null);
    setError(null);
    try {
      const response = await fetch(`${inferenceBaseUrl()}/api/v1/infer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          smiles,
          cell_line_id: cellLine,
          model_version: modelVersion,
        }),
      });
      if (!response.ok) throw new Error(errorMessage(response.status));
      const payload = (await response.json()) as InferenceResult;
      setResult(payload);
      setState("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Inference failed.");
      setState("error");
    }
  };

  return (
    <section aria-labelledby="live-explorer-heading" className="space-y-5">
      <div>
        <h2 id="live-explorer-heading" className="section-title">
          Live Explorer
        </h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          An open chemistry and cell-line workbench, plus a gated CatBoost potency service.
        </p>
      </div>

      <ScopeCallout />

      <section className="workbench-section" aria-labelledby="open-chemistry-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="open-chemistry-title" className="m-0 text-base font-semibold">
            Section A · Open Chemistry &amp; Cell-Line Workbench
          </h3>
          <StatusBadge status="info" detail="always unlocked" />
        </div>

        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <CompoundPicker
              compounds={compounds}
              selectedSmiles={smiles}
              customMode={customMode}
              onSelect={selectCompound}
              onCustom={() => {
                setCustomMode(true);
                setSmiles("");
                setCopied(false);
                clearOutput();
              }}
            />
            <SmilesField
              value={smiles}
              onChange={updateSmiles}
              error={smiles ? validation : null}
              copied={copied}
              onCopy={copySmiles}
            />
            <div className="mt-2">
              <MoABadge mechanism={mechanism} custom={customMode} />
            </div>
            <p className="section-kicker mt-3">Cell line</p>
            <CellLineSelector value={cellLine} onChange={setCellLine} />
          </div>

          <div className="space-y-3">
            {smiles && validation ? (
              <p className="m-0 text-sm text-[var(--oi-orange)]" role="alert">
                Fix the SMILES to render a structure.
              </p>
            ) : (
              <MoleculePreview smiles={smiles} />
            )}
            <CellLineProfileCard cellLine={cellLine} />
          </div>
        </div>
      </section>

      <section className="workbench-section" aria-labelledby="gated-inference-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="gated-inference-title" className="m-0 text-base font-semibold">
            Section B · Sealed CatBoost Potency Inference
          </h3>
          <StatusBadge
            status={blindMode ? "sealed" : "info"}
            detail={blindMode ? "gated" : "QA preview"}
          />
        </div>

        {blindMode ? (
          <GatedInferenceCard
            modelVersion={manifest?.model_version ?? "v1.0-paper"}
            sealedAt={manifest?.created_at_utc ?? null}
            gitCommit={provenance.git_commit}
            commitmentHash={manifest?.predictions_sha256 ?? null}
            archiveDoi={archiveDoi}
          />
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block max-w-xs text-sm">
                <span className="font-medium">Model version</span>
                <select
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                  value={modelVersion}
                  onChange={(event) => setModelVersion(event.target.value)}
                >
                  <option value="v1.0-paper">v1.0-paper</option>
                </select>
              </label>
              <button
                type="button"
                className="chip justify-center px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={disabled}
                onClick={runInference}
              >
                Run CatBoost Potency Inference
              </button>
            </div>

            <div aria-live="polite" className="space-y-3">
              {state === "loading" ? (
                <CalloutBanner tone="pending" title="Waking up or contacting the inference service">
                  A cold start may take 20–30 seconds. No cached or fabricated prediction is shown.
                </CalloutBanner>
              ) : null}
              {state === "error" && error ? (
                <CalloutBanner tone="error" title="Inference unavailable">
                  {error}
                </CalloutBanner>
              ) : null}
              {state === "success" && result ? (
                <div className="space-y-3">
                  {result.ood_flag ? (
                    <CalloutBanner tone="warning" title="OOD / Unseen SMILES">
                      Outside the validated chemistry space; treat this prediction as exploratory.
                    </CalloutBanner>
                  ) : null}
                  <div className="card card-pad">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="m-0 text-base font-semibold">Inference result</h4>
                      <StatusBadge
                        status={result.ood_flag ? "ood" : "info"}
                        detail={result.split_status}
                      />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="muted text-xs">Prediction ({result.prediction_metric})</dt>
                        <dd className="mono m-0 tabular">{result.prediction.toPrecision(4)}</dd>
                      </div>
                      <div>
                        <dt className="muted text-xs">Uncertainty</dt>
                        <dd className="mono m-0 tabular">
                          [{result.uncertainty_interval[0].toPrecision(4)},{" "}
                          {result.uncertainty_interval[1].toPrecision(4)}]
                        </dd>
                      </div>
                      <div>
                        <dt className="muted text-xs">Baseline</dt>
                        <dd className="mono m-0 tabular">
                          {result.baseline_value.toPrecision(4)}
                        </dd>
                      </div>
                      <div>
                        <dt className="muted text-xs">Model</dt>
                        <dd className="mono m-0">{result.model_version}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="muted text-xs">Feature hash</dt>
                        <dd className="mono m-0 break-all text-xs">{result.feature_hash}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
