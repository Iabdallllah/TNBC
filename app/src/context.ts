export const COMPOUND_MECHANISM: Record<string, string> = {
  RSL3: "GPX4 Ferroptosis Inducer",
  Erastin: "System xc− Inhibitor",
  Sulfasalazine: "System xc− Inhibitor",
  Simvastatin: "HMG-CoA Reductase Inhibitor",
  Atorvastatin: "HMG-CoA Reductase Inhibitor",
  DFO: "Iron Chelator",
  NAC: "Antioxidant / Glutathione Precursor",
};

export interface CellLineProfile {
  subtype: string;
  role: string;
  siRole: string;
  description: string;
}

export const CELL_LINE_PROFILE: Record<string, CellLineProfile> = {
  "MDA-MB-231": {
    subtype: "Mesenchymal TNBC",
    role: "TNBC test line",
    siRole: "TNBC IC50 (SI denominator)",
    description:
      "Triple-negative breast cancer line with a mesenchymal-like phenotype.",
  },
  "BT-549": {
    subtype: "Mesenchymal TNBC",
    role: "TNBC test line",
    siRole: "TNBC IC50 (SI denominator)",
    description:
      "Triple-negative breast cancer line with a mesenchymal-like phenotype.",
  },
  "Hs 578T": {
    subtype: "Mesenchymal TNBC",
    role: "TNBC test line",
    siRole: "TNBC IC50 (SI denominator)",
    description:
      "Triple-negative breast cancer line with a mesenchymal-like phenotype.",
  },
  "MDA-MB-468": {
    subtype: "Basal-like TNBC",
    role: "TNBC test line",
    siRole: "TNBC IC50 (SI denominator)",
    description:
      "Triple-negative breast cancer line with a basal-like phenotype.",
  },
  MCF7: {
    subtype: "Luminal A Control",
    role: "Non-TNBC control",
    siRole: "Control IC50 (context, not the normal-tissue reference)",
    description:
      "Hormone-receptor-positive luminal A breast cancer line used as a non-TNBC control.",
  },
  MCF10A: {
    subtype: "Non-tumorigenic Breast Epithelium",
    role: "Normal-tissue reference for SI",
    siRole: "Normal-tissue IC50 (SI numerator: IC50_MCF10A / IC50_TNBC)",
    description:
      "Non-tumorigenic breast epithelial line. Its IC50 is the reference in SI = IC50_MCF10A ÷ IC50_TNBC.",
  },
};

export function compoundMechanism(compoundId: string): string {
  return COMPOUND_MECHANISM[compoundId] ?? "Mechanism not annotated";
}

export function cellLineProfile(cellLineId: string): CellLineProfile {
  return (
    CELL_LINE_PROFILE[cellLineId] ?? {
      subtype: "Study cell line",
      role: "Research panel",
      siRole: "Context-dependent",
      description: "Study cell line.",
    }
  );
}
