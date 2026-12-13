import { cellLineProfile } from "./context";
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
const RESCUE_CONTROLS = new Set(["DFO", "NAC"]);

export function normalizeSearch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const CELL_ALIASES: Record<string, string[]> = {
  "MDA-MB-231": ["mda231", "mb231"],
  "MDA-MB-468": ["mda468", "mb468"],
  "BT-549": ["bt549"],
  "Hs 578T": ["hs578t", "578t"],
  MCF7: ["mcf7"],
  MCF10A: ["mcf10a"],
};

export function compoundRoleLabel(compound: string): string {
  if (["RSL3", "Erastin", "Sulfasalazine"].includes(compound)) return "Ferroptosis inducer";
  if (STATINS.has(compound)) return "Statin";
  if (RESCUE_CONTROLS.has(compound)) return "Rescue control";
  return "Study compound";
}

export function matchesFilter(row: HiddenPredictionRow, filter: PredictionFilter): boolean {
  if (filter === "all") return true;
  if (filter === "rsl3") return row.compound_name === "RSL3";
  if (filter === "statins") return STATINS.has(row.compound_name);
  if (filter === "tnbc") return TNBC_LINES.has(row.cell_line_name);
  return (
    CONTROL_LINES.has(row.cell_line_name) || RESCUE_CONTROLS.has(row.compound_name)
  );
}

export function filterPredictionRows(
  rows: HiddenPredictionRow[],
  query: string,
  filter: PredictionFilter,
): HiddenPredictionRow[] {
  const needle = normalizeSearch(query);
  return rows.filter((row) => {
    if (!matchesFilter(row, filter)) return false;
    if (!needle) return true;
    const haystack = normalizeSearch(
      [
        row.compound_name,
        compoundRoleLabel(row.compound_name),
        row.cell_line_name,
        cellLineProfile(row.cell_line_name).subtype,
        ...(CELL_ALIASES[row.cell_line_name] ?? []),
      ].join(" "),
    );
    return haystack.includes(needle);
  });
}

export function countPredictionRows(
  rows: HiddenPredictionRow[],
  filter: PredictionFilter,
): number {
  return rows.filter((row) => matchesFilter(row, filter)).length;
}
