import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveExplorer, validateSmilesInput } from "../components/LiveExplorer";

describe("LiveExplorer", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("validates SMILES locally", () => {
    expect(validateSmilesInput("")).toMatch(/Enter/);
    expect(validateSmilesInput("CCO")).toBeNull();
    expect(validateSmilesInput("C C")).toMatch(/whitespace/);
    expect(validateSmilesInput("C".repeat(501))).toMatch(/500/);
  });

  it("is locked and makes zero network requests during blind mode", () => {
    render(<LiveExplorer blindMode />);
    expect(screen.getByText(/Live Explorer is locked/)).toBeInTheDocument();
    expect(screen.getByLabelText("SMILES")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Run inference" })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
