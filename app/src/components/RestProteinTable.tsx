import { useMemo, useState } from "react";
import type { RestProteinConflict, RestProteinItem } from "../types";
import { downloadText, toCsv, toJson } from "../format";
import { StatusBadge } from "./StatusBadge";

function conflictKey(interventionId: string, proteinId: string): string {
  return `${interventionId}\u0000${proteinId}`;
}

export function RestProteinTable({
  items,
  conflicts,
  sources,
}: {
  items: RestProteinItem[];
  conflicts: RestProteinConflict[];
  sources: string[];
}) {
  const [query, setQuery] = useState("");
  const [selectedSources, setSelectedSources] = useState<string[]>(sources);
  const [relation, setRelation] = useState("");
  const [disease, setDisease] = useState("");

  const relations = useMemo(
    () => Array.from(new Set(items.map((item) => item.relation_type))).sort(),
    [items],
  );
  const diseases = useMemo(
    () =>
      Array.from(
        new Set(items.map((item) => item.disease_name).filter((value): value is string => Boolean(value))),
      ).sort(),
    [items],
  );
  const conflictMap = useMemo(
    () => new Map(conflicts.map((conflict) => [conflictKey(conflict.intervention_id, conflict.protein_id), conflict])),
    [conflicts],
  );

  const filtered = items.filter((item) => {
    const text = `${item.intervention_id} ${item.protein_id} ${item.protein_name} ${item.relation_type} ${item.disease_name ?? ""}`.toLowerCase();
    if (query && !text.includes(query.toLowerCase())) return false;
    if (!selectedSources.includes(item.source)) return false;
    if (relation && item.relation_type !== relation) return false;
    if (disease && item.disease_name !== disease) return false;
    return true;
  });

  const toggleSource = (source: string) => {
    setSelectedSources((current) =>
      current.includes(source) ? current.filter((entry) => entry !== source) : [...current, source],
    );
  };

  const evidence = (item: RestProteinItem, source: string) => {
    const match = items.find(
      (candidate) =>
        candidate.intervention_id === item.intervention_id &&
        candidate.protein_id === item.protein_id &&
        candidate.source === source,
    );
    if (!match) return <StatusBadge status="not-listed" />;
    const conflict = conflictMap.get(conflictKey(item.intervention_id, item.protein_id));
    if (conflict) return <StatusBadge status="contradicts" />;
    return <StatusBadge status="reported" />;
  };

  const exportRows = (format: "csv" | "json") => {
    const payload = filtered.map((item) => ({
      intervention_id: item.intervention_id,
      protein_id: item.protein_id,
      protein_name: item.protein_name,
      relation_type: item.relation_type,
      source: item.source,
      source_version: item.source_version,
      evidence_type: item.evidence_type,
      evidence_score: item.evidence_score,
      disease_id: item.disease_id,
      disease_name: item.disease_name,
      retrieved_at_utc: item.retrieved_at_utc,
      license_ref: item.license_ref,
      conflict: Boolean(conflictMap.get(conflictKey(item.intervention_id, item.protein_id))),
    }));
    if (format === "csv") {
      downloadText("rest-proteins.csv", toCsv(payload), "text/csv");
    } else {
      downloadText("rest-proteins.json", toJson(payload), "application/json");
    }
  };

  return (
    <section aria-labelledby="rest-proteins-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="rest-proteins-heading" className="section-title">
            Rest proteins &amp; repurposing evidence
          </h2>
          <p className="m-0 text-xs text-[var(--text-muted)]">
            Hypothesis-generating evidence only; not a validated mechanism or clinical recommendation.
          </p>
        </div>
        <div className="export-controls flex gap-2">
          <button type="button" className="chip" onClick={() => exportRows("csv")}>
            Export CSV
          </button>
          <button type="button" className="chip" onClick={() => exportRows("json")}>
            Export JSON
          </button>
        </div>
      </div>

      <div className="filters card card-pad mb-3">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-xs">
            <span className="muted block">Search</span>
            <input
              className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Protein, compound, disease…"
            />
          </label>
          <label className="text-xs">
            <span className="muted block">Relation</span>
            <select
              className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
              value={relation}
              onChange={(event) => setRelation(event.target.value)}
            >
              <option value="">All relations</option>
              {relations.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="muted block">Disease</span>
            <select
              className="mt-1 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5"
              value={disease}
              onChange={(event) => setDisease(event.target.value)}
            >
              <option value="">All diseases</option>
              {diseases.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="text-xs">
            <legend className="muted">Sources</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {sources.map((source) => (
                <label key={source} className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={selectedSources.includes(source)}
                    onChange={() => toggleSource(source)}
                  />
                  {source}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <div className="mb-2 flex flex-wrap gap-2 text-xs">
        {Array.from(new Set(items.map((item) => `${item.source} ${item.source_version}`)))
          .sort()
          .map((version) => (
            <span key={version} className="chip chip--mono">
              {version}
            </span>
          ))}
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <caption>
            Per-source evidence. Sources are shown side by side and never merged silently.
          </caption>
          <thead>
            <tr>
              <th scope="col">Intervention</th>
              <th scope="col">Protein</th>
              <th scope="col">Relation</th>
              <th scope="col">Disease</th>
              {sources.map((source) => (
                <th key={source} scope="col">
                  {source}
                </th>
              ))}
              <th scope="col">Conflict</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4 + sources.length + 1} className="text-[var(--text-muted)]">
                  No rest-protein evidence rows are available. The sources are listed as{" "}
                  <StatusBadge status="not-listed" /> until an audited extract is supplied.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const conflict = conflictMap.get(
                  conflictKey(item.intervention_id, item.protein_id),
                );
                return (
                  <tr key={`${item.intervention_id}-${item.protein_id}-${item.source}`}>
                    <td>{item.intervention_id}</td>
                    <td>
                      <span className="font-medium">{item.protein_name}</span>
                      <span className="mono ml-1 text-xs text-[var(--text-muted)]">
                        {item.protein_id}
                      </span>
                    </td>
                    <td>{item.relation_type}</td>
                    <td>{item.disease_name ?? "Not listed"}</td>
                    {sources.map((source) => (
                      <td key={source}>{evidence(item, source)}</td>
                    ))}
                    <td>
                      {conflict ? (
                        <StatusBadge status="contradicts" detail={conflict.reason} />
                      ) : (
                        <span className="muted text-xs">None</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
