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
  onOpenStudyGuide,
  studyGuideOpen = false,
}: {
  overview: OverviewData;
  provenance: ProvenanceData;
  integrityMismatch?: boolean;
  onOpenStudyGuide?: () => void;
  studyGuideOpen?: boolean;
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
          <svg
            className="brand-mark"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            data-testid="brand-mark"
          >
            <ellipse
              cx="32"
              cy="32"
              rx="25"
              ry="10.5"
              transform="rotate(-35 32 32)"
              stroke="#56B4E9"
              strokeWidth="2"
              strokeOpacity="0.55"
            />
            <ellipse
              cx="32"
              cy="32"
              rx="25"
              ry="10.5"
              transform="rotate(35 32 32)"
              stroke="#E69F00"
              strokeWidth="2.2"
              strokeOpacity="0.85"
            />
            <polygon
              points="32,18 44.1,25 44.1,39 32,46 19.9,39 19.9,25"
              stroke="#56B4E9"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <line x1="32" y1="22" x2="40.6" y2="27" stroke="#56B4E9" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="40.6" y1="37" x2="32" y2="42" stroke="#56B4E9" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="23.4" y1="37" x2="23.4" y2="27" stroke="#56B4E9" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32" cy="18" r="2.6" fill="#56B4E9" />
            <circle cx="44.1" cy="39" r="2.6" fill="#E69F00" />
            <circle cx="19.9" cy="39" r="2.6" fill="#56B4E9" />
            <circle cx="32" cy="32" r="4.4" fill="#0B111E" stroke="#E69F00" strokeWidth="2" />
            <circle cx="32" cy="32" r="2" fill="#E69F00" />
          </svg>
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

          {onOpenStudyGuide ? (
            <button
              type="button"
              className="chip"
              onClick={onOpenStudyGuide}
              aria-expanded={studyGuideOpen}
              aria-controls="study-guide"
            >
              <Icon name="info" />
              Study Guide
            </button>
          ) : null}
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
