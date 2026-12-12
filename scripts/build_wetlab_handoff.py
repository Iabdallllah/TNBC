#!/usr/bin/env python3
"""Package the biology-team wet-lab handoff zip.

Writes to dist_archive/ (gitignored) only.
"""

from __future__ import annotations

import argparse
import json
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def build_allowed_reference(public_dir: Path) -> str:
    compounds = _read_json(public_dir / "compounds.json")["compounds"]
    cell_lines = _read_json(public_dir / "cell_lines.json")["cell_lines"]
    protocols = _read_json(public_dir / "protocols.json")["protocols"]

    lines = [
        "# Allowed ID Reference",
        "",
        "Use only these exact strings in the wet-lab CSVs. The validator checks referential integrity against `data/public/`.",
        "",
        "## compound_id",
        "",
        "| compound_id | name | role | status |",
        "|---|---|---|---|",
    ]
    for row in sorted(compounds, key=lambda item: item["compound_id"]):
        lines.append(
            f"| `{row['compound_id']}` | {row['name']} | {row['role']} | {row['status']} |"
        )
    lines.extend(
        [
            "",
            "## cell_line_id",
            "",
            "| cell_line_id | name | panel_role | DepMap ModelID | status |",
            "|---|---|---|---|---|",
        ]
    )
    for row in sorted(cell_lines, key=lambda item: item["cell_line_id"]):
        lines.append(
            f"| `{row['cell_line_id']}` | {row['name']} | {row.get('panel_role', '')} | "
            f"{row.get('depmap_model_id') or 'TBD'} | {row.get('status', '')} |"
        )
    lines.extend(
        [
            "",
            "`MCF10A` is listed for wet-lab SI control only. It has no DepMap RNA profile in the supplied data and is excluded from CTRPv2 ground-truth CV.",
            "",
            "## protocol_id",
            "",
            "| protocol_id | name | type |",
            "|---|---|---|",
        ]
    )
    for row in sorted(protocols, key=lambda item: item["protocol_id"]):
        lines.append(f"| `{row['protocol_id']}` | {row['name']} | {row['type']} |")
    lines.extend(
        [
            "",
            "## Source note",
            "",
            "`data/public/statin_protocols.json` does not exist. The canonical protocol registry is `data/public/protocols.json`; `app/public/data/statin_protocols.json` is a UI-only subset.",
            "",
            "DFO and NAC are rescue controls. They currently have no SMILES in the registry and are not part of the sealed prediction set.",
            "",
        ]
    )
    return "\n".join(lines)


def add_bytes(archive: zipfile.ZipFile, name: str, payload: bytes) -> None:
    info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o644 << 16
    archive.writestr(info, payload)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "dist_archive" / "wetlab_handoff_pack.zip",
    )
    parser.add_argument("--public-dir", type=Path, default=ROOT / "data" / "public")
    parser.add_argument("--wetlab-dir", type=Path, default=ROOT / "data" / "wetlab")
    parser.add_argument("--docs-dir", type=Path, default=ROOT / "docs")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    entries: dict[str, bytes] = {
        "mtt_measurements.csv": (args.wetlab_dir / "mtt_measurements.csv").read_bytes(),
        "mtt_summary.csv": (args.wetlab_dir / "mtt_summary.csv").read_bytes(),
        "revision_notes.csv": (args.wetlab_dir / "revision_notes.csv").read_bytes(),
        "WETLAB_INTAKE.md": (args.docs_dir / "WETLAB_INTAKE.md").read_bytes(),
        "ALLOWED_IDS_REFERENCE.md": build_allowed_reference(args.public_dir).encode("utf-8"),
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "w") as archive:
        for name in sorted(entries):
            add_bytes(archive, name, entries[name])

    print(
        json.dumps(
            {
                "output": args.output.as_posix(),
                "entries": [
                    {"name": name, "bytes": len(entries[name])} for name in sorted(entries)
                ],
            },
            indent=2,
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
