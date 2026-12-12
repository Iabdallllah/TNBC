import type { ProvenanceData } from "../types";
import { hrefForPage } from "../navigation";
import { shortHash } from "../format";

export function Footer({
  provenance,
  disclaimer,
}: {
  provenance: ProvenanceData;
  disclaimer: string;
}) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-links">
          <a href={hrefForPage("methods")}>Methods &amp; Provenance</a>
          <a href={hrefForPage("downloads")}>Data &amp; Downloads</a>
          <a href={hrefForPage("reviewer")}>Reviewer Guide</a>
          <a href={hrefForPage("citation")}>Citation</a>
          <a
            href="https://github.com/Iabdallllah/TNBC"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          <a
            href="https://github.com/Iabdallllah/TNBC/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Issues
          </a>
          <a
            href="https://iabdallllah.github.io/TNBC/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Mirror
          </a>
        </div>
        <div className="mono">
          Git {__GIT_TAG__} / {shortHash(__GIT_COMMIT__, 7)} · UTC {__BUILD_TIMESTAMP_UTC__} ·
          BLIND_MODE {provenance.blind_mode}
        </div>
        <div>{disclaimer}</div>
      </div>
      <div className="print-footer">
        Git {__GIT_TAG__} / {shortHash(__GIT_COMMIT__, 7)} · UTC {__BUILD_TIMESTAMP_UTC__} ·
        Research Use Only
      </div>
    </footer>
  );
}
