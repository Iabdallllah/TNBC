import { describe, expect, it } from "vitest";
import { computeDri, computeSi } from "../sandbox";

describe("formula sandbox", () => {
  it("computes DRI with direction", () => {
    const result = computeDri(10, 5);
    expect(result.display).toBe("DRI 2 (sensitization)");
    expect(result.kind).toBe("point");
  });

  it("refuses a DRI point when censored", () => {
    expect(computeDri(10, 5, true, false).display).toBe("DRI Indeterminate");
  });

  it("computes a point SI", () => {
    expect(computeSi(10, 5).display).toBe("SI 2");
  });

  it("renders a control-censored SI as a lower bound", () => {
    expect(computeSi(null, 5, true, false, 20, null).display).toBe("SI ≥ 4");
  });

  it("renders a TNBC-censored SI as an upper bound", () => {
    expect(computeSi(10, null, false, true, null, 20).display).toBe("SI ≤ 0.5");
  });

  it("is indeterminate when both are censored", () => {
    expect(computeSi(null, null, true, true, 20, 20).display).toBe("SI Indeterminate");
  });

  it("is indeterminate when a lower bound does not reach 1", () => {
    expect(computeSi(null, 5, true, false, 2, null).display).toBe("SI Indeterminate");
  });
});
