from __future__ import annotations

from pathlib import Path
from typing import Any
import json
import re

import yaml

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW_DIR = ROOT / ".github" / "workflows"
TEMPLATE_DIR = ROOT / ".github" / "ISSUE_TEMPLATE"

MANDATORY_GATES = {
    "validate-schema",
    "validate-wetlab",
    "scientific-tests",
    "audit-blind",
    "build-static",
    "accessibility",
}


def normalise(value: Any) -> Any:
    """PyYAML parses the YAML 1.1 key `on` as boolean True."""
    if isinstance(value, dict):
        return {
            ("on" if key is True else key): normalise(item)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [normalise(item) for item in value]
    return value


def load_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        loaded = yaml.safe_load(handle)
    assert isinstance(loaded, dict), path
    return normalise(loaded)


def workflow(name: str) -> dict[str, Any]:
    return load_yaml(WORKFLOW_DIR / name)


def triggers(document: dict[str, Any]) -> set[str]:
    value = document.get("on")
    if value is None:
        return set()
    if isinstance(value, str):
        return {value}
    if isinstance(value, list):
        return {str(item) for item in value}
    if isinstance(value, dict):
        return {str(key) for key in value}
    return set()


def as_list(value: Any) -> list[Any]:
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def strings(value: Any):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for key, item in value.items():
            yield str(key)
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def test_all_workflows_parse() -> None:
    files = sorted(WORKFLOW_DIR.glob("*.yml"))
    assert {path.name for path in files} == {
        "ci.yml",
        "unblind-release.yml",
        "deploy-static.yml",
        "uptime-monitor.yml",
    }
    for path in files:
        assert load_yaml(path)


def test_ci_has_all_mandatory_gates() -> None:
    ci = workflow("ci.yml")
    assert {"push", "pull_request", "workflow_call"} <= triggers(ci)
    jobs = ci["jobs"]
    assert MANDATORY_GATES <= set(jobs)

    build_needs = set(as_list(jobs["build-static"].get("needs")))
    assert {"validate-schema", "validate-wetlab", "scientific-tests", "audit-blind"} <= build_needs
    assert "build-static" in as_list(jobs["accessibility"].get("needs"))


def test_ci_accessibility_gate_enforces_95() -> None:
    ci = workflow("ci.yml")
    text = json.dumps(ci["jobs"]["accessibility"])
    assert "lighthouse" in text.lower()
    assert "95" in text
    assert "app/dist" in text


def test_ci_blind_mode_defaults_on() -> None:
    for path in sorted(WORKFLOW_DIR.glob("*.yml")):
        document = load_yaml(path)
        env = document.get("env", {})
        if "BLIND_MODE" in env:
            assert env["BLIND_MODE"] == "ON", path.name


def test_unblind_workflow_is_environment_gated_and_verifies() -> None:
    unblind = workflow("unblind-release.yml")
    assert "workflow_dispatch" in triggers(unblind)
    job = unblind["jobs"]["unblind"]
    assert job["environment"] == "production-unblind"
    text = json.dumps(job)
    assert "validate_wetlab.py" in text
    assert "verify_commitment.py" in text
    assert "audit_blind.py --allow-unblinded" in text
    assert "python -m pytest" in text

    build_steps = [
        step for step in job["steps"] if step.get("name") == "Build unblinded static site"
    ]
    assert build_steps
    assert build_steps[0]["env"]["BLIND_MODE"] == "OFF"


def test_deploy_workflow_is_gated_by_ci() -> None:
    deploy = workflow("deploy-static.yml")
    assert {"pull_request", "workflow_dispatch", "push"} <= triggers(deploy)
    jobs = deploy["jobs"]
    assert "ci-gates" in jobs
    assert "ci-gates" in as_list(jobs["deploy-preview"].get("needs"))
    assert "ci-gates" in as_list(jobs["deploy-production"].get("needs"))
    assert "ci-gates" in as_list(jobs["pages-mirror"].get("needs"))
    text = json.dumps(deploy)
    assert "${{ secrets.DEPLOY_TOKEN }}" in text
    assert "vercel" in text.lower()


def test_no_plaintext_secret_patterns() -> None:
    patterns = [
        re.compile(r"ghp_[A-Za-z0-9]{20,}"),
        re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
        re.compile(r"sk-[A-Za-z0-9]{20,}"),
        re.compile(r"hf_[A-Za-z0-9]{20,}"),
        re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    ]
    for path in [*WORKFLOW_DIR.glob("*.yml"), *TEMPLATE_DIR.glob("*.yml")]:
        for text in strings(load_yaml(path)):
            for pattern in patterns:
                assert not pattern.search(text), f"{path}: plaintext secret pattern"


def test_uptime_cron_and_blind_guard() -> None:
    uptime = workflow("uptime-monitor.yml")
    on = uptime["on"]
    assert isinstance(on, dict)
    assert on["schedule"][0]["cron"] == "0 */12 * * *"
    assert uptime["env"]["BLIND_MODE"] == "ON"
    hf_step = next(
        step
        for step in uptime["jobs"]["probe"]["steps"]
        if "inference" in step.get("name", "").lower()
    )
    assert "OFF" in json.dumps(hf_step.get("if"))


def test_issue_templates_are_safe_and_actionable() -> None:
    bug = load_yaml(TEMPLATE_DIR / "bug_report.yml")
    erratum = load_yaml(TEMPLATE_DIR / "scientific_erratum.yml")

    bug_text = " ".join(strings(bug)).lower()
    for phrase in ("commit", "expected", "actual", "reproduction", "private smiles", "wet-lab", "credentials"):
        assert phrase in bug_text

    erratum_text = " ".join(strings(erratum)).lower()
    for phrase in ("commit", "affected", "expected", "actual", "evidence", "private smiles", "wet-lab", "credentials"):
        assert phrase in erratum_text
