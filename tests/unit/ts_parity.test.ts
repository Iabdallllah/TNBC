import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { canonicalJson } from "../../src/domain/canonical.ts";
import {
  assertUniquePredictionKeys,
  formatHiddenCell,
  validateInferenceRequest,
  validateInferenceResponse,
  validatePrediction,
  validateSealedManifest,
  validateWetlabSummary,
} from "../../src/domain/guards.ts";
import { ndcgAtK } from "../../src/domain/ndcg.ts";
import { rankRecords, relevanceVector, sortRecords } from "../../src/domain/potency.ts";
import {
  coefficientOfVariation,
  computeDri,
  computeSi,
  type SiInput,
} from "../../src/domain/si.ts";
import { HIDDEN_CELL, type PotencyRecord } from "../../src/domain/types.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readJson(relativePath: string): any {
  return JSON.parse(readFileSync(path.join(ROOT, relativePath), "utf8"));
}

const golden = readJson("tests/fixtures/domain/golden_cases.json");
const documents = readJson("tests/fixtures/schemas/valid_documents.json");
const negatives = readJson("tests/fixtures/domain/negative_cases.json");

test("IC50 potency order, ranks, relevance", () => {
  const caseData = golden.potency_ic50;
  const items = caseData.records as PotencyRecord[];
  assert.deepEqual(
    sortRecords(items).map((record) => record.record_id),
    caseData.expected_order,
  );
  for (const item of rankRecords(items)) {
    const id = item.record.record_id;
    assert.equal(item.display_rank, caseData.expected_display_ranks[id]);
    assert.equal(item.metric_rank, caseData.expected_metric_ranks[id]);
  }
  const relevance = relevanceVector(items);
  items.forEach((record, index) => {
    assert.ok(Math.abs(relevance[index] - caseData.expected_relevance[record.record_id]) < 1e-12);
  });
});

test("AUC potency order and relevance", () => {
  const caseData = golden.potency_auc;
  const items = caseData.records as PotencyRecord[];
  assert.deepEqual(
    sortRecords(items).map((record) => record.record_id),
    caseData.expected_order,
  );
  for (const item of rankRecords(items)) {
    assert.equal(item.display_rank, caseData.expected_display_ranks[item.record.record_id]);
  }
  const relevance = relevanceVector(items);
  items.forEach((record, index) => {
    assert.ok(Math.abs(relevance[index] - caseData.expected_relevance[record.record_id]) < 1e-12);
  });
});

test("native CTRPv2 AUC scale is accepted", () => {
  const caseData = golden.potency_auc_native;
  const items = caseData.records as PotencyRecord[];
  assert.deepEqual(
    sortRecords(items).map((record) => record.record_id),
    caseData.expected_order,
  );
});

for (const testCase of golden.ndcg_cases) {
  test(`NDCG ${testCase.name}`, () => {
    assert.ok(Math.abs(ndcgAtK(testCase.relevances, testCase.k) - testCase.expected) < 1e-9);
  });
}

for (const testCase of golden.si_cases) {
  test(`SI ${testCase.name}`, () => {
    const result = computeSi(testCase.input as SiInput);
    const expected = testCase.expected;
    assert.equal(result.kind, expected.kind);
    assert.equal(result.display, expected.display);
    if (expected.value === null) assert.equal(result.value, null);
    else assert.ok(Math.abs((result.value as number) - expected.value) < 1e-12);
    if (expected.low === null) assert.equal(result.low, null);
    else assert.ok(Math.abs((result.low as number) - expected.low) < 1e-12);
    if (expected.high === null) assert.equal(result.high, null);
    else assert.ok(Math.abs((result.high as number) - expected.high) < 1e-12);
  });
}

test("DRI direction", () => {
  const result = computeDri(golden.dri.alone, golden.dri.with_statin);
  assert.ok(Math.abs((result.value as number) - golden.dri.expected_value) < 1e-12);
  assert.equal(result.display, golden.dri.expected_display);
});

test("CV warning flag", () => {
  const cv = coefficientOfVariation(golden.cv.mean, golden.cv.sd);
  assert.ok(Math.abs(cv - golden.cv.expected_cv_pct) < 1e-12);
  assert.equal(cv > 20, golden.cv.expected_warning);
});

for (const testCase of golden.blind) {
  test(`blind cell ${testCase.blind_mode ? "hidden" : "visible"}`, () => {
    assert.equal(formatHiddenCell(testCase.blind_mode, testCase.value), testCase.expected);
  });
}

test("canonical JSON", () => {
  assert.equal(canonicalJson(golden.canonical.payload), golden.canonical.expected_json);
});

test("valid documents pass TypeScript guards", () => {
  validateSealedManifest(documents.sealed_manifest);
  validatePrediction(documents.prediction);
  validateWetlabSummary(documents.wetlab_summary);
  validateInferenceRequest(documents.inference_request);
  validateInferenceResponse(documents.inference_response);
});

test("negative fixtures fail TypeScript guards", () => {
  assert.throws(() => assertUniquePredictionKeys(negatives.duplicate_prediction_key));
  assert.throws(() => validateWetlabSummary(negatives.wetlab_summary_non_uM));
  assert.throws(() => validateWetlabSummary(negatives.wetlab_summary_uncensored_nonpositive_ic50));
  assert.throws(() => validateWetlabSummary(negatives.wetlab_summary_censored_missing_max_dose));
  assert.throws(() => validateWetlabSummary(negatives.wetlab_summary_censored_missing_direction));
});

test("hidden cells use the exact literal", () => {
  assert.equal(formatHiddenCell(true, 0.42), HIDDEN_CELL);
});
