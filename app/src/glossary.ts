export type GlossaryTerm =
  | "AUC"
  | "IC50 (µM)"
  | "DRI"
  | "SI"
  | "Rank #1"
  | "Bliss"
  | "Censored"
  | "High variance"
  | "Rescue failed";

export const GLOSSARY: Record<GlossaryTerm, string> = {
  AUC: "Area under the dose–response curve from the CTRPv2 screen. It has no units. Lower means the compound reduces cell survival at lower doses, so lower = stronger. It is not a concentration and is never converted to µM.",
  "IC50 (µM)":
    "The lab-measured concentration, in micromolar, at which cell viability drops by 50%. Lower = stronger.",
  DRI: "Dose Reduction Index = IC50 alone ÷ IC50 with statin pre-treatment. Above 1 means the statin sensitizes the cells: less drug is needed for the same effect.",
  SI: "Selectivity Index = IC50 in MCF10A (normal-like cells) ÷ IC50 in the TNBC line. Above 1 means the compound is more potent against TNBC than against normal-like cells.",
  "Rank #1": "The strongest potency in the table, which is the lowest AUC or IC50 value.",
  Bliss:
    "Compares the observed combined effect with the effect expected if the two agents simply added up. Higher than expected suggests synergy; lower suggests antagonism.",
  Censored:
    'The IC50 is above the highest dose tested, so only a lower bound is known. Shown as "> max dose" and never ranked as strong.',
  "High variance":
    "Replicates disagree (coefficient of variation above 20%). Treat the value with caution.",
  "Rescue failed":
    "The ferroptosis rescue control (DFO or NAC) did not restore viability, so ferroptosis as the mechanism is unconfirmed.",
};
