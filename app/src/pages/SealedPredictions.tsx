import type { PredictionsManifestView, ProvenanceData, WetlabValidation } from "../types";
import { HIDDEN_CELL } from "../blind";
import { CalloutBanner } from "../components/CalloutBanner";
import { CommitRevealDiagram } from "../components/CommitRevealDiagram";
import { PotencyTable, type PotencyRow } from "../components/PotencyTable";
import { RangeComparisonPlot } from "../components/RangeComparisonPlot";
import { SealedVault } from "../components/SealedVault";
import { StatusBadge } from "../components/StatusBadge";
import { WetlabPanel } from "../components/WetlabPanel";

export function SealedPredictions({
  view,
  provenance,
  wetlab,
}: {
  view: PredictionsManifestView;
  provenance: ProvenanceData;
  wetlab: WetlabValidation;
}) {
  const hiddenRows: PotencyRow[] = view.predictions.map((row) => ({
    id: `sealed-${row.row_index}`,
    compound: row.compound_name,
    cellLine: row.cell_line_name,
    protocol: row.protocol_id,
    metric: row.metric,
    value: null,
    uncertaintyLow: null,
    uncertaintyHigh: null,
    baseline: null,
    isCensored: false,
    maxDose: null,
    hidden: true,
    provenance: `Split: ${row.split_status}. Sealed values are absent from the public bundle.`,
  }));

  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 1</p>
        <h1 className="m-0 text-2xl font-semibold">Sealed Predictions &amp; Validation</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Public protocol metadata with sealed values. Every prediction, uncertainty, baseline,
          and wet-lab result is a literal placeholder.
        </p>
      </section>

      <div className="workbench-grid">
        <aside className="workbench-rail space-y-3" aria-label="Sealed prediction provenance">
          <SealedVault
            manifest={view.manifest}
            predictionCount={view.sealed_prediction_count}
            sealTimestamp={view.seal_timestamp_utc}
          />
          <CommitRevealDiagram />
          <CalloutBanner tone="info" title="Integrity status">
            Manifest loaded from <span className="mono">public/sealed_manifest.json</span>. The
            commitment is verified only at reveal. Provenance commit:{" "}
            <span className="mono">{provenance.git_commit}</span>.
          </CalloutBanner>
        </aside>

        <div className="workbench-main min-w-0 space-y-5">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title text-lg">AUC (CTRPv2 native scale)</h2>
              <StatusBadge status="sealed" detail="values hidden" />
            </div>
            <PotencyTable rows={hiddenRows} caption="Sealed AUC predictions" />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title text-lg">IC50 (µM, wet-lab)</h2>
              <StatusBadge status="pending" detail="no assay batches" />
            </div>
            <PotencyTable rows={[]} caption="Wet-lab IC50 validation" />
            <CalloutBanner tone="pending" title="Wet-lab result pending">
              No MTT summary rows are available. The two-file schema is ready in{" "}
              <span className="mono">data/wetlab/</span>.
            </CalloutBanner>
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-4">
            <WetlabPanel wetlab={wetlab} title="Wet-lab validation & revision trail" />
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-4">
            <h2 className="section-title text-lg">Range comparison</h2>
            <RangeComparisonPlot rows={[]} metric="AUC" />
          </section>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["SI", "Indeterminate until IC50 values exist"],
              ["Rescue control", "Pending"],
              ["High variance", "No assay rows"],
              ["Revision notes", "None"],
            ].map(([label, value]) => (
              <article key={label} className="border-t border-[var(--border-subtle)] pt-2">
                <p className="section-kicker">{label}</p>
                <p className="m-0 text-sm">{value}</p>
              </article>
            ))}
          </section>

          <p className="text-xs text-[var(--text-muted)]">
            Hidden cell literal: <span className="mono">{HIDDEN_CELL}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
