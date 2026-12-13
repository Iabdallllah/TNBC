import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveExplorer, validateSmilesInput } from "../components/LiveExplorer";
import type { CompoundRecord, ProvenanceData } from "../types";

const PROVENANCE: ProvenanceData = {
  schema_version: "1.0",
  pipeline_version: "test",
  blind_mode: "ON",
  generated_at_utc: "2026-12-13T00:00:00Z",
  git_commit: "abc1234",
  git_tag: "v1.0-paper",
  leakage_audit_status: "PASS",
  sealed_manifest: null,
  input_files: [],
  config_files: [],
  outputs: [],
  schemas: [],
};

const COMPOUNDS: CompoundRecord[] = [
  {
    compound_id: "RSL3",
    name: "RSL3",
    role: "ferroptosis_inducer",
    smiles: "COC(=O)[C@H]1Cc2c([nH]c3ccccc23)[C@@H](N1C(=O)CCl)c1ccc(cc1)C(=O)OC",
    chembl_id: null,
    pubchem_cid: null,
    ctrpv2_master_cpd_id: "609060",
    ctrpv2_cpd_name: "1S,3R-RSL-3",
    ctrpv2_broad_cpd_id: "BRD-K23853216",
    source: "CTRPv2.1",
    status: "resolved",
  },
];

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

  it("keeps execution locked during blind mode but allows the open 2D explorer", () => {
    render(
      <LiveExplorer
        blindMode
        compounds={COMPOUNDS}
        manifest={null}
        provenance={PROVENANCE}
      />,
    );
    expect(screen.getByText(/Unlocks when/)).toBeInTheDocument();
    expect(screen.getByLabelText("SMILES")).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Run CatBoost Potency Inference" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("img", { name: /2D/ })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("populates SMILES from a sample compound chip", () => {
    render(
      <LiveExplorer
        blindMode
        compounds={COMPOUNDS}
        manifest={null}
        provenance={PROVENANCE}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "RSL3" }));
    expect(screen.getByLabelText("SMILES")).toHaveValue(COMPOUNDS[0].smiles);
  });
});
