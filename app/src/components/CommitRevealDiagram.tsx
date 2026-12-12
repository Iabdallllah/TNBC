export function CommitRevealDiagram() {
  return (
    <figure
      className="commit-diagram card card-pad m-0"
      tabIndex={0}
      aria-labelledby="commit-diagram-title"
    >
      <figcaption id="commit-diagram-title" className="text-sm font-semibold">
        Commit-reveal flow
      </figcaption>
      <svg
        viewBox="0 0 280 190"
        className="mt-2 w-full"
        role="img"
        aria-labelledby="commit-svg-title commit-svg-desc"
      >
        <title id="commit-svg-title">Commit-reveal cryptographic flow</title>
        <desc id="commit-svg-desc">
          A private 256-bit nonce and canonical six-decimal JSON are hashed with SHA-256. The
          resulting commitment is published in the sealed manifest. Explicit predictions stay
          private until reveal.
        </desc>

        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="var(--border-strong)" />
          </marker>
        </defs>

        <g className="diagram-node">
          <rect x="8" y="10" width="120" height="38" rx="6" />
          <text x="68" y="27" textAnchor="middle">256-bit nonce</text>
          <text x="68" y="41" textAnchor="middle" className="diagram-sub">private</text>
        </g>
        <g className="diagram-node">
          <rect x="8" y="62" width="120" height="38" rx="6" />
          <text x="68" y="79" textAnchor="middle">Canonical JSON</text>
          <text x="68" y="93" textAnchor="middle" className="diagram-sub">6 decimal places</text>
        </g>
        <g className="diagram-node diagram-node--accent">
          <rect x="158" y="36" width="112" height="38" rx="6" />
          <text x="214" y="53" textAnchor="middle">SHA-256</text>
          <text x="214" y="67" textAnchor="middle" className="diagram-sub">commitment</text>
        </g>
        <g className="diagram-node">
          <rect x="158" y="100" width="112" height="38" rx="6" />
          <text x="214" y="117" textAnchor="middle">sealed manifest</text>
          <text x="214" y="131" textAnchor="middle" className="diagram-sub">public</text>
        </g>
        <g className="diagram-node">
          <rect x="8" y="142" width="120" height="38" rx="6" />
          <text x="68" y="159" textAnchor="middle">Explicit predictions</text>
          <text x="68" y="173" textAnchor="middle" className="diagram-sub">private until reveal</text>
        </g>

        <path className="signal" d="M68 48 L68 62" markerEnd="url(#arrow)" />
        <path className="signal" d="M128 29 L158 48" markerEnd="url(#arrow)" />
        <path className="signal" d="M128 81 L158 62" markerEnd="url(#arrow)" />
        <path className="signal" d="M214 74 L214 100" markerEnd="url(#arrow)" />
        <path className="signal" d="M128 155 L158 128" markerEnd="url(#arrow)" />
      </svg>
      <p className="m-0 mt-2 text-xs text-[var(--text-muted)]">
        Hover or focus the diagram to animate the signal path. The manifest contains hashes and
        metadata only.
      </p>
    </figure>
  );
}
