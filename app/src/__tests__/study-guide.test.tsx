import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudyGuideBanner } from "../components/StudyGuideBanner";
import {
  dismissStudyGuide,
  isStudyGuideDismissed,
  reopenStudyGuide,
  studyGuideKey,
} from "../studyGuide";

describe("StudyGuideBanner", () => {
  beforeEach(() => localStorage.clear());

  it("explains the three study steps and both availability columns", () => {
    render(<StudyGuideBanner open onDismiss={() => undefined} />);
    expect(screen.getByText(/Model Frozen & Sealed on Zenodo/)).toBeInTheDocument();
    expect(screen.getByText(/Wet-Lab MTT Validation/)).toBeInTheDocument();
    expect(screen.getByText(/Cryptographic Reveal/)).toBeInTheDocument();
    expect(screen.getByText(/10\.5281\/zenodo\.25157327/)).toBeInTheDocument();
    expect(screen.getByText("What's open now")).toBeInTheDocument();
    expect(
      screen.getByText("What unlocks after MTT validation and reveal"),
    ).toBeInTheDocument();
  });

  it("calls the dismiss handler", () => {
    const onDismiss = vi.fn();
    render(<StudyGuideBanner open onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Study Guide" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("round-trips the dismissal flag per blind state", () => {
    expect(isStudyGuideDismissed("ON")).toBe(false);
    dismissStudyGuide("ON");
    expect(localStorage.getItem(studyGuideKey("ON"))).toBe("1");
    expect(isStudyGuideDismissed("ON")).toBe(true);
    expect(isStudyGuideDismissed("OFF")).toBe(false);
    reopenStudyGuide("ON");
    expect(isStudyGuideDismissed("ON")).toBe(false);
  });

  it("does not throw when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(isStudyGuideDismissed("ON", blocked)).toBe(false);
    expect(() => dismissStudyGuide("ON", blocked)).not.toThrow();
    expect(() => reopenStudyGuide("ON", blocked)).not.toThrow();
  });
});
