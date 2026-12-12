#!/usr/bin/env python3
"""Build the public, non-secret inference reference files."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPOUNDS = ROOT / "data" / "raw" / "v21.meta.per_compound.txt"
CELL_LINES = ROOT / "data" / "public" / "cell_lines.json"
OUT_DIR = ROOT / "services" / "inference" / "app"


def main() -> int:
    smiles: set[str] = set()
    with COMPOUNDS.open("r", encoding="utf-8", errors="replace") as handle:
        header = handle.readline().rstrip("\n").split("\t")
        smiles_index = header.index("cpd_smiles")
        for line in handle:
            fields = line.rstrip("\n").split("\t")
            if len(fields) <= smiles_index:
                continue
            value = fields[smiles_index].strip()
            if value:
                smiles.add(value)

    cell_payload = json.loads(CELL_LINES.read_text(encoding="utf-8"))
    cells = [
        {
            "cell_line_id": row["cell_line_id"],
            "depmap_model_id": row.get("depmap_model_id"),
            "panel_role": row.get("panel_role"),
            "has_expression": row.get("status") == "resolved",
        }
        for row in sorted(cell_payload["cell_lines"], key=lambda item: item["cell_line_id"])
    ]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "reference_compounds.json").write_text(
        json.dumps(
            {
                "source": "CTRPv2.1 v21.meta.per_compound.txt",
                "smiles": sorted(smiles),
            },
            indent=2,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    (OUT_DIR / "cell_lines.json").write_text(
        json.dumps(
            {"source": "data/public/cell_lines.json", "cell_lines": cells},
            indent=2,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"reference_compounds": len(smiles), "cell_lines": len(cells)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
