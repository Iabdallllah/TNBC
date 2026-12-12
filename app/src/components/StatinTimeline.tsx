import type { TimelineStep } from "../types";

export function StatinTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="timeline" aria-label="Statin sequential pre-treatment protocol">
      {steps.map((step) => (
        <li key={step.step}>
          <p className="section-kicker">Step {step.step}</p>
          <p className="mono m-0 text-lg font-semibold text-[var(--oi-sky)]">{step.time}</p>
          <p className="mt-1 mb-0 text-sm">{step.label}</p>
          {step.hours ? (
            <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">Duration: {step.hours}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
