import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyStateCard } from "../components/EmptyStateCard";

describe("EmptyStateCard", () => {
  it("explains the pending extract and renders zero data rows", () => {
    const { container } = render(<EmptyStateCard />);
    expect(screen.getByText("Awaiting curated evidence extract")).toBeInTheDocument();
    expect(screen.getByText("ChEMBL")).toBeInTheDocument();
    expect(screen.getByText("OpenTargets")).toBeInTheDocument();
    expect(screen.getByText("L1000")).toBeInTheDocument();
    expect(screen.getByText("Planned columns")).toBeInTheDocument();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
  });
});
