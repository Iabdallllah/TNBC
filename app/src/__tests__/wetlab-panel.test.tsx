import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HIDDEN_CELL } from "../blind";
import { WetlabPanel } from "../components/WetlabPanel";
import type { WetlabValidation } from "../types";

const BASE: WetlabValidation = {
  schema_version: "1.0",
  blind_mode: "ON",
  hidden_cell: HIDDEN_CELL,
  status: "sealed",
  counts: {
    assays: 1,
    pending_batches: 0,
    high_variance: 1,
    rescue_failed: 0,
    revisions: 1,
    dri_pairs: 1,
    si_pairs: 1,
  },
  assays: [
    {
      assay_id: "EXP-001",
      compound_id: "RSL3",
      cell_line_id: "MDA-MB-231",
      protocol_id: "PROT-SINGLE",
      ic50_uM: HIDDEN_CELL,
      max_dose_uM: HIDDEN_CELL,
      is_censored: false,
      censoring_direction: null,
      n_replicates: 3,
      viability_mean: HIDDEN_CELL,
      viability_sd: HIDDEN_CELL,
      rescue_control_status: "pass",
      assay_date: "2026-12-01",
      cv_pct: HIDDEN_CELL,
      high_variance_warning: true,
      is_pending: false,
    },
  ],
  dri: [
    {
      compound_id: "RSL3",
      cell_line_id: "MDA-MB-231",
      alone_assay_id: "EXP-001",
      statin_assay_id: "EXP-002",
      ic50_shift_uM: HIDDEN_CELL,
      ic50_shift_fold: HIDDEN_CELL,
      dri_kind: "hidden",
      dri_value: null,
      dri_display: HIDDEN_CELL,
      dri_reason: "hidden",
    },
  ],
  si: [
    {
      compound_id: "RSL3",
      protocol_id: "PROT-SINGLE",
      control_assay_id: "EXP-003",
      tnbc_assay_id: "EXP-001",
      control_cell_line_id: "MCF10A",
      tnbc_cell_line_id: "MDA-MB-231",
      si_kind: "hidden",
      si_value: null,
      si_display: HIDDEN_CELL,
      si_reason: "hidden",
    },
  ],
  revisions_by_assay: {
    "EXP-001": [
      {
        revision_id: "REV-001",
        assay_id: "EXP-001",
        field: "ic50_uM",
        old_value: HIDDEN_CELL,
        new_value: HIDDEN_CELL,
        reason: "curve refit",
        author: "WL",
        timestamp_utc: "2026-12-15T09:00:00Z",
        git_commit: "abc1234",
      },
    ],
  },
  warnings: [
    {
      severity: "soft",
      code: "HIGH_VARIANCE",
      message: "CV exceeds 20%",
      assay_id: "EXP-001",
      row: 2,
      field: "cv_pct",
    },
  ],
  notes: ["Z'-factor is not required and is not used as a validation gate for manual MTT."],
};

describe("WetlabPanel", () => {
  it("renders only hidden literals while blind", () => {
    const { container } = render(<WetlabPanel wetlab={BASE} />);
    expect(screen.getAllByText(HIDDEN_CELL).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText("High variance").length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("12.5");
    expect(container.textContent).not.toContain("DRI 2");
  });

  it("renders computed DRI/SI and revision values when unblinded", () => {
    const revealed: WetlabValidation = {
      ...BASE,
      blind_mode: "OFF",
      status: "warnings",
      assays: [
        {
          ...BASE.assays[0],
          ic50_uM: 12.5,
          max_dose_uM: 50,
          viability_mean: 50,
          viability_sd: 11,
          cv_pct: 22,
        },
      ],
      dri: [
        {
          ...BASE.dri[0],
          dri_kind: "point",
          dri_value: 2,
          dri_display: "DRI 2 (sensitization)",
          ic50_shift_uM: 5,
          ic50_shift_fold: 2,
        },
      ],
      si: [
        {
          ...BASE.si[0],
          si_kind: "lower_bound",
          si_value: 5,
          si_display: "SI ≥ 5",
        },
      ],
      revisions_by_assay: {
        "EXP-001": [
          {
            ...BASE.revisions_by_assay["EXP-001"][0],
            old_value: "12.0",
            new_value: "10.0",
          },
        ],
      },
    };
    render(<WetlabPanel wetlab={revealed} />);
    expect(screen.getByText(/DRI 2 \(sensitization\)/)).toBeInTheDocument();
    expect(screen.getByText("SI ≥ 5")).toBeInTheDocument();
    expect(screen.getByText("12.5")).toBeInTheDocument();
    expect(screen.getByText(/12.0/)).toBeInTheDocument();
  });
});
