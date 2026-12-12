import { useState } from "react";
import type { TabId } from "../types";
import { hrefForTab } from "../navigation";
import { StatusBadge } from "../components/StatusBadge";

interface ChecklistItem {
  id: number;
  title: string;
  expected: string;
  tab?: TabId;
}

const ITEMS: ChecklistItem[] = [
  {
    id: 1,
    title: "Header provenance",
    expected:
      "Leakage audit status, Git tag/commit, BLIND_MODE, and the Research Use Only disclaimer are visible.",
  },
  {
    id: 2,
    title: "Seal metadata",
    expected:
      "Model version, feature hash, commit, seal timestamp, and both public SHA-256 commitments are present.",
    tab: "predictions",
  },
  {
    id: 3,
    title: "Uncertainty and baseline",
    expected:
      "No point prediction is shown without an uncertainty field and a baseline field. During blind mode both are literal placeholders.",
    tab: "predictions",
  },
  {
    id: 4,
    title: "Split and censoring",
    expected:
      "Seen / Held-out / Prospective are distinguishable by text and icon. Censored rows are at the bottom and labelled.",
    tab: "predictions",
  },
  {
    id: 5,
    title: "Statin protocol",
    expected:
      "The three-step timeline is legible, DRI direction says > 1 = sensitization, and rescue controls are explicit.",
    tab: "statin",
  },
  {
    id: 6,
    title: "Rest-protein evidence",
    expected:
      "ChEMBL / OpenTargets / L1000 are side by side. Conflicts are explicit. Hypothesis-only caveat is visible.",
    tab: "proteins",
  },
  {
    id: 7,
    title: "Live Explorer",
    expected:
      "It is locked during blind mode with zero requests, or shows a clear 20–30s wait state with no fake result.",
    tab: "explorer",
  },
  {
    id: 8,
    title: "Print provenance",
    expected:
      "Print-to-PDF is light, high-contrast, B&W legible, and shows Git tag/commit + UTC timestamp + disclaimer.",
  },
];

export function ReviewerGuide({ onNavigate }: { onNavigate: (search: string) => void }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const toggle = (id: number) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Utility</p>
        <h1 className="m-0 text-2xl font-semibold">Reviewer Guide</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          A five-minute walkthrough for peer reviewers. Check each item against the live page.
        </p>
      </section>

      <section className="card card-pad">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title m-0 text-lg">
            Five-minute checklist ({checked.size}/{ITEMS.length})
          </h2>
          <div className="flex items-center gap-2">
            <StatusBadge
              status={checked.size === ITEMS.length ? "pass" : "pending"}
              detail={checked.size === ITEMS.length ? "complete" : "in progress"}
            />
            <button type="button" className="chip" onClick={() => setChecked(new Set())}>
              Reset
            </button>
          </div>
        </div>

        <ol className="mt-4 space-y-3 p-0">
          {ITEMS.map((item) => (
            <li key={item.id} className="flex items-start gap-3">
              <input
                id={`reviewer-item-${item.id}`}
                type="checkbox"
                className="mt-1"
                checked={checked.has(item.id)}
                onChange={() => toggle(item.id)}
              />
              <div>
                <label htmlFor={`reviewer-item-${item.id}`} className="font-medium">
                  {item.id}. {item.title}
                </label>
                <p className="m-0 text-sm text-[var(--text-secondary)]">{item.expected}</p>
                {item.tab ? (
                  <button
                    type="button"
                    className="mt-1 text-xs text-[var(--oi-sky)] underline"
                    onClick={() => onNavigate(hrefForTab(item.tab as TabId))}
                  >
                    Open related tab
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">What to verify in the header</h2>
        <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
          <li>Leakage audit is PASS / FAIL / PENDING, with an icon and text.</li>
          <li>Git tag/commit is monospaced and copyable.</li>
          <li>BLIND_MODE is ON with a lock, or OFF with an unlock.</li>
          <li>The exact Research Use Only disclaimer is visible, not hidden in a menu.</li>
        </ul>
      </section>
    </div>
  );
}
