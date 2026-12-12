"""Two-file MTT intake validation and wet-lab analytics."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, Iterable, Literal, Mapping, Sequence
import csv
import json
import math
import re

from src.domain.si import compute_dri, compute_si

HIDDEN_CELL = "[HIDDEN — BLIND_MODE=ON]"

REQUIRED_MEASUREMENTS = {
    "assay_id",
    "replicate_id",
    "dose_uM",
    "raw_od",
    "normalized_viability_pct",
    "measurement_date_utc",
}
REQUIRED_SUMMARY = {
    "assay_id",
    "compound_id",
    "cell_line_id",
    "protocol_id",
    "ic50_uM",
    "max_dose_uM",
    "is_censored",
    "censoring_direction",
    "n_replicates",
    "viability_mean",
    "viability_sd",
    "rescue_control_status",
    "assay_date",
}
REQUIRED_REVISIONS = {
    "revision_id",
    "assay_id",
    "field",
    "old_value",
    "new_value",
    "reason",
    "author",
    "timestamp_utc",
    "git_commit",
}
ALLOWED_RESCUE = {"pass", "fail", "not_applicable", "pending", ""}
NON_UM_COLUMN = re.compile(r"(_nm|_mm|_ug_ml|_mg_ml|_ng_ml|_nmol|_mmol)$", re.IGNORECASE)


@dataclass(frozen=True)
class Issue:
    severity: Literal["hard", "soft"]
    code: str
    message: str
    assay_id: str | None = None
    row: int | None = None
    field: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "severity": self.severity,
            "code": self.code,
            "message": self.message,
            "assay_id": self.assay_id,
            "row": self.row,
            "field": self.field,
        }


@dataclass
class ValidationReport:
    hard_errors: list[Issue] = field(default_factory=list)
    warnings: list[Issue] = field(default_factory=list)
    assays: list[dict[str, Any]] = field(default_factory=list)
    measurements: list[dict[str, Any]] = field(default_factory=list)
    revisions: list[dict[str, Any]] = field(default_factory=list)
    revisions_by_assay: dict[str, list[dict[str, Any]]] = field(default_factory=dict)
    notes: list[str] = field(default_factory=list)
    protocol_types: dict[str, str] = field(default_factory=dict)
    cell_line_roles: dict[str, str] = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        return not self.hard_errors

    def hard(self, code: str, message: str, **kwargs: Any) -> None:
        self.hard_errors.append(Issue("hard", code, message, **kwargs))

    def soft(self, code: str, message: str, **kwargs: Any) -> None:
        self.warnings.append(Issue("soft", code, message, **kwargs))

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "hard_errors": [issue.to_dict() for issue in self.hard_errors],
            "warnings": [issue.to_dict() for issue in self.warnings],
            "counts": {
                "assays": len(self.assays),
                "measurements": len(self.measurements),
                "revisions": len(self.revisions),
                "hard_errors": len(self.hard_errors),
                "warnings": len(self.warnings),
            },
            "notes": self.notes,
        }


def _read_csv(
    path: Path,
    required: set[str],
    report: ValidationReport,
    *,
    kind: str,
) -> tuple[list[str], list[dict[str, str]]]:
    if not path.exists():
        report.hard("MISSING_FILE", f"{kind} file is missing", field=path.name)
        return [], []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        fieldnames = [name.strip() for name in (reader.fieldnames or []) if name is not None]
        if not fieldnames:
            report.hard("EMPTY_FILE", f"{kind} file has no header", field=path.name)
            return [], []
        missing = sorted(required - set(fieldnames))
        for name in missing:
            report.hard("MISSING_COLUMN", f"{kind} is missing a required column", field=name)
        rows: list[dict[str, str]] = []
        for row in reader:
            normalized = {
                str(key).strip(): ("" if value is None else str(value).strip())
                for key, value in row.items()
                if key is not None
            }
            rows.append(normalized)
    return fieldnames, rows


def _unit_is_um(value: str) -> bool:
    normalized = value.replace("μ", "u").replace("µ", "u").strip().lower()
    return normalized in {"um", "micromolar", "micro-molar"}


def _check_units(
    fieldnames: Sequence[str],
    row: Mapping[str, str],
    report: ValidationReport,
    *,
    row_number: int,
    assay_id: str | None,
) -> None:
    for name in fieldnames:
        if NON_UM_COLUMN.search(name):
            report.hard(
                "NON_UM_UNIT",
                "Only µM columns are accepted",
                assay_id=assay_id,
                row=row_number,
                field=name,
            )
    for unit_field in ("unit", "dose_unit", "concentration_unit"):
        if unit_field in fieldnames:
            value = row.get(unit_field, "")
            if value and not _unit_is_um(value):
                report.hard(
                    "NON_UM_UNIT",
                    "Only µM units are accepted",
                    assay_id=assay_id,
                    row=row_number,
                    field=unit_field,
                )


def _parse_float(
    value: Any,
    *,
    field_name: str,
    report: ValidationReport,
    row_number: int,
    assay_id: str | None,
    required: bool = False,
) -> float | None:
    text = "" if value is None else str(value).strip()
    if not text:
        if required:
            report.hard(
                "MISSING_FIELD",
                "Required numeric field is empty",
                assay_id=assay_id,
                row=row_number,
                field=field_name,
            )
        return None
    try:
        number = float(text)
    except ValueError:
        report.hard(
            "INVALID_NUMBER",
            "Field is not numeric",
            assay_id=assay_id,
            row=row_number,
            field=field_name,
        )
        return None
    if not math.isfinite(number):
        report.hard(
            "INVALID_NUMBER",
            "Field must be finite",
            assay_id=assay_id,
            row=row_number,
            field=field_name,
        )
        return None
    return number


def _parse_int(
    value: Any,
    *,
    field_name: str,
    report: ValidationReport,
    row_number: int,
    assay_id: str | None,
    required: bool = False,
) -> int | None:
    number = _parse_float(
        value,
        field_name=field_name,
        report=report,
        row_number=row_number,
        assay_id=assay_id,
        required=required,
    )
    if number is None:
        return None
    if not number.is_integer():
        report.hard(
            "INVALID_INTEGER",
            "Field must be an integer",
            assay_id=assay_id,
            row=row_number,
            field=field_name,
        )
        return None
    return int(number)


def _parse_bool(
    value: Any,
    *,
    field_name: str,
    report: ValidationReport,
    row_number: int,
    assay_id: str | None,
) -> bool | None:
    text = "" if value is None else str(value).strip().lower()
    if text in {"true", "1", "yes", "y"}:
        return True
    if text in {"false", "0", "no", "n"}:
        return False
    report.hard(
        "INVALID_BOOLEAN",
        "Field must be true or false",
        assay_id=assay_id,
        row=row_number,
        field=field_name,
    )
    return None


def _parse_date(
    value: Any,
    *,
    field_name: str,
    report: ValidationReport,
    row_number: int,
    assay_id: str | None,
) -> str | None:
    text = "" if value is None else str(value).strip()
    if not text:
        report.hard(
            "MISSING_FIELD",
            "Required date is empty",
            assay_id=assay_id,
            row=row_number,
            field=field_name,
        )
        return None
    try:
        if "T" in text:
            datetime.fromisoformat(text.replace("Z", "+00:00"))
        else:
            datetime.strptime(text, "%Y-%m-%d")
    except ValueError:
        report.hard(
            "INVALID_DATE",
            "Date is not ISO-8601",
            assay_id=assay_id,
            row=row_number,
            field=field_name,
        )
        return None
    return text


def _load_public_registry(
    public_dir: Path,
    report: ValidationReport,
) -> dict[str, set[str]]:
    registry = {"compound_ids": set(), "cell_line_ids": set(), "protocol_ids": set()}

    def load(name: str, key: str, id_field: str, target: set[str]) -> None:
        path = public_dir / name
        if not path.exists():
            report.hard("MISSING_REGISTRY", f"Public registry is missing: {name}", field=name)
            return
        payload = json.loads(path.read_text(encoding="utf-8"))
        for row in payload.get(key, []):
            value = row.get(id_field)
            if value:
                target.add(str(value))

    load("compounds.json", "compounds", "compound_id", registry["compound_ids"])
    load("cell_lines.json", "cell_lines", "cell_line_id", registry["cell_line_ids"])
    load("protocols.json", "protocols", "protocol_id", registry["protocol_ids"])

    protocols_path = public_dir / "protocols.json"
    if protocols_path.exists():
        payload = json.loads(protocols_path.read_text(encoding="utf-8"))
        report.protocol_types = {
            str(row["protocol_id"]): str(row["type"])
            for row in payload.get("protocols", [])
            if row.get("protocol_id")
        }
    cell_path = public_dir / "cell_lines.json"
    if cell_path.exists():
        payload = json.loads(cell_path.read_text(encoding="utf-8"))
        report.cell_line_roles = {
            str(row["cell_line_id"]): str(row.get("panel_role", ""))
            for row in payload.get("cell_lines", [])
            if row.get("cell_line_id")
        }
    return registry


def _validate_summary(
    rows: Sequence[dict[str, str]],
    registry: Mapping[str, set[str]],
    report: ValidationReport,
    baseline_rows: Sequence[dict[str, str]] | None,
) -> set[str]:
    seen: set[str] = set()
    normalized: list[dict[str, Any]] = []

    baseline_by_id = {
        str(row.get("assay_id", "")).strip(): row
        for row in (baseline_rows or [])
        if str(row.get("assay_id", "")).strip()
    }

    for row_number, row in enumerate(rows, start=2):
        assay_id = row.get("assay_id", "").strip() or None
        _check_units(list(row.keys()), row, report, row_number=row_number, assay_id=assay_id)

        if not assay_id:
            report.hard("MISSING_FIELD", "assay_id is required", row=row_number, field="assay_id")
            continue
        if assay_id in seen:
            report.hard(
                "DUPLICATE_ASSAY_ID",
                "assay_id appears more than once",
                assay_id=assay_id,
                row=row_number,
            )
            continue
        seen.add(assay_id)

        compound_id = row.get("compound_id", "").strip()
        cell_line_id = row.get("cell_line_id", "").strip()
        protocol_id = row.get("protocol_id", "").strip()
        if compound_id not in registry["compound_ids"]:
            report.hard(
                "UNKNOWN_COMPOUND",
                "compound_id is not in data/public/compounds.json",
                assay_id=assay_id,
                row=row_number,
                field="compound_id",
            )
        if cell_line_id not in registry["cell_line_ids"]:
            report.hard(
                "UNKNOWN_CELL_LINE",
                "cell_line_id is not in data/public/cell_lines.json",
                assay_id=assay_id,
                row=row_number,
                field="cell_line_id",
            )
        if protocol_id not in registry["protocol_ids"]:
            report.hard(
                "UNKNOWN_PROTOCOL",
                "protocol_id is not in data/public/protocols.json",
                assay_id=assay_id,
                row=row_number,
                field="protocol_id",
            )

        max_dose = _parse_float(
            row.get("max_dose_uM"),
            field_name="max_dose_uM",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        if max_dose is not None and max_dose <= 0:
            report.hard(
                "INVALID_MAX_DOSE",
                "max_dose_uM must be positive",
                assay_id=assay_id,
                row=row_number,
                field="max_dose_uM",
            )

        is_censored = _parse_bool(
            row.get("is_censored"),
            field_name="is_censored",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
        )
        direction = row.get("censoring_direction", "").strip().lower()
        ic50 = _parse_float(
            row.get("ic50_uM"),
            field_name="ic50_uM",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
        )
        rescue = row.get("rescue_control_status", "").strip().lower()
        if rescue and rescue not in ALLOWED_RESCUE:
            report.hard(
                "INVALID_RESCUE_STATUS",
                "rescue_control_status is not an allowed value",
                assay_id=assay_id,
                row=row_number,
                field="rescue_control_status",
            )

        if is_censored is True:
            if max_dose is None or max_dose <= 0:
                report.hard(
                    "CENSORED_WITHOUT_MAX_DOSE",
                    "Censored rows need a positive max_dose_uM",
                    assay_id=assay_id,
                    row=row_number,
                    field="max_dose_uM",
                )
            if direction != "right":
                report.hard(
                    "CENSORED_WITHOUT_DIRECTION",
                    "Censored rows need censoring_direction=right",
                    assay_id=assay_id,
                    row=row_number,
                    field="censoring_direction",
                )
            if ic50 is not None and max_dose is not None and ic50 <= max_dose:
                report.soft(
                    "CENSORED_IC50_NOT_ABOVE_MAX_DOSE",
                    "Right-censored IC50 should exceed max_dose_uM",
                    assay_id=assay_id,
                    row=row_number,
                    field="ic50_uM",
                )
        elif is_censored is False:
            if ic50 is None:
                if rescue != "pending":
                    report.hard(
                        "MISSING_IC50",
                        "Uncensored rows need ic50_uM unless rescue is pending",
                        assay_id=assay_id,
                        row=row_number,
                        field="ic50_uM",
                    )
            elif ic50 <= 0:
                report.hard(
                    "NON_POSITIVE_IC50",
                    "Uncensored ic50_uM must be positive",
                    assay_id=assay_id,
                    row=row_number,
                    field="ic50_uM",
                )
            elif max_dose is not None and ic50 > max_dose:
                report.soft(
                    "UNCENSORED_IC50_ABOVE_MAX_DOSE",
                    "Uncensored IC50 exceeds max_dose_uM; mark it censored",
                    assay_id=assay_id,
                    row=row_number,
                    field="ic50_uM",
                )

        replicates = _parse_int(
            row.get("n_replicates"),
            field_name="n_replicates",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        if replicates is not None and replicates < 3:
            report.soft(
                "LOW_REPLICATES",
                "n_replicates is below the expected n=3",
                assay_id=assay_id,
                row=row_number,
                field="n_replicates",
            )
        mean = _parse_float(
            row.get("viability_mean"),
            field_name="viability_mean",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        sd = _parse_float(
            row.get("viability_sd"),
            field_name="viability_sd",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        if sd is not None and sd < 0:
            report.hard(
                "NEGATIVE_SD",
                "viability_sd must be non-negative",
                assay_id=assay_id,
                row=row_number,
                field="viability_sd",
            )
        cv: float | None = None
        if mean is not None and sd is not None:
            if mean == 0:
                if sd != 0:
                    report.hard(
                        "ZERO_MEAN_NONZERO_SD",
                        "viability_sd must be 0 when viability_mean is 0",
                        assay_id=assay_id,
                        row=row_number,
                        field="viability_mean",
                    )
            else:
                cv = abs(sd / mean) * 100.0
                if cv > 20.0:
                    report.soft(
                        "HIGH_VARIANCE",
                        "CV exceeds 20%",
                        assay_id=assay_id,
                        row=row_number,
                        field="cv_pct",
                    )
                if sd > mean:
                    report.soft(
                        "SD_GT_MEAN",
                        "viability_sd exceeds viability_mean",
                        assay_id=assay_id,
                        row=row_number,
                        field="viability_sd",
                    )
        if rescue == "fail":
            report.soft(
                "RESCUE_FAILED",
                "Rescue control failed; mechanism unconfirmed",
                assay_id=assay_id,
                row=row_number,
                field="rescue_control_status",
            )
        elif rescue == "":
            report.soft(
                "RESCUE_MISSING",
                "Rescue control status is missing",
                assay_id=assay_id,
                row=row_number,
                field="rescue_control_status",
            )
        elif rescue == "pending":
            report.soft(
                "PENDING_BATCH",
                "Wet-lab batch is pending",
                assay_id=assay_id,
                row=row_number,
                field="rescue_control_status",
            )
        assay_date = _parse_date(
            row.get("assay_date"),
            field_name="assay_date",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
        )

        normalized.append(
            {
                "assay_id": assay_id,
                "compound_id": compound_id,
                "cell_line_id": cell_line_id,
                "protocol_id": protocol_id,
                "ic50_uM": ic50,
                "max_dose_uM": max_dose,
                "is_censored": bool(is_censored),
                "censoring_direction": direction or None,
                "n_replicates": replicates,
                "viability_mean": mean,
                "viability_sd": sd,
                "rescue_control_status": rescue or "missing",
                "assay_date": assay_date,
                "cv_pct": None if cv is None else round(cv, 6),
                "high_variance_warning": bool(cv is not None and cv > 20.0),
                "is_pending": rescue == "pending" or ic50 is None,
            }
        )

        baseline = baseline_by_id.get(assay_id)
        if baseline is not None:
            for field_name, baseline_value in baseline.items():
                if field_name in {"cv_pct", "high_variance_warning", "unit"}:
                    continue
                current_value = row.get(field_name, "")
                if str(current_value).strip() != str(baseline_value).strip():
                    report.hard(
                        "ASSAY_ID_MUTATED",
                        "Existing assay_id row changed; use revision_notes.csv",
                        assay_id=assay_id,
                        row=row_number,
                        field=field_name,
                    )

    for assay_id in sorted(set(baseline_by_id) - seen):
        report.hard(
            "ASSAY_ID_DELETED",
            "Existing assay_id row was deleted; use revision_notes.csv",
            assay_id=assay_id,
        )

    report.assays = normalized
    return seen


def _validate_measurements(
    rows: Sequence[dict[str, str]],
    assay_ids: set[str],
    report: ValidationReport,
) -> None:
    normalized: list[dict[str, Any]] = []
    for row_number, row in enumerate(rows, start=2):
        assay_id = row.get("assay_id", "").strip() or None
        _check_units(list(row.keys()), row, report, row_number=row_number, assay_id=assay_id)
        if not assay_id:
            report.hard("MISSING_FIELD", "assay_id is required", row=row_number, field="assay_id")
            continue
        if assay_id not in assay_ids:
            report.hard(
                "ORPHAN_MEASUREMENT_ASSAY_ID",
                "Measurement references an unknown assay_id",
                assay_id=assay_id,
                row=row_number,
            )
        replicate = _parse_int(
            row.get("replicate_id"),
            field_name="replicate_id",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        dose = _parse_float(
            row.get("dose_uM"),
            field_name="dose_uM",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        if dose is not None and dose <= 0:
            report.hard(
                "NON_POSITIVE_DOSE",
                "dose_uM must be positive",
                assay_id=assay_id,
                row=row_number,
                field="dose_uM",
            )
        raw_od = _parse_float(
            row.get("raw_od"),
            field_name="raw_od",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        if raw_od is not None and raw_od < 0:
            report.hard(
                "NEGATIVE_RAW_OD",
                "raw_od must be non-negative",
                assay_id=assay_id,
                row=row_number,
                field="raw_od",
            )
        viability = _parse_float(
            row.get("normalized_viability_pct"),
            field_name="normalized_viability_pct",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
            required=True,
        )
        measured = _parse_date(
            row.get("measurement_date_utc"),
            field_name="measurement_date_utc",
            report=report,
            row_number=row_number,
            assay_id=assay_id,
        )
        normalized.append(
            {
                "assay_id": assay_id,
                "replicate_id": replicate,
                "dose_uM": dose,
                "raw_od": raw_od,
                "normalized_viability_pct": viability,
                "measurement_date_utc": measured,
            }
        )
    report.measurements = normalized


def _validate_revisions(
    rows: Sequence[dict[str, str]],
    assay_ids: set[str],
    report: ValidationReport,
) -> None:
    seen: set[str] = set()
    by_assay: dict[str, list[dict[str, Any]]] = {}
    normalized: list[dict[str, Any]] = []
    for row_number, row in enumerate(rows, start=2):
        revision_id = row.get("revision_id", "").strip()
        assay_id = row.get("assay_id", "").strip()
        if not revision_id:
            report.hard(
                "MISSING_FIELD", "revision_id is required", row=row_number, field="revision_id"
            )
            continue
        if revision_id in seen:
            report.hard(
                "DUPLICATE_REVISION_ID",
                "revision_id appears more than once",
                row=row_number,
                field="revision_id",
            )
        seen.add(revision_id)
        if assay_id not in assay_ids:
            report.hard(
                "ORPHAN_REVISION_ASSAY_ID",
                "Revision references an unknown assay_id",
                assay_id=assay_id or None,
                row=row_number,
                field="assay_id",
            )
        timestamp = _parse_date(
            row.get("timestamp_utc"),
            field_name="timestamp_utc",
            report=report,
            row_number=row_number,
            assay_id=assay_id or None,
        )
        commit = row.get("git_commit", "").strip()
        if not re.fullmatch(r"[a-f0-9]{7,40}", commit):
            report.hard(
                "INVALID_GIT_COMMIT",
                "git_commit must be 7–40 lowercase hex characters",
                assay_id=assay_id or None,
                row=row_number,
                field="git_commit",
            )
        record = {
            "revision_id": revision_id,
            "assay_id": assay_id,
            "field": row.get("field", ""),
            "old_value": row.get("old_value", ""),
            "new_value": row.get("new_value", ""),
            "reason": row.get("reason", ""),
            "author": row.get("author", ""),
            "timestamp_utc": timestamp,
            "git_commit": commit,
        }
        normalized.append(record)
        by_assay.setdefault(assay_id, []).append(record)
    report.revisions = normalized
    report.revisions_by_assay = by_assay


def validate_wetlab(
    wetlab_dir: Path,
    *,
    public_dir: Path,
    baseline_summary: Path | None = None,
) -> ValidationReport:
    report = ValidationReport()
    registry = _load_public_registry(public_dir, report)

    _, summary_rows = _read_csv(
        wetlab_dir / "mtt_summary.csv", REQUIRED_SUMMARY, report, kind="mtt_summary"
    )
    _, measurement_rows = _read_csv(
        wetlab_dir / "mtt_measurements.csv",
        REQUIRED_MEASUREMENTS,
        report,
        kind="mtt_measurements",
    )
    _, revision_rows = _read_csv(
        wetlab_dir / "revision_notes.csv",
        REQUIRED_REVISIONS,
        report,
        kind="revision_notes",
    )

    baseline_rows: list[dict[str, str]] | None = None
    if baseline_summary is not None:
        if not baseline_summary.exists():
            report.hard(
                "MISSING_BASELINE",
                "Baseline summary file is missing",
                field=baseline_summary.name,
            )
        else:
            _, baseline_rows = _read_csv(
                baseline_summary, {"assay_id"}, report, kind="baseline_summary"
            )

    assay_ids = _validate_summary(summary_rows, registry, report, baseline_rows)
    _validate_measurements(measurement_rows, assay_ids, report)
    _validate_revisions(revision_rows, assay_ids, report)
    report.notes.append(
        "Z'-factor is not required and is not used as a validation gate for manual MTT."
    )
    return report


def build_wetlab_analytics(
    report: ValidationReport,
    *,
    blind_mode: str = "ON",
) -> dict[str, Any]:
    """Derive DRI/SI/revision views, hiding values while BLIND_MODE=ON."""
    assays = sorted(report.assays, key=lambda row: row["assay_id"])
    by_pair: dict[tuple[str, str], list[dict[str, Any]]] = {}
    by_protocol: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for assay in assays:
        by_pair.setdefault((assay["compound_id"], assay["cell_line_id"]), []).append(assay)
        by_protocol.setdefault((assay["compound_id"], assay["protocol_id"]), []).append(assay)

    dri_rows: list[dict[str, Any]] = []
    for (compound_id, cell_line_id), group in sorted(by_pair.items()):
        alone = next(
            (
                row
                for row in group
                if report.protocol_types.get(row["protocol_id"]) == "single_agent"
            ),
            None,
        )
        with_statin = next(
            (
                row
                for row in group
                if report.protocol_types.get(row["protocol_id"])
                == "sequential_statin_pretreatment"
            ),
            None,
        )
        if alone is None or with_statin is None:
            continue
        if (alone["ic50_uM"] is None and not alone["is_censored"]) or (
            with_statin["ic50_uM"] is None and not with_statin["is_censored"]
        ):
            continue
        dri = compute_dri(
            alone["ic50_uM"],
            with_statin["ic50_uM"],
            alone_censored=bool(alone["is_censored"]),
            statin_censored=bool(with_statin["is_censored"]),
        )
        shift_uM = (
            round(alone["ic50_uM"] - with_statin["ic50_uM"], 6)
            if alone["ic50_uM"] is not None and with_statin["ic50_uM"] is not None
            else None
        )
        shift_fold = (
            round(alone["ic50_uM"] / with_statin["ic50_uM"], 6)
            if alone["ic50_uM"] not in (None, 0) and with_statin["ic50_uM"] not in (None, 0)
            else None
        )
        dri_rows.append(
            {
                "compound_id": compound_id,
                "cell_line_id": cell_line_id,
                "alone_assay_id": alone["assay_id"],
                "statin_assay_id": with_statin["assay_id"],
                "ic50_shift_uM": shift_uM,
                "ic50_shift_fold": shift_fold,
                "dri_kind": dri.kind,
                "dri_value": dri.value,
                "dri_display": dri.display,
                "dri_reason": dri.reason,
            }
        )

    si_rows: list[dict[str, Any]] = []
    for (compound_id, protocol_id), group in sorted(by_protocol.items()):
        controls = [
            row
            for row in group
            if report.cell_line_roles.get(row["cell_line_id"]) == "control"
        ]
        tnbc = [
            row
            for row in group
            if report.cell_line_roles.get(row["cell_line_id"]) == "TNBC"
        ]
        for control in controls:
            for target in tnbc:
                if (control["ic50_uM"] is None and not control["is_censored"]) or (
                    target["ic50_uM"] is None and not target["is_censored"]
                ):
                    continue
                si = compute_si(
                    control["ic50_uM"],
                    target["ic50_uM"],
                    control_censored=bool(control["is_censored"]),
                    tnbc_censored=bool(target["is_censored"]),
                    control_max_dose_uM=control["max_dose_uM"],
                    tnbc_max_dose_uM=target["max_dose_uM"],
                )
                si_rows.append(
                    {
                        "compound_id": compound_id,
                        "protocol_id": protocol_id,
                        "control_assay_id": control["assay_id"],
                        "tnbc_assay_id": target["assay_id"],
                        "control_cell_line_id": control["cell_line_id"],
                        "tnbc_cell_line_id": target["cell_line_id"],
                        "si_kind": si.kind,
                        "si_value": si.value,
                        "si_display": si.display,
                        "si_reason": si.reason,
                    }
                )

    counts = {
        "assays": len(assays),
        "pending_batches": sum(1 for row in assays if row["is_pending"]),
        "high_variance": sum(1 for row in assays if row["high_variance_warning"]),
        "rescue_failed": sum(
            1 for row in assays if row["rescue_control_status"] == "fail"
        ),
        "revisions": len(report.revisions),
        "dri_pairs": len(dri_rows),
        "si_pairs": len(si_rows),
    }

    blind = blind_mode.upper() == "ON"
    if blind:
        for assay in assays:
            for key in ("ic50_uM", "max_dose_uM", "viability_mean", "viability_sd", "cv_pct"):
                assay[key] = HIDDEN_CELL
        for row in dri_rows:
            row["ic50_shift_uM"] = HIDDEN_CELL
            row["ic50_shift_fold"] = HIDDEN_CELL
            row["dri_value"] = None
            row["dri_kind"] = "hidden"
            row["dri_display"] = HIDDEN_CELL
        for row in si_rows:
            row["si_value"] = None
            row["si_kind"] = "hidden"
            row["si_display"] = HIDDEN_CELL
        for revision in report.revisions:
            revision["old_value"] = HIDDEN_CELL
            revision["new_value"] = HIDDEN_CELL
        status = "pending" if not assays else "sealed"
    else:
        status = "pending" if not assays else ("warnings" if report.warnings else "valid")

    return {
        "schema_version": "1.0",
        "blind_mode": "ON" if blind else "OFF",
        "hidden_cell": HIDDEN_CELL,
        "status": status,
        "counts": counts,
        "assays": assays,
        "dri": dri_rows,
        "si": si_rows,
        "revisions_by_assay": report.revisions_by_assay,
        "warnings": [issue.to_dict() for issue in report.warnings],
        "notes": report.notes,
    }
