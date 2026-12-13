import type { HiddenPredictionRow } from "./types";

export type PredictionFilter = "all" | "rsl3" | "statins" | "tnbc" | "controls";

export const PREDICTION_FILTERS: Array<{ id: PredictionFilter; label: string }> = [
  { id: "all", label: "All Pairs" },
  { id: "rsl3", label: "RSL3" },
  { id: "statins", label: "Statins" },
  { id: "tnbc", label: "TNBC Lines" },
  { id: "controls", label: "Controls" },
];

const TNBC_LINES = new Set(["MDA-MB-231", "BT-549", "MDA-MB-468", "Hs 578T"]);
const CONTROL_LINES = new Set(["MCF7", "MCF10A"]);
const STATINS = new Set(["Simvastatin", "Atorvastatin"]);

export function matchesFilter(row: HiddenPredictionRow, filter: PredictionFilter): boolean {
  if (filter === "all") return true;
  if (filter === "rsl3") return row.compound_name === "RSL3";
  if (filter === "statins") return STATINS.has(row.compound_name);
  if (filter === "tnbc") return TNBC_LINES.has(row.cell_line_name);
  return CONTROL_LINES.has(row.cell_line_name);
}

export function filterPredictionRows(
  rows: HiddenPredictionRow[],
  query: string,
  filter: PredictionFilter,
): HiddenPredictionRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (!matchesFilter(row, filter)) return false;
    if (!needle) return true;
    return `${row.compound_name} ${row.cell_line_name}`.toLowerCase().includes(needle);
  });
}

export function countPredictionRows(
  rows: HiddenPredictionRow[],
  filter: PredictionFilter,
): number {
  return rows.filter((row) => matchesFilter(row, filter)).length;
}
