import type { ModelEvaluation, MetricValues, ProvenanceData } from "../types";
import { formatNumber, shortHash, utcDisplay } from "../format";
import { CalloutBanner } from "../components/CalloutBanner";
import { StatusBadge } from "../components/StatusBadge";

const MODEL_LABELS: Record<string, string> = {
  catboost: "CatBoost (primary)",
  random_forest: "RandomForest",
  ridge: "RidgeCV",
  dummy_median: "Dummy (median)",
};

function MetricsTable({
  title,
  models,
}: {
  title: string;
  models: Record<string, MetricValues>;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Spearman ρ</th>
            <th scope="col">NDCG</th>
            <th scope="col">R²</th>
            <th scope="col">MAE</th>
          </tr>
        </thead>
        <tbody>
          {Object.keys(MODEL_LABELS).map((key) => {
            const values = models[key];
            if (!values) return null;
            return (
              <tr key={key}>
                <th scope="row">{MODEL_LABELS[key]}</th>
                <td className="numeric">{formatNumber(values.spearman)}</td>
                <td className="numeric">{formatNumber(values.ndcg)}</td>
                <td className="numeric">{formatNumber(values.r2)}</td>
                <td className="numeric">{formatNumber(values.mae)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MethodsProvenance({
  evaluation,
  provenance,
}: {
  evaluation: ModelEvaluation;
  provenance: ProvenanceData;
}) {
  const manifest = provenance.sealed_manifest;
  return (
    <div className="space-y-6">
      <section>
        <p className="section-kicker">Utility</p>
        <h1 className="m-0 text-2xl font-semibold">Methods &amp; Provenance</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Model card summary, fair baselines, commit-reveal protocol, and the public
          provenance record for this build.
        </p>
      </section>

      <CalloutBanner tone="info" title="AUC is native CTRPv2, IC50 is wet-lab">
        AUC is kept on CTRPv2&apos;s native continuous integration scale (≥ 0, lower =
        stronger). IC50 (µM) is a separate wet-lab verification metric. They are never
        merged into one score.
      </CalloutBanner>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="card card-pad">
          <h2 className="section-title text-lg">Pan-CTRPv2 evaluation</h2>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            {String(evaluation.dataset.n_rows)} rows · {String(evaluation.dataset.n_ctrpv2_groups)}{" "}
            ModelIDs · {String(evaluation.dataset.n_compounds)} compounds
          </p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
            GroupKFold by ModelID · conformal coverage{" "}
            {formatNumber(evaluation.pan_ctrpv2.conformal.empirical_coverage)} · permutation p ={" "}
            {formatNumber(evaluation.pan_ctrpv2.permutation.p_value)}
          </p>
        </article>
        <article className="card card-pad">
          <h2 className="section-title text-lg">Study-panel subset</h2>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            {evaluation.study_panel.n_rows ?? "TBD"} rows ·{" "}
            {(evaluation.study_panel.cell_line_ids ?? []).join(", ")}
          </p>
          <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
            Conformal coverage{" "}
            {formatNumber(evaluation.study_panel.conformal.empirical_coverage)} · permutation p ={" "}
            {formatNumber(evaluation.study_panel.permutation.p_value)}
          </p>
        </article>
      </section>

      <section className="space-y-3">
        <h2 className="section-title text-lg">Fair baselines</h2>
        <MetricsTable title="All CTRPv2 ModelIDs" models={evaluation.pan_ctrpv2.metrics} />
        <MetricsTable title="Study-panel subset" models={evaluation.study_panel.metrics} />
        <p className="m-0 text-xs text-[var(--text-muted)]">
          Lower AUC and lower IC50 are stronger. NDCG uses the non-negative shifted relevance:
          observed rows use <span className="mono">s_i - s_min + 1</span>; right-censored rows
          use <span className="mono">0</span>.
        </p>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Censoring, conformal, and OOD</h2>
        <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
          <li>
            Conformal alpha = {formatNumber(evaluation.pan_ctrpv2.conformal.alpha)}; half-width
            = {formatNumber(evaluation.pan_ctrpv2.conformal.half_width)} AUC units.
          </li>
          <li>
            OOD threshold = Tanimoto &lt; {formatNumber(evaluation.ood.threshold)}; flagged{" "}
            {evaluation.ood.flagged} of {evaluation.ood.total} study-panel rows.
          </li>
          <li>
            SI is rendered as <span className="mono">SI ≥ X</span>,{" "}
            <span className="mono">SI ≤ X</span>, or <span className="mono">SI Indeterminate</span>{" "}
            whenever an IC50 is right-censored.
          </li>
        </ul>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Commit-reveal protocol</h2>
        <ol className="m-0 list-decimal space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
          <li>Generate a 256-bit nonce and canonicalise predictions to 6 decimal places.</li>
          <li>
            Publish <span className="mono">predictions_sha256 = SHA-256(nonce || canonical_json)</span>{" "}
            and <span className="mono">weights_sha256</span> in the manifest.
          </li>
          <li>Tag and deposit the manifest before wet-lab results.</li>
          <li>After supervisor approval, reveal the payload and verify with constant-time comparison.</li>
          <li>Any mismatch blocks the page with <span className="mono">INTEGRITY MISMATCH</span>.</li>
        </ol>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Build provenance</h2>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="muted">Pipeline</dt>
            <dd className="mono m-0">{provenance.pipeline_version}</dd>
          </div>
          <div>
            <dt className="muted">BLIND_MODE</dt>
            <dd className="m-0">
              <StatusBadge status="sealed" detail={provenance.blind_mode} />
            </dd>
          </div>
          <div>
            <dt className="muted">Git commit / tag</dt>
            <dd className="mono m-0">
              {provenance.git_commit} / {provenance.git_tag}
            </dd>
          </div>
          <div>
            <dt className="muted">Build timestamp</dt>
            <dd className="mono m-0">{utcDisplay(__BUILD_TIMESTAMP_UTC__)}</dd>
          </div>
          <div>
            <dt className="muted">Input files</dt>
            <dd className="mono m-0">{provenance.input_files.length}</dd>
          </div>
          <div>
            <dt className="muted">Output records</dt>
            <dd className="mono m-0">{provenance.outputs.length}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="muted">Sealed commitment</dt>
            <dd className="mono m-0 break-all">
              {manifest
                ? `${manifest.prediction_count} predictions · ${shortHash(manifest.predictions_sha256)} · ${shortHash(manifest.weights_sha256)}`
                : "No sealed manifest"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Data sources and version history</h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          Per-source licence decisions are recorded in{" "}
          <a
            href="https://github.com/Iabdallllah/TNBC/blob/main/docs/DATA_SOURCES.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            docs/DATA_SOURCES.md
          </a>
          . Corrections and errata will appear here once a released version is corrected.
        </p>
      </section>
    </div>
  );
}
