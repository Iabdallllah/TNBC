import { hrefForPage } from "../navigation";
import { StatusBadge } from "./StatusBadge";

const SOURCES = [
  {
    name: "ChEMBL",
    description: "Bioactivity and compound–target evidence from curated assays.",
  },
  {
    name: "OpenTargets",
    description: "Target–disease associations and supporting evidence.",
  },
  {
    name: "L1000",
    description: "Transcriptomic signatures for compound-perturbed cell lines.",
  },
];

const PLANNED_COLUMNS = [
  "Intervention",
  "Off-target/Downstream protein",
  "Relation",
  "Associated disease",
  "ChEMBL / OpenTargets / L1000 evidence",
  "Conflict",
  "Source versions",
];

export function EmptyStateCard() {
  return (
    <section className="card card-pad" aria-labelledby="empty-extract-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="empty-extract-title" className="m-0 text-lg font-semibold">
          Awaiting curated evidence extract
        </h2>
        <StatusBadge status="awaiting-extract" />
      </div>
      <p className="m-0 mt-2 max-w-[var(--measure)] text-sm text-[var(--text-secondary)]">
        This table lists protein-level evidence linking the study compounds to off-target and
        downstream biology. It is filled only from a curated, versioned extract from ChEMBL,
        OpenTargets, or L1000. No row is ever estimated, inferred, or shown as a placeholder.
      </p>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {SOURCES.map((source) => (
          <article key={source.name} className="border-t border-[var(--border-subtle)] pt-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-semibold">{source.name}</h3>
              <StatusBadge status="awaiting-extract" />
            </div>
            <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">
              {source.description}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-4">
        <p className="section-kicker m-0">Planned columns</p>
        <div className="table-wrap mt-1">
          <table className="data-table">
            <caption className="sr-only">Planned Rest Proteins table columns</caption>
            <thead>
              <tr>
                {PLANNED_COLUMNS.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
          </table>
        </div>
      </div>

      <p className="m-0 mt-3 text-xs">
        <a href={hrefForPage("methods")}>How sources are curated → Methods &amp; provenance</a>
      </p>
    </section>
  );
}
