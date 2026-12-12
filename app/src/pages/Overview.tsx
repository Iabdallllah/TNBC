import type { OverviewData, PredictionsManifestView, ProvenanceData } from "../types";
import { hrefForPage, hrefForTab } from "../navigation";
import { utcDisplay } from "../format";
import { CalloutBanner } from "../components/CalloutBanner";
import { StatusBadge } from "../components/StatusBadge";

export function Overview({
  overview,
  predictions,
  provenance,
  onNavigate,
}: {
  overview: OverviewData;
  predictions: PredictionsManifestView;
  provenance: ProvenanceData;
  onNavigate: (search: string) => void;
}) {
  const leakage = provenance.leakage_audit_status ?? "PENDING";
  return (
    <div className="space-y-6">
      <section>
        <p className="section-kicker">Research companion</p>
        <h1 className="m-0 text-3xl font-semibold tracking-tight">
          TNBC ferroptosis–statin study companion
        </h1>
        <p className="mt-2 max-w-3xl text-[var(--text-secondary)]">
          A read-only scientific companion for inspecting sealed predictions, statin
          pre-treatment protocols, rest-protein hypotheses, and wet-lab validation in one
          provenance-aware workspace.
        </p>
      </section>

      <CalloutBanner tone="warning" title="Research Use Only">
        {overview.disclaimer}
      </CalloutBanner>

      {overview.blind_mode === "ON" ? (
        <CalloutBanner tone="sealed" title="BLIND_MODE=ON">
          Prediction, uncertainty, and wet-lab result cells are hidden. Protocol metadata,
          Git provenance, and seal timestamps remain visible.
        </CalloutBanner>
      ) : null}

      <section className="grid gap-3 md:grid-cols-3" aria-label="Study summary">
        <article className="card card-pad">
          <p className="section-kicker">Sealed predictions</p>
          <p className="mono m-0 text-3xl font-semibold">{predictions.sealed_prediction_count}</p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
            {predictions.manifest ? "Manifest registered" : "No manifest yet"}
          </p>
        </article>
        <article className="card card-pad">
          <p className="section-kicker">Leakage audit</p>
          <div className="mt-1">
            <StatusBadge
              status={leakage === "PASS" ? "pass" : leakage === "FAIL" ? "fail" : "pending"}
            />
          </div>
          <p className="m-0 mt-2 text-xs text-[var(--text-muted)]">
            Adversarial public-tree audit status.
          </p>
        </article>
        <article className="card card-pad">
          <p className="section-kicker">Last seal event</p>
          <p className="mono m-0 text-sm">
            {predictions.seal_timestamp_utc
              ? utcDisplay(predictions.seal_timestamp_utc)
              : "TBD"}
          </p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
            {predictions.manifest?.model_version ?? "No sealed model version"}
          </p>
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="card card-pad">
          <h2 className="section-title text-lg">What this tool is</h2>
          <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
            <li>A read-only companion to the paper and its published data.</li>
            <li>A provenance view for sealed predictions and their timestamps.</li>
            <li>A hypothesis-generating view of rest-protein evidence.</li>
            <li>A protocol viewer for statin pre-treatment and rescue controls.</li>
          </ul>
        </article>
        <article className="card card-pad">
          <h2 className="section-title text-lg">What this tool is not</h2>
          <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
            <li>Not a clinical or diagnostic decision tool.</li>
            <li>Not a substitute for IC50, MTT, or SI measurements.</li>
            <li>Not an upload or data-editing platform.</li>
            <li>Not a validated mechanism predictor for any disease.</li>
          </ul>
        </article>
      </section>

      <section>
        <h2 className="section-title text-lg">Quick links</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="chip" onClick={() => onNavigate(hrefForTab("predictions"))}>
            Sealed Predictions
          </button>
          <button type="button" className="chip" onClick={() => onNavigate(hrefForTab("statin"))}>
            Statin Protocols
          </button>
          <button type="button" className="chip" onClick={() => onNavigate(hrefForTab("proteins"))}>
            Rest Proteins
          </button>
          <button type="button" className="chip" onClick={() => onNavigate(hrefForTab("explorer"))}>
            Live Explorer
          </button>
          <button type="button" className="chip" onClick={() => onNavigate(hrefForPage("reviewer"))}>
            Reviewer Guide
          </button>
          <button type="button" className="chip" onClick={() => onNavigate(hrefForPage("methods"))}>
            Methods &amp; Provenance
          </button>
        </div>
      </section>
    </div>
  );
}
