import { GLOSSARY, type GlossaryTerm } from "../glossary";
import { Icon } from "./Icons";

export function MetricExplainer({
  term,
  short,
}: {
  term: GlossaryTerm;
  short?: string;
}) {
  return (
    <details className="metric-explainer">
      <summary>
        <span className="inline-flex items-center gap-1 font-medium">
          <Icon name="info" />
          {term}
        </span>
        {short ? <span className="text-[var(--text-muted)]"> {short}</span> : null}
      </summary>
      <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">{GLOSSARY[term]}</p>
    </details>
  );
}

export function MetricGuide({ terms }: { terms: GlossaryTerm[] }) {
  return (
    <details className="metric-guide">
      <summary className="cursor-pointer text-xs font-semibold text-[var(--oi-sky)]">
        Metric guide
      </summary>
      <dl className="mt-2 grid gap-2 text-xs md:grid-cols-2">
        {terms.map((term) => (
          <div key={term} className="border-t border-[var(--border-subtle)] pt-1">
            <dt className="font-semibold">{term}</dt>
            <dd className="m-0 text-[var(--text-secondary)]">{GLOSSARY[term]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
