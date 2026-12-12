import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BADGE_CONFIG, StatusBadge, type BadgeStatus } from "../components/StatusBadge";

afterEach(cleanup);

describe("StatusBadge", () => {
  for (const status of Object.keys(BADGE_CONFIG) as BadgeStatus[]) {
    it(`${status} renders icon, text, and Okabe-Ito styling`, () => {
      const { container } = render(<StatusBadge status={status} />);
      expect(screen.getByText(BADGE_CONFIG[status].label)).toBeInTheDocument();
      expect(container.querySelector("svg")).toBeTruthy();
      const badge = container.querySelector(".badge") as HTMLElement;
      expect(badge.getAttribute("style")).toContain("var(--oi-");
      expect(badge.textContent).toContain(BADGE_CONFIG[status].label);
    });
  }
});
