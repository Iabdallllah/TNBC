import { useState } from "react";
import { copyText } from "../format";
import { CalloutBanner } from "../components/CalloutBanner";

function BibtexBlock({ id, title, bibtex }: { id: string; title: string; bibtex: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  return (
    <article className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold">{title}</h2>
        <button
          type="button"
          className="chip"
          onClick={async () => {
            try {
              await copyText(bibtex);
              setStatus("copied");
            } catch {
              setStatus("error");
            }
          }}
        >
          {status === "copied" ? "Copied" : status === "error" ? "Copy failed" : "Copy BibTeX"}
        </button>
      </div>
      <pre
        id={id}
        className="mono mt-2 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
      >
        {bibtex}
      </pre>
      <span aria-live="polite" className="sr-only">
        {status === "copied" ? "BibTeX copied to clipboard." : ""}
      </span>
    </article>
  );
}

const PAPER = `@article{tnbc_ferroptosis_statin_companion,
  title   = {TBD},
  author  = {Khalifa, Abdallah Ahmed and {TNBC Ferroptosis--Statin Research Team}},
  journal = {TBD},
  year    = {2026},
  doi     = {TBD}
}`;

const SOFTWARE = `@software{tnbc_research_companion,
  title   = {TNBC Ferroptosis--Statin Research Companion},
  author  = {Khalifa, Abdallah Ahmed},
  version = {v1.0-paper},
  year    = {2026},
  url     = {https://github.com/Iabdallllah/TNBC},
  license = {MIT},
  note    = {Research Use Only}
}`;

const DATASET = `@dataset{tnbc_companion_dataset,
  title     = {TNBC Ferroptosis--Statin Companion Data},
  author    = {Khalifa, Abdallah Ahmed},
  publisher = {Zenodo},
  year      = {2026},
  doi       = {10.5281/zenodo.25157327},
  note      = {Concept DOI: 10.5281/zenodo.25157326},
  license   = {CC-BY-4.0}
}`;

export function Citation() {
  return (
    <div className="space-y-5">
      <section>
        <p className="section-kicker">Utility</p>
        <h1 className="m-0 text-2xl font-semibold">Citation</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
          Cite the paper as the scientific record, the software for the interface, and the
          dataset DOI for archived data.
        </p>
      </section>

      <CalloutBanner tone="warning" title="Research Use Only">
        Computational hypothesis tool; not validated for clinical or diagnostic decisions.
      </CalloutBanner>

      <BibtexBlock id="bib-paper" title="Paper" bibtex={PAPER} />
      <BibtexBlock id="bib-software" title="Software" bibtex={SOFTWARE} />
      <BibtexBlock id="bib-dataset" title="Dataset" bibtex={DATASET} />

      <section className="card card-pad">
        <h2 className="section-title text-lg">Acknowledgments</h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          TBD — academic supervisors, wet-lab team, computational contributors, and funding
          sources will be listed here after approval.
        </p>
      </section>

      <section className="card card-pad">
        <h2 className="section-title text-lg">Licences</h2>
        <p className="m-0 text-sm text-[var(--text-secondary)]">
          Code: MIT. Curated data and figures: CC-BY-4.0, subject to upstream source terms.
        </p>
      </section>
    </div>
  );
}
