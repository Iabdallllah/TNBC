#!/usr/bin/env python3
"""Pre-unblinding release readiness verifier."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]


def run(command: list[str], cwd: Path = ROOT) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, cwd=cwd, capture_output=True, text=True, check=False)


def audit_repository() -> tuple[bool, str]:
    result = run([sys.executable, "scripts/audit_blind.py"])
    return result.returncode == 0, (result.stdout + result.stderr).strip()


def audit_staging(staging_dir: Path) -> tuple[bool, str]:
    build = run(
        [
            sys.executable,
            "scripts/build_zenodo_bundle.py",
            "--stage",
            "pre-unblinding",
            "--output-dir",
            str(staging_dir),
        ]
    )
    if build.returncode != 0:
        return False, (build.stdout + build.stderr).strip()
    stage = staging_dir / "pre-unblinding"
    audit = run(
        [
            sys.executable,
            "scripts/audit_blind.py",
            "--public-dir",
            str(stage),
            "--private-dir",
            str(ROOT / "private_sealed"),
            "--skip-tracked",
        ]
    )
    return audit.returncode == 0, (audit.stdout + audit.stderr).strip()


def provenance_check() -> tuple[bool, bool, str]:
    """Return (matches_manifest, has_no_tbd, message)."""
    provenance_path = ROOT / "app" / "public" / "data" / "provenance.json"
    manifest_path = ROOT / "data" / "public" / "sealed_manifest.json"
    if not provenance_path.exists() or not manifest_path.exists():
        return False, False, "provenance or sealed manifest is missing"
    provenance: dict[str, Any] = json.loads(provenance_path.read_text(encoding="utf-8"))
    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))
    sealed = provenance.get("sealed_manifest")
    if not sealed:
        return False, "TBD" not in json.dumps(provenance), "provenance has no sealed_manifest block"

    matches = all(
        [
            sealed.get("predictions_sha256") == manifest.get("predictions_sha256"),
            sealed.get("weights_sha256") == manifest.get("weights_sha256"),
            sealed.get("created_at_utc") == manifest.get("created_at_utc"),
            sealed.get("prediction_count") == manifest.get("prediction_count"),
        ]
    )
    no_tbd = "TBD" not in json.dumps(provenance, sort_keys=True)
    message = "provenance matches sealed manifest" if matches else "provenance does not match sealed manifest"
    if not no_tbd:
        message += "; raw TBD placeholder present"
    return matches, no_tbd, message


def build_and_audit(*, skip_build: bool) -> tuple[bool, str]:
    if skip_build:
        if not (ROOT / "app" / "dist").exists():
            return False, "app/dist is missing and --skip-build was requested"
        message = "app/dist exists (build skipped)"
    else:
        build = run(["npm", "--prefix", "app", "run", "build"])
        if build.returncode != 0:
            return False, (build.stdout + build.stderr).strip()
        message = "app build passed"
    ok, detail = audit_repository()
    if not ok:
        return False, f"{message}; app audit failed: {detail}"
    return True, f"{message}; app audit passed"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--staging-dir",
        type=Path,
        default=ROOT / "dist_archive",
        help="local Zenodo staging directory (gitignored by default)",
    )
    parser.add_argument(
        "--skip-build",
        action="store_true",
        help="require an existing app/dist instead of rebuilding (fast tests)",
    )
    args = parser.parse_args(argv)

    checks: list[tuple[str, bool, str]] = []
    ok, detail = audit_repository()
    checks.append(("repository audit", ok, detail))

    ok, detail = audit_staging(args.staging_dir)
    checks.append(("Zenodo pre-unblinding staging audit", ok, detail))

    matches, no_tbd, detail = provenance_check()
    checks.append(("provenance matches sealed manifest", matches, detail))
    checks.append(("no raw TBD placeholders in provenance", no_tbd, "TBD scan"))

    ok, detail = build_and_audit(skip_build=args.skip_build)
    checks.append(("app build and dist audit", ok, detail))

    print("PRE-UNBLINDING RELEASE READINESS")
    for label, passed, detail in checks:
        print(f"[{'PASS' if passed else 'FAIL'}] {label}")
        if not passed and detail:
            print(f"       {detail}")
    ready = all(passed for _, passed, _ in checks)
    print()
    if ready:
        print("READY FOR PRE-UNBLINDING RELEASE")
        return 0
    print("NOT READY — resolve the blockers above.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
