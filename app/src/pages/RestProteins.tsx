import type { RestProteinsPayload } from "../types";
import { EmptyStateCard } from "../components/EmptyStateCard";
import { RestProteinTable } from "../components/RestProteinTable";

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

      {payload.items.length === 0 ? (
        <EmptyStateCard />
      ) : (
        <RestProteinTable
          items={payload.items}
          conflicts={payload.conflicts}
          sources={payload.sources}
        />
      )}

      <p className="m-0 text-xs text-[var(--text-muted)]">
        Hypothesis-generating evidence only; not a validated mechanism or clinical
        recommendation.
      </p>
    </div>
  );
}
