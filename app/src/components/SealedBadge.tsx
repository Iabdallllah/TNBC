import { Icon } from "./Icons";

export const SEALED_MARKER = "[HIDDEN — BLIND_MODE=ON]";

export function SealedBadge({
  variant = "compact",
  withWhy = false,
}: {
  variant?: "full" | "compact";
  withWhy?: boolean;
}) {
  const pill = (
    <span
      className="sealed-badge"
      data-sealed={SEALED_MARKER}
      aria-label="Sealed prediction, hidden while BLIND_MODE is ON; unlocks after wet-lab MTT validation"
    >
      <Icon name="lock" />
      {variant === "full" ? "Sealed · Unlocks post-MTT" : "Sealed"}
    </span>
  );
  if (!withWhy) return pill;
  return (
    <details className="sealed-why">
      <summary>{pill}</summary>
      <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">
        Hidden while <span className="mono">BLIND_MODE=ON</span> to prevent confirmation bias.
        Unlocks after wet-lab MTT validation and the verified cryptographic reveal.
      </p>
    </details>
  );
}
