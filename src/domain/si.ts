import type { RatioResult } from "./types.ts";

export class RatioError extends Error {}

export function formatSig3(value: number): string {
  if (!Number.isFinite(value)) throw new RatioError("cannot format a non-finite value");
  if (value === 0) return "0";
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const decimals = Math.max(0, 2 - exponent);
  let text = value.toFixed(decimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text;
}

function positive(value: number | null | undefined, name: string): number {
  if (value == null || !Number.isFinite(value) || value <= 0) {
    throw new RatioError(`${name} must be a positive finite number`);
  }
  return value;
}

function validateCi(
  ci: readonly [number, number] | null | undefined,
  name: string,
): [number, number] | null {
  if (ci == null) return null;
  const low = positive(ci[0], `${name} low`);
  const high = positive(ci[1], `${name} high`);
  if (low > high) throw new RatioError(`${name} low must be <= high`);
  return [low, high];
}

export interface SiInput {
  control_ic50?: number | null;
  tnbc_ic50?: number | null;
  control_censored?: boolean;
  tnbc_censored?: boolean;
  control_max_dose_uM?: number | null;
  tnbc_max_dose_uM?: number | null;
  control_ci?: readonly [number, number] | null;
  tnbc_ci?: readonly [number, number] | null;
}

export function computeSi(input: SiInput): RatioResult {
  const controlCensored = input.control_censored ?? false;
  const tnbcCensored = input.tnbc_censored ?? false;

  const controlValue = controlCensored ? null : positive(input.control_ic50, "control_ic50");
  const tnbcValue = tnbcCensored ? null : positive(input.tnbc_ic50, "tnbc_ic50");
  const controlBound = controlCensored
    ? positive(input.control_max_dose_uM, "control_max_dose_uM")
    : null;
  const tnbcBound = tnbcCensored ? positive(input.tnbc_max_dose_uM, "tnbc_max_dose_uM") : null;

  if (controlCensored && tnbcCensored) {
    return {
      kind: "indeterminate",
      value: null,
      low: null,
      high: null,
      display: "SI Indeterminate",
      reason: "both IC50 values are right-censored",
    };
  }

  if (controlCensored) {
    const bound = (controlBound as number) / (tnbcValue as number);
    if (bound >= 1) {
      return {
        kind: "lower_bound",
        value: bound,
        low: bound,
        high: null,
        display: `SI ≥ ${formatSig3(bound)}`,
        reason: "control IC50 is right-censored; selectivity is at least this bound",
      };
    }
    return {
      kind: "indeterminate",
      value: bound,
      low: bound,
      high: null,
      display: "SI Indeterminate",
      reason: `lower bound SI ≥ ${formatSig3(bound)} does not establish selectivity`,
    };
  }

  if (tnbcCensored) {
    const bound = (controlValue as number) / (tnbcBound as number);
    if (bound <= 1) {
      return {
        kind: "upper_bound",
        value: bound,
        low: null,
        high: bound,
        display: `SI ≤ ${formatSig3(bound)}`,
        reason: "TNBC IC50 is right-censored; selectivity is at most this bound",
      };
    }
    return {
      kind: "indeterminate",
      value: bound,
      low: null,
      high: bound,
      display: "SI Indeterminate",
      reason: `upper bound SI ≤ ${formatSig3(bound)} cannot exclude selectivity`,
    };
  }

  const point = (controlValue as number) / (tnbcValue as number);
  const controlInterval = validateCi(input.control_ci, "control_ci");
  const tnbcInterval = validateCi(input.tnbc_ci, "tnbc_ci");
  if (controlInterval && tnbcInterval) {
    const low = controlInterval[0] / tnbcInterval[1];
    const high = controlInterval[1] / tnbcInterval[0];
    if (low <= 1 && 1 <= high) {
      return {
        kind: "indeterminate",
        value: point,
        low,
        high,
        display: "SI Indeterminate",
        reason: `point SI ${formatSig3(point)}; interval [${formatSig3(low)}, ${formatSig3(high)}] crosses 1.0`,
      };
    }
    return {
      kind: "point",
      value: point,
      low,
      high,
      display: `SI ${formatSig3(point)} [${formatSig3(low)}, ${formatSig3(high)}]`,
      reason: "both IC50 values are observed; interval excludes 1.0",
    };
  }

  return {
    kind: "point",
    value: point,
    low: null,
    high: null,
    display: `SI ${formatSig3(point)}`,
    reason: "both IC50 values are observed",
  };
}

export function computeDri(
  ic50Alone: number | null | undefined,
  ic50WithStatin: number | null | undefined,
  options: { alone_censored?: boolean; statin_censored?: boolean } = {},
): RatioResult {
  if (options.alone_censored || options.statin_censored) {
    return {
      kind: "indeterminate",
      value: null,
      low: null,
      high: null,
      display: "DRI Indeterminate",
      reason: "DRI is not rendered as a point when either IC50 is censored",
    };
  }
  const alone = positive(ic50Alone, "ic50_alone");
  const withStatin = positive(ic50WithStatin, "ic50_with_statin");
  const point = alone / withStatin;
  const direction = point > 1 ? "sensitization" : point < 1 ? "no sensitization" : "no change";
  return {
    kind: "point",
    value: point,
    low: null,
    high: null,
    display: `DRI ${formatSig3(point)} (${direction})`,
    reason: "DRI > 1 indicates sensitization",
  };
}

export function coefficientOfVariation(mean: number, sd: number): number {
  if (!Number.isFinite(mean) || mean === 0) throw new RatioError("mean must be a non-zero finite number");
  if (!Number.isFinite(sd) || sd < 0) throw new RatioError("sd must be a non-negative finite number");
  return Math.abs(sd / mean) * 100;
}
