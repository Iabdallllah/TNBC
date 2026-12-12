import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabs } from "../components/Tabs";

describe("Tabs", () => {
  it("marks the active tab and renders the sliding indicator", () => {
    render(<Tabs activeTab="statin" onNavigate={() => undefined} />);
    expect(
      screen.getByRole("link", { name: /Statin Pre-treatment/ }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("tab-indicator")).toBeInTheDocument();
  });
});
