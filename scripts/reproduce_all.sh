#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -n "${PYTHON_BIN:-}" ]; then
  PYTHON="$PYTHON_BIN"
elif [ -x ".venv/bin/python" ]; then
  PYTHON=".venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PYTHON="$(command -v python3)"
elif command -v python >/dev/null 2>&1; then
  PYTHON="$(command -v python)"
else
  echo "No Python interpreter found. Set PYTHON_BIN." >&2
  exit 127
fi

MODE="blind"
DRY_RUN=0
for arg in "$@"; do
  case "$arg" in
    --blind-clean-build) MODE="blind" ;;
    --full-unblinded) MODE="full" ;;
    --dry-run) DRY_RUN=1 ;;
    -h|--help)
      echo "Usage: $0 [--blind-clean-build|--full-unblinded] [--dry-run]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

run() {
  echo "+ $*"
  if [ "$DRY_RUN" -eq 0 ]; then
    "$@"
  fi
}

hash_public_outputs() {
  find data/public app/public/data -type f \( -name '*.json' -o -name '*.parquet' \) \
    -print0 | sort -z | xargs -0 sha256sum
}

if [ "$MODE" = "blind" ]; then
  export BLIND_MODE=ON
  echo "== BLIND CLEAN BUILD (BLIND_MODE=ON) =="
  test -f app/package-lock.json
  test -f services/inference/requirements.lock
  echo "+ pinned dependency lockfiles present"
  echo "+ python interpreter: $PYTHON"

  run "$PYTHON" scripts/validate_wetlab.py
  run "$PYTHON" scripts/prepare_data.py --rest-proteins-mode offline
  run npm --prefix app run build
  run "$PYTHON" scripts/audit_blind.py

  echo "+ determinism: hash public outputs, rebuild, compare"
  if [ "$DRY_RUN" -eq 0 ]; then
    hash_public_outputs > /tmp/tnbc_reproduce_before.sha
    "$PYTHON" scripts/prepare_data.py --rest-proteins-mode offline >/dev/null
    hash_public_outputs > /tmp/tnbc_reproduce_after.sha
    diff -u /tmp/tnbc_reproduce_before.sha /tmp/tnbc_reproduce_after.sha
    echo "determinism: PASS"
  fi
  exit 0
fi

echo "== FULL UNBLINDED REPRODUCTION =="
if [ "${BLIND_MODE:-ON}" != "OFF" ]; then
  echo "Refusing --full-unblinded: set BLIND_MODE=OFF explicitly." >&2
  exit 2
fi
if [ ! -d data/unblinded ]; then
  echo "Refusing --full-unblinded: data/unblinded/ is missing." >&2
  exit 2
fi
if [ ! -f private_sealed/model.cbm ]; then
  echo "Refusing --full-unblinded: private_sealed/model.cbm is missing." >&2
  exit 2
fi

if [ "$DRY_RUN" -eq 0 ]; then
  cp data/public/model_evaluation.json /tmp/tnbc_model_eval_before.json
fi
run "$PYTHON" scripts/train_evaluate.py
run "$PYTHON" -m pytest
run "$PYTHON" scripts/verify_commitment.py \
  --manifest data/public/sealed_manifest.json \
  --unblinded-dir data/unblinded \
  --weights-path private_sealed/model.cbm
run npm --prefix app run build

echo "+ numeric parity check (atol=1e-5)"
if [ "$DRY_RUN" -eq 0 ]; then
  "$PYTHON" - <<'PY'
import json
import math

before = json.load(open("/tmp/tnbc_model_eval_before.json", encoding="utf-8"))
after = json.load(open("data/public/model_evaluation.json", encoding="utf-8"))


def compare(left, right, path="$"):
    if isinstance(left, dict) and isinstance(right, dict):
        for key in sorted(set(left) & set(right)):
            compare(left[key], right[key], f"{path}.{key}")
    elif isinstance(left, list) and isinstance(right, list):
        for index, (a, b) in enumerate(zip(left, right)):
            compare(a, b, f"{path}[{index}]")
    elif isinstance(left, (int, float)) and isinstance(right, (int, float)):
        if not math.isclose(float(left), float(right), abs_tol=1e-5, rel_tol=0.0):
            raise SystemExit(f"ATOL MISMATCH at {path}: {left} vs {right}")


compare(before, after)
print("atol=1e-5 check: PASS")
PY
fi
