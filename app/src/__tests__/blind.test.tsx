import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HIDDEN_CELL } from "../blind";
import { PotencyTable, type PotencyRow } from "../components/PotencyTable";

const hiddenRows: PotencyRow[] = [
  {
    id: "sealed-1",
    compound: "Sealed prediction #1",
    cellLine: "Hidden until reveal",
    protocol: "PROT-SINGLE",
    metric: "AUC",
    value: null,
    uncertaintyLow: null,
    uncertaintyHigh: null,
    baseline: null,
    isCensored: false,
    maxDose: null,
    hidden: true,
  },
  {
    id: "sealed-2",
    compound: "Sealed prediction #2",
    cellLine: "Hidden until reveal",
    protocol: "PROT-SINGLE",
    metric: "AUC",
    value: null,
    uncertaintyLow: null,
    uncertaintyHigh: null,
    baseline: null,
    isCensored: false,
    maxDose: null,
    hidden: true,
  },
];

describe("blind rendering", () => {
  it("uses the literal hidden cell and emits no sealed decimals", () => {
    const { container } = render(<PotencyTable rows={hiddenRows} caption="Sealed AUC" />);
    expect(screen.getAllByText(HIDDEN_CELL).length).toBeGreaterThanOrEqual(2);
    expect(container.innerHTML).not.toMatch(/\b\d+\.\d{3,}\b/);
    expect(container.textContent).not.toContain("NaN");
    expect(container.textContent).not.toContain("undefined");
  });
});
