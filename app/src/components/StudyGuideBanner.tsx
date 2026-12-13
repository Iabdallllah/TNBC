import { useState } from "react";
import { hrefForPage } from "../navigation";
import { Icon } from "./Icons";
import { StatusBadge, type BadgeStatus } from "./StatusBadge";

interface StepState {
  status: BadgeStatus;
  label: string;
}

function stepStates(
  step: number,
  blindMode: string,
  integrityMismatch: boolean,
): StepState[] {
  if (integrityMismatch) return [{ status: "unverified", label: "Unverified" }];
  if (blindMode === "OFF") {
    return step === 3
      ? [
          { status: "done", label: "Done" },
          { status: "revealed", label: "Revealed" },
        ]
      : [{ status: "done", label: "Done" }];
  }
  if (step === 1) return [{ status: "done", label: "Done" }];
  if (step === 2) return [{ status: "active", label: "Active" }];
  return [{ status: "gated", label: "Gated" }];
}

const STEPS = [
  {
    title: "Model Frozen & Sealed on Zenodo",
    detail:
      "Model weights and predictions were committed with SHA-256 and archived: Zenodo v1, DOI 10.5281/zenodo.25157327.",
  },
  {
    title: "Wet-Lab MTT Validation",
    detail:
      "The wet-lab team measures cell viability (MTT) for the sealed compound and cell-line pairs. Results stay sealed until the batch is complete and approved.",
  },
  {
    title: "Cryptographic Reveal",
    detail:
      "After supervisor approval the commitment is verified, BLIND_MODE switches to OFF, and prediction values appear beside the wet-lab results.",
  },
];

const OPEN_NOW = [
  "Draw any compound in 2D and see its mechanism of action (Live Explorer, Section A)",
  "Profiles of the six study cell lines and their roles",
  "Statin pre-treatment protocol, rescue controls, and metric definitions",
  "Methods, commit-reveal explanation, Zenodo archive, and downloads",
];

const UNLOCKS_LATER = [
  "Predicted potency values and uncertainty intervals",
  "Rank order of compound–cell-line pairs",
  "Prediction-versus-wet-lab comparison plot",
  "Live CatBoost potency inference",
];

export function StudyGuideBanner({
  open,
  onDismiss,
  blindMode = "ON",
  integrityMismatch = false,
}: {
  open: boolean;
  onDismiss: () => void;
  blindMode?: string;
  integrityMismatch?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

  const collapsedLine = integrityMismatch
    ? "Study Guide · Integrity unverified"
    : blindMode === "OFF"
      ? "Study Guide · Reveal complete · Predictions unblinded"
      : "Study Guide · Step 2 of 3: Wet-lab MTT validation active · Predictions sealed";

  return (
    <section
      id="study-guide"
      className={`orientation-card mb-5 ${open ? "" : "is-dismissed"} ${collapsed ? "is-collapsed" : ""}`}
      data-open={open ? "true" : "false"}
      role="region"
      aria-labelledby="study-guide-title"
      aria-hidden={open ? undefined : true}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="section-kicker">Orientation</p>
          <h2 id="study-guide-title" className="m-0 text-lg font-semibold">
            Study Guide
          </h2>
          <p className="m-0 mt-1 max-w-[var(--measure)] text-sm text-[var(--text-secondary)]">
            A frozen AI model predicted drug potency in triple-negative breast cancer (TNBC)
            cell lines. Those predictions were sealed publicly before the lab results existed,
            so they cannot be adjusted after the results are seen.
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="chip"
            aria-expanded={!collapsed}
            aria-controls="study-guide-expanded"
            onClick={() => setCollapsed((value) => !value)}
          >
            <Icon name="chevron" />
            {collapsed ? "Expand" : "Collapse"}
          </button>
          <button
            type="button"
            className="chip"
            onClick={onDismiss}
            aria-label="Dismiss Study Guide"
          >
            <Icon name="x" />
            Dismiss
          </button>
        </div>
      </div>

      <button
        type="button"
        className="orientation-collapsed mt-2 w-full text-left text-sm text-[var(--text-secondary)]"
        onClick={() => setCollapsed(false)}
      >
        {collapsedLine} <span aria-hidden="true">⌄</span>
      </button>
      <div id="study-guide-expanded" className="orientation-expanded">
          <ol className="study-progress mt-4">
            {STEPS.map((step, index) => {
              const states = stepStates(index + 1, blindMode, integrityMismatch);
              return (
                <li
                  key={step.title}
                  className={`study-step study-step--${states[0].label.toLowerCase()}`}
                >
                  <div className="flex flex-wrap items-center gap-1">
                    {states.map((state) => (
                      <StatusBadge
                        key={state.status}
                        status={state.status}
                        detail={state.label}
                      />
                    ))}
                  </div>
                  <h3 className="m-0 mt-1 text-sm font-semibold">
                    Step {index + 1} · {step.title}
                  </h3>
                  <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">
                    {step.detail}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="orientation-grid mt-4">
            <article>
              <h3 className="m-0 text-sm font-semibold text-[var(--oi-green)]">
                What&apos;s open now
              </h3>
              <ul className="m-0 mt-1 list-disc pl-5 text-sm text-[var(--text-secondary)]">
                {OPEN_NOW.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
            <article>
              <h3 className="m-0 text-sm font-semibold text-[var(--oi-orange)]">
                What unlocks after MTT validation and reveal
              </h3>
              <ul className="m-0 mt-1 list-disc pl-5 text-sm text-[var(--text-secondary)]">
                {UNLOCKS_LATER.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>

          <p className="m-0 mt-3 max-w-[var(--measure)] text-xs text-[var(--text-muted)]">
            Sealing prevents confirmation bias: predictions were committed (SHA-256) before any
            assay result existed, so they cannot be quietly changed to match the lab data. The
            reveal is verifiable against that commitment.
          </p>

          <p className="m-0 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <a href={hrefForPage("methods")}>Methods &amp; provenance</a>
            <a href={hrefForPage("reviewer")}>Reviewer guide</a>
            <a
              href="https://doi.org/10.5281/zenodo.25157327"
              target="_blank"
              rel="noopener noreferrer"
            >
              Pre-unblinding archive (Zenodo v1)
            </a>
          </p>
      </div>
    </section>
  );
}
