#!/usr/bin/env python3
"""Fail if a public artifact contains a sealed numeric value or a forbidden file."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.data.pipeline import PipelineError, assert_no_sealed_numeric_values  # noqa: E402


def tracked_forbidden_files() -> list[str]:
    try:
        result = subprocess.run(
            ["git", "ls-files"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return []
    forbidden = []
    for name in result.stdout.splitlines():
        if name.startswith("private_sealed/") or name.endswith(".cbm"):
            forbidden.append(name)
    return forbidden


def main() -> int:
    app_data = ROOT / "app" / "public" / "data"
    if not app_data.exists():
        print(f"audit_blind: FAIL: missing {app_data}", file=sys.stderr)
        return 1

    failures: list[str] = []
    json_files = sorted(app_data.glob("*.json"))
    for path in json_files:
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            failures.append(f"{path.name}: invalid JSON: {exc}")
            continue
        try:
            assert_no_sealed_numeric_values(payload)
        except PipelineError as exc:
            failures.append(f"{path.name}: {exc}")

    for name in tracked_forbidden_files():
        failures.append(f"tracked forbidden artifact: {name}")

    if failures:
        print("audit_blind: FAIL")
        for failure in failures:
            print(f" - {failure}")
        return 1

    print(f"audit_blind: PASS ({len(json_files)} JSON files checked)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
