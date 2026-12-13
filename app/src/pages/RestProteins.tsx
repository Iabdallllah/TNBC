import type { RestProteinsPayload } from "../types";
import { RestProteinTable } from "../components/RestProteinTable";
import { StatusBadge } from "../components/StatusBadge";

export function RestProteins({ payload }: { payload: RestProteinsPayload }) {
  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Tab 3</p>
        <h1 className="m-0 text-2xl font-semibold">Rest Proteins &amp; Repurposing</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Source-specific evidence across ChEMBL, Open Targets, and LINCS L1000. Rows are
          never merged silently; conflicts stay visible.
        </p>
      </section>

      {payload.status !== "received" ? (
        <article className="card card-pad" aria-labelledby="awaiting-extract-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="awaiting-extract-title" className="m-0 text-lg font-semibold">
              Awaiting Curated Bio-Database Extract
            </h2>
            <StatusBadge status="pending" detail="no audited rows" />
          </div>
          <p className="m-0 mt-2 text-sm text-[var(--text-secondary)]">
            No unverified rows are fabricated. When a licensed extract is available, each row
            is shown per source and conflicts remain explicit.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <h3 className="m-0 text-sm font-semibold">Supported sources</h3>
              <ul className="m-0 mt-1 list-disc pl-5 text-sm text-[var(--text-secondary)]">
                <li>ChEMBL</li>
                <li>Open Targets</li>
                <li>LINCS L1000</li>
              </ul>
            </div>
            <div>
              <h3 className="m-0 text-sm font-semibold">Expected columns</h3>
              <p className="mono m-0 mt-1 break-words text-xs text-[var(--text-secondary)]">
                intervention_id, protein_id, protein_name, relation_type, source,
                source_version, evidence_type, evidence_score, disease_id, disease_name,
                retrieved_at_utc, license_ref, source_record_url
              </p>
            </div>
          </div>
        </article>
      ) : null}

      <RestProteinTable
        items={payload.items}
        conflicts={payload.conflicts}
        sources={payload.sources}
      />
    </div>
  );
}
