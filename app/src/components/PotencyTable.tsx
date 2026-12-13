import { useState } from "react";
import { HIDDEN_CELL, siTone } from "../blind";
import { downloadText, formatNumber, toCsv, toJson } from "../format";
import { RolePill, SubtypePill } from "./Pills";
import { SealedBadge } from "./SealedBadge";
import { StatusBadge } from "./StatusBadge";

export interface PotencyRow {
  id: string;
  compound: string;
  cellLine: string;
  protocol: string;
  metric: "AUC" | "IC50";
  value: number | null;
  uncertaintyLow: number | null;
  uncertaintyHigh: number | null;
  baseline: number | null;
  isCensored: boolean;
  maxDose: number | null;
  siDisplay?: string | null;
  siKind?: "point" | "lower_bound" | "upper_bound" | "indeterminate" | null;
  wetLabResult?: string | null;
  hidden?: boolean;
  roleLabel?: string;
  subtypeLabel?: string;
  provenance?: string;
  revisionNotes?: string[];
}



export function sortPotencyRows(rows: PotencyRow[]): PotencyRow[] {
  const allHidden = rows.every((row) => row.hidden);
  if (allHidden) return rows;
  return [...rows].sort((left, right) => {
    if (left.hidden !== right.hidden) return left.hidden ? 1 : -1;
    if (left.isCensored !== right.isCensored) return left.isCensored ? 1 : -1;
    if (left.isCensored) return left.id.localeCompare(right.id);
    const leftValue = left.value ?? Number.POSITIVE_INFINITY;
    const rightValue = right.value ?? Number.POSITIVE_INFINITY;
    return leftValue - rightValue || left.id.localeCompare(right.id);
  });
}

export function rankLabels(rows: PotencyRow[]): Record<string, string> {
  const sorted = sortPotencyRows(rows);
  const labels: Record<string, string> = {};
  let rank = 1;
  for (const row of sorted) {
    if (row.hidden) {
      labels[row.id] = "Hidden";
    } else if (row.isCensored) {
      labels[row.id] = "Censored (unranked)";
    } else {
      labels[row.id] = `Rank ${rank}`;
      rank += 1;
    }
  }
  return labels;
}

export function potencyValue(row: PotencyRow): string {
  if (row.hidden) return HIDDEN_CELL;
  if (row.isCensored) {
    return row.maxDose == null
      ? "> Max Dose"
      : `> ${formatNumber(row.maxDose)} (max dose)`;
  }
  return formatNumber(row.value);
}

export function uncertaintyValue(row: PotencyRow): string {
  if (row.hidden) return HIDDEN_CELL;
  if (row.uncertaintyLow == null || row.uncertaintyHigh == null) return "Not available";
  return `[${formatNumber(row.uncertaintyLow)}, ${formatNumber(row.uncertaintyHigh)}]`;
}

export function siValue(row: PotencyRow): string {
  if (row.siDisplay) return row.siDisplay;
  if (row.siKind === "indeterminate") return "SI Indeterminate";
  return "Not available";
}

export function rowsForExport(rows: PotencyRow[]): Array<Record<string, unknown>> {
  return sortPotencyRows(rows).map((row) => ({
    id: row.id,
    compound: row.compound,
    cell_line: row.cellLine,
    protocol: row.protocol,
    metric: row.metric,
    value: potencyValue(row),
    uncertainty: uncertaintyValue(row),
    baseline: row.hidden ? HIDDEN_CELL : formatNumber(row.baseline),
    censored: row.isCensored,
    max_dose_uM: row.maxDose,
    selectivity_index: siValue(row),
    wetlab_result: row.hidden ? HIDDEN_CELL : (row.wetLabResult ?? "Pending"),
  }));
}

