import { Icon } from "./Icons";
import { StatusBadge } from "./StatusBadge";

const STEPS = [
  {
    title: "Model Frozen & Committed",
    status: "Done",
    badge: "pass" as const,
    body: (
      <>
        CatBoost potency predictions were sealed with SHA-256 and archived on Zenodo
        (DOI <span className="mono">10.5281/zenodo.25157327</span>) before wet-lab testing.
      </>
    ),
  },
  {
    title: "Wet-Lab MTT Validation",
    status: "Active",
    badge: "pending" as const,
    body: (
      <>
        The biology team is measuring experimental <span className="mono">IC50 (µM)</span>,
        statin sensitization (<span className="mono">DRI</span>), and normal-cell selectivity
        (<span className="mono">SI</span>).
      </>
    ),
  },
  {
    title: "Cryptographic Reveal",
    status: "Gated",
    badge: "sealed" as const,
    body: (
      <>
        Public unblinding (<span className="mono">BLIND_MODE=OFF</span>) happens only after MTT
        delivery and the approved release workflow.
      </>
    ),
  },
];

export function StudyGuideBanner({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  if (!open) return null;

  return (
    <section
      className="orientation-card mb-5"
      aria-labelledby="study-guide-title"
      data-testid="study-guide-banner"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="section-kicker">Orientation</p>
          <h2 id="study-guide-title" className="m-0 text-lg font-semibold">
            How to Read This Research Companion
          </h2>
          <p className="m-0 mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
            This is a read-only preclinical research tool, not a clinical decision system. Lower{" "}
            <span className="mono">AUC</span> and lower <span className="mono">IC50 (µM)</span>{" "}
            both mean stronger potency.
          </p>
        </div>
        <button type="button" className="chip" onClick={onDismiss} aria-label="Dismiss study guide">
          <Icon name="x" />
          Dismiss
        </button>
      </div>

      <ol className="study-progress mt-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className={`study-step study-step--${step.status.toLowerCase()}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="mono text-xs text-[var(--text-muted)]">Step {index + 1}</span>
              <StatusBadge status={step.badge} detail={step.status} />
            </div>
            <h3 className="m-0 mt-1 text-sm font-semibold">{step.title}</h3>
            <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="orientation-grid mt-4">
        <article>
          <h3 className="m-0 text-sm font-semibold text-[var(--oi-green)]">Open right now</h3>
          <ul className="m-0 mt-1 list-disc pl-5 text-sm text-[var(--text-secondary)]">
            <li>Public protocol, compound, and cell-line metadata.</li>
            <li>2D SMILES structure viewer and cell-line reference cards.</li>
            <li>Statin schematic and the illustrative DRI/SI formula sandbox.</li>
            <li>Model evaluation, provenance, reviewer guide, and citations.</li>
          </ul>
        </article>
        <article>
          <h3 className="m-0 text-sm font-semibold text-[var(--oi-orange)]">Unlocks later</h3>
          <ul className="m-0 mt-1 list-disc pl-5 text-sm text-[var(--text-secondary)]">
            <li>Numeric potency predictions and uncertainty intervals.</li>
            <li>Wet-lab IC50, DRI, and censored SI values.</li>
            <li>CatBoost live inference in the browser.</li>
            <li>Final unblinded Zenodo release.</li>
          </ul>
        </article>
      </div>

      <p className="m-0 mt-3 text-xs text-[var(--text-muted)]">
        Why sealed? <span className="mono">BLIND_MODE=ON</span> prevents HARKing and
        confirmation bias by committing predictions before the wet-lab results are known.
      </p>
    </section>
  );
}
