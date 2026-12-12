import { useEffect, useRef, useState } from "react";

export function MoleculePreview({ smiles }: { smiles: string }) {
  const targetRef = useRef<SVGSVGElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [formula, setFormula] = useState<string | null>(null);

  useEffect(() => {
    const target = targetRef.current;
    setFormula(null);
    if (!target || !smiles.trim()) {
      setFailed(false);
      return;
    }
    let cancelled = false;
    setFailed(false);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext?.("2d");
    if (!context) {
      setFailed(true);
      return;
    }

    const render = async () => {
      try {
        const module = await import("smiles-drawer");
        if (cancelled) return;
        const SmilesDrawer = module.default;
        SmilesDrawer.parse(
          smiles,
          (tree) => {
            if (cancelled || !targetRef.current) return;
            try {
              const drawer = new SmilesDrawer.SvgDrawer(
                { width: 320, height: 220, padding: 12 },
                true,
              );
              drawer.draw(tree, targetRef.current, "dark");
              setFormula(drawer.getMolecularFormula?.() ?? null);
            } catch {
              setFailed(true);
            }
          },
          () => {
            if (!cancelled) setFailed(true);
          },
        );
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [smiles]);

  if (failed) {
    return (
      <figure className="m-0">
        <svg
          viewBox="0 0 320 180"
          className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          role="img"
          aria-label="2D molecule preview fallback"
        >
          <title>2D molecule preview fallback</title>
          <polygon
            points="160,30 205,56 205,108 160,134 115,108 115,56"
            fill="none"
            stroke="var(--oi-sky)"
            strokeWidth="2"
          />
          <circle cx="160" cy="82" r="5" fill="var(--oi-orange)" />
          <text x="160" y="158" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
            Local SVG fallback
          </text>
        </svg>
        <figcaption className="mt-1 text-xs text-[var(--text-muted)]">
          Structure renderer unavailable in this environment. No external request was made.
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="m-0">
      <svg
        ref={targetRef}
        viewBox="0 0 320 220"
        className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
        role="img"
        aria-label="2D chemical structure preview"
      >
        <title>2D chemical structure preview</title>
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-3 text-xs text-[var(--text-muted)]">
        <span>Rendered locally with bundled smiles-drawer (lazy-loaded).</span>
        {formula ? <span className="mono">Formula: {formula}</span> : null}
      </figcaption>
    </figure>
  );
}