export function PotencyTable({
  rows,
  caption,
  onExport,
  emptyMessage = "No rows available.",
}: {
  rows: PotencyRow[];
  caption: string;
  onExport?: (format: "csv" | "json") => void;
  emptyMessage?: string;
}) {
  const [showFullTable, setShowFullTable] = useState(false);
  const sorted = sortPotencyRows(rows);
  const ranks = rankLabels(rows);
  const allHidden = rows.every((row) => row.hidden);

  const handleExport = (format: "csv" | "json") => {
    if (onExport) {
      onExport(format);
      return;
    }
    const payload = rowsForExport(rows);
    if (format === "csv") {
      downloadText("potency-table.csv", toCsv(payload), "text/csv");
    } else {
      downloadText("potency-table.json", toJson(payload), "application/json");
    }
  };

  return (
    <section aria-labelledby="potency-heading">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id="potency-heading" className="m-0 text-base font-semibold">
            {caption}
          </h3>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            Potency direction: lower is stronger. Rank #1 = lowest value.
            {allHidden ? " Sorting is disabled while values are hidden." : ""}
          </p>
        </div>
        <div className="export-controls flex gap-2">
          <button
            type="button"
            className="chip"
            onClick={() => handleExport("csv")}
            disabled={allHidden}
            title={allHidden ? "Sealed values are not exportable" : undefined}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => handleExport("json")}
            disabled={allHidden}
            title={allHidden ? "Sealed values are not exportable" : undefined}
          >
            Export JSON
          </button>
        </div>
      </div>

      <div
        className={`table-wrap ${showFullTable ? "block" : "hidden"} sm:block`}
        role="region"
        aria-label={`${caption} table, scrollable`}
        tabIndex={0}
      >
        <table className="data-table">
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Compound</th>
              <th scope="col">Cell line</th>
              <th scope="col">Protocol</th>
              <th scope="col">Metric</th>
              <th scope="col">Value</th>
              <th scope="col">Uncertainty</th>
              <th scope="col">Baseline</th>
              <th scope="col">SI</th>
              <th scope="col">Wet-lab</th>
              <th scope="col">Details</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-[var(--text-muted)]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sorted.map((row, index) => (
                <tr
                  key={row.id}
                  className={`row-reveal ${row.isCensored ? "censored" : ""}`}
                  style={{ animationDelay: `${Math.min(index * 12, 240)}ms` }}
                >
                  <td className="numeric tabular">
                    {row.hidden ? <SealedBadge /> : ranks[row.id]}
                  </td>
                  <td>
                    <div>{row.compound}</div>
                    {row.roleLabel ? (
                      <div className="mt-1">
                        <RolePill role={row.roleLabel} />
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div>{row.cellLine}</div>
                    {row.subtypeLabel ? (
                      <div className="mt-1">
                        <SubtypePill subtype={row.subtypeLabel} />
                      </div>
                    ) : null}
                  </td>
                  <td className="mono text-xs">{row.protocol}</td>
                  <td>{row.metric}</td>
                  <td className="numeric tabular">
                    {row.hidden ? <SealedBadge variant="full" /> : potencyValue(row)}
                    {row.isCensored ? (
                      <span className="ml-2 inline-block">
                        <StatusBadge status="censored" />
                      </span>
                    ) : null}
                  </td>
                  <td className="numeric tabular">
                    {row.hidden ? <SealedBadge /> : uncertaintyValue(row)}
                  </td>
                  <td className="numeric tabular">
                    {row.hidden ? <SealedBadge /> : formatNumber(row.baseline)}
                  </td>
                  <td className={`numeric tabular ${siTone(row.siKind)}`}>
                    {row.hidden ? <SealedBadge /> : siValue(row)}
                  </td>
                  <td>
                    {row.hidden ? (
                      <SealedBadge />
                    ) : (
                      row.wetLabResult ?? <StatusBadge status="pending" />
                    )}
                  </td>
                  <td>
                    <details className="row-details">
                      <summary className="cursor-pointer text-xs text-[var(--oi-sky)]">
                        Expand
                      </summary>
                      <div className="accordion-body mt-2 max-w-xs text-xs text-[var(--text-secondary)]">
                        <p className="m-0">{row.provenance ?? "No provenance note."}</p>
                        {row.revisionNotes?.length ? (
                          <ul className="mt-1 list-disc pl-4">
                            {row.revisionNotes.map((note) => (
                              <li key={note}>{note}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </details>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 space-y-2 sm:hidden">
        {sorted.map((row) => (
          <article key={row.id} className="card card-pad">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="m-0 font-semibold">{row.compound}</p>
                <p className="m-0 text-xs text-[var(--text-muted)]">
                  {row.cellLine} · {row.protocol} · {row.metric}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {row.roleLabel ? <RolePill role={row.roleLabel} /> : null}
                  {row.subtypeLabel ? <SubtypePill subtype={row.subtypeLabel} /> : null}
                </div>
              </div>
              <span className="mono text-xs text-[var(--text-muted)]">{ranks[row.id]}</span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <dt className="muted">Value</dt>
              <dd className="m-0 numeric">
                {row.hidden ? <SealedBadge /> : potencyValue(row)}
              </dd>
              <dt className="muted">Uncertainty</dt>
              <dd className="m-0 numeric">
                {row.hidden ? <SealedBadge /> : uncertaintyValue(row)}
              </dd>
              <dt className="muted">SI</dt>
              <dd className={`m-0 numeric ${siTone(row.siKind)}`}>
                {row.hidden ? <SealedBadge /> : siValue(row)}
              </dd>
              <dt className="muted">Wet-lab</dt>
              <dd className="m-0">
                {row.hidden ? <SealedBadge /> : row.wetLabResult ?? "Pending"}
              </dd>
            </dl>
          </article>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => setShowFullTable((current) => !current)}
          aria-expanded={showFullTable}
        >
          {showFullTable ? "Hide full table" : "View full table"}
        </button>
      </div>
    </section>
  );
}
