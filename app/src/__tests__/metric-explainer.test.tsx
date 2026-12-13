import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricExplainer, MetricGuide } from "../components/MetricExplainer";
import { GLOSSARY } from "../glossary";

describe("MetricExplainer", () => {
  it("expands with the exact glossary text", () => {
    const { container } = render(<MetricExplainer term="AUC" short="lower = stronger" />);
    const details = container.querySelector("details");
    expect(details?.open).toBe(false);
    fireEvent.click(screen.getByText("AUC"));
    expect(details?.open).toBe(true);
    expect(screen.getByText(GLOSSARY.AUC)).toBeInTheDocument();
  });

  it("renders a metric guide with selected terms", () => {
    render(<MetricGuide terms={["AUC", "SI"]} />);
    expect(screen.getByText("Metric guide")).toBeInTheDocument();
    expect(screen.getByText("SI")).toBeInTheDocument();
    expect(screen.getByText(GLOSSARY.SI)).toBeInTheDocument();
  });
});
