import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatinTimeline } from "../components/StatinTimeline";

describe("interactive assay schematic", () => {
  it("reveals stage details on selection", () => {
    const { container } = render(<StatinTimeline />);
    const stages = container.querySelectorAll(".assay-stage");
    expect(stages).toHaveLength(3);
    fireEvent.click(stages[1]);
    expect(
      screen.getByRole("heading", { name: /Stage 2: Ferroptosis inducer/ }),
    ).toBeInTheDocument();
  });
});
