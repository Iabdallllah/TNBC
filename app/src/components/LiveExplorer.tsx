import { useMemo, useState } from "react";
import type { CompoundRecord } from "../types";
import { cellLineProfile, compoundMechanism } from "../context";
import { copyText } from "../format";
import { CalloutBanner } from "./CalloutBanner";
import { MoleculePreview } from "./MoleculePreview";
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
  "MDA-MB-468",
  "Hs 578T",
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

export function LiveExplorer({
  blindMode,
  compounds,
}: {
  blindMode: boolean;
  compounds: CompoundRecord[];
}) {
  const [smiles, setSmiles] = useState("");
  const [cellLine, setCellLine] = useState(CELL_LINES[0]);
  const [modelVersion, setModelVersion] = useState("v1.0-paper");
  const [state, setState] = useState<InferenceState>("idle");
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const validation = useMemo(() => validateSmilesInput(smiles), [smiles]);
  const disabled = blindMode || validation !== null || state === "loading";
  const activeCompound = compounds.find((compound) => compound.smiles === smiles);
  const mechanism = activeCompound ? compoundMechanism(activeCompound.compound_id) : "Custom molecule";
  const profile = cellLineProfile(cellLine);

  const updateSmiles = (value: string) => {
    setSmiles(value);
    setCopied(false);
    setResult(null);
    setError(null);
    setState("idle");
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

  const copySmiles = async () => {
    if (!smiles) return;
    try {
      await copyText(smiles);
      setCopied(true);
    } catch {
      setCopied(false);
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

      <section className="workbench-section" aria-labelledby="open-chemistry-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="open-chemistry-title" className="m-0 text-base font-semibold">
            Open Chemistry &amp; Cell-Line Explorer
          </h3>
          <StatusBadge status="info" detail="always available" />
        </div>

        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">Study compounds:</span>
              {compounds
                .filter((compound) => compound.smiles)
                .map((compound) => (
                  <button
                    key={compound.compound_id}
                    type="button"
                    className="chip"
                    title={`${compound.name} · ${compoundMechanism(compound.compound_id)}`}
                    onClick={() => updateSmiles(compound.smiles as string)}
                  >
                    {compound.name}
                  </button>
                ))}
            </div>
            <p className="m-0 text-xs text-[var(--text-muted)]">
              Atorvastatin is not in the current sealed registry; paste its SMILES below to inspect it.
            </p>

            <label className="block text-sm">
              <span className="font-medium">SMILES</span>
              <textarea
                className="mt-1 min-h-24 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-sm"
                value={smiles}
                maxLength={500}
                onChange={(event) => updateSmiles(event.target.value)}
                aria-describedby="smiles-help smiles-error"
                placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O"
              />
            </label>
            <p id="smiles-help" className="m-0 text-xs text-[var(--text-muted)]">
              Standard SMILES, ≤ 500 characters. Heavy atoms ≤ 100 and MW ≤ 1500 Da are
              enforced by the service.
            </p>
            {smiles && validation ? (
              <p id="smiles-error" className="m-0 text-xs text-[var(--oi-orange)]" role="alert">
                {validation}
              </p>
            ) : (
              <p id="smiles-error" className="sr-only">
                No validation error.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="context-pill">{mechanism}</span>
              <button type="button" className="chip" onClick={copySmiles} disabled={!smiles}>
                {copied ? "Copied ✓" : "Copy SMILES"}
              </button>
              <span className="text-xs text-[var(--text-muted)]">
                Server-side RDKit canonicalizes at inference.
              </span>
            </div>

            <label className="block text-sm">
              <span className="font-medium">Cell line</span>
              <select
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                value={cellLine}
                onChange={(event) => {
                  setCellLine(event.target.value);
                  setResult(null);
                  setError(null);
                  setState("idle");
                }}
              >
                {CELL_LINES.map((line) => (
                  <option key={line} value={line}>
                    {line === "MCF10A" ? "MCF10A (normal-cell control)" : line}
                  </option>
                ))}
              </select>
            </label>

            <article className="cell-profile-card">
              <h4 className="m-0 text-sm font-semibold">{cellLine}</h4>
              <p className="m-0 mt-1 text-sm text-[var(--text-secondary)]">{profile.subtype}</p>
              <dl className="mt-2 grid gap-1 text-xs">
                <div>
                  <dt className="text-[var(--text-muted)]">Study role</dt>
                  <dd className="m-0">{profile.role}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Selectivity context</dt>
                  <dd className="m-0">{profile.siRole}</dd>
                </div>
              </dl>
              {cellLine === "MCF10A" ? (
                <p className="m-0 mt-2 text-xs text-[var(--oi-orange)]">
                  No DepMap RNA profile in the supplied data; excluded from CTRPv2 CV.
                </p>
              ) : null}
            </article>
          </div>

          <div className="space-y-3">
            <MoleculePreview smiles={smiles} />
          </div>
        </div>

        <CalloutBanner tone="info" title="Scope: potency inference, not docking">
          This workbench runs ligand-based CTRPv2 AUC potency inference from 2D Morgan
          fingerprints plus cell-line context. It does <strong>not</strong> perform 3D
          protein–ligand molecular docking or binding free-energy (ΔG) prediction.
        </CalloutBanner>
      </section>

      <section className="workbench-section" aria-labelledby="gated-inference-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="gated-inference-title" className="m-0 text-base font-semibold">
            Sealed CatBoost Potency Inference
          </h3>
          <StatusBadge
            status={blindMode ? "sealed" : "info"}
            detail={blindMode ? "gated" : "QA preview"}
          />
        </div>

        {blindMode ? (
          <div className="stage-gated mt-3">
            <p className="m-0 font-medium">Run CatBoost Potency Inference</p>
            <p className="m-0 mt-1 text-sm text-[var(--text-secondary)]">
              Live potency scoring unlocks automatically once wet-lab MTT sheets are submitted
              (<span className="mono">BLIND_MODE=OFF</span>). No SMILES is sent and no cached
              prediction is displayed.
            </p>
            <button
              type="button"
              className="chip mt-3 px-4 py-2"
              disabled
              aria-disabled="true"
            >
              Run CatBoost Potency Inference
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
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
        )}

        <div aria-live="polite" className="mt-3 space-y-3">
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
                    <dd className="mono m-0 tabular">{result.baseline_value.toPrecision(4)}</dd>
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
      </section>
    </section>
  );
}
