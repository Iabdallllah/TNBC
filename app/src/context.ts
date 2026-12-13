export const COMPOUND_MECHANISM: Record<string, string> = {
  RSL3: "GPX4 inhibitor",
  Erastin: "System xc− inhibitor",
  Sulfasalazine: "System xc− inhibitor",
  Simvastatin: "HMG-CoA reductase inhibitor",
  Atorvastatin: "HMG-CoA reductase inhibitor",
  DFO: "Iron chelator",
  NAC: "Antioxidant / glutathione precursor",
};

export interface CellLineProfile {
  subtype: string;
  role: string;
  siRole: string;
}

export const CELL_LINE_PROFILE: Record<string, CellLineProfile> = {
  "MDA-MB-231": {
    subtype: "Mesenchymal TNBC",
    role: "TNBC sensitivity model",
    siRole: "TNBC IC50 (SI denominator)",
  },
  "BT-549": {
    subtype: "Mesenchymal-like TNBC",
    role: "TNBC sensitivity model",
    siRole: "TNBC IC50 (SI denominator)",
  },
  "MDA-MB-468": {
    subtype: "Basal-like TNBC",
    role: "TNBC sensitivity model",
    siRole: "TNBC IC50 (SI denominator)",
  },
  "Hs 578T": {
    subtype: "Mesenchymal TNBC",
    role: "TNBC sensitivity model",
    siRole: "TNBC IC50 (SI denominator)",
  },
  MCF7: {
    subtype: "Luminal A control",
    role: "Non-TNBC breast cancer control",
    siRole: "Control IC50 (context, not the normal-cell denominator)",
  },
  MCF10A: {
    subtype: "Non-tumorigenic normal breast epithelium",
    role: "Normal-cell control",
    siRole: "Normal-cell IC50 (SI numerator: IC50_MCF10A / IC50_TNBC)",
  },
};

export function compoundMechanism(compoundId: string): string {
  return COMPOUND_MECHANISM[compoundId] ?? "Study compound";
}

export function cellLineProfile(cellLineId: string): CellLineProfile {
  return (
    CELL_LINE_PROFILE[cellLineId] ?? {
      subtype: "Study cell line",
      role: "Research panel",
      siRole: "Context-dependent",
    }
  );
}
