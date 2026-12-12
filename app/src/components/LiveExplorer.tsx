import { useMemo, useState } from "react";
import { CalloutBanner } from "./CalloutBanner";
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

function errorMessage(status: number): string {
  if (status === 404) return "Unknown model version (404). No fallback model was used.";
  if (status === 422) return "This cell line has no expression profile; prediction refused (422).";
  if (status === 429) return "Rate limited (429). Retry after the indicated delay.";
  if (status >= 500) return "The inference service is unavailable. Static tables remain available.";
  return `Inference request failed (HTTP ${status}).`;
}

export function LiveExplorer({ blindMode }: { blindMode: boolean }) {
  const [smiles, setSmiles] = useState("");
  const [cellLine, setCellLine] = useState(CELL_LINES[0]);
  const [modelVersion, setModelVersion] = useState("v1.0-paper");
  const [state, setState] = useState<InferenceState>("idle");
  const [result, setResult] = useState<InferenceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validation = useMemo(() => validateSmilesInput(smiles), [smiles]);
  const disabled = blindMode || validation !== null || state === "loading";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    setState("loading");
    setResult(null);
    setError(null);
    try {
      const response = await fetch("/api/v1/infer", {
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
    <section aria-labelledby="live-explorer-heading" className="space-y-4">
      <div>
        <h2 id="live-explorer-heading" className="section-title">
          Live Explorer
        </h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          Exploratory single-agent inference. The service is only available after
          unblinding and never returns sealed predictions or wet-lab values.
        </p>
      </div>

      {blindMode ? (
        <CalloutBanner tone="sealed" title="Live Explorer is locked during BLIND_MODE=ON">
          The inference service is private and disabled. No SMILES is sent and no cached
          prediction is displayed. Static tables and sealed metadata remain available.
        </CalloutBanner>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <form className="card card-pad space-y-3" onSubmit={submit}>
          <label className="block text-sm">
            <span className="font-medium">SMILES</span>
            <textarea
              className="mt-1 min-h-24 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-sm"
              value={smiles}
              maxLength={500}
              disabled={blindMode}
              onChange={(event) => setSmiles(event.target.value)}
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

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium">Cell line</span>
              <select
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                value={cellLine}
                disabled={blindMode}
                onChange={(event) => setCellLine(event.target.value)}
              >
                {CELL_LINES.map((line) => (
                  <option key={line} value={line}>
                    {line === "MCF10A" ? "MCF10A (out-of-panel control)" : line}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium">Model version</span>
              <select
                className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                value={modelVersion}
                disabled={blindMode}
                onChange={(event) => setModelVersion(event.target.value)}
              >
                <option value="v1.0-paper">v1.0-paper</option>
              </select>
            </label>
          </div>

          <button
            type="submit"
            className="chip justify-center px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
          >
            Run inference
          </button>
        </form>

        <div className="card card-pad">
          <h3 className="m-0 text-sm font-semibold">Local 2D structure preview</h3>
          <svg
            viewBox="0 0 240 110"
            className="mt-2 w-full"
            role="img"
            aria-label="Local 2D structure preview placeholder"
          >
            <rect x="1" y="1" width="238" height="108" rx="8" fill="var(--bg-canvas)" stroke="var(--border-subtle)" />
            <polygon
              points="120,24 145,38 145,66 120,80 95,66 95,38"
              fill="none"
              stroke="var(--oi-sky)"
              strokeWidth="2"
            />
            <circle cx="120" cy="52" r="4" fill="var(--oi-orange)" />
            <text x="120" y="99" textAnchor="middle" fill="var(--text-muted)" fontSize="10">
              Local preview placeholder
            </text>
          </svg>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
            Rendered locally. No external CDN or third-party renderer is called.
          </p>
          <p className="mono mt-2 mb-0 break-all text-xs text-[var(--text-secondary)]">
            {smiles || "No SMILES entered."}
          </p>
        </div>
      </div>

      <div aria-live="polite">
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
                <h3 className="m-0 text-base font-semibold">Inference result</h3>
                <StatusBadge
                  status={result.ood_flag ? "ood" : "info"}
                  detail={result.split_status}
                />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="muted text-xs">Prediction ({result.prediction_metric})</dt>
                  <dd className="mono m-0">{result.prediction.toPrecision(4)}</dd>
                </div>
                <div>
                  <dt className="muted text-xs">Uncertainty</dt>
                  <dd className="mono m-0">
                    [{result.uncertainty_interval[0].toPrecision(4)},{" "}
                    {result.uncertainty_interval[1].toPrecision(4)}]
                  </dd>
                </div>
                <div>
                  <dt className="muted text-xs">Baseline</dt>
                  <dd className="mono m-0">{result.baseline_value.toPrecision(4)}</dd>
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
  );
}
