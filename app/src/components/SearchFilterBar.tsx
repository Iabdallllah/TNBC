import type { HiddenPredictionRow } from "../types";
import {
  PREDICTION_FILTERS,
  countPredictionRows,
  type PredictionFilter,
} from "../predictionFilters";
import { Icon } from "./Icons";

export function SearchFilterBar({
  rows,
  query,
  onQueryChange,
  filter,
  onFilterChange,
  onReset,
  resultCount,
}: {
  rows: HiddenPredictionRow[];
  query: string;
  onQueryChange: (value: string) => void;
  filter: PredictionFilter;
  onFilterChange: (value: PredictionFilter) => void;
  onReset: () => void;
  resultCount: number;
}) {
  const active = query.trim().length > 0 || filter !== "all";
  return (
    <div className="filter-bar" role="search" aria-label="Prediction search and filters">
      <label className="min-w-56 flex-1 text-xs">
        <span className="text-[var(--text-muted)]">Search compound or cell line</span>
        <span className="relative mt-1 block">
          <input
            type="search"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 pr-8"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onQueryChange("");
            }}
            placeholder="e.g. RSL3, simvastatin, MDA-MB-231"
          />
          {query ? (
            <button
              type="button"
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
            >
              <Icon name="x" />
            </button>
          ) : null}
        </span>
      </label>

      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Quick filters">
        {PREDICTION_FILTERS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="radio"
            aria-checked={filter === entry.id}
            className={`filter-chip ${filter === entry.id ? "is-active" : ""}`}
            onClick={() => onFilterChange(entry.id)}
          >
            {filter === entry.id ? <Icon name="check" /> : null} {entry.label} (
            {countPredictionRows(rows, entry.id)})
          </button>
        ))}
      </div>

      <p className="m-0 w-full text-xs text-[var(--text-muted)]" aria-live="polite">
        Showing {resultCount} of {rows.length} pairs.
      </p>

      {active ? (
        <button type="button" className="chip" onClick={onReset}>
          Reset
        </button>
      ) : null}
    </div>
  );
}
