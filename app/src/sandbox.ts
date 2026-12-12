export type RatioKind = "point" | "lower_bound" | "upper_bound" | "indeterminate";

export interface RatioResult {
  kind: RatioKind;
  value: number | null;
  display: string;
  reason: string;
}

export function formatSig3(value: number): string {
  if (!Number.isFinite(value)) return "Invalid";
  if (value === 0) return "0";
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const decimals = Math.max(0, 2 - exponent);
  let text = value.toFixed(decimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text;
}

function positive(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function computeDri(
  ic50Alone: number | null,
  ic50WithStatin: number | null,
  aloneCensored = false,
  statinCensored = false,
): RatioResult {
  if (aloneCensored || statinCensored) {
    return {
      kind: "indeterminate",
      value: null,
      display: "DRI Indeterminate",
      reason: "DRI is not rendered as a point when either IC50 is censored.",
    };
  }
  const alone = positive(ic50Alone);
  const withStatin = positive(ic50WithStatin);
  if (alone == null || withStatin == null) {
    return {
      kind: "indeterminate",
      value: null,
      display: "DRI Indeterminate",
      reason: "Enter two positive IC50 values.",
    };
  }
  const value = alone / withStatin;
  const direction =
    value > 1 ? "sensitization" : value < 1 ? "no sensitization" : "no change";
  return {
    kind: "point",
    value,
    display: `DRI ${formatSig3(value)} (${direction})`,
    reason: "DRI > 1 indicates sensitization.",
  };
}

export function computeSi(
  ic50Control: number | null,
  ic50Tnbc: number | null,
  controlCensored = false,
  tnbcCensored = false,
  controlMaxDose: number | null = null,
  tnbcMaxDose: number | null = null,
): RatioResult {
  const control = positive(ic50Control);
  const tnbc = positive(ic50Tnbc);
  const controlMax = positive(controlMaxDose);
  const tnbcMax = positive(tnbcMaxDose);

  if (controlCensored && tnbcCensored) {
    return {
      kind: "indeterminate",
      value: null,
      display: "SI Indeterminate",
      reason: "Both IC50 values are right-censored.",
    };
  }
  if (controlCensored) {
    if (controlMax == null || tnbc == null) {
      return {
        kind: "indeterminate",
        value: null,
        display: "SI Indeterminate",
        reason: "Enter the control max dose and the TNBC IC50.",
      };
    }
    const bound = controlMax / tnbc;
    if (bound >= 1) {
      return {
        kind: "lower_bound",
        value: bound,
        display: `SI ≥ ${formatSig3(bound)}`,
        reason: "Control IC50 is right-censored; selectivity is at least this bound.",
      };
    }
    return {
      kind: "indeterminate",
      value: bound,
      display: "SI Indeterminate",
      reason: `SI ≥ ${formatSig3(bound)} does not establish selectivity.`,
    };
  }
  if (tnbcCensored) {
    if (tnbcMax == null || control == null) {
      return {
        kind: "indeterminate",
        value: null,
        display: "SI Indeterminate",
        reason: "Enter the TNBC max dose and the control IC50.",
      };
    }
    const bound = control / tnbcMax;
    if (bound <= 1) {
      return {
        kind: "upper_bound",
        value: bound,
        display: `SI ≤ ${formatSig3(bound)}`,
        reason: "TNBC IC50 is right-censored; selectivity is at most this bound.",
      };
    }
    return {
      kind: "indeterminate",
      value: bound,
      display: "SI Indeterminate",
      reason: `SI ≤ ${formatSig3(bound)} cannot exclude selectivity.`,
    };
  }
  if (control == null || tnbc == null) {
    return {
      kind: "indeterminate",
      value: null,
      display: "SI Indeterminate",
      reason: "Enter two positive IC50 values.",
    };
  }
  const value = control / tnbc;
  return {
    kind: "point",
    value,
    display: `SI ${formatSig3(value)}`,
    reason: "SI > 1 indicates selectivity toward TNBC.",
  };
}
