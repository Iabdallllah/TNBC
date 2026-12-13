import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HIDDEN_CELL } from "../blind";
import { Header } from "../components/Header";
import type { OverviewData, ProvenanceData } from "../types";

const DISCLAIMER =
  "Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.";

const overview: OverviewData = {
  schema_version: "1.0",
  blind_mode: "ON",
  hidden_cell: HIDDEN_CELL,
  disclaimer: DISCLAIMER,
  study: { study_id: "TEST-STUDY", title: "Test", version: "v1.0-paper" },
  links: {
    repository: "https://github.com/Iabdallllah/TNBC",
    issues: "https://github.com/Iabdallllah/TNBC/issues",
    mirror: "https://iabdallllah.github.io/TNBC/",
  },
  counts: {},
  data_status: {},
  sealed: {
    prediction_count: 0,
    seal_timestamp_utc: null,
    commitment_present: false,
    predictions_sha256: null,
    weights_sha256: null,
  },
  potency_rule: {
    direction: "lower_is_stronger",
    rank_1: "lowest",
    censored_rows: "pinned_to_bottom",
  },
};

const provenance: ProvenanceData = {
  schema_version: "1.0",
  pipeline_version: "test",
  blind_mode: "ON",
  generated_at_utc: "TBD",
  git_commit: "abc1234",
  git_tag: "v1.0-paper",
  leakage_audit_status: "PASS",
  sealed_manifest: null,
  input_files: [],
  config_files: [],
  outputs: [],
  schemas: [],
};

describe("Header", () => {
  it("shows compact provenance chips and the mandatory disclaimer", () => {
    render(<Header overview={overview} provenance={provenance} />);
    expect(screen.getByText(/Leakage Audit: PASS/)).toBeInTheDocument();
    expect(screen.getByText(/BLIND_MODE: ON/)).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.getByTestId("git-provenance")).toHaveTextContent("v1.0-paper · abc1234");
    expect(screen.queryByText(/TBD/)).not.toBeInTheDocument();
    expect(screen.getByTestId("brand-mark")).toHaveAttribute("aria-hidden", "true");
  });

  it("reopens the study guide from the header pill", () => {
    const onOpenStudyGuide = vi.fn();
    render(
      <Header
        overview={overview}
        provenance={provenance}
        onOpenStudyGuide={onOpenStudyGuide}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Study Guide/ }));
    expect(onOpenStudyGuide).toHaveBeenCalledTimes(1);
  });
});
