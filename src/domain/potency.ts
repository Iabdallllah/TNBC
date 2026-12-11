import type { Metric, PotencyRecord, RankedRecord } from "./types.ts";

export const CENSORED_LABEL = "Censored (unranked)";

export class PotencyError extends Error {}

function assertRecord(record: PotencyRecord): void {
  if (!record.record_id) throw new PotencyError("record_id is required");
  if (record.metric !== "AUC" && record.metric !== "IC50") {
    throw new PotencyError(`unsupported metric: ${String(record.metric)}`);
  }
  if (record.is_censored) {
    if (record.metric !== "IC50") throw new PotencyError("AUC censoring is not defined in v1.0-paper");
    if (record.max_dose_uM == null || !Number.isFinite(record.max_dose_uM) || record.max_dose_uM <= 0) {
      throw new PotencyError("censored IC50 requires a positive max_dose_uM");
    }
    return;
  }
  if (record.value == null || !Number.isFinite(record.value)) {
    throw new PotencyError("uncensored records require a finite value");
  }
  if (record.metric === "IC50" && record.value <= 0) throw new PotencyError("IC50 must be positive");
  if (record.metric === "AUC" && (record.value < 0 || record.value > 1)) {
    throw new PotencyError("AUC must be in [0, 1]");
  }
}

export function potencyScore(record: PotencyRecord): number {
  assertRecord(record);
  if (record.is_censored) throw new PotencyError("censored records have no point potency score");
  if (record.metric === "AUC") return -Number(record.value);
  return -Math.log10(Number(record.value));
}

export function potencySortKey(record: PotencyRecord): readonly [number, number, string] {
  assertRecord(record);
  if (record.is_censored) {
    return [1, record.max_dose_uM ?? Number.POSITIVE_INFINITY, record.record_id];
  }
  return [0, Number(record.value), record.record_id];
}

function ensureSingleMetric(records: readonly PotencyRecord[]): void {
  const metrics = new Set<Metric>(records.map((record) => record.metric));
  if (metrics.size > 1) throw new PotencyError("sorting and ranking require records from a single metric");
}

export function sortRecords(records: readonly PotencyRecord[]): PotencyRecord[] {
  ensureSingleMetric(records);
  return records.slice().sort((a, b) => {
    const left = potencySortKey(a);
    const right = potencySortKey(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] < right[index]) return -1;
      if (left[index] > right[index]) return 1;
    }
    return 0;
  });
}

export function rankRecords(records: readonly PotencyRecord[]): RankedRecord[] {
  const ordered = sortRecords(records);
  const worstRank = ordered.length;
  const ranked: RankedRecord[] = [];
  let nextRank = 1;
  for (const record of ordered) {
    if (record.is_censored) {
      ranked.push({ record, display_rank: null, metric_rank: worstRank, label: CENSORED_LABEL });
    } else {
      ranked.push({ record, display_rank: nextRank, metric_rank: nextRank, label: `Rank ${nextRank}` });
      nextRank += 1;
    }
  }
  return ranked;
}

export function observedMinScore(records: readonly PotencyRecord[]): number {
  const scores = records.filter((record) => !record.is_censored).map(potencyScore);
  if (scores.length === 0) throw new PotencyError("at least one observed record is required");
  return Math.min(...scores);
}

export function relevanceVector(records: readonly PotencyRecord[]): number[] {
  const minimum = observedMinScore(records);
  return records.map((record) => (record.is_censored ? 0 : potencyScore(record) - minimum + 1));
}
