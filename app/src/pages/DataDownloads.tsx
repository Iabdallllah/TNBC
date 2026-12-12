import type { OverviewData } from "../types";
import { CalloutBanner } from "../components/CalloutBanner";
import { Icon } from "../components/Icons";
import { StatusBadge } from "../components/StatusBadge";

interface DownloadItem {
  id: string;
  label: string;
  format: string;
  path: string;
  available: boolean;
  note: string;
}

const DOWNLOADS: DownloadItem[] = [
  {
    id: "study-metadata",
    label: "Study metadata",
    format: "JSON",
    path: "data/public/study_metadata.json",
    available: true,
    note: "Study identity, links, disclaimer, and version.",
  },
  {
    id: "cell-lines",
    label: "Cell-line registry",
    format: "JSON",
    path: "data/public/cell_lines.json",
    available: true,
    note: "DepMap ModelID, Omics profile IDs, and expression snapshot hashes.",
  },
  {
    id: "compounds",
    label: "Compound registry",
    format: "JSON",
    path: "data/public/compounds.json",
    available: true,
    note: "Study interventions and resolved CTRPv2 metadata.",
  },
  {
    id: "protocols",
    label: "Protocol registry",
    format: "JSON",
    path: "data/public/protocols.json",
    available: true,
    note: "Single-agent, combination, statin sequential, and rescue protocols.",
  },
  {
    id: "ctrp-auc",
    label: "CTRPv2 median AUC",
    format: "JSON",
    path: "data/public/ctrpv2_auc_median.json",
    available: true,
    note: "Native-scale AUC aggregates; no IC50.",
  },
  {
    id: "model-evaluation",
    label: "Model evaluation",
    format: "JSON",
    path: "data/public/model_evaluation.json",
    available: true,
    note: "Aggregate pan-CTRPv2 and study-panel metrics only.",
  },
  {
    id: "sealed-manifest",
    label: "Sealed manifest",
    format: "JSON",
    path: "data/public/sealed_manifest.json",
    available: true,
    note: "Public commitments and timestamps; no nonce or prediction values.",
  },
  {
    id: "rest-proteins",
    label: "Rest-protein evidence",
    format: "Parquet",
    path: "data/public/rest_proteins.parquet",
    available: true,
    note: "Schema-valid per-source evidence; currently empty until audited extracts arrive.",
  },
  {
    id: "sealed-predictions",
    label: "Explicit sealed predictions",
    format: "JSON",
    path: "data/unblinded/predictions.json",
    available: false,
    note: "Restricted until the approved unblinding workflow.",
  },
  {
    id: "model-weights",
    label: "Model weights",
    format: "CBM / joblib",
    path: "private_sealed/",
    available: false,
    note: "Private custody only; never in a public download.",
  },
];

export function DataDownloads({ overview }: { overview: OverviewData }) {
  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Utility</p>
        <h1 className="m-0 text-2xl font-semibold">Data &amp; Downloads</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Public metadata and aggregate tables, with explicit blind-mode restrictions.
        </p>
      </section>

      {overview.blind_mode === "ON" ? (
        <CalloutBanner tone="sealed" title="BLIND_MODE=ON download restriction">
          Sealed predictions, uncertainty values, wet-lab results, nonces, and model weights are
          not downloadable. Public files contain metadata, aggregates, and commitments only.
        </CalloutBanner>
      ) : (
        <CalloutBanner tone="warning" title="Isolated QA preview">
          Values are revealed only in the local /tmp preview. The tracked repository remains
          BLIND_MODE=ON; sealed downloads are still restricted.
        </CalloutBanner>
      )}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {DOWNLOADS.map((item) => (
          <article key={item.id} className="card card-pad flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="m-0 text-sm font-semibold">{item.label}</h2>
                <span className="chip chip--mono">{item.format}</span>
              </div>
              <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">{item.note}</p>
              <p className="mono m-0 mt-2 break-all text-[11px] text-[var(--text-secondary)]">
                {item.path}
              </p>
            </div>
            {item.available ? (
              <a
                className="chip w-fit"
                href={`https://github.com/Iabdallllah/TNBC/blob/main/${item.path}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="download" />
                Open in repository
              </a>
            ) : (
              <span className="chip w-fit text-[var(--text-muted)]">
                <Icon name="lock" />
                Restricted
              </span>
            )}
          </article>
        ))}
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Archive and citation</h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          Zenodo pre-unblinding and final DOI links will be added at release. Until then, cite
          the paper and the repository. Curated data is intended for CC-BY-4.0 reuse; code is
          MIT-licensed.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge status="pending" detail="Zenodo DOI" />
          <a
            className="chip"
            href={overview.links.repository}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="external" />
            GitHub repository
          </a>
          <a
            className="chip"
            href={overview.links.mirror}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="external" />
            Static mirror
          </a>
        </div>
      </section>
    </div>
  );
}
