import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoleculePreview } from "../components/MoleculePreview";

describe("MoleculePreview", () => {
  it("renders a local SVG fallback for invalid SMILES", async () => {
    render(<MoleculePreview smiles="not-a-smiles" />);
    expect(
      await screen.findByText(/Structure renderer unavailable/),
    ).toBeInTheDocument();
  });

  it("renders a 2D preview region for valid SMILES", async () => {
    render(<MoleculePreview smiles="CCO" />);
    expect(await screen.findByRole("img", { name: /2D/ })).toBeInTheDocument();
  });
});
