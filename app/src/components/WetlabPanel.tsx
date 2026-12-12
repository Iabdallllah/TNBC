import type { WetlabAssay, WetlabValidation } from "../types";
import { HIDDEN_CELL } from "../blind";
import { formatNumber, utcDisplay } from "../format";
import { CalloutBanner } from "./CalloutBanner";
import { StatusBadge, type BadgeStatus } from "./StatusBadge";

function value(value: number | string | null | undefined): string {
  if (value == null) return "Not available";
  if (typeof value === "number") return formatNumber(value);
  return value;
}

function censoredValue(assay: WetlabAssay): string {
  if (!assay.is_censored) return value(assay.ic50_uM);
  const max =
    typeof assay.max_dose_uM === "number" ? formatNumber(assay.max_dose_uM) : HIDDEN_CELL;
  return `> ${max} (max dose)`;
}

function rescueBadge(status: string): BadgeStatus {
  if (status === "pass") return "pass";
  if (status === "fail") return "rescue-failed";
  return "pending";
}

function statusBadge(status: string): BadgeStatus {
  if (status === "valid") return "pass";
  if (status === "warnings") return "warning";
  if (status === "sealed") return "sealed";
  return "pending";
}

export function WetlabPanel({
  wetlab,
  title = "Wet-lab validation",
  compact = false,
}: {
  wetlab: WetlabValidation;
  title?: string;
  compact?: boolean;
}) {
  const counts = wetlab.counts;
  const hasAssays = wetlab.assays.length > 0;

  return (
    <section className="space-y-3" aria-labelledby="wetlab-panel-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="wetlab-panel-title" className="section-title text-lg">
            {title}
          </h2>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            Two-file MTT intake · assay_id immutable · append-only revisions
          </p>
        </div>
        <StatusBadge status={statusBadge(wetlab.status)} detail={wetlab.status} />
      </div>

      {!hasAssays ? (
        <CalloutBanner tone="pending" title="No wet-lab assay rows delivered">
          The CSV templates are ready. Numeric values appear only after the wet-lab team delivers
          validated batches.
        </CalloutBanner>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {[
          ["Assays", counts.assays],
          ["Pending", counts.pending_batches],
          ["High variance", counts.high_variance],
          ["Rescue failed", counts.rescue_failed],
          ["Revisions", counts.revisions],
          ["DRI pairs", counts.dri_pairs],
          ["SI pairs", counts.si_pairs],
        ].map(([label, count]) => (
          <div key={String(label)} className="border-t border-[var(--border-subtle)] pt-2">
            <p className="section-kicker m-0">{label}</p>
            <p className="mono m-0 text-lg font-semibold tabular">{count ?? 0}</p>
          </div>
        ))}
      </div>

      {!compact && hasAssays ? (
        <div className="table-wrap">
          <table className="data-table">
            <caption>
              Wet-lab assays. Hidden values are literal placeholders while BLIND_MODE=ON.
            </caption>
            <thead>
              <tr>
                <th scope="col">Assay</th>
                <th scope="col">Compound</th>
                <th scope="col">Cell line</th>
                <th scope="col">Protocol</th>
                <th scope="col">IC50</th>
                <th scope="col">CV</th>
                <th scope="col">Rescue</th>
                <th scope="col">Flags</th>
              </tr>
            </thead>
            <tbody>
              {wetlab.assays.map((assay) => (
                <tr key={assay.assay_id}>
                  <th scope="row" className="mono">
                    {assay.assay_id}
                  </th>
                  <td>{assay.compound_id}</td>
                  <td>{assay.cell_line_id}</td>
                  <td className="mono text-xs">{assay.protocol_id}</td>
                  <td className="numeric tabular">{censoredValue(assay)}</td>
                  <td className="numeric tabular">{value(assay.cv_pct)}</td>
                  <td>
                    <StatusBadge status={rescueBadge(assay.rescue_control_status)} />
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {assay.high_variance_warning ? (
                        <StatusBadge status="high-variance" />
                      ) : null}
                      {assay.is_pending ? <StatusBadge status="pending" /> : null}
                      {assay.is_censored ? <StatusBadge status="censored" /> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="border-t border-[var(--border-subtle)] pt-2">
          <h3 className="m-0 text-sm font-semibold">DRI / IC50 shift</h3>
          {wetlab.dri.length === 0 ? (
            <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
              No paired statin / single-agent assays.
            </p>
          ) : (
            <ul className="mt-2 space-y-2 p-0">
              {wetlab.dri.map((row) => (
                <li key={`${row.alone_assay_id}-${row.statin_assay_id}`} className="text-xs">
                  <span className="font-medium">
                    {row.compound_id} · {row.cell_line_id}
                  </span>
                  <span className="mono ml-2">{row.dri_display}</span>
                  <p className="m-0 text-[var(--text-muted)]">
                    IC50 shift: {value(row.ic50_shift_uM)} µM · fold {value(row.ic50_shift_fold)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-2">
          <h3 className="m-0 text-sm font-semibold">Selectivity index</h3>
          {wetlab.si.length === 0 ? (
            <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">
              No paired control / TNBC assays.
            </p>
          ) : (
            <ul className="mt-2 space-y-2 p-0">
              {wetlab.si.map((row) => (
                <li
                  key={`${row.control_assay_id}-${row.tnbc_assay_id}`}
                  className="text-xs"
                >
                  <span className="font-medium">
                    {row.control_cell_line_id} vs {row.tnbc_cell_line_id}
                  </span>
                  <span className="mono ml-2">{row.si_display}</span>
                  <p className="m-0 text-[var(--text-muted)]">
                    {row.compound_id} · {row.protocol_id}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <details className="row-details border-t border-[var(--border-subtle)] pt-2">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--oi-sky)]">
          RevisionNote trails ({Object.keys(wetlab.revisions_by_assay).length})
        </summary>
        <div className="accordion-body mt-2 space-y-2">
          {Object.entries(wetlab.revisions_by_assay).length === 0 ? (
            <p className="m-0 text-xs text-[var(--text-muted)]">No revision notes.</p>
          ) : (
            Object.entries(wetlab.revisions_by_assay)
              .sort(([left], [right]) => left.localeCompare(right))
              .map(([assayId, revisions]) => (
                <div key={assayId} className="border-l border-[var(--border-subtle)] pl-3">
                  <p className="m-0 mono text-xs font-semibold">{assayId}</p>
                  <ul className="m-0 mt-1 list-disc pl-4 text-xs">
                    {revisions.map((revision) => (
                      <li key={revision.revision_id}>
                        <span className="font-medium">{revision.field}</span>:{" "}
                        <span className="mono">{revision.old_value}</span> →{" "}
                        <span className="mono">{revision.new_value}</span> · {revision.reason} ·{" "}
                        {revision.author} · {utcDisplay(revision.timestamp_utc)} ·{" "}
                        <span className="mono">{revision.git_commit}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
          )}
        </div>
      </details>

      {wetlab.warnings.length ? (
        <details className="border-t border-[var(--border-subtle)] pt-2">
          <summary className="cursor-pointer text-sm font-semibold text-[var(--oi-sky)]">
            Soft warnings ({wetlab.warnings.length})
          </summary>
          <ul className="mt-2 list-disc pl-5 text-xs text-[var(--text-secondary)]">
            {wetlab.warnings.map((warning, index) => (
              <li key={`${warning.code}-${warning.assay_id}-${index}`}>
                <span className="mono">{warning.code}</span> · {warning.message}
                {warning.assay_id ? ` · ${warning.assay_id}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {wetlab.notes.length ? (
        <ul className="m-0 list-disc pl-5 text-xs text-[var(--text-muted)]">
          {wetlab.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
