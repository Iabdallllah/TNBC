import { describe, expect, it } from "vitest";
import {
  countPredictionRows,
  filterPredictionRows,
} from "../predictionFilters";
import type { HiddenPredictionRow } from "../types";

const HIDDEN = "[HIDDEN — BLIND_MODE=ON]";

function row(index: number, compound: string, cell: string): HiddenPredictionRow {
  return {
    row_index: index,
    compound_name: compound,
    cell_line_name: cell,
    protocol_id: "PROT-SINGLE",
    metric: "AUC",
    split_status: "prospective",
    prediction_value: HIDDEN,
    uncertainty_low: HIDDEN,
    uncertainty_high: HIDDEN,
    baseline_value: HIDDEN,
    wetlab_result: HIDDEN,
  };
}

const ROWS = [
  row(1, "RSL3", "MDA-MB-231"),
  row(2, "RSL3", "MCF7"),
  row(3, "Simvastatin", "BT-549"),
  row(4, "Erastin", "MCF10A"),
];

describe("prediction filters", () => {
  it("counts each quick filter", () => {
    expect(countPredictionRows(ROWS, "all")).toBe(4);
    expect(countPredictionRows(ROWS, "rsl3")).toBe(2);
    expect(countPredictionRows(ROWS, "statins")).toBe(1);
    expect(countPredictionRows(ROWS, "tnbc")).toBe(2);
    expect(countPredictionRows(ROWS, "controls")).toBe(2);
  });

  it("never indexes sealed fields", () => {
    const canary = {
      ...ROWS[0],
      prediction_value: "987.654321",
      uncertainty_low: "111.222333",
      baseline_value: "444.555666",
    };
    expect(filterPredictionRows([canary], "987654321", "all")).toHaveLength(0);
    expect(filterPredictionRows([canary], "111222333", "all")).toHaveLength(0);
  });

  it("filters by chip and instant search", () => {
    expect(filterPredictionRows(ROWS, "", "tnbc").map((entry) => entry.row_index)).toEqual([
      1, 3,
    ]);
    expect(
      filterPredictionRows(ROWS, "mcf7", "all").map((entry) => entry.row_index),
    ).toEqual([2]);
    expect(
      filterPredictionRows(ROWS, "mda231", "all").map((entry) => entry.row_index),
    ).toEqual([1]);
    expect(filterPredictionRows(ROWS, "rsl3", "rsl3")).toHaveLength(2);
    expect(filterPredictionRows(ROWS, "no-match", "all")).toHaveLength(0);
  });
});
