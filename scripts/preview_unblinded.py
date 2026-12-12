#!/usr/bin/env python3
"""Build an isolated /tmp unblinded QA preview.

This script writes only outside the repository. It never changes tracked files.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.wetlab.validation import build_wetlab_analytics, validate_wetlab  # noqa: E402


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def _outside_repo(path: Path) -> Path:
    resolved = path.resolve()
    repo = ROOT.resolve()
    if resolved == repo or repo in resolved.parents:
        raise SystemExit("preview output must be outside the repository tree")
    return resolved


def build_preview(args: argparse.Namespace) -> Path:
    output = _outside_repo(args.output_dir)
    if output.exists():
        shutil.rmtree(output)
    (output / "data").mkdir(parents=True)

    for source in sorted((ROOT / args.app_public_data).glob("*.json")):
        shutil.copy2(source, output / "data" / source.name)

    manifest = _read_json(ROOT / args.manifest)
    predictions = _read_json(ROOT / args.predictions)
    if not isinstance(predictions, list):
        raise SystemExit("private predictions must be a JSON list")

    report = validate_wetlab(ROOT / args.wetlab_dir, public_dir=ROOT / args.public_dir)
    if report.hard_errors:
        codes = ", ".join(sorted({issue.code for issue in report.hard_errors}))
        raise SystemExit(f"wet-lab fixture validation failed: {codes}")
    wetlab = build_wetlab_analytics(report, blind_mode="OFF")

    wetlab_by_pair = {
        (str(assay["compound_id"]), str(assay["cell_line_id"])): assay
        for assay in wetlab["assays"]
    }

    rows = []
    for index, prediction in enumerate(predictions, start=1):
        wet = wetlab_by_pair.get(
            (str(prediction["entity_id"]), str(prediction["cell_line_id"]))
        )
        wetlab_result = (
            wet["ic50_uM"]
            if wet is not None and isinstance(wet.get("ic50_uM"), (int, float))
            else "Pending"
        )
        rows.append(
            {
                "row_index": index,
                "compound_name": prediction["compound_name"],
                "cell_line_name": prediction["cell_line_name"],
                "protocol_id": prediction["protocol_id"],
                "metric": prediction["metric"],
                "split_status": prediction["split_status"],
                "prediction_value": prediction["prediction_value"],
                "uncertainty_low": prediction["uncertainty_low"],
                "uncertainty_high": prediction["uncertainty_high"],
                "baseline_value": prediction["baseline_value"],
                "wetlab_result": wetlab_result,
            }
        )

    overview = _read_json(ROOT / args.app_public_data / "overview.json")
    overview["blind_mode"] = "OFF"
    overview.setdefault("sealed", {})["prediction_count"] = len(predictions)
    overview["sealed"]["commitment_present"] = True
    overview["preview"] = {
        "mode": "isolated_local_unblinded_qa",
        "not_for_release": True,
        "output_dir": output.as_posix(),
    }
    overview.setdefault("data_status", {})["wetlab"] = "fixture_preview"
    _write_json(output / "data" / "overview.json", overview)

    predictions_view = {
        "schema_version": "1.0",
        "blind_mode": "OFF",
        "hidden_cell": "[HIDDEN — BLIND_MODE=ON]",
        "manifest": manifest,
        "sealed_prediction_count": len(predictions),
        "seal_timestamp_utc": manifest.get("created_at_utc"),
        "columns": [
            "Compound",
            "Cell line",
            "Protocol",
            "Metric",
            "Split",
            "Prediction",
            "Uncertainty",
            "Baseline",
            "Wet-lab result",
        ],
        "predictions": rows,
        "note": "ISOLATED /tmp QA PREVIEW ONLY. The tracked repository remains BLIND_MODE=ON.",
    }
    _write_json(output / "data" / "predictions_manifest_view.json", predictions_view)

    _write_json(output / "data" / "wetlab_validation.json", wetlab)

    statin = _read_json(ROOT / args.app_public_data / "statin_protocols.json")
    statin["blind_mode"] = "OFF"
    statin["wetlab_status"] = wetlab["status"]
    statin["wetlab_counts"] = wetlab["counts"]
    statin["dri"] = wetlab["dri"]
    statin["si"] = wetlab["si"]
    statin["metrics"] = {
        "ic50_shift": wetlab["dri"][0]["ic50_shift_uM"] if wetlab["dri"] else None,
        "dri": wetlab["dri"][0]["dri_value"] if wetlab["dri"] else None,
        "bliss": None,
        "si": wetlab["si"][0]["si_display"] if wetlab["si"] else None,
        "status": "isolated_qa_fixture",
    }
    _write_json(output / "data" / "statin_protocols.json", statin)

    provenance = _read_json(ROOT / args.app_public_data / "provenance.json")
    provenance["blind_mode"] = "OFF"
    provenance["preview"] = {
        "mode": "isolated_local_unblinded_qa",
        "not_for_release": True,
        "wetlab_source": args.wetlab_dir.as_posix(),
        "predictions_source": "private_sealed (values written only under /tmp)",
    }
    _write_json(output / "data" / "provenance.json", provenance)

    if not args.skip_site:
        if not (ROOT / args.app_dist).exists():
            raise SystemExit("app/dist is missing; run npm --prefix app run build first")
        site = output / "site"
        shutil.copytree(ROOT / args.app_dist, site)
        shutil.copytree(output / "data", site / "data", dirs_exist_ok=True)
        index = site / "index.html"
        html = index.read_text(encoding="utf-8")
        injection = (
            '<script>window.__TNBC_INFERENCE_URL__ = "http://127.0.0.1:8000";</script>\n'
        )
        index.write_text(html.replace("</head>", f"{injection}</head>"), encoding="utf-8")

    return output


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("/tmp/tnbc_unblinded_preview"),
    )
    parser.add_argument("--predictions", type=Path, default=Path("private_sealed/predictions.json"))
    parser.add_argument("--manifest", type=Path, default=Path("data/public/sealed_manifest.json"))
    parser.add_argument("--wetlab-dir", type=Path, default=Path("tests/fixtures/wetlab/valid"))
    parser.add_argument("--public-dir", type=Path, default=Path("data/public"))
    parser.add_argument("--app-public-data", type=Path, default=Path("app/public/data"))
    parser.add_argument("--app-dist", type=Path, default=Path("app/dist"))
    parser.add_argument("--skip-site", action="store_true")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    output = build_preview(args)
    python = (ROOT / ".venv" / "bin" / "python").as_posix()
    uvicorn = (ROOT / ".venv" / "bin" / "uvicorn").as_posix()
    model = (ROOT / "private_sealed" / "model.cbm").as_posix()
    bundle = (ROOT / "private_sealed" / "model_bundle.joblib").as_posix()
    assets = (ROOT / "private_sealed" / "inference_assets.json").as_posix()

    print("ISOLATED UNBLINDED QA PREVIEW")
    print(f"Output: {output}")
    print("Tracked repository files are unchanged; BLIND_MODE remains ON in the repo.")
    print()
    print("1) FastAPI inference server (BLIND_MODE=OFF, local only):")
    print(
        f"cd {ROOT} && BLIND_MODE=OFF "
        "ALLOWED_ORIGINS=http://127.0.0.1:4174,http://localhost:4174 "
        f"MODEL_PATH={model} MODEL_BUNDLE_PATH={bundle} INFERENCE_ASSETS_PATH={assets} "
        f"{uvicorn} services.inference.app.main:app --host 127.0.0.1 --port 8000"
    )
    print()
    if args.skip_site:
        print("2) Static preview server: skipped (--skip-site).")
    else:
        print("2) Static preview server (app/dist merged with /tmp data):")
        print(
            "python3 -m http.server 4174 --bind 127.0.0.1 "
            f"--directory {(output / 'site').as_posix()}"
        )
    print()
    print("3) Cleanup:")
    print(f"rm -rf {output}")
    print()
    print(f"Python for checks: {python}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
