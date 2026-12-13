import type { ReactNode } from "react";
import { Icon } from "./Icons";

export function MetricExplainer({
  term,
  short,
  children,
}: {
  term: string;
  short: string;
  children: ReactNode;
}) {
  return (
    <details className="metric-explainer">
      <summary>
        <span className="inline-flex items-center gap-1 font-medium">
          <Icon name="info" />
          {term}
        </span>{" "}
        <span className="text-[var(--text-muted)]">{short}</span>
      </summary>
      <div className="mt-1 text-xs text-[var(--text-secondary)]">{children}</div>
    </details>
  );
}
