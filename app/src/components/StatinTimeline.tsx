import { useState } from "react";
import type { TimelineStep } from "../types";

const STAGE_DETAILS = [
  {
    title: "Statin pre-treatment priming",
    mechanism:
      "HMG-CoA reductase inhibition alters membrane lipid composition and sensitizes cells to ferroptosis inducers. Timing is protocol-defined (TBD).",
    endpoints: "Viability, IC50 shift, DRI",
    controls: "DMSO vehicle; statin alone; no-inducer control",
  },
  {
    title: "Ferroptosis inducer ± rescue",
    mechanism:
      "RSL3/erastin/sulfasalazine engage GPX4 or SLC7A11-dependent lipid peroxidation. DFO and NAC are rescue controls.",
    endpoints: "Viability, lipid-peroxidation readout (if available)",
    controls: "DFO rescue, NAC rescue, inducer alone",
  },
  {
    title: "MTT viability and IC50 readout",
    mechanism:
      "MTT reduction reports viable-cell burden. Dose-response fitting yields IC50 (µM), and selectivity requires control vs TNBC IC50 values.",
    endpoints: "IC50 (µM), SI interval, CV warning",
    controls: "DMSO = 100%, max dose, n=3",
  },
];

export function StatinTimeline({ steps }: { steps?: TimelineStep[] }) {
  const [active, setActive] = useState(0);
  const times = steps?.map((step) => step.time) ?? ["-Xh", "0h", "readout"];
  const details = STAGE_DETAILS[active];

  return (
    <div>
      <svg
        viewBox="0 0 900 170"
        className="assay-schematic w-full"
        role="img"
        aria-labelledby="assay-svg-title assay-svg-desc"
      >
        <title id="assay-svg-title">Sequential assay schematic</title>
        <desc id="assay-svg-desc">
          Stage 1 statin priming, stage 2 ferroptosis inducer with DFO/NAC rescue, stage 3 MTT
          viability and IC50 readout. Use the stage buttons below for accessible selection.
        </desc>
        <defs>
          <marker id="assay-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="var(--oi-sky)" />
          </marker>
        </defs>

        {[0, 1, 2].map((index) => {
          const x = 20 + index * 290;
          const isActive = active === index;
          return (
            <g
              key={index}
              className={`assay-stage ${isActive ? "is-active" : ""}`}
              onClick={() => setActive(index)}
            >
              <rect x={x} y="28" width="250" height="104" rx="8" />
              <text x={x + 16} y="52" className="stage-index">
                Stage {index + 1}
              </text>
              <text x={x + 16} y="72" className="stage-time">
                {times[index]}
              </text>
              <text x={x + 16} y="94" className="stage-title">
                {index === 0
                  ? "Statin priming"
                  : index === 1
                    ? "Inducer ± rescue"
                    : "MTT / IC50 readout"}
              </text>
              <text x={x + 16} y="114" className="stage-sub">
                {index === 0
                  ? "sensitizer"
                  : index === 1
                    ? "DFO / NAC"
                    : "viability / SI"}
              </text>
              {index < 2 ? (
                <line
                  x1={x + 250}
                  x2={x + 286}
                  y1="80"
                  y2="80"
                  stroke="var(--oi-sky)"
                  strokeWidth="2"
                  markerEnd="url(#assay-arrow)"
                  className="assay-connector"
                />
              ) : null}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Select assay stage">
        {STAGE_DETAILS.map((stage, index) => (
          <button
            key={stage.title}
            type="button"
            className="chip"
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            Stage {index + 1}: {stage.title}
          </button>
        ))}
      </div>

      <div className="mt-3 border-t border-[var(--border-subtle)] pt-3" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="m-0 text-base font-semibold">
            Stage {active + 1}: {details.title}
          </h3>
          <span className="chip chip--mono">{times[active]}</span>
        </div>
        <dl className="mt-2 grid gap-2 text-sm md:grid-cols-3">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Mechanism</dt>
            <dd className="m-0 text-[var(--text-secondary)]">{details.mechanism}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Endpoints</dt>
            <dd className="m-0 text-[var(--text-secondary)]">{details.endpoints}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Assay controls</dt>
            <dd className="m-0 text-[var(--text-secondary)]">{details.controls}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
