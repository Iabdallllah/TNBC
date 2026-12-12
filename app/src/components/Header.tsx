import { useState } from "react";
import type { OverviewData, ProvenanceData } from "../types";
import { shortHash } from "../format";
import { Icon } from "./Icons";

function provenanceValue(value: string | null | undefined, fallback: string): string {
  if (!value || value === "TBD") return fallback;
  return value;
}

export function Header({
  overview,
  provenance,
  integrityMismatch = false,
}: {
  overview: OverviewData;
  provenance: ProvenanceData;
  integrityMismatch?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const leakage = provenance.leakage_audit_status ?? "PENDING";
  const leakageClass =
    leakage === "PASS" ? "chip--pass" : leakage === "FAIL" ? "chip--fail" : "chip--pending";
  const commit = provenanceValue(provenance.git_commit, __GIT_COMMIT__);
  const tag = provenanceValue(provenance.git_tag, __GIT_TAG__);

  const copyCommit = async () => {
    try {
      await navigator.clipboard.writeText(commit);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            TN
          </div>
          <div>
            <p className="brand-title">TNBC Ferroptosis–Statin Companion</p>
            <p className="brand-subtitle">Read-only scientific companion</p>
          </div>
        </div>

        <div className="chip-row">
          <span className={`chip ${leakageClass}`}>
            <Icon name={leakage === "PASS" ? "check" : leakage === "FAIL" ? "x" : "clock"} />
            Leakage Audit: {leakage}
          </span>

          <span className="chip chip--mono" data-testid="git-provenance">
            {tag} · {shortHash(commit, 7)}
            <button
              type="button"
              className="copy-button ml-1 underline decoration-dotted"
              onClick={copyCommit}
              aria-label="Copy Git commit"
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </span>

          <span className="chip">
            <Icon name={overview.blind_mode === "ON" ? "lock" : "unlock"} />
            BLIND_MODE: {overview.blind_mode}
          </span>

          <span className="chip chip--disclaimer">{overview.disclaimer}</span>
        </div>
      </div>

      {integrityMismatch ? (
        <div className="border-t border-[var(--oi-vermillion)] px-5 py-2 text-sm text-[var(--oi-vermillion)]">
          INTEGRITY MISMATCH — data views are disabled until the manifest is verified.
        </div>
      ) : null}
    </header>
  );
}
