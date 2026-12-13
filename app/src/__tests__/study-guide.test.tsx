import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudyGuideBanner } from "../components/StudyGuideBanner";
import {
  STUDY_GUIDE_KEY,
  dismissStudyGuide,
  isStudyGuideDismissed,
  reopenStudyGuide,
} from "../studyGuide";

describe("StudyGuideBanner", () => {
  beforeEach(() => localStorage.clear());

  it("explains the three study steps and both availability columns", () => {
    render(<StudyGuideBanner open onDismiss={() => undefined} />);
    expect(screen.getByText(/Model Frozen & Committed/)).toBeInTheDocument();
    expect(screen.getByText(/Wet-Lab MTT Validation/)).toBeInTheDocument();
    expect(screen.getByText(/Cryptographic Reveal/)).toBeInTheDocument();
    expect(screen.getByText(/10\.5281\/zenodo\.25157327/)).toBeInTheDocument();
    expect(screen.getByText("Open right now")).toBeInTheDocument();
    expect(screen.getByText("Unlocks later")).toBeInTheDocument();
  });

  it("calls the dismiss handler", () => {
    const onDismiss = vi.fn();
    render(<StudyGuideBanner open onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss study guide" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("round-trips the dismissal flag in localStorage", () => {
    expect(isStudyGuideDismissed()).toBe(false);
    dismissStudyGuide();
    expect(localStorage.getItem(STUDY_GUIDE_KEY)).toBe("1");
    expect(isStudyGuideDismissed()).toBe(true);
    reopenStudyGuide();
    expect(isStudyGuideDismissed()).toBe(false);
  });
});
