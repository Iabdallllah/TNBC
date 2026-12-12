import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PotencyTable, type PotencyRow } from "../components/PotencyTable";

const rows: PotencyRow[] = [
  {
    id: "a",
    compound: "A",
    cellLine: "MDA-MB-231",
    protocol: "PROT-SINGLE",
    metric: "IC50",
    value: 10,
    uncertaintyLow: 8,
    uncertaintyHigh: 12,
    baseline: 20,
    isCensored: false,
    maxDose: 50,
  },
  {
    id: "b",
    compound: "B",
    cellLine: "MDA-MB-231",
    protocol: "PROT-SINGLE",
    metric: "IC50",
    value: 0.1,
    uncertaintyLow: 0.05,
    uncertaintyHigh: 0.2,
    baseline: 20,
    isCensored: false,
    maxDose: 50,
  },
  {
    id: "c",
    compound: "C",
    cellLine: "MDA-MB-231",
    protocol: "PROT-SINGLE",
    metric: "IC50",
    value: null,
    uncertaintyLow: null,
    uncertaintyHigh: null,
    baseline: 20,
    isCensored: true,
    maxDose: 50,
  },
  {
    id: "d",
    compound: "D",
    cellLine: "MDA-MB-231",
    protocol: "PROT-SINGLE",
    metric: "IC50",
    value: 1,
    uncertaintyLow: 0.8,
    uncertaintyHigh: 1.2,
    baseline: 20,
    isCensored: false,
    maxDose: 50,
    siDisplay: "SI ≥ 2.4",
    siKind: "lower_bound",
  },
];

describe("PotencyTable", () => {
  it("sorts ascending, ranks the lowest first, and pins censored rows to the bottom", () => {
    const { container } = render(<PotencyTable rows={rows} caption="IC50" />);
    const bodyRows = Array.from(container.querySelectorAll("tbody tr")).map(
      (row) => row.textContent ?? "",
    );
    expect(bodyRows[0]).toContain("0.1");
    expect(bodyRows[0]).toContain("Rank 1");
    expect(bodyRows[3]).toContain("Censored (unranked)");
  });

  it("renders SI inequalities without converting them to a point", () => {
    render(<PotencyTable rows={rows} caption="IC50" />);
    expect(screen.getAllByText("SI ≥ 2.4").length).toBeGreaterThan(0);
  });
});
