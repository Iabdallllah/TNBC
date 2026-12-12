import type { PredictionsManifestView, ProvenanceData } from "../types";
import { HIDDEN_CELL } from "../blind";
import { CalloutBanner } from "../components/CalloutBanner";
import { PotencyTable, type PotencyRow } from "../components/PotencyTable";
import { RangeComparisonPlot } from "../components/RangeComparisonPlot";
import { SealedVault } from "../components/SealedVault";
import { StatusBadge } from "../components/StatusBadge";

export function SealedPredictions({
  view,
  provenance,
}: {
  view: PredictionsManifestView;
  provenance: ProvenanceData;
}) {
  const hiddenRows: PotencyRow[] = view.predictions.map((row) => ({
    id: `sealed-${row.row_index}`,
    compound: `Sealed prediction #${row.row_index}`,
    cellLine: "Hidden until reveal",
    metric: "AUC",
    value: null,
    uncertaintyLow: null,
    uncertaintyHigh: null,
    baseline: null,
    isCensored: false,
    maxDose: null,
    hidden: true,
    provenance: "Sealed payload; explicit values are not present in the public bundle.",
  }));

  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 1</p>
        <h1 className="m-0 text-2xl font-semibold">Sealed Predictions &amp; Validation</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Temporal separation, public commitments, and wet-lab comparison. Hidden values are
          literal placeholders, never masked numbers.
        </p>
      </section>

      <SealedVault
        manifest={view.manifest}
        predictionCount={view.sealed_prediction_count}
        sealTimestamp={view.seal_timestamp_utc}
      />

      <CalloutBanner tone="info" title="Integrity status">
        Manifest loaded from <span className="mono">public/sealed_manifest.json</span>. The
        commitment is verified only at reveal; no sealed value is present in this page or its
        network payload. Provenance commit:{" "}
        <span className="mono">{provenance.git_commit}</span>.
      </CalloutBanner>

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

      <section className="card card-pad">
        <h2 className="section-title text-lg">Range comparison</h2>
        <RangeComparisonPlot rows={[]} metric="AUC" />
      </section>

      <section className="grid gap-3 md:grid-cols-4">
        {[
          ["SI", "Indeterminate until IC50 values exist"],
          ["Rescue control", "Pending"],
          ["High variance", "No assay rows"],
          ["Revision notes", "None"],
        ].map(([label, value]) => (
          <article key={label} className="card card-pad">
            <p className="section-kicker">{label}</p>
            <p className="m-0 text-sm">{value}</p>
          </article>
        ))}
      </section>

      <p className="text-xs text-[var(--text-muted)]">
        Hidden cell literal: <span className="mono">{HIDDEN_CELL}</span>
      </p>
    </div>
  );
}
