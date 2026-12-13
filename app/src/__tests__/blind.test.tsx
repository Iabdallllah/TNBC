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
    value: 987.654321,
    uncertaintyLow: 111.222333,
    uncertaintyHigh: 112.333444,
    baseline: 444.555666,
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
    localStorage.clear();
    const { container } = render(<PotencyTable rows={hiddenRows} caption="Sealed AUC" />);
    expect(container.querySelectorAll("[data-sealed]").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(HIDDEN_CELL)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Sealed/).length).toBeGreaterThanOrEqual(2);
    expect(container.innerHTML).not.toMatch(/\b\d+\.\d{3,}\b/);
    for (const canary of ["987.654321", "111.222333", "112.333444", "444.555666"]) {
      expect(container.textContent).not.toContain(canary);
    }
    expect(container.textContent).not.toContain("NaN");
    expect(container.textContent).not.toContain("undefined");
    expect(localStorage.length).toBe(0);
    expect(window.location.search).toBe("");
  });
});
