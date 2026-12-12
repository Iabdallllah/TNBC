#!/usr/bin/env python3
"""Build deterministic Zenodo archive bundles.

Pre-unblinding bundles contain only public commitments, verifier runtime,
public extracts, static UI source and documentation. Final bundles are built
only after the approved reveal.
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PRE_INCLUDE = [
    "data/public",
    "scripts/verify_commitment.py",
    "src/__init__.py",
    "src/domain/__init__.py",
    "src/domain/canonical.py",
    "src/blind/__init__.py",
    "src/blind/commitment.py",
    "app/src",
    "app/public",
    "app/index.html",
    "app/package.json",
    "app/package-lock.json",
    "app/vite.config.ts",
    "app/tsconfig.json",
    "README.md",
    "docs",
    "CITATION.cff",
    "LICENSE",
    "DATA_LICENSE",
    ".zenodo.json",
]

IGNORE = shutil.ignore_patterns(
    "__pycache__",
    "*.pyc",
    "*.cbm",
    "*.joblib",
    "nonce*",
    "private_sealed",
    "unblinded",
    "node_modules",
    "dist",
    ".pytest_cache",
    ".venv",
)

FINAL_IGNORE = shutil.ignore_patterns(
    ".git",
    ".venv",
    "node_modules",
    "dist",
    "dist_archive",
    "_incoming",
    "__pycache__",
    "*.pyc",
    ".pytest_cache",
)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def copy_entry(source: Path, destination: Path) -> None:
    if not source.exists():
        raise SystemExit(f"required archive entry is missing: {source}")
    if source.is_dir():
        shutil.copytree(source, destination, ignore=IGNORE, dirs_exist_ok=True)
    else:
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)


def write_manifest(stage: Path) -> Path:
    manifest = stage / "MANIFEST.sha256"
    lines = []
    for path in sorted(stage.rglob("*")):
        if path.is_file() and path != manifest:
            lines.append(f"{sha256_file(path)}  {path.relative_to(stage).as_posix()}")
    manifest.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return manifest


def audit_stage(stage: Path) -> None:
    completed = subprocess.run(
        [
            sys.executable,
            str(ROOT / "scripts" / "audit_blind.py"),
            "--public-dir",
            str(stage),
            "--private-dir",
            str(ROOT / "private_sealed"),
            "--skip-tracked",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if completed.returncode != 0:
        print(completed.stdout, file=sys.stderr)
        print(completed.stderr, file=sys.stderr)
        raise SystemExit("staged bundle failed audit_blind")


def write_tarball(stage: Path, tarball: Path) -> None:
    with tarball.open("wb") as raw:
        with gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode="w") as archive:
                for path in sorted(stage.rglob("*")):
                    if not path.is_file():
                        continue
                    info = archive.gettarinfo(
                        str(path),
                        arcname=f"{stage.name}/{path.relative_to(stage).as_posix()}",
                    )
                    info.mtime = 0
                    info.uid = 0
                    info.gid = 0
                    info.uname = ""
                    info.gname = ""
                    with path.open("rb") as handle:
                        archive.addfile(info, handle)


def build_pre_unblinding(output_dir: Path) -> dict:
    stage = output_dir / "pre-unblinding"
    if stage.exists():
        shutil.rmtree(stage)
    stage.mkdir(parents=True)
    for entry in PRE_INCLUDE:
        copy_entry(ROOT / entry, stage / entry)
    write_manifest(stage)
    audit_stage(stage)
    tarball = output_dir / "pre-unblinding.tar.gz"
    write_tarball(stage, tarball)
    return {
        "stage": stage.as_posix(),
        "tarball": tarball.as_posix(),
        "files": sum(1 for path in stage.rglob("*") if path.is_file()),
        "audit": "PASS",
    }


def build_final_unblinding(output_dir: Path) -> dict:
    if not (ROOT / "data" / "unblinded").exists():
        raise SystemExit("final-unblinded stage requires data/unblinded/")
    if not (ROOT / "private_sealed" / "model.cbm").exists():
        raise SystemExit("final-unblinded stage requires private_sealed/model.cbm")

    stage = output_dir / "final-unblinded"
    if stage.exists():
        shutil.rmtree(stage)
    stage.mkdir(parents=True)
    for entry in sorted(ROOT.iterdir()):
        if entry.name in {".git", ".venv", "node_modules", "dist_archive", "data"}:
            continue
        copy_entry(entry, stage / entry.name)
    for entry in ("data/public", "data/wetlab", "data/unblinded", "private_sealed"):
        source = ROOT / entry
        if source.exists():
            shutil.copytree(source, stage / entry, dirs_exist_ok=True)
    write_manifest(stage)
    tarball = output_dir / "final-unblinded.tar.gz"
    write_tarball(stage, tarball)
    return {
        "stage": stage.as_posix(),
        "tarball": tarball.as_posix(),
        "files": sum(1 for path in stage.rglob("*") if path.is_file()),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--stage",
        choices=("pre-unblinding", "final-unblinded"),
        required=True,
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=ROOT / "dist_archive",
    )
    args = parser.parse_args(argv)
    args.output_dir.mkdir(parents=True, exist_ok=True)

    if args.stage == "pre-unblinding":
        summary = build_pre_unblinding(args.output_dir)
    else:
        summary = build_final_unblinding(args.output_dir)
    print(json.dumps(summary, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
