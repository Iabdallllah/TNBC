import { useState } from "react";
import type { PredictionsManifestView, ProvenanceData, WetlabValidation } from "../types";
import { HIDDEN_CELL } from "../blind";
import { cellLineProfile, compoundMechanism } from "../context";
import { CalloutBanner } from "../components/CalloutBanner";
import { CommitRevealDiagram } from "../components/CommitRevealDiagram";
import { PotencyTable, type PotencyRow } from "../components/PotencyTable";
import { RangeComparisonPlot } from "../components/RangeComparisonPlot";
import { SealedVault } from "../components/SealedVault";
import { MetricExplainer } from "../components/MetricExplainer";
import { StatusBadge } from "../components/StatusBadge";
import { WetlabPanel } from "../components/WetlabPanel";
import {
  PREDICTION_FILTERS,
  countPredictionRows,
  filterPredictionRows,
  type PredictionFilter,
} from "../predictionFilters";

function asNumber(value: number | string | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asSiKind(kind: string): PotencyRow["siKind"] {
  if (kind === "point" || kind === "lower_bound" || kind === "upper_bound" || kind === "indeterminate") {
    return kind;
  }
  return null;
}

export function SealedPredictions({
  view,
  provenance,
  wetlab,
}: {
  view: PredictionsManifestView;
  provenance: ProvenanceData;
  wetlab: WetlabValidation;
}) {
  const blind = view.blind_mode === "ON";
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PredictionFilter>("all");
  const filteredPredictions = filterPredictionRows(view.predictions, query, filter);

  const aucRows: PotencyRow[] = filteredPredictions.map((row) => ({
    id: `prediction-${row.row_index}`,
    compound: row.compound_name,
    cellLine: row.cell_line_name,
    protocol: row.protocol_id,
    metric: row.metric,
    value: blind ? null : asNumber(row.prediction_value),
    uncertaintyLow: blind ? null : asNumber(row.uncertainty_low),
    uncertaintyHigh: blind ? null : asNumber(row.uncertainty_high),
    baseline: blind ? null : asNumber(row.baseline_value),
    isCensored: false,
    maxDose: null,
    hidden: blind,
    tags: [
      compoundMechanism(row.compound_name),
      cellLineProfile(row.cell_line_name).subtype,
    ],
    wetLabResult: blind ? null : row.wetlab_result == null ? "Pending" : String(row.wetlab_result),
    provenance: blind
      ? `Split: ${row.split_status}. Sealed values are absent from the public bundle.`
      : `Split: ${row.split_status}. Revealed in isolated /tmp QA preview only.`,
  }));

  const ic50Rows: PotencyRow[] = wetlab.assays.map((assay) => {
    const pairedSi = wetlab.si.find(
      (row) => row.tnbc_assay_id === assay.assay_id || row.control_assay_id === assay.assay_id,
    );
    return {
      id: assay.assay_id,
      compound: assay.compound_id,
      cellLine: assay.cell_line_id,
      protocol: assay.protocol_id,
      metric: "IC50",
      value: blind ? null : asNumber(assay.ic50_uM),
      uncertaintyLow: null,
      uncertaintyHigh: null,
      baseline: null,
      isCensored: assay.is_censored,
      maxDose: blind ? null : asNumber(assay.max_dose_uM),
      siDisplay: pairedSi?.si_display ?? "Not available",
      siKind: pairedSi ? asSiKind(pairedSi.si_kind) : null,
      hidden: blind,
      wetLabResult: blind ? null : "Delivered",
      provenance: `Rescue: ${assay.rescue_control_status}.`,
    };
  });

  const plotRows = blind
    ? []
    : view.predictions.flatMap((row, index) => {
        const prediction = asNumber(row.prediction_value);
        if (prediction == null) return [];
        return [
          {
            id: `plot-${index}`,
            label: `${row.compound_name} · ${row.cell_line_name}`,
            prediction,
            low: asNumber(row.uncertainty_low),
            high: asNumber(row.uncertainty_high),
            baseline: asNumber(row.baseline_value),
            wetLab: asNumber(row.wetlab_result),
          },
        ];
      });

  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 1</p>
        <h1 className="m-0 text-2xl font-semibold">Sealed Predictions &amp; Validation</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          {blind
            ? "Public protocol metadata with sealed values. Every prediction, uncertainty, baseline, and wet-lab result is a literal placeholder."
            : "Isolated local QA preview. Values are revealed only in /tmp; the tracked repository remains BLIND_MODE=ON."}
        </p>
      </section>

      <div className="workbench-grid">
        <aside className="workbench-rail space-y-3" aria-label="Sealed prediction provenance">
          <SealedVault
            manifest={view.manifest}
            predictionCount={view.sealed_prediction_count}
            sealTimestamp={view.seal_timestamp_utc}
            blindMode={blind}
          />
          <CommitRevealDiagram />
          <CalloutBanner
            tone={blind ? "info" : "warning"}
            title={blind ? "Integrity status" : "Isolated QA preview"}
          >
            {blind ? (
              <>
                Manifest loaded from <span className="mono">public/sealed_manifest.json</span>.
                The commitment is verified only at reveal. Provenance commit:{" "}
                <span className="mono">{provenance.git_commit}</span>.
              </>
            ) : (
              <>
                Values come from <span className="mono">private_sealed/predictions.json</span>{" "}
                and the wet-lab fixture, written only under{" "}
                <span className="mono">/tmp/tnbc_unblinded_preview/</span>. This is not a
                release.
              </>
            )}
          </CalloutBanner>
        </aside>

        <div className="workbench-main min-w-0 space-y-5">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title text-lg">AUC (CTRPv2 native scale)</h2>
              <StatusBadge
                status={blind ? "sealed" : "info"}
                detail={blind ? "values hidden" : "QA preview"}
              />
            </div>

            <div className="filter-bar">
              <label className="min-w-56 flex-1 text-xs">
                <span className="text-[var(--text-muted)]">Search compound or cell line</span>
                <input
                  className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="RSL3, MDA-MB-231, Simvastatin…"
                />
              </label>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Prediction filters">
                {PREDICTION_FILTERS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`filter-chip ${filter === entry.id ? "is-active" : ""}`}
                    aria-pressed={filter === entry.id}
                    onClick={() => setFilter(entry.id)}
                  >
                    {entry.label} ({countPredictionRows(view.predictions, entry.id)})
                  </button>
                ))}
              </div>
              <p className="m-0 w-full text-xs text-[var(--text-muted)]">
                Showing {filteredPredictions.length} of {view.predictions.length} pairs.
              </p>
            </div>

            <div className="grid gap-1 md:grid-cols-3">
              <MetricExplainer term="AUC (CTRPv2)" short="lower = stronger potency">
                Area under the dose-response viability curve (unitless). Lower AUC = stronger
                cell killing, so <span className="mono">Rank #1</span> is the most potent. It is
                kept separate from <span className="mono">IC50 (µM)</span> because unitless AUC
                cannot be converted to molar concentration without the curve slope.
              </MetricExplainer>
              <MetricExplainer term="IC50 (µM)" short="lower = stronger potency">
                Concentration required to reduce cell viability by 50% in wet-lab MTT assays.
                Lower <span className="mono">IC50</span> = stronger potency.
              </MetricExplainer>
              <MetricExplainer term="QC status badges" short="censored / variance / rescue">
                <strong>Censored (&gt; max dose)</strong>: IC50 is above the highest tested dose.{" "}
                <strong>High variance</strong>: CV &gt; 20%. <strong>Rescue failed</strong>: DFO
                or NAC did not reverse the effect, so the mechanism is unconfirmed.
              </MetricExplainer>
            </div>

            <PotencyTable
              rows={aucRows}
              caption={blind ? "Sealed AUC predictions" : "Revealed AUC predictions (QA preview)"}
            />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title text-lg">IC50 (µM, wet-lab)</h2>
              <StatusBadge
                status={wetlab.counts.assays > 0 ? "info" : "pending"}
                detail={wetlab.counts.assays > 0 ? `${wetlab.counts.assays} assay(s)` : "no assay batches"}
              />
            </div>
            <PotencyTable
              rows={ic50Rows}
              caption={blind ? "Wet-lab IC50 validation" : "Wet-lab IC50 (QA preview)"}
            />
            {wetlab.counts.assays === 0 ? (
              <CalloutBanner tone="pending" title="Wet-lab result pending">
                No MTT summary rows are available. The two-file schema is ready in{" "}
                <span className="mono">data/wetlab/</span>.
              </CalloutBanner>
            ) : (
              <CalloutBanner
                tone={blind ? "sealed" : "info"}
                title={blind ? "Wet-lab values hidden" : "Wet-lab fixture loaded"}
              >
                {blind
                  ? "IC50, viability, CV, DRI, and SI values are hidden during BLIND_MODE=ON."
                  : "Numeric IC50, DRI, and SI values come from the test fixture in this isolated preview."}
              </CalloutBanner>
            )}
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-4">
            <WetlabPanel wetlab={wetlab} title="Wet-lab validation & revision trail" />
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-4">
            <h2 className="section-title text-lg">Range comparison</h2>
            <RangeComparisonPlot rows={plotRows} metric="AUC" />
          </section>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["SI", wetlab.si.length ? `${wetlab.si.length} pair(s)` : "Indeterminate until IC50 values exist"],
              ["Rescue control", wetlab.counts.rescue_failed ? `${wetlab.counts.rescue_failed} failed` : "Pending"],
              ["High variance", wetlab.counts.high_variance ? `${wetlab.counts.high_variance} flagged` : "No assay rows"],
              ["Revision notes", wetlab.counts.revisions ? `${wetlab.counts.revisions} note(s)` : "None"],
            ].map(([label, value]) => (
              <article key={label} className="border-t border-[var(--border-subtle)] pt-2">
                <p className="section-kicker">{label}</p>
                <p className="m-0 text-sm">{value}</p>
              </article>
            ))}
          </section>

          <p className="text-xs text-[var(--text-muted)]">
            {blind ? (
              <>
                Hidden cell literal: <span className="mono">{HIDDEN_CELL}</span>
              </>
            ) : (
              "Isolated QA preview only. The tracked repository remains BLIND_MODE=ON."
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
