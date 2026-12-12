import type { SealedManifest } from "../types";
import { HIDDEN_CELL } from "../blind";
import { shortHash, utcDisplay } from "../format";
import { Icon } from "./Icons";
import { StatusBadge } from "./StatusBadge";

export function SealedVault({
  manifest,
  predictionCount,
  sealTimestamp,
  blindMode = true,
}: {
  manifest: SealedManifest | null;
  predictionCount: number;
  sealTimestamp: string | null;
  blindMode?: boolean;
}) {
  if (!manifest) {
    return (
      <div className="sealed-vault">
        <div className="flex items-center gap-2">
          <Icon name="lock" />
          <h2 className="m-0 text-base font-semibold">Sealed Vault</h2>
        </div>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          No sealed manifest is registered yet.
        </p>
      </div>
    );
  }

  const rows: Array<[string, string]> = [
    ["Model version", manifest.model_version],
    ["Feature snapshot", manifest.feature_snapshot_hash],
    ["Git commit at seal", manifest.git_commit_at_seal],
    ["Sealed at (UTC)", utcDisplay(manifest.created_at_utc)],
    ["Sealed predictions", String(predictionCount)],
    ["Predictions SHA-256", manifest.predictions_sha256],
    ["Weights SHA-256", manifest.weights_sha256],
    ["Canonicalization", manifest.canonicalization],
  ];

  return (
    <div className="sealed-vault">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="lock" />
          <h2 className="m-0 text-base font-semibold">Sealed Vault</h2>
        </div>
        <StatusBadge
          status={blindMode ? "sealed" : "info"}
          detail={blindMode ? "manifest loaded" : "isolated QA preview"}
        />
      </div>
      <p className="mt-2 mb-0 text-xs text-[var(--text-secondary)]">
        {blindMode
          ? `Prediction, uncertainty, and wet-lab cells are ${HIDDEN_CELL}. Protocol metadata and the public commitment remain visible.`
          : "Isolated /tmp QA preview: values are revealed locally only. The tracked repository remains BLIND_MODE=ON and this preview is not a release."}
      </p>
      <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[var(--text-muted)]">{label}</dt>
            <dd className="mono m-0 break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 mt-3 text-xs text-[var(--text-muted)]">
        Manifest file: public/sealed_manifest.json · seal timestamp{" "}
        {sealTimestamp ? utcDisplay(sealTimestamp) : "TBD"} · commitment{" "}
        {shortHash(manifest.predictions_sha256)}
      </p>
    </div>
  );
}
